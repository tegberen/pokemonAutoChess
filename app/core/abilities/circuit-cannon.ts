import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import { effectInLine } from "../board"
import { OnAttackEffect } from "../effects/effect"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

const CIRCUIT_CANNON_DURATION = 6000
const CIRCUIT_CANNON_MIN_DAMAGE_RATIO = 0.2

class CircuitCannonEffect extends OnAttackEffect {
  constructor(falloffPerEnemy: number) {
    super(({ pokemon, target, board, crit }) => {
      if (!target) return
      pokemon.broadcastAbility({
        skill: "CIRCUIT_CANNON_SHOT",
        targetX: target.positionX,
        targetY: target.positionY
      })
      let enemiesPassed = 0
      effectInLine(board, pokemon, target, (cell) => {
        const enemy = cell.value
        if (!enemy || enemy.team === pokemon.team) return
        if (enemy !== target) {
          const damageRatio = Math.max(
            CIRCUIT_CANNON_MIN_DAMAGE_RATIO,
            1 - falloffPerEnemy * enemiesPassed
          )
          const damage = pokemon.atk * damageRatio
          // the shot speeds up as it flies, like its sprite
          const { duration, tiles } = PROJECTILE_TIMINGS.CIRCUIT_CANNON
          const progress = Math.min(
            1,
            Math.hypot(
              enemy.positionX - pokemon.positionX,
              enemy.positionY - pokemon.positionY
            ) / tiles
          )
          const flightMs = (Math.acos(1 - progress) / (Math.PI / 2)) * duration
          hitOnImpact(pokemon, Math.round(flightMs), () => {
            if (enemy.hp <= 0) return
            enemy.handleSpecialDamage(
              damage,
              board,
              AttackType.PHYSICAL,
              pokemon,
              crit,
              false
            )
          })
        }
        enemiesPassed++
      })
    })
  }
}

export class CircuitCannonStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity | null,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    pokemon.broadcastAbility({
      targetX: target?.positionX ?? -1,
      targetY: target?.positionY ?? -1,
      ap: 0
    })
    const duration = Math.round(
      CIRCUIT_CANNON_DURATION * (1 + pokemon.ap / 100)
    )
    const speedGain = [10, 20, 30][pokemon.stars - 1] ?? 30
    const falloffPerEnemy = [0.3, 0.2, 0.1][pokemon.stars - 1] ?? 0.1

    pokemon.status.triggerSilence(duration, pokemon, pokemon)
    pokemon.resetCooldown(0)
    const speedBefore = pokemon.speed
    pokemon.addSpeed(speedGain, pokemon, 1, false)
    const speedGained = pokemon.speed - speedBefore

    const cannon = new CircuitCannonEffect(falloffPerEnemy)
    pokemon.effectsSet.add(cannon)
    pokemon.commands.push(
      new DelayedCommand(() => {
        pokemon.effectsSet.delete(cannon)
        pokemon.speed = Math.max(0, pokemon.speed - speedGained)
      }, duration)
    )
  }
}
