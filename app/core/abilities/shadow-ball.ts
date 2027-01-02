import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class ShadowBallStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [30, 60, 100, 200][pokemon.stars - 1] ?? 200
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.SHADOW_BALL.duration, () => {
      if (target.hp > 0) {
        target.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
      }

      board.forEach((x: number, y: number, v: PokemonEntity | undefined) => {
        if (v && pokemon.team != v.team) {
          v.addSpecialDefense(-2, pokemon, 0, false)
        }
      })
    })
  }
}
