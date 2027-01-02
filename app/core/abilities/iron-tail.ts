import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class IronTailStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = Math.round(
      ([1, 1, 1, 2, 4][pokemon.stars - 1] ?? 4) * pokemon.def
    )
    const cellsHit = board.getCellsInFront(pokemon, target, 1)

    const enemies = cellsHit
      .map((cell) => cell.value)
      .filter((v) => v !== undefined && v.team !== pokemon.team)
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.IRON_TAIL.duration, () => {
      for (const enemy of enemies) {
        if (!enemy || enemy.hp <= 0) continue
        const orientation = board.orientation(
          pokemon.positionX,
          pokemon.positionY,
          enemy.positionX,
          enemy.positionY,
          pokemon,
          undefined
        )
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
      }
    })
  }
}
