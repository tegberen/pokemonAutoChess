import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { chance } from "../../utils/random"
import type { Board } from "../board"
import { effectInLine } from "../board"

import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class ShadowBoneStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [30, 60, 120, 240][pokemon.stars - 1] ?? 240

    effectInLine(board, pokemon, target, (cell) => {
      const enemy = cell.value
      if (enemy != null && enemy.team !== pokemon.team) {
        const flightMs = getPiercingFlightMs(
          pokemon,
          enemy,
          PROJECTILE_TIMINGS.SHADOW_BONE
        )
        hitOnImpact(pokemon, flightMs, () => {
          if (enemy.hp <= 0) return
          enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )

          if (chance(0.5, pokemon)) {
            enemy.addDefense(-6, pokemon, 1, crit)
          }
        })
      }
    })
  }
}
