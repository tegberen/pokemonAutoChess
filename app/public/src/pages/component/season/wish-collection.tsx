import { useMemo } from "react"
import { Blessings } from "../../../../../config/game/blessings"
import {
  getCollectionTiles,
  type WishesPlayed
} from "../../../../../config/game/wish-collection"
import { Blessing } from "../../../../../types/enum/Blessing"
import { useAppSelector } from "../../../hooks"
import {
  BLESSING_TIER_ORDER,
  compareBlessingsBySynergy
} from "../tier-list/blessing-short-label"
import { WishCardTooltip, WishTile } from "./wish-tile"
import "./wish-collection.css"

const MOST_PLAYED_COUNT = 5
const NO_WISHES_PLAYED: WishesPlayed = {}
const WISH_TILES = getCollectionTiles(Object.values(Blessing)).sort(
  compareBlessingsBySynergy
)

export function WishCollection() {
  const wishesPlayed =
    useAppSelector((state) => state.network.profile?.wishesPlayed) ??
    NO_WISHES_PLAYED
  const mostPlayed = useMemo(
    () =>
      WISH_TILES.filter((wish) => wishesPlayed[wish])
        .sort((a, b) => (wishesPlayed[b] ?? 0) - (wishesPlayed[a] ?? 0))
        .slice(0, MOST_PLAYED_COUNT),
    [wishesPlayed]
  )

  return (
    <>
      <div className="season-collection-grid wish-collection">
        {mostPlayed.length > 0 && (
          <div className="wish-collection-most-played">
            <span>Most played</span>
            {mostPlayed.map((wish) => (
              <WishTile key={wish} wish={wish} isPlayed />
            ))}
          </div>
        )}
        {BLESSING_TIER_ORDER.map((tier) => (
          <section key={tier}>
            <h3>{tier.toLowerCase()}</h3>
            <div className="wish-collection-wall">
              {WISH_TILES.filter((wish) => Blessings[wish].tier === tier).map(
                (wish) => (
                  <WishTile
                    key={wish}
                    wish={wish}
                    isPlayed={Boolean(wishesPlayed[wish])}
                  />
                )
              )}
            </div>
          </section>
        ))}
      </div>
      <WishCardTooltip />
    </>
  )
}
