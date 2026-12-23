import { GameMode } from "../../types/enum/Game"
import { Pkm } from "../../types/enum/Pokemon"
import {
  type SecretBazaarStall,
  SecretBazaarStalls,
  SecretBazaarVendorPositions
} from "./secret-bazaar"

export const MIRROR_WORLD_CHANCE = 1 / 20
export const MIRROR_WORLD_OMEN_STAGE = 22
export const MIRROR_WORLD_COPIED_STAGE = 23
export const MIRROR_WORLD_STAGE = 24
export const MIRROR_WORLD_EXTRA_TIME = 25000
export const MIRROR_WORLD_FREE_ROLLS = 10
// Shaymin has landed beside the board and hands the rolls over
export const MIRROR_WORLD_FREE_ROLLS_AT = 10200
export const MIRROR_WORLD_HEAL = 20
export const MIRROR_WORLD_MIN_COMPONENTS = 3
// one more when needed, so every loose component finds a partner
export function getMirrorWorldComponents(nbComponentsHeld: number): number {
  return (nbComponentsHeld + MIRROR_WORLD_MIN_COMPONENTS) % 2 === 0
    ? MIRROR_WORLD_MIN_COMPONENTS
    : MIRROR_WORLD_MIN_COMPONENTS + 1
}
export const MIRROR_WORLD_ALLY = Pkm.SHAYMIN_SKY
// one Shaymin fights for both partners
export const MIRROR_WORLD_DOUBLE_UP_ALLY_STATS = {
  hp: 600,
  maxHP: 600,
  atk: 50,
  def: 12,
  speDef: 12,
  ap: 100
}

// only Giratina's shadow crosses the board, before it comes for real
export const MirrorWorldShadowStages = [22, 23]

// without a visitor beside it, Swalot takes the middle of its stall
export const MirrorBazaarVendorPositions = {
  ...SecretBazaarVendorPositions,
  [Pkm.SWALOT]: [604, 231]
} as const

export const MIRROR_BAZAAR_DURATION = 18000
export const MIRROR_BAZAAR_GIFT_FLIGHT_MS = 1100
export const MirrorBazaarGiftTimes: Record<SecretBazaarStall, number> = {
  [Pkm.MIME_JR]: 9800,
  [Pkm.SHEDINJA]: 11300,
  [Pkm.LICKILICKY]: 12800,
  [Pkm.SWALOT]: 14300
}

export function canRollMirrorWorld(state: {
  gameMode: GameMode
  hasGuild: boolean
}): boolean {
  return state.gameMode !== GameMode.GUIDE && !state.hasGuild
}

// everyone stays in place while the gifts are thrown
export function isMirrorBazaarOpen(state: {
  hasMirrorWorld: boolean
  secretBazaarVisitor: string
}): boolean {
  return state.hasMirrorWorld && state.secretBazaarVisitor !== ""
}

export const MirrorBazaarStallsInOrder = [...SecretBazaarStalls].sort(
  (a, b) => MirrorBazaarGiftTimes[a] - MirrorBazaarGiftTimes[b]
)
