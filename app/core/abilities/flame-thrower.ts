import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { distanceM } from "../../utils/distance"
import type { Board } from "../board"
import { effectInLine } from "../board"
import { hitOnImpact } from "./hit-on-impact"

import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class FlameThrowerStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)

    const ppBurnPercent = [100, 200, 300, 400][pokemon.stars - 1] ?? 400
    const ppBurn = Math.round(
      ((pokemon.atk * ppBurnPercent) / 100) * (1 + pokemon.ap / 100)
    )

    effectInLine(board, pokemon, target, (cell) => {
      const enemy = cell.value
      if (enemy == null || enemy.team === pokemon.team) return

      enemy.status.triggerBurn(3000, enemy, pokemon)

      const ppBeforeBurn = enemy.pp
      enemy.addPP(-ppBurn, pokemon, 0, false)
      const burnedPP = ppBeforeBurn - enemy.pp
      if (burnedPP < 0) return // twist band turned the burn into a PP gain
      if (burnedPP === 0 && ppBeforeBurn > 0) return // PP loss prevented (tree status, ...)

      if (burnedPP > 0) enemy.count.manaBurnCount++

      const overflow = ppBurn - burnedPP
      if (overflow <= 0) return

      pokemon.broadcastAbility({
        skill: "FLAMETHROWER_ERUPT",
        targetX: enemy.positionX,
        targetY: enemy.positionY
      })

      // matches the eruption, which trails the flame front
      const tilesAway = distanceM(
        pokemon.positionX,
        pokemon.positionY,
        enemy.positionX,
        enemy.positionY
      )
      const { delay, delayPerTile } = PROJECTILE_TIMINGS.FLAMETHROWER
      hitOnImpact(pokemon, delay + tilesAway * delayPerTile, () => {
        if (enemy.hp <= 0) return
        enemy.handleSpecialDamage(
          overflow,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
      })
    })
  }
}
