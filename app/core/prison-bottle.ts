import {
  Blessing,
  HOOPAS_HELP_COOLDOWN_REDUCTION
} from "../types/enum/Blessing"
import { Rarity } from "../types/enum/Game"

const PRISON_BOTTLE_COOLDOWN = 3
const PRISON_BOTTLE_COOLDOWN_FROM_EPIC = 5

const RARITIES_FROM_EPIC = [
  Rarity.EPIC,
  Rarity.ULTRA,
  Rarity.UNIQUE,
  Rarity.LEGENDARY,
  Rarity.SPECIAL
]

export function hasHoopasHelp(blessings: Blessing[]): boolean {
  return (
    blessings.includes(Blessing.HOOPAS_HELP_I) ||
    blessings.includes(Blessing.HOOPAS_HELP_II)
  )
}

export function getPrisonBottleCooldown(
  rarity: Rarity,
  blessings: Blessing[]
): number {
  const cooldown = RARITIES_FROM_EPIC.includes(rarity)
    ? PRISON_BOTTLE_COOLDOWN_FROM_EPIC
    : PRISON_BOTTLE_COOLDOWN
  if (blessings.includes(Blessing.HOOPAS_HELP_II)) {
    return cooldown - HOOPAS_HELP_COOLDOWN_REDUCTION.II
  }
  if (blessings.includes(Blessing.HOOPAS_HELP_I)) {
    return cooldown - HOOPAS_HELP_COOLDOWN_REDUCTION.I
  }
  return cooldown
}
