import {
  MYSTICAL_FIRE_CIRCLE_MS,
  MYSTICAL_FIRE_FLAMES,
  MYSTICAL_FIRE_STRIKE_STAGGER_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class MysticalFireStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)

    pokemon.broadcastAbility({
      skill: "MYSTICAL_FIRE_CIRCLE",
      targetX: target.positionX,
      targetY: target.positionY
    })
    for (let flame = 0; flame < MYSTICAL_FIRE_FLAMES; flame++) {
      const isLastFlame = flame === MYSTICAL_FIRE_FLAMES - 1
      pokemon.commands.push(
        new DelayedCommand(
          () => this.strike(pokemon, board, target, crit, isLastFlame),
          MYSTICAL_FIRE_CIRCLE_MS + flame * MYSTICAL_FIRE_STRIKE_STAGGER_MS
        )
      )
    }
  }

  strike(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean,
    isLastFlame: boolean
  ) {
    const { positionX, positionY } = target
    pokemon.broadcastAbility({
      skill: isLastFlame ? "MYSTICAL_FIRE_EXPLOSION" : "MYSTICAL_FIRE_HIT",
      targetX: positionX,
      targetY: positionY
    })
    const burnDuration = Math.round(
      ([1000, 2000, 3000, 6000][pokemon.stars - 1] ?? 6000) *
        (1 + pokemon.ap / 100) *
        (crit ? pokemon.critPower : 1)
    )

    board
      .getAdjacentCells(positionX, positionY, true)
      .forEach(({ x, y, value: enemy }) => {
        if (!enemy || enemy.team === pokemon.team) return
        if (x !== positionX || y !== positionY) {
          pokemon.broadcastAbility({
            skill: "MYSTICAL_FIRE_HIT",
            targetX: x,
            targetY: y
          })
        }
        enemy.handleSpecialDamage(
          pokemon.atk * 0.5,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
        enemy.addAbilityPower(-3, pokemon, 1, crit)
        if (enemy.ap < 0) {
          enemy.status.triggerBurn(burnDuration, enemy, pokemon)
        }
      })
  }
}
