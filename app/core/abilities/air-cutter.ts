import {
  AIR_CUTTER_FLIGHT_MS_PER_CELL,
  AIR_CUTTER_LANDING_MARGIN_MS,
  AIR_CUTTER_WINDUP_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import { getMoveSpeed } from "../move-speed"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class AirCutterStrategy extends AbilityStrategy {
  canCritByDefault = true
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const flewAway = Boolean(pokemon.flyAway(board, false))
    // the client flies him over at a speed that takes 1 / (2 * move speed)
    // seconds per straight move and up to SQRT2 longer on a diagonal
    const landingMs = flewAway
      ? Math.ceil((1000 * Math.SQRT2) / (2 * getMoveSpeed(pokemon))) +
        AIR_CUTTER_LANDING_MARGIN_MS
      : 0
    pokemon.commands.push(
      new DelayedCommand(
        () => this.throwBlades(pokemon, board, target, crit),
        landingMs
      )
    )
  }

  throwBlades(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    if (pokemon.hp <= 0) return
    const aim =
      target.hp > 0
        ? target
        : board.getClosestEnemy(
            pokemon.positionX,
            pokemon.positionY,
            target.team
          )
    if (!aim) return
    pokemon.broadcastAbility({
      targetX: aim.positionX,
      targetY: aim.positionY,
      ap: Math.round(pokemon.ap * (crit ? pokemon.critPower : 1))
    })
    const damage = [20, 40, 80, 160][pokemon.stars - 1] ?? 160
    const { positionX: fromX, positionY: fromY } = pokemon
    board
      .getCellsBetween(fromX, fromY, aim.positionX, aim.positionY)
      .forEach((cell) => {
        const enemy = cell.value
        if (!enemy || enemy.team === pokemon.team) return
        const cellsAway = Math.max(
          Math.abs(cell.x - fromX),
          Math.abs(cell.y - fromY)
        )
        pokemon.commands.push(
          new DelayedCommand(
            () => {
              if (enemy.hp <= 0) return
              pokemon.broadcastAbility({
                skill: "AIR_CUTTER_HIT",
                positionX: enemy.positionX,
                positionY: enemy.positionY,
                targetX: enemy.positionX,
                targetY: enemy.positionY
              })
              enemy.handleSpecialDamage(
                damage,
                board,
                AttackType.SPECIAL,
                pokemon,
                crit
              )
            },
            AIR_CUTTER_WINDUP_MS + cellsAway * AIR_CUTTER_FLIGHT_MS_PER_CELL
          )
        )
      })
  }
}
