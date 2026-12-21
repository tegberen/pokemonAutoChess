import { DPS_SPIKES_ID } from "../../types"
import {
  MEGA_SKARMORY_DAMAGE_PER_SPIKES_PASSED
} from "../../types/enum/Blessing"
import { EffectEnum } from "../../types/enum/Effect"
import { AttackType, type Orientation } from "../../types/enum/Game"
import { Item } from "../../types/enum/Item"
import { Passive } from "../../types/enum/Passive"
import { OrientationArray } from "../../utils/orientation"
import type { Board, Cell } from "../board"
import { effectInOrientation } from "../board"

import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

function getLineFrom(
  board: Board,
  origin: PokemonEntity,
  orientation: Orientation
): { x: number; y: number }[] {
  const line: { x: number; y: number }[] = []
  effectInOrientation(board, origin, orientation, ({ x, y }) =>
    line.push({ x, y })
  )
  return line
}

// a roared target leapfrogs every unit in the line and lands on its farthest
// empty cell, passing through every cell before it
function getCellsPassedByRoar(
  board: Board,
  line: { x: number; y: number }[]
) {
  let landingIndex = -1
  line.forEach(({ x, y }, index) => {
    if (!board.getEntityOnCell(x, y)) landingIndex = index
  })
  return line.slice(0, landingIndex + 1)
}

function getOrientationThroughMostSpikes(
  board: Board,
  target: PokemonEntity
): Orientation | null {
  let bestOrientation: Orientation | null = null
  let mostSpikesStacks = 0
  OrientationArray.forEach((orientation) => {
    const passedCells = getCellsPassedByRoar(
      board,
      getLineFrom(board, target, orientation)
    )
    const spikesStacks = passedCells.reduce(
      (total, { x, y }) => total + board.getSpikesStacks(x, y),
      0
    )
    if (spikesStacks > mostSpikesStacks) {
      mostSpikesStacks = spikesStacks
      bestOrientation = orientation
    }
  })
  return bestOrientation
}

function damageTargetForSpikesPassed(
  board: Board,
  target: PokemonEntity,
  passedCells: { x: number; y: number }[]
) {
  if (
    target.hp <= 0 ||
    target.items.has(Item.HEAVY_DUTY_BOOTS) ||
    target.effects.has(EffectEnum.IMMUNITY_BOARD_EFFECTS)
  ) {
    return
  }
  const spikesStacks = passedCells.reduce(
    (total, { x, y }) => total + board.getSpikesStacks(x, y),
    0
  )
  if (spikesStacks === 0) return
  const { takenDamage } = target.handleDamage({
    damage: MEGA_SKARMORY_DAMAGE_PER_SPIKES_PASSED * spikesStacks,
    board,
    attackType: AttackType.TRUE,
    attacker: null,
    shouldTargetGainMana: true
  })
  target.simulation.creditSyntheticDamage(
    target,
    DPS_SPIKES_ID,
    AttackType.TRUE,
    takenDamage
  )
  target.simulation.advanceHazardStackingQuest(target, takenDamage)
}

function pushTargetAlongLine(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity,
  line: { x: number; y: number }[],
  damage: number,
  crit: boolean
) {
  let farthestEmptyCell: { x: number; y: number } | null = null
  line.forEach(({ x, y }) => {
    const value = board.getEntityOnCell(x, y)
    if (value && value.id !== target.id) {
      if (value.team !== pokemon.team) {
        value.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
      }
      board.swapCells(
        target.positionX,
        target.positionY,
        value.positionX,
        value.positionY
      )
    }
    if (!value) farthestEmptyCell = { x, y }
  })
  if (farthestEmptyCell) {
    const { x, y } = farthestEmptyCell as { x: number; y: number }
    board.swapCells(target.positionX, target.positionY, x, y)
  }
}

function megaSkarmoryRoarAt(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity,
  damage: number,
  crit: boolean
) {
  const orientation =
    getOrientationThroughMostSpikes(board, target) ??
    board.orientation(
      pokemon.positionX,
      pokemon.positionY,
      target.positionX,
      target.positionY,
      pokemon,
      target
    )
  const line = getLineFrom(board, target, orientation)
  const passedCells = getCellsPassedByRoar(board, line)
  pushTargetAlongLine(pokemon, board, target, line, damage, crit)
  damageTargetForSpikesPassed(board, target, passedCells)
}

export function roarAt(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity,
  crit: boolean
) {
  const damage = [20, 40, 80, 100, 200][pokemon.stars - 1] ?? 200

  target.handleSpecialDamage(damage, board, AttackType.SPECIAL, pokemon, crit)
  if (pokemon.passive === Passive.MEGA_SKARMORY) {
    megaSkarmoryRoarAt(pokemon, board, target, damage, crit)
    return
  }
  let farthestEmptyCell: Cell | null = null
  effectInOrientation(board, pokemon, target, (cell) => {
    if (cell.value != null && target.id !== cell.value.id) {
      if (cell.value.team !== pokemon.team) {
        cell.value.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
      }
      board.swapCells(
        target.positionX,
        target.positionY,
        cell.value.positionX,
        cell.value.positionY
      )
    }
    if (!cell.value) {
      farthestEmptyCell = cell
    }
  })

  if (farthestEmptyCell) {
    const { x, y } = farthestEmptyCell as Cell
    board.swapCells(target.positionX, target.positionY, x, y)
  }
}

export class RoarStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    roarAt(pokemon, board, target, crit)
  }
}
