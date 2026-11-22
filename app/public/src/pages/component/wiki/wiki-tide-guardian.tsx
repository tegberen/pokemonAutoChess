import { Fragment } from "react"
import { useTranslation } from "react-i18next"
import { Synergy } from "../../../../../types/enum/Synergy"
import SynergyIcon from "../icons/synergy-icon"
import {
  FlavouredWaveName,
  TideWaveEffect,
  WAVE_PREFIX_COLORS
} from "../synergy/tide-wave-name"
import { addIconsToDescription } from "../../utils/descriptions"
import "./wiki-tide-guardian.css"

const EXAMPLE_WAVE_SYNERGIES = [Synergy.FIRE, Synergy.ROCK]

// the flavours paragraph places the example wave and the BEACH sign picture
// where its {example} and {sign} markers stand
function renderWikiParagraph(text: string) {
  return text.split(/(\{example\}|\{sign\})/).map((part, i) => {
    if (part === "{example}") {
      return (
        <span key={i} className="wiki-tide-guardian-example">
          <img src="assets/icons/TIDAL_WAVE.svg" alt="" />
          <FlavouredWaveName waveSynergies={EXAMPLE_WAVE_SYNERGIES} />
        </span>
      )
    }
    if (part === "{sign}") {
      return (
        <img
          key={i}
          className="wiki-tide-guardian-sign"
          src="assets/environment/beach_sign.png"
          alt=""
          width={26}
          height={41}
        />
      )
    }
    return <Fragment key={i}>{addIconsToDescription(part)}</Fragment>
  })
}

export function WikiTideGuardian() {
  const { t: tBase } = useTranslation()
  const t = tBase as any

  return (
    <section className="my-box wiki-tide-guardian">
      <h2>{t("wiki.tide_guardian.title")}</h2>
      {["intro", "battle", "seat", "flavours", "payouts", "swift"].map(
        (paragraph) => (
          <p key={paragraph}>
            {renderWikiParagraph(t(`wiki.tide_guardian.${paragraph}`))}
          </p>
        )
      )}
      <table>
        <thead>
          <tr>
            <th>{t("wiki.tide_guardian.synergy")}</th>
            <th>{t("wiki.tide_guardian.prefix")}</th>
            <th>{t("wiki.tide_guardian.effect")}</th>
          </tr>
        </thead>
        <tbody>
          {(Object.values(Synergy) as Synergy[]).map((synergy) => (
            <tr key={synergy}>
              <th scope="row">
                <SynergyIcon type={synergy} size="28px" />
                {t(`synergy.${synergy}`)}
              </th>
              <td
                className="wiki-tide-guardian-prefix"
                style={{ color: WAVE_PREFIX_COLORS[synergy] }}
              >
                {t(`tide_guardian.prefix.${synergy}`)}
              </td>
              <td>
                <TideWaveEffect synergy={synergy} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
