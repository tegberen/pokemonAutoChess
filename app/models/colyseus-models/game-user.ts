import { Schema, type } from "@colyseus/schema"
import type { Role, Title } from "../../types"

export interface IGameUser {
  uid: string
  name: string
  avatar: string
  ready: boolean
  isBot: boolean
  games: number
  title: Title | ""
  role: Role
  anonymous: boolean
  twitchLogin: string
  twitchDisplayName: string
  doubleUpPartnerId: string
  doubleUpTeamId: string
  // bots only: the difficulty they were built with
  elo: number
  eventPoints: number
  // 0 while the player has no Victory Road points
  eventRank: number
  // the badge without its Elo number, empty for bots
  eloBadge: string
}
export class GameUser extends Schema implements IGameUser {
  @type("string") uid: string
  @type("string") name: string
  @type("string") avatar: string
  @type("boolean") ready: boolean
  @type("boolean") isBot: boolean
  @type("uint16") games: number
  @type("string") title: Title | ""
  @type("string") role: Role
  @type("boolean") anonymous: boolean
  @type("string") twitchLogin: string
  @type("string") twitchDisplayName: string
  @type("string") doubleUpPartnerId: string = ""
  @type("string") doubleUpTeamId: string = ""
  @type("uint16") elo = 0
  @type("uint16") eventPoints = 0
  @type("uint32") eventRank = 0
  @type("string") eloBadge = ""

  constructor(
    uid: string,
    name: string,
    games: number,
    avatar: string,
    isBot: boolean,
    ready: boolean,
    title: Title | "",
    role: Role,
    anonymous: boolean,
    twitchLogin = "",
    twitchDisplayName = ""
  ) {
    super()
    this.uid = uid
    this.name = name
    this.avatar = avatar
    this.ready = ready
    this.isBot = isBot
    this.games = games
    this.title = title
    this.role = role
    this.anonymous = anonymous
    this.twitchLogin = twitchLogin
    this.twitchDisplayName = twitchDisplayName
    this.doubleUpPartnerId = ""
    this.doubleUpTeamId = ""
  }
}
