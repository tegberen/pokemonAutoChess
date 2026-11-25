import { Dispatcher } from "@colyseus/command"
import {
  type Client,
  type ClientArray,
  CloseCode,
  type Delayed,
  Room
} from "colyseus"
import admin from "firebase-admin"
import type { UserRecord } from "firebase-admin/lib/auth/user-record"
import { MAX_PLAYERS_PER_GAME } from "../config"
import UserMetadata from "../models/mongo-models/user-metadata"
import { type IPreparationMetadata, Role, Transfer } from "../types"
import { CloseCodes } from "../types/enum/CloseCodes"
import type { EloRank } from "../types/enum/EloRank"
import { SpecialGameRule } from "../types/enum/SpecialGameRule"
import {
  type BotDifficulty,
  GameMode,
  type GameModification
} from "../types/enum/Game"
import type { Synergy } from "../types/enum/Synergy"
import type { IBot } from "../types/models/bot-v2"
import { logger } from "../utils/logger"
import { schemaValues } from "../utils/schemas"
import {
  autoAssignPartner,
  OnAddBotCommand,
  OnChangeNoEloCommand,
  OnChangeBlessingsEnabledCommand,
  OnChangeBlessingsUnderTestCommand,
  OnChangeGameModificationCommand,
  OnChangeScribbleExtendedCommand,
  OnChangeWhimsyCommand,
  OnGameStartRequestCommand,
  OnJoinCommand,
  OnKickPlayerCommand,
  OnLeaveCommand,
  OnNewMessageCommand,
  OnRemoveBotCommand,
  OnRoomChangeRankCommand,
  OnRoomChangeSpecialRule,
  OnRoomNameCommand,
  OnRoomPasswordCommand,
  OnToggleReadyCommand,
  RemoveMessageCommand,
  OnSelectPartnerCommand,
  StartTournamentLobbyCommand
} from "./commands/preparation-commands"
import PreparationState, {
  type TournamentLobbyTeamOption
} from "./states/preparation-state"

export default class PreparationRoom extends Room<{ state: PreparationState }> {
  dispatcher: Dispatcher<this>
  clients!: ClientArray<Client<{ auth: UserRecord }>>
  private roomPassword: string | null
  autoStartTimeout: Delayed | null = null
  // the timer, the admin and a full ready lobby can all ask at once
  tournamentLobbyStarting = false

  constructor() {
    super()
    this.dispatcher = new Dispatcher(this)
    this.maxClients = MAX_PLAYERS_PER_GAME
    this.roomPassword = null
  }

  get isTournamentLobby(): boolean {
    return this.state.tournamentTeams.length > 0
  }

  get isSoloWishesLobby(): boolean {
    return this.state.soloWishes
  }

  get doubleUpPairs(): string[][] {
    return this.state.tournamentTeams.map((team) => [...team.playersId])
  }

  async setName(name: string) {
    await this.setMetadata(<IPreparationMetadata>{
      name: name.slice(0, 30),
      type: "preparation"
    })
  }

  async setPassword(password: string | null) {
    const hasPassword = password && password.trim().length > 0
    await this.setMetadata(<IPreparationMetadata>{
      passwordProtected: hasPassword,
      type: "preparation"
    })
    this.roomPassword = hasPassword ? password : null
  }

  async setNoElo(noElo: boolean) {
    await this.setMetadata(<IPreparationMetadata>{ noElo })
  }

  async setMinMaxRanks(minRank: EloRank, maxRank: EloRank) {
    await this.setMetadata(<IPreparationMetadata>{
      minRank: minRank,
      maxRank: maxRank
    })
  }

  async setGameStarted(gameStartedAt: string) {
    await this.setMetadata(<IPreparationMetadata>{ gameStartedAt })
  }

  async setScribbleExtended(scribbleExtended: boolean) {
    await this.setMetadata(<IPreparationMetadata>{ scribbleExtended })
  }

  async setBlessingsEnabled(blessingsEnabled: boolean) {
    await this.setMetadata(<IPreparationMetadata>{ blessingsEnabled })
  }

  async setWhimsy(whimsy: boolean) {
    await this.setMetadata(<IPreparationMetadata>{ whimsy })
  }

  async setSpecialGameRule(specialGameRule: SpecialGameRule | null) {
    await this.setMetadata(<IPreparationMetadata>{ specialGameRule })
  }

  onCreate(options: {
    ownerId?: string
    roomName: string
    minRank?: EloRank
    maxRank?: EloRank
    gameMode: GameMode
    specialGameRule?: SpecialGameRule
    noElo?: boolean
    password?: string
    autoStartDelayInSeconds?: number
    whitelist?: string[]
    blacklist?: string[]
    tournamentTeams?: TournamentLobbyTeamOption[]
    blessingsEnabled?: boolean
    tournamentId?: string
    bracketId?: string
    whimsy?: boolean
    guideSynergy?: Synergy
    dailyDuel?: boolean
    rainbowFinale?: boolean
    soloWishes?: boolean
  }) {
    logger.info("create Preparation ", this.roomId)
    // logger.debug(options);
    //logger.info(`create ${options.roomName}`)

    // start the clock ticking
    this.clock.start()

    // logger.debug(defaultRoomName);
    this.state = new PreparationState(options)
    this.setPassword(options.password ?? null)
    this.setMetadata(<IPreparationMetadata>{
      // the cap is for names players type; tournament lobbies are named by us
      name: options.tournamentId
        ? options.roomName
        : options.roomName.slice(0, 30),
      ownerName: options.gameMode === GameMode.CLASSIC ? null : options.ownerId,
      minRank: options.minRank ?? null,
      maxRank: options.maxRank ?? null,
      noElo: options.noElo ?? false,
      gameMode: options.gameMode,
      whitelist: options.whitelist ?? [],
      blacklist: options.blacklist ?? [],
      playersInfo: [],
      tournamentId: options.tournamentId ?? null,
      bracketId: options.bracketId ?? null,
      gameStartedAt: null,
      passwordProtected: !!(
        options.password && options.password.trim().length > 0
      ),
      type: "preparation",
      scribbleExtended: false,
      whimsy: options.whimsy ?? false,
      blessingsEnabled: this.state.blessingsEnabled,
      specialGameRule: this.state.specialGameRule,
      dailyDuel: options.dailyDuel ?? false,
      rainbowFinale: options.rainbowFinale ?? false,
      soloWishes: options.soloWishes ?? false,
      autoStartAt: options.autoStartDelayInSeconds
        ? new Date(
            Date.now() + options.autoStartDelayInSeconds * 1000
          ).toISOString()
        : null
    })
    this.maxClients = 8
    if (
      options.gameMode === GameMode.TOURNAMENT ||
      options.tournamentId ||
      options.dailyDuel ||
      options.rainbowFinale ||
      options.soloWishes ||
      options.specialGameRule === SpecialGameRule.WILD_CARD
    ) {
      this.autoDispose = false
    }
    if (options.gameMode === GameMode.GUIDE) {
      // a guide run is solo and scripted, so the lobby has nothing to configure
      this.maxClients = 1
    }

    if (options.autoStartDelayInSeconds) {
      this.autoStartTimeout = this.clock.setTimeout(() => {
        if (this.isTournamentLobby) {
          this.dispatcher.dispatch(new StartTournamentLobbyCommand())
        } else if (this.state.gameStartedAt != null) {
          // game has started but the prep room is still open
          logger.debug(
            "game has started but the prep room is still open, forcing close"
          )
          this.disconnect(CloseCodes.NORMAL_CLOSURE)
          return
        } else if (this.state.users.size < 2) {
          // automatically remove lobbies with zero or one players
          this.disconnect(CloseCodes.ROOM_EMPTY)
        } else {
          this.dispatcher.dispatch(new OnGameStartRequestCommand())
        }
      }, options.autoStartDelayInSeconds * 1000)

      this.clock.setTimeout(
        () => {
          for (let t = 0; t < 10; t++) {
            this.clock.setTimeout(() => {
              this.state.addMessage({
                author: "Server",
                authorId: "server",
                payload: `Game is starting in ${10 - t}`,
                avatar: "0070/Normal"
              })
            }, t * 1000)
          }
        },
        (options.autoStartDelayInSeconds - 10) * 1000
      )

      this.clock.setTimeout(
        () => {
          for (let t = 0; t < 9; t++) {
            this.clock.setTimeout(
              () => {
                this.state.addMessage({
                  author: "Server",
                  authorId: "server",
                  payload: `Game will start automatically in ${10 - t} minute${
                    t !== 9 ? "s" : ""
                  }`,
                  avatar: "0340/Special1"
                })
              },
              t * 60 * 1000
            )
          }
        },
        (options.autoStartDelayInSeconds - 10 * 60) * 1000
      )
    }

    this.onMessage(Transfer.KICK, (client, message) => {
      logger.info(Transfer.KICK, this.roomName)
      try {
        this.dispatcher.dispatch(new OnKickPlayerCommand(), { client, message })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.CHANGE_ROOM_NAME, (client, message) => {
      logger.info(Transfer.CHANGE_ROOM_NAME, this.roomName)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnRoomNameCommand(), { client, message })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.CHANGE_ROOM_PASSWORD, (client, message) => {
      logger.info(Transfer.CHANGE_ROOM_PASSWORD, this.roomName)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnRoomPasswordCommand(), {
          client,
          message
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(
      Transfer.CHANGE_ROOM_RANKS,
      (client, { minRank, maxRank }) => {
        logger.info(Transfer.CHANGE_ROOM_RANKS, this.roomName, minRank, maxRank)
        try {
          if (this.isSoloWishesLobby) return
          this.dispatcher.dispatch(new OnRoomChangeRankCommand(), {
            client,
            minRank,
            maxRank
          })
        } catch (error) {
          logger.error(error)
        }
      }
    )

    this.onMessage(Transfer.CHANGE_SPECIAL_RULE, (client, specialRule) => {
      logger.info(Transfer.CHANGE_SPECIAL_RULE, this.roomName, specialRule)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnRoomChangeSpecialRule(), {
          client,
          specialRule
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.CHANGE_NO_ELO, (client, message) => {
      logger.info(Transfer.CHANGE_NO_ELO, this.roomName)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnChangeNoEloCommand(), {
          client,
          message
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.CHANGE_SCRIBBLE_EXTENDED, (client, extended) => {
      logger.info(Transfer.CHANGE_SCRIBBLE_EXTENDED, this.roomName, extended)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnChangeScribbleExtendedCommand(), {
          client,
          extended
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(
      Transfer.CHANGE_BLESSINGS_UNDER_TEST,
      (client, blessings) => {
        try {
          if (this.isSoloWishesLobby) return
          this.dispatcher.dispatch(new OnChangeBlessingsUnderTestCommand(), {
            client,
            blessings
          })
        } catch (error) {
          logger.error(error)
        }
      }
    )

    this.onMessage(Transfer.CHANGE_BLESSINGS_ENABLED, (client, enabled) => {
      logger.info(Transfer.CHANGE_BLESSINGS_ENABLED, this.roomName, enabled)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnChangeBlessingsEnabledCommand(), {
          client,
          enabled
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(
      Transfer.CHANGE_GAME_MODIFICATION,
      (client, modification: GameModification) => {
        logger.info(
          Transfer.CHANGE_GAME_MODIFICATION,
          this.roomName,
          modification
        )
        try {
          if (this.isSoloWishesLobby) return
          this.dispatcher.dispatch(new OnChangeGameModificationCommand(), {
            client,
            modification
          })
        } catch (error) {
          logger.error(error)
        }
      }
    )

    this.onMessage(Transfer.CHANGE_WHIMSY, (client, whimsy) => {
      logger.info(Transfer.CHANGE_WHIMSY, this.roomName, whimsy)
      try {
        if (this.isSoloWishesLobby) return
        this.dispatcher.dispatch(new OnChangeWhimsyCommand(), {
          client,
          whimsy
        })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.GAME_START_REQUEST, (client) => {
      logger.info(Transfer.GAME_START_REQUEST, this.roomName)
      try {
        this.dispatcher.dispatch(new OnGameStartRequestCommand(), { client })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.TOGGLE_READY, (client, ready: boolean) => {
      logger.info(Transfer.TOGGLE_READY, this.roomName)
      try {
        this.dispatcher.dispatch(new OnToggleReadyCommand(), { client, ready })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.SELECT_PARTNER, (client, partnerId: string) => {
      try {
        this.dispatcher.dispatch(new OnSelectPartnerCommand(), { client, partnerId })
      } catch (error) {
        logger.error(error)
      }
    })  

    this.onMessage(Transfer.NEW_MESSAGE, (client, message) => {
      logger.info(Transfer.NEW_MESSAGE, this.roomName)
      try {
        this.dispatcher.dispatch(new OnNewMessageCommand(), { client, message })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(
      Transfer.REMOVE_MESSAGE,
      (client, message: { id: string }) => {
        logger.info(Transfer.REMOVE_MESSAGE, this.roomName)
        try {
          this.dispatcher.dispatch(new RemoveMessageCommand(), {
            client,
            messageId: message.id
          })
        } catch (error) {
          logger.error(error)
        }
      }
    )

    this.onMessage(
      Transfer.ADD_BOT,
      (
        client: Client,
        botType:
          | IBot
          | BotDifficulty
          | { difficulty: BotDifficulty; count: number }
      ) => {
        logger.info(Transfer.ADD_BOT, this.roomName)
        try {
          const user = this.state.users.get(client.auth.uid)
          if (user) {
            if (this.isSoloWishesLobby) return
            this.dispatcher.dispatch(new OnAddBotCommand(), {
              type: botType,
              user: user
            })
          }
        } catch (error) {
          logger.error(error)
        }
      }
    )
    this.onMessage(Transfer.REMOVE_BOT, (client: Client, t: string) => {
      logger.info(Transfer.REMOVE_BOT, this.roomName)
      try {
        const user = this.state.users.get(client.auth.uid)
        if (user) {
          if (this.isSoloWishesLobby) return
          this.dispatcher.dispatch(new OnRemoveBotCommand(), {
            target: t,
            user: user
          })
        }
      } catch (error) {
        logger.error(error)
      }
    })

    this.onServerAnnouncement = this.onServerAnnouncement.bind(this)
    this.presence.subscribe("server-announcement", this.onServerAnnouncement)
    this.onGameStart = this.onGameStart.bind(this)
    this.presence.subscribe("game-started", this.onGameStart)
    this.onRoomDeleted = this.onRoomDeleted.bind(this)
    this.presence.subscribe("room-deleted", this.onRoomDeleted)
    if (this.isTournamentLobby) {
      this.onTournamentLobbyStart = this.onTournamentLobbyStart.bind(this)
      this.presence.subscribe(
        "tournament-lobby-start",
        this.onTournamentLobbyStart
      )
      this.onTournamentLobbyUpdate = this.onTournamentLobbyUpdate.bind(this)
      this.presence.subscribe(
        "tournament-lobby-update",
        this.onTournamentLobbyUpdate
      )
    }
  }

  onTournamentLobbyStart({ bracketId }: { bracketId: string }) {
    if (this.metadata?.bracketId === bracketId) {
      this.dispatcher.dispatch(new StartTournamentLobbyCommand())
    }
  }

  // an admin substituted a player while this lobby was waiting to start
  onTournamentLobbyUpdate({
    bracketId,
    teams
  }: {
    bracketId: string
    teams: TournamentLobbyTeamOption[]
  }) {
    if (this.metadata?.bracketId !== bracketId) return
    if (this.state.gameStartedAt != null) return
    const whitelist = teams.flatMap((team) => team.playersId)
    const replaced = [...this.state.users.keys()].filter(
      (uid) => !whitelist.includes(uid)
    )
    this.state.setTournamentTeams(teams)
    this.state.whitelist = whitelist
    this.setMetadata({ whitelist })
    replaced.forEach((uid) => {
      this.state.users.delete(uid)
      this.clients
        .find((c) => c.auth?.uid === uid)
        ?.leave(CloseCodes.TOURNAMENT_SUBSTITUTED)
    })
    this.state.users.forEach((user) => {
      autoAssignPartner(this.state, user.uid, this.doubleUpPairs)
    })
    this.updatePlayersInfo()
  }

  async onAuth(client: Client, options, context) {
    try {
      const token = await admin.auth().verifyIdToken(options.idToken)
      const user = await admin.auth().getUser(token.uid)
      const userProfile = await UserMetadata.findOne({ uid: user.uid })
      const isAdmin = userProfile?.role === Role.ADMIN

      // Check password protection - room owner, admins and moderators bypass password protection
      if (
        this.state.password &&
        userProfile?.role === Role.BASIC &&
        this.state.ownerId !== user.uid
      ) {
        if (!options.password || options.password !== this.roomPassword) {
          client.leave(CloseCodes.INVALID_PASSWORD)
          return
        }
      }

      const isAlreadyInRoom = this.state.users.has(user.uid)
      const numberOfHumanPlayers = schemaValues(this.state.users).filter(
        (u) => !u.isBot
      ).length

      if (numberOfHumanPlayers >= MAX_PLAYERS_PER_GAME && !isAdmin) {
        client.leave(CloseCodes.ROOM_FULL)
        return
      } else if (isAlreadyInRoom) {
        client.leave(CloseCodes.USER_ALREADY_JOINED)
        return
      } else if (this.state.gameStartedAt != null) {
        client.leave(CloseCodes.GAME_ALREADY_STARTED)
        return
      } else if (userProfile?.banned) {
        client.leave(CloseCodes.USER_BANNED)
        return
      } else if (this.metadata.blacklist.includes(user.uid)) {
        client.leave(CloseCodes.USER_KICKED)
        return
      } else if (
        this.metadata.whitelist &&
        this.metadata.whitelist.length > 0 &&
        !this.metadata.whitelist.includes(user.uid)
      ) {
        client.leave(CloseCodes.USER_NOT_WHITELISTED)
        return
      } else {
        return user
      }
    } catch (error) {
      logger.error(error)
      client.leave(CloseCodes.ABNORMAL_CLOSURE)
    }
  }

  async onJoin(
    client: Client<{ auth: UserRecord }>,
    options: any,
    auth: UserRecord | undefined
  ) {
    if (auth) {
      /*logger.info(
        `${auth.displayName} ${client.id} join preparation room`
      )*/
      await this.dispatcher.dispatch(new OnJoinCommand(), {
        client,
        options,
        auth
      })
    }
  }

  async onDrop(client: Client, code: number) {
    try {
      /*if (client.auth && client.auth.displayName) {
        logger.info(
          `${client.auth.displayName} ${client.id} is leaving preparation room`
        )
      }*/
      this.state.abortOnPlayerLeave?.abort()
      // allow disconnected client to reconnect into this room until 10 seconds
      await this.allowReconnection(client, 10)
    } catch (e) {
      /*if (client && client.auth && client.auth.displayName) {
        logger.info(`${client.auth.displayName} left preparation room`)
      }*/
    }
  }

  async onLeave(client: Client, code: number) {
    const consented = code === CloseCode.CONSENTED
    /*if (client.auth && client.auth.displayName) {
        logger.info(
          `${client.auth.displayName} ${client.id} leave preparation room`
        )
      }*/
    if (this.state.gameStartedAt === null) {
      this.state.abortOnPlayerLeave?.abort()
    }
    this.dispatcher.dispatch(new OnLeaveCommand(), { client, consented })
  }

  onDispose() {
    logger.info("Dispose preparation room", this.roomId)
    if (this.isTournamentLobby) {
      logger.info(
        `Tournament ${this.metadata?.tournamentId} lobby "${this.state.name}" (bracket ${this.metadata?.bracketId}) closed, game started: ${this.state.gameStartedAt ?? "no"}, players inside: ${[...this.state.users.keys()].join(", ") || "none"}`
      )
      this.presence.unsubscribe(
        "tournament-lobby-start",
        this.onTournamentLobbyStart
      )
      this.presence.unsubscribe(
        "tournament-lobby-update",
        this.onTournamentLobbyUpdate
      )
    }
    this.dispatcher.stop()
  }

  onServerAnnouncement(message: string) {
    this.state.addMessage({
      author: "Server Announcement",
      authorId: "server",
      payload: message,
      avatar: "0294/Joyous"
    })
  }

  onGameStart({
    gameId,
    preparationId
  }: {
    gameId: string
    preparationId: string
  }) {
    if (this.roomId === preparationId) {
      this.lock()
      this.setGameStarted(new Date().toISOString())
      //logger.debug("game start", game.roomId)
      this.broadcast(Transfer.GAME_START, gameId)
    }
  }

  onRoomDeleted(roomId) {
    if (this.roomId === roomId) {
      this.autoStartTimeout?.clear()
      this.disconnect(CloseCodes.ROOM_DELETED)
    }
  }

  updatePlayersInfo() {
    this.setMetadata({
      playersInfo: [...this.state.users.values()].map(
        (u) => `${u.name} [${u.elo}]`
      )
    })
  }
}
