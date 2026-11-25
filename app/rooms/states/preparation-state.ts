import { ArraySchema, MapSchema, Schema, type } from "@colyseus/schema"
import type { Blessing } from "../../types/enum/Blessing"
import { GameUser } from "../../models/colyseus-models/game-user"
import Message from "../../models/colyseus-models/message"
import chatV2 from "../../models/mongo-models/chat-v2"
import type { EloRank } from "../../types/enum/EloRank"
import { GameMode } from "../../types/enum/Game"
import type { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import type { Synergy } from "../../types/enum/Synergy"

export type TournamentLobbyTeamOption = {
  name: string
  playersId: string[]
  playersName: string[]
}

class TournamentLobbyTeam extends Schema {
  @type("string") name: string
  @type(["string"]) playersId = new ArraySchema<string>()
  @type(["string"]) playersName = new ArraySchema<string>()

  constructor(name: string, playersId: string[], playersName: string[]) {
    super()
    this.name = name
    this.playersId.push(...playersId)
    this.playersName.push(...playersName)
  }
}

export interface IPreparationState {
  users: MapSchema<GameUser>
  messages: ArraySchema<Message>
  gameStartedAt: string | null
  ownerId: string
  ownerName: string
  name: string
  minRank: EloRank | null
  gameMode: GameMode
  scribbleExtended: boolean
  blessingsEnabled: boolean
}

export default class PreparationState
  extends Schema
  implements IPreparationState
{
  @type([Message]) messages = new ArraySchema<Message>()
  @type({ map: GameUser }) users = new MapSchema<GameUser>()
  @type("string") gameStartedAt: string | null
  @type("string") ownerId: string
  @type("string") ownerName: string
  @type("string") name: string
  @type("string") password: string | null
  @type("string") minRank: EloRank | null
  @type("string") maxRank: EloRank | null
  @type("string") gameMode: GameMode = GameMode.CUSTOM_LOBBY
  @type("string") specialGameRule: SpecialGameRule | null
  @type("boolean") noElo: boolean
  @type(["string"]) whitelist: string[]
  @type(["string"]) blacklist: string[]
  @type("boolean") scribbleExtended = false
  /** the Wishes game modification */
  @type("boolean") blessingsEnabled = false
  // dev only, undecorated: restricts the pool without costing a schema field
  blessingsUnderTest: Blessing[] = []
  /** the Scribble game modification, rolling a random rule unless one is pinned */
  @type("boolean") whimsy = false
  @type("boolean") dailyDuel = false
  @type("boolean") rainbowFinale = false
  /** GUIDE: which synergy the run about to start teaches. */
  @type("string") guideSynergy: Synergy | null = null
  // replaced whole rather than edited, so the client's listen() sees the change
  @type([TournamentLobbyTeam]) tournamentTeams =
    new ArraySchema<TournamentLobbyTeam>()
  @type("boolean") soloWishes = false
  abortOnPlayerLeave?: AbortController

  constructor(params: {
    ownerId?: string
    roomName: string
    minRank?: EloRank
    maxRank?: EloRank
    noElo?: boolean
    password?: string
    gameMode: GameMode
    specialGameRule?: SpecialGameRule
    whitelist?: string[]
    blacklist?: string[]
    whimsy?: boolean
    guideSynergy?: Synergy
    tournamentTeams?: TournamentLobbyTeamOption[]
    blessingsEnabled?: boolean
    dailyDuel?: boolean
    rainbowFinale?: boolean
    soloWishes?: boolean
  }) {
    super()
    if (params.blessingsEnabled !== undefined) {
      this.blessingsEnabled = params.blessingsEnabled
    }
    this.whimsy = params.whimsy ?? false
    this.dailyDuel = params.dailyDuel ?? false
    this.rainbowFinale = params.rainbowFinale ?? false
    this.soloWishes = params.soloWishes ?? false
    // Wishes and Scribble are mutually exclusive modifications
    if (this.whimsy) this.blessingsEnabled = false
    // a lesson teaches the base game, never a modification
    if (params.gameMode === GameMode.GUIDE) this.blessingsEnabled = false
    this.ownerId =
      (params.gameMode === GameMode.CUSTOM_LOBBY || params.gameMode === GameMode.DOUBLE_UP)
        ? (params.ownerId ?? "")
        : ""
    this.name = params.roomName
    this.gameStartedAt = null
    this.ownerName = ""
    this.password = params.password ?? null
    this.noElo = params.noElo ?? false
    this.minRank = params.minRank ?? null
    this.maxRank = params.maxRank ?? null
    this.gameMode = params.gameMode
    this.specialGameRule = params.specialGameRule ?? null
    this.whitelist = params.whitelist ?? []
    this.blacklist = params.blacklist ?? []
    this.guideSynergy = params.guideSynergy ?? null
    this.setTournamentTeams(params.tournamentTeams ?? [])
  }

  setTournamentTeams(teams: TournamentLobbyTeamOption[]) {
    this.tournamentTeams = new ArraySchema<TournamentLobbyTeam>(
      ...teams.map(
        (team) =>
          new TournamentLobbyTeam(team.name, team.playersId, team.playersName)
      )
    )
  }

  addMessage(params: {
    payload: string
    authorId: string
    author?: string | undefined
    avatar?: string | undefined
  }) {
    const id = crypto.randomUUID()
    const time = Date.now()
    const message = new Message(
      id,
      params.payload,
      params.authorId,
      params.author ?? "",
      params.avatar ?? "",
      time
    )
    if (params.author) {
      chatV2.create({
        id: id,
        payload: message.payload,
        authorId: message.authorId,
        author: message.author,
        avatar: message.avatar,
        time: time
      })
    }
    this.messages.push(message)
  }

  removeMessage(id: string) {
    const messageIndex = this.messages.findIndex((m) => m.id === id)
    if (messageIndex !== -1) {
      this.messages.splice(messageIndex, 1)
    }
  }
}
