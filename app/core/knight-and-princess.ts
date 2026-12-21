import type { Team } from "../types/enum/Game"
import { Pkm } from "../types/enum/Pokemon"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"
import { getUnitScore } from "./unit-score"

// first of the best score: the pick never flips between equal units mid-fight
function getStrongestAlive(
  board: Board,
  team: Team,
  name: Pkm
): PokemonEntity | undefined {
  let strongest: PokemonEntity | undefined
  let strongestScore = -Infinity
  board.forEach((x, y, entity) => {
    if (
      !entity ||
      entity.team !== team ||
      entity.name !== name ||
      entity.hp <= 0 ||
      entity.status.resurrecting
    ) {
      return
    }
    const score = getUnitScore(entity)
    if (score > strongestScore) {
      strongest = entity
      strongestScore = score
    }
  })
  return strongest
}

export function getMegaGalladeGuarding(
  gardevoir: PokemonEntity,
  board: Board
): PokemonEntity | undefined {
  const strongestGardevoir = getStrongestAlive(
    board,
    gardevoir.team,
    Pkm.MEGA_GARDEVOIR
  )
  if (strongestGardevoir !== gardevoir) return undefined
  return getStrongestAlive(board, gardevoir.team, Pkm.MEGA_GALLADE)
}
