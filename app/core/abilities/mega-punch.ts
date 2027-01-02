import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class MegaPunchStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.FIGHTING_ICON.duration, () => {
      if (target.hp <= 0) return
      let damage = [20, 40, 60, 120][pokemon.stars - 1] ?? 120
      if (pokemon.def > target.def) damage *= 2
      target.handleSpecialDamage(
        damage,
        board,
        AttackType.SPECIAL,
        pokemon,
        crit
      )
    })
  }
}
