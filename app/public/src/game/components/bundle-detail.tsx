import { useTranslation } from "react-i18next"
import { Tooltip } from "../../pages/component/tooltip/tooltip"
import {
  type ArmoryOptions,
  ArmoryOptionsPrice
} from "../../../../types/enum/ArmoryOptions"
import { addIconsToDescription } from "../../pages/utils/descriptions"
import "./item-detail.css"

export function BundleDetailTooltipContent({ item }: { item: ArmoryOptions }) {
  const { t } = useTranslation()
  const price = ArmoryOptionsPrice[item]
  return (
    <div className="game-item-detail">
      <img
        className="game-item-detail-icon"
        src={`assets/item/${item}.png`}
        alt={t(`armory.${item}` as any)}
      />
      <div className="game-item-detail-name">
        {t(`armory.${item}` as any)}
      </div>
      <div className="game-item-detail-stats" />
      <div className="game-item-detail-description bundle-detail-description">
        <p>{addIconsToDescription(t(`armory_description.${item}` as any))}</p>
        <p className="bundle-detail-price">
          {price === 0
            ? t("wiki.items.bundles_free")
            : addIconsToDescription(`${price} GOLD`)}
        </p>
      </div>
    </div>
  )
}

export function BundleDetailTooltip() {
  return (
    <Tooltip
      id="bundle-detail-tooltip"
      className="custom-theme-tooltip item-detail-tooltip"
      render={({ content }) =>
        content ? (
          <BundleDetailTooltipContent item={content as ArmoryOptions} />
        ) : null
      }
    />
  )
}
