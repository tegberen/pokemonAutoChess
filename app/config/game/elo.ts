// games that finish before level 10 are not counted for XP to avoid potential abuse
export const MinStageForGameToCount = process.env.MODE === "dev" ? 1 : 15

export const STARTING_ELO = 400
export const ELO_K_FACTOR = 32
export const LAST_PLACE_THAT_ALWAYS_GAINS_ELO = 2

// the lowest Elo of badge1 to badge4, everyone starts on badge2
export const ELO_BADGE_THRESHOLDS = [0, 350, 450, 550]

export const LAST_RANK_WITH_TOP_ELO_BADGE = 3

export function isEloTopRank(rank: number | undefined): rank is number {
  return rank !== undefined && rank <= LAST_RANK_WITH_TOP_ELO_BADGE
}

export function getEloBadgeNumber(elo: number): number {
  return ELO_BADGE_THRESHOLDS.filter((threshold) => elo >= threshold).length
}

export function getEloBadge(elo: number, rank?: number): string {
  return isEloTopRank(rank) ? `rank${rank}` : `badge${getEloBadgeNumber(elo)}`
}
