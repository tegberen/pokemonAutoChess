import type Player from "../models/colyseus-models/player"
import {
  Blessing,
  MEGA_HOUNDOOM_CRIT_CHANCE_PER_ALLY,
  MEGA_HOUNDOOM_CRIT_POWER_PER_ALLY
} from "../types/enum/Blessing"
import { Passive } from "../types/enum/Passive"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import { distanceC, distanceM } from "../utils/distance"
import { min } from "../utils/number"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"

function getUnitsSurrounding(target: PokemonEntity, board: Board) {
  return board
    .getAdjacentCells(target.positionX, target.positionY)
    .flatMap(({ value }) => (value && value.hp > 0 ? [value] : []))
}

// replaces the previous bonus instead of adding to it, so it follows the
// number of allies around the current target
export function setPackHuntAllies(pokemon: PokemonEntity, nbAllies: number) {
  const { packHuntCrit } = pokemon
  if (packHuntCrit.nbAllies === nbAllies) return
  const critChanceWithoutPack = pokemon.critChance - packHuntCrit.critChance
  const critPowerWithoutPack = pokemon.critPower - packHuntCrit.critPower
  const critChanceGained = nbAllies * MEGA_HOUNDOOM_CRIT_CHANCE_PER_ALLY
  const critChance = Math.min(
    critChanceGained,
    min(0)(100 - critChanceWithoutPack)
  )
  // like any other crit chance, what goes over 100 becomes crit power
  const critPower =
    (nbAllies * MEGA_HOUNDOOM_CRIT_POWER_PER_ALLY +
      critChanceGained -
      critChance) /
    100
  pokemon.packHuntCrit = { nbAllies, critChance, critPower }
  pokemon.critChance = critChanceWithoutPack + critChance
  pokemon.critPower = critPowerWithoutPack + critPower
}

export function updatePackHuntCrit(
  pokemon: PokemonEntity,
  target: PokemonEntity,
  board: Board
) {
  const isPackLed =
    target.team !== pokemon.team &&
    board.cells.some(
      (ally) =>
        ally?.passive === Passive.MEGA_HOUNDOOM &&
        ally.team === pokemon.team &&
        ally.hp > 0
    )
  setPackHuntAllies(
    pokemon,
    isPackLed
      ? getUnitsSurrounding(target, board).filter(
          (unit) => unit.team === pokemon.team
        ).length
      : 0
  )
}

// returns whether the pack member leapt, which takes up its action
export function followPackLeader(
  pokemon: PokemonEntity,
  board: Board
): boolean {
  const leader = pokemon.packLeader
  if (!leader || leader.hp <= 0 || leader.team !== pokemon.team) return false
  const { fear, charm, confusion } = pokemon.status
  if (fear || charm || confusion) return false
  const { blueTeam, redTeam } = pokemon.simulation
  const target = (blueTeam.get(leader.targetEntityId) ??
    redTeam.get(leader.targetEntityId)) as PokemonEntity | undefined
  if (
    !target ||
    target.team === pokemon.team ||
    !target.isTargettableBy(pokemon)
  ) {
    return false
  }

  const { positionX, positionY } = pokemon
  if (
    distanceC(positionX, positionY, target.positionX, target.positionY) <=
    pokemon.range
  ) {
    if (pokemon.targetEntityId !== target.id) pokemon.setTarget(target)
    return false
  }
  if (!pokemon.canMove) return false

  const [landingCell] = board
    .getAdjacentCells(target.positionX, target.positionY)
    .filter((cell) => cell.value === undefined)
    .sort(
      (a, b) =>
        distanceM(positionX, positionY, a.x, a.y) -
        distanceM(positionX, positionY, b.x, b.y)
    )
  if (!landingCell) return false
  pokemon.orientation = board.orientation(
    positionX,
    positionY,
    landingCell.x,
    landingCell.y,
    pokemon,
    undefined
  )
  board.swapCells(positionX, positionY, landingCell.x, landingCell.y)
  return true
}

export function recordPackAttackKnockOut(
  victim: PokemonEntity,
  player: Player,
  board: Board
) {
  if (!player.blessings?.includes(Blessing.PACK_ATTACK)) return
  const nbPackMembers = getUnitsSurrounding(victim, board).filter(
    (unit) =>
      unit.team !== victim.team &&
      unit.player === player &&
      PkmFamily[unit.name] === Pkm.HOUNDOUR
  ).length
  player.recordMegaQuestBest(Blessing.PACK_ATTACK, nbPackMembers)
}
