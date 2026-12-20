import { BOARD_X_START, BOARD_Y_START, CELL_HEIGHT } from "./board"

export type MapPoint = readonly [x: number, y: number]
export type MapRect = readonly [
  left: number,
  top: number,
  right: number,
  bottom: number
]

// a room drawn from one picture, where everyone walks freely between props.
// Every position is in pixels of that picture
export type WalkRoomLayout = {
  mapScale: number
  // where the picture's top left corner is drawn in the world
  mapOrigin: { x: number; y: number }
  floor: MapPoint[]
  solids: MapRect[]
  // one row along the lower edge of the room, where everyone hops in
  spawnRowCenter: MapPoint
  spawnSpacing: number
}

// what an avatar cannot step on is tested against its feet, not its centre
export const AVATAR_FEET_OFFSET = 8
const AVATAR_FEET_RADIUS = 6

export function walkRoomMapToWorld(
  layout: WalkRoomLayout,
  [x, y]: MapPoint
) {
  return {
    x: layout.mapOrigin.x + x * layout.mapScale,
    y: layout.mapOrigin.y + y * layout.mapScale
  }
}

export function walkRoomMapToMiniGame(
  layout: WalkRoomLayout,
  point: MapPoint
) {
  const world = walkRoomMapToWorld(layout, point)
  return {
    x: world.x - BOARD_X_START,
    y: BOARD_Y_START - CELL_HEIGHT * 1.5 - world.y
  }
}

export function miniGameToWalkRoomMap(
  layout: WalkRoomLayout,
  x: number,
  y: number
): MapPoint {
  return [
    (x + BOARD_X_START - layout.mapOrigin.x) / layout.mapScale,
    (BOARD_Y_START - CELL_HEIGHT * 1.5 - y - layout.mapOrigin.y) /
      layout.mapScale
  ]
}

export function getWalkRoomSpawn(
  layout: WalkRoomLayout,
  index: number,
  nbPlayers: number
) {
  const [centerX, rowY] = layout.spawnRowCenter
  return walkRoomMapToMiniGame(layout, [
    centerX + (index - (nbPlayers - 1) / 2) * layout.spawnSpacing,
    rowY
  ])
}

export function isFeetOnMapRect(
  layout: WalkRoomLayout,
  x: number,
  y: number,
  [left, top, right, bottom]: MapRect,
  marginX = 0,
  marginY = 0
) {
  const [mapX, mapY] = miniGameToWalkRoomMap(layout, x, y)
  const feetY = mapY + AVATAR_FEET_OFFSET
  return (
    mapX >= left - marginX &&
    mapX <= right + marginX &&
    feetY >= top - marginY &&
    feetY <= bottom + marginY
  )
}

export function clampToWalkRoomFloor(
  layout: WalkRoomLayout,
  x: number,
  y: number
) {
  const { floor } = layout
  const [mapX, mapY] = miniGameToWalkRoomMap(layout, x, y)
  let isInside = false
  let closest: MapPoint = [mapX, mapY]
  let closestDistance = Number.POSITIVE_INFINITY
  floor.forEach(([startX, startY], i) => {
    const [endX, endY] = floor[(i + 1) % floor.length]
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
  return isInside ? { x, y } : walkRoomMapToMiniGame(layout, closest)
}

function getGapToSolid(
  mapX: number,
  feetY: number,
  [left, top, right, bottom]: MapRect
) {
  const nearestX = Math.min(right, Math.max(left, mapX))
  const nearestY = Math.min(bottom, Math.max(top, feetY))
  const gap = Math.hypot(mapX - nearestX, feetY - nearestY)
  return { nearestX, nearestY, gap }
}

// where a step ends: pushed back from what it bumps into, so that an avatar
// slides along it, or null when there is no room
export function getWalkRoomStep(layout: WalkRoomLayout, x: number, y: number) {
  let [mapX, mapY] = miniGameToWalkRoomMap(layout, x, y)
  for (const solid of layout.solids) {
    const feetY = mapY + AVATAR_FEET_OFFSET
    const { nearestX, nearestY, gap } = getGapToSolid(mapX, feetY, solid)
    if (gap === 0) return null
    if (gap >= AVATAR_FEET_RADIUS) continue
    const push = AVATAR_FEET_RADIUS / gap
    mapX = nearestX + (mapX - nearestX) * push
    mapY = nearestY + (feetY - nearestY) * push - AVATAR_FEET_OFFSET
  }
  const pushed = walkRoomMapToMiniGame(layout, [mapX, mapY])
  const next = clampToWalkRoomFloor(layout, pushed.x, pushed.y)
  const [nextX, nextY] = miniGameToWalkRoomMap(layout, next.x, next.y)
  const isStuck = layout.solids.some(
    (solid) =>
      getGapToSolid(nextX, nextY + AVATAR_FEET_OFFSET, solid).gap <
      AVATAR_FEET_RADIUS - 0.1
  )
  return isStuck ? null : next
}

// the Secret Bazaar or the Guild: a TOWN phase without the carousel
export function isWalkRoomOpen(state: {
  secretBazaarVisitor: string
  isGuildOpen: boolean
}) {
  return state.secretBazaarVisitor !== "" || state.isGuildOpen
}
