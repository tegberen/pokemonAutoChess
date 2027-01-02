import { BOARD_WIDTH } from "../../config"
import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class HyperDrillStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = [10, 20, 40, 50, 100][pokemon.stars - 1] ?? 100
    const boardPlayer = target.simulation.bluePlayer
    let doubleDamage = false
    if (boardPlayer) {
      const index = target.positionY * BOARD_WIDTH + target.positionX
      if (boardPlayer.groundHoles[index] === 5) {
        doubleDamage = true
      } else {
        boardPlayer.groundHoles[index] =
          (boardPlayer.groundHoles[index] ?? 0) + 1
      }
      pokemon.broadcastAbility({
        targetX: target.positionX,
        targetY: target.positionY,
        delay: boardPlayer.groundHoles[index] // delay will hold the ground hole depth info
      })
    }

    hitOnImpact(pokemon, PROJECTILE_TIMINGS.HYPER_DRILL.duration, () => {
      if (target.hp <= 0) return
      if (target.status.protect) {
        target.status.protect = false
        target.status.protectCooldown = 0
      }
      target.handleSpecialDamage(
        damage * (doubleDamage ? 2 : 1),
        board,
        AttackType.TRUE,
        pokemon,
        crit
      )
    })
  }
}
