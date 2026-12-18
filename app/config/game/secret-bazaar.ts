import { GameMode } from "../../types/enum/Game"
import { Item } from "../../types/enum/Item"
import { Pkm } from "../../types/enum/Pokemon"
import { BOARD_X_START, BOARD_Y_START, CELL_HEIGHT } from "./board"

export const SECRET_BAZAAR_STAGE = 20
export const SECRET_BAZAAR_DURATION = 40000
// bots hesitate like players do, and some change their mind once
export const SECRET_BAZAAR_BOT_MIN_WAIT = 2000
export const SECRET_BAZAAR_BOT_MAX_WAIT = 15000
export const SECRET_BAZAAR_BOT_MAX_SECOND_WAIT = 6000
export const SECRET_BAZAAR_BOT_SECOND_THOUGHT_CHANCE = 0.4

export const SECRET_BAZAAR_HEAL = 10
// a Double Up heal reaches both partners, and both can pick Mime Jr.
export function getSecretBazaarHeal(gameMode: GameMode | undefined): number {
  return gameMode === GameMode.DOUBLE_UP
    ? Math.ceil(SECRET_BAZAAR_HEAL / 2)
    : SECRET_BAZAAR_HEAL
}
export const SECRET_BAZAAR_SWEETS = 5
export const SECRET_BAZAAR_TAILORED_GEM_CHANCE = 0.4
export const SECRET_BAZAAR_GOLD = 7
export const SECRET_BAZAAR_GOLD_IF_BENCH_FULL = 5
export const SECRET_BAZAAR_TRAVEL_ITEMS = [Item.LAPRAS_PASSPORT]
export const SECRET_BAZAAR_TICKETS = [
  Item.RECYCLE_TICKET,
  Item.RECYCLE_TICKET,
  Item.EXCHANGE_TICKET
]

export const SecretBazaarStalls = [
  Pkm.SHEDINJA,
  Pkm.LICKILICKY,
  Pkm.MIME_JR,
  Pkm.SWALOT
] as const
export type SecretBazaarStall = (typeof SecretBazaarStalls)[number]

export const SecretBazaarVisitors = [
  Pkm.SPINDA,
  Pkm.SABLEYE,
  Pkm.CHIMECHO,
  Pkm.MEOWTH,
  Pkm.MUNCHLAX,
  Pkm.MAKUHITA
] as const
export type SecretBazaarVisitor = (typeof SecretBazaarVisitors)[number]

type MapPoint = readonly [x: number, y: number]

// Every position below is in pixels of secret_bazaar.png, drawn at this scale
export const SECRET_BAZAAR_MAP_SCALE = 2
const STALL_MARGIN_X = 12
const STALL_MARGIN_Y = 8

const SecretBazaarMats: Record<
  SecretBazaarStall,
  { left: number; top: number; right: number; bottom: number }
> = {
  [Pkm.SHEDINJA]: { left: 408, top: 104, right: 460, bottom: 176 },
  [Pkm.LICKILICKY]: { left: 524, top: 104, right: 627, bottom: 167 },
  [Pkm.MIME_JR]: { left: 356, top: 201, right: 459, bottom: 288 },
  [Pkm.SWALOT]: { left: 548, top: 184, right: 652, bottom: 264 }
}

export const SecretBazaarVendorPositions: Record<SecretBazaarStall, MapPoint> =
  {
    [Pkm.SHEDINJA]: [434, 146],
    [Pkm.LICKILICKY]: [577, 146],
    [Pkm.MIME_JR]: [407, 260],
    [Pkm.SWALOT]: [584, 230]
  }
export const SECRET_BAZAAR_VISITOR_POSITION: MapPoint = [624, 232]
export const SECRET_BAZAAR_HOST_POSITION: MapPoint = [504, 236]

export const SecretBazaarBotSpots: Record<SecretBazaarStall, MapPoint[]> = {
  [Pkm.SHEDINJA]: [
    [448, 172],
    [446, 156],
    [462, 162]
  ],
  [Pkm.LICKILICKY]: [
    [556, 162],
    [545, 158],
    [536, 162]
  ],
  [Pkm.MIME_JR]: [
    [402, 280],
    [430, 282],
    [456, 274]
  ],
  [Pkm.SWALOT]: [
    [576, 256],
    [618, 258],
    [598, 262],
    [549, 250]
  ]
}

export const SECRET_BAZAAR_FLOOR: MapPoint[] = [
  [388, 98],
  [621, 98],
  [650, 129],
  [654, 174],
  [652, 258],
  [621, 304],
  [621, 326],
  [393, 326],
  [393, 310],
  [354, 258],
  [352, 174],
  [364, 136]
]

// what an avatar cannot step on is tested against its feet, not its centre
const AVATAR_FEET_OFFSET = 8
const AVATAR_FEET_RADIUS = 6
const SecretBazaarSolids: [
  left: number,
  top: number,
  right: number,
  bottom: number
][] = [
  // Shedinja's cave and rocks
  [387, 85, 477, 96],
  [387, 90, 413, 119],
  [454, 90, 477, 119],
  [396, 132, 404, 147],
  [402, 159, 408, 163],
  [457, 134, 462, 139],
  [432, 172, 440, 179],
  // loose boulders
  [363, 118, 380, 137],
  [374, 149, 387, 162],
  [353, 173, 366, 185],
  [385, 174, 390, 178],
  [478, 124, 491, 137],
  [497, 102, 509, 113],
  [634, 158, 638, 162],
  [640, 172, 648, 178],
  [379, 292, 389, 300],
  [593, 317, 606, 329],
  [617, 302, 623, 306],
  // Lickilicky's pools, orbs and jars
  [529, 109, 550, 137],
  [553, 133, 558, 138],
  [560, 91, 592, 121],
  [601, 109, 623, 144],
  [505, 124, 518, 139],
  [633, 132, 647, 147],
  // Mime Jr.'s bushes, baskets and stumps
  [377, 188, 439, 203],
  [449, 196, 463, 259],
  [354, 196, 367, 259],
  [402, 215, 414, 227],
  [378, 220, 390, 235],
  [428, 224, 438, 234],
  [378, 247, 390, 259],
  [426, 247, 438, 259],
  // Swalot's sacks
  [570, 180, 633, 196],
  [558, 196, 642, 212],
  [545, 212, 584, 229],
  [617, 212, 655, 229],
  // the shopkeepers, the visitor and Kirlia
  [430, 151, 438, 155],
  [572, 150, 582, 155],
  [403, 263, 411, 268],
  [577, 233, 591, 239],
  [619, 235, 629, 241],
  [500, 240, 508, 245]
]

// one row along the lower edge of the room, where everyone hops in
const SPAWN_ROW_CENTER: MapPoint = [504, 304]
const SPAWN_SPACING = 22

export function secretBazaarMapToMiniGame([x, y]: MapPoint) {
  return {
    x: x * SECRET_BAZAAR_MAP_SCALE - BOARD_X_START,
    y: BOARD_Y_START - CELL_HEIGHT * 1.5 - y * SECRET_BAZAAR_MAP_SCALE
  }
}

function miniGameToSecretBazaarMap(x: number, y: number): MapPoint {
  return [
    (x + BOARD_X_START) / SECRET_BAZAAR_MAP_SCALE,
    (BOARD_Y_START - CELL_HEIGHT * 1.5 - y) / SECRET_BAZAAR_MAP_SCALE
  ]
}

export function getSecretBazaarSpawn(index: number, nbPlayers: number) {
  const [centerX, rowY] = SPAWN_ROW_CENTER
  return secretBazaarMapToMiniGame([
    centerX + (index - (nbPlayers - 1) / 2) * SPAWN_SPACING,
    rowY
  ])
}

export function getSecretBazaarStallAt(
  x: number,
  y: number
): SecretBazaarStall | null {
  const [mapX, mapY] = miniGameToSecretBazaarMap(x, y)
  const feetY = mapY + AVATAR_FEET_OFFSET
  return (
    SecretBazaarStalls.find((stall) => {
      const { left, top, right, bottom } = SecretBazaarMats[stall]
      return (
        mapX >= left - STALL_MARGIN_X &&
        mapX <= right + STALL_MARGIN_X &&
        feetY >= top - STALL_MARGIN_Y &&
        feetY <= bottom + STALL_MARGIN_Y
      )
    }) ?? null
  )
}

export function clampToSecretBazaarFloor(x: number, y: number) {
  const [mapX, mapY] = miniGameToSecretBazaarMap(x, y)
  let isInside = false
  let closest: MapPoint = [mapX, mapY]
  let closestDistance = Number.POSITIVE_INFINITY
  SECRET_BAZAAR_FLOOR.forEach(([startX, startY], i) => {
    const [endX, endY] =
      SECRET_BAZAAR_FLOOR[(i + 1) % SECRET_BAZAAR_FLOOR.length]
    const edgeX = endX - startX
    const edgeY = endY - startY
    const toPointX = mapX - startX
    const toPointY = mapY - startY
    if (
      startY > mapY !== endY > mapY &&
      toPointX < (edgeX * toPointY) / edgeY
    ) {
      isInside = !isInside
    }
    const progress = Math.min(
      1,
      Math.max(
        0,
        (toPointX * edgeX + toPointY * edgeY) / (edgeX ** 2 + edgeY ** 2)
      )
    )
    const onEdge: MapPoint = [
      startX + edgeX * progress,
      startY + edgeY * progress
    ]
    const distance = Math.hypot(mapX - onEdge[0], mapY - onEdge[1])
    if (distance < closestDistance) {
      closestDistance = distance
      closest = onEdge
    }
  })
  return isInside ? { x, y } : secretBazaarMapToMiniGame(closest)
}

function getGapToSolid(
  mapX: number,
  feetY: number,
  [left, top, right, bottom]: (typeof SecretBazaarSolids)[number]
) {
  const nearestX = Math.min(right, Math.max(left, mapX))
  const nearestY = Math.min(bottom, Math.max(top, feetY))
  const gap = Math.hypot(mapX - nearestX, feetY - nearestY)
  return { nearestX, nearestY, gap }
}

// where a step ends: pushed back from what it bumps into, so that an avatar
// slides along it, or null when there is no room
export function getSecretBazaarStep(x: number, y: number) {
  let [mapX, mapY] = miniGameToSecretBazaarMap(x, y)
  for (const solid of SecretBazaarSolids) {
    const feetY = mapY + AVATAR_FEET_OFFSET
    const { nearestX, nearestY, gap } = getGapToSolid(mapX, feetY, solid)
    if (gap === 0) return null
    if (gap >= AVATAR_FEET_RADIUS) continue
    const push = AVATAR_FEET_RADIUS / gap
    mapX = nearestX + (mapX - nearestX) * push
    mapY = nearestY + (feetY - nearestY) * push - AVATAR_FEET_OFFSET
  }
  const pushed = secretBazaarMapToMiniGame([mapX, mapY])
  const next = clampToSecretBazaarFloor(pushed.x, pushed.y)
  const [nextX, nextY] = miniGameToSecretBazaarMap(next.x, next.y)
  const isStuck = SecretBazaarSolids.some(
    (solid) =>
      getGapToSolid(nextX, nextY + AVATAR_FEET_OFFSET, solid).gap <
      AVATAR_FEET_RADIUS - 0.1
  )
  return isStuck ? null : next
}
