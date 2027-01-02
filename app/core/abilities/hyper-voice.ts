import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { BOARD_WIDTH } from "../../config/game/board"
import { AttackType } from "../../types/enum/Game"
import { chance } from "../../utils/random"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class HyperVoiceStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [30, 60, 120, 240][pokemon.stars - 1] ?? 240
    const confusionDuration = [1000, 2000, 3000, 6000][pokemon.stars - 1] ?? 6000
    board.forEach((x: number, y: number, tg: PokemonEntity | undefined) => {
      if (tg && pokemon.team != tg.team && target.positionY == y) {
        // the wave crosses the row from the left edge
        const flightMs = Math.round(
          (x / BOARD_WIDTH) * PROJECTILE_TIMINGS.HYPER_VOICE.duration
        )
        hitOnImpact(pokemon, flightMs, () => {
          if (tg.hp <= 0) return
          tg.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          if (chance(0.3, pokemon)) {
            tg.status.triggerConfusion(confusionDuration, tg, pokemon)
          }
        })
      }
    })
  }
}
