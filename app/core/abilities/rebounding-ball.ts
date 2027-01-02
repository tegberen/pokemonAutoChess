import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { distanceC } from "../../utils/distance"
import { type Board, effectInLine } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"

// hits each enemy as the ball passes their tile, on the way out and back
export function throwReboundingBall(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity,
  hit: (enemy: PokemonEntity) => void
) {
  const { duration, tiles } = PROJECTILE_TIMINGS.REBOUNDING_BALL
  const alreadyHitOut = new Set<PokemonEntity>()
  const alreadyHitBack = new Set<PokemonEntity>()

  effectInLine(board, pokemon, target, ({ x, y }) => {
    const distance = distanceC(pokemon.positionX, pokemon.positionY, x, y)
    if (distance === 0 || distance > tiles) return
    const reachedAt = Math.round(
      duration * (1 - Math.cbrt(1 - distance / tiles))
    )
    const passes = [
      { delay: reachedAt, alreadyHit: alreadyHitOut },
      { delay: 2 * duration - reachedAt, alreadyHit: alreadyHitBack }
    ]
    passes.forEach(({ delay, alreadyHit }) => {
      pokemon.commands.push(
        new DelayedCommand(() => {
          const enemy = board.getEntityOnCell(x, y)
          if (
            enemy &&
            enemy.team !== pokemon.team &&
            enemy.hp > 0 &&
            !alreadyHit.has(enemy)
          ) {
            alreadyHit.add(enemy)
            hit(enemy)
          }
        }, delay)
      )
    })
  })
}
