import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Navigate } from "react-router"
import type { LoadingHint } from "../../../../../types/strings/LoadingHint"
import { shuffleArray } from "../../../../../utils/random"
import { useAppSelector } from "../../../hooks"
import { getGameScene } from "../../game"
import { cc } from "../../utils/jsx"
import GamePlayerLoading from "./game-player-loading"
import "./game-loading-screen.css"

// each image holds only the pixels that lost their clouds since the one before,
// so the earlier stages must stay drawn underneath
const FOG_STAGES = [0, 1, 2, 3, 4, 5, 6, 7]

export default function GameLoadingScreen(props: { connectError: string }) {
  const { t } = useTranslation()
  const players = useAppSelector((state) => state.game.players)
  const [progress, setProgress] = useState<number>(0)
  const clearedFogStage = Math.min(
    FOG_STAGES.length - 1,
    Math.floor((progress / 100) * FOG_STAGES.length)
  )
  const [toAuth, setToAuth] = useState<boolean>(false)
  const [hint, setHint] = useState<LoadingHint>("reopen_browser")

  useEffect(() => {
    const loadingHints = [
      "reopen_browser",
      ...shuffleArray([
        "max_loading_time",
        "disconnection_time",
        "translation_project",
        "discord",
        "bug_report",
        "moderation",
        "berry_tree",
        "spriters",
        "wiki",
        "avatar"
      ] satisfies LoadingHint[])
    ] satisfies LoadingHint[]

    const interval = setInterval(() => {
      setHint(
        (hint) =>
          loadingHints[(loadingHints.indexOf(hint) + 1) % loadingHints.length]
      )
    }, 20000)

    return () => clearInterval(interval)
  }, [])

  // read from the local loader: the synced value is missing for spectators and
  // still 100 from before when a player reloads the page
  useEffect(() => {
    const previousGameScene = getGameScene()
    const interval = setInterval(() => {
      const scene = getGameScene()
      if (scene && scene !== previousGameScene) {
        setProgress(scene.loadingProgress)
      }
    }, 100)
    return () => clearInterval(interval)
  }, [])

  if (toAuth) {
    return <Navigate to={"/"} />
  }

  return (
    <div className="game-loading-screen">
      {FOG_STAGES.map((stage) => (
        <img
          key={stage}
          className={cc("loading-map-stage", {
            revealed: stage <= clearedFogStage
          })}
          src={`/assets/environment/loading_map/${stage}.webp`}
          width={504}
          height={336}
          alt=""
        />
      ))}
      <ul className="game-players-loading">
        {players.map((p, i) => {
          const x = (0.2 + (i % 4) * 0.2) * 100
          const y = (i < 4 ? 0.2 : 0.67) * 100
          return (
            <li
              style={{ position: "absolute", top: `${y}%`, left: `${x}%` }}
              key={"game-player-loading-" + p.id}
            >
              <GamePlayerLoading player={p} />
            </li>
          )
        })}
      </ul>
      <div className="loading-bar">
        {props.connectError && (
          <div className="loading-error my-container">
            <p className="error">{props.connectError}</p>
            <button onClick={() => setToAuth(true)} className="bubbly blue">
              {t("back_to_lobby")}
            </button>
          </div>
        )}
        <div
          className="loading-progress"
          role="progressbar"
          aria-valuenow={progress}
        >
          <div
            className="loading-progress-fill"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
          <span>
            {progress >= 100
              ? t("loading_complete")
              : `${t("loading")} ${progress}%`}
          </span>
        </div>
      </div>
      <div className="loading-hint">
        <div className="speech-bubble">{t(`loading_hints.${hint}`)}</div>
        <img
          src={
            hint === "reopen_browser"
              ? "/assets/titles/HOT_STREAK.svg"
              : `/assets/loading_hints/${hint}.webp`
          }
        />
      </div>
    </div>
  )
}
