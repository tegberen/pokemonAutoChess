import { Dispatcher } from "@colyseus/command"
import {
  type Client,
  type IRoomCache,
  matchMaker,
  Room,
  subscribeLobby
} from "colyseus"
import { CronJob } from "cron"
import admin from "firebase-admin"
import {
  DAILY_DUEL_LOBBY_CRON,
  DAILY_DUEL_ROOM_NAME,
  RAINBOW_FINALE_LOBBY_CRON,
  SOLO_WISHES_LOBBY_CRON,
  SOLO_WISHES_ROOM_NAME,
  WILD_CARD_LOBBY_CRON,
  INACTIVITY_TIMEOUT,
  MAX_CONCURRENT_PLAYERS_ON_LOBBY,
  MAX_CONCURRENT_PLAYERS_ON_SERVER,
  TOURNAMENT_CLEANUP_DELAY
} from "../config"
import { RAINBOW_FINALE_ROOM_NAME } from "../config/game/rainbow-hours"
import { WILD_CARD_ROOM_NAME } from "../config/game/wild-card"
import { TOURNAMENT_RULES } from "../core/tournament-swiss"
import Message from "../models/colyseus-models/message"
import { TournamentSchema } from "../models/colyseus-models/tournament"
import ChatV2 from "../models/mongo-models/chat-v2"
import Tournament from "../models/mongo-models/tournament"
import UserMetadata, {
  toLeanUserMetadata
} from "../models/mongo-models/user-metadata"
import { notificationsService } from "../services/notifications"
import { type Emotion, Role, type Title, Transfer } from "../types"
import { CloseCodes } from "../types/enum/CloseCodes"
import { GameMode, type RoomRequest } from "../types/enum/Game"
import type { Language } from "../types/enum/Language"
import { MaintenanceOrder } from "../types/enum/MaintenanceOrder"
import { SpecialGameRule } from "../types/enum/SpecialGameRule"
import type { TournamentFormat } from "../types/interfaces/Tournament"
import type { IUserMetadataMongo } from "../types/interfaces/UserMetadata"
import { logger } from "../utils/logger"
import { hasModeratorRights } from "../utils/roles"
import {
  BanUserCommand,
  ChangeAvatarCommand,
  ChangeNameCommand,
  ChangeTitleCommand,
  DeleteAccountCommand,
  DeleteRoomCommand,
  GiveBoostersCommand,
  GivePartyInvitationCommand,
  GiveRoleCommand,
  GiveTitleCommand,
  JoinOrOpenRoomCommand,
  OnJoinCommand,
  OnLeaveCommand,
  OnNewMessageCommand,
  OnSearchByIdCommand,
  RemoveMessageCommand,
  SelectLanguageCommand,
  SetDoubleUpChampionCommand,
  SetEventNpcCommand,
  SetSmeargleScribbleChampionCommand,
  UnbanUserCommand
} from "./commands/lobby-commands"
import {
  AddTournamentTestPlayersCommand,
  DeleteTournamentCommand,
  EndTournamentMatchCommand,
  KickTournamentParticipantCommand,
  OnCreateTournamentCommand,
  ParticipateInTournamentCommand,
  RegisterTournamentTeamsCommand,
  RemakeTournamentLobbyCommand,
  RenameTournamentCommand,
  ReplaceTournamentPlayerCommand,
  SimulateTournamentRoundCommand,
  StartTournamentCommand,
  StartTournamentLobbyNowCommand,
  TournamentPartnerCommand
} from "./commands/tournament-commands"
import LobbyState from "./states/lobby-state"

export default class CustomLobbyRoom extends Room {
  state = new LobbyState()
  unsubscribeLobby: (() => void) | undefined
  rooms: IRoomCache[] | undefined
  dispatcher: Dispatcher<this>
  cleanUpCronJobs: CronJob[] = []
  users: Map<string, IUserMetadataMongo> = new Map<string, IUserMetadataMongo>()

  constructor() {
    super()
    this.dispatcher = new Dispatcher(this)
  }

  removeRoom(index: number, roomId: string) {
    // remove room listing data
    if (index !== -1) {
      this.rooms?.splice(index, 1)

      this.clients.forEach((client) => {
        client.send(Transfer.REMOVE_ROOM, roomId)
      })
    }
  }

  addRoom(roomId: string, data: IRoomCache) {
    // append room listing data
    this.rooms?.push(data)

    this.clients.forEach((client) => {
      client.send(Transfer.ADD_ROOM, [roomId, data])
    })
  }

  changeRoom(index: number, roomId: string, data: IRoomCache) {
    if (this.rooms) {
      const previousData = this.rooms[index]

      // replace room listing data
      this.rooms[index] = data

      this.clients.forEach((client) => {
        if (previousData && !data) {
          client.send(Transfer.REMOVE_ROOM, roomId)
        } else if (data) {
          client.send(Transfer.ADD_ROOM, [roomId, data])
        }
      })
    }
  }

  async onCreate(): Promise<void> {
    logger.info("create lobby", this.roomId)
    this.autoDispose = false
    this["_listing"].unlisted = true

    this.clock.setInterval(async () => {
      const ccu = await matchMaker.stats.getGlobalCCU()
      this.state.ccu = ccu
    }, 1000)

    this.unsubscribeLobby = await subscribeLobby((roomId, data) => {
      if (this.rooms) {
        const roomIndex = this.rooms?.findIndex(
          (room) => room.roomId === roomId
        )

        if (!data) {
          this.removeRoom(roomIndex, roomId)
        } else if (roomIndex === -1) {
          this.addRoom(roomId, data)
        } else {
          this.changeRoom(roomIndex, roomId, data)
        }
      }
    })

    this.rooms = await matchMaker.query({ private: false, unlisted: false })

    this.onMessage(
      Transfer.REQUEST_ROOM,
      async (client, gameMode: RoomRequest) => {
        this.dispatcher.dispatch(new JoinOrOpenRoomCommand(), {
          client,
          gameMode
        })
      }
    )

    this.onMessage(Transfer.DELETE_ROOM, (client, roomId) => {
      logger.info(Transfer.DELETE_ROOM, this.roomName)
      try {
        this.dispatcher.dispatch(new DeleteRoomCommand(), { client, roomId })
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(
      Transfer.SELECT_LANGUAGE,
      async (client, message: Language) => {
        this.dispatcher.dispatch(new SelectLanguageCommand(), {
          client,
          message
        })
      }
    )

    this.onMessage(
      Transfer.UNBAN,
      (client, { uid, reason }: { uid: string; reason: string }) => {
        this.dispatcher.dispatch(new UnbanUserCommand(), {
          client,
          uid,
          reason
        })
      }
    )

    this.onMessage(
      Transfer.BAN,
      (client, { uid, reason }: { uid: string; reason: string }) => {
        this.dispatcher.dispatch(new BanUserCommand(), {
          client,
          uid,
          reason
        })
      }
    )

    this.onMessage(Transfer.NEW_MESSAGE, (client, message) => {
      this.dispatcher.dispatch(new OnNewMessageCommand(), { client, message })
    })

    this.onMessage(
      Transfer.REMOVE_MESSAGE,
      (client, message: { id: string }) => {
        this.dispatcher.dispatch(new RemoveMessageCommand(), {
          client,
          messageId: message?.id
        })
      }
    )

    this.onMessage(
      Transfer.NEW_TOURNAMENT,
      (
        client,
        message: { name: string; startDate: string; format: TournamentFormat }
      ) => {
        this.dispatcher.dispatch(new OnCreateTournamentCommand(), {
          client,
          name: message.name,
          startDate: message.startDate,
          format: Object.hasOwn(TOURNAMENT_RULES, message.format)
            ? message.format
            : "duo"
        })
      }
    )

    this.onMessage(
      Transfer.DELETE_TOURNAMENT,
      (client, message: { id: string }) => {
        this.dispatcher.dispatch(new DeleteTournamentCommand(), {
          client,
          tournamentId: message.id
        })
      }
    )

    this.onMessage(
      Transfer.REMAKE_TOURNAMENT_LOBBY,
      async (client, message: { tournamentId: string; bracketId: string }) => {
        await this.dispatcher.dispatch(new DeleteRoomCommand(), {
          client,
          tournamentId: message.tournamentId,
          bracketId: message.bracketId
        })
        // "all" rebuilds the round in progress rather than drawing a new one,
        // so pairings and recorded results survive
        const tournament = this.state.tournaments.find(
          (t) => t.id === message.tournamentId
        )
        const bracketIds =
          message.bracketId === "all"
            ? [...(tournament?.brackets.keys() ?? [])]
            : [message.bracketId]
        for (const bracketId of bracketIds) {
          await this.dispatcher.dispatch(new RemakeTournamentLobbyCommand(), {
            client,
            tournamentId: message.tournamentId,
            bracketId
          })
        }
      }
    )

    this.onMessage(
      Transfer.RENAME_TOURNAMENT,
      (client, message: { tournamentId: string; name: string }) => {
        this.dispatcher.dispatch(new RenameTournamentCommand(), {
          client,
          tournamentId: message.tournamentId,
          name: message.name
        })
      }
    )

    this.onMessage(
      Transfer.START_TOURNAMENT_LOBBY,
      (client, message: { bracketId: string }) => {
        this.dispatcher.dispatch(new StartTournamentLobbyNowCommand(), {
          client,
          bracketId: message.bracketId
        })
      }
    )

    this.onMessage(
      Transfer.REPLACE_TOURNAMENT_PLAYER,
      (
        client,
        message: {
          tournamentId: string
          teamId: string
          outgoingId: string
          incomingId: string
        }
      ) => {
        this.dispatcher.dispatch(new ReplaceTournamentPlayerCommand(), {
          client,
          ...message
        })
      }
    )

    this.onMessage(
      Transfer.PARTICIPATE_TOURNAMENT,
      (client, message: { tournamentId: string; participate: boolean }) => {
        this.dispatcher.dispatch(new ParticipateInTournamentCommand(), {
          client,
          tournamentId: message.tournamentId,
          participate: message.participate
        })
      }
    )

    this.onMessage(
      Transfer.ADD_TOURNAMENT_TEST_PLAYERS,
      (client, message: { tournamentId: string; count: number }) => {
        this.dispatcher.dispatch(new AddTournamentTestPlayersCommand(), {
          client,
          tournamentId: message.tournamentId,
          count: message.count
        })
      }
    )

    this.onMessage(
      Transfer.SIMULATE_TOURNAMENT_ROUND,
      (client, message: { tournamentId: string }) => {
        this.dispatcher.dispatch(new SimulateTournamentRoundCommand(), {
          client,
          tournamentId: message.tournamentId
        })
      }
    )

    this.onMessage(
      Transfer.TOURNAMENT_PARTNER,
      (
        client,
        message: {
          tournamentId: string
          targetId: string
          action: "invite" | "accept" | "decline" | "cancel" | "leave"
        }
      ) => {
        this.dispatcher.dispatch(new TournamentPartnerCommand(), {
          client,
          tournamentId: message.tournamentId,
          targetId: message.targetId,
          action: message.action
        })
      }
    )

    this.onMessage(
      Transfer.KICK_TOURNAMENT_PARTICIPANT,
      (client, message: { tournamentId: string; playerId: string }) => {
        this.dispatcher.dispatch(new KickTournamentParticipantCommand(), {
          client,
          tournamentId: message.tournamentId,
          playerId: message.playerId
        })
      }
    )

    this.onMessage(
      Transfer.START_TOURNAMENT,
      (client, message: { tournamentId: string }) => {
        this.dispatcher.dispatch(new StartTournamentCommand(), {
          client,
          tournamentId: message.tournamentId
        })
      }
    )

    this.onMessage(
      Transfer.REGISTER_TOURNAMENT_TEAMS,
      (client, message: { tournamentId: string; pairs: string[][] }) => {
        this.dispatcher.dispatch(new RegisterTournamentTeamsCommand(), {
          client,
          tournamentId: message.tournamentId,
          pairs: message.pairs
        })
      }
    )

    this.onMessage(
      Transfer.GIVE_BOOSTER,
      (
        client,
        { uid, numberOfBoosters }: { uid: string; numberOfBoosters: number }
      ) => {
        this.dispatcher.dispatch(new GiveBoostersCommand(), {
          client,
          uid,
          numberOfBoosters: Number(numberOfBoosters) || 1
        })
      }
    )

    this.onMessage(
      Transfer.GIVE_PARTY_INVITATION,
      (client, { uid }: { uid: string }) => {
        this.dispatcher.dispatch(new GivePartyInvitationCommand(), {
          client,
          uid
        })
      }
    )

    this.onMessage(
      Transfer.GIVE_TITLE,
      (client, { uid, title }: { uid: string; title: Title }) => {
        this.dispatcher.dispatch(new GiveTitleCommand(), { client, uid, title })
      }
    )

    this.onMessage(
      Transfer.SET_DOUBLE_UP_CHAMPION,
      (client, { uid, slot }: { uid: string; slot: number }) => {
        this.dispatcher.dispatch(new SetDoubleUpChampionCommand(), {
          client,
          uid,
          slot
        })
      }
    )

    this.onMessage(
      Transfer.SET_SMEARGLE_SCRIBBLE_CHAMPION,
      (client, { uid }: { uid: string }) => {
        this.dispatcher.dispatch(new SetSmeargleScribbleChampionCommand(), {
          client,
          uid
        })
      }
    )

    this.onMessage(
      Transfer.SET_EVENT_NPC,
      (
        client,
        {
          enabled,
          pokemon,
          title,
          message,
          orientation,
          animation,
          emotion,
          tournamentEnabled,
          tournamentTitle,
          tournamentMessage,
          tournamentDate,
          doubleUpEnabled,
          doubleUpTitle,
          doubleUpMessage,
          doubleUpDate,
          newsEnabled,
          newsTitle,
          newsMessage,
          newsDate,
          misfitsEnabled,
          misfitsTitle,
          misfitsMessage,
          misfitsDate
        }: {
          enabled: boolean
          pokemon: string
          title: string
          message: string
          orientation: string
          animation: string
          emotion: string
          tournamentEnabled: boolean
          tournamentTitle: string
          tournamentMessage: string
          tournamentDate: string
          doubleUpEnabled: boolean
          doubleUpTitle: string
          doubleUpMessage: string
          doubleUpDate: string
          newsEnabled: boolean
          newsTitle: string
          newsMessage: string
          newsDate: string
          misfitsEnabled: boolean
          misfitsTitle: string
          misfitsMessage: string
          misfitsDate: string
        }
      ) => {
        this.dispatcher.dispatch(new SetEventNpcCommand(), {
          client,
          enabled,
          pokemon,
          title,
          message,
          orientation,
          animation,
          emotion,
          tournamentEnabled,
          tournamentTitle,
          tournamentMessage,
          tournamentDate,
          doubleUpEnabled,
          doubleUpTitle,
          doubleUpMessage,
          doubleUpDate,
          newsEnabled,
          newsTitle,
          newsMessage,
          newsDate,
          misfitsEnabled,
          misfitsTitle,
          misfitsMessage,
          misfitsDate
        })
      }
    )

    this.onMessage(Transfer.DELETE_ACCOUNT, (client) => {
      this.dispatcher.dispatch(new DeleteAccountCommand(), { client })
    })

    this.onMessage(Transfer.MAINTENANCE, (client, order: MaintenanceOrder) => {
      const u = this.users.get(client.auth.uid)
      if (u && u.role === Role.ADMIN) {
        this.presence.publish("maintenance", { userId: client.auth.uid, order })
      }
    })

    this.onMessage(
      Transfer.SET_ROLE,
      (client, { uid, role }: { uid: string; role: Role }) => {
        this.dispatcher.dispatch(new GiveRoleCommand(), { client, uid, role })
      }
    )

    this.onMessage(Transfer.CHANGE_NAME, (client, message) => {
      this.dispatcher.dispatch(new ChangeNameCommand(), {
        client,
        name: message.name
      })
    })

    this.onMessage(Transfer.SET_TITLE, (client, title: Title | "") => {
      this.dispatcher.dispatch(new ChangeTitleCommand(), { client, title })
    })

    this.onMessage(Transfer.SEARCH_BY_ID, (client, uid: string) => {
      this.dispatcher.dispatch(new OnSearchByIdCommand(), { client, uid })
    })

    // Handle notification acknowledgment from client
    this.onMessage(
      Transfer.NOTIFICATION_SEEN,
      (client, notificationId: string) => {
        if (client.auth) {
          notificationsService.clearNotification(
            client.auth.uid,
            notificationId
          )
        }
      }
    )

    this.onMessage(
      Transfer.CHANGE_AVATAR,
      (
        client,
        {
          index,
          emotion,
          shiny,
          seasonPortraitId
        }: {
          index: string
          emotion: Emotion
          shiny: boolean
          seasonPortraitId?: unknown
        }
      ) => {
        this.dispatcher.dispatch(new ChangeAvatarCommand(), {
          client,
          index,
          emotion,
          shiny,
          seasonPortraitId
        })
      }
    )

    this.presence.subscribe("announcement", (message: string) => {
      this.state.addAnnouncement(message)
    })

    this.presence.subscribe(
      "tournament-match-end",
      ({
        tournamentId,
        bracketId,
        players
      }: {
        tournamentId: string
        bracketId: string
        players: { id: string; rank: number }[]
      }) => {
        this.dispatcher.dispatch(new EndTournamentMatchCommand(), {
          tournamentId,
          bracketId,
          players
        })
      }
    )

    this.presence.subscribe("server-announcement", (message: string) => {
      this.state.addAnnouncement(message)
    })

    this.presence.subscribe("notification-added", (notif) =>
      notificationsService.onNotificationAdded(notif)
    )

    this.presence.subscribe(
      "maintenance",
      ({ userId, order }: { userId: string; order: MaintenanceOrder }) => {
        const client = this.clients.find((c) => c.auth && c.auth.uid === userId)
        const notify = (msg: string) =>
          notificationsService.addNotification(userId, "info", msg, client)

        if (order === MaintenanceOrder.HEAP_SNAPSHOT) {
          notify("Heap snapshot written")
        } else if (order === MaintenanceOrder.FETCH_LEADERBOARDS) {
          notify("Leaderboards refreshed")
        } else if (order === MaintenanceOrder.FETCH_META_REPORTS) {
          notify("Meta reports refreshed")
        } else if (order === MaintenanceOrder.REFRESH_SPRITE_GAP_DATA) {
          notify("Sprite gap data refreshed")
        } else if (order === MaintenanceOrder.REFRESH_TWITCH_STREAMS) {
          notify("Twitch streams refreshed")
        } else if (order === MaintenanceOrder.REFRESH_TWITCH_BLACKLIST) {
          notify("Twitch streams blacklist refreshed")
        }
      }
    )

    this.initCronJobs()
    //this.fetchChat()
    this.fetchTournaments()
    this.state.fetchEventNpc()
  }

  async onAuth(
    client: Client,
    options,
    context
  ): Promise<admin.auth.UserRecord> {
    try {
      super.onAuth(client, options, context)
      const token = await admin.auth().verifyIdToken(options.idToken)
      const user = await admin.auth().getUser(token.uid)

      if (!user.displayName) {
        logger.error("No display name for this account", user.uid)
        throw new Error(
          "No display name for this account. Please report this error."
        )
      }

      return user
    } catch (error) {
      logger.error(`Error on authentication on lobby room`, error)
      throw error // https://docs.colyseus.io/community/deny-player-join-a-room/
    }
  }

  async onJoin(client: Client) {
    const leanUser = await UserMetadata.findOne({ uid: client.auth.uid }).lean()
    const user = leanUser ? toLeanUserMetadata(leanUser) : null
    try {
      if (user?.banned) {
        throw new Error("Account banned")
      } else if (
        (this.state.ccu > MAX_CONCURRENT_PLAYERS_ON_SERVER ||
          this.clients.length > MAX_CONCURRENT_PLAYERS_ON_LOBBY) &&
        !hasModeratorRights(user?.role)
      ) {
        throw new Error(
          "This server is currently at maximum capacity. Please try again later or join another server."
        )
      }
    } catch (error) {
      //logger.info(error)
      // biome-ignore lint/complexity/noUselessCatch: keep the option to log the error if needed
      throw error // https://docs.colyseus.io/community/deny-player-join-a-room/
    }

    this.dispatcher.dispatch(new OnJoinCommand(), { client, user })
  }

  async onDrop(client: Client, code: number) {
    try {
      // allow reconnection for 30 seconds
      await this.allowReconnection(client, 30)
    } catch (e) {
      /*if (client && client.auth && client.auth.displayName) {
        logger.info(`${client.auth.displayName} left lobby room`)
      }*/
    }
  }

  async onReconnect(client: Client) {
    // if reconnected, trigger the onJoin logic again to send them the initial data
    this.onJoin(client)
  }

  async onLeave(client: Client, code: number) {
    this.dispatcher.dispatch(new OnLeaveCommand(), { client })
  }

  onDispose() {
    try {
      logger.info("dispose lobby")
      this.dispatcher.stop()
      this.cleanUpCronJobs.forEach((j) => j.stop())
      if (this.unsubscribeLobby) {
        this.unsubscribeLobby()
      }
    } catch (error) {
      logger.error(error)
    }
  }

  async fetchChat() {
    try {
      const messages = await ChatV2.find({
        time: { $gt: Date.now() - 86400000 }
      })
      if (messages) {
        messages.forEach((message) => {
          this.state.messages.push(
            new Message(
              message.id,
              message.payload,
              message.authorId,
              message.author,
              message.avatar,
              message.time
            )
          )
        })
      }
    } catch (error) {
      logger.error(error)
    }
  }

  async fetchTournaments() {
    try {
      const tournaments = await Tournament.find().exec()
      if (tournaments) {
        this.state.tournaments.clear()
        tournaments.forEach(async (tournament) => {
          const startDate = new Date(tournament.startDate)

          if (
            tournament.finished &&
            Date.now() > startDate.getTime() + TOURNAMENT_CLEANUP_DELAY
          ) {
            logger.debug(`Deleted old tournament ${tournament.name}`)
            await Tournament.findByIdAndDelete(tournament.id)
            return
          }

          this.state.tournaments.push(
            new TournamentSchema(
              tournament.id,
              tournament.name,
              tournament.startDate,
              tournament.players,
              tournament.brackets,
              tournament.finished,
              tournament.teams,
              tournament.stage,
              tournament.roundNumber,
              tournament.format
            )
          )

        })
      }
    } catch (error) {
      logger.error(error)
    }
  }

  initCronJobs() {
    logger.debug("init lobby cron jobs")

    if (process.env.NODE_APP_INSTANCE || process.env.MODE === "dev") {
      const staleJob = CronJob.from({
        cronTime: "*/1 * * * *", // every minute
        timeZone: "Europe/Paris",
        onTick: async () => {
          logger.debug(`Auto clean up stale rooms`)
          const query = await matchMaker.query({
            // query all the available rooms
            private: false,
            unlisted: false
          })

          query.forEach((data) => {
            if (!this.rooms?.map((r) => r.roomId).includes(data.roomId)) {
              // if the query room was not in this.rooms, add it
              this.addRoom(data.roomId, data)
            }
          })
          this.rooms?.forEach(async (room, roomIndex) => {
            const { type, gameStartedAt } = room.metadata ?? {}
            if (
              (type === "preparation" &&
                gameStartedAt != null &&
                new Date(gameStartedAt).getTime() < Date.now() - 60000) ||
              !query.map((r) => r.roomId).includes(room.roomId)
            ) {
              this.presence.hdel("roomcaches", room.roomId)
              this.removeRoom(roomIndex, room.roomId)
            }
            if (
              type === "game" &&
              gameStartedAt != null &&
              new Date(gameStartedAt).getTime() < Date.now() - 86400000
            ) {
              this.presence.hdel("roomcaches", room.roomId)
              this.removeRoom(roomIndex, room.roomId)
            }
          })
        },
        start: true
      })

      this.cleanUpCronJobs.push(staleJob)

      const afkJob = CronJob.from({
        cronTime: "*/1 * * * *", // every minute
        timeZone: "Europe/Paris",
        onTick: async () => {
          logger.debug("checking inactive users")
          this.clients.forEach((c) => {
            if (
              c.userData?.joinedAt &&
              c.userData?.joinedAt < Date.now() - INACTIVITY_TIMEOUT
            ) {
              //logger.info("disconnected user for inactivity", c.id)
              c.leave(CloseCodes.USER_INACTIVE)
            }
          })
        },
        start: true
      })
      this.cleanUpCronJobs.push(afkJob)
    }

    const dailyDuelJob = CronJob.from({
      cronTime: DAILY_DUEL_LOBBY_CRON,
      timeZone: "UTC",
      onTick: () => this.openDailyDuelLobby(),
      start: true
    })
    this.cleanUpCronJobs.push(dailyDuelJob)

    const rainbowFinaleJob = CronJob.from({
      cronTime: RAINBOW_FINALE_LOBBY_CRON,
      timeZone: "UTC",
      onTick: () => this.openRainbowFinaleLobby(),
      start: true
    })
    this.cleanUpCronJobs.push(rainbowFinaleJob)

    const wildCardJob = CronJob.from({
      cronTime: WILD_CARD_LOBBY_CRON,
      timeZone: "UTC",
      onTick: () => this.openWildCardLobby(),
      start: true
    })
    this.cleanUpCronJobs.push(wildCardJob)

    const soloWishesJob = CronJob.from({
      cronTime: SOLO_WISHES_LOBBY_CRON,
      timeZone: "UTC",
      onTick: () => this.openSoloWishesLobby(),
      start: true
    })
    this.cleanUpCronJobs.push(soloWishesJob)
    this.openSoloWishesLobby()
  }

  async openSoloWishesLobby() {
    // a lobby that did not fill is still the one to join
    const alreadyWaiting = this.rooms?.some(
      (room) =>
        room.metadata?.type === "preparation" &&
        room.metadata?.soloWishes === true &&
        room.metadata?.gameStartedAt == null
    )
    if (alreadyWaiting) return
    await matchMaker.createRoom("preparation", {
      gameMode: GameMode.CUSTOM_LOBBY,
      noElo: true,
      roomName: SOLO_WISHES_ROOM_NAME,
      blessingsEnabled: true,
      soloWishes: true
    })
  }

  async openDailyDuelLobby() {
    const alreadyWaiting = this.rooms?.some(
      (room) =>
        room.metadata?.type === "preparation" &&
        room.metadata?.dailyDuel === true &&
        room.metadata?.gameStartedAt == null
    )
    if (alreadyWaiting) return
    await matchMaker.createRoom("preparation", {
      gameMode: GameMode.RANKED,
      noElo: false,
      roomName: DAILY_DUEL_ROOM_NAME,
      blessingsEnabled: true,
      dailyDuel: true
    })
  }

  async openRainbowFinaleLobby() {
    const alreadyWaiting = this.rooms?.some(
      (room) =>
        room.metadata?.type === "preparation" &&
        room.metadata?.rainbowFinale === true &&
        room.metadata?.gameStartedAt == null
    )
    if (alreadyWaiting) return
    await matchMaker.createRoom("preparation", {
      gameMode: GameMode.SCRIBBLE,
      noElo: true,
      roomName: RAINBOW_FINALE_ROOM_NAME,
      specialGameRule: SpecialGameRule.SMEARGLE_PACK,
      rainbowFinale: true
    })
  }

  async openWildCardLobby() {
    const alreadyWaiting = this.rooms?.some(
      (room) =>
        room.metadata?.type === "preparation" &&
        room.metadata?.specialGameRule === SpecialGameRule.WILD_CARD &&
        room.metadata?.gameStartedAt == null
    )
    if (alreadyWaiting) return
    await matchMaker.createRoom("preparation", {
      gameMode: GameMode.SCRIBBLE,
      noElo: true,
      roomName: WILD_CARD_ROOM_NAME,
      specialGameRule: SpecialGameRule.WILD_CARD
    })
  }
}
