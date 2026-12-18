import {
  getSecretBazaarSpawn,
  getSecretBazaarStep,
  SECRET_BAZAAR_FLOOR,
  secretBazaarMapToMiniGame
} from "../config"

type Point = { x: number; y: number }
type WalkSpot = Point & { neighbours: { index: number; cost: number }[] }

const SPOT_SPACING_MAP_PX = 4
const SIGHT_CHECK_SPACING = 8
const STRAIGHT_COST = 5
const DIAGONAL_COST = 7
const MAX_DISTANCE_TO_FIRST_SPOT = 40

function getDistance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function canStandAt(point: Point) {
  const step = getSecretBazaarStep(point.x, point.y)
  return step !== null && getDistance(step, point) < 0.5
}

function canWalkStraight(from: Point, to: Point) {
  const nbChecks = Math.ceil(getDistance(from, to) / SIGHT_CHECK_SPACING)
  for (let i = 1; i < nbChecks; i++) {
    const progress = i / nbChecks
    const point = {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress
    }
    if (!canStandAt(point)) return false
  }
  return canStandAt(to)
}

function getNearestSpotIndex(spots: readonly Point[], point: Point) {
  let nearest = 0
  spots.forEach((spot, index) => {
    if (getDistance(spot, point) < getDistance(spots[nearest], point)) {
      nearest = index
    }
  })
  return nearest
}

// cost from the start to each spot, and the spot it is reached by. Without an
// end it explores everything
function exploreFrom(
  spots: readonly WalkSpot[],
  start: number,
  end?: number
) {
  const costs = new Array<number>(spots.length).fill(Number.POSITIVE_INFINITY)
  const previous = new Array<number>(spots.length).fill(-1)
  const spotsByCost: number[][] = [[start]]
  costs[start] = 0
  for (let cost = 0; cost < spotsByCost.length; cost++) {
    for (const index of spotsByCost[cost] ?? []) {
      if (costs[index] !== cost) continue
      if (index === end) return { costs, previous }
      for (const neighbour of spots[index].neighbours) {
        const newCost = cost + neighbour.cost
        if (newCost >= costs[neighbour.index]) continue
        costs[neighbour.index] = newCost
        previous[neighbour.index] = index
        spotsByCost[newCost] ??= []
        spotsByCost[newCost].push(neighbour.index)
      }
    }
  }
  return { costs, previous }
}

function buildWalkSpots(): WalkSpot[] {
  const mapXs = SECRET_BAZAAR_FLOOR.map(([mapX]) => mapX)
  const mapYs = SECRET_BAZAAR_FLOOR.map(([, mapY]) => mapY)
  const spots: WalkSpot[] = []
  const indexByCell = new Map<string, number>()
  const nbColumns =
    (Math.max(...mapXs) - Math.min(...mapXs)) / SPOT_SPACING_MAP_PX
  const nbRows = (Math.max(...mapYs) - Math.min(...mapYs)) / SPOT_SPACING_MAP_PX
  for (let row = 0; row <= nbRows; row++) {
    for (let column = 0; column <= nbColumns; column++) {
      const point = secretBazaarMapToMiniGame([
        Math.min(...mapXs) + column * SPOT_SPACING_MAP_PX,
        Math.min(...mapYs) + row * SPOT_SPACING_MAP_PX
      ])
      if (!canStandAt(point)) continue
      const index = spots.push({ ...point, neighbours: [] }) - 1
      indexByCell.set(`${column},${row}`, index)
      for (const [x, y] of [
        [column - 1, row],
        [column, row - 1],
        [column - 1, row - 1],
        [column + 1, row - 1]
      ]) {
        const other = indexByCell.get(`${x},${y}`)
        if (other === undefined || !canWalkStraight(point, spots[other])) {
          continue
        }
        const cost = x === column || y === row ? STRAIGHT_COST : DIAGONAL_COST
        spots[index].neighbours.push({ index: other, cost })
        spots[other].neighbours.push({ index, cost })
      }
    }
  }
  return spots
}

let walkSpots: WalkSpot[] | null = null

// leaves out the pockets closed off by props, which nobody can walk to
function getWalkSpots(): WalkSpot[] {
  if (walkSpots) return walkSpots
  const spots = buildWalkSpots()
  const middle = getNearestSpotIndex(spots, getSecretBazaarSpawn(0, 1))
  const { costs } = exploreFrom(spots, middle)
  const isReachable = (index: number) => Number.isFinite(costs[index])
  const newIndexes = new Map<number, number>()
  spots.forEach((_, index) => {
    if (isReachable(index)) newIndexes.set(index, newIndexes.size)
  })
  walkSpots = spots
    .filter((_, index) => isReachable(index))
    .map((spot) => ({
      ...spot,
      neighbours: spot.neighbours.map(({ index, cost }) => ({
        index: newIndexes.get(index)!,
        cost
      }))
    }))
  return walkSpots
}

// the corners to walk through, ending on the free place nearest to the goal
export function findSecretBazaarPath(from: Point, goal: Point): Point[] {
  if (canWalkStraight(from, goal)) return [goal]
  const spots = getWalkSpots()
  const start =
    spots
      .map((spot, index) => ({ spot, index, gap: getDistance(spot, from) }))
      .filter(({ gap }) => gap < MAX_DISTANCE_TO_FIRST_SPOT)
      .sort((a, b) => a.gap - b.gap)
      .find(({ spot }) => canWalkStraight(from, spot))?.index ??
    getNearestSpotIndex(spots, from)
  const end = getNearestSpotIndex(spots, goal)
  const { previous } = exploreFrom(spots, start, end)

  const route: Point[] = []
  for (let index = end; index !== -1; index = previous[index]) {
    route.unshift({ x: spots[index].x, y: spots[index].y })
  }
  if (canWalkStraight(spots[end], goal)) route.push(goal)

  const corners: Point[] = []
  let current = from
  route.forEach((point, i) => {
    const next = route[i + 1]
    if (next && canWalkStraight(current, next)) return
    corners.push(point)
    current = point
  })
  return corners
}
