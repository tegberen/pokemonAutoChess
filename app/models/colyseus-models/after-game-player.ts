import { ArraySchema, Schema, type } from "@colyseus/schema"
import type { IAfterGamePlayer, Role, Title } from "../../types"
import type { ArmoryOptions } from "../../types/enum/ArmoryOptions"
import type { Blessing } from "../../types/enum/Blessing"
import type { Synergy } from "../../types/enum/Synergy"
import type { GameStats } from "../../types/interfaces/GameStats"
import { type IPokemonRecord, PokemonRecord } from "./game-record"
import { GameStatsSchema } from "./game-stats"

export class SampleSynergy extends Schema {
  @type("string") name: Synergy
  @type("number") value: number

  constructor(name: Synergy, value: number) {
    super()
    this.name = name
    this.value = value
  }
}

export default class AfterGamePlayer
  extends Schema
  implements IAfterGamePlayer
{
  @type("string") id: string
  @type("string") name: string
  @type("string") avatar: string
  @type("uint8") rank: number
  @type([PokemonRecord]) pokemons = new ArraySchema<IPokemonRecord>()
  @type("uint16") games: number
  @type("string") title: Title | ""
  @type("string") role: Role
  @type([SampleSynergy]) synergies = new ArraySchema<{
    name: Synergy
    value: number
  }>()
  @type(GameStatsSchema) gameStats = new GameStatsSchema()
  @type(["string"]) wishes = new ArraySchema<Blessing>()
  @type(["string"]) bundles = new ArraySchema<ArmoryOptions>()

  constructor(
    id: string,
    name: string,
    avatar: string,
    rank: number,
    pokemons: IPokemonRecord[] | ArraySchema<IPokemonRecord>,
    title: Title | "",
    role: Role,
    synergies:
      | Array<{ name: Synergy; value: number }>
      | ArraySchema<{ name: Synergy; value: number }>,
    games: number,
    gameStats: GameStats,
    wishes: Blessing[] | ArraySchema<Blessing> = [],
    bundles: ArmoryOptions[] | ArraySchema<ArmoryOptions> = []
  ) {
    super()
    this.id = id
    this.name = name
    this.avatar = avatar
    this.rank = rank
    this.title = title
    this.role = role
    this.games = games
    this.gameStats = new GameStatsSchema(gameStats)
    wishes.forEach((wish) => {
      this.wishes.push(wish)
    })
    bundles.forEach((bundle) => {
      this.bundles.push(bundle)
    })
    pokemons.forEach((pkm) => {
      this.pokemons.push(new PokemonRecord(pkm))
    })
    synergies.forEach((s) => {
      this.synergies.push(new SampleSynergy(s.name, s.value))
    })
  }
}
