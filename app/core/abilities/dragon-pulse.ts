import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { releaseDragonPulse } from "../reverberating-thunderclap"
import { AbilityStrategy } from "./ability-strategy"

export class DragonPulseStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    releaseDragonPulse({ caster: pokemon, board, target, crit })
  }
}
