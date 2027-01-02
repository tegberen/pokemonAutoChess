import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { type Board, effectInLine } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class TripleArrowsStrategy extends AbilityStrategy {
  canCritByDefault = true
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [10, 20, 40, 80][pokemon.stars - 1] ?? 80

    for (let i = 0; i < 3; i++) {
      effectInLine(board, pokemon, target, (cell) => {
        if (cell.value != null && cell.value.team !== pokemon.team) {
          const enemy = cell.value
          const timing = PROJECTILE_TIMINGS.TRIPLE_ARROWS
          const flightMs =
            (i + 1) * timing.stagger +
            getPiercingFlightMs(pokemon, enemy, timing)
          hitOnImpact(pokemon, flightMs, () => {
            if (enemy.hp <= 0) return
            enemy.handleSpecialDamage(
              damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
            enemy.addDefense(-2, pokemon, 0, false)
            enemy.status.triggerFlinch(1000, enemy, pokemon)
          })
        }
      })
    }
  }
}
