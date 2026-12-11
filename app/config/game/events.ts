import { type GameEvent, GameEvents } from "../../types/events"
import { clamp } from "../../utils/number"

export const VICTORY_ROAD_TOP_RANKS = 10

export const VictoryRoadPointsPerRank = [
  +15, // 1st
  +8, // 2nd
  +5, // 3rd
  +1, // 4th
  -1, // 5th
  -3, // 6th
  -5, // 7th
  -8 // 8th
]

// both partners gain the points of their team's rank
export const VictoryRoadDuoPointsPerRank = [
  +10, // 1st
  +4, // 2nd
  -2, // 3rd
  -5 // 4th
]

export function getVictoryRoadPointsPerRank(isDuo: boolean) {
  return isDuo ? VictoryRoadDuoPointsPerRank : VictoryRoadPointsPerRank
}

export function getVictoryRoadPointsAfterGame(
  points: number,
  rank: number,
  isDuo: boolean
) {
  const pointsPerRank = getVictoryRoadPointsPerRank(isDuo)
  const rankIndex = clamp(rank - 1, 0, pointsPerRank.length - 1)
  return Math.max(0, points + pointsPerRank[rankIndex])
}

export const TOURNAMENT_CLEANUP_DELAY = 24 * 60 * 60 * 1000 // 1 day

export function getGameEventResetDate(): Date {
  // midnight UTC on the first day of each month
  const now = new Date()
  const resetDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0)
  )
  return resetDate
}

export function getCurrentGameEvent(): GameEvent {
  // Implementation for determining the current event
  const month = new Date().getUTCMonth()
  return GameEvents[month % GameEvents.length]
}
