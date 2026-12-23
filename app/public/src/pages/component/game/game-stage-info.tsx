import React from "react"
import ReactDOM from "react-dom"
import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import {
  AdditionalPicksStages,
  ArmoryAssistStages,
  GUILD_STAGE,
  GUILD_VISIT_STAGE,
  GuildBountyDetails,
  isGuildBounty,
  ItemCarouselStages,
  MIRROR_WORLD_STAGE,
  PortalCarouselStages,
  RegionDetails,
  SECRET_BAZAAR_STAGE
} from "../../../../../config"
import { isPveStage } from "../../../../../core/guide/guide-stage"
import { PVEStages, resolvePveStage } from "../../../../../models/pve-stages"
import { Emotion } from "../../../../../types"
import { isBlessingSelectionStage } from "../../../../../types/enum/Blessing"
import {
  BattleResult,
  GameMode,
  GamePhaseState
} from "../../../../../types/enum/Game"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { SynergyAssociatedToWeather } from "../../../../../types/enum/Weather"
import { getAvatarSrc, getPortraitSrc } from "../../../../../utils/avatar"
import { min } from "../../../../../utils/number"
import { selectSpectatedPlayer, useAppSelector } from "../../../hooks"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { GameModeIcon } from "../icons/game-mode-icon"
import SynergyIcon from "../icons/synergy-icon"
import PokemonPortrait from "../pokemon-portrait"
import TimerBar, { UnisonMeter } from "./game-timer-bar"
import "./game-stage-info.css"

export default function GameStageInfo() {
  const { t } = useTranslation()
  const phase = useAppSelector((state) => state.game.phase)
  const weather = useAppSelector((state) => state.game.weather)

  const spectatedPlayer = useAppSelector(selectSpectatedPlayer)
  const stageLevel = useAppSelector((state) => state.game.stageLevel)
  const gameMode = useAppSelector((state) => state.game.gameMode)
  const guideSynergy = useAppSelector((state) => state.game.guideSynergy)
  const spectatorCount = useAppSelector((state) => state.game.spectatorCount)
  const finalistIds = useAppSelector((state) => state.game.finalistIds)
  const players = useAppSelector((state) => state.game.players)
  const isFinale = finalistIds.length > 0
  const finalists = players.filter((player) => finalistIds.includes(player.id))

  if (!spectatedPlayer) return null

  /* Guide stages are PVE too, and most of them are not in the vanilla table -
     without this the opponent name renders as the raw "pkm.SLOWKING" key. */
  const isPVE = isPveStage(
    { gameMode, guideSynergy },
    stageLevel
  )
  const name = spectatedPlayer.name
  const title = spectatedPlayer.title
  const avatar = spectatedPlayer.avatar
  const opponentName =
    phase === GamePhaseState.FIGHT ? spectatedPlayer.opponentName : ""
  const opponentAvatar =
    phase === GamePhaseState.FIGHT ? spectatedPlayer.opponentAvatar : ""
  const opponentTitle =
    phase === GamePhaseState.FIGHT ? spectatedPlayer.opponentTitle : ""
  const opponentGuildBounty = isPVE
    ? opponentName.replace(/^item\./, "")
    : ""
  const guildGuardian = isGuildBounty(opponentGuildBounty)
    ? GuildBountyDetails[opponentGuildBounty].pkm
    : null

  return (
    <>
      <div
        id="game-stage-info"
        className={cc("my-container", { finale: isFinale })}
      >
        <div className="stage-information" data-tooltip-id="detail-stage">
          {ReactDOM.createPortal(
            <Tooltip
              id="detail-stage"
              className="custom-theme-tooltip"
              place="bottom"
            >
              <p>
                <span className="help">{t("pve_stages")}:</span>{" "}
                {Object.keys(PVEStages).join(", ")}
              </p>
              <p>
                <span className="help">{t("carousel_stages")}:</span>{" "}
                {ItemCarouselStages.join(", ")}
              </p>
              <p>
                <span className="help">{t("additional_picks")}:</span>{" "}
                {t("stages")} {AdditionalPicksStages.join(t("and"))}
              </p>
              <p>
                <span className="help">{t("unique_picks")}:</span> {t("stages")}{" "}
                {PortalCarouselStages.join(t("and"))}
              </p>
            </Tooltip>,
            document.body
          )}
          <p>
            {isFinale ? t("double_up_finale") : `${t("stage")} ${stageLevel}`}
          </p>
        </div>

        {isFinale && (
          <div className="finale-matchup">
            {finalists.map((finalist, index) => (
              <React.Fragment key={finalist.id}>
                {index === 1 && (
                  <div className="finale-matchup-badge">
                    <img src="/assets/icons/FINALE.svg" alt="" />
                  </div>
                )}
                <div
                  className={cc("finale-finalist", {
                    spectated: finalist.id === spectatedPlayer.id
                  })}
                >
                  <div className="finale-finalist-content">
                    <PokemonPortrait avatar={finalist.avatar} />
                    <p className="player-name">{finalist.name}</p>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        )}

        {opponentName === "" && !isFinale && <StagePath />}

        {!isFinale && (
          <div
            className={cc("players-information", {
              "has-opponent": opponentName != ""
            })}
          >
            <div className="player-information">
              <PokemonPortrait avatar={avatar} />
              {title && <p className="player-title">{t(`title.${title}`)}</p>}
              <p className="player-name">{name}</p>
            </div>
            {opponentName && (
              <>
                <span>vs</span>
                <div className="player-information">
                  <PokemonPortrait avatar={opponentAvatar} />
                  {opponentTitle && (
                    <p className="player-title">
                      {t(`title.${opponentTitle}`)}
                    </p>
                  )}
                  {guildGuardian && (
                    <p className="player-title">{t(`pkm.${guildGuardian}`)}</p>
                  )}
                  <p className="player-name">
                    {isPVE ? t(opponentName as `pkm.${Pkm}`) : opponentName}
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <div className="stage-extras">
          {spectatedPlayer.map && (
            <div className="map-information" data-tooltip-id="detail-map">
              {ReactDOM.createPortal(
                <Tooltip
                  id="detail-map"
                  className="custom-theme-tooltip"
                  place="bottom"
                >
                  <div style={{ display: "flex", alignContent: "center" }}>
                    {RegionDetails[spectatedPlayer.map].synergies.map(
                      (synergy) => (
                        <SynergyIcon
                          type={synergy}
                          key={"map_type_" + synergy}
                        />
                      )
                    )}
                    <p>{t(`map.${spectatedPlayer.map}`)}</p>
                  </div>
                </Tooltip>,
                document.body
              )}
              <img src={`/assets/ui/map.svg`} />
            </div>
          )}

          {opponentName != "" && (
            <div
              className="weather-information"
              data-tooltip-id="detail-weather"
            >
              {ReactDOM.createPortal(
                <Tooltip
                  id="detail-weather"
                  className="custom-theme-tooltip"
                  place="bottom"
                >
                  <span style={{ verticalAlign: "middle" }}>
                    <SynergyIcon
                      type={SynergyAssociatedToWeather.get(weather)!}
                    />
                    {t(`weather.${weather}`)}
                  </span>
                  <p>
                    {addIconsToDescription(t(`weather_description.${weather}`))}
                  </p>
                </Tooltip>,
                document.body
              )}
              <img src={`/assets/icons/weather/${weather.toLowerCase()}.svg`} />
            </div>
          )}

          {gameMode && (
            <div
              className="game-mode-information"
              data-tooltip-id="detail-game-mode"
            >
              {ReactDOM.createPortal(
                <Tooltip
                  id="detail-game-mode"
                  className="custom-theme-tooltip"
                  place="bottom"
                >
                  <p>{t(`game_modes.${gameMode}`)}</p>
                  <p>{t(`game_modes_descriptions.${gameMode}`)}</p>
                </Tooltip>,
                document.body
              )}
              <GameModeIcon gameMode={gameMode} />
            </div>
          )}

          {spectatorCount > 0 && (
            <div
              className="spectators-information"
              data-tooltip-id="detail-spectators"
            >
              {ReactDOM.createPortal(
                <Tooltip
                  id="detail-spectators"
                  className="custom-theme-tooltip"
                  place="bottom"
                >
                  <p>{t("spectators_watching", { count: spectatorCount })}</p>
                </Tooltip>,
                document.body
              )}
              <img src={`/assets/ui/spectate.svg`} />
              <span className="spectators-count">{spectatorCount}</span>
            </div>
          )}
        </div>

        <TimerBar />
        <UnisonMeter />
      </div>
    </>
  )
}

type PathStep = {
  level: number
  icon: string
  title: string
  result?: BattleResult
}

export function StagePath() {
  const { t } = useTranslation()
  const spectatedPlayer = useAppSelector(selectSpectatedPlayer)
  const history = [...(spectatedPlayer?.history ?? [])]
  const phase = useAppSelector((state) => state.game.phase)
  const stageLevel = useAppSelector((state) => state.game.stageLevel)
  const gameMode = useAppSelector((state) => state.game.gameMode)
  const blessingsEnabled = useAppSelector(
    (state) => state.game.blessingsEnabled
  )
  const jirachiWishSelection = useAppSelector(
    (state) => state.game.jirachiWishSelection
  )
  const pveVariantIndexByStage = useAppSelector(
    (state) => state.game.pveVariantIndexByStage
  )
  const isSecretBazaarOpen = useAppSelector(
    (state) => state.game.isSecretBazaarOpen
  )
  const hasGuild = useAppSelector((state) => state.game.hasGuild)
  const hasMirrorWorld = useAppSelector((state) => state.game.hasMirrorWorld)
  const isGuildOpen = useAppSelector((state) => state.game.isGuildOpen)
  const spectatedGuildBounty = useAppSelector((state) =>
    spectatedPlayer
      ? state.game.guildBountyByPlayerId[spectatedPlayer.id]
      : undefined
  )
  const startStage = min(1)(stageLevel - 3)
  let level = startStage
  let path: PathStep[] = []
  let currentLevelPathIndex

  while (level < stageLevel + 5) {
    let record
    if (level < stageLevel && history) {
      const historyIndex = level < 5 ? level - 1 : 5 + level - stageLevel
      if (historyIndex in history) {
        record = history.at(level < 5 ? level - 1 : level - stageLevel)
      }
    }

    if (ItemCarouselStages.includes(level)) {
      path.push({
        level,
        icon: "/assets/ui/carousel.svg",
        title: t("carousel")
      })
      if (level === stageLevel && phase === GamePhaseState.TOWN) {
        currentLevelPathIndex = path.length - 1
      }
    }
    if (level === SECRET_BAZAAR_STAGE && gameMode !== GameMode.GUIDE) {
      path.push({
        level,
        icon: "/assets/ui/secret-bazaar.svg",
        title: t("secret_bazaar.title")
      })
      if (isSecretBazaarOpen) currentLevelPathIndex = path.length - 1
    }
    if (PortalCarouselStages.includes(level)) {
      path.push({
        level,
        icon: "/assets/ui/mythical.svg",
        title: t("unique_pick")
      })
      if (
        level === stageLevel &&
        (phase === GamePhaseState.PICK ||
          (phase === GamePhaseState.TOWN && !isSecretBazaarOpen))
      ) {
        currentLevelPathIndex = path.length - 1
      }
    } else if (AdditionalPicksStages.includes(level)) {
      path.push({
        level,
        icon: "/assets/ui/additional-pick.svg",
        title: t("additional_pick")
      })
      if (level === stageLevel && phase === GamePhaseState.PICK) {
        currentLevelPathIndex = path.length - 1
      }
    }

    // like additional picks, a past Wish or gift leaves the path
    const isChoiceAhead =
      level > stageLevel ||
      (level === stageLevel && phase === GamePhaseState.PICK)
    const addChoiceStep = (icon: string, title: string) => {
      path.push({ level, icon, title })
      if (level === stageLevel && phase === GamePhaseState.PICK) {
        currentLevelPathIndex ??= path.length - 1
      }
    }
    if (
      isChoiceAhead &&
      blessingsEnabled &&
      isBlessingSelectionStage(level, jirachiWishSelection)
    ) {
      addChoiceStep(
        "/assets/ui/game_modes/wishes_icon.svg",
        t("stage_type.wish")
      )
    }
    if (
      isChoiceAhead &&
      gameMode === GameMode.DOUBLE_UP &&
      ArmoryAssistStages.includes(level)
    ) {
      addChoiceStep("/assets/icons/present.svg", t("stage_type.gift"))
    }

    if (hasGuild && level === GUILD_VISIT_STAGE) {
      path.push({
        level,
        icon: getPortraitSrc(PkmIndex[Pkm.WIGGLYTUFF]),
        title: t("guild.title")
      })
      if (isGuildOpen) currentLevelPathIndex = path.length - 1
    }

    const pveStage = PVEStages[level]
    if (hasGuild && level === GUILD_STAGE) {
      const guardian = spectatedGuildBounty
        ? GuildBountyDetails[spectatedGuildBounty].pkm
        : null
      path.push({
        level,
        icon: record?.avatar
          ? getAvatarSrc(record.avatar)
          : guardian
            ? getPortraitSrc(PkmIndex[guardian])
            : "/assets/ui/battle.svg",
        title: spectatedGuildBounty
          ? t(`item.${spectatedGuildBounty}`)
          : t("guild.bounty_fight"),
        result: record?.result
      })
      if (level === stageLevel && currentLevelPathIndex === undefined) {
        currentLevelPathIndex = path.length - 1
      }
    } else if (hasMirrorWorld && level === MIRROR_WORLD_STAGE) {
      path.push({
        level,
        icon: getPortraitSrc(PkmIndex[Pkm.GIRATINA]),
        title: t("mirror_world.title"),
        result: record?.result
      })
      if (level === stageLevel && currentLevelPathIndex === undefined) {
        currentLevelPathIndex = path.length - 1
      }
    } else if (pveStage) {
      const encounter = resolvePveStage(
        pveStage,
        pveVariantIndexByStage[`${level}`] ?? 0
      )
      path.push({
        level,
        icon: record?.avatar
          ? getAvatarSrc(record.avatar)
          : getPortraitSrc(
              PkmIndex[encounter.avatar],
              false,
              encounter.emotion ?? Emotion.NORMAL
            ),
        title: t(record?.name ?? encounter.name),
        result: record?.result
      })
      if (level === stageLevel && currentLevelPathIndex === undefined) {
        currentLevelPathIndex = path.length - 1
      }
    } else {
      path.push({
        level,
        icon: record?.avatar
          ? getAvatarSrc(record.avatar)
          : "/assets/ui/battle.svg",
        title: record?.name ?? t("fight"),
        result: record?.result
      })
      if (level === stageLevel && currentLevelPathIndex === undefined) {
        currentLevelPathIndex = path.length - 1
      }
    }

    level++
  }

  const startIndex = min(0)(currentLevelPathIndex - 3)
  path = path.slice(startIndex, startIndex + 7)
  currentLevelPathIndex -= startIndex

  return (
    <div className="game-stage-path">
      {path.map((step, i) => (
        <React.Fragment key={"stage-path-" + i}>
          <div
            className={cc("stage-path", {
              current: currentLevelPathIndex === i,
              defeat: step.result === BattleResult.DEFEAT,
              victory: step.result === BattleResult.WIN,
              draw: step.result === BattleResult.DRAW
            })}
            data-tooltip-id={"stage-path-" + i}
          >
            {ReactDOM.createPortal(
              <Tooltip
                id={"stage-path-" + i}
                className="custom-theme-tooltip"
                place="bottom"
              >
                {step.title}
              </Tooltip>,
              document.body
            )}
            <img src={step.icon}></img>
          </div>
          {i < path.length - 1 && <span>―</span>}
        </React.Fragment>
      ))}
    </div>
  )
}
