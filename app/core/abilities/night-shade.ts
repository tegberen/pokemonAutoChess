import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class NightShadeStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = Math.ceil(
      ([0.25, 0.33, 0.5, 0.7][pokemon.stars - 1] ?? 0.7) *
        target.maxHP *
        (1 + (0.5 * pokemon.ap) / 100)
    )
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.NIGHT_SHADE.duration, () => {
      if (target.hp <= 0) return
      target.handleSpecialDamage(
        damage,
        board,
        AttackType.TRUE,
        pokemon,
        crit,
        false
      )
    })
  }
}
