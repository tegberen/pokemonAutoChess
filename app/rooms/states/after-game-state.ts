import { MapSchema, Schema, type } from "@colyseus/schema"
import AfterGamePlayer from "../../models/colyseus-models/after-game-player"
import { GameMode } from "../../types/enum/Game"
import type { Synergy } from "../../types/enum/Synergy"

export default class AfterGameState extends Schema {
  @type({ map: AfterGamePlayer }) players = new MapSchema<AfterGamePlayer>()
  @type("boolean") eligibleToXP = false
  @type("string") gameMode = GameMode.CUSTOM_LOBBY
  // which lesson just finished, so the end card can show its notes
  @type("string") guideSynergy = ""
  // -1 when the game did not count for Victory Road
  @type("int32") victoryRoadPoints = -1
  @type("int8") victoryRoadPointsChange = 0

  constructor({
    eligibleToXP,
    gameMode,
    guideSynergy,
    victoryRoadPoints,
    victoryRoadPointsChange
  }: {
    eligibleToXP: boolean
    gameMode: GameMode
    guideSynergy?: Synergy | null
    victoryRoadPoints?: number
    victoryRoadPointsChange?: number
  }) {
    super()
    this.eligibleToXP = eligibleToXP
    this.gameMode = gameMode
    this.guideSynergy = guideSynergy ?? ""
    this.victoryRoadPoints = victoryRoadPoints ?? -1
    this.victoryRoadPointsChange = victoryRoadPointsChange ?? 0
  }
}
