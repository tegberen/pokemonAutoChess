import { Schema, SetSchema, type } from "@colyseus/schema"
import {
  ARMOR_FACTOR,
  DEFAULT_CRIT_CHANCE,
  DEFAULT_CRIT_POWER,
  DEFAULT_SPEED,
  getItemCapacity,
  ItemStats,
  MAX_SPEED,
  ON_ATTACK_MANA,
  REVEAL_GLASS_HP_PER_SPEED
} from "../config"
import {
  RITUAL_ATTACKS_PER_TRIGGER,
  RitualTrigger
} from "../config/game/ghost-incantations"
import type { GuildBounty } from "../config/game/guild"
import {
  POISON_PP_GAIN_PER_SYNERGY_TIER,
  SynergyTiers
} from "../config/game/synergies"
import Count from "../models/colyseus-models/count"
import Player from "../models/colyseus-models/player"
import { type Pokemon, PokemonClasses } from "../models/colyseus-models/pokemon"
import Status from "../models/colyseus-models/status"
import PokemonFactory from "../models/pokemon-factory"
import { getPokemonData } from "../models/precomputed/precomputed-pokemon-data"
import {
  Emotion,
  type IPokemon,
  type IPokemonEntity,
  Title,
  Transfer
} from "../types"
import { EvolutionRuleType } from "../types/EvolutionRules"
import { Ability } from "../types/enum/Ability"
import {
  applyHeroBlessingRange,
  Blessing,
  DRAGON_KING_ABILITY_POWER_PER_STAR,
  DRAGON_KING_SHIELD_PER_STAR,
  DRAGON_KING_SPEED_PER_STAR,
  MERCENARY_HELP_GOLD_PER_KO,
  DROP_RATES_CHANCE,
  IMPENDING_DOOM_KO_ACCELERATION,
  ETERNAL_RAGE_DURATION_PER_STAR,
  VALOR_ATTACK_PER_STAR,
  VALOR_SHIELD_PER_STAR,
  HAIL_TO_THE_KING_CURSE_DELAY,
  RIVALRY_ATTACK_ON_OWN_SIDE,
  RIVALRY_MAX_ATTACK,
  RIVALRY_MAX_HP_ON_ENEMY_SIDE,
  RIVALRY_MAX_MAX_HP,
  SLIPSTREAM_ATTACK,
  SLIPSTREAM_SPEED,
  ZAP_CHAIN_DAMAGE_RATIO,
  VAMPIRIC_HEAL_RATIO,
  BERRY_GROWTH_PERMANENT_HP,
  BERRY_GROWTH_GOLDEN_PERMANENT_HP,
  GRUDGE_CURSE_CHANCE,
  GRUDGE_CURSE_DURATION,
  hasGluttonGrowth,
  SHEDDING_SCALES_FREE_ROLLS_PER_FLIGHT,
  POKEMONOMICON_DAMAGE_BONUS,
  HEAL_PULSE_MAX_HP_RATIO
} from "../types/enum/Blessing"
import { PrismaticQuest } from "../types/enum/PrismaticQuest"
import { addMirrorImageStats, type SynergyGain } from "./duo-wishes"
import { getStrongestUnit } from "./unit-score"
import { EffectEnum } from "../types/enum/Effect"
import {
  AttackType,
  Orientation,
  PokemonActionState,
  type Rarity,
  Stat,
  Team
} from "../types/enum/Game"
import {
  Berries,
  GoldenBerries,
  Item,
  Sweets,
  SynergyGivenByItem,
  SynergyStones
} from "../types/enum/Item"
import { Awakening } from "../types/enum/Awakening"
import { Passive } from "../types/enum/Passive"
import { Pkm, PkmByIndex, PkmFamily, Unowns } from "../types/enum/Pokemon"
import { Synergy } from "../types/enum/Synergy"
import { Weather } from "../types/enum/Weather"
import { isUnderZenith } from "../utils/weather"
import { count, isIn } from "../utils/array"
import { isOnBench } from "../utils/board"
import { distanceC, distanceM } from "../utils/distance"
import { spreadClangorousSoulblazeBuffs } from "./clangorous-soulblaze"
import { type EelevationRecord, startEelevation } from "./eelevation"
import { grantHatcheryEggOnLeafStormKO } from "./hatchery"
import { spreadHazardStackingSpikes } from "./hazard-stacking"
import { recordPackAttackKnockOut, setPackHuntAllies } from "./pack-hunt"
import { grantSaltShakerRockSalt } from "./salt-shaker"
import { summonSpookyScarecrowMurkrows } from "./spooky-scarecrow"
import { isPlainFunction } from "../utils/function"
import { chance, pickNRandomIn, pickRandomIn } from "../utils/random"
import { clamp, max, min, roundToNDigits } from "../utils/number"
import { schemaValues } from "../utils/schemas"
import {
  onFossilUnlockDamageReceived,
  onFossilUnlockSpeedChanged
} from "../services/fossil-unlocks"
import AttackingState from "./attacking-state"
import { healFromWoundedPrey } from "./blood-in-the-water"
import type { Board } from "./board"
import {
  type Effect,
  Effect as EffectClass,
  OnAttackEffect,
  OnAttackReceivedEffect,
  OnDamageDealtEffect,
  OnDamageReceivedEffect,
  OnDeathEffect,
  OnHitEffect,
  OnItemGainedEffect,
  OnItemRemovedEffect,
  OnKillEffect,
  OnRevivedEffect,
  OnSkyDiveAttackEffect,
  OnSpawnEffect
} from "./effects/effect"
import { ItemEffects } from "./effects/items"
import {
  type Hex,
  getIncantationSideOf,
  onHexedEnemyKnockedOut,
  reapplyHexStatLosses,
  reapplyHexStatuses,
  triggerRitual
} from "./ghost-incantations"
import { AwakeningEffects } from "./effects/awakening"
import { PassiveEffects } from "./effects/passives"
import {
  FireHitEffect,
  FlyingProtectionEffect,
  MonsterKillEffect
} from "./effects/synergies"
import { EvolutionManager } from "./evolution-logic/evolution-manager"
import { IdleState } from "./idle-state"
import MovingState from "./moving-state"
import type PokemonState from "./pokemon-state"
import type Simulation from "./simulation"
import { DelayedCommand, type SimulationCommand } from "./simulation-command"
import { isProtectedFromRetaliation } from "./retaliation"
import { isSleepKeptDespiteDamage } from "./endless-nightmare"
import { recordDrampaQuest } from "./reverberating-thunderclap"

/* the share of damage STEEL turns into TRUE damage, one step per STEEL tier */
export function steelTrueDamageRatio(pokemon: PokemonEntity): number {
  if (pokemon.effects.has(EffectEnum.MAX_MELTDOWN)) return 1.25
  if (pokemon.effects.has(EffectEnum.CORKSCREW_CRASH)) return 1.0
  if (pokemon.effects.has(EffectEnum.STEEL_SPIKE)) return 0.66
  if (pokemon.effects.has(EffectEnum.STEEL_SURGE)) return 0.33
  return 0
}

export class PokemonEntity extends Schema implements IPokemonEntity {
  @type("boolean") shiny: boolean
  @type("boolean") isBlessedHero = false
  @type("boolean") isChosenOne = false
  @type("uint8") positionX: number
  @type("uint8") positionY: number
  @type("string") action = PokemonActionState.WALK
  @type("string") index: string
  @type("string") id: string
  @type("string") orientation = Orientation.DOWNLEFT
  @type("uint16") maxHP: number
  @type("uint16") hp: number
  @type("uint16") shield = 0
  @type("uint8") maxPP: number
  @type("uint8") pp = 0
  @type("uint16") atk: number
  @type("uint16") def: number
  @type("uint16") speDef: number
  @type("int16") ap = 0
  @type("int16") luck = 0
  @type("uint8") critChance = DEFAULT_CRIT_CHANCE
  @type("float32") critPower = DEFAULT_CRIT_POWER
  @type("uint8") team: Team
  @type("uint8") range: number
  @type("uint16") speed: number
  @type("string") targetEntityId: string = ""
  @type("int8") targetX = -1
  @type("int8") targetY = -1
  @type("string") rarity: Rarity
  @type("string") name: Pkm
  @type({ set: "string" }) effects = new SetSchema<EffectEnum>()
  @type({ set: "string" }) items = new SetSchema<Item>()
  @type({ set: "string" }) types = new SetSchema<Synergy>()
  @type("uint8") stars: number
  @type("string") skill: Ability
  @type("string") tm: Ability
  @type("string") passive: Passive
  @type("string") passive2: Passive = Passive.NONE
  @type("string") awakening: Awakening = Awakening.NONE
  @type(Status) status: Status
  @type(Count) count: Count
  @type("uint16") healDone: number
  @type("string") emotion: Emotion
  @type("uint8") stacks: number = 0
  @type("uint8") stacksRequired: number = 0
  @type("boolean") ignited: boolean = false
  @type("uint8") icyReflectionCharge: number = 0
  @type("boolean") centerStageSpotlight: boolean = false
  @type("uint8") combatBlessingTimer: number = 0
  @type("uint8") focusPunchCharge: number = 0
  @type("uint8") trueDamageMarkTimer: number = 0
  @type("boolean") isOnCriticalPath: boolean = false
  @type("string") stoneSaddleRiderIndex: string = ""
  // WILD_CARD: drawn with the leader's tattoo in fights too
  @type("boolean") isWildCardLeader = false
  @type("boolean") ridesSurfboard = false
  @type("uint8") lodgedFangs = 0
  @type("string") guildBountyAura: GuildBounty | "" = ""
  @type("string") ignitionShard: Item | "" = ""
  cooldown = 500
  oneSecondCooldown = 1000
  state: PokemonState
  simulation: Simulation
  baseTeam: Team
  baseAtk: number
  baseDef: number
  baseSpeDef: number
  baseRange: number
  baseHP: number
  baseSpeed: number
  // the base a field rule (MAGNET_STORM, Decelerate) swapped baseSpeed for
  speedBaseInUse: number
  dodge: number
  physicalDamage: number
  specialDamage: number
  trueDamage: number
  physicalDamageReduced: number
  specialDamageReduced: number
  shieldDamageTaken: number
  shieldDone: number
  grassHealCooldown = 2000
  sandstormDamageTimer = 0
  sandTombVortexes = 0
  fairySplashCooldown = 0
  isSpawn = false
  shodanCritReady = false
  // FORESTS_CURSE: this unit's GRASS_FIELD is the curse mark
  forestsCursed = false
  refToBoardPokemon: IPokemon
  /* Galar fossil combat state, all reset with the entity each fight */
  ampingBeakStacks: number = 0
  frozenBeakArmed: boolean = false
  seizedEnemy: PokemonEntity | null = null
  // DRACOVISH: presses the advantage against wounded enemies once awakened
  fishiousRendEmpowered: boolean = false
  // AMAURA: casts made by this unit while lit by the spotlight
  spotlightCasts: number = 0
  // set by an ability that may only resolve once per combat
  spentForCombat: boolean = false
  fightingThrowCount: number = 0
  commands = new Array<SimulationCommand>()
  effectsSet = new Set<EffectClass>()
  effectsFromPassive: EffectClass[] = []
  sourcePlayer: Player | undefined = undefined
  darkSubstituteTriggered: boolean = false
  darkSubstituteEligible: boolean = false
  hasFallenBelowHalfHp: boolean = false
  trueDamageMarkRemainingMs: number = 0
  trueDamageMarkDurationMs: number = 1
  fluffyTailSummon: PokemonEntity | null = null
  isStrongestAllyThisFight: boolean = false
  isDoomSeedTarget: boolean = false
  isRivalryChampionThisFight: boolean = false
  isLancesAceThisFight: boolean = false
  isHelpingPartner: boolean = false
  hasMirrorImageStats: boolean = false
  synergyGains = new Map<EffectEnum, SynergyGain>()
  isHailToTheKingChampionThisFight: boolean = false
  axeBlastExecuteChance: number = 0
  metronomeForcedRarity: Rarity | null = null
  isResolvingOnHitEffects: boolean = false
  isResolvingBasicAttack: boolean = false
  hasSheddingScalesRerolled: boolean = false
  // EMPOWER: extra share of every point of damage this unit deals, while active
  damageAmp: number = 0
  // UNITY_CORE and CORE_REACTOR: kept apart from damageAmp, which EMPOWER
  // rewrites every tick
  blessingDamageAmp: number = 0
  skillBeforePossession: Ability | null = null
  // CELEBI caps how much player life one fight can hand back
  timeTravelLifeHealedThisFight: number = 0
  isSynchronisedSpeedLeaderThisFight: boolean = false
  isEchoChamberLeaderThisFight: boolean = false
  hydratedCellsPPPerSecond: number = 0
  isDragonKingChampionThisFight: boolean = false
  isMegaSolAuraSource: boolean = false
  // items handed over by a blessing at spawn: part of the effect, not loot to steal
  unremovableItems: Set<Item> = new Set()
  heroBlessings = new Set<Blessing>()
  enemiesWoundedInTheWater = new Set<string>()
  hasAuraLink: boolean = false
  pursuitMarkedTargetId: string | null = null
  leapsAfterKnockOut: boolean = false
  kelpSlowedStacks = 0
  eelevationRecord: EelevationRecord | undefined
  hasCastGemShield = false
  packLeader: PokemonEntity | undefined
  packHuntCrit = { nbAllies: 0, critChance: 0, critPower: 0 }
  hasOwnSpotlight: boolean = false
  isProcessingAbility: boolean = false
  isNextCastOneStarHigher: boolean = false
  isStrikingWithPhantomArm: boolean = false
  ppStolenWithHighJumpKick: number = 0
  hexes: Hex[] = []
  ghostAttacksSinceRitual = 0
  isRitualSpirit = false
  castsAbyssalLegendWhirlpool: boolean = false
  overloadVoltSurged: boolean = false
  magnetosphereRangeBonus: number = 0
  icyReflectionStored: number = 0
  icyReflectionLastAbility: Ability | null = null
  auroraBorealisSynergyBonus: number = 0
  isAuroraBorealisProtected: boolean = false

  constructor(
    pokemon: IPokemon,
    positionX: number,
    positionY: number,
    team: number,
    simulation: Simulation
  ) {
    super()
    this.state = new MovingState()
    this.refToBoardPokemon = pokemon
    this.isWildCardLeader = pokemon.wildCardLeader
    pokemon.items.forEach((it) => {
      this.items.add(it)
    })
    this.status = new Status(simulation)
    this.count = new Count()
    this.simulation = simulation

    this.id = crypto.randomUUID()
    this.rarity = pokemon.rarity
    this.positionX = positionX
    this.positionY = positionY
    this.index = pokemon.index
    this.name = pokemon.name
    this.action = PokemonActionState.WALK
    this.orientation = Orientation.DOWNLEFT
    this.baseAtk = pokemon.atk
    this.baseDef = pokemon.def
    this.baseSpeDef = pokemon.speDef
    this.baseRange = pokemon.range
    this.baseHP = pokemon.hp
    const PkmClass = PokemonClasses[PkmByIndex[pokemon.index]]
    this.baseSpeed = PkmClass ? new PkmClass(pokemon.name).speed : DEFAULT_SPEED
    this.speedBaseInUse = this.baseSpeed
    this.atk = pokemon.atk
    this.def = pokemon.def
    this.speDef = pokemon.speDef
    this.critChance = pokemon.critChance
    this.critPower = pokemon.critPower
    this.maxHP = pokemon.maxHP
    this.maxPP = pokemon.maxPP
    this.pp = pokemon.pp
    this.hp = pokemon.hp
    this.speed = pokemon.speed
    this.range = pokemon.range
    this.team = team
    this.baseTeam = team
    this.stars = pokemon.stars
    this.skill = pokemon.skill
    this.tm = pokemon.tm
    this.shiny = pokemon.shiny
    this.emotion = pokemon.emotion
    this.ap = pokemon.ap
    this.luck = pokemon.luck
    this.stacks = pokemon.stacks
    this.stacksRequired = pokemon.stacksRequired
    this.dodge = 0
    this.physicalDamage = 0
    this.specialDamage = 0
    this.trueDamage = 0
    this.physicalDamageReduced = 0
    this.specialDamageReduced = 0
    this.shieldDamageTaken = 0
    this.healDone = 0
    this.shieldDone = 0

    pokemon.types.forEach((type) => {
      this.types.add(type)
    })

    if (this.types.has(Synergy.DARK) && this.range === 1) {
      this.cooldown = 300 // ensure dark assassins move first
    } else {
      this.resetCooldown(500)
    }

    /* MIND_RUSH also covers the Unowns summoned mid fight, which are built
       straight into the simulation and never pass through onAcquired */
    if (
      isIn(Unowns, this.name) &&
      this.player?.blessings?.includes(Blessing.MIND_RUSH)
    ) {
      this.types.add(Synergy.FIELD)
    }

    this.passive = Passive.NONE
    this.changePassive(pokemon.passive)
    this.passive2 = pokemon.passive2

    this.awakening = pokemon.awakening
    if (this.awakening !== Awakening.NONE) {
      // The awakened type is already on pokemon.types (added by computeSynergies
      // so it also counts during prep) and copied above; here we just attach the
      // per-rock combat effects.
      for (const effect of AwakeningEffects[this.awakening] ?? []) {
        if (isPlainFunction(effect)) this.effectsSet.add(effect())
        else if (effect instanceof EffectClass) this.effectsSet.add(effect)
      }
    }
  }

  update(dt: number, board: Board, player: Player | undefined) {
    this.state.update(this, dt, board, player)
  }

  get canMove(): boolean {
    return (
      !this.status.freeze &&
      !(this.status.sleep && this.passive !== Passive.COMATOSE) &&
      !this.status.resurrecting &&
      !this.status.locked &&
      !this.status.tree
    )
  }

  get canAttack(): boolean {
    return (
      !this.status.freeze &&
      !(this.status.sleep && this.passive !== Passive.COMATOSE) &&
      !this.status.resurrecting &&
      !this.status.skydiving &&
      !this.status.tree
    )
  }

  get canCast(): boolean {
    return (
      !this.spentForCombat &&
      !this.status.silence &&
      this.sandTombVortexes === 0 &&
      !this.items.has(Item.NULLIFY_BANDANNA) &&
      !this.effects.has(EffectEnum.TELEPORT_NEXT_ATTACK) &&
      !this.isWaitingForOwnLeafStorm
    )
  }

  get isWaitingForOwnLeafStorm(): boolean {
    return (
      this.skill === Ability.LEAF_STORM &&
      this.simulation.leafStorms.some(
        (storm) => storm.caster === this && !storm.finished
      )
    )
  }

  get canBeMoved(): boolean {
    return (
      !this.status.skydiving &&
      !this.status.locked &&
      !this.items.has(Item.HEAVY_DUTY_BOOTS)
    )
  }

  get canBeCopied(): boolean {
    return this.passive !== Passive.INANIMATE
  }

  get isGhostOpponent(): boolean {
    return this.simulation.isGhostBattle && this.team === Team.RED_TEAM
  }

  isTargettableBy(
    attacker: IPokemonEntity,
    targetEnemies = true,
    targetAllies = false
  ): boolean {
    return (
      this.hp > 0 &&
      !this.status.untargettable &&
      ((targetAllies && this.team === attacker.team) ||
        (targetEnemies && this.team !== attacker.team) ||
        (attacker.effects.has(EffectEnum.MERCILESS) &&
          attacker.id !== this.id &&
          this.hp <= 10))
    )
  }

  get player(): Player | undefined {
    if (this.sourcePlayer) return this.sourcePlayer
    const player =
      this.baseTeam === Team.BLUE_TEAM
        ? this.simulation.bluePlayer
        : this.simulation.redPlayer
    if (player instanceof Player) {
      return player
    } else {
      return undefined // PvE or ghost player
    }
  }

  get inSpotlight(): boolean {
    if (this.hasOwnSpotlight) return true
    if (!this.player) return false
    const { lightX, lightY } = this.player
    const { positionX, positionY } = this.refToBoardPokemon
    return (
      (positionX === lightX && positionY === lightY) ||
      this.items.has(Item.SHINY_STONE) ||
      (this.passive === Passive.CONVERSION &&
        this.types.has(Synergy.LIGHT) &&
        !this.items.has(Item.LIGHT_BALL))
    )
  }

  hasSynergyEffect(synergy: Synergy): boolean {
    return SynergyTiers[synergy].some((effect) => this.effects.has(effect))
  }

  reapplyHexStatuses() {
    reapplyHexStatuses(this)
  }

  luckAgainst(enemy: PokemonEntity) {
    const enemyLuckLoss =
      this.hasSynergyEffect(Synergy.GHOST) && enemy.luck < 0 ? -enemy.luck : 0
    return this.luck + enemyLuckLoss
  }

  resetCooldown(baseDuration: number, speed = this.speed) {
    this.cooldown = Math.round(baseDuration / (0.4 + speed * 0.007))
  }

  setTarget(target: IPokemonEntity | null) {
    if (target) {
      this.targetEntityId = target.id
      this.targetX = target.positionX
      this.targetY = target.positionY
    } else {
      this.targetEntityId = ""
      this.targetX = -1
      this.targetY = -1
    }
  }

  handleDamage(params: {
    damage: number
    board: Board
    attackType: AttackType
    attacker: PokemonEntity | null
    shouldTargetGainMana: boolean
    isRetaliation?: boolean
  }) {
    return this.state.handleDamage({ target: this, ...params })
  }

  // Scorching Tome amplifies only attacks and abilities, never BURN or
  // POISONNED ticks, which reach handleDamage directly
  scorchingTomeMultiplier(attacker: PokemonEntity | null) {
    return (this.status.burn || this.status.wound) &&
      attacker?.player?.blessings?.includes(Blessing.POKEMONOMICON_BLESSING)
      ? POKEMONOMICON_DAMAGE_BONUS
      : 1
  }

  handleSpecialDamage(
    damage: number,
    board: Board,
    attackType: AttackType,
    attacker: PokemonEntity | null,
    crit: boolean,
    apBoost = true
  ): { death: boolean; takenDamage: number } {
    if (
      this.status.protect ||
      this.status.skydiving ||
      this.status.magicBounce
    ) {
      this.count.spellBlockedCount++
      if (
        this.status.magicBounce &&
        attackType === AttackType.SPECIAL &&
        damage > 0 &&
        attacker &&
        !isProtectedFromRetaliation(attacker)
      ) {
        this.commands.push(
          new DelayedCommand(() => {
            const bounceCrit =
              crit ||
              (this.effects.has(EffectEnum.ABILITY_CRIT) &&
                chance(this.critChance / 100, this))
            const bounceDamage = Math.round(
              ([0.5, 1, 2, 4][this.stars - 1] ?? 4) *
                damage *
                (1 + this.ap / 100) *
                (bounceCrit ? this.critPower : 1)
            )
            this.broadcastAbility({
              skill: attacker.skill,
              positionX: this.positionX,
              positionY: this.positionY,
              targetX: attacker.positionX,
              targetY: attacker.positionY
            })
            attacker.handleDamage({
              damage: bounceDamage,
              board,
              attackType: AttackType.SPECIAL,
              attacker: this,
              shouldTargetGainMana: true,
              isRetaliation: true // important to not trigger infinite loop between two magic bounces
            })
          }, 500)
        )
      }
      return { death: false, takenDamage: 0 }
    } else {
      let specialDamage =
        damage + (damage * (attacker && apBoost ? attacker.ap : 0)) / 100
      if (attacker && attacker.effects.has(EffectEnum.DOUBLE_DAMAGE)) {
        specialDamage *= 2
        attacker.effects.delete(EffectEnum.DOUBLE_DAMAGE)
      }
      if (
        this.effects.has(EffectEnum.STRANGE_STEAM_BOARD_EFFECT) ||
        (attacker &&
          attacker.effects.has(EffectEnum.STRANGE_STEAM_BOARD_EFFECT))
      ) {
        specialDamage *= 1.2
      }
      const becomesTrueDamage =
        attackType === AttackType.SPECIAL &&
        this.status.blinded &&
        attacker !== null &&
        crit &&
        attacker.player?.blessings?.includes(Blessing.ABSOLUTE_DARKNESS)
      if (
        crit &&
        attacker &&
        (attackType === AttackType.TRUE || becomesTrueDamage)
      ) {
        // nothing reduces the critical bonus of true damage
        specialDamage *= min(1)(attacker.critPower)
      } else if (
        crit &&
        attacker &&
        this.items.has(Item.ROCKY_HELMET) === false &&
        this.items.has(Item.LUCKY_RIBBON) === false
      ) {
        const nbBlackAugurite = this.player
          ? count(this.player.items, Item.BLACK_AUGURITE)
          : 0
        const reductionFactor = 1 - 0.1 * nbBlackAugurite
        specialDamage *= min(1)(attacker.critPower * reductionFactor)
      }
      if (
        attacker &&
        attacker.items.has(Item.POKEMONOMICON) &&
        attackType === AttackType.SPECIAL
      ) {
        this.status.triggerBurn(3000, this, attacker)
        this.addSpecialDefense(-1, attacker, 0, false)
      }
      specialDamage *= this.scorchingTomeMultiplier(attacker)

      if (becomesTrueDamage) {
        const convertedDamage = specialDamage
        specialDamage = 0
        this.state.handleDamage({
          target: this,
          damage: convertedDamage,
          board,
          attackType: AttackType.TRUE,
          attacker,
          shouldTargetGainMana: true
        })
      }

      /* ARCANE_METALS blessing: steel converts a share of ability damage into
         true damage, mirroring what the synergy already does for attacks. Split
         here so the true part is dealt after AP and crit have been applied */
      if (
        attackType === AttackType.SPECIAL &&
        attacker?.player?.blessings?.includes(Blessing.ARCANE_METALS)
      ) {
        const steelTrueDamagePart = steelTrueDamageRatio(attacker)
        if (steelTrueDamagePart > 0) {
          const convertedDamage = Math.ceil(specialDamage * steelTrueDamagePart)
          specialDamage = min(0)(specialDamage - convertedDamage)
          this.state.handleDamage({
            target: this,
            damage: convertedDamage,
            board,
            attackType: AttackType.TRUE,
            attacker,
            shouldTargetGainMana: true
          })
        }
      }

      const damageResult = this.state.handleDamage({
        target: this,
        damage: specialDamage,
        board,
        attackType,
        attacker,
        shouldTargetGainMana: true
      })

      if (
        this.items.has(Item.POWER_LENS) &&
        specialDamage >= 1 &&
        attacker &&
        !isProtectedFromRetaliation(attacker) &&
        attackType === AttackType.SPECIAL
      ) {
        const speDef = this.status.armorReduction
          ? Math.round(this.speDef / 2)
          : this.speDef
        const damageAfterReduction = specialDamage / (1 + ARMOR_FACTOR * speDef)
        const damageBlocked = min(0)(specialDamage - damageAfterReduction)
        const reflectScaling = this.player?.blessings?.includes(
          Blessing.POWER_LENS_BLESSING
        )
          ? 1 + this.ap / 100
          : 1
        attacker.handleDamage({
          damage: Math.round(damageBlocked * reflectScaling),
          board,
          attackType: AttackType.SPECIAL,
          attacker: this,
          shouldTargetGainMana: true,
          isRetaliation: true // important to not trigger infinite loop between two power lenses
        })
      }
      return damageResult
    }
  }

  handleHeal(
    heal: number,
    caster: PokemonEntity,
    apBoost: number,
    crit: boolean
  ) {
    return this.state.handleHeal(this, heal, caster, apBoost, crit)
  }

  changeState(state: PokemonState) {
    this.state.onExit(this)
    this.state = state
    this.state.onEnter(this)
  }

  toMovingState() {
    if (this.passive === Passive.INANIMATE || this.status.tree) return
    this.changeState(new MovingState())
  }

  toAttackingState() {
    if (this.passive === Passive.INANIMATE || this.status.tree) return
    this.changeState(new AttackingState())
  }

  toIdleState() {
    this.changeState(new IdleState())
  }

  addShield(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ) {
    value = applyBigEaterBeltStatBuff(this, value, caster)
    return this.state.addShield(this, value, caster, apBoost, crit)
  }

  addPP(
    baseValue: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ) {
    let value = Math.round(
      baseValue *
        (1 + (apBoost * caster.ap) / 100) *
        (crit ? caster.critPower : 1) *
        (this.status.fatigue && baseValue > 0 ? 0.5 : 1)
    )

    value = applyTwistBandBuff(this, value, caster)

    if (value > 0 && this.effects.has(EffectEnum.SUBSPACE_SWELL_CHANNEL)) { // for palkia 
      value = Math.round(value * 1.4)
    }

    if (
      !(value > 0 && this.status.silence) &&
      !(value > 0 && this.status.protect) &&
      !(value > 0 && this.effects.has(EffectEnum.NO_PP_GAIN)) &&
      !this.status.resurrecting &&
      !(value < 0 && this.status.tree) // cannot lose PP if tree
    ) {
      this.pp = clamp(this.pp + value, 0, this.maxPP * 2 - 1)
    }
  }

  addCritChance(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean
  ) {
    if (caster !== "environment") {
      value =
        value *
        (1 + (apBoost * caster.ap) / 100) *
        (crit ? caster.critPower : 1)
    }
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    // the pack's part is set aside, or the cap below would count it for good
    const { nbAllies } = this.packHuntCrit
    setPackHuntAllies(this, 0)
    this.critChance += value

    // for every 5% crit chance > 100, +10 crit power
    if (this.critChance > 100) {
      const overCritChance = Math.round(this.critChance - 100)
      this.addCritPower(overCritChance, this, 0, false)
      this.critChance = 100
    }
    setPackHuntAllies(this, nbAllies)
  }

  addCritPower(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean
  ) {
    if (caster !== "environment") {
      value =
        (value / 100) *
        (1 + (apBoost * caster.ap) / 100) *
        (crit ? caster.critPower : 1)
    }
    value = applyBigEaterBeltStatBuff(this, value, caster, 2)
    value = applyTwistBandBuff(this, value, caster)

    this.critPower = min(0)(this.critPower + value)
  }

  addMaxHP(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    value = Math.round(
      value * (1 + (apBoost * caster.ap) / 100) * (crit ? caster.critPower : 1)
    )
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    this.maxHP = min(1)(this.maxHP + value)
    if (this.hp > 0) {
      // careful to not heal a KO pokemon
      if (value > 0) {
        this.hp = clamp(this.hp + value, 1, this.maxHP)
      } else {
        // if maxHP is reduced under current HP, current HP is also reduced to avoid being above maxHP
        this.hp = max(this.maxHP)(this.hp)
      }
    }

    if (permanent && !this.isGhostOpponent) {
      const boardPokemon = this.refToBoardPokemon as Pokemon
      boardPokemon.addMaxHP(value)
    }
  }

  addDodgeChance(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ) {
    value =
      value * (1 + (apBoost * caster.ap) / 100) * (crit ? caster.critPower : 1)
    value = applyBigEaterBeltStatBuff(this, value, caster, 3)
    value = applyTwistBandBuff(this, value, caster)

    this.dodge = max(0.9)(this.dodge + value)
  }

  addAbilityPower(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    // converted before any boost, so addAttack applies Big Eater Belt once
    if (this.items.has(Item.NULLIFY_BANDANNA)) {
      this.addAttack(Math.round(0.2 * value), caster, 0, false)
      return
    }

    value = Math.round(
      value * (1 + (apBoost * caster.ap) / 100) * (crit ? caster.critPower : 1)
    )
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    const update = (target: { ap: number }) => {
      target.ap = min(-100)(target.ap + value)
    }

    const previousAP = this.ap
    update(this)
    recordDrampaQuest(this)
    if (
      caster instanceof PokemonEntity &&
      caster.team !== this.team &&
      !caster.isGhostOpponent &&
      caster.heroBlessings.has(Blessing.GRAND_IGNITION)
    ) {
      caster.player?.advanceMegaQuest(
        Blessing.GRAND_IGNITION,
        previousAP - this.ap
      )
    }
    if (permanent && !this.isGhostOpponent) {
      update(this.refToBoardPokemon)
      if (this.isLancesAceThisFight) {
        this.player?.advanceMegaQuest(Blessing.LANCES_ACE, value)
      }
    }
  }

  addLuck(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    if (caster !== "environment") {
      value =
        value *
        (1 + (apBoost * caster.ap) / 100) *
        (crit ? caster.critPower : 1)
    }
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    const update = (target: { luck: number }) => {
      target.luck = clamp(target.luck + value, -100, +100)
    }
    update(this)
    if (permanent && !this.isGhostOpponent) {
      update(this.refToBoardPokemon)
    }
  }

  addDefense(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    if (caster !== "environment") {
      value = Math.round(
        value *
          (1 + (apBoost * caster.ap) / 100) *
          (crit ? caster.critPower : 1)
      )
    }
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    const update = (target: { def: number }) => {
      target.def = min(0)(target.def + value)
    }
    update(this)
    if (permanent && !this.isGhostOpponent) {
      update(this.refToBoardPokemon)
    }
  }

  addSpecialDefense(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    if (caster !== "environment") {
      value = Math.round(
        value *
          (1 + (apBoost * caster.ap) / 100) *
          (crit ? caster.critPower : 1)
      )
    }
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    const update = (target: { speDef: number }) => {
      target.speDef = min(0)(target.speDef + value)
    }
    update(this)
    if (permanent && !this.isGhostOpponent) {
      update(this.refToBoardPokemon)
    }
  }

  addAttack(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    if (caster !== "environment") {
      value = Math.round(
        value *
          (1 + (apBoost * caster.ap) / 100) *
          (crit ? caster.critPower : 1)
      )
    }
    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    const update = (target: { atk: number }) => {
      target.atk = min(1)(target.atk + value)
    }
    update(this)
    if (permanent && !this.isGhostOpponent) {
      update(this.refToBoardPokemon)
    }
  }

  // swaps the base only, so every bonus already gained stays on top of it.
  // Not through addSpeed: TWIST_BAND or BIG_EATER_BELT would bend the swap
  rebaseSpeed(newBase: number) {
    this.speed = clamp(
      this.speed + newBase - this.speedBaseInUse,
      0,
      MAX_SPEED
    )
    this.speedBaseInUse = newBase
  }

  addSpeed(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent = false
  ) {
    if (
      this.passive !== Passive.MELMETAL &&
      this.items.has(Item.REVEAL_GLASS)
    ) {
      // addMaxHP applies Big Eater Belt and Twist Band itself; Twist Band is
      // applied here first only to keep its "environment" debuff flip
      this.addMaxHP(
        applyTwistBandBuff(this, value, caster) * REVEAL_GLASS_HP_PER_SPEED,
        caster === "environment" ? this : caster,
        apBoost,
        crit,
        permanent
      )
      return
    }

    value = applyBigEaterBeltStatBuff(this, value, caster)
    value = applyTwistBandBuff(this, value, caster)

    if (this.passive === Passive.MELMETAL) {
      this.addAttack(value * 0.5, caster, apBoost, crit, permanent)
    } else {
      if (caster !== "environment") {
        value =
          value *
          (1 + (apBoost * caster.ap) / 100) *
          (crit ? caster.critPower : 1)
      }

      const update = (target: { speed: number }) => {
        target.speed = clamp(target.speed + value, 0, MAX_SPEED)
      }
      update(this)
      onFossilUnlockSpeedChanged(this)
      if (permanent && !this.isGhostOpponent) {
        update(this.refToBoardPokemon)
      }
    }
  }

  addItem(item: Item, permanent = false) {
    const type = SynergyGivenByItem[item]
    const itemCapacity = getItemCapacity(
      this.simulation.room?.state.specialGameRule
    )
    if (
      this.items.size >= itemCapacity ||
      (isIn(SynergyStones, item) && this.types.has(type)) ||
      ((item === Item.EVIOLITE || item === Item.RARE_CANDY) &&
        !this.refToBoardPokemon.hasEvolution) ||
      (item === Item.RARE_CANDY && this.items.has(Item.EVIOLITE))
    ) {
      return
    }

    if (this.items.has(item) == false) {
      this.items.add(item)
      this.applyItemEffect(item)
    }
    if (
      permanent &&
      !this.isGhostOpponent &&
      this.refToBoardPokemon.items.has(item) == false &&
      this.refToBoardPokemon.items.size < itemCapacity
    ) {
      this.refToBoardPokemon.items.add(item)
    }

    if (type && !this.types.has(type)) {
      if (type === Synergy.DRAGON) {
        this.types = new SetSchema<Synergy>([type, ...this.types]) // dragon always go first synergy
      } else {
        this.types.add(type)
      }
      this.simulation.applySynergyEffects(this, type)
    }
  }

  removeItem(item: Item, permanent = false): boolean {
    if (this.unremovableItems.has(item)) return false
    this.items.delete(item)
    this.removeItemEffect(item)
    if (permanent && !this.isGhostOpponent) {
      this.refToBoardPokemon.items.delete(item)
    }
    return true
  }

  getRemovableItems(): Item[] {
    return schemaValues(this.items).filter(
      (item) => !this.unremovableItems.has(item)
    )
  }

  applyItemEffect(item: Item) {
    Object.entries(ItemStats[item] ?? {}).forEach(([stat, value]) => {
      this.applyStat(stat as Stat, value)
    })

    ItemEffects[item]?.forEach((effectOrEffectFn) => {
      const effect: Effect = isPlainFunction(effectOrEffectFn)
        ? effectOrEffectFn()
        : effectOrEffectFn
      if (effect instanceof OnItemGainedEffect) {
        effect.apply(this, item) // OnItemGainedEffect from ItemEffects are applied immediately and not added to effectsSet
      } else if (effect instanceof OnItemRemovedEffect) {
        return // OnItemRemovedEffect from ItemEffects are handled separately in removeItemEffect when removing items and not added to effectsSet
      } else {
        this.effectsSet.add(effect)
      }
    })

    this.getEffects(OnItemGainedEffect).forEach((effect) => {
      effect.apply(this, item)
    })
  }

  removeItemEffect(item: Item) {
    Object.entries(ItemStats[item] ?? {}).forEach(([stat, value]) =>
      this.applyStat(stat as Stat, -value)
    )

    const type = SynergyGivenByItem[item]
    const default_types = getPokemonData(this.name).types
    if (type && !default_types.includes(type)) {
      this.types.delete(type)
      SynergyTiers[type].forEach((effectName) => {
        this.effects.delete(effectName)
        this.effectsSet.forEach((effect) => {
          if (effect.origin === effectName) this.effectsSet.delete(effect)
        })
      })
    }

    ItemEffects[item]?.forEach((effectOrEffectFn) => {
      const effect: Effect = isPlainFunction(effectOrEffectFn)
        ? effectOrEffectFn()
        : effectOrEffectFn
      if (effect instanceof OnItemRemovedEffect)
        effect.apply(this, item) // OnItemRemovedEffect from ItemEffects are applied here because they are not added to effectsSet
      else if (effectOrEffectFn instanceof EffectClass)
        this.effectsSet.delete(effect)
      else if (isPlainFunction(effectOrEffectFn)) {
        this.effectsSet.forEach((e) => {
          /* delete all effects of the same class
             NOTE: all item effects declared as functions should have their own class, which should be the case because the only reason to use a function to create a new instance of effect
             instead of linking directly to an effect instance is to be able to store internal state for this effect, like stacks, which are stored as private fields of a specific class
           */
          if (e.constructor === effect.constructor) this.effectsSet.delete(e)
        })
      }
    })

    // apply the other OnItemRemovedEffects that could be present from other sources (passives, synergies, ...)
    this.getEffects(OnItemRemovedEffect).forEach((effect) => {
      effect.apply(this, item)
    })
  }

  moveTo(x: number, y: number, board: Board, forcedDisplacement: boolean) {
    if (forcedDisplacement && !this.canBeMoved) return
    const target = board.getEntityOnCell(x, y)
    if (forcedDisplacement && target && !target.canBeMoved) return
    this.toMovingState()
    if (target) target.toMovingState()

    board.swapCells(this.positionX, this.positionY, x, y)
    this.cooldown = 100 // for faster retargeting
  }

  skydiveTo(x: number, y: number, board: Board) {
    this.status.skydiving = true
    board.swapCells(this.positionX, this.positionY, x, y)
    if (this.state instanceof MovingState === false) {
      this.toMovingState()
    }
    this.cooldown = 1500 // 500ms for flying up, 500ms for skydive anim, 500ms to reposition after landing
  }

  // called after every attack, no matter if it's successful or not
  onAttack({
    target,
    board,
    physicalDamage,
    specialDamage,
    trueDamage,
    totalDamage,
    totalTakenDamage,
    isTripleAttack,
    hasAttackKilled,
    isAttackSuccessful,
    crit
  }: {
    target: PokemonEntity
    board: Board
    physicalDamage: number
    specialDamage: number
    trueDamage: number
    totalDamage: number
    totalTakenDamage: number
    isTripleAttack: boolean
    hasAttackKilled: boolean
    isAttackSuccessful: boolean
    crit: boolean
  }) {
    this.addPP(ON_ATTACK_MANA, this, 0, false)

    if (this.types.has(Synergy.GHOST)) {
      this.ghostAttacksSinceRitual++
      if (this.ghostAttacksSinceRitual >= RITUAL_ATTACKS_PER_TRIGGER) {
        this.ghostAttacksSinceRitual = 0
        triggerRitual(
          this.simulation,
          getIncantationSideOf(this),
          RitualTrigger.GHOST_ATTACKS,
          { source: this, target }
        )
      }
    }

    const poisonTierIndex = SynergyTiers[Synergy.POISON].findLastIndex(
      (effect) => this.effects.has(effect)
    )
    if (poisonTierIndex >= 0) {
      this.addPP(
        POISON_PP_GAIN_PER_SYNERGY_TIER[poisonTierIndex + 1] ?? 0,
        this,
        0,
        false
      )
    }

    if (
      this.effects.has(EffectEnum.FEATHER_DANCE) ||
      this.effects.has(EffectEnum.MAX_AIRSTREAM) ||
      this.effects.has(EffectEnum.SKYDIVE)
    ) {
      if (chance(0.15, this)) {
        target.addAttack(-1, this, 0, false)
      }
    }

    if (
      isTripleAttack &&
      this.types.has(Synergy.ELECTRIC) &&
      this.player?.blessings?.includes(Blessing.ZAP)
    ) {
      const chainTarget = pickRandomIn(
        board
          .getAdjacentCells(target.positionX, target.positionY)
          .map((cell) => cell.value)
          .filter(
            (enemy): enemy is PokemonEntity =>
              enemy != null && enemy.team !== this.team && enemy.hp > 0
          )
      )
      if (chainTarget) {
        const chainedDamage = Math.ceil(totalDamage * ZAP_CHAIN_DAMAGE_RATIO)
        chainTarget.handleDamage({
          damage: chainedDamage,
          board,
          attackType: AttackType.PHYSICAL,
          attacker: this,
          shouldTargetGainMana: true
        })
        this.isResolvingOnHitEffects = true
        this.getEffects(OnHitEffect).forEach((effect) =>
          effect.apply({
            attacker: this,
            target: chainTarget,
            board,
            totalTakenDamage: chainedDamage,
            physicalDamage: chainedDamage,
            specialDamage: 0,
            trueDamage: 0
          })
        )
        this.isResolvingOnHitEffects = false
      }
    }

    if (target.effects.has(EffectEnum.OBSTRUCT)) {
      this.addDefense(-2, target, 0, false)
    }

    this.getEffects(OnAttackEffect).forEach((effect) => {
      effect.apply({
        pokemon: this,
        target,
        board,
        physicalDamage,
        specialDamage,
        trueDamage,
        totalDamage,
        totalTakenDamage,
        isTripleAttack,
        hasAttackKilled,
        crit
      })
    })

    target.getEffects(OnAttackReceivedEffect).forEach((effect) => {
      effect.apply({
        pokemon: target,
        attacker: this,
        board,
        physicalDamage,
        specialDamage,
        trueDamage,
        totalDamage,
        isAttackSuccessful,
        isTripleAttack,
        crit
      })
    })
  }

  // called after every successful basic attack (not dodged or protected)
  onHit({
    target,
    board,
    totalTakenDamage,
    physicalDamage,
    specialDamage,
    trueDamage
  }: {
    target: PokemonEntity
    board: Board
    totalTakenDamage: number
    physicalDamage: number
    specialDamage: number
    trueDamage: number
  }) {
    if (this.passive === Passive.BERRY_EATER) {
      for (const item of target.items.values()) {
        Berries.includes(item) && this.eatBerry(item, target)
      }
    }

    if (target.passive === Passive.PSYDUCK && chance(0.1, this)) {
      target.status.triggerConfusion(3000, target, target)
    }

    if (this.name === Pkm.MINIOR) {
      this.addSpeed(5, this, 1, false)
    }

    if (this.passive === Passive.DREAM_CATCHER && target.status.sleep) {
      const allies = board.cells.filter(
        (p) => p && p.team === this.team && p.id !== this.id
      ) as PokemonEntity[]
      const alliesHit = allies
        .sort(
          (a, b) =>
            distanceM(a.positionX, a.positionY, this.targetX, this.targetY) -
            distanceM(b.positionX, b.positionY, this.targetX, this.targetY)
        )
        .slice(0, 2)

      alliesHit.forEach((ally) => {
        ally.addShield(10, ally, 1, false)
        ally.broadcastAbility({ skill: Ability.MOON_DREAM })
      })
    }

    this.isResolvingOnHitEffects = true
    this.getEffects(OnHitEffect).forEach((effect) => {
      effect.apply({
        attacker: this,
        target,
        board,
        totalTakenDamage,
        physicalDamage,
        specialDamage,
        trueDamage
      })
    })
    this.isResolvingOnHitEffects = false

    if (this.hasSynergyEffect(Synergy.ICE) && this.types.has(Synergy.ICE)) {
      const nbIcyRocks =
        this.player && this.simulation.weather === Weather.SNOW
          ? count(this.player.items, Item.ICY_ROCK)
          : 0

      const freezeChance = 0.2 + nbIcyRocks * 0.05
      if (chance(freezeChance, this)) {
        target.status.triggerFreeze(2000, target, this)
      }
    }

    if (this.hasSynergyEffect(Synergy.FIRE)) {
      const burnChance = 0.3
      if (chance(burnChance, this)) {
        target.status.triggerBurn(3000, target, this)
      }
    }

    if (this.hasSynergyEffect(Synergy.MONSTER)) {
      const flinchChance = 0.3
      if (chance(flinchChance, this)) {
        target.status.triggerFlinch(3000, target, this)
      }
    }

    if (this.hasSynergyEffect(Synergy.GHOST)) {
      const silenceChance = 0.1
      if (chance(silenceChance, { luck: this.luckAgainst(target) })) {
        target.status.triggerSilence(2000, target, this)
      }
    }

    if (this.hasSynergyEffect(Synergy.POISON)) {
      let poisonChance = 0
      if (this.effects.has(EffectEnum.POISONOUS)) {
        poisonChance = 0.3
      }
      if (this.effects.has(EffectEnum.VENOMOUS)) {
        poisonChance = 0.6
      }
      if (this.effects.has(EffectEnum.TOXIC)) {
        poisonChance = 1.0
      }
      if (target.player) {
        const nbSmellyClays = count(target.player.items, Item.SMELLY_CLAY)
        poisonChance -= nbSmellyClays * 0.15
      }
      if (poisonChance > 0 && chance(poisonChance, this)) {
        target.status.triggerPoison(4000, target, this)
      }
    }

    if (this.hasSynergyEffect(Synergy.WILD)) {
      const woundChance = 0.25
      if (chance(woundChance, this)) {
        target.status.triggerWound(3000, target, this)
      }
    }
    if (isUnderZenith(this) && this.player) {
      const nbSunStones = count(this.player.items, Item.SUN_STONE)
      const burnChance = nbSunStones * 0.05
      if (chance(burnChance, this)) {
        target.status.triggerBurn(3000, target, this)
      }
    }

    // Ability effects on hit
    if (
      target.status.spikeArmor &&
      distanceC(
        this.positionX,
        this.positionY,
        target.positionX,
        target.positionY
      ) === 1 &&
      !isProtectedFromRetaliation(this)
    ) {
      const crit =
        target.effects.has(EffectEnum.ABILITY_CRIT) &&
        chance(target.critChance / 100, this)
      const defFactor = [0.6, 0.8, 1][target.stars - 1] ?? 1
      const damage = Math.round(
        target.def *
          defFactor *
          (1 + target.ap / 100) *
          (crit ? target.critPower : 1)
      )
      this.status.triggerWound(2000, this, target)
      this.handleDamage({
        damage,
        board,
        attackType: AttackType.SPECIAL,
        attacker: target,
        isRetaliation: true,
        shouldTargetGainMana: true
      })
    }

    if (target.effects.has(EffectEnum.SHELL_TRAP) && physicalDamage > 0) {
      const cells = board.getAdjacentCells(target.positionX, target.positionY)
      const crit =
        target.effects.has(EffectEnum.ABILITY_CRIT) &&
        chance(target.critChance / 100, this)
      target.effects.delete(EffectEnum.SHELL_TRAP)
      target.broadcastAbility({ skill: "SHELL_TRAP_trigger" })
      cells.forEach((cell) => {
        if (cell.value && cell.value.team !== target.team) {
          cell.value.handleSpecialDamage(
            100,
            board,
            AttackType.SPECIAL,
            target,
            crit,
            true
          )
        }
      })
    }
  }

  // called whenever the unit deals damage, by basic attack or ability
  onDamageDealt({
    target,
    damage,
    attackType,
    isRetaliation
  }: {
    target: PokemonEntity
    damage: number
    attackType: AttackType
    isRetaliation: boolean
  }) {
    this.getEffects(OnDamageDealtEffect).forEach((effect) => {
      effect.apply({
        pokemon: this,
        target,
        damage,
        attackType,
        isRetaliation
      })
    })

    if (
      damage > 0 &&
      target.id !== this.id &&
      this.player?.blessings?.includes(Blessing.VAMPIRIC)
    ) {
      this.handleHeal(Math.ceil(damage * VAMPIRIC_HEAL_RATIO), this, 0, false)
    }

    if (
      damage > 0 &&
      target.team !== this.team &&
      !this.isGhostOpponent &&
      PkmFamily[this.name] === Pkm.RALTS &&
      this.player?.blessings?.includes(Blessing.THE_KNIGHT_AND_THE_PRINCESS)
    ) {
      this.player.raltsLineDamage += damage
    }

    if (
      this.simulation.weather === Weather.BLOODMOON &&
      target.status.wound &&
      this.player &&
      this.player.items.includes(Item.BLOOD_STONE)
    ) {
      const nbBloodStones = count(this.player.items, Item.BLOOD_STONE)
      if (nbBloodStones > 0) {
        this.handleHeal(Math.ceil(0.2 * nbBloodStones * damage), this, 0, false)
      }
    }

    healFromWoundedPrey(this, target, damage)
  }

  onDamageReceived({
    attacker,
    damage,
    damageBeforeReduction,
    board,
    attackType,
    isRetaliation
  }: {
    attacker: PokemonEntity | null
    damage: number
    damageBeforeReduction: number
    board: Board
    attackType: AttackType
    isRetaliation: boolean
  }) {
    // Increment damage received count
    this.count.damageReceivedCount++

    onFossilUnlockDamageReceived(this)

    // Berries trigger
    const berry = schemaValues(this.items).find((item) =>
      Berries.includes(item)
    )
    if (berry && this.hp > 0 && this.hp < 0.5 * this.maxHP) {
      this.eatBerry(berry)
    }

    if (this.status.sleepCooldown > 0 && !isSleepKeptDespiteDamage(this)) {
      this.status.sleepCooldown -= 300
    }

    // Reduce charm duration
    if (this.status.charmCooldown > 0 && attacker === this.status.charmOrigin) {
      this.status.charmCooldown -= 500
    }

    // Other effects
    this.getEffects(OnDamageReceivedEffect).forEach((effect) => {
      effect.apply({
        pokemon: this,
        attacker,
        board,
        damage,
        damageBeforeReduction,
        attackType,
        isRetaliation
      })
    })
  }

  // called after killing an opponent (does not proc if resurrection)
  onKill({
    target,
    board,
    attackType
  }: {
    target: PokemonEntity
    board: Board
    attackType: AttackType
  }) {
    if (!this.isGhostOpponent) {
      this.refToBoardPokemon.killCount++
      this.player?.advancePrismaticQuest(PrismaticQuest.PILLAGE)
      if (target.status.charm) {
        this.player?.advanceMegaQuest(Blessing.SUCKER_CRUNCH)
      }
      if (target.status.freeze) {
        this.player?.advanceMegaQuest(Blessing.FROZEN_MAW)
      }
      if (target.status.wound) {
        this.player?.advanceMegaQuest(Blessing.BLOOD_IN_THE_WATER)
      }
    }
    if (
      this.isHelpingPartner &&
      this.player?.blessings?.includes(Blessing.MERCENARY_HELP)
    ) {
      this.player.addBlessingGold(MERCENARY_HELP_GOLD_PER_KO)
    }
    this.getEffects(OnKillEffect).forEach((effect) => {
      effect.apply({ attacker: this, target, board, attackType })
    })

    // cannot be moved to passive effects because it needs to work on any kill from any unit, spawn included
    board.forEach(
      (x, y, v) =>
        v &&
        v.passive === Passive.MOXIE &&
        v.team === this.team &&
        v.addAttack(target.stars, v, 0, false)
    )

    if (!target.isSpawn && this.player?.blessings?.includes(Blessing.MOXIE)) {
      board.forEach(
        (x, y, ally) =>
          ally &&
          ally.team === this.team &&
          ally.hp > 0 &&
          ally.isStrongestAllyThisFight &&
          ally.addAttack(target.stars, ally, 0, false)
      )
    }

    if (
      this.isStrongestAllyThisFight &&
      this.player?.blessings?.includes(Blessing.DROP_RATES) &&
      !this.simulation.isGhostBattle &&
      chance(DROP_RATES_CHANCE, this)
    ) {
      this.player.shopFreeRolls += 1
    }

    if (
      this.isLancesAceThisFight &&
      this.player?.blessings?.includes(Blessing.LANCES_ACE)
    ) {
      this.addAbilityPower(1, this, 0, false, true)
    }

    if (this.heroBlessings.has(Blessing.MOLE_MAZE)) {
      this.addAbilityPower(1, this, 0, false, true)
    }

    /* IMPENDING_DOOM: killing a cursed enemy pulls the killer's own shadow
       forward. The timer is keyed by the killer's team, not the victim's. */
    if (
      target.status.curse &&
      this.player?.blessings?.includes(Blessing.IMPENDING_DOOM)
    ) {
      if (this.team === Team.BLUE_TEAM && this.simulation.blueDoomTimer > 0) {
        this.simulation.blueDoomTimer -= IMPENDING_DOOM_KO_ACCELERATION
      } else if (
        this.team === Team.RED_TEAM &&
        this.simulation.redDoomTimer > 0
      ) {
        this.simulation.redDoomTimer -= IMPENDING_DOOM_KO_ACCELERATION
      }
    }

    const rivalryPlayer = this.player
    if (
      this.isRivalryChampionThisFight &&
      rivalryPlayer?.blessings?.includes(Blessing.RIVALRY)
    ) {
      const isOnOwnSideOfBoard =
        this.team === Team.BLUE_TEAM ? this.positionY <= 2 : this.positionY >= 3
      // ghost fights never keep permanent gains, so they must not use up the cap
      const countsTowardsCap = !this.isGhostOpponent
      if (isOnOwnSideOfBoard) {
        const attack = Math.min(
          RIVALRY_ATTACK_ON_OWN_SIDE,
          RIVALRY_MAX_ATTACK - rivalryPlayer.rivalryAttackGained
        )
        if (attack > 0) {
          if (countsTowardsCap) rivalryPlayer.rivalryAttackGained += attack
          this.addAttack(attack, this, 0, false, true)
        }
      } else {
        const maxHp = Math.min(
          RIVALRY_MAX_HP_ON_ENEMY_SIDE,
          RIVALRY_MAX_MAX_HP - rivalryPlayer.rivalryMaxHpGained
        )
        if (maxHp > 0) {
          if (countsTowardsCap) rivalryPlayer.rivalryMaxHpGained += maxHp
          this.addMaxHP(maxHp, this, 0, false, true)
        }
      }
    }

    if (
      this.isSynchronisedSpeedLeaderThisFight &&
      (this.player?.blessings?.includes(Blessing.SYNCHRONISED_SPEED_I) ||
        this.player?.blessings?.includes(Blessing.SYNCHRONISED_SPEED_II))
    ) {
      this.isSynchronisedSpeedLeaderThisFight = false
      const sharedSpeed = this.player.blessings.includes(
        Blessing.SYNCHRONISED_SPEED_II
      )
        ? this.speed
        : this.refToBoardPokemon.speed
      board.forEach((x, y, ally) => {
        if (
          ally &&
          ally.team === this.team &&
          ally !== this &&
          ally.hp > 0 &&
          ally.speed < sharedSpeed
        ) {
          ally.addSpeed(sharedSpeed - ally.speed, ally, 0, false)
        }
      })
    }

    if (
      (target.name === Pkm.MAGIKARP ||
      target.name === Pkm.FEEBAS ||
      target.name === Pkm.REMORAID ||
      target.name === Pkm.WISHIWASHI) &&
      target.shiny &&
      target.simulation.stageLevel === 1 &&
      this.player
    ) {
      this.player.addMoney(10, true, this)
      this.count.moneyCount += 10
    }
  }

  healClosestFoeOnHealPulse(maxHPRatio: number) {
    const foeTeam =
      this.team === Team.BLUE_TEAM
        ? this.simulation.redTeam
        : this.simulation.blueTeam
    const foesAlive = schemaValues(foeTeam).filter((foe) => foe.hp > 0)
    if (foesAlive.length === 0) return
    const distanceTo = (foe: PokemonEntity) =>
      distanceC(this.positionX, this.positionY, foe.positionX, foe.positionY)
    const closestDistance = Math.min(...foesAlive.map(distanceTo))
    const closest = pickRandomIn(
      foesAlive.filter((foe) => distanceTo(foe) === closestDistance)
    )
    this.broadcastAbility({
      skill: "HEAL_PULSE",
      targetX: closest.positionX,
      targetY: closest.positionY
    })
    closest.handleHeal(
      Math.round(closest.maxHP * maxHPRatio),
      closest,
      0,
      false
    )
  }

  onDeath({
    board,
    attacker
  }: {
    board: Board
    attacker: PokemonEntity | null
  }) {
    if (!this.isGhostOpponent) {
      this.refToBoardPokemon.deathCount++
    }
    this.getEffects(OnDeathEffect).forEach((effect) =>
      effect.apply({ pokemon: this, board, attacker })
    )

    if (this.status.burn) grantSaltShakerRockSalt(this, board)
    spreadClangorousSoulblazeBuffs(this, board)
    summonSpookyScarecrowMurkrows(this, board)
    grantHatcheryEggOnLeafStormKO(this)

    /* TOXIC_BURST is owned by the opposing player, since the unit bursting is
       an enemy from the blessing owner's point of view */
    const foePlayer =
      this.team === Team.BLUE_TEAM
        ? this.simulation.redPlayer
        : this.simulation.bluePlayer
    if (
      this.status.poisonStacks > 0 &&
      foePlayer?.blessings?.includes(Blessing.TOXIC_BURST)
    ) {
      const stacksToSpread = this.status.poisonStacks
      const poisonDuration = this.status.poisonCooldown
      this.broadcastAbility({ skill: "TOXIC_BURST" })
      board
        .getAdjacentCells(this.positionX, this.positionY)
        .forEach((cell) => {
          if (cell.value && cell.value.team === this.team) {
            // once per unit reached, not once per stack applied to it
            cell.value.broadcastAbility({ skill: "TOXIC_BURST_SPREAD" })
            for (let stack = 0; stack < stacksToSpread; stack++) {
              cell.value.status.triggerPoison(
                poisonDuration,
                cell.value,
                this.status.poisonOrigin
              )
            }
          }
        })
    }

    // the Double Up partner shares the blue side in PvE
    const foeSidePlayers =
      this.team === Team.BLUE_TEAM
        ? [this.simulation.redPlayer]
        : [this.simulation.bluePlayer, this.simulation.bluePartnerPlayer]
    const isKnockedOutByGhost =
      this.simulation.isGhostBattle && this.team === Team.BLUE_TEAM
    if (this.status.poisonStacks > 0 && !isKnockedOutByGhost) {
      foeSidePlayers.forEach((player) =>
        player?.advanceMegaQuest(Blessing.KELP_FOREST)
      )
    }
    if (!isKnockedOutByGhost) {
      foeSidePlayers.forEach((player) => {
        if (player) recordPackAttackKnockOut(this, player, board)
      })
    }
    const foeSideBlessings = foeSidePlayers.flatMap(
      (player) => player?.blessings ?? []
    )
    const healPulseRatio = foeSideBlessings.includes(Blessing.HEAL_PULSE_II)
      ? HEAL_PULSE_MAX_HP_RATIO.II
      : foeSideBlessings.includes(Blessing.HEAL_PULSE_I)
        ? HEAL_PULSE_MAX_HP_RATIO.I
        : 0
    if (healPulseRatio > 0 && !this.isSpawn) {
      this.healClosestFoeOnHealPulse(healPulseRatio)
    }
    this.simulation.recordRecruitCandidate(this)

    if (
      this.types.has(Synergy.GHOST) &&
      attacker &&
      attacker.team !== this.team &&
      this.player?.blessings?.includes(Blessing.GRUDGE) &&
      chance(GRUDGE_CURSE_CHANCE, this)
    ) {
      attacker.status.triggerCurse(GRUDGE_CURSE_DURATION, attacker)
    }

    if (this.player?.blessings?.includes(Blessing.VALOR)) {
      board.forEach((x, y, ally) => {
        if (
          ally &&
          ally.team === this.team &&
          ally.hp > 0 &&
          ally.heroBlessings?.has(Blessing.VALOR)
        ) {
          ally.addAttack(VALOR_ATTACK_PER_STAR, ally, 0, false)
          ally.addShield(VALOR_SHIELD_PER_STAR, ally, 0, false)
        }
      })
    }

    if (
      this.types.has(Synergy.WILD) &&
      this.player?.blessings?.includes(Blessing.ETERNAL_RAGE)
    ) {
      const adjacentWildAllies = board
        .getAdjacentCells(this.positionX, this.positionY)
        .map((cell) => cell.value)
        .filter(
          (ally): ally is PokemonEntity =>
            ally != null &&
            ally.team === this.team &&
            ally.hp > 0 &&
            ally.types.has(Synergy.WILD)
        )
      if (adjacentWildAllies.length > 0) {
        const strongest = getStrongestUnit(adjacentWildAllies)
        strongest.status.triggerRage(
          this.stars * ETERNAL_RAGE_DURATION_PER_STAR,
          strongest
        )
      }
    }

    if (
      this.types.has(Synergy.DRAGON) &&
      this.player?.blessings?.includes(Blessing.DRAGON_KING)
    ) {
      board.forEach((x, y, ally) => {
        if (ally && ally.isDragonKingChampionThisFight && ally.hp > 0) {
          ally.addShield(
            DRAGON_KING_SHIELD_PER_STAR * this.stars,
            ally,
            0,
            false
          )
          ally.addSpeed(DRAGON_KING_SPEED_PER_STAR * this.stars, ally, 0, false)
          ally.addAbilityPower(
            DRAGON_KING_ABILITY_POWER_PER_STAR * this.stars,
            ally,
            0,
            false
          )
        }
      })
    }

    if (this.isHailToTheKingChampionThisFight) {
      board.forEach((x, y, ally) => {
        if (
          ally &&
          ally.team === this.team &&
          ally.id !== this.id &&
          ally.hp > 0
        ) {
          ally.status.triggerCurse(HAIL_TO_THE_KING_CURSE_DELAY, ally)
        }
      })
    }

    // FLOAT_STONE awakening: allies gain +10 SPEED when a ROCK ally is KO'd
    if (this.types.has(Synergy.ROCK)) {
      board.cells.forEach((ally) => {
        if (
          ally &&
          ally.team === this.team &&
          ally.awakening === Awakening.FLOAT_STONE
        ) {
          ally.addSpeed(10, ally, 0, false)
        }
      })
    }

    onHexedEnemyKnockedOut(this)
    // summons are left out, or a swarm of them would farm KO rewards
    if (!this.isSpawn) {
      if (this.types.has(Synergy.GHOST)) {
        triggerRitual(
          this.simulation,
          getIncantationSideOf(this),
          RitualTrigger.GHOST_KOD,
          { source: this, origin: this }
        )
      }
      const opposingTeam =
        this.team === Team.BLUE_TEAM ? Team.RED_TEAM : Team.BLUE_TEAM
      this.simulation.incantationSides.forEach((side) => {
        if (side.team !== opposingTeam) return
        triggerRitual(this.simulation, side, RitualTrigger.ENEMY_KOD, {
          source: attacker?.team === opposingTeam ? attacker : undefined,
          origin: this
        })
      })
    }

    // Trigger Last Respects ability for adjacent allies
    // When this Pokemon dies, any adjacent ally with Last Respects ability
    // immediately gains full PP to cast their ability
    board
      .getAdjacentCells(this.positionX, this.positionY)
      .filter(
        (c) =>
          c.value?.passive === Passive.LAST_RESPECTS &&
          c.value?.team === this.team
      )
      .map((c) => c.value)
      .forEach((p) => p?.addPP(p.maxPP - p.pp, p, 0, false))

    // blessed, the crown answers a KO anywhere rather than only a nearby one
    const crownCandidates = this.player?.blessings?.includes(
      Blessing.RELIC_CROWN_BLESSING
    )
      ? board.cells
      : board
          .getCellsInRadius(this.positionX, this.positionY, 2, false)
          .map((c) => c.value)
    crownCandidates
      .filter((p) => p?.items.has(Item.RELIC_CROWN) && p.team === this.team)
      .forEach((p) => {
        if (p) {
          p.addMaxHP(Math.floor(this.maxHP * 0.1), p, 0, false)
          p.handleHeal(Math.floor(this.maxHP * 0.1), p, 0, false)
          p.addDefense(5, p, 0, false)
          p.addSpecialDefense(5, p, 0, false)
          p.addAbilityPower(10, p, 0, false)
        }
      })
  }

flyAway(
    board: Board,
    shouldSkydive = this.effects.has(EffectEnum.SKYDIVE),
    shouldProtect = this.effects.has(EffectEnum.FEATHER_DANCE) ||
      this.effects.has(EffectEnum.SKYDIVE) ||
      this.effects.has(EffectEnum.MAX_AIRSTREAM)
  ): { x: number; y: number; target: PokemonEntity } | null {
    const flyAwayCell = board.getFlyAwayCell(this)
    if (
      this.types.has(Synergy.DRAGON) &&
      !this.hasSheddingScalesRerolled &&
      this.player?.blessings?.includes(Blessing.SHEDDING_SCALES)
    ) {
      this.hasSheddingScalesRerolled = true
      this.player.shopFreeRolls += SHEDDING_SCALES_FREE_ROLLS_PER_FLIGHT
    }
    const hasDecoySeed =
      this.player?.items.includes(Item.DECOY_SEED) &&
      this.isStrongestAllyThisFight
    const decoyOriginX = this.positionX
    const decoyOriginY = this.positionY

    const spawnDecoySubstitute = () => {
      if (!hasDecoySeed) return
      const substitute = PokemonFactory.createPokemonFromName(
        Pkm.SUBSTITUTE,
        this.player
      )
      this.simulation.addPokemon(
        substitute,
        decoyOriginX,
        decoyOriginY,
        this.team,
        true,
        true
      )
      const substituteEntity = board.getEntityOnCell(
        decoyOriginX,
        decoyOriginY
      )
      if (substituteEntity) {
        const subHP = Math.round(this.maxHP * 0.25)
        substituteEntity.hp = subHP
        substituteEntity.maxHP = subHP
        board
          .getCellsInRadius(decoyOriginX, decoyOriginY, 4, false)
          .forEach((cell) => {
            if (cell.value && cell.value.team !== this.team) {
              cell.value.setTarget(substituteEntity)
            }
          })
      }
    }

    if (flyAwayCell && this.passive === Passive.GALE_WINGS) {
      board
        .getCellsBetween(
          this.positionX,
          this.positionY,
          flyAwayCell.x,
          flyAwayCell.y
        )
        .forEach((cell) => {
          board.addBoardEffect(
            cell.x,
            cell.y,
            EffectEnum.EMBER,
            this.simulation
          )
        })
    }

    if (
      flyAwayCell &&
      (flyAwayCell.x !== this.positionX || flyAwayCell.y !== this.positionY) &&
      this.player?.blessings?.includes(Blessing.SLIPSTREAM)
    ) {
      this.addSpeed(SLIPSTREAM_SPEED, this, 0, false)
      this.addAttack(SLIPSTREAM_ATTACK, this, 0, false)
      board
        .getCellsBetween(
          this.positionX,
          this.positionY,
          flyAwayCell.x,
          flyAwayCell.y
        )
        .forEach((cell) => {
          if (cell.value && cell.value.team === this.team && cell.value !== this) {
            cell.value.addSpeed(SLIPSTREAM_SPEED, cell.value, 0, false)
            cell.value.addAttack(SLIPSTREAM_ATTACK, cell.value, 0, false)
          }
        })
    }

    if (shouldProtect) this.status.triggerProtect(2000)
    if (shouldSkydive && flyAwayCell?.target) {
      this.broadcastAbility({
        skill: "FLYING_TAKEOFF",
        targetX: flyAwayCell.target.positionX,
        targetY: flyAwayCell.target.positionY
      })
      this.skydiveTo(flyAwayCell.x, flyAwayCell.y, board)
      spawnDecoySubstitute()
      this.setTarget(flyAwayCell.target)
      this.commands.push(
        new DelayedCommand(() => {
          this.broadcastAbility({
            skill: "FLYING_SKYDIVE",
            positionX: flyAwayCell.x,
            positionY: flyAwayCell.y,
            targetX: flyAwayCell.target.positionX,
            targetY: flyAwayCell.target.positionY
          })
        }, 500)
      )
      this.commands.push(
        new DelayedCommand(() => {
          if (flyAwayCell.target?.hp > 0) {
            const ccSeeds = [
              Item.STUN_SEED,
              Item.SLEEP_SEED,
              Item.BAN_SEED,
              Item.TOTTER_SEED,
              Item.BLINKER_SEED
            ]
            const hasCcSeed = ccSeeds.some((seed) =>
              this.player?.items.includes(seed)
            )
            const skydiveMultiplier = hasCcSeed ? 2.5 : 1.5
            const damage = skydiveMultiplier * this.atk
            const crit = this.player?.items.includes(Item.EMPOWERMENT_SEED)
              ? true
              : chance(this.critChance / 100, this)
            const skydiveResult = flyAwayCell.target.handleSpecialDamage(
              damage,
              board,
              AttackType.PHYSICAL,
              this,
              crit,
              false
            )
            this.getEffects(OnSkyDiveAttackEffect).forEach((effect) => {
              effect.apply({
                pokemon: this,
                target: flyAwayCell.target,
                board,
                damage,
                crit,
                death: skydiveResult.death
              })
            })
          }
        }, 1000)
      )
    } else if (flyAwayCell) {
      this.moveTo(flyAwayCell.x, flyAwayCell.y, board, false)
      spawnDecoySubstitute()
    }

    if (flyAwayCell && this.heroBlessings.has(Blessing.HAZARD_STACKING)) {
      spreadHazardStackingSpikes(this, board)
    }

    // make enemies lose aggro after target flies away
    board.cells
      .filter(
        (e): e is PokemonEntity =>
          e instanceof PokemonEntity && e.hp > 0 && e.targetEntityId === this.id
      )
      .forEach((e) => e.setTarget(null))

    return flyAwayCell
  }

  applyStat(stat: Stat, value: number, permanent = false) {
    switch (stat) {
      case Stat.ATK:
        this.addAttack(value, this, 0, false, permanent)
        break
      case Stat.DEF:
        this.addDefense(value, this, 0, false, permanent)
        break
      case Stat.SPE_DEF:
        this.addSpecialDefense(value, this, 0, false, permanent)
        break
      case Stat.AP:
        this.addAbilityPower(value, this, 0, false, permanent)
        break
      case Stat.PP:
        this.addPP(value, this, 0, false)
        break
      case Stat.SPEED:
        this.addSpeed(value, this, 0, false, permanent)
        break
      case Stat.CRIT_CHANCE:
        this.addCritChance(value, this, 0, false)
        break
      case Stat.CRIT_POWER:
        this.addCritPower(value, this, 0, false)
        break
      case Stat.SHIELD:
        this.addShield(value, this, 0, false)
        break
      case Stat.HP:
        this.addMaxHP(value, this, 0, false, permanent)
        break
      case Stat.LUCK:
        this.addLuck(value, this, 0, false, permanent)
        break
      case Stat.RANGE:
        this.range = min(1)(this.range + value)
    }
  }

  applyTrueDamageMark(durationMs: number) {
    this.trueDamageMarkRemainingMs = durationMs
    this.trueDamageMarkDurationMs = durationMs
    this.trueDamageMarkTimer = 100
  }

  resurrect() {
    // Recalculate stats as it was at the start of the battle
    const cloneReference = new PokemonEntity(
      this.refToBoardPokemon,
      this.refToBoardPokemon.positionX,
      this.refToBoardPokemon.positionY - 1,
      this.team,
      this.simulation
    )
    this.simulation.applySynergyEffects(cloneReference)
    this.simulation.applyItemsEffects(cloneReference)
    cloneReference.getEffects(OnSpawnEffect).forEach((effect) => {
      effect.apply(cloneReference, this.player, this.isSpawn)
    })

    this.maxHP = cloneReference.maxHP
    this.atk = cloneReference.atk
    this.def = cloneReference.def
    this.speDef = cloneReference.speDef
    this.ap = cloneReference.ap
    this.speed = cloneReference.speed
    this.speedBaseInUse = cloneReference.speedBaseInUse
    if (this.simulation.decelerateActive) {
      this.simulation.applyDecelerateBaseSpeed(this)
    }
    this.critChance = cloneReference.critChance
    this.critPower = cloneReference.critPower
    this.packHuntCrit = cloneReference.packHuntCrit
    this.dodge = cloneReference.dodge
    this.range = cloneReference.range
    applyHeroBlessingRange(this)
    this.luck = cloneReference.luck
    // AP and ATK are rebuilt, so no storm owes this unit what it lost before
    this.simulation.leafStorms.forEach((storm) => storm.losses.delete(this))
    this.kelpSlowedStacks = 0
    if (this.eelevationRecord) startEelevation(this)
    if (this.hasMirrorImageStats) addMirrorImageStats(this)
    this.hasCastGemShield = false

    // Reset stacking items and effects counts
    this.count.machRibbonCount = 0
    this.count.muscleBandCount = 0
    this.count.soulDewCount = 0
    this.count.upgradeCount = 0
    this.count.wideLensCount = 0
    this.count.gripClawCount = 0
    this.count.soundCryCount = 0

    if (this.items.has(Item.SACRED_ASH)) {
      const team =
        this.team === Team.BLUE_TEAM
          ? this.simulation.blueTeam
          : this.simulation.redTeam
      if (!team) return
      const alliesAlive: IPokemonEntity[] = schemaValues(team).filter(
        (e) => e.hp > 0 || e.status.resurrecting
      )
      let koAllies: Pokemon[] = []
      if (this.player) {
        koAllies = schemaValues(this.player.board).filter(
          (p) =>
            p.id !== this.refToBoardPokemon.id &&
            !isOnBench(p) &&
            !alliesAlive.some((ally) => ally.refToBoardPokemon.id === p.id) &&
            !(
              p.name === Pkm.COMFEY &&
              alliesAlive.some((ally) => ally.items.has(Item.COMFEY))
            ) // don't respawn comfey if an ally has it
        )
      } else if (this.name === Pkm.HO_OH) {
        // HoOh marowak pve round
        koAllies = alliesAlive.some((p) => p.name === Pkm.LUGIA)
          ? []
          : [
              PokemonFactory.createPokemonFromName(Pkm.LUGIA, {
                shiny: this.shiny,
                emotion: Emotion.ANGRY
              })
            ]
      }

      const spawns = pickNRandomIn(koAllies, 3)
      spawns.forEach((spawn) => {
        const coord = this.simulation.getClosestFreeCellToPokemonEntity(this)
        if (!coord) return
        const mon = PokemonFactory.createPokemonFromName(spawn.name, {
          emotion: spawn.emotion,
          shiny: spawn.shiny
        })
        const spawnedEntity = this.simulation.addPokemon(
          mon,
          coord.x,
          coord.y,
          this.team,
          true
        )
        spawnedEntity.shield = 0 // remove existing shield
        spawnedEntity
          .getEffects(FlyingProtectionEffect)
          .forEach((effect: FlyingProtectionEffect) => {
            effect.flyingProtection = 0 // prevent flying effects twice
          })
        SynergyTiers[Synergy.FOSSIL].forEach((e) =>
          spawnedEntity.effects.delete(e)
        )
      })
    }

    const removedItems = [Item.DYNAMAX_BAND, Item.SACRED_ASH, Item.MAX_REVIVE]

    removedItems.forEach((item) => {
      if (this.items.has(item)) {
        this.removeItem(item)
      }
    })

    this.effectsSet.forEach((effect) => {
      if (effect instanceof MonsterKillEffect) {
        effect.hpBoosted = 0
        effect.count = 0
      } else if (effect instanceof FireHitEffect) {
        effect.count = 0
      } else if (effect instanceof FlyingProtectionEffect) {
        effect.flyingProtection = 0 // prevent flying effects twice
      }
    })

    if (this.skill === Ability.VOLT_SURGE) {
      this.count.ult = 0
    }

    this.status.clearAllStatus(this)
    // copy statuses applied from item effects
    this.status.runeProtect = cloneReference.status.runeProtect // from safety goggles
    this.status.runeProtectCooldown = cloneReference.status.runeProtectCooldown
    this.status.burn = cloneReference.status.burn // from flame orb
    this.status.burnCooldown = cloneReference.status.burnCooldown

    reapplyHexStatLosses(this.simulation, this)
    this.hp = this.maxHP
    this.pp = 0
    this.shield = 0

    this.getEffects(OnRevivedEffect).forEach((effect) => {
      effect.apply({ pokemon: this })
    })
  }

  eatBerry(
    berry: Item,
    stealedFrom?: PokemonEntity,
    healToShield = false,
    apScaling = 0,
    crit = false
  ) {
    const heal = (val) =>
      healToShield
        ? this.addShield(val, this, apScaling, crit)
        : this.handleHeal(val, this, apScaling, crit)

    if (this.player?.blessings?.includes(Blessing.BERRY_GROWTH)) {
      const permanentHp = GoldenBerries.includes(berry)
        ? BERRY_GROWTH_GOLDEN_PERMANENT_HP
        : BERRY_GROWTH_PERMANENT_HP
      this.addMaxHP(permanentHp, this, 0, false, true)
    }

    switch (berry) {
      case Item.AGUAV_BERRY:
        heal(min(50)(0.5 * this.maxHP))
        this.status.triggerConfusion(3000, this, this)
        break
      case Item.APICOT_BERRY:
        heal(50)
        this.addSpecialDefense(20, this, 0, false)
        break
      case Item.ASPEAR_BERRY:
        this.status.freeze = false
        this.status.freezeCooldown = 0
        this.effects.add(EffectEnum.IMMUNITY_FREEZE)
        heal(50)
        this.addSpeed(15, this, 0, false)
        break
      case Item.CHERI_BERRY:
        this.status.healParalysis(this)
        this.effects.add(EffectEnum.IMMUNITY_PARALYSIS)
        heal(50)
        this.addAttack(10, this, 0, false)
        break
      case Item.CHESTO_BERRY:
        this.status.sleepCooldown = 0
        this.effects.add(EffectEnum.IMMUNITY_SLEEP)
        heal(50)
        this.addAbilityPower(50, this, 0, false)
        break
      case Item.GANLON_BERRY:
        heal(50)
        this.addDefense(20, this, 0, false)
        break
      case Item.JABOCA_BERRY:
        heal(50)
        this.status.triggerSpikeArmor(10000)
        break
      case Item.LANSAT_BERRY:
        heal(50)
        this.addCritChance(50, this, 0, false)
        break
      case Item.LEPPA_BERRY:
        heal(50)
        this.addPP(50, this, 0, false)
        break
      case Item.LIECHI_BERRY:
        heal(50)
        this.addAttack(15, this, 0, false)
        break
      case Item.LUM_BERRY:
        heal(50)
        this.status.clearNegativeStatus(this, this)
        this.status.triggerRuneProtect(5000, this, this)
        break
      case Item.ORAN_BERRY:
        heal(50)
        this.addShield(80, this, 0, false)
        break
      case Item.PECHA_BERRY:
        heal(100)
        this.status.poisonOrigin = undefined
        this.status.poisonStacks = 0
        this.status.poisonDamageCooldown = 0
        this.effects.add(EffectEnum.IMMUNITY_POISON)
        break
      case Item.PERSIM_BERRY:
        this.status.confusion = false
        this.status.confusionCooldown = 0
        this.effects.add(EffectEnum.IMMUNITY_CONFUSION)
        heal(50)
        this.addSpecialDefense(10, this, 0, false)
        break
      case Item.PETAYA_BERRY:
        heal(50)
        this.addAbilityPower(80, this, 0, false)
        break
      case Item.ROWAP_BERRY:
        heal(50)
        this.status.triggerMagicBounce(10000)
        break
      case Item.RAWST_BERRY:
        this.status.healBurn(this)
        this.effects.add(EffectEnum.IMMUNITY_BURN)
        heal(50)
        this.addDefense(10, this, 0, false)
        break
      case Item.SALAC_BERRY:
        heal(50)
        this.addSpeed(50, this, 0, false)
        break
      case Item.SITRUS_BERRY:
        this.effects.add(EffectEnum.BUFF_HEAL_RECEIVED)
        heal(100)
        break
      case Item.BERRY_JUICE:
        heal(this.maxHP - this.hp)
        break
      case Item.BABIRI_BERRY:
        heal(50)
        this.status.triggerProtect(2000)
        break
      case Item.NANAB_BERRY:
        heal(50)
        if (this.player && !this.simulation.isGhostBattle) {
          this.player.addMoney(1, true, this)
          this.count.moneyCount += 1
        }
        break
      case Item.GOLDEN_NANAB_BERRY:
        heal(min(50)(0.5 * this.maxHP))
        if (this.player && !this.simulation.isGhostBattle) {
          this.player.addMoney(5, true, this)
          this.count.moneyCount += 5
        }
        break
      case Item.GOLDEN_RAZZ_BERRY:
        heal(min(50)(0.5 * this.maxHP))
        if (this.player && !this.simulation.isGhostBattle)
          this.player.shopFreeRolls += 6
        break
      case Item.GOLDEN_PINAP_BERRY:
        heal(min(50)(0.5 * this.maxHP))
        if (this.player && !this.simulation.isGhostBattle)
          this.player.items.push(...pickNRandomIn(Sweets, 3))
        break
    }

    if (stealedFrom) {
      stealedFrom.removeItem(berry, true)
    } else {
      this.removeItem(berry, true)
    }

    if (hasGluttonGrowth(this, this.player?.blessings)) {
      this.applyStat(Stat.HP, 10, true)
      if (this.refToBoardPokemon.hp > 750) {
        this.player?.titles.add(Title.GLUTTON)
      }
    }

    if (this.effects.has(EffectEnum.BERRY_JUICE)) {
      this.addShield(100, this, 0, false)
    }

    if (this.effects.has(EffectEnum.OVERGROW)) {
      this.addAbilityPower(50, this, 0, false)
    }
  }

  broadcastAbility({
    skill = this.skill,
    ap = this.ap,
    positionX = this.positionX,
    positionY = this.positionY,
    orientation = this.orientation,
    targetX = this.targetX,
    targetY = this.targetY,
    delay,
    casterId,
    data
  }: {
    skill?: Ability | string
    ap?: number
    positionX?: number
    positionY?: number
    orientation?: Orientation | number
    targetX?: number
    targetY?: number
    delay?: number
    casterId?: string
    data?: Record<string, number>
  } = {}) {
    if (!this.simulation || !this.simulation.room) {
      return
    }
    this.simulation.broadcastToSpectators(Transfer.ABILITY, {
      id: this.simulation.id,
      skill,
      ap,
      positionX,
      positionY,
      orientation,
      targetX,
      targetY,
      delay,
      casterId,
      data
    })
  }

  changePassive(newPassive: Passive) {
    if (this.passive === newPassive) {
      return
    }

    // remove old passive effects
    if (this.passive) {
      this.effectsFromPassive.forEach((effect) => {
        this.effectsSet.delete(effect)
      })
    }

    // set new passive
    this.passive = newPassive

    // apply new passive effects
    this.effectsFromPassive = (PassiveEffects[newPassive] ?? []).map(
      (effect) => (isPlainFunction(effect) ? effect() : effect)
    )
    this.effectsFromPassive.forEach((effect) => this.effectsSet.add(effect))
  }

  getEffects<T extends new (...args: any[]) => any>(
    effectClass: T
  ): InstanceType<T>[] {
    return [...this.effectsSet.values()]
      .filter(
        (effect): effect is InstanceType<T> => effect instanceof effectClass
      )
      .sort((a, b) => b.priority - a.priority)
  }

  addStack(amount = 1) {
    if (!this.player) return
    this.refToBoardPokemon.stacks += amount
    this.stacks = this.refToBoardPokemon.stacks
    //logger.debug(`${this.name} gained a stack (${this.stacks}/${this.stacksRequired})`)
    if (
      this.refToBoardPokemon.evolutionRule.type === EvolutionRuleType.STACK &&
      this.stacksRequired > 0 &&
      this.stacks === this.stacksRequired
    ) {
      const pokemonEvolved = EvolutionManager.tryEvolve(
        this.refToBoardPokemon as Pokemon,
        this.player
      )
      if (pokemonEvolved) {
        // evolve mid-fight ; does not gain immediately the new stats, this will be done at the end of the fight
        this.index = pokemonEvolved.index
        this.name = pokemonEvolved.name
        this.refToBoardPokemon = pokemonEvolved
        if (pokemonEvolved.passive === Passive.AURA) {
          this.refToBoardPokemon.aura = true
        }
      }
    }
    return
  }
}

export function canSell(pkm: Pkm) {
  return new PokemonClasses[pkm](pkm).canBeSold
}

function applyBigEaterBeltStatBuff(
  pokemon: PokemonEntity,
  value: number,
  caster: IPokemonEntity | "environment",
  nbDigits: number = 0
) {
  const isBuffOrBuffLost =
    value > 0 ||
    (value < 0 && caster !== "environment" && caster.team === pokemon.team)
  if (isBuffOrBuffLost && pokemon.items.has(Item.BIG_EATER_BELT)) {
    value = roundToNDigits(value * 1.25, nbDigits, "down")
  }
  return value
}

function applyTwistBandBuff(
  pokemon: PokemonEntity,
  value: number,
  caster: IPokemonEntity | "environment"
) {
  if (
    value < 0 &&
    pokemon.items.has(Item.TWIST_BAND) &&
    (caster === "environment" || caster.team !== pokemon.team)
  ) {
    value *= -1 // twist band turn debuffs into buffs
  }
  return value
}
