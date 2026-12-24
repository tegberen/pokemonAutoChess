import {
  ARMOR_FACTOR,
  FIGHTING_BLOCKS_PER_THROW,
  FIGHTING_PHASE_DURATION,
  SWORDS_OF_JUSTICE_ZEN_ZONE_STAT_GAIN
} from "../config"
import {
  SPRINGTIDE_DAMAGE_BONUS_PER_SPACE,
  SynergyTiers,
  SynergyTiersThresholds
} from "../config/game/synergies"
import type Player from "../models/colyseus-models/player"
import PokemonFactory from "../models/pokemon-factory"
import { getPokemonData } from "../models/precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_TYPE } from "../models/precomputed/precomputed-types"
import {
  DPS_EMBER_ID,
  DPS_HAIL_ID,
  DPS_SANDSTORM_ID,
  DPS_SPIKES_ID,
  DPS_STEALTH_ROCKS_ID,
  type IPokemonEntity,
  Transfer
} from "../types"
import { Awakening } from "../types/enum/Awakening"
import {
  ABSOLUTE_DARKNESS_BLIND_CHANCE,
  ABSOLUTE_DARKNESS_BLIND_DURATION,
  AURORA_BOREALIS_DAMAGE_REDUCTION,
  AURA_LINK_DODGE_CHANCE,
  AURORA_BOREALIS_DAMAGE_REDUCTION_IN_SNOW_OR_NIGHT,
  Blessing,
  BRACE_FOR_IMPACT_MAX_HP_RATIO,
  COACHING_MAX_HP_RATIO,
  PLUSHIFY_SUBSTITUTE_PROTECT_DURATION,
  CONTEMPT_DAMAGE_MULTIPLIER,
  EXPLOIT_DAMAGE_BONUS,
  RESURGENCE_LEGENDARY_SPEED,
  RESURGENCE_SPEED,
  EXHAUSTING_FLAME_DAMAGE_MULTIPLIER,
  MOLECULAR_CORROSION_DAMAGE_MULTIPLIER,
  DEEP_WOUNDS_ARMOR_BREAK_DURATION,
  DEEP_WOUNDS_DEFENSE_LOSS,
  DEEP_WOUNDS_DEFENSE_LOSS_CHANCE,
  DEEP_SEA_TOOTH_DAMAGE_MULTIPLIER,
  DEEP_SEA_TOOTH_EXECUTE_HP_RATIO,
  SHINY_CHARM_MARK_DURATION,
  FLUFFY_TAIL_RARITY_STAGE,
  SYMBIOTIC_SYMPHONY_SOUND_PP_PER_HEAL,
  MEGA_GARDEVOIR_DAMAGE_REDIRECTED
} from "../types/enum/Blessing"
import { getMegaGalladeGuarding } from "./knight-and-princess"
import {
  isFacingFieldedPurrfectPlanGlameow,
  isPurrfectPlanGlameow
} from "./purrfect-plan"
import { EffectEnum } from "../types/enum/Effect"
import {
  AttackType,
  HealType,
  PokemonActionState,
  Rarity,
  Team
} from "../types/enum/Game"
import { Item } from "../types/enum/Item"
import { Passive } from "../types/enum/Passive"
import { Pkm } from "../types/enum/Pokemon"
import { Synergy } from "../types/enum/Synergy"
import { Weather } from "../types/enum/Weather"
import { isMegaEvolutionLocked } from "../types/enum/SpecialGameRule"
import { isUnderZenith } from "../utils/weather"
import { count } from "../utils/array"
import { distanceC, distanceM, spacesBetween } from "../utils/distance"
import { logger } from "../utils/logger"
import { max, min } from "../utils/number"
import { chance, pickRandomIn } from "../utils/random"
import type { Board, Cell } from "./board"
import {
  OnResurrectEffect,
  OnShieldDepletedEffect,
  PeriodicEffect
} from "./effects/effect"
import {
  applyFieldDeathBuffs,
  applyWandEffects,
  humanHealEffect
} from "./effects/synergies"
import { onFossilUnlockCrit } from "../services/fossil-unlocks"
import {
  FROZEN_BEAK_DAMAGE_REDUCTION,
  freezeOverWithBeak
} from "./abilities/frozen-beak"
import {
  FISHIOUS_REND_LOW_HP_DAMAGE_MULTIPLIER,
  FISHIOUS_REND_LOW_HP_THRESHOLD,
  onPrimordialPowerAwakened
} from "./effects/galar-fossil-passives"
import { reflectWithGemShield } from "./gem-feast"
import { updatePackHuntCrit } from "./pack-hunt"
import { steelTrueDamageRatio, type PokemonEntity } from "./pokemon-entity"
import { healWindySandsFromSandstorm } from "./windy-sands"
import { isProtectedFromRetaliation } from "./retaliation"
import { stealHpFromSleepingEnemies } from "./endless-nightmare"

function tickTrueDamageMark(pokemon: PokemonEntity, dt: number) {
  if (pokemon.trueDamageMarkRemainingMs <= 0) return
  pokemon.trueDamageMarkRemainingMs = Math.max(
    0,
    pokemon.trueDamageMarkRemainingMs - dt
  )
  pokemon.trueDamageMarkTimer = Math.round(
    (pokemon.trueDamageMarkRemainingMs / pokemon.trueDamageMarkDurationMs) *
      100
  )
}

function summonFluffyTailDecoy(pokemon: PokemonEntity, board: Board) {
  if (pokemon.fluffyTailSummon && pokemon.fluffyTailSummon.hp > 0) return
  const stageLevel = pokemon.simulation.stageLevel
  const candidates = PRECOMPUTED_POKEMONS_PER_TYPE[Synergy.WILD].filter(
    (pkm) => {
      const data = getPokemonData(pkm)
      if (data.stars !== pokemon.stars) return false
      if (isMegaEvolutionLocked(pkm)) {
        return false
      }
      return stageLevel >= (FLUFFY_TAIL_RARITY_STAGE[data.rarity] ?? 0)
    }
  )
  if (candidates.length === 0) return
  pokemon.flyAway(board)
  const coord = pokemon.simulation.getClosestFreeCellToPokemonEntity(pokemon)
  if (!coord) return
  pokemon.fluffyTailSummon = pokemon.simulation.addPokemon(
    PokemonFactory.createPokemonFromName(
      pickRandomIn(candidates),
      pokemon.player
    ),
    coord.x,
    coord.y,
    pokemon.team,
    true
  )
}

export default abstract class PokemonState {
  name: string = ""

  attack(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity | null,
    isTripleAttack = false
  ) {
    if (target && target.hp > 0) {
      let damage = pokemon.atk
      let physicalDamage = 0
      let specialDamage = 0
      let trueDamage = 0
      let totalTakenDamage = 0
      let attackType = pokemon.effects.has(EffectEnum.SPECIAL_ATTACKS)
        ? AttackType.SPECIAL
        : AttackType.PHYSICAL

      updatePackHuntCrit(pokemon, target, board)
      let critChance = pokemon.critChance / 100
      if (
        pokemon.player?.items.includes(Item.LONG_WAND) &&
        pokemon.types.has(Synergy.FAIRY)
      ) {
        const distance = distanceM(
          pokemon.positionX,
          pokemon.positionY,
          target.positionX,
          target.positionY
        )
        critChance += 0.01 * distance
      }
      const hasAbsoluteDarknessBlessing =
        pokemon.player?.blessings?.includes(Blessing.ABSOLUTE_DARKNESS) === true
      if (
        hasAbsoluteDarknessBlessing &&
        pokemon.types.has(Synergy.DARK) &&
        !target.status.blinded &&
        chance(ABSOLUTE_DARKNESS_BLIND_CHANCE, pokemon)
      ) {
        target.status.triggerBlinded(
          ABSOLUTE_DARKNESS_BLIND_DURATION,
          target,
          pokemon
        )
      }
      const hasAbsoluteDarkness =
        target.status.blinded && hasAbsoluteDarknessBlessing
      const hasLockOnLens =
        pokemon.items.has(Item.SCOPE_LENS) &&
        pokemon.player?.blessings?.includes(Blessing.SCOPE_LENS_BLESSING) ===
          true
      const crit =
        pokemon.shodanCritReady ||
        chance(critChance, pokemon) ||
        (hasLockOnLens && target.pp < pokemon.pp) ||
        (pokemon.status.confusion &&
          target !== pokemon &&
          target.team === pokemon.team &&
          isFacingFieldedPurrfectPlanGlameow(pokemon, board))
      pokemon.shodanCritReady = false

      if (
        pokemon.items.has(Item.DEEP_SEA_TOOTH) &&
        pokemon.player?.blessings?.includes(
          Blessing.DEEP_SEA_TOOTH_BLESSING
        ) &&
        target.hp < DEEP_SEA_TOOTH_EXECUTE_HP_RATIO * target.baseHP
      ) {
        damage *= DEEP_SEA_TOOTH_DAMAGE_MULTIPLIER
      }

      const nbBlackAugurite = target.player
        ? count(target.player.items, Item.BLACK_AUGURITE)
        : 0

      // gives the true damage part back the critical bonus the target reduced
      let trueDamageCritFactor = 1
      if (crit) {
        trueDamageCritFactor = min(1)(pokemon.critPower)
        const negatesCritBonus =
          target.items.has(Item.KINGS_ROCK) &&
          target.player?.blessings?.includes(Blessing.KINGS_ROCK_BLESSING)
        if (target.items.has(Item.ROCKY_HELMET) === false && target.items.has(Item.LUCKY_RIBBON) === false && !negatesCritBonus) {
          let reductionFactor = 1.0
          if (target.effects.has(EffectEnum.BATTLE_ARMOR)) {
            reductionFactor -= 0.3
          } else if (target.effects.has(EffectEnum.MOUTAIN_RESISTANCE)) {
            reductionFactor -= 0.5
          } else if (target.effects.has(EffectEnum.DIAMOND_STORM)) {
            reductionFactor -= 0.7
          }
          reductionFactor = min(0)(reductionFactor - 0.1 * nbBlackAugurite)
          const damageWithoutCrit = damage
          const damageAfterCrit = damage * pokemon.critPower
          const critPartOfTheDamage = damageAfterCrit - damageWithoutCrit
          const reducedCritFactor =
            1 + (pokemon.critPower - 1) * reductionFactor
          trueDamageCritFactor = min(1)(
            pokemon.critPower / reducedCritFactor
          )

          damage = min(0)(
            Math.round(
              damageWithoutCrit + critPartOfTheDamage * reductionFactor
            )
          )
          target.count.crit++
        }
      }
      if (crit) onFossilUnlockCrit(pokemon, board)

      if (crit && pokemon.player?.blessings?.includes(Blessing.DEEP_WOUNDS)) {
        const wasAlreadyBroken = target.status.armorReduction
        const loss = -DEEP_WOUNDS_DEFENSE_LOSS
        target.status.triggerArmorReduction(
          DEEP_WOUNDS_ARMOR_BREAK_DURATION,
          target
        )
        if (
          wasAlreadyBroken &&
          chance(DEEP_WOUNDS_DEFENSE_LOSS_CHANCE, pokemon)
        ) {
          target.addDefense(loss, target, 0, false, true)
          target.addSpecialDefense(loss, target, 0, false, true)
        }
      }

      let reductionFactor = 1 - 0.1 * nbBlackAugurite
      if (target.items.has(Item.ROCKY_HELMET) === true) {
        reductionFactor = 0
      }

      if (target.effects.has(EffectEnum.WONDER_ROOM)) {
        attackType = AttackType.SPECIAL
      }

      if (attackType === AttackType.SPECIAL) {
        damage = Math.ceil(damage * (1 + pokemon.ap / 100))
      }

      let isAttackSuccessful = true
      let hasAttackKilled = false
      pokemon.isResolvingBasicAttack = true
      let dodgeChance = target.dodge
      if (pokemon.status.blinded) {
        dodgeChance += 0.5
      }
      if (target.hasAuraLink && target.shield > 0) {
        dodgeChance += AURA_LINK_DODGE_CHANCE
      }

      if (
        chance(dodgeChance, { luck: target.luckAgainst(pokemon) }, 0.9) &&
        !pokemon.items.has(Item.XRAY_VISION) &&
        !pokemon.items.has(Item.WIDE_LENS) &&
        pokemon.passive !== Passive.MEGA_LOPUNNY &&
        !pokemon.effects.has(EffectEnum.LOCK_ON) &&
        !target.effects.has(EffectEnum.VICTINI_PASSIVE) &&
        !pokemon.player?.items.includes(Item.EYEDROP_SEED) && //flying rework
        !target.status.paralysis &&
        !target.status.sleep &&
        !target.status.freeze &&
        !target.status.locked
      ) {
        isAttackSuccessful = false
        damage = 0
        target.count.dodgeCount += 1
        if (
          target.types.has(Synergy.FIGHTING) &&
          target.player?.blessings?.includes(Blessing.SHODAN)
        ) {
          target.shodanCritReady = true
        }
        if (target.passive === Passive.AURA) {
          target.addAttack(3, target, 0, false)
          target.addAbilityPower(10, target, 0, false)
        }
        if (
          target.items.has(Item.FLUFFY_TAIL) &&
          target.player?.blessings?.includes(Blessing.FLUFFY_TAIL_BLESSING)
        ) {
          summonFluffyTailDecoy(target, board)
        }
      }

      if (target.status.protect || target.status.skydiving || target.status.vanishing) {
        isAttackSuccessful = false
        damage = 0
      }

      if (isAttackSuccessful && pokemon.types.has(Synergy.FAIRY)) {
        pokemon.isResolvingOnHitEffects = true
        const { takenDamage, death } = applyWandEffects(pokemon, target, crit)
        pokemon.isResolvingOnHitEffects = false
        totalTakenDamage += takenDamage
        if (death) hasAttackKilled = true
      }

      if (pokemon.effects.has(EffectEnum.CHARGE)) {
        const tierFactor = [1, 1, 1, 2][pokemon.stars - 1] ?? 2
        const chargeDamage =
          damage * tierFactor * pokemon.count.ult * (1 + pokemon.ap / 100)
        specialDamage += Math.ceil(chargeDamage)
      }

      if (pokemon.items.has(Item.NULLIFY_BANDANNA)) {
        specialDamage += min(0)(pokemon.pp)
        pokemon.pp = 0
      }

      if (pokemon.passive === Passive.SPOT_PANDA && target.status.confusion) {
        specialDamage += 1 * damage * (1 + pokemon.ap / 100)
      }

      let trueDamagePart = 0
      if (hasAbsoluteDarkness && crit) {
        trueDamagePart += 1.0
      }
      if (pokemon.effects.has(EffectEnum.STEEL_SURGE)) {
        trueDamagePart += 0.33
      } else if (pokemon.effects.has(EffectEnum.STEEL_SPIKE)) {
        trueDamagePart += 0.66
      } else if (pokemon.effects.has(EffectEnum.CORKSCREW_CRASH)) {
        trueDamagePart += 1.0
      } else if (pokemon.effects.has(EffectEnum.MAX_MELTDOWN)) {
        trueDamagePart += 1.25
      }
      if (pokemon.items.has(Item.RED_ORB)) {
        trueDamagePart += 0.25
      }
      if (pokemon.effects.has(EffectEnum.STEELY_SPIRIT_BONUS)) {
        trueDamagePart += 0.1
      }
      if (pokemon.effects.has(EffectEnum.LOCK_ON)) {
        trueDamagePart +=
          ([2, 2, 2, 5][pokemon.stars - 1] ?? 5) * (1 + pokemon.ap / 100)
        pokemon.effects.delete(EffectEnum.LOCK_ON)
      }

      if (pokemon.effects.has(EffectEnum.TELEPORT_NEXT_ATTACK)) {
        const abilityCrit = pokemon.effects.has(EffectEnum.ABILITY_CRIT) && crit
        specialDamage += Math.ceil(
          [15, 30, 60, 120, 240][pokemon.stars - 1] *
            (1 + pokemon.ap / 100) *
            (abilityCrit ? min(1)(pokemon.critPower * reductionFactor) : 1)
        )

        pokemon.effects.delete(EffectEnum.TELEPORT_NEXT_ATTACK)
        pokemon.broadcastAbility({
          skill: "TELEPORT_STRIKE",
          targetX: target.positionX,
          targetY: target.positionY
        })
      }

      if (pokemon.effects.has(EffectEnum.SHADOW_PUNCH_NEXT_ATTACK)) {
        const abilityCrit = pokemon.effects.has(EffectEnum.ABILITY_CRIT) && crit
        specialDamage += Math.ceil(
          ([60, 120, 240, 480][pokemon.stars - 1] ?? 480) *
            (1 + pokemon.ap / 100) *
            (abilityCrit ? min(1)(pokemon.critPower * reductionFactor) : 1)
        )
        pokemon.effects.delete(EffectEnum.SHADOW_PUNCH_NEXT_ATTACK)
      }

      if (pokemon.effects.has(EffectEnum.ATTACK_ORDER_NEXT_ATTACK)) {
        const abilityCrit = pokemon.effects.has(EffectEnum.ABILITY_CRIT) && crit
        const nbComfeeAllies = board.cells.reduce((count, ally) => {
          if (ally && ally.team === pokemon.team && ally.name === Pkm.COMBEE) {
            return count + 1
          }
          return count
        }, 0)

        specialDamage += Math.ceil(
          (([20, 40, 60, 120][pokemon.stars - 1] ?? 120) +
            nbComfeeAllies * ([10, 20, 30, 60][pokemon.stars - 1] ?? 60)) *
            (1 + pokemon.ap / 100) *
            (abilityCrit ? min(1)(pokemon.critPower * reductionFactor) : 1)
        )
        pokemon.effects.delete(EffectEnum.ATTACK_ORDER_NEXT_ATTACK)
      }

      if (trueDamagePart > 0) {
        // Apply true damage part
        trueDamage = Math.ceil(damage * trueDamagePart * trueDamageCritFactor)
        damage = min(0)(damage * (1 - trueDamagePart))
      }

      if (attackType === AttackType.SPECIAL) {
        specialDamage += damage
      } else {
        physicalDamage = damage
      }

      if (pokemon.effects.has(EffectEnum.STONE_EDGE)) {
        const stoneEdgeMult = [1, 1, 2, 4][pokemon.stars - 1] ?? 4
        physicalDamage += Math.round(
          pokemon.def * (stoneEdgeMult + pokemon.ap / 100)
        )
      }
      if (isAttackSuccessful && pokemon.items.has(Item.PUNCHING_GLOVE)) {
        physicalDamage += Math.round(0.1 * target.maxHP)
      }
      if (pokemon.items.has(Item.FAIRY_FEATHER)) {
        const fairyFeatherDamage = (pokemon.def * 0.3)
        specialDamage += fairyFeatherDamage
      }

      const totalDamage = physicalDamage + specialDamage + trueDamage

      if (isAttackSuccessful && pokemon.items.has(Item.RAZOR_FANG)) {
        target.status.triggerArmorReduction(2000, target)
      }

      if (physicalDamage > 0) {
        // Apply attack physical damage
        const { takenDamage, death } = target.handleDamage({
          damage: physicalDamage * target.scorchingTomeMultiplier(pokemon),
          board,
          attackType: AttackType.PHYSICAL,
          attacker: pokemon,
          shouldTargetGainMana: true
        })
        totalTakenDamage += takenDamage
        if (death) hasAttackKilled = true
      }

      if (specialDamage > 0) {
        // Apply special damage
        const { takenDamage, death } = target.handleSpecialDamage(
          specialDamage,
          board,
          AttackType.SPECIAL,
          pokemon,
          false,
          false
        )
        totalTakenDamage += takenDamage
        if (death) hasAttackKilled = true
      }

      if (trueDamage > 0) {
        // Apply true damage
        const { takenDamage, death } = target.handleDamage({
          damage: trueDamage * target.scorchingTomeMultiplier(pokemon),
          board,
          attackType: AttackType.TRUE,
          attacker: pokemon,
          shouldTargetGainMana: true
        })
        totalTakenDamage += takenDamage
        if (death) hasAttackKilled = true
      }
      pokemon.isResolvingBasicAttack = false

      pokemon.onAttack({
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
      })
      if (isAttackSuccessful) {
        pokemon.onHit({
          target,
          board,
          totalTakenDamage,
          physicalDamage,
          specialDamage,
          trueDamage
        })
      }
    }
  }

  handleHeal(
    pokemon: PokemonEntity,
    heal: number,
    caster: PokemonEntity,
    apBoost: number,
    crit: boolean
  ): { healReceived: number; overheal: number } {
    if (pokemon.status.wound) {
      if (
        pokemon.simulation.weather === Weather.BLOODMOON &&
        pokemon.player &&
        pokemon.player.items.includes(Item.BLOOD_STONE)
      ) {
        const nbBloodStones = count(pokemon.player.items, Item.BLOOD_STONE)
        if (nbBloodStones > 0) {
          pokemon.addShield(
            Math.round(0.3 * nbBloodStones * heal),
            pokemon,
            apBoost,
            crit
          )
        }
      }
      return { healReceived: 0, overheal: 0 }
    }
    if (pokemon.hp > 0 && !pokemon.status.protect) {
      if (apBoost > 0) {
        heal *= 1 + (apBoost * caster.ap) / 100
      }
      if (crit) {
        heal *= caster.critPower
      }
      if (pokemon.effects.has(EffectEnum.BUFF_HEAL_RECEIVED)) {
        heal *= 1.3
      }
      if (pokemon.status.burn) {
        heal *= 0.5
      }
      if (pokemon.status.enraged) {
        heal *= 0.5
      }
      if (isUnderZenith(pokemon)) {
        heal *= 1.2
      }

      heal = Math.round(heal)
      const missingHP = pokemon.maxHP - pokemon.hp
      const healReceived = max(missingHP)(heal)
      const overheal = min(0)(heal - missingHP)
      pokemon.hp += healReceived

      if (caster && healReceived > 0) {
        if (pokemon.simulation.room.state.time < FIGHTING_PHASE_DURATION) {
          pokemon.simulation.broadcastToSpectators(Transfer.POKEMON_HEAL, {
            index: caster.index,
            type: HealType.HEAL,
            amount: Math.round(healReceived),
            x: pokemon.positionX,
            y: pokemon.positionY,
            id: pokemon.simulation.id
          })
        }
        caster.healDone += healReceived
      }

      if (
        healReceived > 0 &&
        pokemon.types.has(Synergy.SOUND) &&
        pokemon.player?.blessings?.includes(Blessing.SYMBIOTIC_SYMPHONY)
      ) {
        pokemon.addPP(
          SYMBIOTIC_SYMPHONY_SOUND_PP_PER_HEAL,
          pokemon,
          0,
          false
        )
      }

      if (overheal > 0 && pokemon.hasSynergyEffect(Synergy.GRASS)) {
        pokemon.addMaxHP(0.4 * overheal, pokemon, 0, false, false)
      }

      return { healReceived, overheal }
    }
    return { healReceived: 0, overheal: 0 }
  }

  addShield(
    pokemon: IPokemonEntity,
    shield: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ) {
    if (pokemon.hp > 0) {
      if (apBoost > 0) shield *= 1 + (caster.ap * apBoost) / 100
      if (crit) shield *= caster.critPower
      if (pokemon.status.enraged && shield > 0) shield *= 0.5

      shield = Math.round(shield)
      const hadShield = pokemon.shield > 0
      pokemon.shield = min(0)(pokemon.shield + shield)
      if (caster && shield > 0) {
        if (pokemon.simulation.room.state.time < FIGHTING_PHASE_DURATION) {
          pokemon.simulation.broadcastToSpectators(Transfer.POKEMON_HEAL, {
            index: caster.index,
            type: HealType.SHIELD,
            amount: Math.round(shield),
            x: pokemon.positionX,
            y: pokemon.positionY,
            id: pokemon.simulation.id
          })
        }
        caster.shieldDone += shield
      } else if (shield < 0 && hadShield && pokemon.shield <= 0) {
        const entity = pokemon as PokemonEntity
        entity.getEffects(OnShieldDepletedEffect).forEach((effect) => {
          effect.apply({
            pokemon: entity,
            board: pokemon.simulation.board,
            attacker: caster as PokemonEntity,
            damage: -shield
          })
        })
      }
    }
  }

  handleDamage({
    target: pokemon,
    damage: incomingDamage,
    board,
    attackType,
    attacker,
    shouldTargetGainMana,
    isRetaliation = false
  }: {
    target: PokemonEntity
    damage: number
    board: Board
    attackType: AttackType
    attacker: PokemonEntity | null
    shouldTargetGainMana: boolean
    isRetaliation?: boolean
  }): { death: boolean; takenDamage: number } {
    let death = false
    let takenDamage = 0
    let damage = incomingDamage

    if (isNaN(damage)) {
      logger.trace(
        `NaN Damage from ${attacker ? attacker.name : "Environment"}`
      )
      return { death: false, takenDamage: 0 }
    }

    if (pokemon.hp <= 0 || pokemon.status.resurrecting) {
      pokemon.status.possessedCooldown = 0
      return { death: false, takenDamage: 0 }
    }

    if (attacker && attacker.status.enraged) {
      damage *= 2
    }

    /* MAGICAL_METAL: every ON_HIT effect deals its damage through here, whatever
       its attack type, so the steel conversion is applied once at this point */
    if (
      attackType !== AttackType.TRUE &&
      attacker?.isResolvingOnHitEffects &&
      attacker.types.has(Synergy.STEEL) &&
      attacker.types.has(Synergy.FAIRY) &&
      attacker.player?.blessings?.includes(Blessing.MAGICAL_METAL)
    ) {
      const trueDamagePart = steelTrueDamageRatio(attacker)
      if (trueDamagePart > 0) {
        const convertedDamage = Math.ceil(damage * trueDamagePart)
        damage = min(0)(damage - convertedDamage)
        this.handleDamage({
          target: pokemon,
          damage: convertedDamage,
          board,
          attackType: AttackType.TRUE,
          attacker,
          shouldTargetGainMana
        })
      }
    }

    if (
      attacker?.player?.blessings?.includes(Blessing.EXPLOIT) &&
      pokemon.status.hasNegativeStatus()
    ) {
      damage *= 1 + EXPLOIT_DAMAGE_BONUS / 100
    }

    if (pokemon.status.protect || pokemon.status.skydiving || pokemon.status.vanishing) {
      death = false
      takenDamage = 0
    } else {
      if (attacker && attacker.status.electricField) {
        damage *= 1.2
      }

      if (attacker && attacker.status.psychicField) {
        damage *= 1.2
      }

      // only GRASS Pokémon, as GRASS_FIELD says: FORESTS_CURSE marks others
      if (
        attacker &&
        attacker.status.grassField &&
        attacker.types.has(Synergy.GRASS)
      ) {
        damage *= 1.2
      }

      if (attacker && attacker.status.fairyField) {
        damage *= 1.2
      }

      // SPRINGTIDE: Flora amps damage the further apart attacker and victim stand,
      // and it covers every ally on the board, not just the Flora units
      if (
        attacker &&
        (attacker.player?.synergies.get(Synergy.FLORA) ?? 0) >=
          SynergyTiersThresholds[Synergy.FLORA][0]
      ) {
        damage *=
          1 +
          SPRINGTIDE_DAMAGE_BONUS_PER_SPACE *
            spacesBetween(
              attacker.positionX,
              attacker.positionY,
              pokemon.positionX,
              pokemon.positionY
            )
      }
      
      if (
        attacker &&
        attacker.stars > pokemon.stars &&
        attacker.player?.blessings?.includes(Blessing.CONTEMPT)
      ) {
        damage *= CONTEMPT_DAMAGE_MULTIPLIER
      }

      const attackerDamageAmp = attacker
        ? attacker.damageAmp + attacker.blessingDamageAmp
        : 0
      if (attackerDamageAmp > 0) {
        damage *= 1 + attackerDamageAmp
      }

      if (
        attacker?.status.burn &&
        pokemon.types.has(Synergy.FIRE) &&
        pokemon.player?.blessings?.includes(Blessing.EXHAUSTING_FLAME)
      ) {
        damage *= EXHAUSTING_FLAME_DAMAGE_MULTIPLIER
      }

      /* keyed on who applied the poison rather than the attacker, so the amp
         covers damage from every source and not just the poisoner's own hits */
      if (
        pokemon.status.poisonStacks > 0 &&
        pokemon.status.poisonOrigin?.player?.blessings?.includes(
          Blessing.MOLECULAR_CORROSION
        )
      ) {
        damage *= MOLECULAR_CORROSION_DAMAGE_MULTIPLIER
      }

      // dark pokemon do more damage to BLINDED status
      if (attacker && pokemon.status.blinded && (attacker.effects.has(EffectEnum.BEAT_UP) || attacker.effects.has(EffectEnum.FALSE_SURRENDER))) {
        damage *= 1.2
      }

      if (
        attacker &&
        attacker.passive === Passive.HISUIAN_TYPHLOSION &&
        (pokemon.status.burn || pokemon.status.silence)
      ) {
        damage *= 1.2
      }

      /* DRACOVISH: a FOSSIL that awakened its primordial power hits wounded
         enemies harder for the rest of the combat */
      if (
        attacker?.fishiousRendEmpowered &&
        pokemon.hp < FISHIOUS_REND_LOW_HP_THRESHOLD * pokemon.maxHP
      ) {
        damage *= FISHIOUS_REND_LOW_HP_DAMAGE_MULTIPLIER
      }

      if (
        pokemon.simulation.weather === Weather.MISTY &&
        attackType === AttackType.SPECIAL
      ) {
        damage *= 1.2
      }

      if (
        pokemon.simulation.weather === Weather.BLOODMOON &&
        attackType === AttackType.PHYSICAL
      ) {
        damage *= 1.2
      }

      if (
        pokemon.simulation.weather === Weather.ELDER_STORM &&
        attacker &&
        attacker.shield > 0 &&
        pokemon.player
      ) {
        const nbDragonCrystals = count(pokemon.player.items, Item.ELDER_CRYSTAL)
        if (nbDragonCrystals > 0) {
          damage *= Math.max(0, 1 - 0.15 * nbDragonCrystals)
        }
      }

      if (
        pokemon.status.freeze &&
        attacker &&
        attacker.effects.has(EffectEnum.SHEER_COLD)
      ) {
        damage *= 1.3
      }

      let def = pokemon.status.armorReduction
        ? Math.round(pokemon.def / 2)
        : pokemon.def
      let speDef = pokemon.status.armorReduction
        ? Math.round(pokemon.speDef / 2)
        : pokemon.speDef

      if (pokemon.effects.has(EffectEnum.WONDER_ROOM)) {
        const swap = def
        def = speDef
        speDef = swap
      }

      if (
        attacker?.player?.blessings?.includes(Blessing.CALCULATED_OFFENCE) &&
        attackType !== AttackType.TRUE &&
        def !== speDef
      ) {
        attackType =
          def < speDef ? AttackType.PHYSICAL : AttackType.SPECIAL
      }

      if (pokemon.trueDamageMarkRemainingMs > 0) {
        attackType = AttackType.TRUE
      }

      if (pokemon.status.reflect && attackType === AttackType.PHYSICAL) {
        if (
          attacker &&
          !isProtectedFromRetaliation(attacker) &&
          !isRetaliation
        ) {
          const reflectCrit =
            pokemon.effects.has(EffectEnum.ABILITY_CRIT) &&
            chance(pokemon.critChance / 100, pokemon)
          const reflectFactor = [0.5, 0.75, 1, 1.5][pokemon.stars - 1] ?? 1.5
          const reflectDamage = Math.round(
            reflectFactor *
              damage *
              (1 + pokemon.ap / 100) *
              (reflectCrit ? pokemon.critPower : 1)
          )
          attacker.handleDamage({
            damage: reflectDamage,
            board,
            attackType: AttackType.SPECIAL,
            attacker: pokemon,
            shouldTargetGainMana: true,
            isRetaliation: true // important to avoid infinite loops between two units reflecting
          })

          // we allow human healing from retaliation abilities, but by default it doesnt apply for retaliation damage so we force it here
          if (pokemon.hasSynergyEffect(Synergy.HUMAN))
            humanHealEffect.apply({
              pokemon,
              target: attacker,
              damage: reflectDamage,
              isRetaliation: false
            })
        }
        return { death: false, takenDamage: 0 }
      }

      let reducedDamage = damage
      if (attackType == AttackType.PHYSICAL) {
        reducedDamage = damage / (1 + ARMOR_FACTOR * def)
      } else if (attackType == AttackType.SPECIAL) {
        reducedDamage = damage / (1 + ARMOR_FACTOR * speDef)
      } else if (attackType == AttackType.TRUE) {
        reducedDamage = damage
      }

      /* FROZEN_BEAK: Arctozolt ices itself over and takes half of everything
         while it lasts. Sits outside the block below because it reduces TRUE
         damage as well. */
      if (pokemon.status.freeze && pokemon.frozenBeakArmed) {
        reducedDamage *= 1 - FROZEN_BEAK_DAMAGE_REDUCTION
      }

      if (pokemon.awakening === Awakening.BLACK_AUGURITE) {
        const reductionChance = pokemon.critChance / 100
        if (chance(reductionChance, pokemon)) {
          const damageReduction = Math.min(0.15 * (pokemon.critPower / 100), 0.7)
          reducedDamage = reducedDamage * (1 - damageReduction)
        }
      }

      if (attackType !== AttackType.TRUE) {
        // damage reduction
        if (pokemon.items.has(Item.POKE_DOLL)) {
          reducedDamage *= 0.7
        }

        const fightingDamageBlocked = pokemon.effects.has(EffectEnum.COACHING)
          ? 12
          : pokemon.effects.has(EffectEnum.DEFIANT)
            ? 9
            : pokemon.effects.has(EffectEnum.STURDY)
              ? 6
              : pokemon.effects.has(EffectEnum.GUTS)
                ? 3
                : 0
        const damageBlocked = fightingDamageBlocked
        if (damageBlocked > 0) {
          reducedDamage = reducedDamage - damageBlocked
          pokemon.count.fightingBlockCount++
          pokemon.count.fightingThrowCharge = Math.min(
            FIGHTING_BLOCKS_PER_THROW,
            pokemon.count.fightingThrowCharge + 1
          )
        }

        if (pokemon.passive === Passive.WONDER_GUARD) {
          const damageBlocked = 20
          reducedDamage = reducedDamage - damageBlocked
        }
      }

      reducedDamage = min(1)(Math.ceil(reducedDamage)) // should deal 1 damage at least

      const coachingCapsHit =
        attackType === AttackType.PHYSICAL &&
        pokemon.effects.has(EffectEnum.COACHING)
      const braceForImpactCapsHit =
        attackType === AttackType.PHYSICAL &&
        pokemon.player?.blessings?.includes(Blessing.BRACE_FOR_IMPACT) === true
      if (coachingCapsHit || braceForImpactCapsHit) {
        const maxHpRatio = coachingCapsHit
          ? COACHING_MAX_HP_RATIO
          : BRACE_FOR_IMPACT_MAX_HP_RATIO
        reducedDamage = Math.min(
          reducedDamage,
          Math.ceil(pokemon.maxHP * maxHpRatio)
        )
      }

      if (
        pokemon.isAuroraBorealisProtected &&
        (attackType === AttackType.PHYSICAL ||
          attackType === AttackType.SPECIAL)
      ) {
        const weather = pokemon.simulation.weather
        const reduction =
          (weather === Weather.SNOW || weather === Weather.NIGHT
            ? AURORA_BOREALIS_DAMAGE_REDUCTION_IN_SNOW_OR_NIGHT
            : AURORA_BOREALIS_DAMAGE_REDUCTION) +
          pokemon.auroraBorealisSynergyBonus
        reducedDamage = Math.ceil(reducedDamage * (1 - reduction))
      }

      if (attackType === AttackType.PHYSICAL) {
        pokemon.physicalDamageReduced += min(0)(damage - reducedDamage)
      } else if (attackType === AttackType.SPECIAL) {
        pokemon.specialDamageReduced += min(0)(damage - reducedDamage)
      }

      if (isNaN(reducedDamage)) {
        reducedDamage = 0
        logger.error(
          `error calculating damage, damage: ${damage}, target: ${
            pokemon.name
          }, attacker: ${
            attacker ? attacker.name : "Environment"
          }, attack type: ${attackType}, defense : ${
            pokemon.def
          }, spedefense: ${pokemon.speDef}, life: ${pokemon.hp}`
        )
      }

      const galladeGuarding =
        pokemon.passive === Passive.MEGA_GARDEVOIR
          ? getMegaGalladeGuarding(pokemon, board)
          : undefined
      if (galladeGuarding) {
        const redirectedDamage = Math.round(
          reducedDamage * MEGA_GARDEVOIR_DAMAGE_REDIRECTED
        )
        reducedDamage -= redirectedDamage
        galladeGuarding.handleDamage({
          damage: redirectedDamage,
          board,
          attackType: AttackType.TRUE,
          attacker,
          shouldTargetGainMana: false,
          isRetaliation: true
        })
      }

      let residualDamage = reducedDamage
      const isGemShieldUp = pokemon.hasCastGemShield && pokemon.shield > 0

      if (pokemon.shield > 0) {
        let damageOnShield
        if (pokemon.status.flinch) {
          damageOnShield = Math.ceil(reducedDamage * 0.5)
          residualDamage = Math.ceil(reducedDamage * 0.5)
        } else {
          damageOnShield = reducedDamage
          residualDamage = 0
        }
        if (
          attacker &&
          attacker.id !== pokemon.id &&
          attacker.items.has(Item.PROTECTIVE_PADS)
        ) {
          damageOnShield *= 2 // double damage on shield
        }
        if (damageOnShield >= pokemon.shield) {
          residualDamage += damageOnShield - pokemon.shield
          damageOnShield = pokemon.shield
          pokemon.getEffects(OnShieldDepletedEffect).forEach((effect) => {
            effect.apply({ pokemon, board, attacker, damage: reducedDamage })
          })
        }

        pokemon.shieldDamageTaken += damageOnShield
        takenDamage += damageOnShield
        pokemon.shield = min(0)(pokemon.shield - damageOnShield)
      }

      takenDamage += Math.min(residualDamage, pokemon.hp)

      if (
        pokemon.simulation.weather === Weather.METEOR_SHOWER &&
        attackType === AttackType.PHYSICAL &&
        pokemon.player
      ) {
        const nbFossilFragments = count(
          pokemon.player.items,
          Item.FOSSIL_FRAGMENT
        )
        if (nbFossilFragments > 0) {
          pokemon.addShield(
            Math.round(0.1 * nbFossilFragments * reducedDamage),
            pokemon,
            0,
            false
          )
        }
      }

      if (
        pokemon.items.has(Item.SHINY_CHARM) &&
        pokemon.hp - residualDamage < 0.3 * pokemon.maxHP
      ) {
        death = false
        takenDamage = 0
        residualDamage = 0
        pokemon.addPP(20, pokemon, 0, false)
        pokemon.status.triggerProtect(1500)
        if (pokemon.player?.blessings?.includes(Blessing.SHINY_CHARM_BLESSING)) {
          board
            .getAdjacentCells(pokemon.positionX, pokemon.positionY)
            .forEach((cell) => {
              if (cell.value && cell.value.team !== pokemon.team) {
                cell.value.applyTrueDamageMark(SHINY_CHARM_MARK_DURATION)
              }
            })
        }
        pokemon.removeItem(Item.SHINY_CHARM)
      }

      if (
        pokemon.hasSynergyEffect(Synergy.FOSSIL) &&
        pokemon.hp - residualDamage <= 0.3 * pokemon.maxHP
      ) {
        const shield = Math.round(
          pokemon.maxHP *
            (pokemon.effects.has(EffectEnum.PRIMORDIAL_POWER) ||
            pokemon.effects.has(EffectEnum.FORGOTTEN_POWER)
              ? 1
              : pokemon.effects.has(EffectEnum.ELDER_POWER)
                ? 0.5
                : 0.25)
        )
        const attackBonus =
          pokemon.effects.has(EffectEnum.PRIMORDIAL_POWER) ||
          pokemon.effects.has(EffectEnum.FORGOTTEN_POWER)
            ? 1
            : pokemon.effects.has(EffectEnum.ELDER_POWER)
              ? 0.5
              : 0.25

        if (pokemon.awakening === Awakening.FOSSIL_FRAGMENT) {
          const damageOnRevive = max(0.5 * shield)(residualDamage)
          takenDamage += damageOnRevive
          pokemon.handleHeal(shield - damageOnRevive, pokemon, 0, false)
          residualDamage = 0
        } else {
          pokemon.addShield(shield, pokemon, 0, false)

          //  When the Fossil Synergy effect is triggered, the received shield takes a maximum initial damage equal to 50% of the shield amount
          const damageOnShield = max(0.5 * shield)(residualDamage)

          pokemon.shieldDamageTaken += damageOnShield
          takenDamage += damageOnShield
          pokemon.shield -= damageOnShield
          residualDamage = 0
        }

        pokemon.addAttack(pokemon.baseAtk * attackBonus, pokemon, 0, false)
        if (pokemon.player?.blessings?.includes(Blessing.RESURGENCE)) {
          pokemon.addSpeed(
            pokemon.rarity === Rarity.LEGENDARY
              ? RESURGENCE_LEGENDARY_SPEED
              : RESURGENCE_SPEED,
            pokemon,
            0,
            false
          )
        }
        pokemon.resetCooldown(500)
        pokemon.broadcastAbility({ skill: "FOSSIL_RESURRECT" })
        onPrimordialPowerAwakened(pokemon, board)
        SynergyTiers[Synergy.FOSSIL].forEach((e) => {
          pokemon.effects.delete(e)
        })
      }

      if (
        pokemon.hp - residualDamage <= 0 &&
        pokemon.items.has(Item.COVER_BAND) === false
      ) {
        // is about to die, check adjacent ally with Cover band
        const coverAlly = board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .map((cell) => cell.value)
          .find(
            (ally) =>
              ally &&
              ally.team === pokemon.team &&
              ally.items.has(Item.COVER_BAND) &&
              ally.hp > 0
          )
        if (coverAlly) {
          // cover ally takes the hit instead
          return coverAlly.handleDamage({
            damage: incomingDamage,
            board,
            attackType,
            attacker,
            shouldTargetGainMana,
            isRetaliation
          })
        }
      }

      pokemon.hp = Math.max(0, pokemon.hp - residualDamage)
      if (!pokemon.hasFallenBelowHalfHp && pokemon.hp < 0.5 * pokemon.maxHP) {
        pokemon.hasFallenBelowHalfHp = true
        if (pokemon.simulation.weather === Weather.ZEN_ZONE) {
          const gain = SWORDS_OF_JUSTICE_ZEN_ZONE_STAT_GAIN
          board.forEach((x, y, ally) => {
            if (!ally || ally === pokemon || ally.team !== pokemon.team) return
            if (ally.passive === Passive.COBALION) {
              ally.addDefense(gain, ally, 0, false)
            } else if (ally.passive === Passive.TERRAKION) {
              ally.addAttack(gain, ally, 0, false)
            } else if (ally.passive === Passive.VIRIZION) {
              ally.addSpecialDefense(gain, ally, 0, false)
            }
          })
        }
        if (
          pokemon.hp > 0 &&
          !pokemon.isSpawn &&
          pokemon.player?.blessings?.includes(Blessing.FROZEN_CHRYSALIS)
        ) {
          freezeOverWithBeak(pokemon, false)
        }
      }

      // logger.debug(`${pokemon.name} took ${damage} and has now ${pokemon.hp} life shield ${pokemon.shield}`);

      if (shouldTargetGainMana) {
        pokemon.addPP(Math.ceil(residualDamage / 10), pokemon, 0, false)
      }

      if (takenDamage > 0) {
        if (pokemon.hp > 0) {
          pokemon.onDamageReceived({
            attacker,
            damage: takenDamage,
            damageBeforeReduction: damage,
            board,
            attackType,
            isRetaliation
          })
          if (isGemShieldUp && !isRetaliation) {
            reflectWithGemShield(
              pokemon,
              attacker,
              takenDamage,
              attackType,
              board
            )
          }
        }
        if (attacker) {
          attacker.onDamageDealt({
            target: pokemon,
            damage: takenDamage,
            attackType,
            isRetaliation
          })
          if (pokemon !== attacker) {
            // do not count self damage
            switch (attackType) {
              case AttackType.PHYSICAL:
                attacker.physicalDamage += takenDamage
                break

              case AttackType.SPECIAL:
                attacker.specialDamage += takenDamage
                break

              case AttackType.TRUE:
                attacker.trueDamage += takenDamage
                break

              default:
                break
            }
          }

          pokemon.simulation.broadcastToSpectators(Transfer.POKEMON_DAMAGE, {
            index: attacker.index,
            hideHitSprite: attacker.isStrikingWithPhantomArm || undefined,
            type: attackType,
            amount: Math.round(takenDamage),
            x: pokemon.positionX,
            y: pokemon.positionY,
            id: pokemon.simulation.id
          })
        }
      }

      if (pokemon.hp <= 0) {
        if (pokemon.status.resurrection) {
          pokemon.status.triggerResurrection(pokemon, board)
          pokemon
            .getEffects(OnResurrectEffect)
            .forEach((effect) => effect.apply({ pokemon, board, attacker }))

          if (
            pokemon.types.has(Synergy.FIELD) &&
            pokemon.player?.blessings?.includes(Blessing.SECOND_WIND)
          ) {
            applyFieldDeathBuffs(pokemon, board)
          }
          board.forEach((x, y, entity: PokemonEntity | undefined) => {
            if (entity && entity.targetEntityId === pokemon.id) {
              // switch aggro immediately to reduce retarget lag after resurrection
              entity.cooldown = 0
              entity.toMovingState()
            }
          })
        } else {
          death = true
        }
      }

      if (death) {
        pokemon.simulation.recordFirstPveKnockout(pokemon, attacker)
        this.triggerDeath(pokemon, attacker, board, attackType)
      }
    }

    takenDamage = Math.round(takenDamage)
    return { death, takenDamage }
  }

  triggerDeath(
    pokemon: PokemonEntity,
    attacker: PokemonEntity | null,
    board: Board,
    attackType: AttackType
  ) {
    pokemon.hp = 0 // prevent in-flight damage from killing the unit a second time
    pokemon.team = pokemon.baseTeam
    pokemon.simulation.onKingsGambitAllyFallen(pokemon)
    pokemon.simulation.onStoneSaddleMountFallen(pokemon)
    if (pokemon.seizedEnemy) {
      pokemon.simulation.releaseSeizedPokemon(pokemon, board)
    }
    pokemon.onDeath({ board, attacker })
    const plushifySubstituteMaxHP = pokemon.maxHP
    const shouldSpawnPlushifySubstitute =
      pokemon.items.has(Item.POKE_DOLL) &&
      pokemon.player?.blessings?.includes(Blessing.PLUSHIFY)
    const substituteX = pokemon.positionX
    const substituteY = pokemon.positionY
    board.setEntityOnCell(pokemon.positionX, pokemon.positionY, undefined)
    if (shouldSpawnPlushifySubstitute) {
      const substitute = PokemonFactory.createPokemonFromName(
        Pkm.SUBSTITUTE,
        pokemon.player
      )
      pokemon.simulation.addPokemon(
        substitute,
        substituteX,
        substituteY,
        pokemon.team,
        true,
        true
      )
      const substituteEntity = board.getEntityOnCell(substituteX, substituteY)
      if (substituteEntity) {
        substituteEntity.hp = plushifySubstituteMaxHP
        substituteEntity.maxHP = plushifySubstituteMaxHP
        // it appears mid-swing of whatever just killed the holder
        substituteEntity.status.triggerProtect(
          PLUSHIFY_SUBSTITUTE_PROTECT_DURATION
        )
      }
    }
    if (attacker && pokemon !== attacker) {
      attacker.onKill({ target: pokemon, board, attackType })
    }
    const effectsRemovedList: EffectEnum[] = []

    // Remove field effects on death
    if (pokemon.passive === Passive.ELECTRIC_TERRAIN) {
      board.forEach((x, y, pkm) => {
        if (pkm && pkm.team == pokemon.team && pkm.status.electricField) {
          pkm.status.removeElectricField(pkm)
        }
      })
      effectsRemovedList.push(EffectEnum.ELECTRIC_TERRAIN)
    } else if (pokemon.passive === Passive.PSYCHIC_TERRAIN) {
      board.forEach((x, y, pkm) => {
        if (pkm && pkm.team == pokemon.team && pkm.status.psychicField) {
          pkm.status.removePsychicField(pkm)
        }
      })
      effectsRemovedList.push(EffectEnum.PSYCHIC_TERRAIN)
    } else if (pokemon.passive === Passive.GRASSY_TERRAIN) {
      board.forEach((x, y, pkm) => {
        if (
          pkm &&
          pkm.team == pokemon.team &&
          pkm.status.grassField &&
          !pkm.forestsCursed
        ) {
          pkm.status.grassField = false
        }
      })
      effectsRemovedList.push(EffectEnum.GRASSY_TERRAIN)
    } else if (pokemon.passive === Passive.MISTY_TERRAIN) {
      board.forEach((x, y, pkm) => {
        if (pkm && pkm.team == pokemon.team && pkm.status.fairyField) {
          pkm.status.fairyField = false
        }
      })
      effectsRemovedList.push(EffectEnum.MISTY_TERRAIN)
    }

    if (pokemon.baseTeam == Team.BLUE_TEAM) {
      effectsRemovedList.forEach((x) =>
        pokemon.simulation.blueEffects.delete(x)
      )
    } else {
      effectsRemovedList.forEach((x) => pokemon.simulation.redEffects.delete(x))
    }

    pokemon.simulation.flushDpsMeter(pokemon)

    if (pokemon.simulation.redTeam.has(pokemon.id)) {
      pokemon.simulation.redTeam.delete(pokemon.id)
    }
    if (pokemon.simulation.blueTeam.has(pokemon.id)) {
      pokemon.simulation.blueTeam.delete(pokemon.id)
    }
  }

  updateCommands(pokemon: PokemonEntity, dt: number) {
    pokemon.commands.forEach((command) => command.update(dt))
    pokemon.commands = pokemon.commands.filter((command) => !command.executed)

    // Log a warning if the number of pending commands exceeds 100, as this may indicate a performance issue
    if (pokemon.commands.length > 100) {
      const commandClasses = [
        ...new Set(pokemon.commands.map((cmd) => cmd.constructor.name))
      ]
      logger.warn(
        `Pokemon ${pokemon.name} has ${pokemon.commands.length} pending commands: ${commandClasses.join(", ")}`
      )
    }
  }

  update(
    pokemon: PokemonEntity,
    dt: number,
    board: Board,
    player: Player | undefined
  ) {
    this.updateCommands(pokemon, dt)
    pokemon.status.updateAllStatus(dt, pokemon, board)

    tickTrueDamageMark(pokemon, dt)

    pokemon.effectsSet.forEach((effect) => {
      if (effect instanceof PeriodicEffect) {
        effect.update(dt, pokemon, board)
      }
    })

    if (
      (pokemon.status.resurrecting ||
        pokemon.status.freeze ||
        (pokemon.status.sleep && pokemon.passive !== Passive.COMATOSE)) &&
      pokemon.state.name !== "idle"
    ) {
      pokemon.toIdleState()
    }

    if (pokemon.hasSynergyEffect(Synergy.GRASS)) {
      if (pokemon.grassHealCooldown - dt <= 0) {
        const heal =
          pokemon.effects.has(EffectEnum.SPORE) ||
          pokemon.effects.has(EffectEnum.OVERGROW)
            ? 25
            : pokemon.effects.has(EffectEnum.GROWTH)
              ? 15
              : 5
        pokemon.handleHeal(heal, pokemon, 0, false)
        pokemon.grassHealCooldown = 2000
        pokemon.broadcastAbility({ skill: "GRASS_HEAL" })
      } else {
        pokemon.grassHealCooldown = pokemon.grassHealCooldown - dt
      }
    }

    if (pokemon.simulation.weather === Weather.SANDSTORM) {
      pokemon.sandstormDamageTimer -= dt
      if (pokemon.sandstormDamageTimer <= 0 && !pokemon.simulation.finished) {
        pokemon.sandstormDamageTimer = 1000
        let sandstormDamage = 5
        const nbSmoothRocks = player ? count(player.items, Item.SMOOTH_ROCK) : 0
        if (nbSmoothRocks > 0) {
          sandstormDamage -= nbSmoothRocks
          pokemon.addSpeed(nbSmoothRocks, pokemon, 0, false)
        }
        if (
          sandstormDamage > 0 &&
          pokemon.types.has(Synergy.GROUND) === false &&
          pokemon.items.has(Item.SAFETY_GOGGLES) === false
        ) {
          const isInSandTombVortex = board
            .getCellsInRadius(
              pokemon.positionX,
              pokemon.positionY,
              4,
              false
            )
            .some((cell) => (cell.value?.sandTombVortexes ?? 0) > 0)
          if (isInSandTombVortex) sandstormDamage *= 2

          const { takenDamage } = pokemon.handleDamage({
            damage: sandstormDamage,
            board,
            attackType: AttackType.SPECIAL,
            attacker: null,
            shouldTargetGainMana: false
          })
          // Sandstorm is board-wide weather with no caster; credit its chip to
          // the enemy team's Sandstorm row (see creditSyntheticDamage).
          pokemon.simulation.creditSyntheticDamage(
            pokemon,
            DPS_SANDSTORM_ID,
            AttackType.SPECIAL,
            takenDamage
          )
          healWindySandsFromSandstorm(pokemon, takenDamage, board)
        }
      }
    }

    if (pokemon.oneSecondCooldown <= 0) {
      this.updateEachSecond(pokemon, board)
      pokemon.oneSecondCooldown = 1000
    } else {
      pokemon.oneSecondCooldown = min(0)(pokemon.oneSecondCooldown - dt)
    }

    if (pokemon.fairySplashCooldown > 0) {
      pokemon.fairySplashCooldown = min(0)(pokemon.fairySplashCooldown - dt)
    }

    if (
      pokemon.items.has(Item.FLAME_ORB) &&
      !pokemon.status.burn &&
      pokemon.action !== PokemonActionState.HOP
    ) {
      pokemon.status.triggerBurn(60000, pokemon, pokemon)
    }
  }

  updateEachSecond(pokemon: PokemonEntity, board: Board) {
    let passivePPGain = 10
    if (pokemon.simulation.weather === Weather.RAIN) {
      passivePPGain += 3
    } else if (pokemon.simulation.weather === Weather.DROUGHT) {
      passivePPGain -= 3
    }

    pokemon.addPP(passivePPGain, pokemon, 0, false)
    if (pokemon.effects.has(EffectEnum.RAIN_DANCE)) {
      pokemon.addPP(4, pokemon, 0, false)
    }
    if (pokemon.effects.has(EffectEnum.DRIZZLE)) {
      pokemon.addPP(8, pokemon, 0, false)
    }
    if (pokemon.effects.has(EffectEnum.PRIMORDIAL_SEA)) {
      pokemon.addPP(12, pokemon, 0, false)
    }
    if (pokemon.hydratedCellsPPPerSecond > 0) {
      pokemon.addPP(pokemon.hydratedCellsPPPerSecond, pokemon, 0, false)
    }

    if (pokemon.simulation.weather === Weather.RAIN) {
      const nbDampRocks = pokemon.player
        ? count(pokemon.player.items, Item.DAMP_ROCK)
        : 0
      if (nbDampRocks > 0) {
        pokemon.addPP(2 * nbDampRocks, pokemon, 0, false)
      }
    }

    if (
      isUnderZenith(pokemon) &&
      Math.floor(pokemon.simulation.room.state.time / 1000) % 2 === 0
    ) {
      const nbSunStones = pokemon.player
        ? count(pokemon.player.items, Item.SUN_STONE)
        : 0
      if (nbSunStones > 0) {
        pokemon.handleHeal(5 * nbSunStones, pokemon, 0, false)
      }
    }

    if (
      pokemon.effects.has(EffectEnum.LIGHT_PULSE) ||
      pokemon.effects.has(EffectEnum.ETERNAL_LIGHT) ||
      pokemon.effects.has(EffectEnum.MAX_ILLUMINATION)
    ) {
      pokemon.addPP(8, pokemon, 0, false)
    }

    if (pokemon.items.has(Item.METRONOME)) {
      pokemon.addPP(5, pokemon, 0, false)
    }

    if (
      pokemon.effects.has(EffectEnum.STEALTH_ROCKS) &&
      !pokemon.types.has(Synergy.ROCK) &&
      !pokemon.items.has(Item.HEAVY_DUTY_BOOTS)
    ) {
      const { takenDamage } = pokemon.handleDamage({
        damage: 10,
        board,
        attackType: AttackType.PHYSICAL,
        attacker: null,
        shouldTargetGainMana: true
      })
      pokemon.simulation.creditSyntheticDamage(
        pokemon,
        DPS_STEALTH_ROCKS_ID,
        AttackType.PHYSICAL,
        takenDamage
      )
      pokemon.status.triggerWound(1000, pokemon, undefined)
    }

    if (
      pokemon.effects.has(EffectEnum.SPIKES) &&
      !pokemon.types.has(Synergy.FLYING) &&
      !pokemon.types.has(Synergy.STEEL) &&
      !pokemon.items.has(Item.HEAVY_DUTY_BOOTS)
    ) {
      const spikesStacks = Math.max(
        1,
        board.getSpikesStacks(pokemon.positionX, pokemon.positionY)
      )
      const { takenDamage } = pokemon.handleDamage({
        damage: 10 * spikesStacks,
        board,
        attackType: AttackType.TRUE,
        attacker: null,
        shouldTargetGainMana: true
      })
      pokemon.simulation.creditSyntheticDamage(
        pokemon,
        DPS_SPIKES_ID,
        AttackType.TRUE,
        takenDamage
      )
      pokemon.simulation.advanceHazardStackingQuest(pokemon, takenDamage)
      pokemon.status.triggerArmorReduction(1000, pokemon)
    }

    if (
      pokemon.effects.has(EffectEnum.TOXIC_SPIKES) &&
      !pokemon.types.has(Synergy.POISON) &&
      !pokemon.items.has(Item.HEAVY_DUTY_BOOTS)
    ) {
      pokemon.status.triggerPoison(1000, pokemon, undefined)
    }

    if (
      pokemon.effects.has(EffectEnum.HAIL) &&
      !pokemon.types.has(Synergy.ICE) &&
      !pokemon.items.has(Item.HEAVY_DUTY_BOOTS)
    ) {
      const { takenDamage } = pokemon.handleDamage({
        damage: 10,
        board,
        attackType: AttackType.SPECIAL,
        attacker: null,
        shouldTargetGainMana: true
      })
      pokemon.simulation.creditSyntheticDamage(
        pokemon,
        DPS_HAIL_ID,
        AttackType.SPECIAL,
        takenDamage
      )
      pokemon.status.triggerFreeze(1000, pokemon, undefined)
      pokemon.effects.delete(EffectEnum.HAIL)
    }

    if (
      pokemon.effects.has(EffectEnum.EMBER) &&
      !(pokemon.types.has(Synergy.FIRE) || pokemon.types.has(Synergy.FLYING)) &&
      !pokemon.items.has(Item.HEAVY_DUTY_BOOTS)
    ) {
      const { takenDamage } = pokemon.handleDamage({
        damage: 10,
        board,
        attackType: AttackType.SPECIAL,
        attacker: null,
        shouldTargetGainMana: true
      })
      pokemon.simulation.creditSyntheticDamage(
        pokemon,
        DPS_EMBER_ID,
        AttackType.SPECIAL,
        takenDamage
      )
      pokemon.status.triggerBurn(1100, pokemon, null)
    }

    if (pokemon.heroBlessings.has(Blessing.ENDLESS_NIGHTMARE)) {
      stealHpFromSleepingEnemies(pokemon, board)
    }
  }

  onEnter(pokemon: PokemonEntity) {}

  onExit(pokemon: PokemonEntity) {}

  getTargetsAtRange(pokemon: PokemonEntity, board: Board): PokemonEntity[] {
    const targets: PokemonEntity[] = []
    for (
      let x = min(0)(pokemon.positionX - pokemon.range);
      x <= max(board.columns - 1)(pokemon.positionX + pokemon.range);
      x++
    ) {
      for (
        let y = min(0)(pokemon.positionY - pokemon.range);
        y <= max(board.rows - 1)(pokemon.positionY + pokemon.range);
        y++
      ) {
        const value = board.getEntityOnCell(x, y)
        if (value && value.isTargettableBy(pokemon)) {
          targets.push(value)
        }
      }
    }
    return targets
  }

  /* NOTE: getNearestTargetAtRange require another algorithm that getNearestTargetCoordinate
  because it used Chebyshev distance instead of Manhattan distance
  more info here: https://discord.com/channels/737230355039387749/1183398539456413706 */
  getNearestTargetAtRange(
    pokemon: PokemonEntity,
    board: Board
  ): PokemonEntity | undefined {
    const targets = this.getTargetsAtRange(pokemon, board)
    let distance = pokemon.range + 1
    let candidates: PokemonEntity[] = []
    for (const target of targets) {
      const candidateDistance = distanceC(
        pokemon.positionX,
        pokemon.positionY,
        target.positionX,
        target.positionY
      )
      if (candidateDistance < distance) {
        distance = candidateDistance
        candidates = [target]
      } else if (candidateDistance == distance) {
        candidates.push(target)
      }
    }
    if (candidates.length > 0) {
      const pokedollHolders = candidates.filter((p) =>
        p.items.has(Item.POKE_DOLL)
      )
      return pickRandomIn(
        pokedollHolders.length > 0 ? pokedollHolders : candidates
      )
    } else {
      return undefined
    }
  }

  getNearestTargetAtSight(
    pokemon: PokemonEntity,
    board: Board
  ): { x: number; y: number; target: PokemonEntity } | null {
    let distance = 999
    let candidatesCoordinates = new Array<{
      x: number
      y: number
      target: PokemonEntity
    }>()

    board.forEach((x: number, y: number, value: PokemonEntity | undefined) => {
      if (value && value.isTargettableBy(pokemon)) {
        const candidateDistance = distanceM(
          pokemon.positionX,
          pokemon.positionY,
          x,
          y
        )
        if (candidateDistance < distance) {
          distance = candidateDistance
          candidatesCoordinates = [{ x, y, target: value }]
        } else if (candidateDistance == distance) {
          candidatesCoordinates.push({ x, y, target: value })
        }
      }
    })

    if (candidatesCoordinates.length > 0) {
      return pickRandomIn(candidatesCoordinates)
    } else {
      return null
    }
  }

  getFarthestTarget(
    pokemon: PokemonEntity,
    board: Board,
    targettableBy: PokemonEntity = pokemon
  ): PokemonEntity | undefined {
    let farthestTarget: PokemonEntity | undefined = undefined
    let maxDistance = 0

    board.forEach((x: number, y: number, enemy: PokemonEntity | undefined) => {
      if (enemy && enemy.isTargettableBy(targettableBy)) {
        const distance = distanceM(pokemon.positionX, pokemon.positionY, x, y)
        if (distance > maxDistance) {
          farthestTarget = enemy
          maxDistance = distance
        }
      }
    })
    return farthestTarget
  }

  getNearestAllies(pokemon: PokemonEntity, board: Board): PokemonEntity[] {
    let nearestAllies: PokemonEntity[] = []
    let minDistance = 999
    board.forEach((x: number, y: number, value: PokemonEntity | undefined) => {
      if (value && value.team === pokemon.team && pokemon.id !== value.id) {
        const distance = distanceC(
          pokemon.positionX,
          pokemon.positionY,
          value.positionX,
          value.positionY
        )
        if (distance < minDistance) {
          nearestAllies = [value]
          minDistance = distance
        } else if (distance === minDistance) {
          nearestAllies.push(value)
        }
      }
    })
    return nearestAllies
  }

  getMostSurroundedCoordinateAvailablePlace(
    team: Team,
    board: Board
  ): { x: number; y: number } | undefined {
    let x: number | undefined = undefined
    let y: number | undefined = undefined
    const emptyPlaces = new Array<{ x: number; y: number; neighbour: number }>()
    board.forEach((x: number, y: number, value: PokemonEntity | undefined) => {
      if (value === undefined) {
        const cells = board.getAdjacentCells(x, y)
        let n = 0
        cells.forEach((cell) => {
          if (cell.value && cell.value.team === team) {
            n++
          }
        })
        emptyPlaces.push({ x, y, neighbour: n })
      }
    })

    emptyPlaces.sort((a, b) => {
      return b.neighbour - a.neighbour
    })

    if (emptyPlaces.length > 0) {
      x = emptyPlaces[0].x
      y = emptyPlaces[0].y
    }

    if (x !== undefined && y !== undefined) {
      return { x, y }
    } else {
      return undefined
    }
  }

  getNearestAvailablePlaceCoordinates(
    pokemon: PokemonEntity,
    board: Board,
    maxRange?: number | undefined
  ): Cell | null {
    let candidateCells: Cell[] = []
    let minDistance = 999
    board.forEach((x: number, y: number, value: PokemonEntity | undefined) => {
      const distance = distanceM(pokemon.positionX, pokemon.positionY, x, y)
      if (
        value === undefined &&
        (maxRange === undefined || distance <= maxRange)
      ) {
        if (distance < minDistance) {
          candidateCells = [{ x, y, value }]
          minDistance = distance
        } else if (distance == minDistance) {
          candidateCells.push({ x, y, value })
        }
      }
    })

    return pickRandomIn(candidateCells)
  }

  getTargetWhenConfused(
    pokemon: PokemonEntity,
    board: Board
  ): PokemonEntity | undefined {
    let distance = pokemon.range + 1
    let candidates: PokemonEntity[] = []
    const skippedPurrfectPlanGlameows: PokemonEntity[] = []

    board.forEach((x: number, y: number, pkm: PokemonEntity | undefined) => {
      if (
        pkm &&
        pkm.id !== pokemon.id &&
        pkm.isTargettableBy(pokemon, true, true)
      ) {
        if (isPurrfectPlanGlameow(pkm, pokemon)) {
          skippedPurrfectPlanGlameows.push(pkm)
          return
        }
        const candidateDistance = distanceM(
          pokemon.positionX,
          pokemon.positionY,
          x,
          y
        )
        if (candidateDistance < distance) {
          distance = candidateDistance
          candidates = [pkm]
        } else if (candidateDistance == distance) {
          candidates.push(pkm)
        }
      }
    })

    if (candidates.length === 0) {
      candidates = skippedPurrfectPlanGlameows.filter(
        (glameow) =>
          distanceM(
            pokemon.positionX,
            pokemon.positionY,
            glameow.positionX,
            glameow.positionY
          ) <= pokemon.range
      )
    }

    candidates.push(pokemon) // sometimes attack itself when confused

    if (candidates.length > 0) {
      return pickRandomIn(candidates)
    } else {
      return undefined
    }
  }
}
