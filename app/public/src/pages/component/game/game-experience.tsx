import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import { getLevelUpCost } from "../../../../../models/colyseus-models/experience-manager"
import { Blessing } from "../../../../../types/enum/Blessing"
import {
  selectConnectedPlayer,
  selectIsBlessingChoicePending,
  selectSpectatedPlayer,
  useAppSelector
} from "../../../hooks"
import { levelClick, skipStage } from "../../../network"
import { getGameScene } from "../../game"
import { playSound, SOUNDS } from "../../utils/audio"
import { addIconsToDescription } from "../../utils/descriptions"
import { useGuideActionAllowed } from "../guide/use-guide-action"
import { Money } from "../icons/money"

export default function GameExperience() {
  const { t } = useTranslation()

  const experienceManager = useAppSelector(
    (state) => state.game.experienceManager
  )
  const isLevelMax = experienceManager.level >= experienceManager.maxLevel
  const specialGameRule = useAppSelector((state) => state.game.specialGameRule)
  const levelUpCost = getLevelUpCost(specialGameRule)
  const [buyXpLabelBeforeXp, buyXpLabelAfterXp = ""] = t("buy_xp", {
    cost: levelUpCost
  }).split("XP")
  const goldToLevelUp = isLevelMax
    ? null
    : Math.ceil(
        (experienceManager.expNeeded - experienceManager.experience) /
          levelUpCost
      ) * levelUpCost
  const spectatedPlayer = useAppSelector(selectSpectatedPlayer)
  const connectedPlayer = useAppSelector(selectConnectedPlayer)
  const blessingsByPlayerId = useAppSelector(
    (state) => state.game.blessingsByPlayerId
  )
  const wiseSpending = connectedPlayer
    ? (blessingsByPlayerId[connectedPlayer.id] ?? []).includes(
        Blessing.WISE_SPENDING
      )
    : false
  const canLevelup =
    !wiseSpending &&
    !isLevelMax &&
    spectatedPlayer &&
    spectatedPlayer.money >= levelUpCost

  const guideAllowsLevelUp = useGuideActionAllowed("levelup")
  const blessingChoicePending = useAppSelector(selectIsBlessingChoicePending)
  const levelUpAllowed = guideAllowsLevelUp && !blessingChoicePending

  return (
    <div className="game-experience">
      <span>
        {t("lvl")} {experienceManager.level}
      </span>
      {process.env.MODE === "dev" && (
        <button
          className="bubbly orange skip-stage-button"
          title="Skip stage (dev only)"
          onClick={() => skipStage()}
        >
          SKIP
        </button>
      )}
      {process.env.MODE === "dev" && (
        <button
          className="bubbly orange mega-test-button"
          title="Play the Mega Evolution animation on your board (dev only)"
          onClick={() => {
            playSound(SOUNDS.MEGA_EVOLUTION)
            getGameScene()?.board?.pokemons.forEach((pokemonSprite) =>
              pokemonSprite.megaEvolutionAnimation()
            )
          }}
        >
          MEGA
        </button>
      )}
      <button
        className="bubbly orange buy-xp-button"
        title={
          wiseSpending
            ? t("blessing.WISE_SPENDING.description")
            : t("buy_xp_tooltip", { cost: levelUpCost })
        }
        disabled={wiseSpending || !levelUpAllowed}
        data-no-click-sound=""
        onClick={() => {
          if (!levelUpAllowed) return
          if (canLevelup) playSound(SOUNDS.GOLD_TO_LEVEL)
          levelClick()
        }}
      >
        <span className="buy-xp-label">
          {buyXpLabelBeforeXp}
          <span className="buy-xp-word">
            <span className="buy-xp-icon" aria-hidden="true" />
            XP
          </span>
          {buyXpLabelAfterXp}
          <Money />
        </span>
      </button>
      <div className="progress-bar" data-tooltip-id="gold-to-levelup-tooltip">
        <progress
          className="my-progress"
          value={isLevelMax ? 0 : experienceManager.experience}
          max={experienceManager.expNeeded}
        ></progress>
        <span>
          {isLevelMax
            ? "Max Level"
            : experienceManager.experience + "/" + experienceManager.expNeeded}
        </span>
      </div>
      <Tooltip
        id="gold-to-levelup-tooltip"
        className="custom-theme-tooltip"
        place="top"
      >
        <p className="help">
          {isLevelMax ? (
            t("max_level_reached")
          ) : (
            <>
              {t("gold_needed_to_level_up")}
              <b
                style={{
                  color: canLevelup
                    ? "var(--color-fg-green, green)"
                    : "var(--color-fg-red, red)"
                }}
              >
                {addIconsToDescription(`${goldToLevelUp} GOLD`)}
              </b>
              ({t("clicks", { count: goldToLevelUp! / levelUpCost })})
            </>
          )}
        </p>
      </Tooltip>
    </div>
  )
}
