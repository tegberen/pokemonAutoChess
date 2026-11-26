import type { RoomAvailable } from "@colyseus/sdk"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { EloRankThreshold, MAX_PLAYERS_PER_GAME } from "../../../../../config"
import { GADGETS } from "../../../../../config/game/gadgets"
import { type IPreparationMetadata, Role } from "../../../../../types"
import type { EloRank } from "../../../../../types/enum/EloRank"
import { SpecialGameRule } from "../../../../../types/enum/SpecialGameRule"
import {
  GameMode,
  getGameModification
} from "../../../../../types/enum/Game"
import { formatMinMaxRanks, getRank } from "../../../../../utils/elo"
import { hasCustomRoomName } from "../../../../../utils/room-name"
import { useAppSelector } from "../../../hooks"
import { cc } from "../../utils/jsx"
import { GameModeIcon } from "../icons/game-mode-icon"
import { getEventRoomIcon } from "./daily-events"
import { useFolderGlowGeometry } from "./use-folder-glow-geometry"
import { GameModificationIcon } from "../preparation/game-modification-banner"
import "./room-item.css"

export default function RoomItem(props: {
  room: RoomAvailable<IPreparationMetadata>
  click: (action: string) => void
}) {
  const { t } = useTranslation()
  const user = useAppSelector((state) => state.network.profile)
  const isAdmin = user?.role === Role.ADMIN

  const nbPlayersExpected =
    props.room.metadata?.whitelist && props.room.metadata.whitelist.length > 0
      ? props.room.metadata?.whitelist.length
      : MAX_PLAYERS_PER_GAME

  let canJoin = true,
    disabledReason: string | null = null
  if (props.room.clients >= nbPlayersExpected) {
    canJoin = false
    disabledReason = t("room_menu.game_full")
  } else if (props.room.metadata?.gameStartedAt != null) {
    canJoin = false
    disabledReason = t("room_menu.game_already_started")
  } else if (
    props.room.metadata?.blacklist &&
    props.room.metadata.blacklist.length > 0 &&
    user?.uid &&
    props.room.metadata.blacklist.includes(user.uid) === true
  ) {
    canJoin = false
    disabledReason = t("room_menu.blacklisted")
  } else if (
    props.room.metadata?.whitelist &&
    props.room.metadata.whitelist.length > 0 &&
    user?.uid &&
    props.room.metadata.whitelist.includes(user.uid) === false
  ) {
    canJoin = false
    disabledReason = t("errors.USER_NOT_WHITELISTED")
  } else if (
    props.room.metadata?.minRank != null &&
    (user?.elo ?? 0) < EloRankThreshold[props.room.metadata.minRank as EloRank]
  ) {
    canJoin = false
    disabledReason = t("room_menu.min_rank_not_reached")
  } else if (
    props.room.metadata?.maxRank != null &&
    user?.elo &&
    EloRankThreshold[getRank(user.elo)] >
      EloRankThreshold[props.room.metadata?.maxRank as EloRank]
  ) {
    canJoin = false
    disabledReason = t("room_menu.max_rank_not_reached")
  } else if (
    props.room.metadata?.gameMode === GameMode.RANKED &&
    (!user || user.level < GADGETS.certificate.levelRequired)
  ) {
    canJoin = false
    disabledReason = t("room_menu.ranked_mode_locked", {
      requiredLevel: GADGETS.certificate.levelRequired
    })
  }
  if (user?.role === Role.ADMIN) {
    canJoin = true
  }

  const title = `${props.room.metadata?.ownerName ? "Owner: " + props.room.metadata?.ownerName : ""}\n${props.room.metadata?.playersInfo?.join("\n")}`
  const [joining, setJoining] = useState<boolean>(false)

  const metadata = props.room.metadata
  const isDailyDuel = metadata?.dailyDuel === true
  // Solo and Duo rooms are named after their game mode, like their lobby header
  // tournament rooms keep their bracket name (Qualification, Finals…)
  const showsModification =
    ((metadata?.gameMode === GameMode.CUSTOM_LOBBY ||
      metadata?.gameMode === GameMode.DOUBLE_UP) &&
      !metadata?.tournamentId) ||
    isDailyDuel
  const modification = getGameModification({
    blessingsEnabled: metadata?.blessingsEnabled ?? false,
    whimsy: metadata?.whimsy ?? false,
    specialGameRule: metadata?.specialGameRule ?? null
  })
  const modificationLabel = metadata?.specialGameRule
    ? t(`scribble.${metadata.specialGameRule}`)
    : t(`game_modification.${modification}`)
  const isTournament = !!metadata?.tournamentId
  // Solo tournaments play Smeargle Pack custom games, Duo ones Double Up
  const isScribbleTournament =
    isTournament && metadata?.gameMode === GameMode.CUSTOM_LOBBY
  const isRainbowFinale = metadata?.rainbowFinale === true
  const isWildCard = metadata?.specialGameRule === SpecialGameRule.WILD_CARD
  const isSoloWishes = metadata?.soloWishes === true
  const isEvent =
    isDailyDuel || isTournament || isRainbowFinale || isWildCard || isSoloWishes
  // the Rainbow Hours finale wears the Scribble tournament's rainbow stripes
  const hasRainbowStripes = isScribbleTournament || isRainbowFinale
  const folderRef = useFolderGlowGeometry<HTMLDivElement>(hasRainbowStripes)

  return (
    <div
      ref={folderRef}
      className={cc("room-folder", {
        "event-folder": isEvent,
        "tournament-folder": isTournament,
        "scribble-tournament-folder": hasRainbowStripes,
        "wild-card-folder": isWildCard,
        "solo-wishes-folder": isSoloWishes
      })}
      title={title}
    >
      <div className="room-folder-header">
        <div className="room-folder-tab">
          {metadata?.gameMode && <GameModeIcon gameMode={metadata.gameMode} />}
        </div>
        <div className="room-mode">
          {showsModification && (
            <img
              alt=""
              aria-hidden="true"
              className="modification-icon"
              src={GameModificationIcon[modification]}
            />
          )}
          <span className="room-name">
            {formatMinMaxRanks(
              metadata?.minRank as EloRank | null,
              metadata?.maxRank as EloRank | null
            ) + " "}
            {showsModification &&
            (isDailyDuel ||
              !hasCustomRoomName(
                metadata?.name,
                metadata?.gameMode,
                modificationLabel
              ))
              ? modificationLabel
              : metadata?.name}
          </span>
          {isDailyDuel && (
            <span className="game-event-tag">
              {t("game_event_tag.DAILY_DUEL")}
            </span>
          )}
        </div>
      </div>
      <div className={cc("room-item my-box", { "daily-duel": isEvent })}>
        {isEvent && !isSoloWishes && (
          <img
            alt=""
            aria-hidden="true"
            className="event-icon"
            src={getEventRoomIcon(metadata ?? {})}
          />
        )}
        <span className="room-info">
          {props.room.clients}/{nbPlayersExpected}
        </span>
        {(metadata?.gameMode === GameMode.CUSTOM_LOBBY ||
          metadata?.gameMode === GameMode.DOUBLE_UP) &&
          metadata?.scribbleExtended && (
            <span className="hp-badge" title={t("player_hp")}>
              150 HP
            </span>
          )}
        {metadata?.passwordProtected && (
          <img
            alt={t("private")}
            title={t("password_protected")}
            className="lock icon"
            src="/assets/ui/lock.svg"
          />
        )}
        {metadata?.minRank && (
          <img
            alt={t("minimum_rank")}
            title={t("minimum_rank") + ": " + t(`elorank.${metadata.minRank}`)}
            className="rank icon"
            src={"/assets/ranks/" + metadata.minRank + ".svg"}
          />
        )}
        {isAdmin && (
          <button
            title={t("delete_room")}
            onClick={() => {
              props.click("delete")
            }}
          >
            X
          </button>
        )}
        <button
          title={disabledReason ?? t("join")}
          disabled={!canJoin || joining}
          className={cc(
            "bubbly",
            joining ? "loading" : "",
            metadata?.passwordProtected ? "orange" : "green"
          )}
          onClick={() => {
            if (canJoin && !joining) {
              props.click("join")
              setJoining(true)
              setTimeout(() => setJoining(false), 3000)
            }
          }}
        >
          {t("join")}
        </button>
      </div>
    </div>
  )
}
