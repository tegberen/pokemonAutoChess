import type { MapSchema } from "@colyseus/schema"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type PokemonSprite from "../public/src/game/components/pokemon"
import type { IPokemon } from "../types"
import {
  BENCH_MAX_WIDTH,
  BENCH_WIDTH,
  BOARD_WIDTH,
  TIDE_GUARDIAN_SLOT_X
} from "../config/game/board"
import { SynergyTiersThresholds } from "../config/game/synergies"
import { Blessing } from "../types/enum/Blessing"
import { Passive } from "../types/enum/Passive"
import { Pkm } from "../types/enum/Pokemon"
import { Synergy } from "../types/enum/Synergy"
import { schemaValues } from "./schemas"

export function getBenchSize(
  blessings: { includes(blessing: Blessing): boolean } | undefined
): number {
  return blessings?.includes(Blessing.PARK_BENCH)
    ? BENCH_MAX_WIDTH
    : BENCH_WIDTH
}

export function isTideGuardianSlotUnlocked(
  synergies: { get(synergy: Synergy): number | undefined } | undefined
): boolean {
  const aquaticThresholds = SynergyTiersThresholds[Synergy.AQUATIC]
  const topAquaticThreshold = aquaticThresholds[aquaticThresholds.length - 1]
  return (synergies?.get(Synergy.AQUATIC) ?? 0) >= topAquaticThreshold
}

export function isTideGuardianSlot(x: number, y: number): boolean {
  return x === TIDE_GUARDIAN_SLOT_X && y === 0
}

export function findTideGuardian(
  board: MapSchema<Pokemon, string>
): Pokemon | undefined {
  return schemaValues(board).find((pokemon) =>
    isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
  )
}

const TIDE_GUARDIAN_COUNTED_SYNERGIES = 3

// each of the guardian's first three synergies adds a property to the Tidal
// Wave, and all of Goodra's do, stones included
export function getTideGuardianCountedSynergies(
  guardian: Pick<IPokemon, "types" | "passive"> | undefined
): Synergy[] {
  if (!guardian) return []
  const synergies = [...guardian.types.values()]
  return guardian.passive === Passive.GOODRA
    ? synergies
    : synergies.slice(0, TIDE_GUARDIAN_COUNTED_SYNERGIES)
}

// with the Abyssal Legend Wish, a Lugia played as guardian casts Whirlpool
export function isAbyssalLegendLugia(
  pokemon:
    | { name: Pkm; positionX: number; positionY: number }
    | undefined
    | null,
  blessings: { includes(blessing: Blessing): boolean } | undefined
): boolean {
  return (
    pokemon != null &&
    pokemon.name === Pkm.LUGIA &&
    isTideGuardianSlot(pokemon.positionX, pokemon.positionY) &&
    blessings?.includes(Blessing.TIDAL_GUARDIAN) === true
  )
}

// below Aquatic (8) the guardian stays seated: it cannot be moved or sold
export function isFrozenTideGuardian(
  pokemon: { positionX: number; positionY: number },
  synergies: { get(synergy: Synergy): number | undefined } | undefined
): boolean {
  return (
    isTideGuardianSlot(pokemon.positionX, pokemon.positionY) &&
    !isTideGuardianSlotUnlocked(synergies)
  )
}

export function isOnBench(pokemon: IPokemon | PokemonSprite) {
  return pokemon.positionY === 0
}

// the Tide Guardian chair is bench x 9 for placement, but its unit surfs
// into the fight, so it never counts for an effect on benched units
export function isOnBenchOutsideTideGuardianSlot(
  pokemon: Pick<IPokemon, "positionX" | "positionY">
) {
  return (
    pokemon.positionY === 0 &&
    !isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
  )
}

// a board unit leaving for the seat can drop Aquatic below 8 and freeze
// itself there, so only bench units take the seat
export function wouldSeatBoardUnitAsTideGuardian(
  pokemon: { positionX: number; positionY: number },
  x: number,
  y: number,
  board: MapSchema<Pokemon, string>
): boolean {
  if (isTideGuardianSlot(x, y)) return pokemon.positionY > 0
  return (
    isTideGuardianSlot(pokemon.positionX, pokemon.positionY) &&
    y > 0 &&
    !isPositionEmpty(x, y, board)
  )
}

export function isPositionEmpty(
  x: number,
  y: number,
  board: MapSchema<Pokemon, string>
) {
  return (
    schemaValues(board).some((p) => p.positionX === x && p.positionY === y) ===
    false
  )
}

export function getFirstAvailablePositionInBench(
  board: MapSchema<Pokemon, string>,
  benchSize = BENCH_WIDTH
): number | null {
  for (let i = 0; i < benchSize; i++) {
    if (isPositionEmpty(i, 0, board)) {
      return i
    }
  }
  return null
}

export function getLastAvailablePositionInBench(
  board: MapSchema<Pokemon, string>,
  benchSize = BENCH_WIDTH
): number | null {
  for (let i = benchSize - 1; i >= 0; i--) {
    if (isPositionEmpty(i, 0, board)) {
      return i
    }
  }
  return null
}

export function getFirstAvailablePositionOnBoard(
  board: MapSchema<Pokemon, string>,
  range: number
) {
  let rowsOrder: number[]
  switch (Math.min(range, 3)) {
    case 2:
      rowsOrder = [2, 1, 3]
      break

    case 3:
      rowsOrder = [1, 2, 3]
      break

    case 1:
    default:
      rowsOrder = [3, 2, 1]
      break
  }
  for (let y = 0; y < rowsOrder.length; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (isPositionEmpty(x, rowsOrder[y], board)) {
        return [x, rowsOrder[y]]
      }
    }
  }
}

export function getFreeSpaceOnBench(
  board: MapSchema<Pokemon, string>,
  benchSize = BENCH_WIDTH
): number {
  let numberOfFreeSpace = 0
  for (let i = 0; i < benchSize; i++) {
    if (isPositionEmpty(i, 0, board)) {
      numberOfFreeSpace++
    }
  }
  return numberOfFreeSpace
}
