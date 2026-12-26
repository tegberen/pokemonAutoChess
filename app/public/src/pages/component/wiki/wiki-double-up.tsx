import { useTranslation } from "react-i18next"
import { Item } from "../../../../../types/enum/Item"
import { ItemDetailTooltip } from "../../../game/components/item-detail"
import { addIconsToDescription } from "../../utils/descriptions"

export default function WikiDoubleUp() {
  const { t } = useTranslation()
  return (
    <div className="wiki-double-up">
      <section className="my-box">
        <h2>1. Shared HP Pool</h2>
        <p>{addIconsToDescription(t("wiki.double_up.shared_hp"))}</p>
      </section>

      <section className="my-box">
        <h2>2. Croagunk Trading System</h2>
        <p>{addIconsToDescription(t("wiki.double_up.trade_desc"))}</p>
        <div className="double-up-tradable-items">
          {[
            Item.MIRACLE_SEED,
            Item.MYSTIC_WATER,
            Item.HEART_SCALE,
            Item.NEVER_MELT_ICE,
            Item.CHARCOAL,
            Item.MAGNET,
            Item.BLACK_GLASSES,
            Item.TWISTED_SPOON,
            Item.BINDING_BAND,
            Item.FOSSIL_STONE
          ].map((item) => (
            <img
              key={item}
              src={`assets/item/${item}.png`}
              className="item"
              data-tooltip-id="item-detail-tooltip"
              data-tooltip-content={item}
            />
          ))}
        </div>
        <p>{addIconsToDescription(t("wiki.double_up.trade_rules"))}</p>
      </section>

      <section className="my-box">
        <h2>3. Hoopa's Prison Bottle</h2>
        <p>{addIconsToDescription(t("wiki.double_up.prison_bottle_desc"))}</p>
        <ul>
          <li>
            {addIconsToDescription(
              t("wiki.double_up.prison_bottle_cooldown_long")
            )}
          </li>
          <li>
            {addIconsToDescription(
              t("wiki.double_up.prison_bottle_cooldown_short")
            )}
          </li>
        </ul>
      </section>

      <section className="my-box">
        <h2>{addIconsToDescription("4. REINFORCEMENTS")}</h2>
        <p>{addIconsToDescription(t("wiki.double_up.reinforcements_desc"))}</p>
      </section>

      <section className="my-box">
        <h2>5. Purple Kecleon's Gift Shop</h2>
        <p>{addIconsToDescription(t("wiki.double_up.gift_desc"))}</p>
      </section>

      <section className="my-box">
        <h2>6. Shared Wild Battles</h2>
        <p>{addIconsToDescription(t("wiki.double_up.shared_pve_desc"))}</p>
      </section>

      <section className="my-box">
        <h2>7. Shared Victory</h2>
        <p>{addIconsToDescription(t("wiki.double_up.victory_desc"))}</p>
      </section>

      <section className="my-box">
        <h2>Starting a Lobby</h2>
        <p>{addIconsToDescription(t("wiki.double_up.lobby_desc"))}</p>
      </section>
      <ItemDetailTooltip />
    </div>
  )
}
