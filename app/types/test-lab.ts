import type { IChampionRunStage } from "../models/mongo-models/champion-run"
import type { Blessing } from "./enum/Blessing"
import type { MapSchema } from "@colyseus/schema"
import type { DungeonPMDO } from "./enum/Dungeon"
import type { Item } from "./enum/Item"
import type { Pkm } from "./enum/Pokemon"
import type { Weather } from "./enum/Weather"
import type { IDetailledPokemon } from "./models/bot-v2"

export const TEST_LAB_OPPONENT_ID = "test-lab-opponent"
// late enough for every stage condition, no PvE round and no event
export const TEST_LAB_STAGE = 26
export const TEST_LAB_GOLD = 100
export const TEST_LAB_MAX_LEVEL = 10
// 0 pauses the fight
export const TestLabSpeeds = [0, 0.25, 0.5, 1, 4] as const
export type TestLabSpeed = (typeof TestLabSpeeds)[number]

export const isTestLab = (state: {
  players: MapSchema<unknown> | Map<string, unknown>
}): boolean => state.players.has(TEST_LAB_OPPONENT_ID)

export type TestLabSide = "you" | "opponent"

// the id says which unit it was before the Team Planner changed it
export type TestLabPlannedUnit = IDetailledPokemon & { unitId?: string }

export type TestLabSettings = {
  // null leaves the weather to the boards
  weather: Weather | null
}

// what the browser keeps, for a reload and for the presets
export type TestLabSetup = TestLabSettings & {
  you: IChampionRunStage
  opponent: IChampionRunStage
}

export type TestLabMessage =
  | { action: "hello" }
  | { action: "fight" }
  | { action: "reset" }
  | { action: "speed"; speed: TestLabSpeed }
  | { action: "settings"; settings: Partial<TestLabSettings> }
  | { action: "level"; side: TestLabSide; level: number }
  | { action: "region"; side: TestLabSide; map: DungeonPMDO | "town" }
  // a taken or missing cell leaves the place to the server
  | {
      action: "addUnit"
      side: TestLabSide
      name: Pkm
      x?: number
      y?: number
      // the new unit takes its cell and items
      replacedId?: string
      keepsSelection?: boolean
    }
  | { action: "undo" }
  | {
      action: "moveUnit"
      side: TestLabSide
      unitId: string
      x: number
      y: number
    }
  | { action: "removeUnit"; side: TestLabSide; unitId: string }
  | { action: "changeForm"; side: TestLabSide; unitId: string; name: Pkm }
  | { action: "stacks"; side: TestLabSide; unitId: string; stacks: number }
  | {
      action: "addItem"
      side: TestLabSide
      item: Item
      unitId?: string
      // whose loose item it is, a new one without it
      from?: TestLabSide
    }
  | { action: "combineItems"; side: TestLabSide; itemA: Item; itemB: Item }
  | { action: "removeItem"; side: TestLabSide; item: Item; unitId?: string }
  | { action: "addWish"; side: TestLabSide; wish: Blessing }
  | { action: "removeWish"; side: TestLabSide; wish: Blessing }
  | { action: "clear"; side: TestLabSide }
  | { action: "importBoard"; side: TestLabSide; board: IDetailledPokemon[] }
  // only the differences: units still there keep their stacks and stats
  | { action: "editBoard"; side: TestLabSide; board: TestLabPlannedUnit[] }
  | { action: "loadSide"; side: TestLabSide; saved: IChampionRunStage }
  | { action: "loadSetup"; setup: TestLabSetup }
  // replaces both boards with the caster, about to cast, and a target
  | { action: "review"; name: Pkm }

export type TestLabRefusal =
  | "no_room"
  | "wish_refused"
  | "item_refused"
  | "empty_board"
  | "nothing_to_undo"
  | "error"

export type TestLabUpdate =
  | {
      type: "status"
      settings: TestLabSettings
      // a whole number: a fraction reaches the page garbled
      speedPercent: number
      canReset: boolean
    }
  | { type: "setup"; setup: TestLabSetup }
  | { type: "added"; side: TestLabSide; unitId: string }
  | { type: "refused"; reason: TestLabRefusal }
