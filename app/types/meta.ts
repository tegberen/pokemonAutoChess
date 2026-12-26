// the meta statistics are still saved per old rank, this one covers every game
export const ALL_GAMES_META_TIER = "LEVEL_BALL"

export type ITypeStatistics = {
  [tier: string]: {
    [synergy: string]: {
      average_rank: number
      count: number
    }
  }
}
