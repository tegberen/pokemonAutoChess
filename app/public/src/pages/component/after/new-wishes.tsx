import type { Blessing } from "../../../../../types/enum/Blessing"
import { WISH_CARD_TOOLTIP_ID, WishShadow } from "../season/wish-tile"
import { BlessingTile } from "../tier-list/blessing-tile"
import "./new-wishes.css"

const FIRST_FLIP_DELAY_MS = 700
const FLIP_STAGGER_MS = 650

export function NewWishes(props: { wishes: Blessing[] }) {
  return (
    <div className="new-wishes">
      <h3>New Wishes</h3>
      <div className="new-wishes-tiles">
        {props.wishes.map((wish, i) => (
          <div
            key={wish}
            className="wish-tile"
            data-tooltip-id={WISH_CARD_TOOLTIP_ID}
            data-tooltip-content={wish}
          >
            <div
              className="new-wish-flip"
              style={{
                animationDelay: `${FIRST_FLIP_DELAY_MS + i * FLIP_STAGGER_MS}ms`
              }}
            >
              <WishShadow wish={wish} />
              <BlessingTile blessing={wish} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
