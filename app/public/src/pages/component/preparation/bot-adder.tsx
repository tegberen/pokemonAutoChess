import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  BOT_DIFFICULTY_CHOICES,
  type BotDifficultyChoice,
  type ChampionRunSource,
  DEFAULT_BOT_DIFFICULTY,
  getBotEloRange,
  getReplaySource,
  isEloInRange,
  REPLAY_BOT_CHOICES,
  TESTING_BOTS_ENABLED
} from "../../../../../config/game/bots"
import { BotDifficulty } from "../../../../../types/enum/Game"
import { addBot, fillWithBots } from "../../../network"
import { cc } from "../../utils/jsx"

export const BOT_DIFFICULTY_LABEL_KEYS = {
  [BotDifficulty.EASY]: "easy_bot",
  [BotDifficulty.HARD]: "hard_bot",
  [BotDifficulty.EXTREME]: "extreme_bot",
  [BotDifficulty.TESTING]: "testing_bot",
  [BotDifficulty.DUELIST]: "duelist_bot_hint",
  [BotDifficulty.TOURNAMENT_CHAMPION]: "champion_bot_hint"
} as const

const BOT_DIFFICULTY_SHORT_KEYS = {
  [BotDifficulty.EASY]: "bot_difficulty_short.EASY",
  [BotDifficulty.HARD]: "bot_difficulty_short.HARD",
  [BotDifficulty.EXTREME]: "bot_difficulty_short.EXTREME",
  [BotDifficulty.TESTING]: "bot_difficulty_short.TESTING",
  [BotDifficulty.DUELIST]: "bot_difficulty_short.DUELIST",
  [BotDifficulty.TOURNAMENT_CHAMPION]:
    "bot_difficulty_short.TOURNAMENT_CHAMPION"
} as const

type ApprovedBot = { id: string; elo: number }

let approvedBotsRequest: Promise<ApprovedBot[]> | null = null
export function fetchApprovedBots() {
  approvedBotsRequest ??= fetch(`/bots?approved=true&t=${Date.now()}`)
    .then((response) => response.json())
    .catch(() => {
      approvedBotsRequest = null
      return []
    })
  return approvedBotsRequest
}

let testingBotsRequest: Promise<ApprovedBot[]> | null = null
export function fetchTestingBots(): Promise<ApprovedBot[]> {
  if (!TESTING_BOTS_ENABLED) return Promise.resolve([])
  testingBotsRequest ??= fetch(`/bots?testing=true&t=${Date.now()}`)
    .then((response) => response.json())
    .catch(() => {
      testingBotsRequest = null
      return []
    })
  return testingBotsRequest
}

export type ChampionBot = {
  id: string
  name: string
  avatar: string
  source: ChampionRunSource
  tournamentName?: string
  wonAt: string
}

let championBotsRequest: Promise<ChampionBot[]> | null = null
export function fetchChampionBots(): Promise<ChampionBot[]> {
  championBotsRequest ??= fetch(`/champion-bots?t=${Date.now()}`)
    .then((response) => response.json())
    .catch(() => {
      championBotsRequest = null
      return []
    })
  return championBotsRequest
}

// testing bots are picked by hand, not by strength
export function botsForDifficulty<T extends ApprovedBot>(
  difficulty: BotDifficulty,
  approvedBots: T[],
  testingBots: T[]
) {
  if (difficulty === BotDifficulty.TESTING) return testingBots
  const range = getBotEloRange(difficulty)
  return approvedBots.filter((bot) => isEloInRange(bot.elo, range))
}

export function BotDifficultyToggles(props: {
  value: BotDifficulty | null
  onChange: (difficulty: BotDifficulty) => void
  counts?: Map<BotDifficulty, number>
  segmented?: boolean
  choices?: BotDifficultyChoice[]
}) {
  const { t } = useTranslation()
  const choices = props.choices ?? BOT_DIFFICULTY_CHOICES
  if (props.segmented) {
    return (
      <div className="modification-switch" role="radiogroup">
        {choices.map((difficulty) => (
          <button
            key={difficulty}
            type="button"
            role="radio"
            aria-checked={props.value === difficulty}
            className={cc({ chosen: props.value === difficulty })}
            title={t(BOT_DIFFICULTY_LABEL_KEYS[difficulty])}
            onClick={() => props.onChange(difficulty)}
          >
            {t(BOT_DIFFICULTY_SHORT_KEYS[difficulty])}
            {props.counts && (
              <span className="bot-difficulty-count">
                {props.counts.get(difficulty) ?? 0}
              </span>
            )}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="bot-difficulty-toggles">
      {choices.map((difficulty) => (
        <button
          key={difficulty}
          type="button"
          className={cc("bubbly", { blue: props.value === difficulty })}
          title={t(BOT_DIFFICULTY_LABEL_KEYS[difficulty])}
          onClick={() => props.onChange(difficulty)}
        >
          {t(BOT_DIFFICULTY_SHORT_KEYS[difficulty])}
          {props.counts && (
            <span className="bot-difficulty-count">
              {props.counts.get(difficulty) ?? 0}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export function BotAdder(props: {
  seatedBotIds: string[]
  seatsLeft: number
  showChampion: boolean
  onPickCustom: (difficulty: BotDifficulty) => void
}) {
  const { t } = useTranslation()
  const [difficulty, setDifficulty] = useState<BotDifficulty>(
    DEFAULT_BOT_DIFFICULTY
  )
  const [approvedBots, setApprovedBots] = useState<ApprovedBot[]>([])
  const [testingBots, setTestingBots] = useState<ApprovedBot[]>([])
  const [championBots, setChampionBots] = useState<ChampionBot[]>([])
  useEffect(() => {
    fetchApprovedBots().then(setApprovedBots)
    fetchTestingBots().then(setTestingBots)
    if (props.showChampion) fetchChampionBots().then(setChampionBots)
  }, [props.showChampion])

  // switching the lobby to a mode without replays drops their segments
  const isReplay = getReplaySource(difficulty) !== null
  useEffect(() => {
    if (isReplay && !props.showChampion) {
      setDifficulty(DEFAULT_BOT_DIFFICULTY)
    }
  }, [isReplay, props.showChampion])

  const choices = useMemo<BotDifficultyChoice[]>(
    () =>
      props.showChampion
        ? [...BOT_DIFFICULTY_CHOICES, ...REPLAY_BOT_CHOICES]
        : BOT_DIFFICULTY_CHOICES,
    [props.showChampion]
  )

  // bots still free for each range, so an emptied range shows before a click
  const counts = useMemo(() => {
    const isFree = (bot: { id: string }) => !props.seatedBotIds.includes(bot.id)
    return new Map<BotDifficulty, number>(
      choices.map((choice) => {
        const replaySource = getReplaySource(choice)
        return [
          choice,
          replaySource
            ? championBots.filter(
                (bot) => bot.source === replaySource && isFree(bot)
              ).length
            : botsForDifficulty(
                choice,
                approvedBots.filter(isFree),
                testingBots.filter(isFree)
              ).length
        ] as const
      })
    )
  }, [choices, approvedBots, testingBots, championBots, props.seatedBotIds])

  const isFull = props.seatsLeft <= 0
  const fillCount = isReplay
    ? Math.min(props.seatsLeft, counts.get(difficulty) ?? 0)
    : props.seatsLeft
  return (
    <div className="bot-adder">
      <BotDifficultyToggles
        value={difficulty}
        onChange={setDifficulty}
        counts={counts}
        segmented
        choices={BOT_DIFFICULTY_CHOICES}
      />
      {props.showChampion && (
        <BotDifficultyToggles
          value={difficulty}
          onChange={setDifficulty}
          counts={counts}
          segmented
          choices={REPLAY_BOT_CHOICES}
        />
      )}
      <div className="bot-adder-actions">
        <button
          type="button"
          className="bubbly green"
          disabled={isFull}
          onClick={() => addBot(difficulty)}
        >
          {t("add")}
        </button>
        <button
          type="button"
          className="bubbly green"
          disabled={isFull || fillCount <= 0}
          onClick={() => fillWithBots(difficulty, fillCount)}
        >
          {t("fill_with_bots", { count: Math.max(0, fillCount) })}
        </button>
        <button
          type="button"
          className="bubbly"
          disabled={isFull}
          onClick={() => props.onPickCustom(difficulty)}
        >
          {t("custom_bot")}
        </button>
      </div>
    </div>
  )
}
