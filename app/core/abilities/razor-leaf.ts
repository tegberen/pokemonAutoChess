import {
  RAZOR_LEAF_FLIGHT_MS_PER_CELL,
  RAZOR_LEAF_WINDUP_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { distanceC } from "../../utils/distance"
import { OrientationVector } from "../../utils/orientation"
import type { Board } from "../board"
import { effectInOrientation } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class RazorLeafStrategy extends AbilityStrategy {
  canCritByDefault = true
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = [20, 40, 80, 160][pokemon.stars - 1] ?? 160
    const { positionX, positionY } = pokemon
    const orientation = board.orientation(
      positionX,
      positionY,
      target.positionX,
      target.positionY,
      pokemon,
      target
    )
    const struckEnemies: PokemonEntity[] = []
    effectInOrientation(board, pokemon, orientation, ({ value }) => {
      if (value && value.team !== pokemon.team) struckEnemies.push(value)
    })
    let [aimX, aimY] = OrientationVector[orientation]
    // a target between two of the 8 directions can leave the line empty
    if (struckEnemies.length === 0 && target.team !== pokemon.team) {
      struckEnemies.push(target)
      aimX = target.positionX - positionX
      aimY = target.positionY - positionY
    }

    pokemon.broadcastAbility({
      targetX: target.positionX,
      targetY: target.positionY,
      casterId: pokemon.id,
      data: { aimX, aimY }
    })
    for (const enemy of struckEnemies) {
      const cells = distanceC(
        positionX,
        positionY,
        enemy.positionX,
        enemy.positionY
      )
      enemy.commands.push(
        new DelayedCommand(() => {
          if (enemy.hp <= 0) return
          // the blades land after the cast, but their KOs are the ability's
          const wasProcessingAbility = pokemon.isProcessingAbility
          pokemon.isProcessingAbility = true
          enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          pokemon.isProcessingAbility = wasProcessingAbility
        }, RAZOR_LEAF_WINDUP_MS + cells * RAZOR_LEAF_FLIGHT_MS_PER_CELL)
      )
    }
  }
}
