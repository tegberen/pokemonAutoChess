import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { OrientationArray } from "../../utils/orientation"
import { type Board, effectInOrientation } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class WithdrawStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [10, 20, 40, 80][pokemon.stars - 1] ?? 80

    OrientationArray.forEach((orientation) => {
      effectInOrientation(board, pokemon, orientation, (cell) => {
        if (cell.value && cell.value.team !== pokemon.team) {
          const enemy = cell.value
          const flightMs = getPiercingFlightMs(
            pokemon,
            enemy,
            PROJECTILE_TIMINGS.WITHDRAW
          )
          hitOnImpact(pokemon, flightMs, () => {
            if (enemy.hp <= 0) return
            const destination = board.getKnockBackPlace(
              enemy.positionX,
              enemy.positionY,
              orientation
            )
            if (destination) {
              enemy.moveTo(destination.x, destination.y, board, true)
              enemy.cooldown = 500
            }
            enemy.handleSpecialDamage(
              damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
          })
        }
      })
    })

    const boost = [2, 4, 8, 16][pokemon.stars - 1] ?? 16
    pokemon.addDefense(boost, pokemon, 1, true)
  }
}
