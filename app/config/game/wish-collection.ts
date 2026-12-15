import { Blessing, GOLD_PYRAMID_LEVELS } from "../../types/enum/Blessing"
import { Blessings } from "./blessings"

// how many games each Wish was played in, one entry per collection tile
export type WishesPlayed = Partial<Record<Blessing, number>>

export const DIFFERENT_WISHES_FOR_BLESSED_TITLE = 333

// nobody drafts a Silver Pyramid, a Pyramid owner hands one out, so all its
// levels share the tile of the first one
const SILVER_PYRAMIDS = GOLD_PYRAMID_LEVELS.slice(1)
const SILVER_PYRAMID_TILE = SILVER_PYRAMIDS[0]

export function getCollectionTiles(wishes: Iterable<Blessing>): Blessing[] {
  const tiles = [...wishes]
    .filter((wish) => wish in Blessings)
    .map((wish) =>
      SILVER_PYRAMIDS.includes(wish) ? SILVER_PYRAMID_TILE : wish
    )
  return [...new Set(tiles)]
}

export function addWishesPlayed(
  wishesPlayed: WishesPlayed,
  wishesOfOneGame: Iterable<Blessing>
): WishesPlayed {
  const updatedWishesPlayed = { ...wishesPlayed }
  for (const wish of getCollectionTiles(wishesOfOneGame)) {
    updatedWishesPlayed[wish] = (updatedWishesPlayed[wish] ?? 0) + 1
  }
  return updatedWishesPlayed
}
