import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { GameMode } from "../../../../../types/enum/Game"
import type { ILeaderboardInfo } from "../../../../../types/interfaces/LeaderboardInfo"
import { useAppSelector } from "../../../hooks"
import { cc } from "../../utils/jsx"
import {
  VICTORY_ROAD_ART_HEIGHT,
  VICTORY_ROAD_ART_WIDTH,
  VictoryRoadPayout,
  victoryRoadRunnerLeft,
  victoryRoadRunnerTop
} from "../events-menu/victory-road"
import PokemonPortrait from "../pokemon-portrait"
import { Tooltip } from "../tooltip/tooltip"
import "../events-menu/victory-road.css"
import "./lobby-victory-road.css"

interface RoadRunner {
  uid: string
  name: string
  avatar: string
  points: number
}

export function LobbyVictoryRoad() {
  const { t } = useTranslation()
  const users = useAppSelector((state) => state.preparation.users)
  const me = useAppSelector((state) => state.preparation.user)
  const isDuo = useAppSelector(
    (state) => state.preparation.gameMode === GameMode.DOUBLE_UP
  )
  const myStanding = users.find((user) => user.uid === me?.uid)
  const lobbyRunners: RoadRunner[] = users
    .filter((user) => !user.isBot)
    .map((user) => ({
      uid: user.uid,
      name: user.name,
      avatar: user.avatar,
      points: user.eventPoints
    }))

  const [leader, setLeader] = useState<RoadRunner | null>(null)
  useEffect(() => {
    fetch(isDuo ? "/leaderboards/event-duo" : "/leaderboards/event")
      .then((res) => res.json())
      .then((leaderboard: ILeaderboardInfo[]) => {
        const top = leaderboard?.[0]
        if (top) {
          setLeader({
            uid: top.id,
            name: top.name,
            avatar: top.avatar,
            points: top.value
          })
        }
      })
      .catch(() => setLeader(null))
  }, [isDuo])

  const leaderIsSeated = lobbyRunners.some(
    (runner) => runner.uid === leader?.uid
  )
  const runners =
    leader && !leaderIsSeated ? [leader, ...lobbyRunners] : lobbyRunners
  const leaderPoints = Math.max(1, ...runners.map((runner) => runner.points))

  const roadRef = useRef<HTMLDivElement>(null)
  const [roadWidth, setRoadWidth] = useState(0)
  const [hoveredRunner, setHoveredRunner] = useState<RoadRunner | null>(null)
  const scale = roadWidth / VICTORY_ROAD_ART_WIDTH

  useLayoutEffect(() => {
    const road = roadRef.current
    if (!road) return
    const observer = new ResizeObserver(() => setRoadWidth(road.clientWidth))
    observer.observe(road)
    return () => observer.disconnect()
  }, [])

  const lobbyPointsKey = lobbyRunners.map((runner) => runner.points).join(",")
  useLayoutEffect(() => {
    const road = roadRef.current
    if (!road || roadWidth === 0 || lobbyRunners.length === 0) return
    const lobbyYs = lobbyRunners.map(
      (runner) => victoryRoadRunnerTop(runner.points, leaderPoints) * scale
    )
    const highestY = Math.min(...lobbyYs)
    const lowestY = Math.max(...lobbyYs)
    const myY =
      victoryRoadRunnerTop(myStanding?.eventPoints ?? 0, leaderPoints) * scale
    const lobbyFits = lowestY - highestY < road.clientHeight - 80
    const centreY = lobbyFits ? (highestY + lowestY) / 2 : myY
    road.scrollTop = centreY - road.clientHeight / 2
  }, [roadWidth, lobbyPointsKey, leaderPoints])

  return (
    <div className="lobby-victory-road">
      <p className="lobby-victory-road-points">
        <span>
          {t("victory_road.points", { points: myStanding?.eventPoints ?? 0 })}
        </span>
        {(myStanding?.eventRank ?? 0) > 0 && (
          <span>{t("victory_road.rank", { rank: myStanding?.eventRank })}</span>
        )}
      </p>
      <div
        className="lobby-victory-road-track hidden-scrollable"
        ref={roadRef}
      >
        <div
          className="lobby-victory-road-art"
          style={{
            height: `${VICTORY_ROAD_ART_HEIGHT * scale}px`,
            backgroundImage: "url(/assets/ui/victory-road.webp)"
          }}
        >
          {runners.map((runner, index) => (
            <div
              key={runner.uid}
              className={cc("victory-road-player-icon", {
                me: runner.uid === me?.uid
              })}
              data-tooltip-id="lobby-victory-road-runner"
              onMouseOver={() => setHoveredRunner(runner)}
              style={{
                position: "absolute",
                left: `${victoryRoadRunnerLeft(
                  runner.points >= leaderPoints,
                  index
                )}%`,
                top: `${
                  victoryRoadRunnerTop(runner.points, leaderPoints) * scale
                }px`
              }}
            >
              <PokemonPortrait avatar={runner.avatar} />
            </div>
          ))}
        </div>
      </div>
      <VictoryRoadPayout
        isDuo={isDuo}
        className="lobby-victory-road-payout"
      />
      {hoveredRunner && (
        <Tooltip
          id="lobby-victory-road-runner"
          className="custom-theme-tooltip victory-road-player-tooltip"
          float
        >
          <div className="victory-road-player-detail">
            <p>
              <PokemonPortrait avatar={hoveredRunner.avatar} />
              {hoveredRunner.name}
            </p>
            <p>{t("victory_road.points", { points: hoveredRunner.points })}</p>
          </div>
        </Tooltip>
      )}
    </div>
  )
}
