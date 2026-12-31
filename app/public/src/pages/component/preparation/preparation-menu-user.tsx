import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { isChampionBotId } from "../../../../../config/game/bots"
import type { IGameUser } from "../../../../../models/colyseus-models/game-user"
import { Title } from "../../../../../types"
import { hasModeratorRights } from "../../../../../utils/roles"
import { useAppSelector } from "../../../hooks"
import { kick, removeBot } from "../../../network"
import { RemoveButton } from "../buttons/remove-button"
import { DuoEloBadgeImage } from "../profile/duo-elo-badge"
import { type ChampionBot, fetchChampionBots } from "./bot-adder"
import { InlineAvatar } from "../profile/inline-avatar"
import "./preparation-menu-user.css"
import { usePreference } from "../../../preferences"
import { GameMode } from "../../../../../types/enum/Game"
import { selectPartner } from "../../../network"

export default function PreparationMenuUser(props: {
  key: string
  user: IGameUser
  isOwner: boolean
  ownerId: string
}) {
  const { t, i18n } = useTranslation()
  const [hideElo] = usePreference("hideEloNumbers")
  const user = useAppSelector((state) => state.preparation.user)
  const isReplayBot = isChampionBotId(props.user.uid)
  const [replayRun, setReplayRun] = useState<ChampionBot | null>(null)
  useEffect(() => {
    if (!isReplayBot) return
    fetchChampionBots().then((runs) =>
      setReplayRun(runs.find((run) => run.id === props.user.uid) ?? null)
    )
  }, [isReplayBot, props.user.uid])
  const isTournamentReplay = props.user.title === Title.CHAMPION
  const replayTooltip = !isReplayBot
    ? undefined
    : replayRun
      ? t(
          isTournamentReplay ? "champion_bot_tooltip" : "duelist_bot_tooltip",
          {
            name: replayRun.name,
            tournament: replayRun.tournamentName ?? "",
            date: new Date(replayRun.wonAt).toLocaleDateString(
              i18n.language,
              { month: "short", day: "numeric" }
            )
          }
        )
      : t(isTournamentReplay ? "champion_bot_hint" : "duelist_bot_hint")
  const canKick =
    props.isOwner || (user && hasModeratorRights(user.role))

  const removeButton = props.user.isBot ? (
    <RemoveButton
      onClick={() => removeBot(props.user.uid)}
      title={t("remove_bot")}
    />
  ) : canKick && props.user.uid !== user?.uid ? (
    <RemoveButton
      onClick={() => {
        if (confirm(`Kick ${props.user.name} ?`)) {
          kick(props.user.uid)
        }
      }}
      title={t("kick_user")}
    />
  ) : null
  const gameMode = useAppSelector((state) => state.preparation.gameMode)
  const users = useAppSelector((state) => state.preparation.users)
  const [colorblindMode] = usePreference("colorblindMode")
  const myUid = user?.uid
  const isDoubleUp = gameMode === GameMode.DOUBLE_UP
  const isMe = props.user.uid === myUid
  const myPartner = users.find((u) => u.uid === myUid)?.doubleUpPartnerId
  const isPaired = myPartner === props.user.uid
  const myReady = users.find((u) => u.uid === myUid)?.ready
  const teamsAreFixed = useAppSelector(
    (state) => state.preparation.tournamentTeams.length > 0
  )

return (
    <div
      className={`my-container player my-box preparation-menu-user ${
        props.user.ready ? "ready" : "not-ready"
      }`}
      title={replayTooltip}
    >
      {props.user.isBot && !isReplayBot && (
        <span className="bot-strength">
          <small>{t("strength")}</small>
          {props.user.elo}
        </span>
      )}
      {props.user.eloBadge && !hideElo && (
        <DuoEloBadgeImage badge={props.user.eloBadge} />
      )}
      <InlineAvatar
        avatar={props.user?.avatar}
        name={props.user?.name}
        title={props.user?.title}
        role={props.user?.role}
        twitchLogin={props.user?.twitchLogin || undefined}
        twitchDisplayName={props.user?.twitchDisplayName || undefined}
      />
      {colorblindMode && (
        <span
          className="ready-check-mark"
          style={{ visibility: props.user.ready ? "visible" : "hidden" }}
          title={t("ready")}
        >
          ✔
        </span>
      )}
      {isDoubleUp && !teamsAreFixed && !isMe && !myReady && !isPaired && (
        <button
          className="bubbly orange"
          onClick={() => !props.user.ready && selectPartner(props.user.uid)}
          style={props.user.ready ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
        >
          Partner?
        </button>
      )}
    {removeButton}
    </div>
  )
}
