import { FAIRY_WANDS_BY_SYNERGY_LEVEL } from "../config"
import { CHAMPION_BOT_ID_PREFIX, isChampionBotId } from "../config/game/bots"
import type Player from "../models/colyseus-models/player"
import { PlayerBlessings } from "../models/colyseus-models/player-blessings"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { BotV2 } from "../models/mongo-models/bot-v2"
import {
  ChampionRun,
  type IChampionRun,
  type IChampionRunUnit
} from "../models/mongo-models/champion-run"
import type GameState from "../rooms/states/game-state"
import { Ability } from "../types/enum/Ability"
import type { Blessing } from "../types/enum/Blessing"
import PokemonFactory from "../models/pokemon-factory"
import { AbilityPerTM, Emotion, Item, TMs } from "../types"
import { PokemonActionState } from "../types/enum/Game"
import { Passive } from "../types/enum/Passive"
import { Synergy } from "../types/enum/Synergy"
import type { IBot } from "../types/models/bot-v2"
import { isIn } from "../utils/array"
import { logger } from "../utils/logger"
import { pickRandomIn } from "../utils/random"
import {
  OnChangePositionEffect,
  OnSpotlightChangeEffect
} from "./effects/effect"
import { PassiveEffects } from "./effects/passives"

export default class Bot {
  player: Player
  state: GameState
  step: number
  progress: number
  scenario: IBot | undefined
  championRun: IChampionRun | undefined

  constructor(player: Player, state: GameState) {
    this.player = player
    this.state = state
    this.step = 0
    this.progress = 0
    this.initialize()
  }

  async initialize() {
    try {
      if (isChampionBotId(this.player.id)) {
        const runId = this.player.id.slice(CHAMPION_BOT_ID_PREFIX.length)
        const run = await ChampionRun.findById(runId).lean()
        if (run) {
          this.championRun = run as IChampionRun
          this.applyChampionStage()
        }
        return
      }
      const data = await BotV2.findOne({ id: this.player.id }, ["steps"])
      if (data) {
        this.scenario = data as unknown as IBot
        //TODO: allow to choose your wands in bot builder
        this.player.fairyWands.push(
          pickRandomIn(FAIRY_WANDS_BY_SYNERGY_LEVEL[0]),
          pickRandomIn(FAIRY_WANDS_BY_SYNERGY_LEVEL[1]),
          pickRandomIn(FAIRY_WANDS_BY_SYNERGY_LEVEL[2]),
          pickRandomIn(FAIRY_WANDS_BY_SYNERGY_LEVEL[3])
        )
        this.updatePlayerTeam()
      }
    } catch (error) {
      logger.error(error)
    }
  }

  updateProgress() {
    if (this.championRun) {
      this.applyChampionStage()
      return
    }
    this.progress += 1

    if (
      this.scenario &&
      this.scenario.steps[this.step + 1] &&
      this.progress >= this.scenario.steps[this.step + 1].roundsRequired
    ) {
      this.step += 1
      this.progress -= this.scenario.steps[this.step].roundsRequired
      this.updatePlayerTeam()
      this.updateFlowerPots()
    }
  }

  updatePlayerTeam() {
    this.player.board.forEach((pokemon, key) => {
      this.player.board.delete(key)
    })

    if (this.scenario) {
      const stepTeam = this.scenario.steps[this.step]
      for (let i = 0; i < stepTeam.board.length; i++) {
        const potentialEmotion = stepTeam.board[i].emotion
        const emotion = potentialEmotion ? potentialEmotion : Emotion.NORMAL
        const pkm = PokemonFactory.createPokemonFromName(
          stepTeam.board[i].name,
          {
            emotion,
            shiny: !!stepTeam.board[i].shiny
          }
        )
        pkm.positionX = stepTeam.board[i].x
        pkm.positionY = stepTeam.board[i].y
        this.applyPlacementPassives(pkm)

        if (stepTeam.board[i].items) {
          stepTeam.board[i].items.forEach((item) => {
            if (isIn(TMs, item)) {
              const ability = AbilityPerTM[item]
              if (!ability || pkm.types.has(Synergy.HUMAN) === false)
                return false // prevent equipping TMs on non-human pokemon
              pkm.tm = ability
              pkm.skill = ability
              pkm.maxPP = 100
            } else if (!pkm.items.has(item)) {
              pkm.items.add(item)
            }
          })
        }
        this.player.board.set(pkm.id, pkm)
      }

      this.player.updateSynergies()
    }
  }

  applyPlacementPassives(pkm: Pokemon) {
    if (pkm.passive === Passive.NONE) return
    const hasLightActive = this.player.synergies.hasSynergyActive(Synergy.LIGHT)
    const inSpotlight =
      hasLightActive &&
      ((pkm.positionX === this.player.lightX &&
        pkm.positionY === this.player.lightY) ||
        pkm.items.has(Item.SHINY_STONE))

    PassiveEffects[pkm.passive]?.forEach((effect) => {
      if (effect instanceof OnChangePositionEffect) {
        effect.apply({
          pokemon: pkm,
          player: this.player,
          oldX: pkm.positionX,
          oldY: pkm.positionY,
          newX: pkm.positionX,
          newY: pkm.positionY
        })
      }

      if (effect instanceof OnSpotlightChangeEffect) {
        effect.apply({
          pokemon: pkm,
          player: this.player,
          inSpotlight
        })
      }
    })
  }

  // a stage the champion skipped (left early, or a later stage) plays the
  // closest earlier snapshot
  findChampionStage(run: IChampionRun) {
    const stageLevel = this.state.stageLevel
    let found = run.stages[0]
    for (const stage of run.stages) {
      if (stage.stage <= stageLevel) found = stage
    }
    return found
  }

  applyChampionStage() {
    if (!this.championRun) return
    const stage = this.findChampionStage(this.championRun)
    if (!stage) return

    this.player.experienceManager.level = stage.level
    this.player.lightX = stage.lightX
    this.player.lightY = stage.lightY
    // gold-scaling effects read it, and a bot never spends
    if (stage.money !== undefined) this.player.money = stage.money
    this.applyChampionBlessings(
      stage.blessings,
      stage.blessingQuestProgress ?? {}
    )

    this.player.board.forEach((pokemon, key) => {
      this.player.board.delete(key)
    })
    const placed: [Pokemon, IChampionRunUnit][] = []
    for (const unit of stage.board) {
      const pkm = PokemonFactory.createPokemonFromName(unit.name, {
        emotion: unit.emotion ?? Emotion.NORMAL,
        shiny: !!unit.shiny
      })
      pkm.positionX = unit.x
      pkm.positionY = unit.y
      if (unit.tm && unit.tm !== Ability.DEFAULT) {
        pkm.tm = unit.tm
        pkm.skill = unit.tm
      }
      unit.items.forEach((item) => pkm.items.add(item))
      this.applyChampionUnitState(pkm, unit)
      this.applyPlacementPassives(pkm)
      this.player.board.set(pkm.id, pkm)
      placed.push([pkm, unit])
    }
    this.player.updateSynergies()

    // recorded stats already hold every permanent buff, passives and
    // synergies included, so they are set last, as they are
    for (const [pkm, unit] of placed) {
      pkm.maxHP = unit.hp
      pkm.hp = unit.hp
      pkm.atk = unit.atk
      pkm.ap = unit.ap
      pkm.def = unit.def
      pkm.speDef = unit.speDef
      pkm.speed = unit.speed
      pkm.range = unit.range
      pkm.maxPP = unit.maxPP
      pkm.critChance = unit.critChance
      pkm.critPower = unit.critPower
      pkm.luck = unit.luck
      pkm.shield = unit.shield
    }
  }

  // runs recorded before a field existed keep the species' default
  applyChampionUnitState(pkm: Pokemon, unit: IChampionRunUnit) {
    if (unit.types) {
      pkm.types.clear()
      unit.types.forEach((type) => pkm.types.add(type))
    }
    if (unit.skill) pkm.skill = unit.skill
    unit.dishes?.forEach((dish) => pkm.dishes.add(dish))
    pkm.stacks = unit.stacks ?? pkm.stacks
    pkm.supercharged = unit.supercharged ?? pkm.supercharged
    pkm.aura = unit.aura ?? pkm.aura
    pkm.awakening = unit.awakening ?? pkm.awakening
    pkm.awakeningRock = unit.awakeningRock ?? pkm.awakeningRock
    pkm.awakeningCharge = unit.awakeningCharge ?? pkm.awakeningCharge
    pkm.supportiveSoul = unit.supportiveSoul ?? pkm.supportiveSoul
    pkm.chosenOne = unit.chosenOne ?? pkm.chosenOne
    pkm.ignited = unit.ignited ?? pkm.ignited
    pkm.ignitionCooldown = unit.ignitionCooldown ?? pkm.ignitionCooldown
    pkm.wildCardLeader = unit.wildCardLeader ?? pkm.wildCardLeader
    pkm.manifestationLocked =
      unit.manifestationLocked ?? pkm.manifestationLocked
    pkm.oddRemedySize = unit.oddRemedySize ?? pkm.oddRemedySize
  }

  applyChampionBlessings(
    blessings: Blessing[],
    questProgress: Record<string, number>
  ) {
    this.player.blessings.splice(0, this.player.blessings.length, ...blessings)
    const owned =
      this.state.blessingsByPlayerId.get(this.player.id) ??
      new PlayerBlessings()
    this.state.blessingsByPlayerId.set(this.player.id, owned)
    this.player.blessingsRef = owned
    owned.blessings.clear()
    owned.blessings.push(...blessings)
    owned.questProgress.clear()
    for (const [blessing, progress] of Object.entries(questProgress)) {
      owned.questProgress.set(blessing, progress)
    }
  }

  updateFlowerPots() {
    if (this.step % 3 === 0 && this.step >= 6 && this.step < 30) {
      const mulchIndex = Math.floor(this.step / 3) - 2
      const potIndex = mulchIndex % 4
      const flowerPot = this.player.flowerPots[potIndex]
      if (flowerPot && flowerPot.evolution) {
        const potEvolution = PokemonFactory.createPokemonFromName(
          flowerPot.evolution,
          this.player
        )
        potEvolution.action = PokemonActionState.SLEEP
        this.player.flowerPots[potIndex] = potEvolution
      }
    }
  }
}
