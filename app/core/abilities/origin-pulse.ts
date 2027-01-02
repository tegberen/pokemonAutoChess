import { BOARD_WIDTH } from "../../config/game/board"
import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class OriginPulseStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [50, 75, 100, 120, 150][pokemon.stars - 1] ?? 150
    board.forEach((x: number, y: number, tg: PokemonEntity | undefined) => {
      if (tg && pokemon.team != tg.team && target.positionY == y) {
        // the pulse crosses the row from the left edge
        const { windup, duration } = PROJECTILE_TIMINGS.ORIGIN_PULSE
        const flightMs = windup + Math.round((x / BOARD_WIDTH) * duration)
        hitOnImpact(pokemon, flightMs, () => {
          if (tg.hp <= 0) return
          tg.handleSpecialDamage(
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
