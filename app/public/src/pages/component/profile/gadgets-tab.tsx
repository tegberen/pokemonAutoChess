import { useTranslation } from "react-i18next"
import {
  GADGETS,
  isGadgetListedFor,
  isGadgetUnlocked
} from "../../../../../config/game/gadgets"
import { useAppSelector } from "../../../hooks"
import { cc } from "../../utils/jsx"

export function GadgetsTab() {
  const { t } = useTranslation()
  const user = useAppSelector((state) => state.network.profile)
  const level = user?.level ?? 0
  const gadgets = Object.values(GADGETS).filter((g) =>
    isGadgetListedFor(g, user?.role)
  )
  const nbGadgetsUnlocked = gadgets.filter((g) =>
    isGadgetUnlocked(g, level, user?.role)
  ).length

  return user ? (
    <div>
      <p style={{ textAlign: "right" }}>
        {t("profile.progress.gadgets_unlocked", {
          count: nbGadgetsUnlocked,
          total: gadgets.length
        })}
      </p>
      <ul className="gadgets">
        {gadgets.map((g) => (
          <li
            key={g.name}
            className={cc("gadget", "my-container", {
              locked: !isGadgetUnlocked(g, level, user.role)
            })}
          >
            <img src={`/assets/ui/${g.icon}.svg`} alt={t(`gadget.${g.name}`)} />
            <span>{t(`gadget.${g.name}`)}</span>
            {!isGadgetUnlocked(g, level, user.role) && (
              <small>
                {t("level_required")}: {g.levelRequired}
              </small>
            )}
            <p className="description">{t(`gadget.${g.name}_desc`)}</p>
          </li>
        ))}
      </ul>
    </div>
  ) : null
}
