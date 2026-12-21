import { Ability } from "../types/enum/Ability"
import {
  HAZARD_STACKING_MAX_SPIKES_STACKS,
  HAZARD_STACKING_SPREAD_SPIKES
} from "../types/enum/Blessing"
import { EffectEnum } from "../types/enum/Effect"
import { pickNRandomIn } from "../utils/random"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"

export function spreadHazardStackingSpikes(
  skarmory: PokemonEntity,
  board: Board
) {
  const openCells: { x: number; y: number }[] = []
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.columns; x++) {
      const isUnderAlly = board.getEntityOnCell(x, y)?.team === skarmory.team
      const isFull =
        board.getSpikesStacks(x, y) >= HAZARD_STACKING_MAX_SPIKES_STACKS
      if (!isUnderAlly && !isFull) openCells.push({ x, y })
    }
  }
  pickNRandomIn(openCells, HAZARD_STACKING_SPREAD_SPIKES).forEach(
    ({ x, y }) => {
      board.addBoardEffect(
        x,
        y,
        EffectEnum.SPIKES,
        skarmory.simulation,
        skarmory
      )
      skarmory.broadcastAbility({
        skill: Ability.SPIKES,
        targetX: x,
        targetY: y
      })
    }
  )
}
