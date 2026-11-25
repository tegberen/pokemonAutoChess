import firebase from "firebase/compat/app"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import {
  EloRankThreshold,
  MAX_PLAYERS_PER_GAME
} from "../../../../../config"
import {
  RAINBOW_FINALE_ROOM_NAME,
  RAINBOW_FINALE_WINNER_BOOSTERS,
  RAINBOW_FINALE_WONDER_PICKS
} from "../../../../../config/game/rainbow-hours"
import { DEFAULT_BOT_DIFFICULTY } from "../../../../../config/game/bots"
import { WILD_CARD_ROOM_NAME } from "../../../../../config/game/wild-card"
import type { IGameUser } from "../../../../../models/colyseus-models/game-user"
import { Role } from "../../../../../types"
import { EloRank } from "../../../../../types/enum/EloRank"
import {
  GameMode,
  GameModification,
  getGameModification
} from "../../../../../types/enum/Game"
import { SpecialGameRule } from "../../../../../types/enum/SpecialGameRule"
import { TOURNAMENT_LOBBY_START_DELAY_IN_SECONDS } from "../../../../../core/tournament-swiss"
import { formatMinMaxRanks } from "../../../../../utils/elo"
import { throttle } from "../../../../../utils/function"
import { max } from "../../../../../utils/number"
import { hasModeratorRights } from "../../../../../utils/roles"
import { hasCustomRoomName } from "../../../../../utils/room-name"
import { setTitleNotificationIcon } from "../../../../../utils/window"
import { useAppSelector } from "../../../hooks"
import { usePreference } from "../../../preferences"
import {
  addBot,
  gameStartRequest,
  rooms,
  setGameModification,
  toggleReady
} from "../../../network"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { GameModeIcon } from "../icons/game-mode-icon"
import {
  GameModificationBanner,
  GameModificationIcon,
  useGameModificationLabel
} from "./game-modification-banner"
import { WILD_CARD_MASCOT } from "../room-menu/daily-events"
import PreparationMenuUser from "./preparation-menu-user"
import "./preparation-menu.css"

export default function PreparationMenu() {
  const { t } = useTranslation()
  const [hideElo] = usePreference("hideElo")
  const users: IGameUser[] = useAppSelector((state) => state.preparation.users)
  const user = useAppSelector((state) => state.preparation.user)
  const name: string = useAppSelector((state) => state.preparation.name)
  const ownerId: string = useAppSelector((state) => state.preparation.ownerId)
  const noElo: boolean = useAppSelector((state) => state.preparation.noElo)
  const specialGameRule: SpecialGameRule | null = useAppSelector(
    (state) => state.preparation.specialGameRule
  )
  const minRank = useAppSelector((state) => state.preparation.minRank)
  const maxRank = useAppSelector((state) => state.preparation.maxRank)
  const uid: string = useAppSelector((state) => state.network.uid)
  const isOwner: boolean = useAppSelector(
    (state) => state.preparation.ownerId === state.network.uid
  )

  const gameMode = useAppSelector((state) => state.preparation.gameMode)
  const tournamentTeams = useAppSelector(
    (state) => state.preparation.tournamentTeams
  )
  const isTournamentLobby = tournamentTeams.length > 0
  // Solo tournaments play Smeargle Pack custom games, Duo ones Double Up
  const isScribbleTournament =
    isTournamentLobby && gameMode === GameMode.CUSTOM_LOBBY
  const rollsRandomScribble = useAppSelector(
    (state) => state.preparation.whimsy
  )
  const dailyDuel = useAppSelector((state) => state.preparation.dailyDuel)
  const rainbowFinale = useAppSelector(
    (state) => state.preparation.rainbowFinale
  )
  // the hourly lobby has fixed settings and starts on the full hour by itself
  const soloWishes = useAppSelector((state) => state.preparation.soloWishes)
  const blessingsEnabled = useAppSelector(
    (state) => state.preparation.blessingsEnabled
  )

  const modification = getGameModification({
    blessingsEnabled,
    whimsy: rollsRandomScribble,
    specialGameRule
  })
  const modificationLabel = useGameModificationLabel(
    modification,
    specialGameRule
  )

  const isReady = users.find((user) => user.uid === uid)?.ready
  const nbUsersReady = users.filter((user) => user.ready).length
  const allUsersReady = users.every((user) => user.ready) && nbUsersReady > 1

  const isAdmin = user?.role === Role.ADMIN

  const nbExpectedPlayers = useAppSelector((state) =>
    state.preparation.whitelist && state.preparation.whitelist.length > 0
      ? max(MAX_PLAYERS_PER_GAME)(state.preparation.whitelist.length)
      : MAX_PLAYERS_PER_GAME
  )

  useEffect(() => {
    if (allUsersReady) {
      setTitleNotificationIcon("🟢")
    } else if (nbUsersReady === 0) {
      setTitleNotificationIcon("🔴")
    } else if (nbUsersReady === users.length - 1) {
      setTitleNotificationIcon("🟡")
    } else {
      setTitleNotificationIcon("🟠")
    }
  }, [nbUsersReady, users.length, allUsersReady])

  const humans = users.filter((u) => !u.isBot)
  const isEligibleForELO = gameMode === GameMode.RANKED
  const averageElo =
    humans.length > 0
      ? Math.round(humans.reduce((acc, u) => acc + u.elo, 0) / humans.length)
      : 0

  const startGame = throttle(async function startGame() {
    if (rooms.preparation) {
      const token = await firebase.auth().currentUser?.getIdToken()
      if (token) {
        gameStartRequest(token)
      }
    }
  }, 1000)

  const headerMessage = rainbowFinale ? (
    <div className="rule-banner event-banner scribble-tournament-banner my-box">
      <img
        className="rule-banner-icon"
        src="/assets/ui/game_modes/solo_scribble_smack.png"
        alt=""
        aria-hidden="true"
      />
      <div className="rule-banner-text">
        <h3>{RAINBOW_FINALE_ROOM_NAME}</h3>
        <p className="rainbow-finale-rewards">
          {t("rainbow_hours.everyone_gets", {
            count: RAINBOW_FINALE_WONDER_PICKS
          })}{" "}
          <img
            className="wonder-pick"
            src="/assets/ui/pokecard.png"
            alt=""
          />{" "}
          {t("rainbow_hours.wonder_pick")},{" "}
          {t("rainbow_hours.winner_gets", {
            count: RAINBOW_FINALE_WINNER_BOOSTERS
          })}{" "}
          <img className="booster" src="/assets/ui/booster.png" alt="" />{" "}
          {t("rainbow_hours.booster")}.
        </p>
      </div>
    </div>
  ) : specialGameRule === SpecialGameRule.WILD_CARD ? (
    <div className="rule-banner event-banner wild-card-banner my-box">
      <img
        className="rule-banner-icon"
        src={WILD_CARD_MASCOT}
        width={64}
        height={64}
        alt=""
        aria-hidden="true"
      />
      <div className="rule-banner-text">
        <h3>{WILD_CARD_ROOM_NAME}</h3>
        <p>{t("scribble_description.WILD_CARD")}</p>
      </div>
    </div>
  ) : soloWishes ? (
    <div className="rule-banner event-banner solo-wishes-banner my-box">
      <img
        className="rule-banner-icon"
        src="/assets/ui/game_modes/wishes.png"
        alt=""
        aria-hidden="true"
      />
      <div className="rule-banner-text">
        <h3>{t("game_modification.WISHES")}</h3>
        <p>{t("solo_wishes_hint")}</p>
      </div>
    </div>
  ) : dailyDuel ? (
    <div className="rule-banner event-banner my-box">
      <img
        className="rule-banner-icon"
        src="/assets/ui/game_modes/solo_wishes_daily_duel.webp"
        alt=""
        aria-hidden="true"
      />
      <div className="rule-banner-text">
        <h3>{t("game_event_tag.DAILY_DUEL")}</h3>
        <p>{t("daily_duel_hint")}</p>
      </div>
    </div>
  ) : (
    <>
      {isTournamentLobby && !isScribbleTournament && (
        <div className="rule-banner event-banner tournament-banner my-box">
          <img
            className="rule-banner-icon"
            src="/assets/ui/game_modes/duo_classic_tournament.webp"
            alt=""
            aria-hidden="true"
          />
          <div className="rule-banner-text">
            <h3>{t("game_event_tag.TOURNAMENT")}</h3>
            <p>
              {t("tournament.lobby_hint", {
                players: nbExpectedPlayers,
                minutes: TOURNAMENT_LOBBY_START_DELAY_IN_SECONDS / 60
              })}
            </p>
          </div>
        </div>
      )}

      {isScribbleTournament && specialGameRule && (
        <div className="rule-banner event-banner scribble-tournament-banner my-box">
          <img
            className="rule-banner-icon"
            src="/assets/ui/game_modes/solo_scribble_tournament.webp"
            alt=""
            aria-hidden="true"
          />
          <div className="rule-banner-text">
            <h3>
              {t("game_event_tag.TOURNAMENT")} ·{" "}
              {t(`scribble.${specialGameRule}`)}
            </h3>
            <p>
              {addIconsToDescription(
                t(`scribble_description.${specialGameRule}`, {
                  type: "(random Synergy)",
                  gold: "12, 18 or 24"
                })
              )}
            </p>
            <p>
              {t("tournament.lobby_hint_solo", {
                players: nbExpectedPlayers,
                minutes: TOURNAMENT_LOBBY_START_DELAY_IN_SECONDS / 60
              })}
            </p>
          </div>
        </div>
      )}

      {gameMode === GameMode.RANKED && (
        <p>
          <GameModeIcon gameMode={gameMode} />
          {t("ranked_game_hint")}
        </p>
      )}

      {!isTournamentLobby && (
        <GameModificationBanner
          modification={modification}
          specialGameRule={specialGameRule}
        />
      )}

      {gameMode === GameMode.CLASSIC && (
        <p>
          <GameModeIcon gameMode={gameMode} />
          {t("classic_hint")}
        </p>
      )}

      {noElo !== true &&
        (isEligibleForELO ? (
          <p>
            {t("eligible_elo_hint")}{" "}
            {!hideElo && `${t("average_elo")}: ${averageElo} ; `}
            {t("GLHF")}
            {" !"}
          </p>
        ) : users.length > 1 ? (
          <p>{t("not_eligible_elo_hint")}</p>
        ) : null)}

    </>
  )

  const readyButton = (gameMode === GameMode.CUSTOM_LOBBY || gameMode === GameMode.DOUBLE_UP || !isReady) &&
    !soloWishes &&
    users.length > 0 && (
      <button
        className={cc("bubbly", "ready-button", isReady ? "green" : "orange")}
        onClick={() => {
          toggleReady(!isReady)
        }}
      >
        {t("ready")} {isReady ? "✔" : "?"}
      </button>
    )

  const addBotButton = process.env.MODE === "dev" &&
    !isTournamentLobby &&
    !soloWishes &&
    (isOwner || isAdmin) &&
    users.length < MAX_PLAYERS_PER_GAME && (
      <button
        className="bubbly blue"
        onClick={() => addBot(DEFAULT_BOT_DIFFICULTY)}
      >
        {t("add_bot")}
      </button>
    )

  // one click from the lobby, since picking a mode is the most common setup step
  const canPickModification =
    (isOwner || hasModeratorRights(user?.role)) &&
    (gameMode === GameMode.CUSTOM_LOBBY || gameMode === GameMode.DOUBLE_UP) &&
    !isTournamentLobby &&
    !soloWishes
  const modificationSwitch = canPickModification && (
    <div className="modification-switch" role="radiogroup">
      {Object.values(GameModification).map((option) => (
        <button
          key={option}
          role="radio"
          aria-checked={modification === option}
          className={cc({ chosen: modification === option })}
          onClick={() => {
            if (modification !== option) setGameModification(option)
          }}
        >
          <img src={GameModificationIcon[option]} alt="" aria-hidden="true" />
          {t(`game_modification.${option}`)}
        </button>
      ))}
    </div>
  )

  const startGameButton = !isTournamentLobby &&
    !soloWishes &&
    (isOwner || isAdmin) && (
    <button
      className={cc("bubbly", {
        green: allUsersReady,
        orange: !allUsersReady
      })}
      onClick={startGame}
      data-tooltip-id={"start-game"}
    >
      {t("start_game")}
    </button>
  )

  return (
    <div
      className={cc("preparation-menu my-container is-centered custom-bg", {
        "daily-duel": dailyDuel,
        tournament: isTournamentLobby && !isScribbleTournament,
        "scribble-tournament": isScribbleTournament || rainbowFinale
      })}
    >
      <header>
        <h1 title={name}>
          <img
            alt=""
            aria-hidden="true"
            className="preparation-header-icon"
            src={GameModificationIcon[modification]}
          />
          {formatMinMaxRanks(minRank, maxRank)}{" "}
          {hasCustomRoomName(name, gameMode, modificationLabel)
            ? name
            : modificationLabel}
          :{" "}
          {users.length}/{nbExpectedPlayers}
          <span className="mode-tag">
            {gameMode === GameMode.DOUBLE_UP
              ? t("new_game_duo")
              : t("new_game_solo")}
          </span>
        </h1>
        {headerMessage}
      </header>

      <div className={`preparation-menu-users${gameMode === GameMode.DOUBLE_UP ? " double-up" : ""}`}>
        {isTournamentLobby
          ? tournamentTeams.map((team, colorIndex) => {
              const seats = team.playersId.map((playerId, i) => {
                const seated = users.find((u) => u.uid === playerId)
                return seated ? (
                  <PreparationMenuUser
                    key={seated.uid}
                    user={seated}
                    isOwner={false}
                    ownerId={ownerId}
                    colorIndex={
                      gameMode === GameMode.DOUBLE_UP ? colorIndex : undefined
                    }
                  />
                ) : (
                  <div
                    key={playerId}
                    className="my-box preparation-menu-user missing"
                  >
                    <span className="missing-name">
                      {team.playersName[i]}
                    </span>
                  </div>
                )
              })
              // a Solo tournament seats its players one by one, unpaired
              return gameMode === GameMode.DOUBLE_UP ? (
                <div
                  key={team.playersId.join()}
                  className="double-up-pair paired"
                >
                  {seats}
                </div>
              ) : (
                seats
              )
            })
          : gameMode === GameMode.DOUBLE_UP
          ? (() => {
              const paired: Set<string> = new Set()
              const groups: IGameUser[][] = []
              users.forEach((u) => {
                if (paired.has(u.uid)) return
                const partner = users.find(
                  (p) =>
                    p.uid === u.doubleUpPartnerId &&
                    u.doubleUpPartnerId !== "" &&
                    p.doubleUpPartnerId === u.uid &&
                    !paired.has(p.uid)  // add this check
                )
                if (partner) {
                  groups.push([u, partner])
                  paired.add(u.uid)
                  paired.add(partner.uid)
                } else {
                  groups.push([u])
                }
              })
              return groups.map((group, colorIndex) => (
                <div
                  key={group.map((u) => u.uid).join("-")}
                  className={`double-up-pair ${group.length === 2 ? "paired" : "unpaired"}`}
                >
                  {group.map((u) => (
                    <PreparationMenuUser
                      key={u.uid}
                      user={u}
                      isOwner={isOwner}
                      ownerId={ownerId}
                      colorIndex={colorIndex}
                    />
                  ))}
                </div>
              ))
            })()
          : users.map((u) => (
              <PreparationMenuUser
                key={u.uid}
                user={u}
                isOwner={isOwner}
                ownerId={ownerId}
              />
            ))}
      </div>

      <div className="actions">
        <div className="actions-bar">
          {modificationSwitch}
          <div className="spacer" />
          {addBotButton}
          {readyButton}
          {startGameButton}
        </div>
      </div>
    </div>
  )
}

export function RankSelect(props: {
  label: string
  value: EloRank
  onChange: (rank: EloRank) => void
}) {
  const { t } = useTranslation()
  return (
    <label>
      {props.label}
      <select
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as EloRank)}
        style={{ marginLeft: "0.5em" }}
      >
        {Object.values(EloRank).map((rank) => (
          <option key={rank} value={rank}>
            {t(`elorank.${rank}`)} ({EloRankThreshold[rank]})
          </option>
        ))}
      </select>
    </label>
  )
}
