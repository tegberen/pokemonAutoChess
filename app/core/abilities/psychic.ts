import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import {
  Blessing,
  CELL_BRAWLER_ABILITY_LIFESTEAL,
  CELL_BRAWLER_OVERHEAL_TO_MAX_HP
} from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class PsychicStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [40, 80, 160, 320][pokemon.stars - 1] ?? 320
    const cells = board.getAdjacentCells(
      target.positionX,
      target.positionY,
      true
    )
    const enemies = cells
      .map((cell) => cell.value)
      .filter((unit) => unit && unit.team !== pokemon.team)
    hitOnImpact(pokemon, PROJECTILE_TIMINGS.PSYCHIC.duration, () => {
      let totalDamageDealt = 0
      enemies.forEach((enemy) => {
        if (enemy && enemy.hp > 0) {
          const { takenDamage } = enemy.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          totalDamageDealt += takenDamage
          enemy.addPP(-15, pokemon, 0, false)
          enemy.count.manaBurnCount++
        }
      })

      if (
        pokemon.hp > 0 &&
        pokemon.heroBlessings?.has(Blessing.CELL_BRAWLER)
      ) {
        const { overheal } = pokemon.handleHeal(
          CELL_BRAWLER_ABILITY_LIFESTEAL * totalDamageDealt,
          pokemon,
          0,
          false
        )
        if (overheal > 0) {
          pokemon.addMaxHP(
            CELL_BRAWLER_OVERHEAL_TO_MAX_HP * overheal,
            pokemon,
            0,
            false
          )
        }
      }
    })
  }
}
