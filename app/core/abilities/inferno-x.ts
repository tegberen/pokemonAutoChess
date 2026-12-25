import { INFERNO_X_CHARGE_MS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import { gainAbilityPowerOnFatedFlameKO } from "../fated-flame"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const INFERNO_X_SELF_BURN_MS = 5000

export class InfernoXStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = ([3, 3, 3, 3, 6][pokemon.stars - 1] ?? 6) * pokemon.atk

    pokemon.moveTo(target.positionX, target.positionY, board, false)
    pokemon.commands.push(
      new DelayedCommand(() => {
        pokemon.broadcastAbility({
          positionX: pokemon.positionX,
          positionY: pokemon.positionY
        })
        board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .forEach(({ value: enemy }) => {
            if (!enemy || enemy.team === pokemon.team) return
            const result = enemy.handleSpecialDamage(
              damage,
              board,
              AttackType.PHYSICAL,
              pokemon,
              crit
            )
            gainAbilityPowerOnFatedFlameKO(pokemon, enemy, result)
          })
        pokemon.status.triggerBurn(INFERNO_X_SELF_BURN_MS, pokemon, pokemon)
      }, INFERNO_X_CHARGE_MS)
    )
  }
}
