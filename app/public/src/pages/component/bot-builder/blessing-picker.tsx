import { useMemo } from "react"
import { Blessings } from "../../../../../config/game/blessings"
import { Blessing } from "../../../../../types/enum/Blessing"
import {
  BlessingStages,
  BlessingTooltipCard,
  blessingTierClass
} from "../synergy/blessing-tooltip-card"
import {
  BLESSING_TIER_ORDER,
  compareBlessingsBySynergy,
  getBlessingShortLabel
} from "../tier-list/blessing-short-label"
import { BlessingSynergyBadges } from "../tier-list/blessing-synergy-badges"
import { Tooltip } from "../tooltip/tooltip"

const TOOLTIP = "tier-list-blessing"

export default function BlessingPicker(props: {
  onClick?: (blessing: Blessing) => void
}) {
  const tiers = useMemo(
    () =>
      BLESSING_TIER_ORDER.map((tier) => ({
        tier,
        blessings: (Object.values(Blessing) as Blessing[])
          .filter((blessing) => Blessings[blessing].tier === tier)
          .sort(compareBlessingsBySynergy)
      })),
    []
  )
  return (
    <div className="tier-list-blessings">
      {tiers.map(({ tier, blessings }) => (
        <section key={tier} className="tier-list-blessing-tier">
          <h3>{tier}</h3>
          <div>
            {blessings.map((blessing) => {
              const shortLabel = getBlessingShortLabel(blessing)
              return (
                <div
                  key={blessing}
                  className={`tier-list-blessing-choice ${blessingTierClass(blessing)}`}
                  data-tooltip-id={TOOLTIP}
                  data-tooltip-content={blessing}
                  onClick={() => props.onClick?.(blessing)}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation()
                    e.dataTransfer.setData("text/plain", `blessing,${blessing}`)
                  }}
                >
                  <img
                    src={`/assets/blessings/${Blessings[blessing].icon}.svg`}
                    alt={blessing}
                  />
                  <BlessingSynergyBadges blessing={blessing} />
                  {shortLabel && <span>{shortLabel}</span>}
                </div>
              )
            })}
          </div>
        </section>
      ))}
      {/* one for all of them: one each froze the page when the list opened */}
      <Tooltip
        id={TOOLTIP}
        className="custom-theme-tooltip blessing-panel-tooltip"
        globalCloseEvents={{ scroll: true }}
        render={({ content }) =>
          content && (
            <BlessingTooltipCard blessing={content as Blessing}>
              <BlessingStages blessing={content as Blessing} />
            </BlessingTooltipCard>
          )
        }
      />
    </div>
  )
}
