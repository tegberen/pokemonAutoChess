import React from "react"
import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import { getRankLabel } from "../../../../../../app/types/strings/Strings"
import { ExpPlace, SynergyTiersThresholds } from "../../../../../config"
import type { IAfterGamePlayer } from "../../../../../types"
import { GameMode } from "../../../../../types/enum/Game"
import type { Synergy } from "../../../../../types/enum/Synergy"
import { BundleDetailTooltip } from "../../../game/components/bundle-detail"
import { ItemDetailTooltip } from "../../../game/components/item-detail"
import { useAppSelector } from "../../../hooks"
import { usePreference } from "../../../preferences"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import { GuideNotes } from "../guide/guide-notes"
import { GameModeIcon } from "../icons/game-mode-icon"
import SynergyIcon from "../icons/synergy-icon"
import { Avatar } from "../profile/avatar"
import { DuoEloBadge } from "../profile/duo-elo-badge"
import { VICTORY_ROAD_ICON } from "../room-menu/daily-events"
import { WISH_CARD_TOOLTIP_ID, WishCardTooltip } from "../season/wish-tile"
import { BlessingIcon } from "../synergy/blessing-tooltip-card"
import { NewWishes } from "./new-wishes"
import Team from "./team"
import "./after-menu.css"

export default function AfterMenu() {
  const { t } = useTranslation()
  const players = useAppSelector((state) => state.after.players)
    .slice()
    .sort((a, b) => a.rank - b.rank)

  const eligibleToXP = useAppSelector((state) => state.after.eligibleToXP)
  const gameMode = useAppSelector((state) => state.after.gameMode)
  const isGuide = gameMode === GameMode.GUIDE
  const guideSynergy = useAppSelector((state) => state.after.guideSynergy)
  const victoryRoadPoints = useAppSelector(
    (state) => state.after.victoryRoadPoints
  )
  const victoryRoadPointsChange = useAppSelector(
    (state) => state.after.victoryRoadPointsChange
  )
  const duoElo = useAppSelector((state) => state.after.duoElo)
  const duoEloChange = useAppSelector((state) => state.after.duoEloChange)
  const [hideEloNumbers] = usePreference("hideEloNumbers")
  const newWishes = useAppSelector((state) => state.after.newWishes)
  const currentPlayerId: string = useAppSelector((state) => state.network.uid)
  const currentPlayer = players.find((p) => p.id === currentPlayerId)
  const playerRank = currentPlayer ? currentPlayer.rank : null
  const hasWishes = players.some((player) => player.wishes.length > 0)
  const hasBundles = players.some((player) => player.bundles.length > 0)

  return (
    <div className="after-menu">
      <div className="my-container is-centered">
        {playerRank && (
          <>
            {/* a guide is solo, so its rank 1 is a formality rather than a
                placing, and a medal would be claiming something unearned */}
            <div className={cc("player-rank", { lesson: isGuide })}>
              {!isGuide && playerRank <= 3 && (
                <img src={`/assets/ui/rank${playerRank}.png`} alt="" />
              )}
              <span>
                {isGuide ? t("guide.lesson_finished") : getRankLabel(playerRank)}
              </span>
            </div>
            <p className={cc("gamemode", { lesson: isGuide })}>
              {isGuide && guideSynergy ? (
                <>
                  <SynergyIcon type={guideSynergy} size="1.6em" />
                  {t(`synergy.${guideSynergy}`)}
                </>
              ) : (
                <>
                  <GameModeIcon gameMode={gameMode} />
                  {t(`game_modes.${gameMode}`)}
                </>
              )}
            </p>
            {isGuide && guideSynergy && <GuideNotes synergy={guideSynergy} />}
            <div className="player-gains">
              {eligibleToXP && (
                <p className="player-exp">EXP + {ExpPlace[playerRank - 1]}</p>
              )}
              {victoryRoadPoints >= 0 && (
                <p className="player-victory-road-points">
                  <img src={VICTORY_ROAD_ICON} width={24} height={24} alt="" />
                  {t("victory_road.points", { points: victoryRoadPoints })} (
                  {victoryRoadPointsChange > 0 && "+"}
                  {victoryRoadPointsChange})
                </p>
              )}
              {duoElo >= 0 && (
                <p className="player-duo-elo">
                  <DuoEloBadge elo={duoElo} />
                  {hideEloNumbers
                    ? t("elo")
                    : `${duoElo} ${t("elo")} (${duoEloChange > 0 ? "+" : ""}${duoEloChange})`}
                </p>
              )}
            </div>
            {newWishes.length > 0 && <NewWishes wishes={newWishes} />}
          </>
        )}

        {!isGuide && (
          <table>
            <thead>
              <tr>
                <th>{t("rank")}</th>
                <th>{t("player")}</th>
                <th>{t("stats")}</th>
                <th>{t("team")}</th>
                {hasWishes && <th>{t("blessings")}</th>}
                {hasBundles && <th>{t("bundles")}</th>}
                <th>{t("synergies")}</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player, index) => {
                // partners share their rank and sit next to each other
                const startsNextTeam =
                  gameMode === GameMode.DOUBLE_UP &&
                  index > 0 &&
                  players[index - 1].rank !== player.rank
                return (
                  <tr
                    key={player.id}
                    className={cc({ "next-team": startsNextTeam })}
                  >
                    <td>{player.rank}</td>
                    <td>
                      <Avatar
                        avatar={player.avatar}
                        name={player.name}
                        title={player.title}
                        role={player.role}
                      />
                    </td>
                    <td data-tooltip-id={`stats-tooltip-${player.id}`}>
                      <p title={t("game_stats.total_money_earned")}>
                        <img
                          src="assets/icons/money_total.svg"
                          alt="$"
                          style={{ width: "24px", height: "24px" }}
                        />{" "}
                        {player.gameStats.totalMoneyEarned}
                      </p>
                      <p title={t("game_stats.total_player_damage_dealt")}>
                        <img
                          src="assets/icons/ATK.png"
                          alt="✊"
                          style={{ width: "24px", height: "24px" }}
                        />
                        {player.gameStats.totalPlayerDamageDealt}
                      </p>
                      <p title={t("game_stats.total_reroll_count")}>
                        <img
                          src="assets/ui/refresh.svg"
                          alt="↻"
                          style={{ width: "24px", height: "24px" }}
                        />{" "}
                        {player.gameStats.rerollCount}
                      </p>
                      <Tooltip
                        id={`stats-tooltip-${player.id}`}
                        className="custom-theme-tooltip"
                        place="right"
                      >
                        <PlayerStatsTooltip player={player} />
                      </Tooltip>
                    </td>
                    <td>
                      <Team team={player.pokemons} />
                    </td>
                    {hasWishes && (
                      <td>
                        <div className="player-wishes">
                          {[...player.wishes].map((wish, i) => (
                            <BlessingIcon
                              key={i}
                              blessing={wish}
                              tooltipId={WISH_CARD_TOOLTIP_ID}
                            />
                          ))}
                        </div>
                      </td>
                    )}
                    {hasBundles && (
                      <td>
                        <div className="player-bundles">
                          {[...player.bundles].map((bundle) => (
                            <img
                              key={bundle}
                              src={`/assets/item/${bundle}.png`}
                              alt=""
                              data-tooltip-id="bundle-detail-tooltip"
                              data-tooltip-content={bundle}
                            />
                          ))}
                        </div>
                      </td>
                    )}
                    <td>
                      <ul className="player-team-synergies">
                        {player.synergies.filter(isActive).map((s) => (
                          <React.Fragment key={s.name}>
                            <SynergyIcon type={s.name} />
                            <span>{s.value}</span>
                          </React.Fragment>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <GamePokemonDetailTooltip origin="after" />
      <ItemDetailTooltip />
      <WishCardTooltip />
      <BundleDetailTooltip />
    </div>
  )
}

function isActive(s: { name: Synergy; value: number }) {
  return s.value >= SynergyTiersThresholds[s.name][0]
}

function PlayerStatsTooltip({ player }: { player: IAfterGamePlayer }) {
  const { t } = useTranslation()
  const gameStats = [
    {
      icon: "assets/icons/money_total.svg",
      label: t("game_stats.total_money_earned"),
      value: player.gameStats.totalMoneyEarned
    },
    {
      icon: "assets/icons/ATK.png",
      label: t("game_stats.total_player_damage_dealt"),
      value: player.gameStats.totalPlayerDamageDealt
    },
    {
      icon: "assets/ui/refresh.svg",
      label: t("game_stats.total_reroll_count"),
      value: player.gameStats.rerollCount
    },
    {
      icon: "assets/icons/HP.png",
      label: t("game_stats.maxHP"),
      value: player.gameStats.maxHP
    },
    {
      icon: "assets/icons/ATK.png",
      label: t("game_stats.maxAttack"),
      value: player.gameStats.maxAttack
    },
    {
      icon: "assets/icons/DEF.png",
      label: t("game_stats.maxDefense"),
      value: player.gameStats.maxDefense
    },
    {
      icon: "assets/icons/SPE_DEF.png",
      label: t("game_stats.maxSpecialDefense"),
      value: player.gameStats.maxSpecialDefense
    },
    {
      icon: "assets/icons/AP.png",
      label: t("game_stats.maxAP"),
      value: player.gameStats.maxAP
    },
    {
      icon: "assets/icons/SPEED.png",
      label: t("game_stats.maxSpeed"),
      value: player.gameStats.maxSpeed
    },
    {
      icon: "assets/icons/ATK.png",
      label: t("game_stats.maxPhysicalDamage"),
      value: player.gameStats.maxPhysicalDamage
    },
    {
      icon: "assets/icons/AP.png",
      label: t("game_stats.maxSpecialDamage"),
      value: player.gameStats.maxSpecialDamage
    },
    {
      icon: "assets/icons/CRIT_POWER.png",
      label: t("game_stats.maxTrueDamage"),
      value: player.gameStats.maxTrueDamage
    },
    {
      icon: "assets/icons/SHIELD.png",
      label: t("game_stats.maxShield"),
      value: player.gameStats.maxShield
    },
    {
      icon: "assets/icons/HP.png",
      label: t("game_stats.maxHeal"),
      value: player.gameStats.maxHeal
    },
    {
      icon: "assets/ui/star.svg",
      label: t("game_stats.maxWinStreak"),
      value: player.gameStats.maxWinStreak
    },
    {
      icon: "assets/icons/DITTO.png",
      label: t("game_stats.dittosUsed"),
      value: player.gameStats.dittosUsed
    }
  ]

  return (
    <div className="player-stats-tooltip">
      <dl>
        {gameStats.map(({ icon, label, value }) => (
          <React.Fragment key={label}>
            <dt>
              <img src={icon} alt="" />
              {addIconsToDescription(label)}
            </dt>
            <dd>{value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  )
}
