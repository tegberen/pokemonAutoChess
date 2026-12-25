import { AttackType, Team } from "../../types/enum/Game"
import type { Board } from "../board"
import { gainAbilityPowerOnFatedFlameKO } from "../fated-flame"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const EXPLOSION_Y_BURN_MS = 5000

export class ExplosionYStrategy extends AbilityStrategy {
  requiresTarget = false
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity | null,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const opponentTeam =
      pokemon.team === Team.BLUE_TEAM ? Team.RED_TEAM : Team.BLUE_TEAM
    const landing = pokemon.state.getMostSurroundedCoordinateAvailablePlace(
      opponentTeam,
      board
    )
    if (!landing) return
    const { x, y } = landing
    pokemon.skydiveTo(x, y, board)

    pokemon.commands.push(
      new DelayedCommand(() => {
        pokemon.broadcastAbility({
          positionX: x,
          positionY: y,
          targetX: x,
          targetY: y
        })
      }, 500)
    )

    pokemon.commands.push(
      new DelayedCommand(() => {
        // landed: enemies can retaliate to the damage again
        pokemon.status.skydiving = false
        const damage = [20, 40, 60, 80, 150][pokemon.stars - 1] ?? 150
        board.getAdjacentCells(x, y).forEach(({ value: enemy }) => {
          if (!enemy || enemy.team === pokemon.team) return
          enemy.status.triggerBurn(EXPLOSION_Y_BURN_MS, enemy, pokemon)
          const result = enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          gainAbilityPowerOnFatedFlameKO(pokemon, enemy, result)
        })
      }, 1000)
    )
  }
}
