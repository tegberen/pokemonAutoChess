import { model, Schema } from "mongoose"
import pkg from "../../../package.json"
import {
  CHAMPION_BOT_ID_PREFIX,
  CHAMPION_RUN_POOL_SIZE,
  type ChampionRunSource,
  TOURNAMENT_RUN_POOL_SIZE
} from "../../config/game/bots"
import type { Emotion } from "../../types"
import type { Ability } from "../../types/enum/Ability"
import type { Awakening } from "../../types/enum/Awakening"
import type { Blessing } from "../../types/enum/Blessing"
import type { Item } from "../../types/enum/Item"
import type { Pkm } from "../../types/enum/Pokemon"
import type { Synergy } from "../../types/enum/Synergy"

export interface IChampionRunUnit {
  name: Pkm
  x: number
  y: number
  items: Item[]
  shiny: boolean
  emotion: Emotion
  tm: Ability
  hp: number
  atk: number
  ap: number
  def: number
  speDef: number
  speed: number
  range: number
  maxPP: number
  critChance: number
  critPower: number
  luck: number
  shield: number
  types: Synergy[]
  skill: Ability
  dishes: Item[]
  stacks: number
  supercharged: boolean
  aura: boolean
  awakening: Awakening
  awakeningRock: string
  awakeningCharge: number
  supportiveSoul: boolean
  chosenOne: boolean
  ignited: boolean
  ignitionCooldown: number
  wildCardLeader: boolean
  manifestationLocked: boolean
  oddRemedySize: "HUGE" | "TINY" | null
}

export interface IChampionRunStage {
  stage: number
  level: number
  lightX: number
  lightY: number
  money: number
  blessings: Blessing[]
  blessingQuestProgress: Record<string, number>
  board: IChampionRunUnit[]
}

export interface IChampionRun {
  uid: string
  name: string
  avatar: string
  source: ChampionRunSource
  tournamentName?: string
  gameVersion: string
  wonAt: Date
  stages: IChampionRunStage[]
}

const championRunSchema = new Schema<IChampionRun>({
  uid: { type: String, required: true },
  name: { type: String, required: true },
  avatar: { type: String, required: true },
  source: { type: String, default: "daily-duel" },
  tournamentName: { type: String },
  gameVersion: { type: String, required: true, index: true },
  wonAt: { type: Date, required: true, index: true },
  stages: { type: Schema.Types.Mixed, default: [] }
})

export const ChampionRun = model<IChampionRun>(
  "ChampionRun",
  championRunSchema,
  "champion-runs"
)

export function getCurrentGameVersion() {
  return pkg.version
}

export function championBotId(runId: string) {
  return CHAMPION_BOT_ID_PREFIX + runId
}

export type ChampionBotChoice = {
  id: string
  name: string
  avatar: string
  source: ChampionRunSource
  tournamentName?: string
  wonAt: Date
}

// runs saved before tournaments were recorded have no source
const SOURCE_FILTERS: Record<ChampionRunSource, object> = {
  "daily-duel": { source: { $ne: "tournament" } },
  tournament: { source: "tournament" }
}

const POOL_SIZES: Record<ChampionRunSource, number> = {
  "daily-duel": CHAMPION_RUN_POOL_SIZE,
  tournament: TOURNAMENT_RUN_POOL_SIZE
}

async function fetchNewestRuns(source: ChampionRunSource, filter: object) {
  return ChampionRun.find(
    { ...SOURCE_FILTERS[source], ...filter },
    "name avatar source tournamentName wonAt"
  )
    .sort({ wonAt: -1 })
    .limit(POOL_SIZES[source])
    .lean()
}

export async function fetchChampionBotChoices(): Promise<ChampionBotChoice[]> {
  const versionFilter = { gameVersion: getCurrentGameVersion() }
  const runs = [
    ...(await fetchNewestRuns("daily-duel", versionFilter)),
    ...(await fetchNewestRuns("tournament", versionFilter))
  ]
  return runs.map((run) => ({
    id: championBotId(run._id.toString()),
    name: run.name,
    avatar: run.avatar,
    source: run.source === "tournament" ? "tournament" : "daily-duel",
    tournamentName: run.tournamentName,
    wonAt: run.wonAt
  }))
}

export async function saveChampionRun(run: IChampionRun) {
  await ChampionRun.create(run)
  const kept = await fetchNewestRuns(run.source, {})
  await ChampionRun.deleteMany({
    ...SOURCE_FILTERS[run.source],
    _id: { $nin: kept.map((kept) => kept._id) }
  })
}
