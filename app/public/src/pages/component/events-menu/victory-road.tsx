import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import { getVictoryRoadPointsPerRank } from "../../../../../config"
import type { ILeaderboardInfo } from "../../../../../types/interfaces/LeaderboardInfo"
import { clamp } from "../../../../../utils/number"
import {
  useAppDispatch,
  useAppSelector,
  useGameEventResetCountdown
} from "../../../hooks"
import { searchById } from "../../../network"
import { usePreference } from "../../../preferences"
import {
  setDuoEventLeaderboard,
  setEventLeaderboard
} from "../../../stores/LobbyStore"
import { formatDuration } from "../../utils/date"
import { cc } from "../../utils/jsx"
import PokemonPortrait from "../pokemon-portrait"
import { HOURLY_WISHES_ICON } from "../room-menu/daily-events"
import "./victory-road.css"

export const VICTORY_ROAD_ART_WIDTH = 600
export const VICTORY_ROAD_ART_HEIGHT = 2640

// the leader stands at the gate, everyone else by their share of its points
export function victoryRoadRunnerTop(points: number, leaderPoints: number) {
  const shareOfLeader = clamp(points / Math.max(1, leaderPoints), 0, 1)
  return 245 + (1 - shareOfLeader) * 2400
}

export function victoryRoadRunnerLeft(isLeading: boolean, index: number) {
  return isLeading ? 45.5 + ((index * 7) % 9) : 34 + ((index * 7) % 9) * 4
}

export function VictoryRoadPayout(props: {
  isDuo: boolean
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <dl className={cc("victory-road-payout", props.className ?? "")}>
      {getVictoryRoadPointsPerRank(props.isDuo).map((points, index) => (
        <div key={index}>
          <dt>
            {t("victory_road.placement", {
              count: index + 1,
              ordinal: true
            })}
          </dt>
          <dd className={points > 0 ? "positive" : "negative"}>
            {points > 0 ? `+${points}` : points}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function findScrollingAncestor(element: HTMLElement) {
  let parent = element.parentElement
  while (parent) {
    const overflowY = getComputedStyle(parent).overflowY
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      parent.scrollHeight > parent.clientHeight
    ) {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

export function VictoryRoad() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const profile = useAppSelector((state) => state.network.profile)
  const [isDuo, setIsDuo] = usePreference("victoryRoadShowsDuo")
  const eventLeaderboard = useAppSelector((state) =>
    isDuo ? state.lobby.duoEventLeaderboard : state.lobby.eventLeaderboard
  )
  const myPoints =
    (isDuo ? profile?.duoEventPoints : profile?.eventPoints) ?? 0

  useEffect(() => {
    function fetchEventLeaderboards() {
      fetch("/leaderboards/event")
        .then((res) => res.json())
        .then((data) => dispatch(setEventLeaderboard(data)))
      fetch("/leaderboards/event-duo")
        .then((res) => res.json())
        .then((data) => dispatch(setDuoEventLeaderboard(data)))
    }
    fetchEventLeaderboards()
    const interval = setInterval(fetchEventLeaderboards, 60 * 1000 * 10)
    return () => clearInterval(interval)
  }, [])

  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [playerHovered, setPlayerHovered] = useState<ILeaderboardInfo | null>(
    null
  )

  const leaderPoints = eventLeaderboard[0]?.value ?? 0
  const myRank =
    eventLeaderboard.find((player) => player.id === profile?.uid)?.rank ?? 0

  const roadRef = useRef<HTMLDivElement>(null)
  const myIconRef = useRef<HTMLDivElement>(null)
  const [roadWidth, setRoadWidth] = useState(VICTORY_ROAD_ART_WIDTH)
  const scale = roadWidth / VICTORY_ROAD_ART_WIDTH

  useLayoutEffect(() => {
    const road = roadRef.current
    if (!road) return
    const observer = new ResizeObserver(() => {
      if (road.clientWidth > 0) setRoadWidth(road.clientWidth)
    })
    observer.observe(road)
    return () => observer.disconnect()
  }, [])

  const hasScrolledToMe = useRef(false)
  useEffect(() => {
    const myIcon = myIconRef.current
    if (hasScrolledToMe.current || !myIcon) return
    const scroller = findScrollingAncestor(myIcon)
    if (!scroller) return
    hasScrolledToMe.current = true
    const iconRect = myIcon.getBoundingClientRect()
    const scrollerRect = scroller.getBoundingClientRect()
    scroller.scrollTop +=
      iconRect.top - scrollerRect.top - scrollerRect.height / 2
  }, [eventLeaderboard, roadWidth])

  const selectFormat = (selectsDuo: boolean) => {
    if (selectsDuo === isDuo) return
    hasScrolledToMe.current = false
    setPlayerHovered(null)
    setIsDuo(selectsDuo)
  }

  const handleLeaderboardClick = () => {
    if (showLeaderboard) {
      setShowLeaderboard(false)
    } else {
      setShowHelp(false)
      setShowLeaderboard(true)
    }
  }

  const handleHelpClick = () => {
    if (showHelp) {
      setShowHelp(false)
    } else {
      setShowLeaderboard(false)
      setShowHelp(true)
    }
  }

  const resetCountdown = useGameEventResetCountdown()

  return (
    <div
      className="my-container hidden-scrollable victory-road"
      ref={roadRef}
      style={{
        backgroundImage: "url(/assets/ui/victory-road.webp)",
        height: `${VICTORY_ROAD_ART_HEIGHT * scale}px`
      }}
    >
      <header>
        <div className="leaderboard button" onClick={handleLeaderboardClick}>
          <img
            src="/assets/ui/leaderboard.svg"
            alt={t("leaderboard")}
            title={t("leaderboard")}
          />
        </div>
        <h2 className="victory-road-standing">
          <span>
            <img
              className="victory-road-flag"
              src={HOURLY_WISHES_ICON}
              width={24}
              height={24}
              alt=""
            />
            {t("victory_road.points", { points: myPoints })}
          </span>
          {myRank > 0 && (
            <span>{t("victory_road.rank", { rank: myRank })}</span>
          )}
        </h2>
        <div className="help button" onClick={handleHelpClick}>
          <img src="/assets/ui/help.svg" alt={t("help")} title={t("help")} />
        </div>
        <div className="victory-road-formats" role="radiogroup">
          {[false, true].map((selectsDuo) => (
            <button
              key={String(selectsDuo)}
              role="radio"
              aria-checked={isDuo === selectsDuo}
              className={cc("bubbly", { blue: isDuo === selectsDuo })}
              onClick={() => selectFormat(selectsDuo)}
            >
              {selectsDuo ? t("new_game_duo") : t("new_game_solo")}
            </button>
          ))}
        </div>
      </header>

      <div>
        {eventLeaderboard.map((player, index) => {
          const isMe = player.id === profile?.uid
          return (
            <div
              key={player.id || index}
              ref={isMe ? myIconRef : undefined}
              className={cc("victory-road-player-icon", { me: isMe })}
              data-tooltip-id="victory-road-player-detail"
              onMouseOver={() => setPlayerHovered(player)}
              onClick={() => searchById(player.id)}
              style={{
                position: "absolute",
                left: `${victoryRoadRunnerLeft(
                  player.value >= leaderPoints,
                  index
                )}%`,
                top: `${
                  victoryRoadRunnerTop(player.value, leaderPoints) * scale
                }px`
              }}
            >
              <PokemonPortrait avatar={player.avatar} />
            </div>
          )
        })}
      </div>

      {playerHovered && (
        <Tooltip
          id="victory-road-player-detail"
          className="custom-theme-tooltip victory-road-player-tooltip"
          float
        >
          <div className="victory-road-player-detail">
            <p>
              <PokemonPortrait avatar={playerHovered.avatar} />
              {playerHovered.name}
            </p>
            <p>{t("victory_road.points", { points: playerHovered.value })}</p>
          </div>
        </Tooltip>
      )}

      {showLeaderboard && (
        <div className="victory-road-leaderboard-container my-container">
          <h3>{t("victory_road.ranking")}</h3>
          <div className="leaderboard-list">
            {eventLeaderboard.map((player, index) => (
              <div
                key={player.id || index}
                className={cc("leaderboard-item", {
                  me: player.id === profile?.uid
                })}
              >
                <span className="rank">#{player.rank}</span>
                <PokemonPortrait avatar={player.avatar} />
                <span className="player-name">{player.name}</span>
                <span className="event-points">
                  {t("victory_road.points", { points: player.value })}
                </span>
              </div>
            ))}
            {eventLeaderboard.length === 0 && (
              <div className="no-data">{t("no_data_available")}</div>
            )}
          </div>
        </div>
      )}

      {showHelp && (
        <div className="victory-road-help-container my-container">
          <h3>{t("victory_road.instructions")}</h3>
          <div className="help-content">
            <p>
              {isDuo ? t("victory_road.help1_duo") : t("victory_road.help1")}
            </p>
            <VictoryRoadPayout isDuo={isDuo} />
            <p>{t("victory_road.help2")}</p>
            <p className="victory-road-reset-info">
              {t("events_reset_info", {
                resetCountdown: formatDuration(resetCountdown)
              })}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
