import {
  HEAVY_SLAM_HIT_MS,
  HEAVY_SLAM_SECOND_WAVE_HIT_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const DAMAGE_PER_EXTRA_MAX_HP = 0.5
const SECOND_WAVE_EXTRA_MAX_HP = 0.5

export class HeavySlamStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const baseDamage = [15, 30, 60, 120][pokemon.stars - 1] ?? 120
    const extraMaxHP = Math.max(
      0,
      (pokemon.maxHP - target.maxHP) / target.maxHP
    )
    const damage = Math.round(
      baseDamage * (1 + DAMAGE_PER_EXTRA_MAX_HP * extraMaxHP)
    )
    const hasSecondWave = extraMaxHP >= SECOND_WAVE_EXTRA_MAX_HP

    pokemon.broadcastAbility({
      targetX: target.positionX,
      targetY: target.positionY,
      casterId: pokemon.id,
      data: { hasSecondWave: hasSecondWave ? 1 : 0 }
    })
    pokemon.commands.push(
      new DelayedCommand(
        () => {
          if (pokemon.hp <= 0) return
          // the slam lands after the cast, but its KOs are the ability's
          const wasProcessingAbility = pokemon.isProcessingAbility
          pokemon.isProcessingAbility = true
          board
            .getAdjacentCells(pokemon.positionX, pokemon.positionY, false)
            .forEach(({ value: enemy }) => {
              if (!enemy || enemy.team === pokemon.team) return
              enemy.handleSpecialDamage(
                damage,
                board,
                AttackType.SPECIAL,
                pokemon,
                crit
              )
            })
          pokemon.isProcessingAbility = wasProcessingAbility
        },
        hasSecondWave ? HEAVY_SLAM_SECOND_WAVE_HIT_MS : HEAVY_SLAM_HIT_MS
      )
    )
  }
}
