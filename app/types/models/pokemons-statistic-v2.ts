import type { Item } from "../enum/Item"
import type { Pkm } from "../enum/Pokemon"
import type { IHistoryEntry } from "./history"

export type { IHistoryEntry } from "./history"

export interface IPokemonStatV2 {
  rank: number
  count: number
  name: Pkm
  items: Item[]
  item_count: number
  rank_history?: IHistoryEntry[]
  count_history?: IHistoryEntry[]
  item_count_history?: IHistoryEntry[]
}

export interface IPokemonsStatisticV2 {
  tier: string
  pokemons: Record<string, IPokemonStatV2>
}
