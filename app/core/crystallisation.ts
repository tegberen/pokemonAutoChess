import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { getSynergyTier } from "../models/colyseus-models/synergies"
import { ROCK_AWAKENING_TIER } from "../types/enum/Awakening"
import { Passive } from "../types/enum/Passive"
import { Synergy } from "../types/enum/Synergy"
import { isOnBenchOutsideTideGuardianSlot } from "../utils/board"
import { schemaValues } from "../utils/schemas"

export const MAX_WEATHER_ROCKS = 3
export const MEGA_STEELIX_EXTRA_WEATHER_ROCKS = 2

export function isMegaSteelixFielded(player: Player): boolean {
  return schemaValues(player.board).some(
    (pokemon) =>
      pokemon.passive === Passive.MEGA_STEELIX &&
      !isOnBenchOutsideTideGuardianSlot(pokemon)
  )
}

export function getWeatherRockStorage(player: Player): number {
  return (
    MAX_WEATHER_ROCKS +
    (isMegaSteelixFielded(player) ? MEGA_STEELIX_EXTRA_WEATHER_ROCKS : 0)
  )
}

export function canCrystallise(pokemon: Pokemon, player: Player): boolean {
  return (
    pokemon.types.has(Synergy.ROCK) &&
    (pokemon.passive === Passive.MEGA_STEELIX ||
      getSynergyTier(player.synergies, Synergy.ROCK) >= ROCK_AWAKENING_TIER)
  )
}
