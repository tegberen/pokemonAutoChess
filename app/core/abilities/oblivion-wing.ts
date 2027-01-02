import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { type Board, effectInLine } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class OblivionWingStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = [60, 80, 100, 200][pokemon.stars - 1] ?? 200
    // only the first cast leaps: after that it fires from where it stands
    const corner = pokemon.hasLeapedToBackline
      ? { x: pokemon.positionX, y: pokemon.positionY }
      : board.getTeleportationCell(
          pokemon.positionX,
          pokemon.positionY,
          pokemon.team
        )
    if (corner) {
      const targetX = target.positionX
      const targetY = target.positionY
      if (!pokemon.hasLeapedToBackline) {
        pokemon.hasLeapedToBackline = true
        pokemon.moveTo(corner.x, corner.y, board, false)
        pokemon.range += 2
      }
      pokemon.orientation = board.orientation(
        corner.x,
        corner.y,
        targetX,
        targetY,
        pokemon,
        undefined
      )
      pokemon.broadcastAbility({
        positionX: corner.x,
        positionY: corner.y,
        targetX: targetX,
        targetY: targetY,
        // the client has not moved the sprite to the corner yet
        casterId: pokemon.id
      })

      const { windup, impact, heal } = PROJECTILE_TIMINGS.OBLIVION_WING
      let totalDamage = 0
      pokemon.commands.push(
        new DelayedCommand(() => {
          effectInLine(
            board,
            { positionX: corner.x, positionY: corner.y } as PokemonEntity,
            { positionX: targetX, positionY: targetY } as PokemonEntity,
            (cell) => {
              if (cell.value != null && cell.value.team !== pokemon.team) {
                const { takenDamage } = cell.value.handleSpecialDamage(
                  damage,
                  board,
                  AttackType.SPECIAL,
                  pokemon,
                  crit
                )
                totalDamage += takenDamage
              }
            }
          )
        }, windup + impact)
      )
      pokemon.commands.push(
        new DelayedCommand(() => {
          if (totalDamage > 0) {
            pokemon.handleHeal(
              Math.round(0.75 * totalDamage),
              pokemon,
              0,
              false
            )
          }
        }, windup + impact + heal)
      )
    }
  }
}
