import { useTranslation } from "react-i18next"
import {
  ELO_BADGE_THRESHOLDS,
  STARTING_ELO
} from "../../../../../config/game/elo"
import { DuoEloBadge } from "../profile/duo-elo-badge"
import "./wiki-elo.css"

export default function WikiElo() {
  const { t } = useTranslation()
  return (
    <section className="my-box wiki-elo">
      <div>
        <h2>{t("elo")}</h2>
        <ol>
          <li>{t("wiki.elo.format")}</li>
          <li>{t("wiki.elo.lobby")}</li>
          <li>{t("wiki.elo.tournament")}</li>
          <li>{t("wiki.elo.start", { elo: STARTING_ELO })}</li>
          <li>{t("wiki.elo.partner")}</li>
          <li>{t("wiki.elo.top_2")}</li>
          <li>{t("wiki.elo.just_a_number")}</li>
        </ol>
        <ul className="wiki-elo-badges">
          {ELO_BADGE_THRESHOLDS.map((threshold, index) => (
            <li key={threshold}>
              <DuoEloBadge elo={threshold} />
              <b>
                {index === 0
                  ? `< ${ELO_BADGE_THRESHOLDS[1]}`
                  : `${threshold}+`}
              </b>
            </li>
          ))}
          {[3, 2, 1].map((rank) => (
            <li key={`rank-${rank}`}>
              <DuoEloBadge elo={0} rank={rank} />
              <b>{t("wiki.elo.badge_rank", { rank })}</b>
            </li>
          ))}
        </ul>
      </div>
      <img
        className="wiki-elo-art"
        src="/assets/elo/dragonite.webp"
        width={760}
        height={912}
        loading="lazy"
        alt=""
      />
    </section>
  )
}
