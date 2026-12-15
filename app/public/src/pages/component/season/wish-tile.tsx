import { Blessings } from "../../../../../config/game/blessings"
import type { Blessing } from "../../../../../types/enum/Blessing"
import { blessingTierClass } from "../synergy/blessing-tooltip-card"
import { BlessingTile } from "../tier-list/blessing-tile"
import { Tooltip } from "../tooltip/tooltip"
import { WikiBlessingCard } from "../wiki/wiki-blessings"
import "./wish-tile.css"

export const WISH_CARD_TOOLTIP_ID = "wish-card-tooltip"

export function WishShadow(props: { wish: Blessing }) {
  return (
    <div className="wish-shadow">
      <img src={`/assets/blessings/${Blessings[props.wish].icon}.svg`} alt="" />
    </div>
  )
}

export function WishTile(props: { wish: Blessing; isPlayed: boolean }) {
  const { wish, isPlayed } = props
  return (
    <div
      className="wish-tile"
      data-tooltip-id={WISH_CARD_TOOLTIP_ID}
      data-tooltip-content={wish}
    >
      {isPlayed ? <BlessingTile blessing={wish} /> : <WishShadow wish={wish} />}
    </div>
  )
}

export function WishCardTooltip() {
  return (
    <Tooltip
      id={WISH_CARD_TOOLTIP_ID}
      className="wish-card-tooltip"
      noArrow
      render={({ content }) => {
        const wish = content as Blessing | null
        if (!wish) return null
        return (
          <div className={`wiki-blessings ${blessingTierClass(wish)}`}>
            <ul className="wiki-blessings-list">
              <WikiBlessingCard blessing={wish} />
            </ul>
          </div>
        )
      }}
    />
  )
}
