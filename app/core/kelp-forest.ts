import {
  Blessing,
  KELP_FOREST_HEAL_RATIO,
  KELP_FOREST_RADIUS,
  KELP_FOREST_SPECIAL_DEFENSE_BY_STAR,
  MEGA_DRAGALGE_SPEED_LOSS_PER_STACK
} from "../types/enum/Blessing"
import { Team } from "../types/enum/Game"
import { Passive } from "../types/enum/Passive"
import { schemaValues } from "../utils/schemas"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"

function getAlliesInKelpForest(champion: PokemonEntity, board: Board) {
  return board
    .getCellsInRadius(
      champion.positionX,
      champion.positionY,
      KELP_FOREST_RADIUS,
      true
    )
    .flatMap(({ value }) =>
      value && value.team === champion.team && value.hp > 0 ? [value] : []
    )
}

export function healKelpForest(champion: PokemonEntity, board: Board) {
  getAlliesInKelpForest(champion, board).forEach((ally) =>
    ally.handleHeal(ally.speDef * KELP_FOREST_HEAL_RATIO, champion, 0, false)
  )
}

export function onPoisonStackInflicted(
  target: PokemonEntity,
  inflicter: PokemonEntity
) {
  if (target.team === inflicter.team) return
  const { blueTeam, redTeam, board } = inflicter.simulation
  const alliesAlive = schemaValues(
    inflicter.team === Team.BLUE_TEAM ? blueTeam : redTeam
  ).filter((ally) => ally.hp > 0)

  alliesAlive
    .filter((ally) => ally.heroBlessings.has(Blessing.KELP_FOREST))
    .filter((champion) =>
      getAlliesInKelpForest(champion, board).includes(inflicter)
    )
    .forEach((champion) => {
      const specialDefenseByStar = KELP_FOREST_SPECIAL_DEFENSE_BY_STAR
      const starIndex =
        Math.min(champion.stars, specialDefenseByStar.length) - 1
      inflicter.addSpecialDefense(
        specialDefenseByStar[starIndex],
        champion,
        0,
        false
      )
    })

  const megaDragalge = alliesAlive.find(
    (ally) => ally.passive === Passive.MEGA_DRAGALGE
  )
  // a poison that runs out and is inflicted again never slows a second time
  const newSlowedStacks = target.status.poisonStacks - target.kelpSlowedStacks
  if (megaDragalge && newSlowedStacks > 0) {
    target.kelpSlowedStacks = target.status.poisonStacks
    target.addSpeed(
      -MEGA_DRAGALGE_SPEED_LOSS_PER_STACK * newSlowedStacks,
      megaDragalge,
      0,
      false
    )
  }
}
