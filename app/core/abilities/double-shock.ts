import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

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
    const speedFactor = [0.5, 1, 2, 4][pokemon.stars - 1] ?? 4
    const damage = Math.round(speedFactor * pokemon.speed)

    if (executes) {
      pokemon.status.electricField = false
      target.handleSpecialDamage(9999, board, AttackType.SPECIAL, pokemon, crit)
    } else {
      target.handleSpecialDamage(damage, board, AttackType.SPECIAL, pokemon, crit)
    }
  }
}
