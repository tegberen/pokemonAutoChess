import { getEloBadge } from "../../../../../config/game/elo"
import { useAppSelector } from "../../../hooks"
import { cc } from "../../utils/jsx"
import "./duo-elo-badge.css"

// the badge art fills the width of its square and leaves room above and below
export function DuoEloBadgeImage({ badge }: { badge: string }) {
  return (
    <img
      className={cc("duo-elo-badge", { "top-rank": badge.startsWith("rank") })}
      src={`/assets/elo/${badge}.png`}
      width={44}
      height={44}
      alt=""
    />
  )
}

export function DuoEloBadge({ elo, rank }: { elo: number; rank?: number }) {
  return <DuoEloBadgeImage badge={getEloBadge(elo, rank)} />
}

export function useEloRank(uid: string): number | undefined {
  return useAppSelector(
    (state) => state.lobby.eloLeaderboard.find(({ id }) => id === uid)?.rank
  )
}
