import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { distanceC } from "../../utils/distance"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class ShockwaveStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [30, 60, 120, 240][pokemon.stars - 1] ?? 240
    const range = 2 + (pokemon.status.electricField ? 1 : 0)
    board
      .getCellsInRadius(pokemon.positionX, pokemon.positionY, range, false)
      .forEach((cell) => {
        const enemy = cell.value
        if (!enemy || enemy.team === pokemon.team) return
        const distance = distanceC(
          pokemon.positionX,
          pokemon.positionY,
          cell.x,
          cell.y
        )
        const damageMultiplier = 1 - 0.2 * distance
        const { adjacent, farther } = PROJECTILE_TIMINGS.SHOCKWAVE
        hitOnImpact(pokemon, distance <= 1 ? adjacent : farther, () => {
          if (enemy.hp <= 0) return
          enemy.handleSpecialDamage(
            Math.round(damage * damageMultiplier),
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
        })
      })
  }
}
