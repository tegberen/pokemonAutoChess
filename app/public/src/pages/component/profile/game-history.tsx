import type { ArraySchema } from "@colyseus/schema"
import type React from "react"
import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Tooltip } from "react-tooltip"
import { AutoSizer } from "react-virtualized-auto-sizer"
import { List, useDynamicRowHeight } from "react-window"
import { SynergyTiersThresholds } from "../../../../../config"
import { Blessings } from "../../../../../config/game/blessings"
import { WILD_CARD_ROOM_NAME } from "../../../../../config/game/wild-card"
import type {
  IGameRecord,
  IPokemonRecord
} from "../../../../../models/colyseus-models/game-record"
import {
  computeSynergies,
  sortSynergiesForDisplay
} from "../../../../../models/colyseus-models/synergies"
import PokemonFactory from "../../../../../models/pokemon-factory"
import type { ArmoryOptions } from "../../../../../types/enum/ArmoryOptions"
import type { Blessing } from "../../../../../types/enum/Blessing"
import { SpecialGameRule } from "../../../../../types/enum/SpecialGameRule"
import type { Synergy } from "../../../../../types/enum/Synergy"
import { BundleDetailTooltip } from "../../../game/components/bundle-detail"
import { ItemDetailTooltip } from "../../../game/components/item-detail"
import { addIconsToDescription } from "../../utils/descriptions"
import { formatDate } from "../../utils/date"
import { cc } from "../../utils/jsx"
import Team from "../after/team"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import { GameModeIcon } from "../icons/game-mode-icon"
import { GameModificationIcon } from "../preparation/game-modification-banner"
import { GameMode, getGameModification } from "../../../../../types/enum/Game"
import SynergyIcon from "../icons/synergy-icon"
import {
  BlessingIcon,
  BlessingTooltipCard
} from "../synergy/blessing-tooltip-card"
import { BlessingDescription } from "../synergy/blessing-description"
import "./game-history.css"

const ROW_HEIGHT = 72

export default function GameHistory(props: {
  uid: string
  onUpdate?: (history: IGameRecord[]) => void
}) {
  const { t } = useTranslation()
  const [gameHistory, setGameHistory] = useState<IGameRecord[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [hasMore, setHasMore] = useState<boolean>(true)

  useEffect(() => {
    if (props.onUpdate) {
      props.onUpdate(gameHistory)
    }
  }, [gameHistory, props.onUpdate])

  const pageSize = 10
  const loadHistory = async (uid: string, page: number) => {
    try {
      setLoading(true)

      const response = await fetch(
        `/game-history/${uid}?page=${page}&t=${Date.now()}`
      )
      const data: IGameRecord[] = await response.json()
      if (props.uid !== uid) return // ignore response if uid changed in the meantime

      if (data.length < pageSize) {
        setHasMore(false) // No more data to load
      }

      setGameHistory((prevHistory) => [
        ...prevHistory,
        ...data.filter(
          (h) => prevHistory.some((p) => p.time == h.time) == false
        )
      ])
    } catch (error) {
      console.error("Failed to load history:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadMore = async () => {
    if (loading || !hasMore) return
    const skip = gameHistory.length
    const page = Math.floor(skip / pageSize + 1)
    loadHistory(props.uid, page)
  }

  useEffect(() => {
    // reset history on uid change
    setGameHistory([])
    setHasMore(true)
    loadHistory(props.uid, 1) // load last 10 games history
  }, [props.uid])

  const dynamicRowHeight = useDynamicRowHeight({
    defaultRowHeight: ROW_HEIGHT,
    key: gameHistory.length
  })

  // Trigger loadMore when user scrolls near the end
  const handleRowsRendered = useCallback(
    (
      _visibleRows: { startIndex: number; stopIndex: number },
      allRows: { startIndex: number; stopIndex: number }
    ) => {
      if (hasMore && !loading && allRows.stopIndex >= gameHistory.length - 3) {
        loadMore()
      }
    },
    [hasMore, loading, gameHistory.length]
  )

  return (
    <article className="game-history-list">
      <h2>{t("game_history")}</h2>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        {(!gameHistory || gameHistory.length === 0) && (
          <p>{t("no_history_found")}</p>
        )}
        {gameHistory && gameHistory.length > 0 && (
          <AutoSizer
            renderProp={({ height, width }) => {
              if (height === undefined || width === undefined) return null
              return (
                <List<HistoryRowData>
                  style={{ height, width }}
                  rowCount={gameHistory.length}
                  rowHeight={dynamicRowHeight}
                  rowComponent={GameHistoryRow}
                  rowProps={{
                    gameHistory
                  }}
                  onRowsRendered={handleRowsRendered}
                />
              )
            }}
          />
        )}
      </div>
      <GamePokemonDetailTooltip origin="history" />
      <ItemDetailTooltip />
      <ProfileBlessingTooltip />
      <BundleDetailTooltip />
    </article>
  )
}

type HistoryRowData = {
  gameHistory: IGameRecord[]
}

function GameHistoryRow({
  index,
  style,
  gameHistory
}: {
  ariaAttributes: object
  index: number
  style: React.CSSProperties
} & HistoryRowData): React.ReactElement | null {
  const r = gameHistory[index]
  const { t } = useTranslation()
  // Wishes games are recognised by the Wishes picked, since records do not
  // keep the room's settings; the rule was only stored from this update on
  const modification = getGameModification({
    blessingsEnabled: (r.blessings?.length ?? 0) > 0,
    whimsy: r.whimsy ?? false,
    specialGameRule: r.specialGameRule || null
  })
  const modificationLabel = r.specialGameRule
    ? t(`scribble.${r.specialGameRule}`)
    : t(`game_modification.${modification}`)
  const eventTag = r.dailyDuel
    ? t("game_event_tag.DAILY_DUEL")
    : r.tournament
      ? t("game_event_tag.TOURNAMENT")
      : r.rainbowFinale
        ? t("rainbow_hours.title")
        : r.specialGameRule === SpecialGameRule.WILD_CARD
          ? WILD_CARD_ROOM_NAME
          : null
  // Solo tournaments play Smeargle Pack custom games, Duo ones Double Up
  const isScribbleTournament =
    r.tournament === true && r.gameMode === GameMode.CUSTOM_LOBBY

  return (
    <div style={style}>
      <div
        className={cc("my-box game-history", {
          "event-game": eventTag !== null,
          "tournament-game": r.tournament ?? false,
          "scribble-tournament-game": isScribbleTournament,
          "rainbow-finale-game": r.rainbowFinale ?? false,
          "wild-card-game": r.specialGameRule === SpecialGameRule.WILD_CARD
        })}
      >
        <div className="game-meta">
          <span className="result">
            <span className="top">
              {t("top")} {r.rank}
            </span>
          </span>
          <span className="game-tags">
            <GameModeIcon gameMode={r.gameMode} />
            <span className="game-modification" title={modificationLabel}>
              ·
              <img
                src={GameModificationIcon[modification]}
                alt=""
                aria-hidden="true"
              />
              {modificationLabel}
            </span>
          </span>
          <p className="date">{formatDate(r.time)}</p>
        </div>
        <ul className="synergies">
          {getTopSynergies(r.pokemons).map(([type, value]) => (
            <li key={r.time + type}>
              <SynergyIcon type={type} />
              <span>{value}</span>
            </li>
          ))}
        </ul>
        <Team
          team={r.pokemons}
          afterTeam={
            hasDoubleUpGifts(r) ? <DoubleUpGifts record={r} /> : undefined
          }
        />
        <div className="player-items">
          {r.unholdableItems.map((item, i) => (
            <img
              key={i}
              src={"/assets/item/" + item + ".png"}
              data-tooltip-id="item-detail-tooltip"
              data-tooltip-content={item}
            />
          ))}
        </div>
        {(r.blessings?.length ?? 0) > 0 && (
          <div className="player-blessings">
            {r.blessings.map((blessing, i) => (
              <BlessingIcon
                key={i}
                blessing={blessing}
                tooltipId="profile-blessing-tooltip"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function hasDoubleUpGifts(record: IGameRecord) {
  return (
    (record.doubleUpGiftsSent?.length ?? 0) > 0 ||
    (record.doubleUpGiftsReceived?.length ?? 0) > 0
  )
}

function DoubleUpGifts({ record }: { record: IGameRecord }) {
  const { t } = useTranslation()
  return (
    <div className="player-gifts">
      <img src="/assets/icons/present.svg" width={20} height={20} alt="" />
      <DoubleUpGiftGroup
        arrowIcon="/assets/icons/arrow_up.svg"
        label={t("double_up_gifts_sent")}
        gifts={record.doubleUpGiftsSent ?? []}
      />
      <DoubleUpGiftGroup
        arrowIcon="/assets/icons/arrow_down.svg"
        label={t("double_up_gifts_received")}
        gifts={record.doubleUpGiftsReceived ?? []}
      />
    </div>
  )
}

function DoubleUpGiftGroup({
  arrowIcon,
  label,
  gifts
}: {
  arrowIcon: string
  label: string
  gifts: ArmoryOptions[]
}) {
  return (
    <span className="player-gift-group">
      {gifts.map((gift) => (
        <img
          key={gift}
          src={`assets/item/${gift}.png`}
          width={24}
          height={24}
          alt=""
          data-tooltip-id="bundle-detail-tooltip"
          data-tooltip-content={gift}
        />
      ))}
      <img src={arrowIcon} width={12} height={12} alt={label} title={label} />
    </span>
  )
}

function ProfileBlessingTooltip() {
  return (
    <Tooltip
      id="profile-blessing-tooltip"
      className="custom-theme-tooltip item-detail-tooltip"
      render={({ content }) => {
        const blessing = content as Blessing | null
        if (!blessing || !Blessings[blessing]) return null
        return <BlessingItemDetail blessing={blessing} />
      }}
    />
  )
}

function BlessingItemDetail({ blessing }: { blessing: Blessing }) {
  const { t } = useTranslation()
  return (
    <div className="game-item-detail">
      <BlessingIcon blessing={blessing} className="game-item-detail-icon" />
      <div className="game-item-detail-name">
        {addIconsToDescription(t(`blessing.${blessing}.name`))}
      </div>
      <div className="game-item-detail-stats">
        <i>{t(`blessing_tier.${Blessings[blessing].tier}`)}</i>
      </div>
      <div className="game-item-detail-description blessing-item-description">
        <BlessingDescription blessing={blessing} />
      </div>
    </div>
  )
}

export function BlessingHistoryTooltip(
  props: { portalRoot?: Element | null; id?: string } = {}
) {
  return (
    <Tooltip
      id={props.id ?? "blessing-history-tooltip"}
      className="custom-theme-tooltip blessing-panel-tooltip"
      portalRoot={props.portalRoot}
      render={({ content }) => {
        const blessing = content as Blessing | null
        if (!blessing || !Blessings[blessing]) return null
        return <BlessingTooltipCard blessing={blessing} />
      }}
    />
  )
}

function computeRecordSynergies(
  team: IPokemonRecord[] | ArraySchema<IPokemonRecord>
): Map<Synergy, number> {
  return computeSynergies(
    team.map((pkmRecord) => {
      const pkm = PokemonFactory.createPokemonFromName(pkmRecord.name)
      pkm.positionY = 1 // just to not be counted on bench
      pkmRecord.items.forEach((item) => {
        pkm.items.add(item)
      })
      return pkm
    })
  )
}

// every synergy the team actually triggered, ordered like the in-game panel
export function getActiveSynergies(
  team: IPokemonRecord[] | ArraySchema<IPokemonRecord>
): [Synergy, number][] {
  return sortSynergiesForDisplay([
    ...computeRecordSynergies(team).entries()
  ]).filter(([type, value]) => value >= SynergyTiersThresholds[type][0])
}

function getTopSynergies(
  team: IPokemonRecord[] | ArraySchema<IPokemonRecord>
): [Synergy, number][] {
  const synergies = computeRecordSynergies(team)

  const topSynergies = [...synergies.entries()]
    .sort((a, b) => {
      const [typeA, valueA] = a
      const [typeB, valueB] = b
      const aTier = SynergyTiersThresholds[typeA].filter(
        (n) => valueA >= n
      ).length
      const bTier = SynergyTiersThresholds[typeB].filter(
        (n) => valueB >= n
      ).length
      return aTier !== bTier ? bTier - aTier : valueB - valueA
    })
    .slice(0, 4)
  return topSynergies
}
