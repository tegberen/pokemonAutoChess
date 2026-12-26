import type React from "react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { AutoSizer } from "react-virtualized-auto-sizer"
import { Grid } from "react-window"
import {
  BOT_DIFFICULTY_CHOICES,
  type BotDifficultyChoice,
  getReplaySource,
  REPLAY_BOT_CHOICES
} from "../../../../../config/game/bots"
import { Title } from "../../../../../types"
import { BotDifficulty } from "../../../../../types/enum/Game"
import type { IBot } from "../../../models/bot-v2"
import { addBot } from "../../../network"
import { cc } from "../../utils/jsx"
import { Modal } from "../modal/modal"
import { InlineAvatar } from "../profile/inline-avatar"
import {
  BotDifficultyToggles,
  botsForDifficulty,
  type ChampionBot,
  fetchChampionBots,
  fetchTestingBots
} from "./bot-adder"
import "./bot-select-modal.css"

const MIN_COL_WIDTH = 360
const ROW_HEIGHT = 58

export function BotSelectModal(props: {
  botsSelected: string[]
  initialDifficulty: BotDifficulty
  seatsLeft: number
  showChampion: boolean
  close: () => void
}) {
  const startsOnReplays = getReplaySource(props.initialDifficulty) !== null
  const [difficultyFilter, setDifficultyFilter] =
    useState<BotDifficulty | null>(props.initialDifficulty)
  // replayed winners have no visible strength: they sort by win date, newest
  // first
  const [sortBotsOrder, setSortBotsOrder] = useState<boolean>(startsOnReplays)
  const [sortBotsCriteria, setSortBotsCriteria] = useState<string>(
    startsOnReplays ? "wonAt" : "name"
  )
  const replaySource = getReplaySource(difficultyFilter)
  const isReplayFilter = replaySource !== null

  function changeDifficultyFilter(difficulty: BotDifficulty | null) {
    const toReplays = getReplaySource(difficulty) !== null
    if (toReplays && !isReplayFilter) {
      setSortBotsCriteria("wonAt")
      setSortBotsOrder(true)
    } else if (!toReplays && sortBotsCriteria === "wonAt") {
      setSortBotsCriteria("name")
      setSortBotsOrder(false)
    }
    setDifficultyFilter(difficulty)
  }
  const [queryBot, setQueryBot] = useState<string>("")
  const [botsSelection, setBotsSelection] = useState<Set<IBot>>(new Set())
  const { t } = useTranslation()

  function sortBy(criteria: string) {
    if (sortBotsCriteria === criteria) {
      setSortBotsOrder(!sortBotsOrder)
    } else {
      setSortBotsCriteria(criteria)
      setSortBotsOrder(false)
    }
  }

  const [loading, setLoading] = useState<boolean>(true)
  const [botsList, setBotsList] = useState<IBot[] | null>(null)
  const [testingBots, setTestingBots] = useState<IBot[]>([])
  const [championBots, setChampionBots] = useState<ChampionBot[]>([])
  useEffect(() => {
    if (botsList === null) {
      fetch(`/bots?approved=true&t=${Date.now()}`)
        .then((r) => r.json())
        .then((bots) => {
          setBotsList(bots)
          setLoading(false)
        })
    }
    fetchTestingBots().then((bots) => setTestingBots(bots as IBot[]))
    if (props.showChampion) fetchChampionBots().then(setChampionBots)
  }, [])

  const choices: BotDifficultyChoice[] = props.showChampion
    ? [...BOT_DIFFICULTY_CHOICES, ...REPLAY_BOT_CHOICES]
    : BOT_DIFFICULTY_CHOICES

  // a replay row carries the winner's name, not a Pokemon key, and the title
  // its win earned
  const replayTitleById = new Map<string, Title>(
    championBots.map((bot) => [
      bot.id,
      bot.source === "tournament" ? Title.CHAMPION : Title.DUELIST
    ])
  )
  const botsInFilter =
    difficultyFilter === null
      ? (botsList ?? [])
      : replaySource
        ? (championBots.filter(
            (bot) => bot.source === replaySource
          ) as unknown as IBot[])
        : botsForDifficulty(difficultyFilter, botsList ?? [], testingBots)
  const botsListSorted = botsInFilter
    .filter(
      (bot) =>
        !props.botsSelected || props.botsSelected.includes(bot.id) === false
    )
    .filter((bot) => bot.name.toLowerCase().includes(queryBot.toLowerCase()))
    .sort(
      (a, b) =>
        (a[sortBotsCriteria] < b[sortBotsCriteria] ? -1 : 1) *
        (sortBotsOrder ? -1 : 1)
    )

  return (
    <Modal
      show={true}
      className="bot-select-modal"
      onClose={() => props.close()}
      header={
        <>
          {t("select_bots_for_this_game")}
          <div className="spacer"></div>
          <input
            type="search"
            style={{ maxWidth: "20ch" }}
            placeholder="Search by name"
            value={queryBot}
            onInput={(e) => setQueryBot((e.target as HTMLInputElement).value)}
          />
          <button
            onClick={() => {
              sortBy(isReplayFilter ? "wonAt" : "elo")
            }}
            className="bubbly pink"
          >
            {t(isReplayFilter ? "sort_by_date" : "sort_by_strength")}
          </button>
          <button
            onClick={() => {
              sortBy("name")
            }}
            className="bubbly blue"
          >
            {t("sort_by_name")}
          </button>
        </>
      }
      body={
        <>
          <div className="bot-select-filters">
            <button
              type="button"
              className={cc("bubbly", { blue: difficultyFilter === null })}
              onClick={() => changeDifficultyFilter(null)}
            >
              {t("all")}
            </button>
            <BotDifficultyToggles
              value={difficultyFilter}
              onChange={changeDifficultyFilter}
              choices={choices}
            />
            <span className="bot-select-seats">
              {t("seats_left", {
                count: Math.max(0, props.seatsLeft - botsSelection.size)
              })}
            </span>
          </div>
          {loading && <p>{t("loading")}</p>}
          {!loading && botsListSorted.length === 0 && (
            <p>{t("no_bots_found")}</p>
          )}
          {!loading && botsListSorted.length > 0 && (
            <div className="bot-select-grid">
              <AutoSizer
                renderProp={({ height, width }) => {
                  if (height === undefined || width === undefined) return null
                  const columnCount = Math.max(
                    1,
                    Math.floor(width / MIN_COL_WIDTH)
                  )
                  const columnWidth = Math.floor(width / columnCount)
                  const rowCount = Math.ceil(
                    botsListSorted.length / columnCount
                  )
                  return (
                    <Grid<BotCellData>
                      style={{ height, width }}
                      columnCount={columnCount}
                      columnWidth={columnWidth}
                      rowCount={rowCount}
                      rowHeight={ROW_HEIGHT}
                      cellComponent={BotCell}
                      cellProps={{
                        botsListSorted,
                        columnCount,
                        botsSelection,
                        setBotsSelection,
                        seatsLeft: props.seatsLeft,
                        replayTitleById
                      }}
                    />
                  )
                }}
              />
            </div>
          )}
        </>
      }
      footer={
        <>
          <button
            className="bubbly red"
            onClick={() => {
              props.close()
            }}
          >
            {t("cancel")}
          </button>
          <button
            className="bubbly blue"
            onClick={() => {
              botsSelection.forEach((bot) => addBot(bot))
              props.close()
            }}
          >
            {t("add")} {botsSelection.size} {t("bot")}
            {botsSelection.size === 1 ? "" : "s"}
          </button>
        </>
      }
    />
  )
}

type BotCellData = {
  botsListSorted: IBot[]
  columnCount: number
  botsSelection: Set<IBot>
  setBotsSelection: React.Dispatch<React.SetStateAction<Set<IBot>>>
  seatsLeft: number
  replayTitleById: Map<string, Title>
}

function BotCell({
  columnIndex,
  rowIndex,
  style,
  botsListSorted,
  columnCount,
  botsSelection,
  setBotsSelection,
  seatsLeft,
  replayTitleById
}: {
  ariaAttributes: object
  columnIndex: number
  rowIndex: number
  style: React.CSSProperties
} & BotCellData): React.ReactElement | null {
  const index = rowIndex * columnCount + columnIndex
  if (index >= botsListSorted.length) return null
  const bot = botsListSorted[index]
  return (
    <div style={{ ...style, padding: "0 4px 8px 0" }}>
      <li
        className={cc("player", "my-box", "preparation-menu-user", {
          selected: botsSelection.has(bot)
        })}
        onClick={() => {
          if (botsSelection.has(bot)) {
            botsSelection.delete(bot)
          } else if (botsSelection.size < seatsLeft) {
            botsSelection.add(bot)
          }
          setBotsSelection(new Set([...botsSelection]))
        }}
      >
        <InlineAvatar
          avatar={bot.avatar}
          name={bot.name}
          title={replayTitleById.get(bot.id)}
        />
      </li>
    </div>
  )
}
