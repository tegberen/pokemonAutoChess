import { EvolutionTime } from "../../config"
import type Player from "../../models/colyseus-models/player"
import type { Pokemon } from "../../models/colyseus-models/pokemon"
import { EffectEnum } from "../../types/enum/Effect"
import { Pkm } from "../../types/enum/Pokemon"

export function getHatchTime(pokemon: Pokemon, player: Player): number {
  if (pokemon.hatchTimeOverride != null) return pokemon.hatchTimeOverride
  if (pokemon.name === Pkm.EGG) {
    return player.effects.has(EffectEnum.BREEDER)
      ? EvolutionTime.EGG_HATCH_BREEDER
      : EvolutionTime.EGG_HATCH
  }
  return EvolutionTime.EVOLVE_HATCH
}
