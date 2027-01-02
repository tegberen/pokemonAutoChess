import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { isUnderZenith } from "../../utils/weather"
import type { Board } from "../board"
import { effectInLine } from "../board"

import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class SolarBeamStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    let damage = [25, 50, 100, 200][pokemon.stars - 1] ?? 200
    if (isUnderZenith(pokemon) || pokemon.status.light) {
      damage = damage * 1.3
      pokemon.addPP(20, pokemon, 0, false)
    }
    const { duration, beamTiles } = PROJECTILE_TIMINGS.SOLAR_BEAM
    const tipTiles = beamTiles * (1 + pokemon.ap / 200)
    const targetTiles = Math.hypot(
      target.positionX - pokemon.positionX,
      target.positionY - pokemon.positionY
    )
    effectInLine(board, pokemon, target, (cell) => {
      if (cell.value != null && cell.value.team !== pokemon.team) {
        const enemy = cell.value
        const tiles = Math.hypot(
          cell.x - pokemon.positionX,
          cell.y - pokemon.positionY
        )
        const progress = (tiles - tipTiles) / targetTiles
        const flightMs = Math.round(
          Math.max(0, Math.min(1, progress)) * duration
        )
        hitOnImpact(pokemon, flightMs, () => {
          if (enemy.hp <= 0) return
          enemy.status.triggerBurn(3000, enemy, pokemon)
          enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
        })
      }
    })
  }
}
