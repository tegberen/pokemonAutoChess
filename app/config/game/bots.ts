import { BotDifficulty } from "../../types/enum/Game"

export type BotEloRange = { min?: number; max?: number }

// min inclusive, max exclusive
export const BOT_DIFFICULTY_ELO: Partial<Record<BotDifficulty, BotEloRange>> =
  {
    [BotDifficulty.EASY]: { max: 1300 },
    [BotDifficulty.HARD]: { min: 1300, max: 1450 },
    [BotDifficulty.EXTREME]: { min: 1450, max: 1800 }
  }

// testing bots are only offered on a dev build (localhost), never in
// production lobbies or pools
export const TESTING_BOTS_ENABLED = process.env.NODE_ENV !== "production"

export type BotDifficultyChoice =
  | BotDifficulty.EASY
  | BotDifficulty.HARD
  | BotDifficulty.EXTREME
  | BotDifficulty.TESTING
  | BotDifficulty.DUELIST
  | BotDifficulty.TOURNAMENT_CHAMPION

export const BOT_DIFFICULTY_CHOICES: BotDifficultyChoice[] = [
  BotDifficulty.EASY,
  BotDifficulty.HARD,
  BotDifficulty.EXTREME,
  ...(TESTING_BOTS_ENABLED ? [BotDifficulty.TESTING as const] : [])
]

export const DEFAULT_BOT_DIFFICULTY = BotDifficulty.HARD

export function getBotEloRange(difficulty: BotDifficulty): BotEloRange {
  return (
    BOT_DIFFICULTY_ELO[difficulty] ??
    BOT_DIFFICULTY_ELO[DEFAULT_BOT_DIFFICULTY] ??
    {}
  )
}

export function isEloInRange(elo: number, range: BotEloRange) {
  return (
    (range.min === undefined || elo >= range.min) &&
    (range.max === undefined || elo < range.max)
  )
}

export function distanceToEloRange(elo: number, range: BotEloRange) {
  if (range.min !== undefined && elo < range.min) return range.min - elo
  if (range.max !== undefined && elo >= range.max) return elo - range.max + 1
  return 0
}

export const CHAMPION_RUN_POOL_SIZE = 28
export const TOURNAMENT_RUN_POOL_SIZE = 12

export type ChampionRunSource = "daily-duel" | "tournament"

export const REPLAY_BOT_CHOICES: BotDifficultyChoice[] = [
  BotDifficulty.DUELIST,
  BotDifficulty.TOURNAMENT_CHAMPION
]

export function getReplaySource(
  difficulty: BotDifficulty | null
): ChampionRunSource | null {
  if (difficulty === BotDifficulty.DUELIST) return "daily-duel"
  if (difficulty === BotDifficulty.TOURNAMENT_CHAMPION) return "tournament"
  return null
}
export const CHAMPION_BOT_ID_PREFIX = "champion-"

export function isChampionBotId(id: string) {
  return id.startsWith(CHAMPION_BOT_ID_PREFIX)
}
