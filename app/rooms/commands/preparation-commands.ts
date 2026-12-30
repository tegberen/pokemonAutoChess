import { memoryUsage } from "node:process"
import { setTimeout } from "node:timers/promises"
import { Command } from "@colyseus/command"
import { type Client, matchMaker } from "colyseus"
import type { UserRecord } from "firebase-admin/lib/auth/user-record"
import {
  getCurrentGameEvent,
  MAX_PLAYERS_PER_GAME,
  MIN_HUMAN_PLAYERS
} from "../../config"
import { Blessings } from "../../config/game/blessings"
import { getEloBadge, STARTING_ELO } from "../../config/game/elo"
import { GADGETS } from "../../config/game/gadgets"
import type { Blessing } from "../../types/enum/Blessing"
import {
  getPendingGame,
  isPlayerTimeout,
  setPendingGame
} from "../../core/pending-game-manager"
import {
  GameUser,
  type IGameUser
} from "../../models/colyseus-models/game-user"
import { BotV2 } from "../../models/mongo-models/bot-v2"
import { fetchChampionBotChoices } from "../../models/mongo-models/champion-run"
import {
  type ChampionRunSource,
  distanceToEloRange,
  getReplaySource,
  isChampionBotId,
  getBotEloRange,
  isEloInRange,
  TESTING_BOTS_ENABLED
} from "../../config/game/bots"
import UserMetadata from "../../models/mongo-models/user-metadata"
import { getEloRank } from "../../services/leaderboard"
import { Role, Title } from "../../types"
import { CloseCodes } from "../../types/enum/CloseCodes"
import {
  BotDifficulty,
  GameMode,
  GameModification,
  getGameModification
} from "../../types/enum/Game"
import type { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { GameEvent } from "../../types/events"
import type { IBot } from "../../types/models/bot-v2"
import { logger } from "../../utils/logger"
import { max } from "../../utils/number"
import {
  getSeasonEmotePortrait,
  isSeasonEmoteAllowed,
  SEASON_EMOTE_PREFIX
} from "../../utils/avatar"
import { cleanProfanity } from "../../utils/profanity-filter"
import { pickRandomIn, shuffleArray } from "../../utils/random"
import { hasModeratorRights } from "../../utils/roles"
import { getDefaultRoomName } from "../../utils/room-name"
import { schemaEntries, schemaValues } from "../../utils/schemas"
import type PreparationRoom from "../preparation-room"

export function autoAssignPartner(
  state: PreparationRoom["state"],
  uid: string,
  registeredPairs: string[][] = []
) {
  if (state.gameMode !== GameMode.DOUBLE_UP) return
  const newUser = state.users.get(uid)
  if (!newUser) return

  // a tournament's partner is fixed even before they join, so the pair cannot
  // be broken by who arrives first
  const pairIndex = registeredPairs.findIndex((pair) => pair.includes(uid))
  if (pairIndex !== -1) {
    const partnerId = registeredPairs[pairIndex].find((id) => id !== uid)
    newUser.doubleUpPartnerId = partnerId ?? ""
    newUser.doubleUpTeamId = `team-${pairIndex}`
    const partner = partnerId ? state.users.get(partnerId) : undefined
    if (partner) {
      partner.doubleUpPartnerId = uid
      partner.doubleUpTeamId = `team-${pairIndex}`
    }
    return
  }
  const unpaired = schemaValues(state.users).find(
    (p) => p.uid !== uid && p.doubleUpPartnerId === ""
  )
  if (!unpaired) {
    newUser.doubleUpPartnerId = ""
    newUser.doubleUpTeamId = ""
    return
  }
  const allTeamIds = new Set(
    schemaValues(state.users)
      .map((p) => p.doubleUpTeamId)
      .filter((id) => id !== "")
  )
  let teamIndex = 0
  while (allTeamIds.has(`team-${teamIndex}`)) teamIndex++
  const teamId = `team-${teamIndex}`
  newUser.doubleUpPartnerId = unpaired.uid
  newUser.doubleUpTeamId = teamId
  unpaired.doubleUpPartnerId = uid
  unpaired.doubleUpTeamId = teamId
}

async function setVictoryRoadStanding(
  user: GameUser,
  userData: { eventPoints?: number; duoEventPoints?: number },
  room: PreparationRoom
) {
  const isDuo = room.state.gameMode === GameMode.DOUBLE_UP
  user.eventPoints =
    (isDuo ? userData.duoEventPoints : userData.eventPoints) ?? 0
  if (
    getCurrentGameEvent() !== GameEvent.VICTORY_ROAD ||
    user.eventPoints === 0
  ) {
    user.eventRank = 0
    return
  }
  const playersAhead = await UserMetadata.countDocuments(
    isDuo
      ? { duoEventPoints: { $gt: user.eventPoints } }
      : { eventPoints: { $gt: user.eventPoints } }
  )
  user.eventRank = playersAhead + 1
}

function getUserEloBadge(userData: { uid: string; duoElo?: number }): string {
  return getEloBadge(
    userData.duoElo ?? STARTING_ELO,
    getEloRank(userData.uid)
  )
}

export class OnJoinCommand extends Command<
  PreparationRoom,
  {
    client: Client<{ auth: UserRecord }>
    options: any
    auth: UserRecord
  }
> {
  async execute({ client, options, auth }) {
    try {
      if (await isPlayerTimeout(this.room.presence, client.auth.uid)) {
        client.leave(CloseCodes.USER_TIMEOUT)
        return
      }

      const pendingGame = await getPendingGame(
        this.room.presence,
        client.auth.uid
      )
      // if (pendingGame != null && !pendingGame.isExpired) {
      //   client.leave(CloseCodes.USER_IN_ANOTHER_GAME)
      //   return
      // }

      // a tournament lobby has no owner: its settings and start are not a
      // player's
      if (
        this.state.ownerId == "" &&
        !this.room.isTournamentLobby &&
        (this.state.gameMode === GameMode.CUSTOM_LOBBY || this.state.gameMode === GameMode.DOUBLE_UP)
      ) {
        this.state.ownerId = auth.uid
      }

      const u = await UserMetadata.findOne(
        { uid: auth.uid },
        "-pokemonCollection"
      ).lean()
      if (!u) {
        client.leave(CloseCodes.USER_NOT_AUTHENTICATED)
        return
      }

      if (this.state.users.has(auth.uid)) {
        const user = this.state.users.get(auth.uid)!
        user.eloBadge = getUserEloBadge(u)
        await setVictoryRoadStanding(user, u, this.room)
        this.state.addMessage({
          authorId: "server",
          payload: `${user.name} is back.`,
          avatar: user.avatar
        })
      } else {
        const nbHumanPlayers = schemaValues(this.state.users).filter(
          (u) => !u.isBot
        ).length
        const isAdmin = u.role === Role.ADMIN
        if (nbHumanPlayers >= MAX_PLAYERS_PER_GAME && !isAdmin) {
          client.leave(CloseCodes.ROOM_FULL)
          return
        }

        if (
          this.state.gameMode === GameMode.RANKED &&
          u.level < GADGETS.certificate.levelRequired
        ) {
          client.leave(CloseCodes.USER_RANK_TOO_LOW)
          return
        }

        const joiningUser = new GameUser(
          u.uid,
          u.displayName,
          u.games,
          u.avatar,
          false,
          false,
          u.title,
          u.role,
          auth.email === undefined && auth.photoURL === undefined,
          u.twitchLogin ?? "",
          u.twitchDisplayName ?? ""
        )
        joiningUser.eloBadge = getUserEloBadge(u)
        await setVictoryRoadStanding(joiningUser, u, this.room)
        this.state.users.set(client.auth.uid, joiningUser)
        this.room.updatePlayersInfo()

        // auto-pair in Double Up mode
        autoAssignPartner(this.state, u.uid, this.room.doubleUpPairs)

        if (u.uid == this.state.ownerId) {
          // logger.debug(user.displayName);
          this.state.ownerName = u.displayName
          this.room.setMetadata({
            ownerName: this.state.ownerName
          })
        }

        if (this.state.gameMode !== GameMode.CUSTOM_LOBBY  && this.state.gameMode !== GameMode.DOUBLE_UP) {
          this.clock.setTimeout(() => {
            if (
              this.state.users.has(u.uid) &&
              !this.state.users.get(u.uid)!.ready
            ) {
              this.state.users.delete(u.uid)
              client.leave(CloseCodes.USER_KICKED) // kick clients that can't auto-ready in time. Still investigating why this happens for some people
            }
          }, 10000)
        }

        this.state.addMessage({
          authorId: "server",
          payload: `${u.displayName} joined.`,
          avatar: u.avatar
        })
      }

      while (this.state.users.size > MAX_PLAYERS_PER_GAME) {
        // delete a random bot to make room
        const users = schemaEntries(this.state.users)
        const entryToDelete = users.find(([key, user]) => user.isBot)
        if (entryToDelete) {
          const [key, bot] = entryToDelete
          this.room.state.addMessage({
            authorId: "server",
            avatar: bot.avatar,
            payload: `Bot ${bot.name} removed to make room for new player.`
          })
          this.state.users.delete(key)
          // the newcomer was paired before this bot left, so its partner is
          // freed and teamed with whoever is still alone, usually the newcomer
          const partnerOfRemovedBot = schemaValues(this.state.users).find(
            (user) => user.doubleUpPartnerId === key
          )
          if (partnerOfRemovedBot) {
            partnerOfRemovedBot.doubleUpPartnerId = ""
            partnerOfRemovedBot.doubleUpTeamId = ""
            autoAssignPartner(this.state, partnerOfRemovedBot.uid)
          }
        } else {
          throw new Error(
            `There is more than 8 players in the lobby which was not supposed to happen`
          )
        }
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnGameStartRequestCommand extends Command<
  PreparationRoom,
  {
    client?: Client
  }
> {
  async execute({ client }: { client?: Client } = {}) {
    try {
      if (this.state.gameStartedAt != null) {
        return // game already started
      }
      if (client && this.room.isTournamentLobby) return
      let allUsersReady = true
      let nbHumanPlayers = 0

      this.state.users.forEach((user: GameUser) => {
        if (!user.ready) {
          allUsersReady = false
        }
        if (!user.isBot) {
          nbHumanPlayers++
        }
      })

      const isGuide = this.state.gameMode === GameMode.GUIDE

      if (
        !isGuide &&
        !this.room.isTournamentLobby &&
        nbHumanPlayers < MIN_HUMAN_PLAYERS &&
        process.env.MODE !== "dev"
      ) {
        this.state.addMessage({
          authorId: "Server",
          payload: `Due to the current high traffic on the game, to limit the resources used server side, only games with a minimum of ${MIN_HUMAN_PLAYERS} players are authorized.`,
          avatar: "0054/Surprised"
        })
        return
      }

      if (!isGuide && this.state.users.size < 2) {
        this.state.addMessage({
          authorId: "Server",
          payload: `Add bots or wait for more players to join your room.`,
          avatar: "0079/Sigh"
        })
        return
      }

      if (this.state.gameMode === GameMode.DOUBLE_UP) {
        if (this.state.users.size < 4) {
          this.state.addMessage({
            authorId: "Server",
            payload: `Double Up requires at least 4 players.`,
            avatar: "0079/Sigh"
          })
          return
        }
        if (this.state.users.size % 2 !== 0) {
          this.state.addMessage({
            authorId: "Server",
            payload: `Double Up requires an even number of players.`,
            avatar: "0079/Sigh"
          })
          return
        }
      }

      if (!allUsersReady && (this.state.gameMode === GameMode.CUSTOM_LOBBY || this.state.gameMode === GameMode.DOUBLE_UP)) {
        this.state.addMessage({
          authorId: "Server",
          payload: `Not all players are ready.`,
          avatar: "0079/Sigh"
        })
        return
      }

      /*let freeMemory = os.freemem()
      let totalMemory = os.totalmem()
      logger.info(
          `Memory freemem/totalmem: ${(
            (100 * freeMemory) /
            totalMemory
          ).toFixed(2)} % free (${totalMemory - freeMemory} / ${totalMemory})`
        )*/
      const freeMemory = memoryUsage().heapUsed
      const totalMemory = memoryUsage().heapTotal
      /*logger.info(
          `Memory heapUsed/heapTotal: ${(
            (100 * freeMemory) /
            totalMemory
          ).toFixed(2)} % free (${totalMemory - freeMemory} / ${totalMemory})`
        )*/

      if (freeMemory < 0.1 * totalMemory) {
        // if less than 10% free memory available, prevents starting another game to avoid out of memory crash
        this.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `Too many players are currently playing and the server is running out of memory. Try again in a few minutes, and avoid playing with bots. Sorry for the inconvenience.`,
          avatar: "0025/Pain"
        })
      } else if (
        freeMemory < 0.2 * totalMemory &&
        nbHumanPlayers < MAX_PLAYERS_PER_GAME
      ) {
        // if less than 20% free memory available, prevents starting a game with bots
        this.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `Too many players are currently playing and the server is running out of memory. To save resources, only lobbys with ${MAX_PLAYERS_PER_GAME} human players are enabled. Sorry for the inconvenience.`,
          avatar: "0025/Pain"
        })
      } else if (
        !isGuide &&
        freeMemory < 0.4 * totalMemory &&
        nbHumanPlayers === 1
      ) {
        // if less than 40% free memory available, prevents starting a game solo
        this.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `Too many players are currently playing and the server is running out of memory. To save resources, solo games have been disabled. Please wait for more players to join the lobby before starting the game. Sorry for the inconvenience.`,
          avatar: "0025/Pain"
        })
      } else {
        this.state.gameStartedAt = new Date().toISOString()
        this.room.lock()
        this.room.autoDispose = true // re-enable auto dispose for tournament games

        if (this.state.gameMode === GameMode.DOUBLE_UP) {
          const userList = schemaValues(this.state.users)
          const paired: Set<string> = new Set()
          let teamIndex = 0

          // honor lobby selections first
          userList.forEach((a) => {
            if (paired.has(a.uid) || !a.doubleUpPartnerId) return
            const b = this.state.users.get(a.doubleUpPartnerId)
            if (!b || paired.has(b.uid)) return
            const teamId = `team-${teamIndex++}`
            a.doubleUpTeamId = teamId
            b.doubleUpTeamId = teamId
            paired.add(a.uid)
            paired.add(b.uid)
          })

          // randomly pair remaining unpaired users
          const unpaired = shuffleArray(userList.filter((u) => !paired.has(u.uid)))
          for (let i = 0; i < unpaired.length - 1; i += 2) {
            const a = unpaired[i], b = unpaired[i + 1]
            const teamId = `team-${teamIndex++}`
            a.doubleUpPartnerId = b.uid
            a.doubleUpTeamId = teamId
            b.doubleUpPartnerId = a.uid
            b.doubleUpTeamId = teamId
          }
        }

        const gameRoom = await matchMaker.createRoom("game", {
          users: Object.fromEntries(schemaEntries(this.state.users)),
          name: this.state.name,
          ownerName: this.state.ownerName,
          preparationId: this.room.roomId,
          gameMode: this.state.gameMode,
          specialGameRule: this.state.specialGameRule,
          scribbleExtended: this.state.scribbleExtended,
          blessingsEnabled: this.state.blessingsEnabled,
          blessingsUnderTest: this.state.blessingsUnderTest,
          whimsy: this.state.whimsy,
          tournamentId: this.room.metadata?.tournamentId,
          bracketId: this.room.metadata?.bracketId,
          guideSynergy: this.state.guideSynergy,
          dailyDuel: this.room.metadata?.dailyDuel ?? false,
          tournamentFinal: this.room.metadata?.tournamentFinal ?? false
        })

        this.state.users.forEach((user) => {
          setPendingGame(this.room.presence, user.uid, gameRoom.roomId)
        })

        this.room.presence.publish("game-started", {
          gameId: gameRoom.roomId,
          preparationId: this.room.roomId
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnNewMessageCommand extends Command<
  PreparationRoom,
  { client: Client; message: string }
> {
  async execute({ client, message }: { client: Client; message: string }) {
    try {
      const user = this.state.users.get(client.auth.uid)
      if (!user || user.anonymous) return

      if (message.startsWith(SEASON_EMOTE_PREFIX)) {
        const portrait = getSeasonEmotePortrait(message)
        if (!portrait) return
        const owner = await UserMetadata.findOne(
          { uid: user.uid },
          "seasonPortraits"
        )
        if (
          !isSeasonEmoteAllowed(portrait, owner?.seasonPortraits, user.avatar)
        ) {
          return
        }
        this.state.addMessage({
          author: user.name,
          authorId: user.uid,
          avatar: user.avatar,
          payload: message
        })
        return
      }

      const MAX_MESSAGE_LENGTH = 250
      message = cleanProfanity(message.substring(0, MAX_MESSAGE_LENGTH))
      if (message != "") {
        this.state.addMessage({
          author: user.name,
          authorId: user.uid,
          avatar: user.avatar,
          payload: message
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class RemoveMessageCommand extends Command<
  PreparationRoom,
  { client: Client; messageId: string }
> {
  execute({ client, messageId }: { client: Client; messageId: string }) {
    try {
      const user = this.state.users.get(client.auth.uid)
      if (
        user &&
        user.role &&
        hasModeratorRights(user.role)
      ) {
        this.state.removeMessage(messageId)
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnRoomNameCommand extends Command<
  PreparationRoom,
  {
    client: Client
    message: string
  }
> {
  execute({ client, message: roomName }) {
    roomName = cleanProfanity(roomName)
    try {
      const user = this.state.users.get(client.auth?.uid)
      if (
        this.state.name != roomName &&
        (client.auth?.uid == this.state.ownerId ||
          (user && hasModeratorRights(user.role)))
      ) {
        this.room.setName(roomName)
        this.state.name = roomName
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnRoomPasswordCommand extends Command<
  PreparationRoom,
  {
    client: Client
    message: string
  }
> {
  execute({ client, message: password }) {
    try {
      if (
        client.auth?.uid == this.state.ownerId &&
        this.state.password != password
      ) {
        this.room.setPassword(password)
        this.state.password = password
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnRoomChangeSpecialRule extends Command<
  PreparationRoom,
  {
    client: Client
    specialRule: SpecialGameRule | null
  }
> {
  async execute({ client, specialRule }) {
    try {
      const u = await UserMetadata.findOne(
        { uid: client.auth?.uid },
        "role"
      ).lean()
      if (!u) {
        client.leave(CloseCodes.USER_NOT_AUTHENTICATED)
        return
      }

      // Duo rolls its Scribble rule at game start, only admins may pin one
      if (
        this.state.gameMode === GameMode.DOUBLE_UP &&
        specialRule != null &&
        u.role !== Role.ADMIN
      ) {
        return
      }

      if (client.auth?.uid == this.state.ownerId) {
        /* the other half of the blessings/scribble exclusion: picking a rule
           turns the festival off, mirroring how enabling it clears the rule */
        const festivalCleared = specialRule != null && this.state.blessingsEnabled
        if (festivalCleared) {
          this.state.blessingsEnabled = false
          this.room.setBlessingsEnabled(false)
          this.room.state.addMessage({
            author: "Server",
            authorId: "server",
            payload:
              "Jirachi's Wish Festival has been turned off: it cannot run alongside a Smeargle's Scribble rule.",
            avatar: this.state.users.get(client.auth.uid)?.avatar
          })
        }
        this.state.specialGameRule = specialRule
        this.room.setSpecialGameRule(specialRule)
        // a pinned rule replaces the random roll
        if (specialRule != null && this.state.whimsy) {
          this.state.whimsy = false
          this.room.setWhimsy(false)
        }
        // const leader = this.state.users.get(client.auth.uid)
        // this.room.state.addMessage({
        //   author: "Server",
        //   authorId: "server",
        //   payload: `Smeargle's Scribble mode has been ${
        //     specialRule ? "enabled" : "disabled"
        //   } for this game. Players need to ready again.`,
        //   avatar: leader?.avatar
        // })

        this.state.users.forEach((user) => {
          if (!user.isBot) user.ready = false
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnChangeScribbleExtendedCommand extends Command<
  PreparationRoom,
  {
    client: Client
    extended: boolean
  }
> {
  execute({ client, extended }) {
    try {
      // Scribble has no lobby owner, so any player in the room may toggle it;
      // other game modes keep this owner-gated
      const isAllowed =
        this.state.gameMode === GameMode.SCRIBBLE ||
        client.auth?.uid === this.state.ownerId
      if (isAllowed && this.state.scribbleExtended != extended) {
        this.state.scribbleExtended = extended
        this.room.setScribbleExtended(extended)
        const author = this.state.users.get(client.auth?.uid ?? "")
        this.room.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `${
            extended ? "Extended (150 HP)" : "Standard (100 HP)"
          } mode has been enabled for this game. Players need to ready again.`,
          avatar: author?.avatar
        })

        this.state.users.forEach((user) => {
          if (!user.isBot) user.ready = false
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnChangeBlessingsEnabledCommand extends Command<
  PreparationRoom,
  {
    client: Client
    enabled: boolean
  }
> {
  execute({ client, enabled }) {
    try {
      const user = this.state.users.get(client.auth?.uid ?? "")
      const isAllowed = !this.state.whimsy && user?.role === Role.ADMIN
      if (isAllowed && this.state.blessingsEnabled !== enabled) {
        this.state.blessingsEnabled = enabled
        // blessings are not playtested alongside a scribble rule
        const ruleCleared = enabled && this.state.specialGameRule != null
        if (ruleCleared) this.state.specialGameRule = null

        this.room.setBlessingsEnabled(enabled)
        this.room.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `Blessings have been ${
            enabled ? "enabled" : "disabled"
          } for this game.${
            ruleCleared ? " Smeargle's Scribble rule has been turned off." : ""
          } Players need to ready again.`,
          avatar: user?.avatar
        })

        this.state.users.forEach((user) => {
          if (!user.isBot) user.ready = false
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnChangeWhimsyCommand extends Command<
  PreparationRoom,
  {
    client: Client
    whimsy: boolean
  }
> {
  execute({ client, whimsy }) {
    try {
      const user = this.state.users.get(client.auth?.uid ?? "")
      const isAllowed =
        (client.auth?.uid === this.state.ownerId ||
          hasModeratorRights(user?.role)) &&
        this.state.gameMode === GameMode.DOUBLE_UP
      if (isAllowed && this.state.whimsy !== whimsy) {
        // the room keeps a name the owner typed, but follows the toggle otherwise
        if (this.state.name === getDefaultRoomName(this.state.gameMode, !whimsy)) {
          this.state.name = getDefaultRoomName(this.state.gameMode, whimsy)
          this.room.setName(this.state.name)
        }
        this.state.whimsy = whimsy
        this.room.setWhimsy(whimsy)
        this.room.state.addMessage({
          author: "Server",
          authorId: "server",
          payload: `Whimsy Weekend rules have been ${
            whimsy ? "enabled" : "disabled"
          } for this game. Players need to ready again.`,
          avatar: user?.avatar
        })

        this.state.users.forEach((user) => {
          if (!user.isBot) user.ready = false
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnChangeGameModificationCommand extends Command<
  PreparationRoom,
  {
    client: Client
    modification: GameModification
  }
> {
  execute({ client, modification }) {
    try {
      const user = this.state.users.get(client.auth?.uid ?? "")
      const isAllowed =
        (client.auth?.uid === this.state.ownerId ||
          hasModeratorRights(user?.role)) &&
        (this.state.gameMode === GameMode.CUSTOM_LOBBY ||
          this.state.gameMode === GameMode.DOUBLE_UP) &&
        Object.values(GameModification).includes(modification)
      // Scribble again is how a pinned rule goes back to a random roll
      const isUnchanged =
        getGameModification(this.state) === modification &&
        !(
          modification === GameModification.SCRIBBLE &&
          this.state.specialGameRule != null
        )
      if (!isAllowed || isUnchanged) return

      const previousDefaultName = getDefaultRoomName(
        this.state.gameMode,
        this.state.whimsy
      )
      this.state.blessingsEnabled = modification === GameModification.WISHES
      this.state.whimsy = modification === GameModification.SCRIBBLE
      this.state.specialGameRule = null
      this.room.setSpecialGameRule(null)
      this.room.setBlessingsEnabled(this.state.blessingsEnabled)
      this.room.setWhimsy(this.state.whimsy)
      // the room keeps a name the owner typed, but follows the modification otherwise
      if (this.state.name === previousDefaultName) {
        this.state.name = getDefaultRoomName(
          this.state.gameMode,
          this.state.whimsy
        )
        this.room.setName(this.state.name)
      }

      this.state.users.forEach((user) => {
        if (!user.isBot) user.ready = false
      })
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnChangeBlessingsUnderTestCommand extends Command<
  PreparationRoom,
  {
    client: Client
    blessings: Blessing[]
  }
> {
  execute({ client, blessings }) {
    try {
      if (process.env.MODE !== "dev") return
      const validBlessings = (blessings ?? []).filter(
        (blessing) => blessing in Blessings
      )
      this.state.blessingsUnderTest = validBlessings
      this.room.state.addMessage({
        author: "Server",
        authorId: "server",
        payload:
          validBlessings.length > 0
            ? `Blessing pool restricted to ${validBlessings.length} blessing(s) under test.`
            : "Blessing pool restored to every blessing.",
        avatar: this.state.users.get(client.auth?.uid ?? "")?.avatar
      })
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnKickPlayerCommand extends Command<
  PreparationRoom,
  {
    client: Client
    message: string
  }
> {
  execute({ client, message: userId }) {
    try {
      const user = this.state.users.get(client.auth?.uid)
      if (
        client.auth?.uid === this.state.ownerId ||
        (user && hasModeratorRights(user.role))
      ) {
        this.room.clients.forEach((cli) => {
          if (cli.auth?.uid === userId && this.state.users.has(userId)) {
            const user = this.state.users.get(userId)!
            if (user.role === Role.BASIC) {
              this.room.state.addMessage({
                author: "Server",
                authorId: "server",
                payload: `${user.name} was kicked out of the room`,
                avatar: this.state.users.get(client.auth.uid)?.avatar
              })
              this.state.users.delete(userId)
              const partner = this.state.users.get(user.doubleUpPartnerId)
              if (partner) {
                partner.doubleUpPartnerId = ""
                partner.doubleUpTeamId = ""
                autoAssignPartner(
                  this.state,
                  partner.uid,
                  this.room.doubleUpPairs
                )
              }
              this.room.setMetadata({
                blacklist: this.room.metadata.blacklist.concat(userId)
              })
              // kicking removes the user from state before `leave` fires, so
              // OnLeaveCommand can't reassign ownership — do it here if the
              // kicked player was the host
              if (userId === this.state.ownerId) {
                const newOwner = schemaValues(this.state.users).find(
                  (u) => u.uid !== userId && !u.isBot
                )
                if (newOwner) {
                  this.state.ownerId = newOwner.uid
                  this.state.ownerName = newOwner.name
                  this.room.setMetadata({ ownerName: this.state.ownerName })
                  this.room.state.addMessage({
                    authorId: "server",
                    payload: `The new room leader is ${newOwner.name}`,
                    avatar: newOwner.avatar
                  })
                }
              }
              cli.leave(CloseCodes.USER_KICKED)
            } else {
              this.room.state.addMessage({
                author: "Server",
                authorId: "server",
                payload: `${this.state.ownerName} tried to kick a moderator (${user.name}).`,
                avatar: "0068/Normal"
              })
            }
          }
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnLeaveCommand extends Command<
  PreparationRoom,
  {
    client: Client
    consented: boolean
  }
> {
  execute({ client, consented }) {
    try {
      if (client.auth?.uid) {
        const user = this.state.users.get(client.auth?.uid)
        if (user) {
          this.room.state.addMessage({
            authorId: "server",
            payload: `${user.name} left.`,
            avatar: user.avatar
          })
          const partnerIdBeforeLeave = user.doubleUpPartnerId
          if (partnerIdBeforeLeave) {
            const partner = this.state.users.get(partnerIdBeforeLeave)
            if (partner) {
              partner.doubleUpPartnerId = ""
              partner.doubleUpTeamId = ""
            }
          }
          this.state.users.delete(client.auth.uid)
          this.room.updatePlayersInfo()
          if (partnerIdBeforeLeave) {
            autoAssignPartner(
              this.state,
              partnerIdBeforeLeave,
              this.room.doubleUpPairs
            )
          }

          if (client.auth.uid === this.state.ownerId) {
            const newOwner = schemaValues(this.state.users).find(
              (user) => user.uid !== this.state.ownerId && !user.isBot
            )
            if (newOwner) {
              this.state.ownerId = newOwner.uid
              this.state.ownerName = newOwner.name
              this.room.setMetadata({ ownerName: this.state.ownerName })
              // keep a custom scribble room name; only default-rename otherwise
              this.room.state.addMessage({
                authorId: "server",
                payload: `The new room leader is ${newOwner.name}`,
                avatar: newOwner.avatar
              })
            }
          }
        }
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnToggleReadyCommand extends Command<
  PreparationRoom,
  {
    client: Client
    ready: boolean
  }
> {
  execute({ client, ready }) {
    try {
      // cannot toggle ready in classic / ranked / tournament game mode
        if (this.room.state.gameMode !== GameMode.CUSTOM_LOBBY && this.room.state.gameMode !== GameMode.DOUBLE_UP && ready !== true)
        return

      // logger.debug(this.state.users.get(client.auth.uid).ready);
      if (client.auth?.uid && this.state.users.has(client.auth.uid)) {
        const user = this.state.users.get(client.auth.uid)!
        user.ready = ready
      }

      /* A guide room holds one player and has nothing to configure, so it
         starts the moment that player reports ready. Waiting for ready rather
         than starting on join matters: the client only registers its GAME_START
         handler after the join resolves, so starting any earlier broadcasts
         into the void and strands it on the preparation screen. */
      if (this.state.gameMode === GameMode.GUIDE) {
        return new OnGameStartRequestCommand()
      }

      const nbExpectedPlayers =
        this.room.metadata?.whitelist &&
        this.room.metadata?.whitelist.length > 0
          ? max(MAX_PLAYERS_PER_GAME)(this.room.metadata?.whitelist.length)
          : MAX_PLAYERS_PER_GAME

      if (
        (this.room.isTournamentLobby ||
          (this.state.gameMode !== GameMode.CUSTOM_LOBBY &&
            this.state.gameMode !== GameMode.DOUBLE_UP)) &&
        this.state.users.size === nbExpectedPlayers &&
        schemaValues(this.state.users).every((user) => user.ready)
      ) {
        // auto start when ranked lobby is full and all ready
        this.room.state.addMessage({
          authorId: "server",
          payload: "Lobby is full, starting match in 5 seconds..."
        })

        return new CheckAutoStartRoom()
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class CheckAutoStartRoom extends Command<PreparationRoom, void> {
  async execute() {
    try {
      this.state.abortOnPlayerLeave = new AbortController()
      const signal = this.state.abortOnPlayerLeave.signal

      await setTimeout(5000, null, { signal })

      this.room.state.addMessage({
        authorId: "server",
        payload: "Starting match..."
      })

      if ([GameMode.RANKED, GameMode.SCRIBBLE].includes(this.state.gameMode)) {
        // open another one
        this.room.presence.publish("lobby-full", {
          gameMode: this.state.gameMode
        })
      }

      return this.room.isTournamentLobby
        ? new StartTournamentLobbyCommand()
        : new OnGameStartRequestCommand()
    } catch (e) {
      this.room.state.addMessage({
        authorId: "server",
        payload: "Waiting for the room to fill up."
      })
    }
  }
}

type OnAddBotPayload = {
  type:
    | IBot
    | BotDifficulty
    | { difficulty: BotDifficulty; count: number }
  user: IGameUser
}

const ROMAN_NUMERAL_STEPS: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"]
]

function toRomanNumeral(value: number) {
  let rest = value
  let numeral = ""
  for (const [step, letters] of ROMAN_NUMERAL_STEPS) {
    while (rest >= step) {
      numeral += letters
      rest -= step
    }
  }
  return numeral
}

// players have no strength, so a Duelist carries a neutral one
const DUELIST_BOT_ELO = 1000

type SeatedBot = Pick<IBot, "id" | "avatar" | "elo"> & {
  name: string
  title?: Title
}

// an emptied range falls back to the bots closest to it, so a Beginner pick
// never brings a 1500 strength bot
const CLOSEST_BOTS_FALLBACK = 3

export class OnAddBotCommand extends Command<PreparationRoom, OnAddBotPayload> {
  async execute(data: OnAddBotPayload) {
    try {
      // a tournament lobby seats only its registered teams
      if (this.room.isTournamentLobby) return
      const { type } = data
      if (typeof type === "object" && "difficulty" in type) {
        // one after another, so each pick sees the bots already seated
        const seatsLeft = MAX_PLAYERS_PER_GAME - this.state.users.size
        const count = Math.max(0, Math.min(type.count, seatsLeft))
        for (let added = 0; added < count; added++) {
          const bot = await this.pickBotByDifficulty(type.difficulty)
          if (!bot || !this.seatBot(bot)) return
        }
        return
      }
      if (this.isRoomFull()) return
      // a Duelist picked by hand is seated from the server's run, never from
      // what the client sent
      const bot =
        typeof type !== "object"
          ? await this.pickBotByDifficulty(type)
          : isChampionBotId(type.id)
            ? await this.pickChampionBot(null, type.id)
            : type
      if (bot) this.seatBot(bot)
    } catch (error) {
      logger.error(error)
    }
  }

  isRoomFull() {
    if (this.state.users.size < MAX_PLAYERS_PER_GAME) return false
    this.room.state.addMessage({ authorId: "server", payload: "Room is full" })
    return true
  }

  async pickBotByDifficulty(
    difficulty: BotDifficulty
  ): Promise<SeatedBot | undefined> {
    const replaySource = getReplaySource(difficulty)
    if (replaySource) return this.pickChampionBot(replaySource)
    const seatedBots = new Array<string>()
    this.state.users.forEach((value: GameUser, key: string) => {
      if (value.isBot) seatedBots.push(key)
    })
    if (difficulty === BotDifficulty.TESTING) {
      if (!TESTING_BOTS_ENABLED) return undefined
      const testingBots = await BotV2.find(
        { id: { $nin: seatedBots }, testing: true },
        "avatar elo name id"
      )
      if (testingBots.length <= 0) {
        this.room.state.addMessage({
          authorId: "server",
          payload: "Error: No testing bots found"
        })
        return undefined
      }
      return pickRandomIn(testingBots) as unknown as IBot
    }
    const range = getBotEloRange(difficulty)
    const available = await BotV2.find(
      { id: { $nin: seatedBots }, approved: true, testing: { $ne: true } },
      "avatar elo name id"
    )
    const inRange = available.filter((bot) => isEloInRange(bot.elo, range))
    const candidates =
      inRange.length > 0
        ? inRange
        : available
            .sort(
              (a, b) =>
                distanceToEloRange(a.elo, range) -
                distanceToEloRange(b.elo, range)
            )
            .slice(0, CLOSEST_BOTS_FALLBACK)
    if (candidates.length <= 0) {
      this.room.state.addMessage({
        authorId: "server",
        payload: "Error: No bots found"
      })
      return undefined
    }
    return pickRandomIn(candidates) as unknown as IBot
  }

  async pickChampionBot(
    source: ChampionRunSource | null,
    requestedId?: string
  ): Promise<SeatedBot | undefined> {
    if (!this.state.blessingsEnabled) return undefined
    const choices = (await fetchChampionBotChoices()).filter(
      (choice) =>
        !this.state.users.has(choice.id) &&
        (source === null || choice.source === source) &&
        (requestedId === undefined || choice.id === requestedId)
    )
    if (choices.length <= 0) {
      this.room.state.addMessage({
        authorId: "server",
        payload: "Error: No champion runs found"
      })
      return undefined
    }
    const choice = pickRandomIn(choices)
    return {
      id: choice.id,
      name: this.uniqueDuelistName(choice.name),
      avatar: choice.avatar,
      elo: DUELIST_BOT_ELO,
      title: choice.source === "tournament" ? Title.CHAMPION : Title.DUELIST
    }
  }

  uniqueDuelistName(winnerName: string) {
    const takenNames = new Set<string>()
    this.state.users.forEach((user) => takenNames.add(user.name))
    let copy = 1
    let name = winnerName
    while (takenNames.has(name)) {
      copy++
      name = `${winnerName} ${toRomanNumeral(copy)}`
    }
    return name
  }

  seatBot(bot: SeatedBot) {
    // checked again because of the async request ahead
    if (this.isRoomFull()) return false
    const botUser = new GameUser(
      bot.id,
      bot.name,
      99, // arbitrary number of games played
      bot.avatar,
      true,
      true,
      bot.title ?? "",
      Role.BOT,
      false
    )
    botUser.elo = bot.elo
    this.state.users.set(bot.id, botUser)
    this.room.updatePlayersInfo()
    autoAssignPartner(this.state, bot.id)
    return true
  }
}

export class OnRemoveBotCommand extends Command<
  PreparationRoom,
  {
    target?: string | undefined
    user?: IGameUser | undefined
  }
> {
  execute({ target, user }) {
    try {
      const name = this.state.users.get(target)?.name
      const bot = this.state.users.get(target)
      if (bot?.doubleUpPartnerId) {
        const partner = this.state.users.get(bot.doubleUpPartnerId)
        if (partner) {
          partner.doubleUpPartnerId = ""
          partner.doubleUpTeamId = ""
        }
      }
      if (name) {
        this.state.users.delete(target)
      }
      if (bot?.doubleUpPartnerId) {
        autoAssignPartner(
          this.state,
          bot.doubleUpPartnerId,
          this.room.doubleUpPairs
        )
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnSelectPartnerCommand extends Command<
  PreparationRoom,
  {
    client: Client
    partnerId: string
  }
> {
  execute({ client, partnerId }) {
    try {
      const uid = client.auth?.uid
      if (!uid || this.room.isTournamentLobby) return
      const user = this.state.users.get(uid)
      if (!user) return
      if (user.doubleUpPartnerId === partnerId) {
        const oldPartner = this.state.users.get(partnerId)
        if (oldPartner) {
          oldPartner.doubleUpPartnerId = ""
          oldPartner.doubleUpTeamId = ""
          if (!oldPartner.isBot) oldPartner.ready = false
        }
        user.doubleUpPartnerId = ""
        user.doubleUpTeamId = ""
        if (!user.isBot) user.ready = false
        return  // just return, no auto-assign
      }

      const target = this.state.users.get(partnerId)
      if (!target) return
      if (target.ready || user.ready) return

      // save old partner ids before clearing
      const userOldPartnerId = user.doubleUpPartnerId
      const targetOldPartnerId = target.doubleUpPartnerId

      // clear previous partners
      if (userOldPartnerId) {
        const oldPartner = this.state.users.get(userOldPartnerId)
        if (oldPartner) {
          oldPartner.doubleUpPartnerId = ""
          oldPartner.doubleUpTeamId = ""
          if (!oldPartner.isBot) oldPartner.ready = false
        }
      }
      if (targetOldPartnerId) {
        const oldPartner = this.state.users.get(targetOldPartnerId)
        if (oldPartner) {
          oldPartner.doubleUpPartnerId = ""
          oldPartner.doubleUpTeamId = ""
          if (!oldPartner.isBot) oldPartner.ready = false
        }
      }

      // find lowest available team index for new pair
      const allTeamIds = new Set(
        schemaValues(this.state.users)
          .map((u) => u.doubleUpTeamId)
          .filter((id) => id !== "")
      )
      let teamIndex = 0
      while (allTeamIds.has(`team-${teamIndex}`)) teamIndex++
      const teamId = `team-${teamIndex}`
      allTeamIds.add(teamId) // mark as taken before orphan search

      user.doubleUpPartnerId = partnerId
      user.doubleUpTeamId = teamId
      target.doubleUpPartnerId = uid
      target.doubleUpTeamId = teamId

      // pair orphans with each other if both had partners
      if (userOldPartnerId && targetOldPartnerId) {
        const orphanA = this.state.users.get(userOldPartnerId)
        const orphanB = this.state.users.get(targetOldPartnerId)
        if (orphanA && orphanB) {
          let ti = 0
          while (allTeamIds.has(`team-${ti}`)) ti++
          orphanA.doubleUpPartnerId = targetOldPartnerId
          orphanA.doubleUpTeamId = `team-${ti}`
          orphanB.doubleUpPartnerId = userOldPartnerId
          orphanB.doubleUpTeamId = `team-${ti}`
        }
      } else {
        if (userOldPartnerId) {
          autoAssignPartner(this.state, userOldPartnerId)
        }
        if (targetOldPartnerId) {
          autoAssignPartner(this.state, targetOldPartnerId)
        }
      }

    } catch (error) {
      logger.error(error)
    }
  }
}

// plays the teams that turned up in full; the others forfeit with 0 points,
// and a lone full team wins without a game
export class StartTournamentLobbyCommand extends Command<PreparationRoom, void> {
  async execute() {
    try {
      if (this.state.gameStartedAt != null || this.room.tournamentLobbyStarting)
        return
      this.room.tournamentLobbyStarting = true

      const teams = [...this.state.tournamentTeams].map((team) => ({
        name: team.name,
        playersId: [...team.playersId]
      }))
      const completeTeams = teams.filter((team) =>
        team.playersId.every((id) => this.state.users.has(id))
      )
      const forfeitingPlayers = teams
        .filter((team) => !completeTeams.includes(team))
        .flatMap((team) => {
          this.state.addMessage({
            authorId: "server",
            payload:
              team.playersId.length === 1
                ? `${team.name} did not show up: they forfeit and score 0 points.`
                : `${team.name} did not show up in full: they forfeit and score 0 points.`
          })
          return team.playersId
        })

      logger.info(
        `Tournament ${this.room.metadata?.tournamentId} lobby "${this.state.name}" (bracket ${this.room.metadata?.bracketId}) starting: ${completeTeams.length} full teams, forfeits: ${teams.filter((team) => !completeTeams.includes(team)).map((team) => team.name).join(", ") || "none"}`
      )

      if (completeTeams.length < 2) {
        this.room.presence.publish("tournament-match-end", {
          tournamentId: this.room.metadata?.tournamentId,
          bracketId: this.room.metadata?.bracketId,
          players: completeTeams.flatMap((team) =>
            team.playersId.map((id) => ({ id, rank: 1 }))
          )
        })
        this.room.disconnect(CloseCodes.TOURNAMENT_LOBBY_FORFEITED)
        return
      }

      // a lone partner cannot play Double Up, and a bot seat would be unfair
      // to the teams that came in full
      forfeitingPlayers.forEach((uid) => {
        if (!this.state.users.has(uid)) return
        this.state.users.delete(uid)
        this.room.clients
          .find((c) => c.auth?.uid === uid)
          ?.leave(CloseCodes.TOURNAMENT_PARTNER_MISSING)
      })

      this.state.users.forEach((user) => {
        user.ready = true
      })
      this.room.updatePlayersInfo()
      await this.room.dispatcher.dispatch(new OnGameStartRequestCommand())
    } catch (error) {
      logger.error(error)
    } finally {
      this.room.tournamentLobbyStarting = false
    }
  }
}
