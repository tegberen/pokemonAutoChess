import {
  RISING_VOLTAGE_DAMAGE_PER_CHARGE,
  RISING_VOLTAGE_GATHERED_STRIKE_MS
} from "../../config/game/abilities"
import { Ability } from "../../types/enum/Ability"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class RisingVoltageStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const chargedAllies = board.cells.filter(
      (unit): unit is PokemonEntity =>
        unit != null &&
        unit !== pokemon &&
        unit.team === pokemon.team &&
        unit.hp > 0 &&
        unit.status.electricField
    )
    if (chargedAllies.length === 0) {
      this.strike(pokemon, board, target, crit, 0)
      return
    }

    chargedAllies.forEach((ally) =>
      pokemon.broadcastAbility({
        skill: "RISING_VOLTAGE_CHARGE",
        positionX: ally.positionX,
        positionY: ally.positionY,
        targetX: pokemon.positionX,
        targetY: pokemon.positionY
      })
    )
    pokemon.broadcastAbility({ skill: "RISING_VOLTAGE_GATHER" })
    pokemon.commands.push(
      new DelayedCommand(() => {
        const struck =
          target.hp > 0
            ? target
            : board.getClosestEnemies(
                pokemon.positionX,
                pokemon.positionY,
                target.team
              )[0]
        if (!struck) return
        // the bolt lands after the cast, but its KO is still the ability's
        const wasProcessingAbility = pokemon.isProcessingAbility
        pokemon.isProcessingAbility = true
        this.strike(pokemon, board, struck, crit, chargedAllies.length)
        pokemon.isProcessingAbility = wasProcessingAbility
      }, RISING_VOLTAGE_GATHERED_STRIKE_MS)
    )
  }

  private strike(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean,
    charges: number
  ) {
    pokemon.broadcastAbility({
      skill: Ability.RISING_VOLTAGE,
      targetX: target.positionX,
      targetY: target.positionY,
      data: { charges }
    })
    const damage = [30, 60, 120, 240][pokemon.stars - 1] ?? 240
    target.handleSpecialDamage(
      damage * (1 + RISING_VOLTAGE_DAMAGE_PER_CHARGE * charges),
      board,
      AttackType.SPECIAL,
      pokemon,
      crit,
      true
    )
  }
}
