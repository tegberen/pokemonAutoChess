import Phaser, { GameObjects } from "phaser"
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  CELL_WIDTH,
  MaxTroopersPerPkm,
  TIDE_GUARDIAN_SEAT_WORLD_X,
  TIDE_GUARDIAN_SEAT_WORLD_Y
} from "../../../../config"
import { getAttackTimings } from "../../../../core/attacking-state"
import { getMoveSpeed } from "../../../../core/move-speed"
import { TIDE_WAVE_TREASURE_GOLD } from "../../../../core/tide-wave-properties"
import type Simulation from "../../../../core/simulation"
import type Count from "../../../../models/colyseus-models/count"
import type Player from "../../../../models/colyseus-models/player"
import { PokemonClasses } from "../../../../models/colyseus-models/pokemon"
import type Status from "../../../../models/colyseus-models/status"
import { getPokemonData } from "../../../../models/precomputed/precomputed-pokemon-data"
import type { IBoardEvent, IPokemonEntity } from "../../../../types"
import { Ability } from "../../../../types/enum/Ability"
import { Awakening } from "../../../../types/enum/Awakening"
import { EffectEnum } from "../../../../types/enum/Effect"
import {
  AttackType,
  HealType,
  type Orientation,
  PokemonActionState,
  Stat,
  Team
} from "../../../../types/enum/Game"
import { Item } from "../../../../types/enum/Item"
import { Passive } from "../../../../types/enum/Passive"
import { Pkm, PkmByIndex } from "../../../../types/enum/Pokemon"
import type { Synergy } from "../../../../types/enum/Synergy"
import type { NonFunctionPropNames } from "../../../../types/HelperTypes"
import { isOnBenchOutsideTideGuardianSlot } from "../../../../utils/board"
import { max } from "../../../../utils/number"
import { OrientationVector } from "../../../../utils/orientation"
import { pickRandomIn } from "../../../../utils/random"
import { GamePokemonDetailDOMWrapper } from "../../pages/component/game/game-pokemon-detail"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import {
  type default as AnimationManager,
  getSpriteTint
} from "../animation-manager"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { displayAbility, displayHit } from "./abilities-animations"
import { applyReflectionLook, isReflectionTeam } from "./mirror-world-scene"
import PokemonSprite, { removeKiAuraCloakTextures } from "./pokemon"
import { Portal } from "./portal"
import { Surfboard } from "./surfboard"
import { strikeWeatherBolt } from "./thunder-storm"
import {
  DEFAULT_POKEMON_ANIMATION_CONFIG,
  PokemonAnimations
} from "./pokemon-animations"

const SPIKES_STACK_OFFSETS: [number, number][] = [
  [0, 16],
  [-15, 6],
  [15, 6]
]
const GALE_WINGS_COLLECT_RISE = 36
const GALE_WINGS_COLLECT_RISE_DURATION = 350
const GALE_WINGS_COLLECT_FLIGHT_DURATION = 600
const GALE_WINGS_COLLECT_MAX_STAGGER = 60
// however many embers there are, the last one leaves within this time
const GALE_WINGS_COLLECT_TOTAL_STAGGER = 900
// the toast slides in, so it is fired before the last ember lands to arrive with it
const GALE_WINGS_COLLECT_TOAST_LEAD = 350
const REINFORCEMENT_PORTAL_OPEN_DURATION = 400
// the size of the portal the team walks into at the start of a round
const REINFORCEMENT_PORTAL_SCALE = 1.5
// opened 2.5s before the jump, and held past it in case the jump is late
const REINFORCEMENT_DEPARTURE_PORTAL_LIFETIME = 3500
const REINFORCEMENT_ARRIVAL_PORTAL_LIFETIME = 2000
// the winner's view switches to the partner's board 650ms after the jump in
// starts, so it must be over by then
const REINFORCEMENT_JUMP_DURATION = 500
const REINFORCEMENT_JUMP_HEIGHT = 40
const TIDE_GUARDIAN_SURF_IN_DURATION = 1000
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
const REINFORCEMENT_EMERGE_DELAY = 250

// Surfing Pikachu's sprite already stands on a surfboard
function hasOwnSurfboard(pokemon: IPokemonEntity) {
  return pokemon.name === Pkm.PIKACHU_SURFER
}

export default class BattleManager {
  group: GameObjects.Group
  scene: GameScene
  simulation: Simulation | undefined
  animationManager: AnimationManager
  player: Player
  boardEventSprites: GameObjects.Sprite[][]
  pokemonSprites: Map<string, PokemonSprite> = new Map()
  reinforcementPortal: Portal | undefined
  departurePortal: Portal | undefined
  reinforcementPortalTeam: Team | undefined
  reinforcementsExpected = 0
  renderedFlip: boolean | undefined

  constructor(
    scene: GameScene,
    group: GameObjects.Group,
    simulation: Simulation | undefined,
    animationManager: AnimationManager,
    player: Player
  ) {
    this.group = group
    this.scene = scene
    this.animationManager = animationManager
    this.player = player
    this.boardEventSprites = Array.from(
      { length: BOARD_WIDTH * BOARD_HEIGHT },
      () => []
    )
    this.pokemonSprites = new Map()
    if (simulation) this.setSimulation(simulation)
  }

  get flip() {
    return (
      this.player.id !== this.simulation?.bluePlayerId &&
      this.player.id !== this.simulation?.bluePartnerPlayerId
    )
  }

  buildPokemons() {
    this.simulation?.blueTeam.forEach((pkm, key) => {
      this.simulation?.id &&
        this.addPokemonEntitySprite(
          this.simulation.id,
          pkm,
          this.simulation.bluePlayerId,
          true
        )
    })

    this.simulation?.redTeam.forEach((pkm, key) => {
      this.simulation?.id &&
        this.addPokemonEntitySprite(
          this.simulation.id,
          pkm,
          this.simulation.redPlayerId,
          true
        )
    })
  }

  addPokemonEntitySprite(
    simulationId: string,
    pokemon: IPokemonEntity,
    playerId: string,
    isRebuildingFight = false
  ) {
    if (
      this.simulation?.id === simulationId &&
      this.pokemonSprites.has(pokemon.id) === false
    ) {
      const coordinates = transformEntityCoordinates(
        pokemon.positionX,
        pokemon.positionY,
        this.flip
      )
      const pokemonUI = new PokemonSprite(
        this.scene,
        coordinates[0],
        coordinates[1],
        pokemon,
        playerId,
        true,
        this.flip
      )
      pokemonUI.setVisible(this.simulation?.started ?? false)
      if (
        isReflectionTeam(this.scene.room?.state, this.simulation, pokemon.team)
      ) {
        applyReflectionLook(pokemonUI)
      }

      this.group.add(pokemonUI)
      this.pokemonSprites.set(pokemon.id, pokemonUI)
      if (
        this.reinforcementsExpected > 0 &&
        this.reinforcementPortal &&
        pokemon.team === this.reinforcementPortalTeam
      ) {
        this.reinforcementsExpected--
        pokemonUI.setScale(0)
        this.jumpAlongArc(pokemonUI, {
          fromX: this.reinforcementPortal.x,
          fromY: this.reinforcementPortal.y,
          toX: coordinates[0],
          toY: coordinates[1],
          fromScale: 0,
          toScale: 1,
          duration: REINFORCEMENT_JUMP_DURATION,
          delay: REINFORCEMENT_EMERGE_DELAY + Phaser.Math.Between(0, 250)
        })
      }
      if (
        pokemon.name === Pkm.FALINKS_BRASS ||
        pokemon.passive === Passive.AVALUGG
      ) {
        this.addTroopers(pokemon, pokemonUI, playerId)
      }
      if (pokemon.ridesSurfboard) {
        if (isRebuildingFight) {
          if (!hasOwnSurfboard(pokemon)) new Surfboard(this.scene, pokemonUI)
        } else this.surfIntoBattle(pokemonUI, pokemon)
      } else if (pokemon.action === PokemonActionState.BLOSSOM) {
        pokemonUI.blossomAnimation()
      } else if (pokemon.action === PokemonActionState.NEST) {
        pokemonUI.nestAnimation(true)
      } else {
        this.animationManager.animatePokemon(
          pokemonUI,
          pokemon.status.tree
            ? PokemonActionState.IDLE
            : PokemonActionState.WALK,
          this.flip
        )
      }
    }
  }

  openReinforcementPortal(event: {
    simulationId: string
    team: Team
    phase: "open" | "depart" | "arrive"
    count: number
  }) {
    if (this.simulation?.id !== event.simulationId) return

    if (event.phase === "open") {
      this.departurePortal = this.createReinforcementPortal(
        event.team,
        REINFORCEMENT_DEPARTURE_PORTAL_LIFETIME
      )
      return
    }

    if (event.phase === "depart") {
      const portal =
        this.departurePortal?.active === true
          ? this.departurePortal
          : this.createReinforcementPortal(
              event.team,
              REINFORCEMENT_JUMP_DURATION
            )
      this.pokemonSprites.forEach((sprite) => {
        const entity = sprite.pokemon as IPokemonEntity
        if (entity.team !== event.team || !sprite.visible) return
        this.jumpAlongArc(sprite, {
          fromX: sprite.x,
          fromY: sprite.y,
          toX: portal.x,
          toY: portal.y,
          fromScale: 1,
          toScale: 0,
          duration: REINFORCEMENT_JUMP_DURATION,
          delay: Phaser.Math.Between(0, 150),
          onComplete: () => sprite.setVisible(false)
        })
      })
      return
    }

    this.reinforcementPortal = this.createReinforcementPortal(
      event.team,
      REINFORCEMENT_ARRIVAL_PORTAL_LIFETIME
    )
    this.reinforcementPortalTeam = event.team
    this.reinforcementsExpected = event.count
  }

  createReinforcementPortal(team: Team, lifetime: number) {
    const [x, y] = transformEntityCoordinates(
      3.5,
      team === Team.BLUE_TEAM ? -0.5 : BOARD_HEIGHT - 0.5,
      this.flip
    )
    const portal = new Portal(this.scene, "reinforcement-portal", x, y)
    portal.setScale(0)
    this.group.add(portal)
    this.scene.tweens.chain({
      targets: portal,
      tweens: [
        {
          scale: REINFORCEMENT_PORTAL_SCALE,
          duration: REINFORCEMENT_PORTAL_OPEN_DURATION,
          ease: Phaser.Math.Easing.Sine.Out
        },
        {
          scale: 0,
          delay: lifetime,
          duration: REINFORCEMENT_PORTAL_OPEN_DURATION,
          ease: Phaser.Math.Easing.Quadratic.In
        }
      ],
      onComplete: () => {
        if (this.reinforcementPortal === portal) {
          this.reinforcementPortal = undefined
          this.reinforcementsExpected = 0
        }
        portal.destroy()
      }
    })
    return portal
  }

  jumpAlongArc(
    sprite: PokemonSprite,
    jump: {
      fromX: number
      fromY: number
      toX: number
      toY: number
      fromScale: number
      toScale: number
      duration: number
      delay: number
      onComplete?: () => void
    }
  ) {
    this.scene.time.delayedCall(jump.delay, () => {
      if (!sprite.active) return
      this.animationManager.animatePokemon(
        sprite,
        PokemonActionState.HOP,
        this.flip,
        false
      )
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: jump.duration,
        onUpdate: (tween) => {
          const progress = (tween.getValue() ?? 0) as number
          const arc = 4 * progress * (1 - progress) * REINFORCEMENT_JUMP_HEIGHT
          sprite.setPosition(
            Phaser.Math.Linear(jump.fromX, jump.toX, progress),
            Phaser.Math.Linear(jump.fromY, jump.toY, progress) - arc
          )
          sprite.setScale(
            Phaser.Math.Linear(jump.fromScale, jump.toScale, progress)
          )
        },
        onComplete: () => {
          if (!sprite.active) return
          sprite.setPosition(jump.toX, jump.toY).setScale(jump.toScale)
          sprite.animationLocked = false
          this.animationManager.animatePokemon(
            sprite,
            PokemonActionState.IDLE,
            this.flip
          )
          jump.onComplete?.()
        }
      })
    })
  }

  // Surge Surfer: the guardian hops off its chair, the opponent's from the
  // matching spot above the board, and lands on its surfboard
  surfIntoBattle(pokemonUI: PokemonSprite, pokemon: IPokemonEntity) {
    const rideSurfboard = () => {
      if (pokemonUI.active && !hasOwnSurfboard(pokemon)) {
        new Surfboard(this.scene, pokemonUI)
      }
    }
    if (REDUCED_MOTION) {
      rideSurfboard()
      return
    }
    const [toX, toY] = transformEntityCoordinates(
      pokemon.positionX,
      pokemon.positionY,
      this.flip
    )
    const [, topRowY] = transformEntityCoordinates(0, BOARD_HEIGHT - 1, false)
    const [, bottomRowY] = transformEntityCoordinates(0, 0, false)
    const isBottomTeam = (pokemon.team === Team.BLUE_TEAM) !== this.flip
    const fromY = isBottomTeam
      ? TIDE_GUARDIAN_SEAT_WORLD_Y
      : topRowY + bottomRowY - TIDE_GUARDIAN_SEAT_WORLD_Y
    pokemonUI.moveManager.setEnable(false)
    pokemonUI.setPosition(TIDE_GUARDIAN_SEAT_WORLD_X, fromY)
    this.jumpAlongArc(pokemonUI, {
      fromX: TIDE_GUARDIAN_SEAT_WORLD_X,
      fromY,
      toX,
      toY,
      fromScale: 1,
      toScale: 1,
      duration: TIDE_GUARDIAN_SURF_IN_DURATION,
      delay: 0,
      onComplete: () => {
        pokemonUI.moveManager.setEnable(true)
        rideSurfboard()
      }
    })
  }

  // GALE_WINGS: the embers left on the field rise, then fly into the gold counter
  collectGaleWingsEmbers(onCollected: () => void) {
    const embers = this.boardEventSprites
      .flat()
      .filter(
        (sprite) =>
          sprite.active && sprite.anims.currentAnim?.key === EffectEnum.EMBER
      )
    const goldCounter = this.getGoldCounterWorldPosition()
    if (embers.length === 0 || !goldCounter) {
      onCollected()
      return
    }
    const stagger = Math.min(
      GALE_WINGS_COLLECT_MAX_STAGGER,
      GALE_WINGS_COLLECT_TOTAL_STAGGER / embers.length
    )
    embers.forEach((ember, index) => {
      ember.setDepth(DEPTH.ABILITY)
      this.scene.tweens.chain({
        targets: ember,
        tweens: [
          {
            y: ember.y - GALE_WINGS_COLLECT_RISE,
            duration: GALE_WINGS_COLLECT_RISE_DURATION,
            delay: index * stagger,
            ease: "Sine.easeOut"
          },
          {
            x: goldCounter.x,
            y: goldCounter.y,
            scale: 1,
            duration: GALE_WINGS_COLLECT_FLIGHT_DURATION,
            ease: "Sine.easeIn"
          }
        ],
        onComplete: () => ember.setVisible(false)
      })
    })
    this.scene.time.delayedCall(
      (embers.length - 1) * stagger +
        GALE_WINGS_COLLECT_RISE_DURATION +
        GALE_WINGS_COLLECT_FLIGHT_DURATION -
        GALE_WINGS_COLLECT_TOAST_LEAD,
      onCollected
    )
  }

  getGoldCounterWorldPosition() {
    const goldCounter = document.getElementById("game-money-info")
    if (!goldCounter) return null
    const counterRect = goldCounter.getBoundingClientRect()
    const canvasRect = this.scene.game.canvas.getBoundingClientRect()
    const screenX =
      ((counterRect.left + counterRect.width / 2 - canvasRect.left) *
        this.scene.scale.width) /
      canvasRect.width
    const screenY =
      ((counterRect.top + counterRect.height / 2 - canvasRect.top) *
        this.scene.scale.height) /
      canvasRect.height
    return this.scene.cameras.main.getWorldPoint(screenX, screenY)
  }

  clear() {
    this.reinforcementPortal = undefined
    this.departurePortal = undefined
    this.reinforcementsExpected = 0
    this.group.clear(true, true)
    this.boardEventSprites = Array.from(
      { length: BOARD_WIDTH * BOARD_HEIGHT },
      () => []
    )
    this.pokemonSprites.clear()
    removeKiAuraCloakTextures(this.scene)
    this.closeTooltips()
  }

  closeTooltips() {
    this.pokemonSprites.forEach((pokemon) => {
      if (pokemon.detail) {
        pokemon.closeDetail()
      }
    })
  }

  removePokemon(simulationId: string, pokemon: IPokemonEntity) {
    if (
      this.simulation?.id == simulationId &&
      this.pokemonSprites.has(pokemon.id)
    ) {
      const pokemonSprite = this.pokemonSprites.get(pokemon.id)!
      if (
        pokemon.passive === Passive.INANIMATE &&
        (this.simulation.blueTeam.has(pokemon.id) ||
          this.simulation.redTeam.has(pokemon.id))
      ) {
        // pillar is thrown, skip death animation
        setTimeout(() => pokemonSprite.destroy(), 500)
      } else {
        this.animationManager.animatePokemon(
          pokemonSprite,
          PokemonActionState.HURT,
          this.flip
        )
        pokemonSprite.deathAnimation()
      }
    }
  }

  updatePokemonItems(simulationId: string, pokemon: IPokemonEntity) {
    if (
      this.simulation?.id === simulationId &&
      this.pokemonSprites.has(pokemon.id)
    ) {
      const pkm = this.pokemonSprites.get(pokemon.id)!
      pkm.itemsContainer.render(pokemon.items)
    }
  }

  changeStatus(
    simulationId: string,
    pokemon: IPokemonEntity,
    field: NonFunctionPropNames<Status>,
    previousValue: any
  ) {
    if (pokemon.passive === Passive.INANIMATE) return // No animation for statuses for inanimate pokemons
    if (
      this.simulation?.id == simulationId &&
      this.pokemonSprites.has(pokemon.id)
    ) {
      const pkm = this.pokemonSprites.get(pokemon.id)!
      if (field === "poisonStacks") {
        if (pokemon.status.poisonStacks > 0) {
          pkm.addPoison(pokemon.status.poisonStacks)
        } else {
          pkm.removePoison()
        }
      } else if (field === "sleep") {
        if (pokemon.status.sleep) {
          pkm.addSleep()
          this.animationManager.animatePokemon(
            pkm,
            PokemonActionState.SLEEP,
            this.flip
          )
        } else {
          pkm.removeSleep()
        }
      } else if (field === "burn") {
        if (pokemon.status.burn) {
          pkm.addBurn()
        } else {
          pkm.removeBurn()
        }
      } else if (field === "silence") {
        if (pokemon.status.silence) {
          pkm.addSilence()
        } else {
          pkm.removeSilence()
        }
      } else if (field === "fatigue") {
        if (pokemon.status.fatigue) {
          pkm.addFatigue()
        } else {
          pkm.removeFatigue()
        }
      } else if (field === "confusion") {
        if (pokemon.status.confusion) {
          pkm.addConfusion()
        } else {
          pkm.removeConfusion()
        }
      } else if (field === "freeze") {
        if (pokemon.status.freeze) {
          pkm.addFreeze()
        } else {
          pkm.removeFreeze()
        }
      } else if (field === "protect") {
        if (pokemon.status.protect) {
          pkm.addProtect()
        } else {
          pkm.removeProtect()
        }
      } else if (field === "skydiving") {
        if (pokemon.status.skydiving) {
          pkm.skydiveUp()
        } else {
          pkm.skydiveDown()
        }
      } else if (field === "vanishing") {
        if (pokemon.status.vanishing) {
          pkm.vanish()
        } else {
          pkm.unvanish()
        }
      } else if (field === "wound") {
        if (pokemon.status.wound) {
          pkm.addWound()
        } else {
          pkm.removeWound()
        }
      } else if (field === "resurrection") {
        if (pokemon.status.resurrection) {
          pkm.addResurrection()
        } else {
          pkm.removeResurrection()
        }
      } else if (field === "resurrecting") {
        if (pokemon.status.resurrecting) {
          pkm.resurrectAnimation()
        } else {
          pkm.animationLocked = false
        }
      } else if (field === "paralysis") {
        if (pokemon.status.paralysis) {
          pkm.addParalysis()
        } else {
          pkm.removeParalysis()
        }
      } else if (field === "pokerus") {
        if (pokemon.status.pokerus) {
          pkm.addPokerus()
        } else {
          pkm.removePokerus()
        }
      } else if (field === "possessed") {
        if (pokemon.status.possessed) {
          pkm.addPossessed()
        } else if (previousValue === true) {
          pkm.removePossessed()
        }
      } else if (field === "locked") {
        if (pokemon.status.locked) {
          pkm.addLocked()
        } else {
          pkm.removeLocked()
        }
      } else if (field === "blinded") {
        if (pokemon.status.blinded) {
          pkm.addBlinded()
        } else {
          pkm.removeBlinded()
        }
      } else if (field === "armorReduction") {
        if (pokemon.status.armorReduction) {
          pkm.addArmorReduction()
        } else {
          pkm.removeArmorReduction()
        }
      } else if (field === "charm") {
        if (pokemon.status.charm) {
          pkm.addCharm()
        } else {
          pkm.removeCharm()
        }
      } else if (field === "fear") {
        if (pokemon.status.fear) {
          pkm.addFear()
        } else {
          pkm.removeFear()
        }
      } else if (field === "flinch") {
        if (pokemon.status.flinch) {
          pkm.addFlinch()
        } else {
          pkm.removeFlinch()
        }
      } else if (field === "runeProtect") {
        if (pokemon.status.runeProtect) {
          pkm.addRuneProtect()
        } else {
          pkm.removeRuneProtect()
        }
      } else if (field === "curse") {
        if (pokemon.status.curse) {
          pkm.addCurse()
        } else {
          pkm.removeCurse()
        }
      } else if (field === "hexFirst") {
        if (pokemon.status.hexFirst) pkm.addHexMark(0)
      } else if (field === "hexSecond") {
        if (pokemon.status.hexSecond) pkm.addHexMark(1)
      } else if (field === "hexPlagued") {
        if (pokemon.status.hexPlagued) pkm.addPlagueMark()
        else pkm.removePlagueMark()
      } else if (field === "curseFate") {
        if (pokemon.status.curseFate) {
          pkm.addCurseFate()
        }
      } else if (field === "spikeArmor") {
        if (pokemon.status.spikeArmor) {
          pkm.addReflectShieldAnim()
        } else {
          pkm.removeReflectShieldAnim()
        }
      } else if (field === "magicBounce") {
        if (pokemon.status.magicBounce) {
          pkm.addReflectShieldAnim(0xffa0ff)
        } else {
          pkm.removeReflectShieldAnim()
        }
      } else if (field === "light") {
        if (pokemon.status.light) {
          pkm.addLight(pokemon.status.lightTint)
        } else {
          pkm.removeLight()
        }
      } else if (field === "reflect") {
        if (pokemon.status.reflect) {
          pkm.addReflectShieldAnim(0xff3030)
        } else {
          pkm.removeReflectShieldAnim()
        }
      } else if (field === "electricField") {
        if (pokemon.status.electricField) {
          pkm.addElectricField()
        } else {
          pkm.removeElectricField()
        }
      } else if (field === "psychicField") {
        if (pokemon.status.psychicField) {
          pkm.addPsychicField()
        } else {
          pkm.removePsychicField()
        }
      } else if (field === "grassField") {
        if (pokemon.status.grassField) {
          pkm.addGrassField()
        } else {
          pkm.removeGrassField()
        }
      } else if (field === "fairyField") {
        if (pokemon.status.fairyField) {
          pkm.addFairyField()
        } else {
          pkm.removeFairyField()
        }
      } else if (field === "enraged") {
        if (pokemon.status.enraged) {
          pkm.addRageEffect()
        } else if (previousValue === true) {
          pkm.removeRageEffect(pokemon.items.has(Item.BERSERK_GENE))
        }
      } else if (field === "untargettable") {
        pkm.sprite.setAlpha(pokemon.status.untargettable ? 0.5 : 1)
      }

      if (pkm.detail instanceof GamePokemonDetailDOMWrapper) {
        pkm.detail.updatePokemon(pokemon)
      }
    }
  }

  changeCount(
    simulationId: string,
    pokemon: IPokemonEntity,
    field: NonFunctionPropNames<Count>,
    value: number,
    previousValue: number
  ) {
    // logger.debug(field, value);
    if (
      this.simulation?.id == simulationId &&
      this.group &&
      this.scene.sys.isActive() &&
      this.pokemonSprites.has(pokemon.id)
    ) {
      const pkm = this.pokemonSprites.get(pokemon.id)!
      if (field == "crit") {
        if (value != 0) {
          this.displayCriticalHit(pkm.x, pkm.y)
        }
      } else if (field == "dodgeCount") {
        if (value != 0) {
          this.displayDodge(pkm.x, pkm.y)
        }
      } else if (field == "ult") {
        if (value != 0) {
          pkm.specialAttackAnimation(pokemon)
        }
        pkm.itemsContainer.updateCount(Item.AQUA_EGG, value)
      } else if (field === "fieldCount") {
        if (value != 0) {
          this.displayAbilityOnPokemon("FIELD_DEATH", pkm)
        }
      } else if (field === "fightingThrowCharge") {
        if (
          pokemon.effects.has(EffectEnum.GUTS) ||
          pokemon.effects.has(EffectEnum.STURDY) ||
          pokemon.effects.has(EffectEnum.DEFIANT) ||
          pokemon.effects.has(EffectEnum.COACHING)
        ) {
          pkm.updateKiAura(value)
        }
      } else if (field === "fairyCritCount") {
        if (value != 0) {
          this.displayAbilityOnPokemon("FAIRY_CRIT", pkm)
        }
      } else if (field === "starDustCount") {
        if (value !== 0) {
          this.displayAbilityOnPokemon("STAR_DUST", pkm)
        }
      } else if (field === "spellBlockedCount") {
        if (value != 0) {
          this.displayBlockedSpell(pkm.x, pkm.y)
        }
      } else if (field === "manaBurnCount") {
        if (value != 0) {
          this.displayManaBurn(pkm.x, pkm.y)
        }
      } else if (field === "moneyCount") {
        if (value > 0) {
          this.scene.displayMoneyGain(pkm.x, pkm.y, value - previousValue)
        }
      } else if (field === "amuletCoinCount") {
        if (value > 0) {
          pkm.itemsContainer.updateCount(Item.AMULET_COIN, value)
        }
      } else if (field === "bottleCapCount") {
        if (value > 0) {
          pkm.itemsContainer.updateCount(Item.GOLD_BOTTLE_CAP, value)
        }
      } else if (field === "boosterEnergyCount") {
        if (value > 0) {
          pkm.itemsContainer.updateCount(Item.BOOSTER_ENERGY, value)
        }
      } else if (field === "expCharmCount") {
        if (value > 0) {
          pkm.itemsContainer.updateCount(Item.EXP_CHARM, value)
        }
      } else if (field === "attackCount") {
        if (value !== 0) {
          if (
            pkm.action == PokemonActionState.ATTACK &&
            pkm.targetX !== null &&
            pkm.targetY !== null
          ) {
            const { delayBeforeShoot, travelTime } = getAttackTimings(pokemon)
            pkm.attackAnimation(
              pokemon.targetX,
              pokemon.targetY,
              delayBeforeShoot,
              travelTime
            )
          }
        }
      } else if (field === "tripleAttackCount") {
        if (value !== 0) {
          this.displayTripleAttack(pkm.x, pkm.y)
        }
      } else if (field === "upgradeCount") {
        pkm.itemsContainer.updateCount(Item.UPGRADE, value)
      } else if (field === "wideLensCount") {
        pkm.itemsContainer.updateCount(Item.WIDE_LENS, value)
      } else if (field === "soulDewCount") {
        pkm.itemsContainer.updateCount(Item.SOUL_DEW, value)
      } else if (field === "muscleBandCount") {
        pkm.itemsContainer.updateCount(Item.MUSCLE_BAND, value)
      } else if (field === "machRibbonCount") {
        pkm.itemsContainer.updateCount(Item.MACH_RIBBON, value)
      } else if (field === "gripClawCount") {
        pkm.itemsContainer.updateCount(Item.GRIP_CLAW, value, true)
      }
    }
  }

  changePokemon<F extends keyof IPokemonEntity>(
    simulationId: string,
    pokemon: IPokemonEntity,
    field: F,
    value: IPokemonEntity[F],
    previousValue?: IPokemonEntity[F]
  ) {
    if (
      this.scene.sys.isActive() &&
      this.simulation?.id == simulationId &&
      this.pokemonSprites.has(pokemon.id)
    ) {
      const pkmSprite = this.pokemonSprites.get(pokemon.id)!

      switch (field) {
        case "positionX":
        case "positionY":
          {
            // logger.debug(pokemon.positionX, pokemon.positionY);
            const coordinates = transformEntityCoordinates(
              pokemon.positionX,
              pokemon.positionY,
              this.flip
            )
            if (pokemon.skill === Ability.TELEPORT || pkmSprite.isTeleporting) {
              pkmSprite.x = coordinates[0]
              pkmSprite.y = coordinates[1]
              pkmSprite.specialAttackAnimation(pokemon)
              pkmSprite.isTeleporting = false
            } else if (!pokemon.status.skydiving && !pkmSprite.isDashing) {
              const walkingSpeed =
                2 *
                // not run by tweens, so their time scale does not slow it
                (this.scene.fightSpeed || 1) *
                getMoveSpeed(pokemon) *
                Math.max(
                  Math.abs(pkmSprite.x - coordinates[0]),
                  Math.abs(pkmSprite.y - coordinates[1])
                )
              pkmSprite.moveManager.setSpeed(walkingSpeed)
              pkmSprite.moveManager.moveTo(coordinates[0], coordinates[1])
              if (pkmSprite.troopers) {
                pkmSprite.troopers.forEach((trooper, i) => {
                  trooper.moveManager.setSpeed(walkingSpeed)
                  const { dx, dy } = TroopersDeltaPositions[trooper.name]?.(
                    i,
                    pkmSprite.orientation
                  ) ?? {
                    dx: 0,
                    dy: 0
                  }
                  trooper.moveManager.moveTo(
                    coordinates[0] + dx,
                    coordinates[1] + dy
                  )
                })
              }
            }
          }
          break

        case "awakening":
          // Awakened Pokémon keep their crystal during the fight.
          if (pokemon.awakening !== Awakening.NONE) {
            pkmSprite.setAwakening(3, "", pokemon.awakening)
          }
          break

        case "icyReflectionCharge":
          pkmSprite.lifebar?.setIcyReflectionCharge(pokemon.icyReflectionCharge)
          break

        case "combatBlessingTimer":
          pkmSprite.lifebar?.setCombatBlessingTimer(pokemon.combatBlessingTimer)
          break

        case "focusPunchCharge":
          pkmSprite.lifebar?.setFocusPunchCharge(pokemon.focusPunchCharge)
          break

        case "trueDamageMarkTimer":
          pkmSprite.lifebar?.setTrueDamageMarkTimer(pokemon.trueDamageMarkTimer)
          break
        case "lodgedFangs":
          pkmSprite.lifebar?.setLodgedFangs(pokemon.lodgedFangs)
          break

        case "guildBountyAura":
          pkmSprite.setGuildBountyAura(pokemon.guildBountyAura)
          break

        case "centerStageSpotlight":
          if (pokemon.centerStageSpotlight) pkmSprite.addCenterStageSpotlight()
          else pkmSprite.removeCenterStageSpotlight()
          break

        case "orientation": {
          if (pkmSprite.orientation !== pokemon.orientation) {
            pkmSprite.orientation = pokemon.orientation
            if (pokemon.action !== PokemonActionState.SLEEP) {
              this.animationManager.animatePokemon(
                pkmSprite,
                pokemon.action,
                this.flip
              )
            }
            if (pkmSprite.troopers) {
              pkmSprite.troopers.forEach((trooper, i) => {
                trooper.orientation = pokemon.orientation
              })
            }
          }
          break
        }

        case "action":
          if (pkmSprite.action !== pokemon.action) {
            pkmSprite.action = pokemon.action
            this.animationManager.animatePokemon(
              pkmSprite,
              pokemon.action,
              this.flip
            )
          }
          break

        case "ap":
          if (previousValue != null && value && value > previousValue) {
            pkmSprite.displayBoost(Stat.AP)
          }
          break

        case "isOnCriticalPath":
          if (value) {
            pkmSprite.addCriticalPathMark()
          } else {
            pkmSprite.removeCriticalPathMark()
          }
          break

        case "isBlessedHero":
          if (value) {
            pkmSprite.addBlessedHeroMark()
          } else {
            pkmSprite.removeBlessedHeroMark()
          }
          break

        case "isChosenOne":
          if (value) {
            pkmSprite.addBlessedHeroMark("chosen-one")
          } else {
            pkmSprite.removeBlessedHeroMark()
          }
          break

        case "speed":
          if (previousValue != null && value && value > previousValue) {
            pkmSprite.displayBoost(Stat.SPEED)
          }
          break

        case "maxHP": {
          const baseHP = getPokemonData(pokemon.name).hp
          const scale = 2 * Math.sqrt(1 + (pokemon.maxHP - baseHP) / baseHP)
          pkmSprite.sprite.setScale(scale)
          pkmSprite.lifebar?.setMaxHp(pokemon.maxHP)
          break
        }
        case "hp":
          pkmSprite.lifebar?.setHp(Number(value))
          break
        case "shield":
          if (pokemon.shield >= 0) {
            if (previousValue != null && value && value > previousValue) {
              pkmSprite.displayBoost(Stat.SHIELD)
            }
            pkmSprite.lifebar?.setShield(Number(value))
          }
          break
        case "pp":
          pkmSprite.lifebar?.setPP(
            max(pokemon.maxPP)(value as IPokemonEntity["pp"])
          )
          break
        case "maxPP":
          pkmSprite.lifebar?.setMaxPP(pokemon.maxPP)
          break
        case "atk":
          if (previousValue != null && value && value > previousValue) {
            pkmSprite.displayBoost(Stat.ATK)
          }
          break
        case "def":
          if (previousValue != null && value && value > previousValue) {
            pkmSprite.displayBoost(Stat.DEF)
          }
          break
        case "speDef":
          if (previousValue != null && value && value > previousValue) {
            pkmSprite.displayBoost(Stat.SPE_DEF)
          }
          break
        case "targetX":
          if (pokemon.targetX >= 0) {
            pkmSprite.targetX = pokemon.targetX
          } else {
            pkmSprite.targetX = null
          }
          break
        case "targetY":
          if (pokemon.targetY >= 0) {
            pkmSprite.targetY = pokemon.targetY
          } else {
            pkmSprite.targetY = null
          }
          break
        case "team":
          if (pkmSprite.lifebar) {
            pkmSprite.lifebar.setTeam(
              value as IPokemonEntity["team"],
              this.flip
            )
          }
          break
        case "index":
          if (previousValue !== value) {
            // transformation or evolution mid-fight
            // unload previous index animations
            pkmSprite.unloadAnimations(
              this.scene,
              previousValue as IPokemonEntity["index"],
              getSpriteTint(previousValue as string, pkmSprite.pokemon.shiny) // previous tint is still used here, this is the one we need to unload
            )
            pkmSprite.attackSprite =
              PokemonAnimations[PkmByIndex[value as string]]?.attackSprite ??
              pkmSprite.attackSprite
            // load the new ones
            pkmSprite.lazyLoadAnimations(this.scene).then(() => {
              pkmSprite.animationLocked = false
              if (previousValue !== undefined) {
                pkmSprite.evolutionAnimation()
              } else {
                this.animationManager.animatePokemon(
                  pkmSprite,
                  pkmSprite.pokemon.action,
                  this.flip,
                  false
                )
              }
            })
          }
          break
        case "shiny":
          if (pkmSprite.pokemon.shiny !== value) {
            this.animationManager.animatePokemon(
              pkmSprite,
              PokemonActionState.IDLE,
              this.flip,
              false
            )
          }
          break
      }

      if (pkmSprite.detail instanceof GamePokemonDetailDOMWrapper) {
        pkmSprite.detail.updatePokemon(pkmSprite.pokemon)
      }
    }
  }

  displayDodge(x: number, y: number) {
    const textStyle = {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#FFFFFF",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const crit = this.scene.add.existing(
      new GameObjects.Text(this.scene, x - 40, y - 50, "DODGE !", textStyle)
    )
    crit.setDepth(DEPTH.TEXT)
    this.scene.add.tween({
      targets: [crit],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        crit.destroy()
      }
    })
  }

  displayCriticalHit(x: number, y: number) {
    const textStyle = {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#FF0000",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const crit = this.scene.add.existing(
      new GameObjects.Text(this.scene, x - 25, y - 50, "CRIT !", textStyle)
    )
    crit.setDepth(DEPTH.TEXT)
    this.scene.add.tween({
      targets: [crit],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        crit.destroy()
      }
    })
  }

  displayBlockedSpell(x: number, y: number) {
    const textStyle = {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#007BA7",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const blockedSpell = this.scene.add.existing(
      new GameObjects.Text(this.scene, x - 30, y - 50, "Block!", textStyle)
    )
    blockedSpell.setDepth(DEPTH.TEXT)
    this.scene.add.tween({
      targets: [blockedSpell],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        blockedSpell.destroy()
      }
    })
  }

  displayManaBurn(x: number, y: number) {
    const textStyle = {
      fontSize: "20px",
      fontFamily: "Verdana",
      color: "#9f40ff",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const manaBurn = this.scene.add.existing(
      new GameObjects.Text(this.scene, x - 30, y - 50, "Burn!", textStyle)
    )
    manaBurn.setDepth(DEPTH.TEXT)
    this.scene.add.tween({
      targets: [manaBurn],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        manaBurn.destroy()
      }
    })
  }

  displayTripleAttack(x: number, y: number) {
    const textStyle = {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#FFFF00",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const tripleAttack = this.scene.add.existing(
      new GameObjects.Text(this.scene, x - 30, y - 50, "ZAP!", textStyle)
    )
    tripleAttack.setDepth(DEPTH.TEXT_MINOR)
    this.scene.add.tween({
      targets: [tripleAttack],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        tripleAttack.destroy()
      }
    })
  }

  displayAbility(args: {
    id: string
    skill: Ability | string
    ap?: number
    orientation: Orientation
    positionX: number
    positionY: number
    targetX?: number
    targetY?: number
    delay?: number
    casterId?: string
    waveSynergies?: Synergy[]
    data?: Record<string, number>
  }) {
    if (this.simulation?.id === args.id && args.skill) {
      displayAbility({
        scene: this.scene,
        pokemonsOnBoard: this.group
          .getChildren()
          .filter((child) => child instanceof PokemonSprite),
        ability: args.skill,
        ap: args.ap ?? 0,
        orientation: args.orientation,
        positionX: args.positionX,
        positionY: args.positionY,
        targetX: args.targetX ?? -1,
        targetY: args.targetY ?? -1,
        flip: this.flip,
        delay: args.delay ?? -1,
        casterId: args.casterId,
        waveSynergies: args.waveSynergies,
        data: args.data
      })
    }
  }

  displayAbilityOnPokemon(ability: Ability | string, pkmSprite: PokemonSprite) {
    displayAbility({
      scene: this.scene,
      pokemonsOnBoard: [pkmSprite],
      ability,
      ap: pkmSprite.pokemon.ap,
      orientation: pkmSprite.orientation,
      positionX: pkmSprite.positionX,
      positionY: pkmSprite.positionY,
      targetX: pkmSprite.targetX ?? -1,
      targetY: pkmSprite.targetY ?? -1,
      flip: this.flip
    })
  }

  removeBoardEvent(event: IBoardEvent) {
    const index = event.y * BOARD_WIDTH + event.x
    if (event.effect === null) {
      // Clear all effects on this cell
      this.boardEventSprites[index].forEach((sprite) => {
        sprite.destroy()
      })
      this.boardEventSprites[index] = []
    } else {
      // Clear specific effect
      this.boardEventSprites[index].forEach((sprite) => {
        if (
          sprite.texture.key === "abilities" &&
          sprite.frame.name.includes(event.effect)
        ) {
          sprite.destroy()
        }
      })
    }
  }

  displayTideWaveTreasure(x: number, y: number, item: Item) {
    const [treasureX, treasureY] = transformEntityCoordinates(x, y, this.flip)
    const shine = this.scene.add.sprite(treasureX, treasureY, "shine")
    shine.setScale(2).setDepth(DEPTH.ITEM_FOUND)
    shine.play("shine")
    const itemSprite = this.scene.add.sprite(
      treasureX,
      treasureY,
      "item",
      item + ".png"
    )
    itemSprite.setScale(0.75).setDepth(DEPTH.ITEM_FOUND)
    this.scene.tweens.add({
      targets: [itemSprite, shine],
      ease: Phaser.Math.Easing.Quadratic.Out,
      duration: 1000,
      y: treasureY - 70,
      onComplete: () => {
        this.scene.time.delayedCall(2000, () => {
          itemSprite.destroy()
          shine.destroy()
          const treasureGold = TIDE_WAVE_TREASURE_GOLD[item]
          if (treasureGold) {
            this.scene.displayMoneyGain(
              treasureX,
              treasureY - 70,
              treasureGold
            )
          }
        })
      }
    })
  }

  displayBoardEvent(event: IBoardEvent) {
    const coordinates = transformEntityCoordinates(event.x, event.y, this.flip)
    const index = event.y * BOARD_WIDTH + event.x

    if (event.effect === EffectEnum.LIGHTNING_STRIKE) {
      strikeWeatherBolt(this.scene, coordinates)
    }

    if (event.effect === EffectEnum.SMOKE) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        "SMOKE/000.png"
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
      sprite.anims.play(EffectEnum.SMOKE)
      sprite.setScale(3, 3)
      sprite.setAlpha(0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 0.8,
        duration: 500
      })
    }

    if (event.effect === EffectEnum.POISON_GAS) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        `${EffectEnum.SMOKE}/000.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
      sprite.setScale(3, 3)
      sprite.anims.play(EffectEnum.SMOKE)
      sprite.setTint(0xa0ff20)
      sprite.setFlipX(true)
      sprite.setAlpha(0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 0.5,
        duration: 500,
        delay: (8 - coordinates[1]) * 100
      })
    }

    if (event.effect === EffectEnum.STRANGE_STEAM_BOARD_EFFECT) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        `${EffectEnum.SMOKE}/000.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
      sprite.setScale(3, 3)
      sprite.anims.play(EffectEnum.SMOKE)
      sprite.setTint(0xff20a0)
      sprite.setFlipY(true)
      sprite.setAlpha(0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 0.4,
        duration: 500,
        delay: (8 - coordinates[1]) * 100
      })
    }

    if (event.effect === EffectEnum.STEALTH_ROCKS) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        "STEALTH_ROCKS/013.png"
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
      sprite.setScale(1, 1)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: 1000
      })
    }

    if (event.effect === EffectEnum.SPIKES) {
      const spikesAlreadyOnCell = this.boardEventSprites[index].filter(
        (sprite) => sprite.active && sprite.frame.name === "SPIKES/001.png"
      ).length
      const [offsetX, offsetY] =
        SPIKES_STACK_OFFSETS[spikesAlreadyOnCell] ?? SPIKES_STACK_OFFSETS[0]
      const sprite = this.scene.add.sprite(
        coordinates[0] + offsetX,
        coordinates[1] + offsetY,
        "abilities",
        "SPIKES/001.png"
      )
      sprite
        .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        .setOrigin(0.5, 0.5)
        .setScale(0, 0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: 500,
        scaleX: 1,
        scaleY: 1
      })
    }

    if (event.effect === EffectEnum.TOXIC_SPIKES) {
      const spriteNumber = pickRandomIn([0, 1, 2]).toString()
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1] + 16,
        "abilities",
        "TOXIC_SPIKES/00" + spriteNumber + ".png"
      )
      sprite
        .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        .setOrigin(0.5, 0.5)
        .setScale(0, 0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: 500,
        scaleX: 2,
        scaleY: 2
      })
    }

    if (event.effect === EffectEnum.STICKY_WEB) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        `${EffectEnum.STICKY_WEB}/000.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_POKEMON_LEVEL)
      sprite.setScale(3, 3)
      sprite.anims.play(EffectEnum.STICKY_WEB)
      sprite.setAlpha(0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 0.4,
        duration: 1000
      })
    }

    if (event.effect === EffectEnum.COTTON_BALL) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        `${Ability.COTTON_SPORE}/025.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
      sprite.setScale(2, 2)
      sprite.setAlpha(0)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 0.5,
        duration: 1000
      })
    }

    if (event.effect === EffectEnum.HAIL) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        `${EffectEnum.HAIL}/000.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL).setScale(1).setAlpha(0)
      sprite.anims.play(EffectEnum.HAIL)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: 800
      })
    }

    if (event.effect === EffectEnum.EMBER) {
      const sprite = this.scene.add.sprite(
        coordinates[0],
        coordinates[1] + 12,
        "abilities",
        `${EffectEnum.EMBER}/000.png`
      )
      sprite.setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL).setScale(2).setAlpha(0)
      sprite.anims.play(EffectEnum.EMBER)
      this.boardEventSprites[index].push(sprite)
      this.group.add(sprite)

      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: 800
      })
    }

    if (event.effect === EffectEnum.METEOR_SHOWER) {
      const [cx, cy] = coordinates
      const field = CELL_WIDTH * 2.7 // covers the 3x3 impact area

      // soft radial texture (feathered edges) shared by the shadow + heat glow,
      // so neither reads as a hard-edged blob against the pixel art
      const soft = 256
      const softKey = "soft-radial"
      if (!this.scene.textures.exists(softKey)) {
        const tex = this.scene.textures.createCanvas(softKey, soft, soft)
        if (tex) {
          const ctx = tex.getContext()
          const r = soft / 2
          const g = ctx.createRadialGradient(r, r, 0, r, r, r)
          g.addColorStop(0, "rgba(255,255,255,1)")
          g.addColorStop(0.5, "rgba(255,255,255,0.5)")
          g.addColorStop(1, "rgba(255,255,255,0)")
          ctx.fillStyle = g
          ctx.fillRect(0, 0, soft, soft)
          tex.refresh()
        }
      }

      // 2. the DRACO_METEOR clip already has the fall + impact baked in, so we
      // play it in place at the cell and let it run to completion
      const meteor = this.scene.add.sprite(
        cx,
        cy,
        "abilities",
        `${Ability.DRACO_METEOR}/000.png`
      )
      meteor.setDepth(DEPTH.WEATHER_FX).setOrigin(0.5, 0.9).setScale(2.2)
      meteor.anims.play(Ability.DRACO_METEOR)
      const fallDuration = meteor.anims.currentAnim?.duration ?? 500

      // 1. soft dark shadow telegraph on the ground, growing in as it descends
      const shSX = field / soft
      const shSY = (field * 0.5) / soft
      const shadow = this.scene.add
        .image(cx, cy, softKey)
        .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        .setTint(0x140a06)
        .setAlpha(0.12)
        .setScale(shSX * 0.4, shSY * 0.4)
      this.scene.tweens.add({
        targets: shadow,
        scaleX: shSX,
        scaleY: shSY,
        alpha: 0.4,
        duration: fallDuration,
        ease: "quad.in"
      })

      // 3. soft lingering heat glow — blooms during the impact frames (a bit
      // before the clip fully ends), then dwells to show the searing heat
      this.scene.time.delayedCall(Math.max(0, fallDuration - 250), () => {
        // clear the telegraph shadow as the meteor lands
        this.scene.tweens.add({
          targets: shadow,
          alpha: 0,
          duration: 180,
          onComplete: () => shadow.destroy()
        })
        const htSX = (field * 0.85) / soft
        const htSY = (field * 0.45) / soft
        const heat = this.scene.add
          .image(cx, cy, softKey)
          .setDepth(DEPTH.WEATHER_FX)
          .setTint(0xff7020)
          .setBlendMode(Phaser.BlendModes.SCREEN)
          .setAlpha(0.6)
          .setScale(htSX, htSY)
        this.scene.tweens.add({
          targets: heat,
          alpha: 0,
          scaleX: htSX * 1.25,
          scaleY: htSY * 1.25,
          duration: 1500,
          ease: "sine.out",
          onComplete: () => heat.destroy()
        })
      })

      meteor.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        meteor.destroy()
      })
    }
  }

  clearBoardEvents() {
    this.boardEventSprites.forEach((spritesOnCell, index) => {
      spritesOnCell.forEach((sprite) => {
        this.group.remove(sprite, true, true)
      })
    })
    this.boardEventSprites = Array.from(
      { length: BOARD_WIDTH * BOARD_HEIGHT },
      () => []
    )
  }

  displayDamage({
    x,
    y,
    amount,
    type,
    index,
    id,
    sourceId,
    hideHitSprite
  }: {
    x: number
    y: number
    amount: number
    type: AttackType
    index: string
    id: string
    sourceId?: string
    hideHitSprite?: boolean
  }) {
    if (this.simulation?.id === id) {
      const coordinates = transformEntityCoordinates(x, y, this.flip)
      const color =
        type === AttackType.PHYSICAL
          ? "#e76e55" // should be the same than var(--color-physical) but phaser cant use css variables
          : type === AttackType.SPECIAL
            ? "#5f9ff9" // should be the same than var(--color-special) but phaser cant use css variables
            : "#f7d51d" // should be the same than var(--color-true) but phaser cant use css variables
      // board effects (sourceId) show their icon; regular hits show the attacker portrait
      const portraitKey = sourceId
        ? `effect-icon-${sourceId}`
        : `portrait-${index}`
      // effect icons are monochrome svgs, so fill them with the damage color
      const tintFill = sourceId
        ? Number.parseInt(color.slice(1), 16)
        : undefined
      this.displayTween(color, coordinates, portraitKey, amount, tintFill)
      if (hideHitSprite) return
      displayHit(
        this.scene,
        PokemonAnimations[PkmByIndex[index]]?.hitSprite ??
          DEFAULT_POKEMON_ANIMATION_CONFIG.hitSprite,
        coordinates[0],
        coordinates[1],
        this.flip
      )
    }
  }

  displayHeal({
    x,
    y,
    amount,
    type,
    index,
    id
  }: {
    type: HealType
    id: string
    x: number
    y: number
    index: string
    amount: number
  }) {
    if (this.simulation?.id === id) {
      const coordinates = transformEntityCoordinates(x, y, this.flip)
      const color = type === HealType.HEAL ? "#92cc41" : "#8d8d8d"
      this.displayTween(color, coordinates, `portrait-${index}`, amount)
    }
  }

  displayTween(
    color: string,
    coordinates: number[],
    portraitKey: string,
    amount: number,
    tintFill?: number
  ) {
    if (!this.scene.sys.displayList) return // prevents an exception
    const fontSize =
      amount < 10
        ? "20px"
        : amount < 20
          ? "25px"
          : amount < 30
            ? "30px"
            : amount < 50
              ? "35px"
              : "40px"
    const textStyle = {
      fontSize: fontSize,
      fontFamily: "Verdana",
      color: color,
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const dy = Math.round(50 * (Math.random() - 0.5))

    const text = this.scene.add.existing(
      new GameObjects.Text(this.scene, 25, 0, amount.toFixed(0), textStyle)
    )
    text.setDepth(DEPTH.DAMAGE_TEXT)
    const children: GameObjects.GameObject[] = [text]

    // portraitKey is either an attacker portrait or a board-effect icon; skip
    // the image if its texture isn't loaded (e.g. a not-yet-added effect svg)
    if (this.scene.textures.exists(portraitKey)) {
      const image = this.scene.add.existing(
        new GameObjects.Image(this.scene, 0, 0, portraitKey).setOrigin(0, 0)
      )
      if (tintFill !== undefined) {
        // effect icons are monochrome svgs that also rasterize much larger than
        // a portrait; recolor the whole shape and clamp the size
        image
          .setDisplaySize(24, 24)
          .setTint(tintFill)
          .setTintMode(Phaser.TintModes.FILL)
      } else {
        image.setScale(0.5, 0.5)
      }
      image.setDepth(DEPTH.DAMAGE_PORTRAIT)
      children.push(image)
    }

    const container = this.scene.add.existing(
      new GameObjects.Container(
        this.scene,
        coordinates[0] + 30,
        coordinates[1] + dy,
        children
      )
    )

    this.scene.add.tween({
      targets: [container],
      ease: "linear",
      duration: 1500,
      delay: 0,
      x: {
        getStart: () => container.x,
        getEnd: () => container.x + Math.random() * 50
      },
      y: {
        getStart: () => container.y,
        getEnd: () => container.y + Math.random() * 50
      },
      scale: {
        getStart: () => 1,
        getEnd: () => 0.5
      },
      alpha: {
        getStart: () => 1,
        getEnd: () => 0,
        delay: 800
      },
      onComplete: () => {
        container.destroy()
      }
    })
  }

  setSimulation(simulation: Simulation) {
    // switching to spectate a fight echoes back as a second set of the same
    // fight, and rebuilding it would cut short what is playing on it
    const previousSimulationId = this.simulation?.id
    this.simulation = simulation
    if (
      previousSimulationId === simulation.id &&
      this.renderedFlip === this.flip &&
      this.pokemonSprites.size > 0
    ) {
      return
    }
    this.renderedFlip = this.flip
    this.clear()
    this.buildPokemons()
  }


  onSimulationStart() {
    this.pokemonSprites.forEach((pkm) => {
      pkm.setVisible(true)
    })
  }

  setPlayer(player: Player) {
    this.player = player
  }

  addTroopers(
    trooperChief: IPokemonEntity,
    trooperChiefSprite: PokemonSprite,
    playerId: string
  ) {
    const trooperName =
      trooperChief.name === Pkm.FALINKS_BRASS
        ? Pkm.FALINKS_TROOPER
        : trooperChief.passive === Passive.AVALUGG
          ? Pkm.BERGMITE
          : null
    if (trooperName === null) return

    const troopersBenchSprites = [...this.scene.board!.pokemons.values()]
      .filter(
        (p) =>
          p.name === trooperName &&
          p.playerId === playerId &&
          isOnBenchOutsideTideGuardianSlot(p)
      )
      .slice(0, MaxTroopersPerPkm[trooperChief.name])

    if (trooperChiefSprite.troopers) {
      trooperChiefSprite.troopers?.forEach((s) => s.destroy())
    }
    trooperChiefSprite.troopers = []
    troopersBenchSprites.forEach((sprite, i) => {
      sprite.sprite.setAlpha(0.5)

      const coordinates = transformEntityCoordinates(
        trooperChief.positionX,
        trooperChief.positionY,
        this.flip
      )
      const trooperInBattle = new PokemonClasses[trooperName](
        trooperName,
        trooperChief.shiny,
        trooperChief.emotion
      )
      trooperInBattle.postConstructor()

      const { dx, dy } = TroopersDeltaPositions[trooperName]?.(
        i,
        trooperChief.orientation
      ) ?? {
        dx: 0,
        dy: 0
      }
      const trooperSprite = new PokemonSprite(
        this.scene,
        coordinates[0] + dx,
        coordinates[1] + dy,
        trooperInBattle,
        playerId,
        true,
        this.flip
      )
      trooperSprite.setDepth(
        TroopersDepth[trooperName] ?? DEPTH.POKEMON_TROOPER
      )
      trooperChiefSprite.troopers?.push(trooperSprite)

      this.scene.animationManager?.animatePokemon(
        trooperSprite,
        PokemonActionState.IDLE,
        this.flip
      )
      this.group.add(trooperSprite)
      this.pokemonSprites.set(trooperInBattle.id, trooperSprite)
    })
  }
}

const TroopersDeltaPositions: {
  [chief in Pkm]?: (
    index: number,
    orientation: Orientation
  ) => { dx: number; dy: number }
} = {
  [Pkm.FALINKS_TROOPER]: (i, orientation) => {
    const [orientationDx, orientationDy] = OrientationVector[orientation]
    return {
      dx: -orientationDx * 20 * (i + 1),
      dy: orientationDy * 20 * (i + 1)
    }
  },
  [Pkm.BERGMITE]: (i, orientation) => {
    return { dx: -15 + Math.floor(i / 2) * 30, dy: -30 + (i % 2) * 15 }
  }
}

const TroopersDepth: {
  [chief in Pkm]?: number
} = {
  [Pkm.FALINKS_TROOPER]: DEPTH.POKEMON_TROOPER,
  [Pkm.BERGMITE]: DEPTH.POKEMON_TROOPER_ON_TOP
}
