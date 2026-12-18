import type Player from "../models/colyseus-models/player"
import type GameState from "../rooms/states/game-state"
import Bot from "./bot"

export default class BotManager {
  bots: Bot[]

  constructor() {
    this.bots = []
  }

  addBot(player: Player, state: GameState) {
    this.bots.push(new Bot(player, state))
  }

  updateBots() {
    this.bots.forEach((bot) => {
      bot.updateProgress()
    })
  }

  reloadChampionBoards() {
    this.bots.forEach((bot) => {
      if (bot.championRun) bot.applyChampionStage()
    })
  }
}
