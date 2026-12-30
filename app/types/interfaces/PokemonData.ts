import type { Ability } from "../enum/Ability"
import type { Rarity } from "../enum/Game"
import type { Passive } from "../enum/Passive"
import type { Pkm } from "../enum/Pokemon"
import type { Synergy } from "../enum/Synergy"

// a plain copy of a Pokemon's base values, without the cost of a synced schema
export interface IPrecomputedPokemon {
  name: Pkm
  index: string
  skill: Ability
  passive: Passive
  passive2: Passive
  stars: number
  rarity: Rarity
  additional: boolean
  unlockable: boolean
  regional: boolean
  hp: number
  atk: number
  def: number
  speDef: number
  speed: number
  range: number
  maxPP: number
  types: Synergy[]
  evolution: Pkm
  evolutions: Pkm[]
}

export interface IPokemonData {
  name: Pkm
  index: string
  skill: Ability
  passive: Passive
  passive2: Passive
  stars: number
  rarity: Rarity
  additional: boolean
  unlockable: boolean
  regional: boolean
  hp: number
  pp: number
  speed: number
  range: number
  types: Synergy[]
  evolution: Pkm | null
  evolutions: Pkm[]
  stages: number
  stagesWithoutLockedMegas: number
}
