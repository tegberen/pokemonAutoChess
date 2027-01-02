import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { calcAngleDegrees } from "../../utils/number"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class SurfStrategy extends AbilityStrategy {
  requiresTarget = false
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: null,
    crit: boolean,
    preventDefaultAnim?: boolean,
    tierLevel = pokemon.stars
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = [20, 40, 80, 160][tierLevel - 1] ?? 160
    const farthestCoordinate =
      board.getFarthestTargetCoordinateAvailablePlace(pokemon)
    const targetsHit: Set<PokemonEntity> = new Set()

    if (farthestCoordinate) {
      pokemon.broadcastAbility({
        targetX: farthestCoordinate.x,
        targetY: farthestCoordinate.y
      })
      const cells = board.getCellsBetween(
        pokemon.positionX,
        pokemon.positionY,
        farthestCoordinate.x,
        farthestCoordinate.y
      )
      const surfAngle = calcAngleDegrees(
        farthestCoordinate.x - pokemon.positionX,
        farthestCoordinate.y - pokemon.positionY
      )
      const surfTiming = {
        duration: PROJECTILE_TIMINGS.SURF.duration,
        tiles: Math.hypot(
          farthestCoordinate.x - pokemon.positionX,
          farthestCoordinate.y - pokemon.positionY
        )
      }
      cells.forEach((cell) => {
        const enemy = cell.value
        if (!enemy || enemy.team === pokemon.team) return
        targetsHit.add(enemy)
        const targetAngle = calcAngleDegrees(
          enemy.positionX - pokemon.positionX,
          enemy.positionY - pokemon.positionY
        )
        // Push targets back 1 tile horizontally
        const dx =
          (surfAngle > 180 ? -1 : 1) * (targetAngle < surfAngle ? +1 : -1)
        const flightMs = getPiercingFlightMs(pokemon, enemy, surfTiming)
        hitOnImpact(pokemon, flightMs, () => {
          if (enemy.hp <= 0) return
          enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          const newX = enemy.positionX + dx
          if (
            board.isOnBoard(newX, enemy.positionY) &&
            board.getEntityOnCell(newX, enemy.positionY) === undefined
          ) {
            enemy.moveTo(newX, enemy.positionY, board, true)
            enemy.cooldown = 500
          }
        })
      })

      pokemon.moveTo(farthestCoordinate.x, farthestCoordinate.y, board, false)
    }

    if (targetsHit.size === 0 && farthestCoordinate?.target) {
      // ensure to at least hit the farthest target
      const farthestTarget = farthestCoordinate.target
      hitOnImpact(pokemon, PROJECTILE_TIMINGS.SURF.duration, () => {
        if (farthestTarget.hp <= 0) return
        farthestTarget.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
      })
    }
  }
}
