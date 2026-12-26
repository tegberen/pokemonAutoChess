import type { MapSchema } from "@colyseus/schema"
import {
  BENCH_GROUND_HOLES_OFFSET,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  FAIRY_WANDS_BY_SYNERGY_LEVEL,
  FIELD_HEAL_PER_SYNERGY_TIER,
  FIELD_SPEED_BUFF_PER_SYNERGY_TIER,
  MONSTER_AP_BUFF_PER_SYNERGY_TIER,
  MONSTER_ATTACK_BUFF_PER_SYNERGY_TIER,
  MONSTER_MAX_HP_BUFF_FACTOR_PER_SYNERGY_TIER,
  RarityCost,
  FIGHTING_BLOCKS_PER_THROW,
  FIGHTING_THROW_CRIT_CHANCE_PER_STAR,
  FIGHTING_THROW_DARK_JUMP_DELAY,
  FIGHTING_THROW_PARALYSIS_DURATION,
  ZEN_BALL_AWAKENING_TRUE_DAMAGE_DEF_RATIO
} from "../../config"
import {
  FIRE_ATK_BUFF_PER_SYNERGY_TIER,
  GROUND_ATK_BUFF_PER_SYNERGY_TIER,
  GROUND_DEF_BUFF_PER_SYNERGY_TIER,
  NORMAL_SHIELD_PER_ALLY_PER_SYNERGY_TIER,
  SOUND_ATK_BUFF_PER_SYNERGY_TIER,
  SOUND_PP_GAIN_PER_SYNERGY_TIER,
  SOUND_SPEED_BUFF_PER_SYNERGY_TIER,
  type SynergyTier,
  SynergyTiers,
  GOLDEN_BERRY_TREE_TYPES,
  VESPIQUEN_CLONE,
  WAND_PROC_COOLDOWN_MS_BY_WAND
} from "../../config/game/synergies"
import type Player from "../../models/colyseus-models/player"
import { getSynergyTier } from "../../models/colyseus-models/synergies"
import PokemonFactory, {
  getPokemonBaseline
} from "../../models/pokemon-factory"
import { type IPokemon, Title, Transfer } from "../../types"
import { EvolutionRuleType } from "../../types/EvolutionRules"
import { Ability } from "../../types/enum/Ability"
import {
  Blessing,
  SYMBIOTIC_SYMPHONY_GRASS_MAX_HP_PER_CRY,
  FURY_UNLEASHED_RAGE_DURATION,
  FURY_UNLEASHED_RAGE_PER_WILD_TIER,
  EARTHEN_BARRIER_GROUND_HOLE_BONUS,
  FURIOUS_FABRIC_SYNERGY_BY_SCARF,
  FERTILE_SOIL_DIG_PERMANENT_HP,
  BLOSSOM_FESTIVAL_MULCH_MULTIPLIER,
  FROST_BARRIER_CHECK_INTERVAL,
  FROST_BARRIER_DEFENSE,
  FROST_BARRIER_HP_THRESHOLD,
  FROST_BARRIER_SPEED,
  SPORE_CLOUDS_INTERVAL,
  SPORE_CLOUDS_STATUS_DURATION,
  FOGBOUND_LAKE_FIREFLIES,
  MYSTOGAN_PROC_CHANCE_BONUS,
  MYSTOGAN_WAND_COOLDOWN_REDUCTION_MS,
  FIRE_SHARD_LIFE_COST,
  FIRE_SHARD_MIN_TIER,
  FIRE_IGNITION_TIER,
  IGNITION_COOLDOWN_ROUNDS,
  BERRY_GROWTH_GOLDEN_TIER,
  WICKED_HUNTER_MONSTER_BONUS_PER_STATUS,
  MEGA_SOL_ZENITH_AP,
  MEGA_EXCADRILL_LEVELS_PER_DIG,
  GROUND_HOLE_ROW_STARTS
} from "../../types/enum/Blessing"
import {
  grantArcheologyRewards,
  grantEarthenBarrierScarves,
  revealNextBuriedTreasure
} from "../../services/blessings"
import { FlowerPot } from "../../types/enum/FlowerPot"
import { Awakening } from "../../types/enum/Awakening"
import { EffectEnum } from "../../types/enum/Effect"
import { AttackType, PokemonActionState, Team } from "../../types/enum/Game"
import {
  FireShards,
  Item,
  ItemComponents,
  Scarves,
  SynergyGems,
  SynergyGemsBuried,
  SynergyGivenByGem,
  Wands
} from "../../types/enum/Item"
import { Passive } from "../../types/enum/Passive"
import { Pillars, Pkm, PkmFamily } from "../../types/enum/Pokemon"
import { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { Synergy } from "../../types/enum/Synergy"
import { isIn } from "../../utils/array"
import {
  getBenchSize,
  getFreeSpaceOnBench,
  isOnBench,
  isOnBenchOutsideTideGuardianSlot,
  isTideGuardianSlot
} from "../../utils/board"
import { distanceC } from "../../utils/distance"
import { Weather } from "../../types/enum/Weather"
import { max, min } from "../../utils/number"
import { chance, pickNRandomIn, pickRandomIn } from "../../utils/random"
import { schemaValues } from "../../utils/schemas"
import { type Board, effectInLine } from "../board"
import { EvolutionManager } from "../evolution-logic/evolution-manager"
import {
  FlowerMonByPot,
  getFlowerPotsUnlocked,
  getWishItemOnPot
} from "../flower-pots"
import type { PokemonEntity } from "../pokemon-entity"
import type Simulation from "../simulation"
import { DelayedCommand } from "../simulation-command"
import { getPartnerTeamToCheer } from "../duo-wishes"
import { getUnitScore, getStrongestUnit } from "../unit-score"
import {
  type Effect,
  OnAbilityCastEffect,
  OnAttackEffect,
  OnAttackReceivedEffect,
  type OnAttackReceivedEffectArgs,
  OnBenchedDuringFightEffect,
  OnDamageDealtEffect,
  type OnDamageDealtEffectArgs,
  OnDamageReceivedEffect,
  type OnDamageReceivedEffectArgs,
  OnDeathEffect,
  OnGroundDiggingEffect,
  OnKillEffect,
  type OnKillEffectArgs,
  OnSimulationStartEffect,
  OnSpawnEffect,
  OnStageStartEffect,
  PeriodicEffect
} from "./effect"
import { PassiveEffects } from "./passives"
import {
  onFossilUnlockRockExplosion,
  onFossilUnlockRockUnitExploded
} from "../../services/fossil-unlocks"
import { isProtectedFromRetaliation } from "../retaliation"
import { AbilityStrategies } from "../abilities/abilities"
import { castAbility } from "../abilities/cast"
import { getMoveSpeed } from "../move-speed"

export class MonsterKillEffect extends OnKillEffect {
  hpBoosted: number = 0
  count: number = 0
  synergyTier: number
  constructor(tier: SynergyTier<Synergy.MONSTER>) {
    super(undefined, tier)
    this.synergyTier = SynergyTiers[Synergy.MONSTER].indexOf(tier) + 1
  }

  apply({ attacker, target }: OnKillEffectArgs) {
    const attackBoost =
      MONSTER_ATTACK_BUFF_PER_SYNERGY_TIER[this.synergyTier] ?? 0
    const apBoost = MONSTER_AP_BUFF_PER_SYNERGY_TIER[this.synergyTier] ?? 0
    let hpGain =
      MONSTER_MAX_HP_BUFF_FACTOR_PER_SYNERGY_TIER[this.synergyTier] ?? 0
    const { specialGameRule, avatarSynergy } = attacker.simulation.room.state
    if (
      specialGameRule === SpecialGameRule.AVATAR &&
      avatarSynergy === Synergy.MONSTER
    ) {
      hpGain *= 3
    }
    const hasWickedHunter =
      attacker.player?.blessings?.includes(Blessing.WICKED_HUNTER) === true
    const wickedHunterBonus =
      1 +
      WICKED_HUNTER_MONSTER_BONUS_PER_STATUS *
        target.status.countNegativeStatuses()
    // only rounded under the Wish, so plain Monster keeps its exact values
    const withWickedHunter = (stat: number) =>
      hasWickedHunter ? Math.floor(stat * wickedHunterBonus) : stat
    const lifeBoost = withWickedHunter(hpGain * target.maxHP)
    attacker.addAttack(withWickedHunter(attackBoost), attacker, 0, false)
    attacker.addAbilityPower(withWickedHunter(apBoost), attacker, 0, false)
    attacker.addMaxHP(lifeBoost, attacker, 0, false)
    this.hpBoosted += lifeBoost
    this.count += 1

    if (
      !attacker.isGhostOpponent &&
      this.synergyTier ===
        SynergyTiers[Synergy.MONSTER].indexOf(EffectEnum.MERCILESS) + 1 &&
      attacker.simulation.board.cells.every(
        (p) => !p || p.team === attacker.team || (!p.hp && !p.status?.resurrecting)
      )
    ) {
      attacker.addAttack(3, attacker, 0, false, true)
      attacker.addAbilityPower(10, attacker, 0, false, true)
      attacker.addMaxHP(10, attacker, 0, false, true)
      attacker.handleHeal(10, attacker, 0, false)
    }

    if (attacker.items.has(Item.BERSERK_GENE)) {
      attacker.status.triggerConfusion(1000, attacker, attacker)
    }
  }
}
function isEarthenBarrierScarfWearer(pokemon: PokemonEntity): boolean {
  return (
    pokemon.player?.blessings?.includes(Blessing.EARTHEN_BARRIER) === true &&
    pokemon.types.has(Synergy.GROUND) &&
    pokemon.types.has(Synergy.NORMAL) &&
    [...pokemon.items].some(
      (item) =>
        item === Item.SILK_SCARF || item in FURIOUS_FABRIC_SYNERGY_BY_SCARF
    )
  )
}

function countFullyDugRows(player?: Player) {
  return [0, 8, 16].reduce((count, startIdx) => {
    const row = player?.groundHoles.slice(startIdx, startIdx + 8) ?? []
    return count + (row.every((hole) => hole === 5) ? 1 : 0)
  }, 0)
}

function getGroundHoleBuffs(
  pokemon: PokemonEntity,
  player: Player | undefined,
  synergyTier: number,
  holeLevel: number
) {
  let defBuff = holeLevel * GROUND_DEF_BUFF_PER_SYNERGY_TIER[synergyTier]
  let atkBuff =
    holeLevel === 5 ? GROUND_ATK_BUFF_PER_SYNERGY_TIER[synergyTier] : 0
  if (synergyTier === 4) {
    const nbFullyDugRows = countFullyDugRows(player)
    defBuff += nbFullyDugRows * 5
    if (nbFullyDugRows === 3) atkBuff += 8
  }
  if (isEarthenBarrierScarfWearer(pokemon)) {
    atkBuff *= 1 + EARTHEN_BARRIER_GROUND_HOLE_BONUS
    defBuff *= 1 + EARTHEN_BARRIER_GROUND_HOLE_BONUS
  }
  return { atkBuff, defBuff }
}

function getHoleLevelUnder(pokemon: PokemonEntity, player?: Player) {
  const y =
    pokemon.team === Team.RED_TEAM
      ? BOARD_HEIGHT - 1 - pokemon.positionY
      : pokemon.positionY
  return player?.groundHoles[y * BOARD_WIDTH + pokemon.positionX] ?? 0
}

export class GroundHoleEffect extends OnSpawnEffect {
  constructor(effect: SynergyTier<Synergy.GROUND>) {
    const synergyTier = SynergyTiers[Synergy.GROUND].indexOf(effect) + 1
    super((pokemon, player) => {
      const { atkBuff, defBuff } = getGroundHoleBuffs(
        pokemon,
        player,
        synergyTier,
        getHoleLevelUnder(pokemon, player)
      )
      if (synergyTier === 4 && countFullyDugRows(player) === 3) {
        player?.titles.add(Title.MOLE)
      }
      pokemon.addAttack(atkBuff, pokemon, 0, false)
      pokemon.addDefense(defBuff, pokemon, 0, false)
      pokemon.addSpecialDefense(defBuff, pokemon, 0, false)
      pokemon.broadcastAbility({ skill: "GROUND_GROW" })
    })
  }
}

// TELEPATHY: the stats of a full hole for this fight, without digging one
export function applyCopiedGround(
  entity: PokemonEntity,
  player: Player,
  ownTier: number,
  copiedTier: number
) {
  const own = getGroundHoleBuffs(
    entity,
    player,
    ownTier,
    getHoleLevelUnder(entity, player)
  )
  const copied = getGroundHoleBuffs(entity, player, copiedTier, 5)
  const defGain = copied.defBuff - own.defBuff
  entity.addAttack(copied.atkBuff - own.atkBuff, entity, 0, false)
  entity.addDefense(defGain, entity, 0, false)
  entity.addSpecialDefense(defGain, entity, 0, false)
  entity.broadcastAbility({ skill: "GROUND_GROW" })
}

export class FireHitEffect extends OnAttackEffect {
  count: number = 0
  synergyTier: number
  constructor(effect: SynergyTier<Synergy.FIRE>) {
    super(undefined, effect)
    this.synergyTier = SynergyTiers[Synergy.FIRE].indexOf(effect) + 1
  }

  apply({ pokemon }) {
    const atkBuff = FIRE_ATK_BUFF_PER_SYNERGY_TIER[this.synergyTier]
    if (atkBuff) {
      pokemon.addAttack(atkBuff, pokemon, 0, false)
    }
    this.count += 1
  }
}

export const electricTripleAttackEffect = new OnAttackEffect(
  ({ pokemon, target, board, isTripleAttack }) => {
    if (isTripleAttack) return // ignore the effect of the 2nd and 3d attacks of triple attacks
    let shouldTriggerTripleAttack = false,
      isSupercharged = false
    if (pokemon.effects.has(EffectEnum.RISING_VOLTAGE)) {
      shouldTriggerTripleAttack = pokemon.count.attackCount % 4 === 0
    } else if (pokemon.effects.has(EffectEnum.POWER_SURGE)) {
      shouldTriggerTripleAttack = pokemon.count.attackCount % 3 === 0
    } else if (pokemon.effects.has(EffectEnum.SUPERCHARGED)) {
      shouldTriggerTripleAttack = pokemon.count.attackCount % 3 === 0
      isSupercharged = true
    }
    if (shouldTriggerTripleAttack) {
      pokemon.count.tripleAttackCount++

      if (pokemon.name === Pkm.MORPEKO && target) {
        target.status.triggerParalysis(2000, target, pokemon)
      }

      if (pokemon.name === Pkm.MORPEKO_HANGRY && target) {
        target.status.triggerWound(4000, target, pokemon)
      }

      pokemon.state.attack(pokemon, board, target, true)
      pokemon.state.attack(pokemon, board, target, true)
      if (isSupercharged && target) {
        target.addPP(-10, pokemon, 0, false)
        target.count.manaBurnCount++
        if (pokemon.player && !pokemon.isGhostOpponent) {
          pokemon.player.chargeCellBattery(5)
        }
      }
    }
  }
)

export class SoundCryEffect extends OnAbilityCastEffect {
  count: number = 0
  synergyTier: number = 0
  constructor(effect?: SynergyTier<Synergy.SOUND>) {
    super(undefined, effect)
    if (effect) {
      this.synergyTier = SynergyTiers[Synergy.SOUND].indexOf(effect) + 1
    }
  }

  apply(pokemon: PokemonEntity, board: Board) {
    pokemon.broadcastAbility({ skill: Ability.ECHO })
    const attackBuff = SOUND_ATK_BUFF_PER_SYNERGY_TIER[this.synergyTier] ?? 0
    const speedBuff = SOUND_SPEED_BUFF_PER_SYNERGY_TIER[this.synergyTier] ?? 0
    const ppGain = SOUND_PP_GAIN_PER_SYNERGY_TIER[this.synergyTier] ?? 0

    const chimecho = board
      .getAdjacentCells(pokemon.positionX, pokemon.positionY)
      .map((cell) => cell.value)
      .filter<PokemonEntity>((value): value is PokemonEntity => !!value)
      .find((entity) => entity.passive === Passive.CHIMECHO)

    if (chimecho) {
      chimecho.addPP(3, pokemon, 0, false)
    }

    const centerStageAlly = board.cells.find(
      (ally) => ally?.team === pokemon.team && ally.centerStageSpotlight
    )
    const centerStageScale =
      pokemon.player?.blessings?.includes(Blessing.CENTER_STAGE) &&
      pokemon.hasSynergyEffect(Synergy.SOUND) &&
      centerStageAlly &&
      distanceC(
        pokemon.positionX,
        pokemon.positionY,
        centerStageAlly.positionX,
        centerStageAlly.positionY
      ) === 1
        ? 2
        : 1
    const scale =
      (pokemon.passive === Passive.MEGA_LAUNCHER ? 3 : 1) * centerStageScale

    const cheer = (ally: PokemonEntity) => {
      if (ally.passive === Passive.COMATOSE && ally.status.sleep) {
        ally.addAbilityPower(5, pokemon, 0, false)
      } else {
        ally.status.sleepCooldown = 0
      }
      ally.addAttack(attackBuff * scale, pokemon, 0, false)
      ally.addSpeed(speedBuff * scale, pokemon, 0, false)
      ally.addPP(ppGain * scale, pokemon, 0, false)
      ally.count.soundCryCount += scale
      if (
        ally.types.has(Synergy.GRASS) &&
        ally.player?.blessings?.includes(Blessing.SYMBIOTIC_SYMPHONY)
      ) {
        ally.addMaxHP(SYMBIOTIC_SYMPHONY_GRASS_MAX_HP_PER_CRY, ally, 0, false)
      }
    }
    board.cells.forEach((ally) => {
      if (ally?.team === pokemon.team) cheer(ally)
    })
    getPartnerTeamToCheer(pokemon)?.forEach((ally) => {
      if (ally.hp > 0) cheer(ally)
    })
  }
}

export const humanHealEffect = new OnDamageDealtEffect(
  ({ pokemon, target, damage, isRetaliation }: OnDamageDealtEffectArgs) => {
    if (isRetaliation) return // don't lifesteal on retaliation dammage from items
    if (target.id === pokemon.id) return // prevent healing from self-inflicted damage (e.g. Flame Orb)
    let lifesteal = 0
    if (pokemon.effects.has(EffectEnum.MEDITATE)) {
      lifesteal = 0.25
    } else if (pokemon.effects.has(EffectEnum.FOCUS_ENERGY)) {
      lifesteal = 0.35
    } else if (pokemon.effects.has(EffectEnum.CALM_MIND)) {
      lifesteal = 0.5
    }
    pokemon.handleHeal(Math.ceil(lifesteal * damage), pokemon, 0, false)
  },
  EffectEnum.MEDITATE
)

/* FROST_BARRIER swaps between two bonuses as the unit crosses 50% HP, so it
   tracks which one is currently applied and undoes it before applying the other */
export function makeFrostBarrierEffect() {
  let appliedAboveThreshold: boolean | null = null
  return new PeriodicEffect(
    (entity) => {
      const isAboveThreshold =
        entity.hp / entity.maxHP > FROST_BARRIER_HP_THRESHOLD
      if (isAboveThreshold === appliedAboveThreshold) return

      if (appliedAboveThreshold === true) {
        entity.addDefense(-FROST_BARRIER_DEFENSE, entity, 0, false)
      } else if (appliedAboveThreshold === false) {
        entity.addSpeed(-FROST_BARRIER_SPEED, entity, 0, false)
      }

      if (isAboveThreshold) {
        entity.addDefense(FROST_BARRIER_DEFENSE, entity, 0, false)
      } else {
        entity.addSpeed(FROST_BARRIER_SPEED, entity, 0, false)
      }
      appliedAboveThreshold = isAboveThreshold
    },
    EffectEnum.SNOW,
    FROST_BARRIER_CHECK_INTERVAL
  )
}

/* SECOND_WIND makes a resurrection count as a KO, so this has to be callable
   from the resurrection path as well as from OnFieldDeathEffect */
export function applyFieldDeathBuffs(
  pokemon: PokemonEntity,
  board: Board,
  effect?: SynergyTier<Synergy.FIELD>
) {
  if (pokemon.isSpawn) return
  const allyEffects =
    pokemon.team === Team.BLUE_TEAM
      ? pokemon.simulation.blueEffects
      : pokemon.simulation.redEffects
  const activeEffect =
    effect ?? SynergyTiers[Synergy.FIELD].findLast((e) => allyEffects.has(e))
  if (!activeEffect) return

  const synergyTier = SynergyTiers[Synergy.FIELD].indexOf(activeEffect) + 1
  const heal = FIELD_HEAL_PER_SYNERGY_TIER[synergyTier] ?? 0
  const speedBoost = FIELD_SPEED_BUFF_PER_SYNERGY_TIER[synergyTier] ?? 0
  const simulation = pokemon.simulation
  simulation.room.clock.setTimeout(() => {
    // the room clock outlives the fight, which can end within this tick
    if (simulation.finished) return
    board.forEach((x, y, value) => {
      if (
        value &&
        value.simulation &&
        value.team === pokemon.team &&
        value.types.has(Synergy.FIELD)
      ) {
        value.count.fieldCount++
        value.handleHeal(heal, pokemon, 0, false)
        value.addSpeed(speedBoost, value, 0, false)
      }
    })
  }, 16) // delay to next tick, targeting 60 ticks per second
}

export class OnFieldDeathEffect extends OnDeathEffect {
  constructor(effect: SynergyTier<Synergy.FIELD>) {
    super(({ pokemon, board }) => {
      applyFieldDeathBuffs(pokemon, board, effect)
    }, effect)
  }
}

export class FlyingProtectionEffect extends OnDamageReceivedEffect {
  priority = -1
  flyingProtection: number = 0
  constructor(effect: EffectEnum) {
    super(undefined, effect)
    if (effect === EffectEnum.FEATHER_DANCE || effect === EffectEnum.TAILWIND) {
      this.flyingProtection = 1
    } else if (
      effect === EffectEnum.MAX_AIRSTREAM ||
      effect === EffectEnum.SKYDIVE
    ) {
      this.flyingProtection = 2
    }
  }
  apply({ pokemon, board }: OnDamageReceivedEffectArgs) {
    // Flying protection
    if (
      this.flyingProtection > 0 &&
      pokemon.hp > 0 &&
      pokemon.canMove &&
      !pokemon.status.paralysis
    ) {
      const pcHp = pokemon.hp / pokemon.maxHP
      const shouldProcAt50 =
        pokemon.effects.has(EffectEnum.MAX_AIRSTREAM) ||
        pokemon.effects.has(EffectEnum.SKYDIVE)

      if (
        (this.flyingProtection === 1 && pcHp < 0.2) ||
        (shouldProcAt50 && this.flyingProtection === 2 && pcHp < 0.5)
      ) {
        this.flyingProtection--
        pokemon.flyAway(board)
      }
    }
  }

  trigger(pokemon: PokemonEntity, board: Board) {
    pokemon.flyAway(board)
  }
}

export function throwAway(
  thrower: PokemonEntity,
  target: PokemonEntity,
  board: Board
) {
  const destination = board.getSafePlaceAwayFrom(
    target.positionX,
    target.positionY,
    target.team
  )
  if (!destination || target.items.has(Item.PROTECTIVE_PADS)) return null
  thrower.broadcastAbility({
    skill: "FIGHTING_KNOCKBACK",
    targetX: thrower.positionX,
    targetY: thrower.positionY
  })
  target.addShield(-target.shield, thrower, 0, false)
  target.handleDamage({
    damage: thrower.atk,
    board,
    attackType: AttackType.PHYSICAL,
    attacker: thrower,
    shouldTargetGainMana: true,
    isRetaliation: true
  })
  if (thrower.awakening === Awakening.ZEN_BALL) {
    target.handleDamage({
      damage: Math.round(ZEN_BALL_AWAKENING_TRUE_DAMAGE_DEF_RATIO * thrower.def),
      board,
      attackType: AttackType.TRUE,
      attacker: thrower,
      shouldTargetGainMana: true,
      isRetaliation: true
    })
  }
  target.broadcastAbility({
    skill: "FIGHTING_THROW_FIST",
    positionX: target.positionX,
    positionY: target.positionY,
    targetX: destination.x,
    targetY: destination.y
  })
  target.moveTo(destination.x, destination.y, board, true)
  const wasThrown =
    target.positionX === destination.x && target.positionY === destination.y
  // otherwise DARK melee jumps straight back before the throw is visible
  if (wasThrown && target.types.has(Synergy.DARK) && target.range === 1) {
    target.cooldown = FIGHTING_THROW_DARK_JUMP_DELAY
  }
  return destination
}

export class FightingKnockbackEffect extends OnDamageReceivedEffect {
  constructor(effect: EffectEnum) {
    super(undefined, effect)
  }
  apply({ pokemon, board, isRetaliation }: OnDamageReceivedEffectArgs) {
    // Fighting knockback for Pikachu Libre
    if (
      pokemon.name === Pkm.PIKACHU_LIBRE &&
      pokemon.count.fightingBlockCount > 0 &&
      pokemon.count.fightingBlockCount % FIGHTING_BLOCKS_PER_THROW === 0
    ) {
      pokemon.status.triggerRage(2000, pokemon)
    }
    if (
      pokemon.count.fightingThrowCharge >= FIGHTING_BLOCKS_PER_THROW &&
      !isRetaliation &&
      distanceC(
        pokemon.positionX,
        pokemon.positionY,
        pokemon.targetX,
        pokemon.targetY
      ) === 1
    ) {
      const targetAtContact = board.getEntityOnCell(
        pokemon.targetX,
        pokemon.targetY
      )
      if (
        !targetAtContact ||
        targetAtContact.range > 1 ||
        distanceC(
          pokemon.targetX,
          pokemon.targetY,
          pokemon.positionX,
          pokemon.positionY
        ) > 1
      ) {
        // no target or not at contact
        return
      }

      const destination = throwAway(pokemon, targetAtContact, board)
      if (destination) {
        pokemon.count.fightingThrowCharge = 0
        pokemon.fightingThrowCount++
        targetAtContact.status.triggerParalysis(
          FIGHTING_THROW_PARALYSIS_DURATION,
          targetAtContact,
          pokemon
        )
        pokemon.addCritChance(
          FIGHTING_THROW_CRIT_CHANCE_PER_STAR * pokemon.stars,
          pokemon,
          0,
          false
        )
        const isFuryUnleashed =
          pokemon.types.has(Synergy.WILD) &&
          pokemon.player?.blessings?.includes(Blessing.FURY_UNLEASHED)
        const isScrappy = pokemon.heroBlessings.has(Blessing.SCRAPPY)
        if (isFuryUnleashed || isScrappy) {
          const landingCell = board
            .getAdjacentCells(destination.x, destination.y)
            .find((cell) => cell.value === undefined)
          if (landingCell) {
            pokemon.moveTo(landingCell.x, landingCell.y, board, true)
          }
        }
        if (isScrappy) {
          const thrownTarget = targetAtContact
          pokemon.commands.push(
            new DelayedCommand(
              () => {
                if (
                  pokemon.hp <= 0 ||
                  thrownTarget.hp <= 0 ||
                  !pokemon.canCast
                ) {
                  return
                }
                pokemon.setTarget(thrownTarget)
                pokemon.pp += pokemon.maxPP
                castAbility(
                  AbilityStrategies[pokemon.skill],
                  pokemon,
                  board,
                  thrownTarget
                )
              },
              Math.round(500 / getMoveSpeed(pokemon))
            )
          )
        }
        if (isFuryUnleashed && pokemon.player) {
          const wildTier = getSynergyTier(
            pokemon.player.synergies,
            Synergy.WILD
          )
          pokemon.status.triggerRage(
            FURY_UNLEASHED_RAGE_DURATION +
              wildTier * FURY_UNLEASHED_RAGE_PER_WILD_TIER,
            pokemon
          )
        }
      }
    }
  }
}

export const fightingTrainingEffect = new OnBenchedDuringFightEffect(
  ({ pokemon, player }) => {
    const pillar = schemaValues(player.board).find((p) => {
      return (
        isIn(Pillars, p.name) &&
        isOnBench(p) &&
        p.positionX === pokemon.positionX - 1
      )
    })

    if (pillar || (isOnBench(pokemon) && pokemon.positionX === 0)) {
      pokemon.action = PokemonActionState.TRAINING
    }
  }
)

export const onFlowerMonDeath = new OnDeathEffect(({ pokemon, board }) => {
  if (!pokemon.player) return
  if (!pokemon.isGhostOpponent) {
    const hasBellossom = pokemon.player.flowerPots.some(
      (pot) => pot.name === Pkm.BELLOSSOM
    )
    const mulchMultiplier =
      !hasBellossom &&
      pokemon.player.blessings?.includes(Blessing.BLOSSOM_FESTIVAL)
        ? BLOSSOM_FESTIVAL_MULCH_MULTIPLIER
        : 1
    pokemon.player.collectMulch(pokemon.stars * mulchMultiplier)
  }

  const potsAvailable = getFlowerPotsUnlocked(pokemon.player)
  const { flowerSpawnByPlayerId } = pokemon.simulation
  const spawnIndex = flowerSpawnByPlayerId.get(pokemon.player.id) ?? 0
  const nextPot: FlowerPot | undefined = potsAvailable[spawnIndex]
  flowerSpawnByPlayerId.set(pokemon.player.id, spawnIndex + 1)

  if (nextPot) {
    const blessings = pokemon.player.blessings
    const spawnSpot = board.getFarthestTargetCoordinateAvailablePlace(
      pokemon,
      true
    )
    if (spawnSpot) {
      const flowerToSpawn = pokemon.player.flowerPots.find((p) =>
        FlowerMonByPot[nextPot].includes(p.name)
      )
      if (!flowerToSpawn) {
        return console.error("No flower found to spawn for pot ", nextPot)
      }
      const entity = pokemon.simulation.addPokemon(
        flowerToSpawn,
        spawnSpot.x,
        spawnSpot.y,
        pokemon.team,
        true
      )
      entity.action = PokemonActionState.BLOSSOM
      entity.cooldown = 1000
      pokemon.player.pokemonsPlayed.add(flowerToSpawn.name)

      // the wish item is attached to the pot when the wish is taken, so the flower
      // already spawned holding it. it just must not be stolen off in combat
      const wishItem = getWishItemOnPot(pokemon.player, flowerToSpawn)
      if (wishItem) entity.unremovableItems.add(wishItem)

      if (nextPot === FlowerPot.WHITE && blessings?.includes(Blessing.MEGA_SOL)) {
        entity.isMegaSolAuraSource = true
        if (pokemon.simulation.weather === Weather.ZENITH) {
          board.forEach((x, y, ally) => {
            if (
              ally &&
              ally.team === entity.team &&
              distanceC(x, y, entity.positionX, entity.positionY) <=
                entity.range
            ) {
              ally.addAbilityPower(MEGA_SOL_ZENITH_AP, entity, 0, false)
            }
          })
        }
      }

      if (nextPot === FlowerPot.BLUE && blessings?.includes(Blessing.SPORE_CLOUDS)) {
        entity.effectsSet.add(createSporeCloudEffect())
      }

      if (
        nextPot === FlowerPot.PINK &&
        blessings?.includes(Blessing.DOUBLE_WINDFALL)
      ) {
        const twinSpot = pokemon.simulation.getClosestFreeCellTo(
          entity.positionX,
          entity.positionY,
          pokemon.team
        )
        if (twinSpot) {
          const twin = pokemon.simulation.addPokemon(
            flowerToSpawn,
            twinSpot.x,
            twinSpot.y,
            pokemon.team,
            true
          )
          // only one of the pair carries what the pot is holding
          schemaValues(twin.items).forEach((heldItem) =>
            twin.removeItem(heldItem)
          )
        }
      }
    }
  }
})

const createSporeCloudEffect = () =>
  new PeriodicEffect(
    (entity, board) => {
      const inflictStatus = pickRandomIn([
        (enemy: PokemonEntity) =>
          enemy.status.triggerPoison(
            SPORE_CLOUDS_STATUS_DURATION,
            enemy,
            entity
          ),
        (enemy: PokemonEntity) =>
          enemy.status.triggerParalysis(
            SPORE_CLOUDS_STATUS_DURATION,
            enemy,
            entity
          ),
        (enemy: PokemonEntity) =>
          enemy.status.triggerBurn(SPORE_CLOUDS_STATUS_DURATION, enemy, entity),
        (enemy: PokemonEntity) =>
          enemy.status.triggerSleep(SPORE_CLOUDS_STATUS_DURATION, enemy)
      ])
      board
        .getCellsInRange(entity.positionX, entity.positionY, entity.range, false)
        .forEach((cell) => {
          if (cell.value && cell.value.team !== entity.team) {
            inflictStatus(cell.value)
          }
        })
    },
    Item.KINGS_ROCK,
    SPORE_CLOUDS_INTERVAL
  )

export const wildBerserkEffect = new OnDamageReceivedEffect(
  ({ pokemon }: OnDamageReceivedEffectArgs) => {
    if (pokemon.hp > 0 && pokemon.hp < 0.3 * pokemon.maxHP) {
      pokemon.addSpeed(40, pokemon, 0, false)
      pokemon.addAttack(Math.ceil(0.4 * pokemon.baseAtk), pokemon, 0, false)
      pokemon.addShield(30, pokemon, 0, false)
      // Remove the effect to avoid multiple triggers
      pokemon.effectsSet.delete(wildBerserkEffect)
      // Remove after 3 seconds
      pokemon.commands.push(
        new DelayedCommand(() => {
          pokemon.addSpeed(-40, pokemon, 0, false)
          pokemon.addAttack(
            -Math.ceil(0.4 * pokemon.baseAtk),
            pokemon,
            0,
            false
          )
        }, 3000)
      )
    }
  }
)

export const normalShieldEffect = new OnSimulationStartEffect(
  ({ entity, simulation }) => {
    boostScarfHolderAtPurePower(entity)

    // every NORMAL Pokémon carries this effect, but the team is shielded once
    if (normalTeamsShielded.get(simulation)?.has(entity.team)) return
    const teamsShielded =
      normalTeamsShielded.get(simulation) ?? new Set<Team>()
    normalTeamsShielded.set(simulation, teamsShielded.add(entity.team))
    shieldTeamOfNormal(entity, simulation)
  }
)

// a copied NORMAL shields on top of the team's own, given by the copier alone.
// A copier that was NORMAL already only adds what its own level did not give
export function applyCopiedNormal(
  entity: PokemonEntity,
  simulation: Simulation,
  ownTier = 0
) {
  boostScarfHolderAtPurePower(entity)
  shieldTeamOfNormal(entity, simulation, { giver: entity, ownTier })
}

function boostScarfHolderAtPurePower(entity: PokemonEntity) {
  if (
    entity.effects.has(EffectEnum.PURE_POWER) &&
    schemaValues(entity.items).some((item) => Scarves.includes(item))
  ) {
    // All Silk Scarf-made item holders gain 30% base Attack and 30 Ability Power.
    entity.addAttack(Math.round(0.3 * entity.baseAtk), entity, 0, false)
    entity.addAbilityPower(30, entity, 0, false)
  }
}

function shieldTeamOfNormal(
  entity: PokemonEntity,
  simulation: Simulation,
  copied?: { giver: PokemonEntity; ownTier: number }
) {
  const blessings = entity.player?.blessings
  /* WRAPPED_UP turns whatever NORMAL would have shielded into permanent max
     HP for scarf holders, so it has to wrap every grant below */
  const grantNormalBonus = (
    target: PokemonEntity,
    amount: number,
    giver: PokemonEntity
  ) => {
    const wrapsIntoMaxHP =
      blessings?.includes(Blessing.WRAPPED_UP) &&
      schemaValues(target.items).some((item) => Scarves.includes(item))
    if (wrapsIntoMaxHP) {
      target.addMaxHP(amount, giver, 0, false)
    } else {
      target.addShield(amount, giver, 0, false)
    }
  }

  const synergyTier =
    SynergyTiers[Synergy.NORMAL].findIndex((effect) =>
      entity.effects.has(effect)
    ) + 1
  const shieldPerAlly =
    (NORMAL_SHIELD_PER_ALLY_PER_SYNERGY_TIER[synergyTier] ?? 0) -
    (NORMAL_SHIELD_PER_ALLY_PER_SYNERGY_TIER[copied?.ownTier ?? 0] ?? 0)
  const allies: PokemonEntity[] = []
  simulation.board.forEach((x, y, ally) => {
    if (ally && ally.team === entity.team && ally.hp > 0) {
      allies.push(ally)
    }
  })
  // each NORMAL Pokémon gives its share, so Battle Stats credit them all.
  // Spawns have no Battle Stats row, so their share would vanish
  const givers = copied
    ? [copied.giver]
    : allies.filter(
        (ally) => ally.types.has(Synergy.NORMAL) && !ally.isSpawn
      )
  if (givers.length === 0) givers.push(entity)
  const shieldPerTarget = shieldPerAlly * allies.length
  allies.forEach((ally) =>
    givers.forEach((giver, index) => {
      const share =
        Math.floor(shieldPerTarget / givers.length) +
        (index < shieldPerTarget % givers.length ? 1 : 0)
      grantNormalBonus(ally, share, giver)
    })
  )
}

const normalTeamsShielded = new WeakMap<Simulation, Set<Team>>()

export const bugSwarmSpawnEffect = new OnStageStartEffect(
  ({ player, room }) => {
    if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) > 0 && !player.isBot) {
      const bugsNotFinal = [...player.board.values()]
        .filter((p) => p.types.has(Synergy.BUG) && !p.final)
        .sort((a, b) => RarityCost[a.rarity] - RarityCost[b.rarity])
      if (bugsNotFinal.length > 0) {
        const spawn = getPokemonBaseline(bugsNotFinal[0]!.name)
        room.spawnOnBench(player, spawn, "nest")
      }
    }
  }
)

const WAND_BASE_PROC_CHANCE = 0.05
const lastWandProcTimeByAttacker = new WeakMap<
  PokemonEntity,
  Map<Item, number>
>()

function rollWandProc(
  attacker: PokemonEntity,
  wand: Item,
  wandProcChance: number
): boolean {
  let lastProcTimeByWand = lastWandProcTimeByAttacker.get(attacker)
  if (!lastProcTimeByWand) {
    lastProcTimeByWand = new Map()
    lastWandProcTimeByAttacker.set(attacker, lastProcTimeByWand)
  }
  const lastProcTime = lastProcTimeByWand.get(wand)
  const mystoganCooldownReduction = attacker.player?.blessings?.includes(
    Blessing.MYSTOGAN
  )
    ? MYSTOGAN_WAND_COOLDOWN_REDUCTION_MS
    : 0
  const wandCooldown = Math.max(
    0,
    (WAND_PROC_COOLDOWN_MS_BY_WAND[wand] ?? 0) - mystoganCooldownReduction
  )
  if (lastProcTime !== undefined && Date.now() - lastProcTime < wandCooldown)
    return false
  if (!chance(wandProcChance, attacker)) return false
  lastProcTimeByWand.set(wand, Date.now())
  return true
}

/* MYSTOGAN: at every FAIRY tier reached, the one wand the offer left out */
export function getMystoganWands(player: Player): Item[] {
  const fairyTier = getSynergyTier(player.synergies, Synergy.FAIRY)
  const wands: Item[] = []
  for (let tier = 0; tier < fairyTier; tier++) {
    const offered = player.fairyWandChoicesRolls[tier]
    const pool = FAIRY_WANDS_BY_SYNERGY_LEVEL[tier]
    if (!offered || !pool) continue
    const unshown = pool.find((wand) => offered.includes(wand) === false)
    if (unshown) wands.push(unshown)
  }
  return wands
}

export function applyWandEffects(
  pokemon: PokemonEntity,
  target: PokemonEntity,
  crit: boolean
): { takenDamage: number; death: boolean } {
  const board = pokemon.simulation.board
  const heldWands = pokemon.player?.items.filter((item) => isIn(Wands, item)) ?? []
  /* MYSTOGAN: the wand left out of each offer works too, but only its effect —
     the special damage stays with the wands actually held */
  const hasMystogan =
    pokemon.player?.blessings?.includes(Blessing.MYSTOGAN) === true
  const wands: { wand: Item; dealsSpecialDamage: boolean }[] = [
    ...heldWands.map((wand) => ({ wand, dealsSpecialDamage: true })),
    ...(hasMystogan && pokemon.player
      ? getMystoganWands(pokemon.player).map((wand) => ({
          wand,
          dealsSpecialDamage: false
        }))
      : [])
  ]
  if (wands.length === 0) {
    return { takenDamage: 0, death: false }
  }

  const wandProcChance =
    WAND_BASE_PROC_CHANCE + (hasMystogan ? MYSTOGAN_PROC_CHANCE_BONUS : 0)
  let specialDamageFactor = 0

  for (const { wand, dealsSpecialDamage } of wands) {
    if (dealsSpecialDamage) specialDamageFactor += 0.2
    switch (wand) {
      case Item.CONFUSE_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          target.status.triggerConfusion(2000, target, pokemon)
          target.addSpecialDefense(-3, pokemon, 0, false)
        }
        break
      }
      case Item.PETRIFY_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          target.status.triggerLocked(2000, target)
          target.addDefense(-3, pokemon, 0, false)
        }
        break
      }
      case Item.SLOW_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          target.status.triggerParalysis(2000, target, pokemon)
          target.addSpeed(-10, pokemon, 0, false)
        }
        break
      }
      case Item.SLUMBER_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          target.status.triggerSleep(2000, target)
          target.addAttack(-3, pokemon, 0, false)
        }
        break
      }
      case Item.BLAST_WAND: {
        if (crit) {
          specialDamageFactor += 0.3
          pokemon.broadcastAbility({ skill: "PUFF_PINK" })
        }
        break
      }
      case Item.SPIRIT_WAND: {
        specialDamageFactor += pokemon.count.ult * 0.05
        if (rollWandProc(pokemon, wand, 0.2)) {
          pokemon.addPP(5, pokemon, 0, false)
        }
        break
      }
      case Item.GUIDING_WAND: {
        if (rollWandProc(pokemon, wand, 0.5)) {
          const lowestHpAdjacentEnemy = board
            .getAdjacentCells(target.positionX, target.positionY)
            .filter((cell) => cell.value && cell.value.team !== pokemon.team)
            .map((cell) => cell.value as PokemonEntity)
            .reduce(
              (lowest, current) =>
                current.hp / current.maxHP < lowest.hp / lowest.maxHP
                  ? current
                  : lowest,
              target
            )
          target = lowestHpAdjacentEnemy || target
          if (lowestHpAdjacentEnemy) {
            pokemon.broadcastAbility({
              skill: "FAIRY_HIT",
              targetX: lowestHpAdjacentEnemy.positionX,
              targetY: lowestHpAdjacentEnemy.positionY
            })
          }
        }
        break
      }
      case Item.SURROUND_WAND: {
        const adjacentEnemies = board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .filter((cell) => cell.value && cell.value.team !== pokemon.team)
        specialDamageFactor += 0.05 * adjacentEnemies.length
        break
      }
      case Item.TWO_EDGED_WAND: {
        specialDamageFactor += 0.3
        break
      }
    }
  }

  const specialDamage = specialDamageFactor * pokemon.atk
  let { takenDamage, death } = target.handleSpecialDamage(
    specialDamage,
    board,
    AttackType.SPECIAL,
    pokemon,
    false,
    false
  )

  // effects based on wands special damage, applied after calculation
  for (const { wand } of wands) {
    switch (wand) {
      case Item.HP_SWAP_WAND: {
        if (rollWandProc(pokemon, wand, 0.2)) {
          target.addMaxHP(-Math.floor(takenDamage), pokemon, 0, false)
          if (target.items.has(Item.TWIST_BAND) === false) {
            pokemon.addMaxHP(Math.floor(takenDamage), pokemon, 0, false)
          }
        }
        break
      }
      case Item.SURROUND_WAND: {
        if (rollWandProc(pokemon, wand, 0.1)) {
          const adjacentEnemies = board
            .getAdjacentCells(pokemon.positionX, pokemon.positionY)
            .filter(
              (cell) =>
                cell.value &&
                cell.value.team !== pokemon.team &&
                cell.value.id !== target.id
            )
            .map((cell) => cell.value as PokemonEntity)
          pokemon.broadcastAbility({ skill: "FAIRY_CRIT" })
          adjacentEnemies
            .filter((e) => e.id !== target.id)
            .forEach((enemy) => {
              const { takenDamage: additionalDamage, death: adjacentDeath } =
                enemy.handleSpecialDamage(
                  specialDamage,
                  board,
                  AttackType.SPECIAL,
                  pokemon,
                  false,
                  false
                )
              takenDamage += additionalDamage
              if (adjacentDeath) death = true
            })
        }
        break
      }
      case Item.TWO_EDGED_WAND: {
        if (
          !chance(0.8, pokemon) &&
          pokemon.items.has(Item.PROTECTIVE_PADS) === false
        ) {
          // self-inflict the same damage
          const selfDamage = specialDamage
          pokemon.handleSpecialDamage(
            selfDamage,
            board,
            AttackType.SPECIAL,
            pokemon,
            false,
            false
          )
        }
        break
      }
      case Item.WARP_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance) && target.hp > 0) {
          const teleportationCell = board.getTeleportationCell(
            target.positionX,
            target.positionY,
            target.team
          )
          if (teleportationCell) {
            pokemon.broadcastAbility({
              skill: "WARP_WAND",
              targetX: target.positionX,
              targetY: target.positionY
            })
            pokemon.broadcastAbility({
              skill: "WARP_WAND",
              targetX: target.positionX,
              targetY: target.positionY
            })
            target.moveTo(teleportationCell.x, teleportationCell.y, board, true)
          }
        }
        break
      }
      case Item.SWITCHER_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance) && target.hp > 0) {
          const farthestTarget = pokemon.state.getFarthestTarget(pokemon, board)
          if (farthestTarget) {
            pokemon.broadcastAbility({
              skill: "WARP_WAND",
              targetX: target.positionX,
              targetY: target.positionY
            })
            pokemon.broadcastAbility({
              skill: "WARP_WAND",
              targetX: farthestTarget.positionX,
              targetY: farthestTarget.positionY
            })
            target.moveTo(
              farthestTarget.positionX,
              farthestTarget.positionY,
              board,
              true
            )
          }
        }
        break
      }
      case Item.WHIRLWIND_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          pokemon.broadcastAbility({ skill: "WHIRLWIND_WAND" })
          effectInLine(board, pokemon, target, (cell) => {
            if (cell.value && cell.value.team !== pokemon.team) {
              const freeCellInTheBack = board.getSafePlaceAwayFrom(
                cell.value.positionX,
                cell.value.positionY,
                cell.value.team,
                2
              )
              if (freeCellInTheBack) {
                cell.value.moveTo(
                  freeCellInTheBack.x,
                  freeCellInTheBack.y,
                  board,
                  true
                )
              }
            }
          })
        }
        break
      }
      case Item.TUNNEL_WAND: {
        if (rollWandProc(pokemon, wand, wandProcChance)) {
          pokemon.broadcastAbility({ skill: "FAIRY_TUNNEL" })
          effectInLine(board, pokemon, target, (cell) => {
            if (
              cell.value != null &&
              cell.value.team !== pokemon.team &&
              cell.value.id !== target.id
            ) {
              const { takenDamage: tunnelTakenDamage, death: tunnelDeath } =
                cell.value.handleSpecialDamage(
                  specialDamage,
                  board,
                  AttackType.SPECIAL,
                  pokemon,
                  false,
                  false
                )
              takenDamage += tunnelTakenDamage
              if (tunnelDeath) death = true
            }
          })
        }
        break
      }
    }
  }

  return { takenDamage, death }
}

export const pounceWandEffect = new OnAttackReceivedEffect(
  ({
    pokemon,
    board,
    totalDamage,
    attacker,
    crit
  }: OnAttackReceivedEffectArgs) => {
    // proc fairy splash damage
    if (
      pokemon.fairySplashCooldown === 0 &&
      attacker &&
      rollWandProc(pokemon, Item.POUNCE_WAND, crit ? 1 : 0.1)
    ) {
      const shockDamageFactor = 0.3
      const shockDamage = min(1)(Math.round(shockDamageFactor * totalDamage))
      pokemon.count.fairyCritCount++
      pokemon.fairySplashCooldown = 250

      const distance = distanceC(
        pokemon.positionX,
        pokemon.positionY,
        attacker.positionX,
        attacker.positionY
      )

      if (distance <= 1) {
        // melee range
        board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY, false)
          .forEach((cell) => {
            if (
              cell.value &&
              cell.value.team !== pokemon.team &&
              !isProtectedFromRetaliation(cell.value)
            ) {
              cell.value.handleDamage({
                damage: shockDamage,
                board,
                attackType: AttackType.SPECIAL,
                attacker: pokemon,
                isRetaliation: true,
                shouldTargetGainMana: true
              })
            }
          })
      }
    }
  }
)

export const rockDeathExplosionT1 = new OnDeathEffect(
  ({ board, pokemon }) => rockDeathExplosion(pokemon, board, 1000),
  EffectEnum.BATTLE_ARMOR
)
export const rockDeathExplosionT2 = new OnDeathEffect(
  ({ board, pokemon }) => rockDeathExplosion(pokemon, board, 2000),
  EffectEnum.MOUTAIN_RESISTANCE
)
export const rockDeathExplosionT3 = new OnDeathEffect(
  ({ board, pokemon }) => rockDeathExplosion(pokemon, board, 3000),
  EffectEnum.DIAMOND_STORM
)

function rockDeathExplosion(
  pokemon: PokemonEntity,
  board: Board,
  armorBreakMs: number,
): void {
  pokemon.broadcastAbility({
    skill: "ROCK_EXPLOSION",
  })
  onFossilUnlockRockUnitExploded(pokemon)
  const cells = board.getAdjacentCells(pokemon.positionX, pokemon.positionY)
  cells.forEach((cell) => {
    const target = cell.value
    if (!target || target.team === pokemon.team) return

    target.status.triggerArmorReduction(armorBreakMs, target)
    onFossilUnlockRockExplosion(pokemon, target)
  })
}

export const cloneBugs = ({
  board,
  teamIndex,
  player,
  effects,
  simulation
}: {
  board: MapSchema<IPokemon, string>
  teamIndex: number
  player: Player | undefined
  effects: Set<EffectEnum>
  simulation: Simulation
}) => {
  const bugTeam = new Array<IPokemon>()
  board.forEach((pkm) => {
    if (pkm.types.has(Synergy.BUG) && pkm.positionY != 0) {
      bugTeam.push(pkm)
    }
  })
  bugTeam.sort((a, b) => getUnitScore(b) - getUnitScore(a))

  let numberOfBugsToClone = 0
  if (effects.has(EffectEnum.COCOON)) {
    numberOfBugsToClone = 1
  }
  if (effects.has(EffectEnum.INFESTATION)) {
    numberOfBugsToClone = 2
  }
  if (effects.has(EffectEnum.HORDE)) {
    numberOfBugsToClone = 3
  }
  if (effects.has(EffectEnum.HEART_OF_THE_SWARM)) {
    numberOfBugsToClone = 4
  }
  numberOfBugsToClone = Math.min(numberOfBugsToClone, bugTeam.length)

  for (let i = 0; i < numberOfBugsToClone; i++) {
    let numberOfClones = 1
    const pokemonCloned = bugTeam[i]
    let clonePkm = pokemonCloned.name

    if (pokemonCloned.passive === Passive.VESPIQUEN) {
      numberOfClones = VESPIQUEN_CLONE.count
      clonePkm = VESPIQUEN_CLONE.pkm
    }

    for (
      let numberOfClone = 0;
      numberOfClone < numberOfClones;
      numberOfClone++
    ) {
      /* FOGBOUND_LAKE: rolled per clone, so Vespiquen's two copies can differ */
      const spawnedPkm = player?.blessings?.includes(Blessing.FOGBOUND_LAKE)
        ? pickRandomIn(FOGBOUND_LAKE_FIREFLIES)
        : clonePkm
      const clone = PokemonFactory.createPokemonFromName(spawnedPkm, player)
      clone.stacks = pokemonCloned.stacks

      if (pokemonCloned.awakening === Awakening.STICKY_GLOB) {
        const team =
          teamIndex === Team.BLUE_TEAM
            ? simulation.blueTeam
            : simulation.redTeam
        const awakenedEntity = schemaValues(team).find(
          (p) => p.refToBoardPokemon.id === pokemonCloned.id
        )
        const luckHolder = awakenedEntity ?? pokemonCloned
        pokemonCloned.items.forEach((item) => {
          if (chance(0.3, luckHolder)) {
            clone.items.add(item)
          }
        })
      }

      const coord = simulation.getClosestFreeCellToPokemon(
        pokemonCloned,
        teamIndex
      )
      if (coord) {
        const cloneEntity = simulation.addPokemon(
          clone,
          coord.x,
          coord.y,
          teamIndex,
          true,
          false,
          player
        )
        if (pokemonCloned.items.has(Item.SHED_SHELL)) {
          const team =
            teamIndex === Team.BLUE_TEAM
              ? simulation.blueTeam
              : simulation.redTeam
          const clonedEntity = schemaValues(team).find(
            (p) => p.refToBoardPokemon.id === pokemonCloned.id
          )
          if (clonedEntity) {
            clonedEntity.addMaxHP(
              -0.5 * pokemonCloned.maxHP,
              clonedEntity,
              0,
              false
            )
          }

          cloneEntity.addMaxHP(-0.5 * clone.maxHP, cloneEntity, 0, false)
        }
      }
    }
  }
}

const ASSURANCE_BLIND_DURATION = 2000
const FALSE_SURRENDER_VANISH_DURATION = 1500

export class DarkSubstituteEffect extends OnDamageReceivedEffect {
  triggered: boolean = false
  synergyLevel: number

  constructor(effect: EffectEnum) {
    super(({ pokemon, board }) => {
      if (
        pokemon.hp <= 0 ||
        pokemon.hp > 0.5 * pokemon.maxHP ||
        pokemon.range !== 1 ||
        this.triggered ||
        !pokemon.darkSubstituteEligible
      ) return

      const target = pokemon.simulation.entities.find(
        (e) => e.id === pokemon.targetEntityId
      ) as PokemonEntity | undefined
      if (!target) return

      const originX = pokemon.positionX
      const originY = pokemon.positionY

      const flyAwayCell = board.getSafePlaceAwayFrom(
        pokemon.positionX,
        pokemon.positionY,
        pokemon.team
      )
      if (!flyAwayCell) return

      pokemon.moveTo(flyAwayCell.x, flyAwayCell.y, board, false)
      this.triggered = true
      pokemon.broadcastAbility({ skill: "SUBSTITUTE" })

      const adjacentEmptyCells = board
        .getAdjacentCells(flyAwayCell.x, flyAwayCell.y)
        .filter((v) => v.value === undefined)
      if (adjacentEmptyCells.length > 0) {
        target.moveTo(adjacentEmptyCells[0].x, adjacentEmptyCells[0].y, board, true)
      }

      const substitute = PokemonFactory.createPokemonFromName(
        Pkm.SUBSTITUTE,
        pokemon.player
      )
      pokemon.simulation.addPokemon(substitute, originX, originY, pokemon.team, true, true)

      const substituteEntity = board.getEntityOnCell(originX, originY)
      if (!substituteEntity) return

      const substituteHP = Math.round(pokemon.maxHP * 0.25)
      substituteEntity.hp = substituteHP
      substituteEntity.maxHP = substituteHP

      board.cells
        .filter((p) => p?.targetEntityId === pokemon.id)
        .forEach((p) => { p!.targetEntityId = substituteEntity.id })

      if (this.synergyLevel >= 1) {
        substituteEntity.effectsSet.add(
          new OnDeathEffect(({ pokemon: sub, board: subBoard }) => {
            sub.broadcastAbility({ skill: "DARK_SUBSTITUTE" })
            subBoard
              .getAdjacentCells(sub.positionX, sub.positionY)
              .forEach((cell) => {
                if (cell.value && cell.value.team !== pokemon.team) {
                  cell.value.status.triggerBlinded(
                    ASSURANCE_BLIND_DURATION,
                    cell.value,
                    sub
                  )
                }
              })
          })
        )
      }

      if (this.synergyLevel >= 2) {
        board
          .getAdjacentCells(originX, originY)
          .forEach((cell) => {
            if (cell.value && cell.value.team !== pokemon.team && cell.value.hp > 0) {
              cell.value.setTarget(substituteEntity)
              pokemon.broadcastAbility({
                skill: "TAUNT_HIT",
                targetX: cell.value.positionX,
                targetY: cell.value.positionY
              })
            }
          })
      }

      const leapedTargetId = target.id
      let vanishTriggered = false
      // detonate substitute on kill
      pokemon.effectsSet.add(
        new OnKillEffect(({ attacker, target, board: killBoard }) => { 
          const sub = attacker.simulation.entities.find(
            e => e.name === Pkm.SUBSTITUTE && e.team === attacker.team && e.hp > 0
          )
          if (sub) {
            sub.hp = 0;
            (sub as PokemonEntity).state.triggerDeath(sub as PokemonEntity, attacker, killBoard, AttackType.TRUE)
          }
          // Dark 9: vanish after kill
          if (this.synergyLevel >= 3 && !vanishTriggered && target.id === leapedTargetId) { 
            vanishTriggered = true
            attacker.status.untargettable = true
            attacker.commands.push(
              new DelayedCommand(() => {
                attacker.status.untargettable = false
              }, FALSE_SURRENDER_VANISH_DURATION)
            )
          }
        })
      )
      // detonate substitute on death
      pokemon.effectsSet.add(
        new OnDeathEffect(({ pokemon: assassin, board: deathBoard }) => {
          const sub = assassin.simulation.entities.find(
            e => e.name === Pkm.SUBSTITUTE && e.team === assassin.team && e.hp > 0
          )
          if (!sub) return
          sub.hp = 0;
          (sub as PokemonEntity).state.triggerDeath(sub as PokemonEntity, assassin, deathBoard, AttackType.TRUE)
        })
      )
    })

    this.synergyLevel = [
      EffectEnum.HONE_CLAWS,
      EffectEnum.ASSURANCE,
      EffectEnum.BEAT_UP,
      EffectEnum.FALSE_SURRENDER
    ].indexOf(effect)
  }
}

export function isIgnitionActive(
  player: Pick<Player, "synergies" | "blessings">
) {
  return (
    player.blessings?.includes(Blessing.SOUL_BLAZE) === true ||
    getSynergyTier(player.synergies, Synergy.FIRE) >= FIRE_IGNITION_TIER
  )
}

export function canIgniteEveryRound(player: Pick<Player, "blessings">) {
  return player.blessings?.includes(Blessing.SOUL_BLAZE) === true
}

export function endIgnitionRound(player: Player) {
  player.board.forEach((pokemon) => {
    if (pokemon.ignitionCooldown > 0) pokemon.ignitionCooldown--
  })
  player.ignitedPokemonIds.forEach((id) => {
    const pokemon = player.board.get(id)
    if (!pokemon) return
    pokemon.setIgnited(false)
    // a Pokemon that never waits would only show a cooldown it ignores
    if (!canIgniteEveryRound(player)) {
      pokemon.ignitionCooldown = IGNITION_COOLDOWN_ROUNDS
    }
  })
  player.ignitedPokemonIds = []
}

const giveFireShardEffect = new OnStageStartEffect(({ player }) => {
  const fireShardsHeld = player.items.filter(
    (item) => FireShards.includes(item)
  ).length
  // a spent shard is counted as the synergy's own, so the next one comes back
  player.galeWingsFireShards = Math.min(
    player.galeWingsFireShards,
    fireShardsHeld
  )
  if (
    getSynergyTier(player.synergies, Synergy.FIRE) >= FIRE_SHARD_MIN_TIER &&
    fireShardsHeld === player.galeWingsFireShards &&
    player.life > FIRE_SHARD_LIFE_COST
  ) {
    player.items.push(player.fireShardVersion)
  }
})

const growBerryTreesEffect = new OnStageStartEffect(({ player }) => {
  const nbTrees = getSynergyTier(player.synergies, Synergy.GRASS)
  for (let i = 0; i < nbTrees; i++) {
    player.berryTreesStages[i] = max(3)(player.berryTreesStages[i] + 1)
  }
  if (!player.blessings?.includes(Blessing.BERRY_GROWTH)) return
  if (getSynergyTier(player.synergies, Synergy.GRASS) >= BERRY_GROWTH_GOLDEN_TIER) {
    if (player.berryTreesTypeBeforeGolden.length === 0) {
      player.berryTreesTypeBeforeGolden = [...player.berryTreesType]
    }
    player.berryTreesType.forEach((berry, index) => {
      if (GOLDEN_BERRY_TREE_TYPES.includes(berry)) return
      const unusedGolden = GOLDEN_BERRY_TREE_TYPES.filter(
        (golden) => player.berryTreesType.includes(golden) === false
      )
      if (unusedGolden.length === 0) return
      player.berryTreesType[index] = pickRandomIn(unusedGolden)
    })
  } else if (player.berryTreesTypeBeforeGolden.length > 0) {
    player.berryTreesTypeBeforeGolden.forEach((berry, index) => {
      player.berryTreesType[index] = berry
    })
    player.berryTreesTypeBeforeGolden = []
  }
})

const GROUND_HOLE_ROWS = BOARD_HEIGHT / 2

const GOLD_BY_DUG_TREASURE: { [item in Item]?: number } = {
  [Item.COIN]: 1,
  [Item.NUGGET]: 3,
  [Item.BIG_NUGGET]: 10
}

function grantDugTreasure(
  treasure: Item,
  digger: Player,
  partner: Player | undefined
) {
  const gold = GOLD_BY_DUG_TREASURE[treasure]
  const items =
    treasure === Item.TREASURE_BOX
      ? pickNRandomIn(ItemComponents, 2)
      : [treasure]
  const receivers = partner?.alive ? [digger, partner] : [digger]
  receivers.forEach((receiver) => {
    if (gold !== undefined) {
      if (receiver === digger) receiver.addMoney(gold, true, null)
      // the partner sees no digging, so their gold needs its pop-up
      else receiver.addBlessingGold(gold)
      return
    }
    receiver.items.push(...items)
    if (isIn(SynergyGems, treasure)) {
      const type = SynergyGivenByGem[treasure]
      receiver.bonusSynergies.set(
        type,
        (receiver.bonusSynergies.get(type) ?? 0) + 1
      )
      receiver.updateSynergies()
    }
  })
}

function pickAdjacentHoleToDig(
  player: Player,
  index: number,
  claimed: Set<number>
): number | null {
  const row = Math.floor(index / BOARD_WIDTH)
  const column = index % BOARD_WIDTH
  const neighbours: number[] = []
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue
      const y = row + dy
      const x = column + dx
      if (y < 0 || y >= GROUND_HOLE_ROWS || x < 0 || x >= BOARD_WIDTH) continue
      const neighbourIndex = y * BOARD_WIDTH + x
      if (player.groundHoles[neighbourIndex] < 5) {
        neighbours.push(neighbourIndex)
      }
    }
  }
  /* two diggers should spread out rather than pile onto the same hole, but a
     single free neighbour is still better than not digging at all */
  const unclaimed = neighbours.filter((i) => claimed.has(i) === false)
  if (unclaimed.length > 0) return pickDeepest(player, unclaimed)
  if (neighbours.length === 0) return null
  return pickDeepest(player, neighbours)
}

function pickDeepest(player: Player, holes: number[]): number {
  const deepest = Math.max(...holes.map((i) => player.groundHoles[i]))
  return pickRandomIn(holes.filter((i) => player.groundHoles[i] === deepest))
}

/* GEM_RUSH: one extra gem per row fully dug out. The buried grid seeds 3 gems
   across its 3 rows, so this doubles a completed dig to 6 */
function grantGemRushRowReward(player: Player, index: number) {
  if (!player.blessings?.includes(Blessing.GEM_RUSH)) return
  const row = Math.floor(index / BOARD_WIDTH)
  const rowStart = row * BOARD_WIDTH
  for (let i = rowStart; i < rowStart + BOARD_WIDTH; i++) {
    if (player.groundHoles[i] < 5) return
  }
  if (player.gemRushRowsRewarded.includes(row)) return
  player.gemRushRowsRewarded.push(row)
  const gem = pickRandomIn(SynergyGemsBuried)
  const type = SynergyGivenByGem[gem]
  player.bonusSynergies.set(type, (player.bonusSynergies.get(type) ?? 0) + 1)
  player.items.push(gem)
  const isWholeBoardDug = GROUND_HOLE_ROW_STARTS.every((rowStart) =>
    player.gemRushRowsRewarded.includes(rowStart / BOARD_WIDTH)
  )
  if (isWholeBoardDug) player.items.push(Item.EXPLORER_KIT)
  player.updateSynergies()
}

// abilities such as Hyper Drill can finish a hole without digging up its item
function collectExcadriteFromFinishedHole(player: Player) {
  const tile = player.buriedItems.indexOf(Item.EXCADRITE)
  if (tile >= 0 && player.groundHoles[tile] === 5) {
    player.advanceMegaQuest(Blessing.MOLE_MAZE)
  }
}

export const groundDigEffect = new OnStageStartEffect(({ player, room }) => {
  collectExcadriteFromFinishedHole(player)
  /* ponds cover the ground the diggers would work on, so taking WATER_FOUNTAIN
     freezes digging where it stands rather than fighting the water for cells */
  if (player.blessings?.includes(Blessing.WATER_FOUNTAIN)) return
  const hasGroundSynergy = getSynergyTier(player.synergies, Synergy.GROUND) > 0
  // ARCHEOLOGY: fossils keep digging even when Ground is not active
  const hasArcheology = player.blessings?.includes(Blessing.ARCHEOLOGY) === true
  const snifferDogFielded =
    player.blessings?.includes(Blessing.SNIFFER_DOG) &&
    schemaValues(player.board).some(
      (pokemon) =>
        !isOnBenchOutsideTideGuardianSlot(pokemon) &&
        PkmFamily[pokemon.name] === Pkm.LILLIPUP
    )
  /* TREASURE_TRAIL adds the strongest ally as a digger even when it is not a
     Ground type. Below Ground 2 this effect is never reached through the
     synergy tiers, so game-commands applies it directly for the blessing. */
  const treasureTrailDiggerId = player.blessings?.includes(
    Blessing.TREASURE_TRAIL
  )
    ? getStrongestUnit(
        schemaValues(player.board).filter((p) => !isOnBench(p))
      )?.id
    : undefined
  const isMegaExcadrillFielded = schemaValues(player.board).some(
    (pokemon) =>
      pokemon.passive === Passive.MEGA_EXCADRILL &&
      !isOnBenchOutsideTideGuardianSlot(pokemon)
  )

  if (hasGroundSynergy || treasureTrailDiggerId || hasArcheology) {
    const holesClaimedThisStage = new Set<number>()
    const holesDugThisStage = new Map<number, number>()
    player.board.forEach((pokemon, pokemonId) => {
      // the chair has no ground hole: its index would run past the bench's
      if (isTideGuardianSlot(pokemon.positionX, pokemon.positionY)) return
      const diggingOnBench = isOnBench(pokemon)
      if (
        ((hasGroundSynergy && pokemon.types.has(Synergy.GROUND)) ||
          (hasArcheology && pokemon.types.has(Synergy.FOSSIL)) ||
          pokemonId === treasureTrailDiggerId) &&
        (!diggingOnBench ||
          (snifferDogFielded && pokemon.types.has(Synergy.GROUND))) &&
        !(
          pokemon.items.has(Item.CHEF_HAT) &&
          player.synergies.hasSynergyActive(Synergy.GOURMET)
        )
      ) {
        const standingIndex = diggingOnBench
          ? BENCH_GROUND_HOLES_OFFSET + pokemon.positionX
          : (pokemon.positionY - 1) * BOARD_WIDTH + pokemon.positionX
        /* DIGGING_EQUIPMENT: a Ground pokemon standing on an exhausted hole
           moves its effort to the most nearly finished neighbour instead */
        const index =
          !diggingOnBench &&
          player.groundHoles[standingIndex] === 5 &&
          player.blessings?.includes(Blessing.DIGGING_EQUIPMENT)
            ? (pickAdjacentHoleToDig(
                player,
                standingIndex,
                holesClaimedThisStage
              ) ?? standingIndex)
            : standingIndex
        holesClaimedThisStage.add(index)
        /* the depth is only written a second later, so a second digger on the
           same hole this stage would read the old value and claim its treasure
           a second time */
        const depth =
          player.groundHoles[index] + (holesDugThisStage.get(index) ?? 0)
        const levelsPerDig =
          isMegaExcadrillFielded && pokemon.types.has(Synergy.GROUND)
            ? MEGA_EXCADRILL_LEVELS_PER_DIG
            : 1
        const levelsDug = Math.min(levelsPerDig, 5 - depth)
        holesDugThisStage.set(
          index,
          (holesDugThisStage.get(index) ?? 0) + levelsDug
        )
        const hasAlreadyReachedMaxDepth = levelsDug <= 0
        const isReachingMaxDepth = depth + levelsDug === 5
        if (!hasAlreadyReachedMaxDepth) {
          let buriedItem =
            !diggingOnBench && isReachingMaxDepth
              ? player.buriedItems[index]
              : null
          if (
            !diggingOnBench &&
            pokemon.items.has(Item.EXPLORER_KIT) &&
            isReachingMaxDepth &&
            !buriedItem
          ) {
            if (chance(0.1, pokemon)) {
              buriedItem = Item.BIG_NUGGET
            } else if (chance(0.5, pokemon)) {
              buriedItem = Item.NUGGET
            } else {
              buriedItem = Item.COIN
            }
          }
          room.broadcast(Transfer.DIG, {
            pokemonId,
            buriedItem
          })
          room.clock.setTimeout(() => {
            player.groundHoles[index] = max(5)(
              player.groundHoles[index] + levelsDug
            )
            if (
              player.blessings?.includes(Blessing.FERTILE_SOIL) &&
              pokemon.types.has(Synergy.GROUND)
            ) {
              pokemon.addMaxHP(FERTILE_SOIL_DIG_PERMANENT_HP * levelsDug)
            }
            if (!diggingOnBench) {
              grantGemRushRowReward(player, index)
              if (player.groundHoles[index] === 5) {
                grantArcheologyRewards(player, index)
                grantEarthenBarrierScarves(player)
              }
            }
            revealNextBuriedTreasure(player, room.state)
            PassiveEffects[pokemon.passive]?.forEach((effect) => {
              if (effect instanceof OnGroundDiggingEffect) {
                for (let level = 0; level < levelsDug; level++) {
                  effect.apply({ pokemon, player })
                }
              }
            })
            player.board.forEach((pokemon) => {
              // Condition based evolutions on ground hole dig
              if (pokemon.evolutionRule.type === EvolutionRuleType.STATE) {
                EvolutionManager.tryEvolve(pokemon, player, room.state)
              } else if (
                pokemon.evolutionRule.type === EvolutionRuleType.STACK
              ) {
                EvolutionManager.tryEvolve(pokemon, player)
              }
            })
          }, 1000)

          if (buriedItem) {
            room.clock.setTimeout(() => {
              if (buriedItem === Item.EXCADRITE) {
                player.advanceMegaQuest(Blessing.MOLE_MAZE)
                return
              }
              const partner = player.blessings?.includes(Blessing.DIG_TOGETHER)
                ? room.state.getDoubleUpPartner(player)
                : undefined
              grantDugTreasure(buriedItem, player, partner)
            }, 2500)
          }
        }
      }
    })
  }
})

export const SynergyEffects: Partial<
  Record<EffectEnum, (Effect | (() => Effect))[]>
> = {
  [EffectEnum.HEART_OF_THE_SWARM]: [bugSwarmSpawnEffect],
  [EffectEnum.BLAZE]: [giveFireShardEffect],
  [EffectEnum.DESOLATE_LAND]: [giveFireShardEffect],
  [EffectEnum.INGRAIN]: [growBerryTreesEffect],
  [EffectEnum.GROWTH]: [growBerryTreesEffect],
  [EffectEnum.SPORE]: [growBerryTreesEffect],
  [EffectEnum.OVERGROW]: [growBerryTreesEffect],
  [EffectEnum.TILLER]: [groundDigEffect],
  [EffectEnum.DIGGER]: [groundDigEffect],
  [EffectEnum.DRILLER]: [groundDigEffect],
  [EffectEnum.DEEP_MINER]: [groundDigEffect]
}
