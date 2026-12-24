import { TERMINATING_TAIL_CAST_EVERY } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { Passive } from "../../types/enum/Passive"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { launchTerminatingTail } from "./terminating-tail"

export class LeafBladeStrategy extends AbilityStrategy {
  canCritByDefault = true
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    const isTerminatingTail =
      pokemon.passive === Passive.MEGA_SCEPTILE &&
      (pokemon.count.ult + 1) % TERMINATING_TAIL_CAST_EVERY === 0
    super.process(pokemon, board, target, true, isTerminatingTail)
    if (isTerminatingTail) {
      launchTerminatingTail(pokemon, board, target)
      return
    }
    const damage = Math.round(pokemon.atk * ([100, 125, 150, 250][pokemon.stars - 1] ?? 250) / 100)
    target.handleSpecialDamage(damage, board, AttackType.TRUE, pokemon, true)
  }
}
