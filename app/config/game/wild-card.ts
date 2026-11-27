import { Rarity } from "../../types/enum/Game"

export const WILD_CARD_CANDIDATES = 5
// the whole lobby draws its leaders from one of these, rolled per game
export const WILD_CARD_RARITIES = [
  Rarity.COMMON,
  Rarity.UNCOMMON,
  Rarity.RARE,
  Rarity.EPIC,
  Rarity.ULTRA,
  Rarity.UNIQUE
]
// the Wonder Pick result stays on screen this long before the choice closes
export const WILD_CARD_REVEAL_DURATION = 3500
