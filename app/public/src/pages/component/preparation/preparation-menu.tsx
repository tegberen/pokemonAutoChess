import firebase from "firebase/compat/app"
import { Fragment, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { MAX_PLAYERS_PER_GAME } from "../../../../../config"
import {
  RAINBOW_FINALE_ROOM_NAME,
  RAINBOW_FINALE_WINNER_BOOSTERS,
  RAINBOW_FINALE_WONDER_PICKS
} from "../../../../../config/game/rainbow-hours"
import { DEFAULT_BOT_DIFFICULTY } from "../../../../../config/game/bots"
import type { IGameUser } from "../../../../../models/colyseus-models/game-user"
import { Role } from "../../../../../types"
import {
  GameMode,
  GameModification,
  getGameModification
} from "../../../../../types/enum/Game"
import { SpecialGameRule } from "../../../../../types/enum/SpecialGameRule"
import { TOURNAMENT_LOBBY_START_DELAY_IN_SECONDS } from "../../../../../core/tournament-swiss"
import { throttle } from "../../../../../utils/function"
import { max } from "../../../../../utils/number"
import { hasModeratorRights } from "../../../../../utils/roles"
import { hasCustomRoomName } from "../../../../../utils/room-name"
import { setTitleNotificationIcon } from "../../../../../utils/window"
import { useAppSelector } from "../../../hooks"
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
import PreparationMenuUser from "./preparation-menu-user"
import "./preparation-menu.css"

const DOUBLE_UP_TEAM_COLOR_COUNT = 4

function DoubleUpTeamName(props: { teamIndex: number }) {
  const { t } = useTranslation()
  // more teams than colors when nobody has a partner yet
  const colorNumber = (props.teamIndex % DOUBLE_UP_TEAM_COLOR_COUNT) + 1
  return (
    <div className="double-up-team-name">
      <span
        className="double-up-team-color"
        style={{ backgroundColor: `var(--color-team${colorNumber})` }}
      />
      {t("team_name", { name: props.teamIndex + 1 })}
    </div>
  )
}

export default function PreparationMenu() {
  const { t } = useTranslation()
  const users: IGameUser[] = useAppSelector((state) => state.preparation.users)
  const user = useAppSelector((state) => state.preparation.user)
  const name: string = useAppSelector((state) => state.preparation.name)
  const ownerId: string = useAppSelector((state) => state.preparation.ownerId)
  const specialGameRule: SpecialGameRule | null = useAppSelector(
    (state) => state.preparation.specialGameRule
  )
  const uid: string = useAppSelector((state) => state.network.uid)
  const isOwner: boolean = useAppSelector(
    (state) => state.preparation.ownerId === state.network.uid
  )

  const gameMode = useAppSelector((state) => state.preparation.gameMode)
  const tournamentTeams = useAppSelector(
    (state) => state.preparation.tournamentTeams
  )
  const isTournamentLobby = tournamentTeams.length > 0
  const isScribbleTournament = isTournamentLobby && specialGameRule != null
  const rollsRandomScribble = useAppSelector(
    (state) => state.preparation.whimsy
  )
  const dailyDuel = useAppSelector((state) => state.preparation.dailyDuel)
  const rainbowFinale = useAppSelector(
    (state) => state.preparation.rainbowFinale
  )
  // the hourly lobbies have fixed settings
  const hourlyWishes = useAppSelector((state) => state.preparation.hourlyWishes)
  const startsByItselfWhenFull = hourlyWishes && gameMode !== GameMode.DOUBLE_UP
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
  ) : hourlyWishes ? (
    <div className="rule-banner event-banner solo-wishes-banner my-box">
      <img
        className="rule-banner-icon"
        src="/assets/ui/game_modes/wishes.png"
        alt=""
        aria-hidden="true"
      />
      <div className="rule-banner-text">
        <h3>{t("game_modification.WISHES")}</h3>
        <p>
          {startsByItselfWhenFull
            ? t("solo_wishes_hint")
            : t("duo_wishes_hint")}
        </p>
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
            src={
              gameMode === GameMode.DOUBLE_UP
                ? "/assets/ui/game_modes/duo_wishes_tournament.webp"
                : "/assets/ui/game_modes/wishes_tournament.webp"
            }
            alt=""
            aria-hidden="true"
          />
          <div className="rule-banner-text">
            <h3>
              {t("game_event_tag.TOURNAMENT")} · {modificationLabel}
            </h3>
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

    </>
  )

  const readyButton = (gameMode === GameMode.CUSTOM_LOBBY || gameMode === GameMode.DOUBLE_UP || !isReady) &&
    !startsByItselfWhenFull &&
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
    !hourlyWishes &&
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
    !hourlyWishes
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
    !startsByItselfWhenFull &&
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
          ? tournamentTeams.map((team, teamIndex) => {
              const seats = team.playersId.map((playerId, i) => {
                const seated = users.find((u) => u.uid === playerId)
                return seated ? (
                  <PreparationMenuUser
                    key={seated.uid}
                    user={seated}
                    isOwner={false}
                    ownerId={ownerId}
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
                <Fragment key={team.playersId.join()}>
                  <DoubleUpTeamName teamIndex={teamIndex} />
                  <div className="double-up-pair paired">{seats}</div>
                </Fragment>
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
              return groups.map((group, teamIndex) => (
                <Fragment key={group.map((u) => u.uid).join("-")}>
                  <DoubleUpTeamName teamIndex={teamIndex} />
                  <div
                    className={`double-up-pair ${group.length === 2 ? "paired" : "unpaired"}`}
                  >
                    {group.map((u) => (
                      <PreparationMenuUser
                        key={u.uid}
                        user={u}
                        isOwner={isOwner}
                        ownerId={ownerId}
                      />
                    ))}
                  </div>
                </Fragment>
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
