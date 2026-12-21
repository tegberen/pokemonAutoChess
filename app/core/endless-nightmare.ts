import { ENDLESS_NIGHTMARE_HP_STOLEN_PER_SECOND } from "../types/enum/Blessing"
import { AttackType, Team } from "../types/enum/Game"
import { Passive } from "../types/enum/Passive"
import { schemaValues } from "../utils/schemas"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"

export function stealHpFromSleepingEnemies(
  darkrai: PokemonEntity,
  board: Board
) {
  const sleepingEnemies = board.cells.filter(
    (enemy): enemy is PokemonEntity =>
      enemy !== undefined &&
      enemy.team !== darkrai.team &&
      enemy.status.sleep &&
      enemy.hp > 0
  )
  sleepingEnemies.forEach((enemy) => {
    const { takenDamage } = enemy.handleDamage({
      damage: ENDLESS_NIGHTMARE_HP_STOLEN_PER_SECOND,
      board,
      attackType: AttackType.TRUE,
      attacker: darkrai,
      shouldTargetGainMana: true
    })
    if (takenDamage > 0) darkrai.handleHeal(takenDamage, darkrai, 0, false)
  })
}

export function isSleepKeptDespiteDamage(sleeper: PokemonEntity) {
  const enemyTeam =
    sleeper.team === Team.BLUE_TEAM
      ? sleeper.simulation.redTeam
      : sleeper.simulation.blueTeam
  return schemaValues(enemyTeam).some(
    (enemy) => enemy.passive === Passive.MEGA_DARKRAI && enemy.hp > 0
  )
}
