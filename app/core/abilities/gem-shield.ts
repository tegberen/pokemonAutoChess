import { sum } from "../../utils/array"
import { schemaValues } from "../../utils/schemas"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

const GEM_SHIELD_PER_SYNERGY_LEVEL = 10

export class GemShieldStrategy extends AbilityStrategy {
  requiresTarget = false
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity | null,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const synergyLevels = sum(
      schemaValues(pokemon.types).map(
        (synergy) => pokemon.player?.synergies.get(synergy) ?? 0
      )
    )
    pokemon.addShield(
      GEM_SHIELD_PER_SYNERGY_LEVEL * synergyLevels,
      pokemon,
      1,
      crit
    )
    pokemon.hasCastGemShield = true
  }
}
