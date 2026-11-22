import type Phaser from "phaser"
import { GameObjects } from "phaser"
import { flushSync } from "react-dom"
import ReactDOM from "react-dom/client"
import { useTranslation } from "react-i18next"
import SynergyIcon from "../../pages/component/icons/synergy-icon"
import {
  getTideGuardianCountedSynergies,
  hasWaveEffect,
  type TideGuardianCandidate,
  TideWaveName,
  WAVE_PREFIX_COLORS
} from "../../pages/component/synergy/tide-wave-name"
import { addIconsToDescription } from "../../pages/utils/descriptions"
import { cc } from "../../pages/utils/jsx"
import "./tidal-bell-detail.css"

export type { TideGuardianCandidate }

export function TidalBellDetailContent({
  guardian,
  isLocked
}: {
  guardian: TideGuardianCandidate | undefined
  isLocked: boolean
}) {
  const { t } = useTranslation()
  const countedSynergies = getTideGuardianCountedSynergies(guardian)
  return (
    <div className={cc("tidal-bell-detail", { locked: isLocked })}>
      <header className="tidal-bell-detail-heading">
        <h3>
          <TideWaveName guardian={guardian} />
        </h3>
        {!guardian && <p>{t("tide_guardian.no_guardian")}</p>}
      </header>
      <ul className="my-box tidal-bell-detail-effects">
        {countedSynergies.map((synergy) => (
          <li key={synergy}>
            <SynergyIcon type={synergy} size="32px" />
            {hasWaveEffect(synergy) ? (
              <div>
                <span
                  className={cc(
                    "tidal-bell-detail-prefix",
                    "tidal-bell-detail-colored-word"
                  )}
                  style={{ color: WAVE_PREFIX_COLORS[synergy] }}
                >
                  {t(`tide_guardian.prefix.${synergy}`)}
                </span>
                <p>
                  {addIconsToDescription(t(`tide_guardian.effect.${synergy}`))}
                </p>
              </div>
            ) : (
              <p>{t("tide_guardian.no_effect")}</p>
            )}
          </li>
        ))}
      </ul>
      {isLocked && (
        <p className="tidal-bell-detail-locked">
          {addIconsToDescription(t("tide_guardian.locked"))}
        </p>
      )}
    </div>
  )
}

export default class TidalBellDetail extends GameObjects.DOMElement {
  dom: HTMLDivElement
  root: ReactDOM.Root
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y)
    this.dom = document.createElement("div")
    // draggable-window picks up each theme's see-through window tint
    this.dom.className =
      "my-container draggable-window tidal-bell-detail-tooltip"
    this.setElement(this.dom)
    this.root = ReactDOM.createRoot(this.dom)
  }

  renderContent(guardian: TideGuardianCandidate | undefined, isLocked: boolean) {
    // Phaser offsets a DOM element by its origin using the size it measured,
    // so the content must be in the page, and shown, before measuring. A
    // closed popup is display none until Phaser's next render
    this.dom.style.display = "block"
    flushSync(() =>
      this.root.render(
        <TidalBellDetailContent guardian={guardian} isLocked={isLocked} />
      )
    )
    this.updateSize()
  }
}
