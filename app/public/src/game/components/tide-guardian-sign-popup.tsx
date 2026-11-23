import type Phaser from "phaser"
import { GameObjects } from "phaser"
import { flushSync } from "react-dom"
import ReactDOM from "react-dom/client"
import { useTranslation } from "react-i18next"
import SynergyIcon from "../../pages/component/icons/synergy-icon"
import {
  getTideGuardianCountedSynergies,
  type TideGuardianCandidate,
  TideWaveEffect,
  TideWaveName,
  WAVE_PREFIX_COLORS
} from "../../pages/component/synergy/tide-wave-name"
import { cc } from "../../pages/utils/jsx"
import "./tide-guardian-sign-popup.css"

export type { TideGuardianCandidate }

export function TideGuardianSignPopupContent({
  guardian
}: {
  guardian: TideGuardianCandidate | undefined
}) {
  const { t } = useTranslation()
  const countedSynergies = getTideGuardianCountedSynergies(guardian)
  return (
    <div className="tide-guardian-sign-popup">
      <header className="tide-guardian-sign-popup-heading">
        <h3>
          <TideWaveName guardian={guardian} />
        </h3>
      </header>
      <ul className="my-box tide-guardian-sign-popup-effects">
        {!guardian && (
          <li className="tide-guardian-sign-popup-hint">
            <p>{t("tide_guardian.no_guardian")}</p>
          </li>
        )}
        {countedSynergies.map((synergy) => (
          <li key={synergy}>
            <SynergyIcon type={synergy} size="32px" />
            <div>
              <span
                className={cc(
                  "tide-guardian-sign-popup-prefix",
                  "tide-guardian-sign-popup-colored-word"
                )}
                style={{ color: WAVE_PREFIX_COLORS[synergy] }}
              >
                {t(`tide_guardian.prefix.${synergy}`)}
              </span>
              <p>
                <TideWaveEffect synergy={synergy} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default class TideGuardianSignPopup extends GameObjects.DOMElement {
  dom: HTMLDivElement
  root: ReactDOM.Root
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y)
    this.dom = document.createElement("div")
    // draggable-window picks up each theme's see-through window tint
    this.dom.className =
      "my-container draggable-window tide-guardian-sign-popup-tooltip"
    this.setElement(this.dom)
    this.root = ReactDOM.createRoot(this.dom)
  }

  renderContent(guardian: TideGuardianCandidate | undefined) {
    // Phaser offsets a DOM element by its origin using the size it measured,
    // so the content must be in the page, and shown, before measuring. A
    // closed popup is display none until Phaser's next render
    this.dom.style.display = "block"
    flushSync(() =>
      this.root.render(<TideGuardianSignPopupContent guardian={guardian} />)
    )
    this.updateSize()
  }
}
