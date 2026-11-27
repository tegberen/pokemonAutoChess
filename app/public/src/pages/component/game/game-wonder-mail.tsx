import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import {
  getWonderMailBlessing,
  WONDER_MAIL_GOLD_PER_ACTION,
  WonderMailAction,
  WonderMailStages
} from "../../../../../types/enum/Blessing"
import { useAppSelector } from "../../../hooks"
import { cc } from "../../utils/jsx"
import { Money } from "../icons/money"
import "./game-wonder-mail.css"

const WonderMailActionIcon: { [action in WonderMailAction]: string } = {
  [WonderMailAction.REROLL]: "assets/ui/refresh.svg",
  [WonderMailAction.BUY]: "assets/ui/meeple.svg",
  [WonderMailAction.LEVEL_UP]: "assets/icons/EXP.svg",
  [WonderMailAction.SELL]: "assets/ui/two-coins.svg"
}

export function GameWonderMailInfo() {
  const { t } = useTranslation()
  const playerId = useAppSelector((state) => state.game.playerIdSpectated)
  const blessings = useAppSelector(
    (state) => state.game.blessingsByPlayerId[playerId]
  )
  const wonderMail = useAppSelector(
    (state) => state.game.wonderMailByPlayerId[playerId]
  )
  const stageLevel = useAppSelector((state) => state.game.stageLevel)
  const wonderMailBlessing = getWonderMailBlessing(blessings)
  if (!wonderMailBlessing || !wonderMail || wonderMail.code.length === 0) {
    return null
  }

  const { code, progress } = wonderMail
  const claimed = progress >= code.length
  const moreCodesComing = (WonderMailStages[wonderMailBlessing] ?? []).some(
    (stage) => stage > stageLevel
  )
  if (claimed && !moreCodesComing) return null

  return (
    <div
      id="game-wonder-mail-info"
      className={cc("my-container", "information", { claimed })}
    >
      <div data-tooltip-id="detail-wonder-mail">
        <Tooltip
          id="detail-wonder-mail"
          className="custom-theme-tooltip"
          place="top"
        >
          <p className="help">
            {claimed ? t("wonder_mail.claimed") : t("wonder_mail.hint")}
          </p>
          <p className="help">
            {code.map((action) => t(`wonder_mail.${action}`)).join(", ")}
          </p>
        </Tooltip>
        <span className="wonder-mail-steps">
          {code.map((action, step) => (
            <span
              key={step}
              role="img"
              aria-label={t(`wonder_mail.${action}`)}
              className={cc("wonder-mail-step", { reached: step < progress })}
              style={{ maskImage: `url("${WonderMailActionIcon[action]}")` }}
            />
          ))}
        </span>
        <Money value={WONDER_MAIL_GOLD_PER_ACTION * code.length} />
      </div>
    </div>
  )
}
