import { useTranslation } from "react-i18next"
import { STARTING_ELO, VIDEO_BG_THEMES } from "../../../../../config"
import type { IGameRecord } from "../../../../../models/colyseus-models/game-record"
import type { IUserMetadataClient } from "../../../../../types/interfaces/UserMetadata"
import { usePreference } from "../../../preferences"
import { DuoEloBadge, useEloRank } from "./duo-elo-badge"

type RecordUser = Pick<
  IUserMetadataClient,
  | "uid"
  | "activeWeeks"
  | "currentFirstPlaceStreak"
  | "highestFirstPlaceStreak"
  | "dailyDuelWins"
  | "duoElo"
  | "highestDuoElo"
>

export function RecordTab({
  gameHistory,
  user
}: {
  gameHistory: IGameRecord[]
  user: RecordUser
}) {
  const { t } = useTranslation()
  const [theme] = usePreference("theme")
  const [hideEloNumbers] = usePreference("hideEloNumbers")
  const eloRank = useEloRank(user.uid)
  const elo = user.duoElo ?? STARTING_ELO

  const firstNonWin = gameHistory.findIndex((game) => game.rank !== 1)
  const loadedCurrentStreak =
    firstNonWin === -1 ? gameHistory.length : firstNonWin
  const currentStreak = Math.max(
    user.currentFirstPlaceStreak ?? 0,
    loadedCurrentStreak
  )
  const highestStreak = Math.max(
    user.highestFirstPlaceStreak ?? 0,
    currentStreak
  )

  return (
    <div className="record-tab theme-framed">
      <figure className="profile-theme-frame">
        {(VIDEO_BG_THEMES as string[]).includes(theme) ? (
          <video
            className="profile-theme-art"
            src={`/assets/theme/${theme}/videobg.mp4`}
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          <div className="profile-theme-art custom-bg" />
        )}
        <figcaption>Thank you for playing John Auto Chess</figcaption>
      </figure>
      <div className="record-summary">
        <div className="profile-stats">
          <div
            className="profile-stat"
            title={`Current first-place streak: ${currentStreak}. Highest streak: ${highestStreak}.`}
          >
            <span className="profile-stat-emblem">
              <img
                src="/assets/icons/fire_first_streak.svg"
                alt=""
                aria-hidden="true"
              />
            </span>
            <strong className="profile-stat-count">{highestStreak}</strong>
            <span className="profile-stat-label">
              <small>Current {currentStreak}</small>
              <b>Best streak</b>
            </span>
          </div>
          <div
            className="profile-stat"
            title="Total calendar weeks in which you completed a game. Skipped weeks do not reset this count."
          >
            <span className="profile-stat-emblem">
              <img
                src="/assets/icons/fire_week_streak.svg"
                alt=""
                aria-hidden="true"
              />
            </span>
            <strong className="profile-stat-count">
              {user.activeWeeks ?? 0}
            </strong>
            <span className="profile-stat-label">
              <small>Community</small>
              <b>Active weeks</b>
            </span>
          </div>
          <div
            className="profile-stat"
            title="Daily Duel Ranked matches won."
          >
            <span className="profile-stat-emblem">
              <img
                src="/assets/icons/blessing_stats.svg"
                alt=""
                aria-hidden="true"
              />
            </span>
            <strong className="profile-stat-count">
              {user.dailyDuelWins ?? 0}
            </strong>
            <span className="profile-stat-label">
              <small>{t("daily_duel")}</small>
              <b>Wins</b>
            </span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-emblem">
              <DuoEloBadge elo={elo} rank={eloRank} />
            </span>
            <strong className="profile-stat-count">
              {hideEloNumbers ? "?" : elo}
            </strong>
            <span className="profile-stat-label">
              <small>
                {hideEloNumbers
                  ? "Duo Wishes"
                  : `Highest ${user.highestDuoElo ?? elo}`}
              </small>
              <b>{t("elo")}</b>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
