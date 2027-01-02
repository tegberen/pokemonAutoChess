import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class DoubleShockStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const executes = pokemon.status.electricField
    pokemon.broadcastAbility({
      skill: executes ? "DOUBLE_SHOCK_EXECUTE" : pokemon.skill,
      targetX: target.positionX,
      targetY: target.positionY,
      ap: Math.round(pokemon.ap * (crit ? pokemon.critPower : 1))
    })
    pokemon.status.triggerParalysis(3000, pokemon, pokemon)
    const speedFactor = [1, 2, 3, 6][pokemon.stars - 1] ?? 6
    const damage = Math.round(speedFactor * pokemon.speed)

    if (executes) pokemon.status.electricField = false
    // the orb leaves after the charge, and the execution is a last, later hit
    const { release, flight, executeAfter } = PROJECTILE_TIMINGS.DOUBLE_SHOCK
    const impactMs = release + flight + (executes ? executeAfter : 0)
    hitOnImpact(pokemon, impactMs, () => {
      if (target.hp <= 0) return
      target.handleSpecialDamage(
        executes ? 9999 : damage,
        board,
        AttackType.SPECIAL,
        pokemon,
        crit
      )
    })
  }
}
