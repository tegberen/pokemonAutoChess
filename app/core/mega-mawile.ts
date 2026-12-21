import { MEGA_MAWILE_TARGETS } from "../types/enum/Blessing"
import { distanceC } from "../utils/distance"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"

export function getMegaMawileExtraTargets(
  mawile: PokemonEntity,
  board: Board,
  mainTarget: PokemonEntity
): PokemonEntity[] {
  const distanceTo = (enemy: PokemonEntity) =>
    distanceC(
      mawile.positionX,
      mawile.positionY,
      enemy.positionX,
      enemy.positionY
    )
  return mawile.state
    .getTargetsAtRange(mawile, board)
    .filter((enemy) => enemy !== mainTarget && enemy.team !== mawile.team)
    .sort((a, b) => distanceTo(a) - distanceTo(b))
    .slice(0, MEGA_MAWILE_TARGETS - 1)
}
