import { ArraySchema, Schema, type } from "@colyseus/schema"
import { Emotion } from "../../types"
import type { ArmoryOptions } from "../../types/enum/ArmoryOptions"
import type { Blessing } from "../../types/enum/Blessing"
import { GameMode } from "../../types/enum/Game"
import type { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import type { Item } from "../../types/enum/Item"
import { type Pkm, PkmIndex } from "../../types/enum/Pokemon"
export interface IPokemonRecord {
  name: Pkm
  items: Item[] | ArraySchema<Item>
  avatar: string
}
export class PokemonRecord extends Schema implements IPokemonRecord {
  @type("string") name: Pkm
  @type("string") avatar: string
  @type(["string"]) items = new ArraySchema<Item>()

  constructor(mongoPokemon: IPokemonRecord) {
    super()
    this.name = mongoPokemon.name
    this.avatar = mongoPokemon.avatar
      ? mongoPokemon.avatar
      : `${PkmIndex[this.name]}/${Emotion.NORMAL}`

    mongoPokemon.items.forEach((it: Item) => {
      this.items.push(it)
    })
  }
}

export interface IGameRecord {
  time: number
  rank: number
  pokemons: IPokemonRecord[] | ArraySchema<IPokemonRecord>
  gameMode: GameMode
  whimsy?: boolean
  // "" is how the schema stores "no rule", since a string field cannot be null
  specialGameRule?: SpecialGameRule | "" | null
  dailyDuel?: boolean
  tournament?: boolean
  rainbowFinale?: boolean
  unholdableItems: Item[]
  blessings: Blessing[]
  doubleUpGiftsSent?: ArmoryOptions[]
  doubleUpGiftsReceived?: ArmoryOptions[]
}

export class GameRecord extends Schema implements IGameRecord {
  @type("uint64") time: number
  @type("uint8") rank: number
  @type([PokemonRecord]) pokemons = new ArraySchema<IPokemonRecord>()
  @type(["string"]) unholdableItems = new ArraySchema<Item>()
  @type(["string"]) blessings = new ArraySchema<Blessing>()
  @type("string") gameMode: GameMode = GameMode.CUSTOM_LOBBY
  // Scribble with a random rule, in any Format; named after the old Whimsy
  // Weekend event
  @type("boolean") whimsy = false
  // empty for Classic and Wishes games, and for records older than this field
  @type("string") specialGameRule: SpecialGameRule | "" = ""
  @type("boolean") dailyDuel = false
  @type("boolean") tournament = false
  @type("boolean") rainbowFinale = false
  @type(["string"]) doubleUpGiftsSent = new ArraySchema<ArmoryOptions>()
  @type(["string"]) doubleUpGiftsReceived = new ArraySchema<ArmoryOptions>()

  constructor(
    time: number,
    rank: number,
    pokemons: any[],
    gameMode: GameMode,
    unholdableItems: Item[],
    whimsy = false,
    blessings: Blessing[] = [],
    specialGameRule: SpecialGameRule | null = null,
    dailyDuel = false,
    tournament = false,
    rainbowFinale = false,
    doubleUpGiftsSent: ArmoryOptions[] = [],
    doubleUpGiftsReceived: ArmoryOptions[] = []
  ) {
    super()
    this.time = time
    this.rank = rank
    this.gameMode = gameMode
    this.whimsy = whimsy
    this.specialGameRule = specialGameRule ?? ""
    this.dailyDuel = dailyDuel
    // older tournament games still carry the retired TOURNAMENT mode
    this.tournament = tournament || gameMode === GameMode.TOURNAMENT
    this.rainbowFinale = rainbowFinale
    this.unholdableItems.push(...(unholdableItems ?? []))
    this.blessings.push(...(blessings ?? []))
    this.doubleUpGiftsSent.push(...(doubleUpGiftsSent ?? []))
    this.doubleUpGiftsReceived.push(...(doubleUpGiftsReceived ?? []))

    pokemons.forEach((pokemon) => {
      this.pokemons.push(new PokemonRecord(pokemon))
    })
  }
}
