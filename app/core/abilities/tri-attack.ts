import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { randomBetween } from "../../utils/random"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class TriAttackStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const effect = randomBetween(1, 3)
    pokemon.broadcastAbility({ data: { effect } })
    const damage = [60, 120, 250, 500][pokemon.stars - 1] ?? 500
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.TRI_ATTACK.duration, () => {
      if (target.hp <= 0) return
      switch (effect) {
        case 1:
          target.status.triggerFreeze(3000, target, pokemon)
          break
        case 2:
          target.status.triggerBurn(5000, target, pokemon)
          break
        case 3:
          target.status.triggerParalysis(7000, target, pokemon)
          break
      }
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
