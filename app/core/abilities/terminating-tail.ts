import { TERMINATING_TAIL_IMPACT_MS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { distanceC } from "../../utils/distance"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"

function getEnemiesAround(
  board: Board,
  caster: PokemonEntity,
  x: number,
  y: number
) {
  return board
    .getCellsInRange(x, y, 1, true)
    .map((cell) => cell.value)
    .filter(
      (unit): unit is PokemonEntity =>
        unit != null && unit.team !== caster.team && unit.hp > 0
    )
}

function getMostSurroundedEnemy(
  board: Board,
  caster: PokemonEntity,
  target: PokemonEntity
) {
  let best = target
  let mostHit = getEnemiesAround(
    board,
    caster,
    target.positionX,
    target.positionY
  ).length
  const distanceToCaster = (unit: PokemonEntity) =>
    distanceC(
      caster.positionX,
      caster.positionY,
      unit.positionX,
      unit.positionY
    )
  board.cells.forEach((unit) => {
    if (!unit || unit.team !== target.team) return
    if (!unit.isTargettableBy(caster)) return
    const hit = getEnemiesAround(
      board,
      caster,
      unit.positionX,
      unit.positionY
    ).length
    if (
      hit > mostHit ||
      (hit === mostHit && distanceToCaster(unit) < distanceToCaster(best))
    ) {
      best = unit
      mostHit = hit
    }
  })
  return best
}

export function launchTerminatingTail(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity
) {
  const center = getMostSurroundedEnemy(board, pokemon, target)
  const { positionX: x, positionY: y } = center
  pokemon.orientation = board.orientation(
    pokemon.positionX,
    pokemon.positionY,
    x,
    y,
    pokemon,
    center
  )
  pokemon.broadcastAbility({
    skill: "TERMINATING_TAIL",
    targetX: x,
    targetY: y
  })
  pokemon.commands.push(
    new DelayedCommand(() => {
      // the tail lands after the cast, but its KO is still the ability's
      const wasProcessingAbility = pokemon.isProcessingAbility
      pokemon.isProcessingAbility = true
      getEnemiesAround(board, pokemon, x, y).forEach((enemy) =>
        enemy.handleSpecialDamage(
          pokemon.atk,
          board,
          AttackType.TRUE,
          pokemon,
          true
        )
      )
      pokemon.isProcessingAbility = wasProcessingAbility
    }, TERMINATING_TAIL_IMPACT_MS)
  )
}
