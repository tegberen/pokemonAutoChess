import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class SludgeWaveStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const duration = Math.round(
      ([2000, 3000, 4000, 8000][pokemon.stars - 1] ?? 8000) *
        (1 + pokemon.ap / 100) *
        (crit ? pokemon.critPower : 1)
    )
    const damage = [10, 20, 40, 80][pokemon.stars - 1] ?? 80
    const poisonStacks = [1, 1, 2, 4][pokemon.stars - 1] ?? 4
    const { positionX, positionY } = target
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.SLUDGE_WAVE.duration, () => {
      board
        .getAdjacentCells(positionX, positionY, true)
        .forEach((cell) => {
          if (cell.value && cell.value.team != pokemon.team) {
            for (let stack = 0; stack < poisonStacks; stack++) {
              cell.value.status.triggerPoison(duration, cell.value, pokemon)
            }
            cell.value.handleSpecialDamage(
              damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
          }
        })
    })
  }
}
