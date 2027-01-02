import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import { effectInLine } from "../board"

import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class SandsearStormStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [45,60,75,150][pokemon.stars - 1] ?? 150
    const burnDuration = [2000, 2000, 2000, 5000][pokemon.stars - 1] ?? 5000

    effectInLine(board, pokemon, target, (cell) => {
      if (cell.value != null && cell.value.team !== pokemon.team) {
        const enemy = cell.value
        const flightMs = getPiercingFlightMs(
          pokemon,
          enemy,
          PROJECTILE_TIMINGS.SANDSEAR_STORM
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
          enemy.status.triggerBurn(burnDuration, enemy, pokemon)
        })
      }
    })
  }
}
