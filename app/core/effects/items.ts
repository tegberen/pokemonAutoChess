import {
  ARMOR_FACTOR,
  getItemCapacity,
  RegionDetails,
  TINKAGEAR_BASE_SPEED_RATIO_PER_ITEM,
  TINKAGEAR_PP_PER_ITEM
} from "../../config"
import { DishesWithPermanentEffects } from "../../config/game/dishes"
import { canIgniteEveryRound, isIgnitionActive } from "./synergies"
import { getSynergyTier } from "../../models/colyseus-models/synergies"
import type Player from "../../models/colyseus-models/player"
import type { Pokemon } from "../../models/colyseus-models/pokemon"
import type GameRoom from "../../rooms/game-room"
import PokemonFactory from "../../models/pokemon-factory"
import {
  getPokemonData
} from "../../models/precomputed/precomputed-pokemon-data"
import { PVEStages } from "../../models/pve-stages"
import { Title, Transfer } from "../../types"
import { EvolutionRuleType } from "../../types/EvolutionRules"
import { Ability } from "../../types/enum/Ability"
import { Awakening, AwakeningTypes } from "../../types/enum/Awakening"
import { isCrystalGuardian } from "../crystal-guardian"
import { canCrystallise } from "../crystallisation"
import { DungeonPMDO } from "../../types/enum/Dungeon"
import { EffectEnum } from "../../types/enum/Effect"
import {
  AttackType,
  PokemonActionState,
  Team
} from "../../types/enum/Game"
import {
  AbilityPerTM,
  CraftableItemsNoScarves,
  DishesGoingToInventory,
  type FishingRod,
  Flavors,
  Berries,
  HerbaMysticas,
  Item,
  ItemComponents,
  ItemRecipe,
  MemoryDiscs,
  OgerponMasks,
  Scarves,
  SynergyGivenByItem,
  SynergyStones,
  TMs,
  WeatherRocks
} from "../../types/enum/Item"
import { Passive } from "../../types/enum/Passive"
import { NonPkm, Pkm, PkmFamily } from "../../types/enum/Pokemon"
import { isMegaEvolutionLocked } from "../../types/enum/SpecialGameRule"
import { Synergy } from "../../types/enum/Synergy"
import {
  LAPRAS_TRAVEL_DURATION,
  WandererBehavior,
  WandererType
} from "../../types/enum/Wanderer"
import { Weather } from "../../types/enum/Weather"
import {
  AQUA_EGG_PHIONE_ALLY_PP,
  Blessing,
  CLEAR_AMULET_HARDENING_DEFENSE,
  CLEAR_AMULET_HARDENING_INTERVAL,
  CLEAR_AMULET_HARDENING_SHIELD,
  CLEAR_AMULET_HARDENING_TICKS,
  COVERT_CLOAK_BLESSED_INTERVAL,
  COVERT_CLOAK_VANISH_DURATION,
  CRYSTAL_CLUSTERS_SIMULTANEOUS,
  DEEP_SEA_TOOTH_PP_ON_KILL,
  EMERALD_ORB_HEAL_RANGE,
  FAIRY_FEATHER_DEFENSE_ON_ATTACK,
  EXP_CHARM_BLESSED_EXPERIENCE,
  FAIRY_FEATHER_LUCK_ON_ATTACK,
  FAST_FOOD_DELIVERY_ROUNDS_BEFORE_ROTTING,
  FESTIVE_PICNIC_MAX_HP_ON_OVERWRITE,
  FIRE_SHARD_ATTACK,
  FIRE_SHARD_LIFE_COST,
  FIRE_SHARD_SPEED,
  FIRE_SHARD_X_ATTACK,
  FIRE_SHARD_X_SPEED,
  FIRE_SHARD_Y_ABILITY_POWER,
  FIRE_SHARD_Y_SPEED,
  CHAMPIONS_MASK_CRIT_PER_FIGHTING_TIER,
  CHAMPIONS_MASK_SHIELD_PER_FIGHTING_TIER,
  GRACIDEA_FLOWER_BACK_ROW_SPEED,
  GRACIDEA_FLOWER_FRONT_ROW_HEAL,
  GRACIDEA_FLOWER_HEAL_INTERVAL,
  REAPER_CLOTH_AP_ON_KILL,
  GRIP_CLAW_ADDITIONAL_ATTACK_CHANCE,
  GRIP_CLAW_CRIT_POWER,
  GRIP_CLAW_MIN_TARGET_CRIT_POWER,
  KINGS_ROCK_FLINCH_DURATION,
  LUCKY_DICE_BOUNCE_DAMAGE_RATIO,
  LUCKY_PUNCH_THROWN_ITEM_ATTACK_RATIO,
  MAX_REVIVE_RALLY_RADIUS,
  MAX_REVIVE_RALLY_SPEED,
  MOVE_TUTOR_MAX_PP,
  POKEMONOMICON_WOUND_DURATION,
  POWER_LENS_ABILITY_POWER_WHEN_HIT,
  PROTECTIVE_PADS_ABILITY_POWER_VS_SHIELDED,
  PROTECTIVE_PADS_ATTACK_VS_SHIELDED,
  PUNCHING_GLOVE_ATTACKS_PER_FOCUS_PUNCH,
  RAZOR_CLAW_ATTACK_ON_CRIT,
  RUBY_ORB_ERUPTION_BURN_DURATION,
  RUBY_ORB_ERUPTION_DAMAGE,
  RUBY_ORB_ERUPTION_INTERVAL,
  SAPPHIRE_ORB_ARMOR_BREAK_DURATION,
  SAPPHIRE_ORB_BOUNCES,
  SCOPE_LENS_BLESSED_PP_STEAL,
  SHELL_BELL_TIDAL_WAVE_DELAY,
  SHELL_BELL_TIDAL_WAVE_LEVEL,
  SMOKE_BALL_SPIKES_LOCK_DURATION,
  SOOTHE_BELL_MAX_PP_RATIO,
  RAZOR_FANG_FOLLOW_UP_ATTACK_RATIO,
  STAR_DUST_ADJACENT_SHIELD_RATIO,
  TRUFFLE_COTTAGE_DISHES_PER_STAGE,
  UPGRADE_BLESSED_SPEED_RATIO,
  UPGRADE_BLESSED_STACKS_REQUIRED,
  WIDE_LENS_BLESSED_RANGE,
  isHeroRangeSetToOne,
  XRAY_VISION_BLESSED_RANGE,
  XRAY_VISION_EXPOSE_DURATION,
  XRAY_VISION_FLINCH_DURATION,
  hasGluttonGrowth
} from "../../types/enum/Blessing"
import { isIn, removeInArray } from "../../utils/array"
import { grantRegionalTreasuresOnRegionChange } from "../../services/blessings"
import {
  getBenchSize,
  getFreeSpaceOnBench,
  isOnBench,
  isOnBenchOutsideTideGuardianSlot
} from "../../utils/board"
import {
  canEatMoreDishes,
  getChefDish,
  rollCookedDishes
} from "../../utils/dishes"
import { distanceC, distanceM } from "../../utils/distance"
import { clamp, max, min } from "../../utils/number"
import { sacrificePlayerLife } from "../../utils/player-life"
import { chance, pickRandomIn } from "../../utils/random"
import { schemaValues } from "../../utils/schemas"
import { AbilityStrategies } from "../abilities/abilities"
import { Board, Cell, effectInOrientation } from "../board"
import { EvolutionManager } from "../evolution-logic/evolution-manager"
import { FlowerPotMons } from "../flower-pots"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import {
  getStrongestUnit,
  getFieldedHeroOfFamily,
  getUnitScore
} from "../unit-score"
import {
  type Effect,
  OnAbilityCastEffect,
  OnAttackEffect,
  OnAttackReceivedEffect,
  OnDamageDealtEffect,
  OnDamageReceivedEffect,
  type OnDamageReceivedEffectArgs,
  OnDeathEffect,
  type OnDeathEffectArgs,
  OnHitEffect,
  OnItemDroppedEffect,
  OnItemGainedEffect,
  OnItemRemovedEffect,
  OnKillEffect,
  OnMoveEffect,
  OnResurrectEffect,
  OnShieldDepletedEffect,
  OnSimulationStartEffect,
  OnStageStartEffect,
  PeriodicEffect
} from "./effect"
import { onFossilUnlockHarvest } from "../../services/fossil-unlocks"
import { isProtectedFromRetaliation } from "../retaliation"

// item blessings upgrade every copy of their item the player owns, so each
// upgraded behaviour is gated on the holder's owner having picked the blessing
export function hasBlessing(
  pokemon: PokemonEntity,
  blessing: Blessing
): boolean {
  return pokemon.player?.blessings?.includes(blessing) === true
}

// granted at combat start to each ally the flower reaches, so the healing rides
// on the Pokemon rather than on the tile it happened to be standing on
export class GracideaBlossomEffect extends PeriodicEffect {
  constructor(isHolderInFrontRow: boolean) {
    super(
      (pokemon) => {
        if (isHolderInFrontRow) {
          pokemon.handleHeal(GRACIDEA_FLOWER_FRONT_ROW_HEAL, pokemon, 0, false)
        } else {
          pokemon.addSpeed(GRACIDEA_FLOWER_BACK_ROW_SPEED, pokemon, 0, false)
        }
        pokemon.broadcastAbility({ skill: "GRACIDEA_BLOSSOM", ap: 0 })
      },
      Item.GRACIDEA_FLOWER,
      GRACIDEA_FLOWER_HEAL_INTERVAL
    )
  }
}

export class ClearAmuletHardeningEffect extends PeriodicEffect {
  constructor() {
    super(
      (pokemon) => {
        pokemon.addDefense(CLEAR_AMULET_HARDENING_DEFENSE, pokemon, 0, false)
        pokemon.addSpecialDefense(
          CLEAR_AMULET_HARDENING_DEFENSE,
          pokemon,
          0,
          false
        )
        pokemon.addShield(CLEAR_AMULET_HARDENING_SHIELD, pokemon, 0, false)
      },
      Item.CLEAR_AMULET,
      CLEAR_AMULET_HARDENING_INTERVAL
    )
  }

  update(dt: number, entity: PokemonEntity, board: Board) {
    super.update(dt, entity, board)
    if (this.count >= CLEAR_AMULET_HARDENING_TICKS) {
      entity.effectsSet.delete(this)
    }
  }
}

function isBlessedPadsHitOnShield(
  pokemon: PokemonEntity,
  target: PokemonEntity | null
): boolean {
  return (
    target != null &&
    target.shield > 0 &&
    hasBlessing(pokemon, Blessing.PROTECTIVE_PADS_BLESSING)
  )
}

export const blueOrbOnAttackEffect = new OnAttackEffect(
  ({ pokemon, target, board }) => {
    pokemon.count.staticHolderCount++
    if (pokemon.count.staticHolderCount >= 3) {
      pokemon.count.staticHolderCount = 0
      const isBlessed = pokemon.player?.blessings?.includes(
        Blessing.SAPPHIRE_ORB
      )
      const nbBounces = isBlessed ? SAPPHIRE_ORB_BOUNCES : 2
      const closestEnemies = board.getClosestEnemies(
        pokemon.positionX,
        pokemon.positionY,
        pokemon.team === Team.BLUE_TEAM ? Team.RED_TEAM : Team.BLUE_TEAM
      )

      let previousTg: PokemonEntity = pokemon
      let secondaryTargetHit: PokemonEntity | null = target

      for (let i = 0; i < nbBounces; i++) {
        secondaryTargetHit = closestEnemies[i]
        if (secondaryTargetHit) {
          pokemon.broadcastAbility({
            skill: "LINK_CABLE_link",
            positionX: previousTg.positionX,
            positionY: previousTg.positionY,
            targetX: secondaryTargetHit.positionX,
            targetY: secondaryTargetHit.positionY
          })
          secondaryTargetHit.handleSpecialDamage(
            10,
            board,
            AttackType.SPECIAL,
            pokemon,
            false,
            false
          )
          secondaryTargetHit.addPP(-15, pokemon, 0, false)
          secondaryTargetHit.count.manaBurnCount++
          if (isBlessed) {
            secondaryTargetHit.status.triggerArmorReduction(
              SAPPHIRE_ORB_ARMOR_BREAK_DURATION,
              secondaryTargetHit
            )
          }
          previousTg = secondaryTargetHit
        } else {
          break
        }
      }
    }
  }
)

export const loadedDiceOnAttackEffect = new OnAttackEffect(
  ({
    pokemon,
    target,
    board,
    totalDamage,
    physicalDamage,
    specialDamage,
    trueDamage
  }) => {
    if (totalDamage > 0 && target && chance(0.5, pokemon)) {
      const isBlessed = pokemon.player?.blessings?.includes(
        Blessing.LUCKY_DICE_BLESSING
      )
      const alreadyBounced = new Set<string>([target.id])
      let bounceOrigin = target
      let damageRatio = LUCKY_DICE_BOUNCE_DAMAGE_RATIO
      let bounceChance = 0.5

      while (true) {
        const candidateTargets = board
          .getAdjacentCells(bounceOrigin.positionX, bounceOrigin.positionY)
          .filter(
            (cell) =>
              cell.value &&
              pokemon.team != cell.value.team &&
              !alreadyBounced.has(cell.value.id)
          )
          .map((cell) => cell.value!)
        candidateTargets.sort((a, b) => a.hp - b.hp) // target lowest life first

        const secondHitPhysicalDamage = Math.round(physicalDamage * damageRatio)
        const secondHitSpecialDamage = Math.round(specialDamage * damageRatio)
        const secondHitTrueDamage = Math.round(trueDamage * damageRatio)
        const secondHitTarget = candidateTargets.shift()
        if (!secondHitTarget) break
        let totalTakenDamage = 0
        if (physicalDamage > 0) {
          const { takenDamage } = secondHitTarget.handleDamage({
            damage: secondHitPhysicalDamage,
            board,
            attackType: AttackType.PHYSICAL,
            attacker: pokemon,
            shouldTargetGainMana: true
          })
          totalTakenDamage += takenDamage
        }
        if (secondHitSpecialDamage > 0) {
          const { takenDamage } = secondHitTarget.handleDamage({
            damage: secondHitSpecialDamage,
            board,
            attackType: AttackType.SPECIAL,
            attacker: pokemon,
            shouldTargetGainMana: true
          })
          totalTakenDamage += takenDamage
          if (
            secondHitTarget.items.has(Item.POWER_LENS) &&
            !isProtectedFromRetaliation(pokemon)
          ) {
            const speDef = secondHitTarget.status.armorReduction
              ? Math.round(secondHitTarget.speDef / 2)
              : secondHitTarget.speDef
            const damageAfterReduction =
              secondHitSpecialDamage / (1 + ARMOR_FACTOR * speDef)
            const damageBlocked = min(0)(
              secondHitSpecialDamage - damageAfterReduction
            )
            pokemon.broadcastAbility({ skill: "POWER_LENS" })
            pokemon.handleDamage({
              damage: Math.round(damageBlocked),
              board,
              attackType: AttackType.SPECIAL,
              attacker: secondHitTarget,
              shouldTargetGainMana: true,
              isRetaliation: true
            })
          }
        }
        if (secondHitTrueDamage > 0) {
          const { takenDamage } = secondHitTarget.handleDamage({
            damage: secondHitTrueDamage,
            board,
            attackType: AttackType.TRUE,
            attacker: pokemon,
            shouldTargetGainMana: true
          })
          totalTakenDamage += takenDamage
        }
        pokemon.onHit({
          target: secondHitTarget,
          board,
          totalTakenDamage,
          physicalDamage: secondHitPhysicalDamage,
          specialDamage: secondHitSpecialDamage,
          trueDamage: secondHitTrueDamage
        })
        pokemon.broadcastAbility({
          skill: "LOADED_DICE",
          positionX: bounceOrigin.positionX,
          positionY: bounceOrigin.positionY,
          targetX: secondHitTarget.positionX,
          targetY: secondHitTarget.positionY
        })
        if (pokemon.items.has(Item.RAZOR_FANG)) {
          secondHitTarget.status.triggerArmorReduction(2000, secondHitTarget)
        }

        alreadyBounced.add(secondHitTarget.id)
        if (!isBlessed) break
        // each further hop is half as likely and hits for another 75%
        bounceOrigin = secondHitTarget
        damageRatio *= LUCKY_DICE_BOUNCE_DAMAGE_RATIO
        bounceChance /= 2
        if (!chance(bounceChance, pokemon)) break
      }
    }
  }
)

export const pokemonomiconOnDamageEffect = new OnDamageDealtEffect(
  ({ attackType, target, pokemon }) => {
    if (attackType === AttackType.SPECIAL) {
      target.status.triggerBurn(3000, target, pokemon)
      target.addSpecialDefense(-1, pokemon, 0, false)
      if (hasBlessing(pokemon, Blessing.POKEMONOMICON_BLESSING)) {
        target.status.triggerWound(
          POKEMONOMICON_WOUND_DURATION,
          target,
          pokemon
        )
      }
    }
  }
)

export class SoulDewEffect extends PeriodicEffect {
  constructor() {
    super(
      (pokemon) => {
        pokemon.addAbilityPower(5, pokemon, 0, false)
        pokemon.addPP(5, pokemon, 0, false)
        pokemon.count.soulDewCount++
      },
      Item.SOUL_DEW,
      1000
    )
  }
}

export class MachRibbonEffect extends PeriodicEffect {
  constructor() {
    super(
      (pokemon) => {
        pokemon.addSpeed(20, pokemon, 0, false)
        pokemon.count.machRibbonCount++
        if (pokemon.count.machRibbonCount >= 10 && pokemon.player) {
          pokemon.player.titles.add(Title.TOP_GUN)
        }
      },
      Item.MACH_RIBBON,
      3000
    )
  }
}

export class GreenOrbEffect extends PeriodicEffect {
  constructor() {
    super(
      (pokemon, board) => {
        const hasEmeraldOrb = pokemon.player?.blessings?.includes(
          Blessing.EMERALD_ORB
        )
        const healedCells = hasEmeraldOrb
          ? board.getCellsInRange(
              pokemon.positionX,
              pokemon.positionY,
              EMERALD_ORB_HEAL_RANGE,
              true
            )
          : board.getAdjacentCells(
              pokemon.positionX,
              pokemon.positionY,
              true
            )
        for (const cell of healedCells) {
          if (cell.value && cell.value.team === pokemon.team) {
            const { overheal } = cell.value.handleHeal(
              0.05 * cell.value.maxHP,
              pokemon,
              0,
              false
            )
            if (overheal > 0) {
              cell.value.addPP(0.3 * overheal, pokemon, 0, false)
            }
          }
        }
        pokemon.broadcastAbility({
          skill: hasEmeraldOrb ? "GREEN_ORB_EMERALD" : "GREEN_ORB",
          ap: 0
        })
      },
      Item.GREEN_ORB,
      2000
    )
  }
}

export class RunningShoesOnMoveEffect extends OnMoveEffect {
  stacks = 0

  constructor() {
    super(({ pokemon }) => {
      pokemon.addSpeed(5, pokemon, 0, false)
      this.stacks += 1
    })
  }
}

function scatterSmokeBallSpikes(pokemon: PokemonEntity, board: Board) {
  const origins = [{ x: pokemon.positionX, y: pokemon.positionY }]
  if (pokemon.targetX >= 0 && pokemon.targetY >= 0) {
    origins.push({ x: pokemon.targetX, y: pokemon.targetY })
  }
  origins.forEach(({ x, y }) => {
    board.getAdjacentCells(x, y, true).forEach((cell) => {
      board.addBoardEffect(
        cell.x,
        cell.y,
        EffectEnum.SPIKES,
        pokemon.simulation,
        pokemon
      )
      if (cell.value && cell.value.team !== pokemon.team) {
        cell.value.status.triggerLocked(
          SMOKE_BALL_SPIKES_LOCK_DURATION,
          cell.value
        )
      }
    })
  })
}

function dropSmokeBall(pokemon: PokemonEntity, board: Board) {
  const cells = board.getAdjacentCells(pokemon.positionX, pokemon.positionY)
  cells.forEach((cell) => {
    if (cell.value && cell.value.team !== pokemon.team) {
      cell.value.status.triggerParalysis(4000, cell.value, pokemon)
      cell.value.status.triggerBlinded(4000, cell.value, pokemon)
    }
  })
  if (hasBlessing(pokemon, Blessing.SMOKE_BALL_BLESSING)) {
    scatterSmokeBallSpikes(pokemon, board)
  }
  pokemon.broadcastAbility({ skill: "SMOKE_BALL" })
  pokemon.removeItem(Item.SMOKE_BALL)
  if (pokemon.hp > 0) {
    pokemon.addShield(70, pokemon, 0, false)
    pokemon.flyAway(board, false, false)
  }
}

class ChampionsMaskRageEffect extends PeriodicEffect {
  constructor() {
    super(() => {}, Item.CHAMPIONS_MASK, 100)
  }

  override apply(pokemon: PokemonEntity) {
    if (pokemon.hp > 0.5 * pokemon.maxHP) {
      if (pokemon.status.enraged) {
        pokemon.status.enraged = false
        pokemon.status.enrageCooldown = 0
        pokemon.addSpeed(-80, pokemon, 0, false)
      }
      pokemon.effectsSet.delete(this)
    }
  }
}

class ChampionsMaskEffect extends OnDamageReceivedEffect {
  triggered = false

  constructor() {
    super(undefined, Item.CHAMPIONS_MASK)
  }

  override apply({
    pokemon,
    board
  }: OnDamageReceivedEffectArgs) {
    const target = board.cells.find(
      (entity) => entity?.id === pokemon.targetEntityId
    )
    if (
      this.triggered ||
      pokemon.hp <= 0 ||
      pokemon.hp >= 0.3 * pokemon.maxHP ||
      !target ||
      target.hp <= 0
    ) {
      return
    }

    this.triggered = true
    pokemon.status.triggerRage(60000, pokemon)
    pokemon.effectsSet.add(new ChampionsMaskRageEffect())
    pokemon.broadcastAbility({
      skill: "FLYING_TAKEOFF",
      targetX: target.positionX,
      targetY: target.positionY
    })
    target.broadcastAbility({
      skill: "FLYING_TAKEOFF",
      targetX: pokemon.positionX,
      targetY: pokemon.positionY
    })
    const retreat = board.getFlyAwayCell(pokemon)
    if (retreat) {
      pokemon.skydiveTo(retreat.x, retreat.y, board)
    }

    const opponentTeam =
      pokemon.team === Team.BLUE_TEAM ? Team.RED_TEAM : Team.BLUE_TEAM
    const destination =
      pokemon.state.getMostSurroundedCoordinateAvailablePlace(
        opponentTeam,
        board
    )
    if (!destination) return
    target.skydiveTo(destination.x, destination.y, board)
    pokemon.targetX = destination.x
    pokemon.targetY = destination.y
    target.targetX = destination.x
    target.targetY = destination.y

    pokemon.commands.push(
      new DelayedCommand(() => {
        if (pokemon.hp <= 0 || target.hp <= 0) return
        const impactX = target.positionX
        const impactY = target.positionY
        target.broadcastAbility({
          skill: Ability.SMASHING_WING,
          positionX: impactX,
          positionY: impactY,
          targetX: impactX,
          targetY: impactY
        })
        target.status.skydiving = false
        target.handleSpecialDamage(
          9999,
          board,
          AttackType.TRUE,
          pokemon,
          false,
          false
        )

        board
          .getAdjacentCells(impactX, impactY)
          .forEach((cell) => {
            const enemy = cell.value
            if (!enemy || enemy.team === pokemon.team) return

            enemy.status.triggerParalysis(5000, enemy, pokemon)
            const orientation = board.orientation(
              impactX,
              impactY,
              enemy.positionX,
              enemy.positionY,
              pokemon,
              enemy
            )
            const knockbackCell = board.getKnockBackPlace(
              enemy.positionX,
              enemy.positionY,
              orientation
            )
            if (knockbackCell) {
              enemy.moveTo(knockbackCell.x, knockbackCell.y, board, true)
              enemy.cooldown = 500
            }
          })
      }, 1000)
    )
  }
}

const createNectarEffect = (style: Pkm) =>
  new OnItemDroppedEffect(({ pokemon, player }) => {
    if (pokemon?.passive === Passive.NECTAR && pokemon.name !== style) {
      player.transformPokemon(pokemon, style)
    }
    return false // prevent item from being equipped
  })

function fireShardEffect({
  attack = 0,
  speed = 0,
  abilityPower = 0
}: {
  attack?: number
  speed?: number
  abilityPower?: number
}) {
  return new OnItemDroppedEffect(({ pokemon, player, item, room }) => {
    if (pokemon.types.has(Synergy.FIRE) && player.life > FIRE_SHARD_LIFE_COST) {
      pokemon.atk += attack
      pokemon.speed += speed
      pokemon.ap += abilityPower
      sacrificePlayerLife(player, FIRE_SHARD_LIFE_COST, room.state)
      removeInArray(player.items, item)
      if (
        isIgnitionActive(player) &&
        player.ignitedPokemonIds.includes(pokemon.id) === false &&
        (pokemon.ignitionCooldown === 0 || canIgniteEveryRound(player))
      ) {
        player.ignitedPokemonIds.push(pokemon.id)
        pokemon.setIgnited(true, item)
      }
    }

    return false // prevent item from being equipped
  })
}

const ogerponMaskEffect = new OnItemDroppedEffect(
  ({ pokemon, player, item }) => {
    if (
      pokemon.passive === Passive.OGERPON_TEAL ||
      pokemon.passive === Passive.OGERPON_WELLSPRING ||
      pokemon.passive === Passive.OGERPON_HEARTHFLAME ||
      pokemon.passive === Passive.OGERPON_CORNERSTONE
    ) {
      const currentMask = schemaValues(pokemon.items).find((i) =>
        OgerponMasks.includes(i)
      )
      if (currentMask) {
        pokemon.items.delete(currentMask)
      } else if (pokemon.items.size >= 3) {
        // full, can't hold mask
        return false
      }

      if (item === Item.TEAL_MASK) {
        pokemon.addItem(Item.TEAL_MASK, player)
        player.transformPokemon(pokemon, Pkm.OGERPON_TEAL_MASK)
      } else if (item === Item.WELLSPRING_MASK) {
        pokemon.addItem(Item.WELLSPRING_MASK, player)
        player.transformPokemon(pokemon, Pkm.OGERPON_WELLSPRING_MASK)
      } else if (item === Item.HEARTHFLAME_MASK) {
        pokemon.addItem(Item.HEARTHFLAME_MASK, player)
        player.transformPokemon(pokemon, Pkm.OGERPON_HEARTHFLAME_MASK)
      } else if (item === Item.CORNERSTONE_MASK) {
        pokemon.addItem(Item.CORNERSTONE_MASK, player)
        player.transformPokemon(pokemon, Pkm.OGERPON_CORNERSTONE_MASK)
      }
      return true
    }

    return false // prevent item from being equipped
  }
)

export class DojoTicketOnItemDroppedEffect extends OnItemDroppedEffect {
  constructor(ticketLevel: number) {
    super(({ pokemon, player, room, item }) => {
      if (NonPkm.includes(pokemon.name) || pokemon.manifestationLocked)
        return false
      const substitute = PokemonFactory.createPokemonFromName(
        Pkm.SUBSTITUTE,
        player
      )
      /* the training pokemon keeps holding its items while away: the substitute
      can't hold items, so handing them over would destroy them */
      const pokemonLeaving =
        player.getPokemonAt(pokemon.positionX, pokemon.positionY) || pokemon // re-fetch pokemon in case it has been transformed
      substitute.id = pokemonLeaving.id
      substitute.evolution = pokemonLeaving.name
      substitute.evolutionRule = {
        type: EvolutionRuleType.STATE,
        condition: () => false
      } // used only to store the original pokemon
      substitute.positionX = pokemonLeaving.positionX
      substitute.positionY = pokemonLeaving.positionY
      player.board.delete(pokemonLeaving.id)
      player.board.set(substitute.id, substitute)
      player.pokemonsTrainingInDojo.push({
        pokemon: pokemonLeaving,
        ticketLevel,
        returnStage: room.state.stageLevel + 3
      })
      removeInArray(player.items, item)
      player.updateSynergies()
      return false // prevent item from being equipped
    })
  }
}

function serveDish(
  dish: Item,
  chef: Pokemon,
  chefOwner: Player,
  eater: Pokemon,
  room: GameRoom
) {
  if (eater.festivePicnicDish != null) {
    eater.dishes.delete(eater.festivePicnicDish)
    eater.festivePicnicDish = null
    eater.addMaxHP(FESTIVE_PICNIC_MAX_HP_ON_OVERWRITE)
  }
  eater.dishes.add(dish)
  eater.dishChefMaxHP.set(dish, chef.maxHP)
  if (dish === Item.NUTRITIOUS_EGG && isMountainEggChef(chef, chefOwner)) {
    eater.mountainEggDishes = rollMountainEggDishes(eater, chefOwner)
    if (eater.mountainEggDishes.length > 0) {
      room.broadcast(Transfer.MOUNTAIN_EGG_FEAST, {
        pokemonId: eater.id,
        dishes: eater.mountainEggDishes
      })
    }
  }
  onFossilUnlockHarvest(chefOwner)
  eater.action = PokemonActionState.EAT
}

function isHerbaAlreadyEaten(dish: Item, eater: Pokemon): boolean {
  return (
    dish === Item.HERBA_MYSTICA &&
    HerbaMysticas.some((herba) => eater.dishes.has(herba))
  )
}

const chefCookEffect = new OnStageStartEffect(({ pokemon, player, room }) => {
  if (!pokemon) return
  const chef = pokemon

  const gourmetTier = getSynergyTier(player.synergies, Synergy.GOURMET)
  // CHEFS_GREED: one more portion, which the chef keeps for itself below
  const nbDishes = chef.truffleCottagePet
    ? TRUFFLE_COTTAGE_DISHES_PER_STAGE
    : ([0, 1, 2, 2][gourmetTier] ?? 2) +
      (player.blessings?.includes(Blessing.CHEFS_GREED) ? 1 : 0)
  const dish = getChefDish(chef)

  if (!chef.truffleCottagePet && hasGluttonGrowth(chef, player?.blessings)) {
    chef.addMaxHP(30)
    if (chef.maxHP > 750) {
      player.titles.add(Title.GLUTTON)
    }
  }

  if (dish && nbDishes > 0) {
    const dishes = rollCookedDishes(dish, nbDishes, chef)
    room.clock.setTimeout(async () => {
      room.broadcast(Transfer.COOK, {
        pokemonId: chef.id,
        dishes
      })
      room.clock.setTimeout(() => {
        dishes.forEach((dish, i) => {
          if (pokemon.name === Pkm.SKWOVET || pokemon.name === Pkm.GREEDENT) {
            if (pokemon.items.size < 3) {
              pokemon.addItem(dish, player)
            } else {
              player.items.push(dish)
            }
          } else if (
            isIn(DishesGoingToInventory, dish) ||
            player.blessings?.includes(Blessing.FAST_FOOD_DELIVERY)
          ) {
            /* FAST_FOOD_DELIVERY: everything is cooked to the inventory for the
               player to hand out, and rots to leftovers a few rounds later */
            player.items.push(dish)
            if (player.blessings?.includes(Blessing.FAST_FOOD_DELIVERY)) {
              player.fastFoodDishes.push({
                dish,
                roundsLeft: FAST_FOOD_DELIVERY_ROUNDS_BEFORE_ROTTING
              })
            }
          } else {
            let candidates = schemaValues(player.board).filter(
              (p) =>
                canEatMoreDishes(p, player.blessings) &&
                !p.dishes.has(dish) &&
                isOnBenchOutsideTideGuardianSlot(chef) ===
                  isOnBenchOutsideTideGuardianSlot(p) &&
                distanceC(
                  chef.positionX,
                  chef.positionY,
                  p.positionX,
                  p.positionY
                ) === 1
            )
            if (dish === Item.HERBA_MYSTICA) {
              candidates = candidates.filter(
                (p) => !isHerbaAlreadyEaten(dish, p)
              )
            }
            candidates.sort((a, b) => getUnitScore(b) - getUnitScore(a))
            /* CHEFS_GREED: the chef serves itself first, which is what makes
               the extra portion cooked above land on the chef */
            if (
              player.blessings?.includes(Blessing.CHEFS_GREED) &&
              canEatMoreDishes(chef, player.blessings) &&
              !chef.dishes.has(dish)
            ) {
              candidates.unshift(chef)
            }
            const pokemon = candidates[0] ?? chef // idx 0 equals the strongest unit
            if (!canEatMoreDishes(pokemon, player.blessings)) return
            serveDish(dish, chef, player, pokemon, room)
          }
        })
      }, 2000)
    }, 1000)
  }
})

// packed once both players' own chefs have served, so it never takes the place
// of a dish the partner cooked
const PACKED_LUNCH_COOKING_DELAY = 3000
const PACKED_LUNCH_SERVING_DELAY = 5000

export function cookPackedLunch(player: Player, room: GameRoom) {
  if (
    room.state.finale ||
    !player.blessings.includes(Blessing.PACKED_LUNCH) ||
    getSynergyTier(player.synergies, Synergy.GOURMET) === 0
  )
    return
  const [chef] = schemaValues(player.board)
    .filter((pokemon) => pokemon.items.has(Item.CHEF_HAT) && getChefDish(pokemon))
    .sort((a, b) => getUnitScore(b) - getUnitScore(a))
  const chefDish = chef && getChefDish(chef)
  if (!chefDish) return
  const [dish] = rollCookedDishes(chefDish, 1, chef)
  room.clock.setTimeout(() => {
    room.broadcast(Transfer.COOK, { pokemonId: chef.id, dishes: [dish] })
  }, PACKED_LUNCH_COOKING_DELAY)
  room.clock.setTimeout(() => {
    const partner = room.state.getDoubleUpPartner(player)
    if (!partner?.alive) return
    if (isIn(DishesGoingToInventory, dish) || isIn(Berries, dish)) {
      partner.items.push(dish)
      return
    }
    const [eater] = schemaValues(partner.board)
      .filter(
        (pokemon) =>
          !isOnBenchOutsideTideGuardianSlot(pokemon) &&
          canEatMoreDishes(pokemon, partner.blessings) &&
          !pokemon.dishes.has(dish) &&
          !isHerbaAlreadyEaten(dish, pokemon)
      )
      .sort((a, b) => getUnitScore(b) - getUnitScore(a))
    if (eater) serveDish(dish, chef, player, eater, room)
  }, PACKED_LUNCH_SERVING_DELAY)
}

// the same fielded champion the simulation will stamp with the hero blessing
function isMountainEggChef(chef: Pokemon, player: Player) {
  if (!player.blessings?.includes(Blessing.MOUNTAIN_EGG)) return false
  return getFieldedHeroOfFamily(player, Pkm.HAPPINY) === chef
}

// one of each dish your fielded GOURMET units cook, rolled when the egg is served
function rollMountainEggDishes(eater: Pokemon, player: Player): Item[] {
  const chefByDish = new Map<Item, Pokemon>()
  schemaValues(player.board).forEach((chef) => {
    if (
      isOnBenchOutsideTideGuardianSlot(chef) ||
      !chef.types.has(Synergy.GOURMET)
    ) {
      return
    }
    const dish = getChefDish(chef)
    if (dish && !chefByDish.has(dish)) chefByDish.set(dish, chef)
  })
  const rolledDishes: Item[] = []
  chefByDish.forEach((chef, dish) => {
    if (DishesWithPermanentEffects.includes(dish)) return
    const [rolledDish] = rollCookedDishes(dish, 1, chef)
    if (rolledDish && !eater.dishes.has(rolledDish)) rolledDishes.push(rolledDish)
  })
  return rolledDishes
}

export class FishingRodEffect extends OnStageStartEffect {
  constructor(rod: FishingRod) {
    super(({ player, room }) => {
      const isAfterPVE = room.state.stageLevel - 1 in PVEStages
      if (
        rod &&
        getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) > 0 &&
        !isAfterPVE &&
        room.state.stageLevel > 3 &&
        !player.isBot
      ) {
        const fish = room.state.shop.pickFish(player, rod, room.state)
        room.spawnOnBench(player, fish, "fishing")
      }
    })
  }
}

function dropComfey({ pokemon, board }: OnDeathEffectArgs) {
  const nearestAvailableCoordinate =
    pokemon.state.getNearestAvailablePlaceCoordinates(pokemon, board, 2)
  if (nearestAvailableCoordinate) {
    pokemon.removeItem(Item.COMFEY)
    pokemon.simulation.addPokemon(
      PokemonFactory.createPokemonFromName(Pkm.COMFEY, pokemon.player),
      nearestAvailableCoordinate.x,
      nearestAvailableCoordinate.y,
      pokemon.team,
      false
    )
  }
}

export class SootheBellEffect extends PeriodicEffect {
  constructor() {
    super(
      (pokemon) => {
        const board = pokemon.simulation.board
        const lowestHealthAlly = (
          board.cells.filter(
            (cell) => cell && cell.team === pokemon.team
          ) as PokemonEntity[]
        ).sort((a, b) => a.hp - b.hp)[0]

        if (lowestHealthAlly) {
          pokemon.broadcastAbility({
            skill: "SOOTHE_BELL",
            targetX: lowestHealthAlly.positionX,
            targetY: lowestHealthAlly.positionY
          })
          lowestHealthAlly.addShield(30, pokemon, 0, false)
          if (hasBlessing(pokemon, Blessing.SOOTHE_BELL_BLESSING)) {
            lowestHealthAlly.addPP(
              SOOTHE_BELL_MAX_PP_RATIO * lowestHealthAlly.maxPP,
              pokemon,
              0,
              false
            )
          }
          if (chance(0.3, pokemon)) {
            const converted = lowestHealthAlly.shield
            lowestHealthAlly.shield = 0
            lowestHealthAlly.addMaxHP(converted, pokemon, 0, false)
            lowestHealthAlly.handleHeal(converted, pokemon, 0, false)
          }
        }
      },
      Item.SOOTHE_BELL,
      3000
    )
  }
}

export class CovertCloakEffect extends PeriodicEffect {
  constructor(interval: number) {
    super(
      (pokemon) => {
        const board = pokemon.simulation.board
        pokemon.broadcastAbility({
          skill: "COVERT_CLOAK"
        })
        board
          .getCellsInRange(
            pokemon.positionX,
            pokemon.positionY,
            pokemon.range,
            false
          )
          .forEach((cell) => {
            if (!cell.value || cell.value.team === pokemon.team) return
            const enemy = cell.value
            // an enemy at or below 0 AP has nothing to steal, or a negative
            // steal would hand it AP back
            const apSteal = Math.max(0, Math.min(5, enemy.ap))
            if (apSteal > 0 && enemy.items.has(Item.TWIST_BAND) === false) {
              enemy.addAbilityPower(-apSteal, pokemon, 0, false)
              pokemon.addAbilityPower(apSteal, pokemon, 0, false)
            }
            enemy.handleSpecialDamage(
              5,
              board,
              AttackType.SPECIAL,
              pokemon,
              false,
              false
            )
          })

        // blessed, every steal also vanishes the holder, the same way Dark 9
        // vanishes its assassins. This is what lets a cloak hold a frontline
        if (hasBlessing(pokemon, Blessing.COVERT_CLOAK_BLESSING)) {
          pokemon.status.untargettable = true
          pokemon.commands.push(
            new DelayedCommand(() => {
              pokemon.status.untargettable = false
            }, COVERT_CLOAK_VANISH_DURATION)
          )
        }
      },
      Item.COVERT_CLOAK,
      interval
    )
  }
}

const deepSeaToothRefundedCast = new WeakMap<PokemonEntity, number>()

function refundDeepSeaToothKill(pokemon: PokemonEntity) {
  pokemon.broadcastAbility({ skill: "DEEP_SEA_TOOTH", ap: 0 })
  pokemon.addPP(
    hasBlessing(pokemon, Blessing.DEEP_SEA_TOOTH_BLESSING)
      ? DEEP_SEA_TOOTH_PP_ON_KILL
      : 15,
    pokemon,
    0,
    false
  )
}

export const ItemEffects: { [i in Item]?: (Effect | (() => Effect))[] } = {
  ...Object.fromEntries(
    SynergyStones.map((stone) => [
      stone,
      [
        // prevent adding a synergy stone on a pokemon that already has this synergy
        new OnItemDroppedEffect(
          ({ pokemon, item }) => !pokemon.types.has(SynergyGivenByItem[item])
        )
      ]
    ])
  ),

  ...Object.fromEntries(
    TMs.map((tm) => [
      tm,
      [
        new OnItemDroppedEffect(({ pokemon, player, item }) => {
          const ability = AbilityPerTM[item]
          // the HUMAN of WISE_GLASSES or HUMAN_MEMORY counts for no TM:
          // unloading them later would leave a TM on a non-HUMAN, duplicated
          // under MOVE_TUTOR, even on a HUMAN_HORROR GHOST
          const isHumanOnlyByItem =
            (pokemon.items.has(Item.WISE_GLASSES) ||
              pokemon.items.has(Item.HUMAN_MEMORY)) &&
            !getPokemonData(pokemon.name).types.includes(Synergy.HUMAN)
          /* HUMAN_HORROR lets GHOST study the discs as well; without it TMs stay
             a HUMAN-only trick */
          const canLearnTM =
            (pokemon.types.has(Synergy.HUMAN) && !isHumanOnlyByItem) ||
            (pokemon.types.has(Synergy.GHOST) &&
              player.blessings?.includes(Blessing.HUMAN_HORROR) === true)
          if (!ability || !canLearnTM) return false
          pokemon.tm = ability
          pokemon.skill = ability
          pokemon.maxPP = player.blessings?.includes(Blessing.MOVE_TUTOR)
            ? MOVE_TUTOR_MAX_PP
            : 100
          const keepsTM =
            player.blessings?.includes(Blessing.MOVE_TUTOR) === true &&
            pokemon.types.has(Synergy.HUMAN) &&
            !isHumanOnlyByItem
          if (!keepsTM) removeInArray(player.items, item)
          return false
        })
      ]
    ])
  ),

  [Item.RUSTED_SWORD]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.addAttack(pokemon.baseAtk * 0.5, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addAttack(-pokemon.baseAtk * 0.5, pokemon, 0, false)
    }),
    new OnDeathEffect(({ pokemon, board }) => {
      pokemon.items.delete(Item.RUSTED_SWORD)
      const alliesSortByLowestAtk = (
        board.cells.filter(
          (p) =>
            p &&
            p.team === pokemon.team &&
            p.id !== pokemon.id &&
            p.items.size < 3
        ) as PokemonEntity[]
      ).sort((a, b) => a.atk - b.atk)

      const swordReceiver = alliesSortByLowestAtk[0]
      if (swordReceiver) {
        swordReceiver.addItem(Item.RUSTED_SWORD)
      }
    })
  ],

  [Item.RUSTED_SHIELD]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.addDefense(25, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addDefense(-25, pokemon, 0, false)
    }),
    new OnDeathEffect(({ pokemon, board }) => {
      pokemon.items.delete(Item.RUSTED_SHIELD)
      const alliesSortByLowestDef = (
        board.cells.filter(
          (p) =>
            p &&
            p.team === pokemon.team &&
            p.id !== pokemon.id &&
            p.items.size < 3
        ) as PokemonEntity[]
      ).sort((a, b) => a.def - b.def)

      const shieldReceiver = alliesSortByLowestDef[0]
      if (shieldReceiver) {
        shieldReceiver.addItem(Item.RUSTED_SHIELD)
      }
    })
  ],
  [Item.SOUL_DEW]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effectsSet.add(new SoulDewEffect())
    }),
    new OnItemRemovedEffect((pokemon) => {
      for (const effect of pokemon.effectsSet) {
        if (effect instanceof SoulDewEffect) {
          pokemon.addAbilityPower(-5 * effect.count, pokemon, 0, false)
          pokemon.effectsSet.delete(effect)
          pokemon.count.soulDewCount = 0
          break
        }
      }
    })
  ],

  [Item.PUNCHING_GLOVE]: [
    () => {
      let attacksSinceLastPunch = 0
      return new OnAttackEffect(({ pokemon, target, board, crit }) => {
        if (!target || !hasBlessing(pokemon, Blessing.PUNCHING_GLOVE_BLESSING))
          return
        attacksSinceLastPunch++
        pokemon.focusPunchCharge = Math.round(
          (attacksSinceLastPunch / PUNCHING_GLOVE_ATTACKS_PER_FOCUS_PUNCH) * 100
        )
        if (attacksSinceLastPunch < PUNCHING_GLOVE_ATTACKS_PER_FOCUS_PUNCH)
          return
        attacksSinceLastPunch = 0
        pokemon.focusPunchCharge = 0
        AbilityStrategies[Ability.FOCUS_PUNCH].process(
          pokemon,
          board,
          target,
          crit
        )
      })
    }
  ],

  [Item.SHELL_BELL]: [
    new OnDamageDealtEffect(({ pokemon, damage, target }) => {
      if (target.id === pokemon.id) return // prevent healing from self-inflicted damage (e.g. Flame Orb)
      pokemon.handleHeal(Math.ceil(0.4 * damage), pokemon, 0, false)
    }),
    new OnSimulationStartEffect(({ entity, simulation }) => {
      if (!hasBlessing(entity, Blessing.SHELL_BELL_BLESSING)) return
      entity.commands.push(
        new DelayedCommand(() => {
          simulation.triggerTidalWave(entity.team, SHELL_BELL_TIDAL_WAVE_LEVEL)
          simulation.board.cells.forEach((cell) => {
            if (
              cell &&
              cell.team === entity.team &&
              cell.hp > 0 &&
              !cell.items.has(Item.SHELL_BELL)
            ) {
              cell.addItem(Item.SHELL_BELL)
            }
          })
        }, SHELL_BELL_TIDAL_WAVE_DELAY)
      )
    })
  ],

  [Item.BLACK_BELT]: [
    new OnAttackEffect(({ pokemon, totalTakenDamage, crit }) => {
      if (crit) {
        pokemon.addShield(Math.ceil(0.33 * totalTakenDamage), pokemon, 0, false)
      }
    })
  ],

  [Item.MAX_REVIVE]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.status.addResurrection(pokemon)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.status.resurrection = false
    }),
    new OnResurrectEffect(({ pokemon, board }) => {
      if (!hasBlessing(pokemon, Blessing.MAX_REVIVE_BLESSING)) return
      // resurrect() rebuilds the holder's stats when the revive ends, which
      // would wipe a speed buff given earlier
      const rallyOnceRevived = () => {
        if (pokemon.status.resurrecting) {
          pokemon.commands.push(new DelayedCommand(rallyOnceRevived, 0))
          return
        }
        board
          .getCellsInRadius(
            pokemon.positionX,
            pokemon.positionY,
            MAX_REVIVE_RALLY_RADIUS,
            true
          )
          .forEach((cell) => {
            if (cell.value && cell.value.team === pokemon.team) {
              cell.value.addSpeed(MAX_REVIVE_RALLY_SPEED, pokemon, 0, false)
            }
          })
      }
      pokemon.commands.push(
        new DelayedCommand(
          rallyOnceRevived,
          pokemon.status.resurrectingCooldown
        )
      )
    })
  ],

  [Item.PROTECTIVE_PADS]: [
    new OnAttackEffect(({ pokemon, target }) => {
      if (isBlessedPadsHitOnShield(pokemon, target)) {
        pokemon.addAttack(PROTECTIVE_PADS_ATTACK_VS_SHIELDED, pokemon, 0, false)
      }
    }),
    new OnAbilityCastEffect((pokemon, board, target) => {
      if (isBlessedPadsHitOnShield(pokemon, target)) {
        pokemon.addAbilityPower(
          PROTECTIVE_PADS_ABILITY_POWER_VS_SHIELDED,
          pokemon,
          0,
          false
        )
      }
    })
  ],

  [Item.RAZOR_CLAW]: [
    new OnAttackEffect(({ pokemon, crit }) => {
      if (crit && hasBlessing(pokemon, Blessing.RAZOR_CLAW_BLESSING)) {
        pokemon.addAttack(RAZOR_CLAW_ATTACK_ON_CRIT, pokemon, 0, false)
      }
    })
  ],

  [Item.POWER_LENS]: [
    new OnAttackReceivedEffect(({ pokemon }) => {
      if (hasBlessing(pokemon, Blessing.POWER_LENS_BLESSING)) {
        pokemon.addAbilityPower(
          POWER_LENS_ABILITY_POWER_WHEN_HIT,
          pokemon,
          0,
          false
        )
      }
    })
  ],

  [Item.AIR_BALLOON]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.addDodgeChance(0.1, pokemon, 0, false)
      pokemon.effects.add(EffectEnum.IMMUNITY_BOARD_EFFECTS)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addDodgeChance(-0.1, pokemon, 0, false)
      pokemon.effects.delete(EffectEnum.IMMUNITY_BOARD_EFFECTS)
    })
  ],

  [Item.FLAME_ORB]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.IMMUNITY_FREEZE)
      pokemon.addAttack(pokemon.baseAtk, pokemon, 0, false)
      pokemon.status.triggerBurn(
        300000,
        pokemon as PokemonEntity,
        pokemon as PokemonEntity
      )
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addAttack(-pokemon.baseAtk, pokemon, 0, false)
      pokemon.status.burnCooldown = 0
    })
  ],

  [Item.HEAVY_DUTY_BOOTS]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.IMMUNITY_LOCKED)
    })
  ],

  [Item.XRAY_VISION]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.IMMUNITY_SLEEP)
    }),
    new OnHitEffect(({ attacker, target }) => {
      target.status.triggerFlinch(XRAY_VISION_FLINCH_DURATION, target, attacker)
    }),
    new OnItemGainedEffect((pokemon) => {
      if (hasBlessing(pokemon, Blessing.XRAY_VISION_BLESSING)) {
        pokemon.range += XRAY_VISION_BLESSED_RANGE
      }
    }),
    new OnItemRemovedEffect((pokemon) => {
      if (hasBlessing(pokemon, Blessing.XRAY_VISION_BLESSING)) {
        pokemon.range = min(1)(pokemon.range - XRAY_VISION_BLESSED_RANGE)
      }
    }),
    new OnAttackEffect(({ pokemon, target }) => {
      if (!target || !hasBlessing(pokemon, Blessing.XRAY_VISION_BLESSING))
        return
      target.applyTrueDamageMark(XRAY_VISION_EXPOSE_DURATION)
    })
  ],

  [Item.POKERUS_VIAL]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.status.triggerPokerus(pokemon)
    })
    // intentionally no item removal effect
  ],

  [Item.SAFETY_GOGGLES]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.status.triggerRuneProtect(60000, pokemon, pokemon)
    }),
    new OnSimulationStartEffect(({ entity, simulation }) => {
      if (
        simulation.weather === Weather.NEUTRAL ||
        !hasBlessing(entity, Blessing.SAFETY_GOGGLES_BLESSING)
      )
        return
      entity.addAttack(entity.baseAtk, entity, 0, false)
      entity.addDefense(entity.baseDef, entity, 0, false)
      entity.addSpecialDefense(entity.baseSpeDef, entity, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.status.runeProtectCooldown = 0
    })
  ],

  [Item.KINGS_ROCK]: [
    new OnSimulationStartEffect(({ entity }) => {
      entity.addShield(0.2 * entity.maxHP, entity, 0, false)
    }),
    new OnAttackReceivedEffect(({ pokemon, attacker }) => {
      if (attacker && hasBlessing(pokemon, Blessing.KINGS_ROCK_BLESSING)) {
        attacker.status.triggerFlinch(
          KINGS_ROCK_FLINCH_DURATION,
          attacker,
          pokemon
        )
      }
    })
  ],

  [Item.DYNAMAX_BAND]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.addMaxHP(2 * pokemon.baseHP, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addMaxHP(-2 * pokemon.baseHP, pokemon, 0, false)
    })
  ],

  [Item.GOLD_BOTTLE_CAP]: [
    new OnItemGainedEffect((pokemon) => {
      const atkValue = pokemon.player?.money ?? 0
      pokemon.addAttack(atkValue / 3, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      const atkValue = pokemon.player?.money ?? 0
      pokemon.addAttack(-atkValue / 3, pokemon, 0, false)
    }),
    new OnKillEffect(({ attacker, target, board }) => {
      if (attacker.player) {
        const isLastEnemy =
          target.team !== attacker.team &&
          board.cells.some(
            (p) =>
              p &&
              p.team !== attacker.team &&
              (p.hp > 0 || p.status.resurrecting)
          ) === false
        attacker.count.bottleCapCount++
        const moneyGained = isLastEnemy ? attacker.count.bottleCapCount + 1 : 1
        attacker.player.addMoney(moneyGained, true, attacker)
        attacker.count.moneyCount += moneyGained
        if (isLastEnemy && attacker.count.bottleCapCount >= 10) {
          attacker.player.titles.add(Title.LUCKY)
        }
      }
    })
  ],

  [Item.REPEAT_BALL]: [
    new OnItemGainedEffect((pokemon) => {
      const repeatBallValue = Math.floor(
        ((pokemon.player?.gameStats.rerollCount ?? 0) +
          pokemon.simulation.stageLevel) /
          2
      )
      pokemon.addShield(repeatBallValue * 2, pokemon, 0, false)
      pokemon.addSpeed(repeatBallValue, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      const repeatBallValue = Math.floor(
        ((pokemon.player?.gameStats.rerollCount ?? 0) +
          pokemon.simulation.stageLevel) /
          2
      )
      pokemon.addShield(-repeatBallValue * 2, pokemon, 0, false)
      pokemon.addSpeed(-repeatBallValue, pokemon, 0, false)
    })
  ],

  [Item.SACRED_ASH]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.status.addResurrection(pokemon)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.status.resurrection = false
    })
  ],

  [Item.UPGRADE]: [
    new OnAttackEffect(({ pokemon, target, board }) => {
      pokemon.addSpeed(5, pokemon, 0, false)
      pokemon.addAbilityPower(5, pokemon, 0, false)
      pokemon.count.upgradeCount++
      if (
        target &&
        pokemon.count.upgradeCount >= UPGRADE_BLESSED_STACKS_REQUIRED &&
        hasBlessing(pokemon, Blessing.UPGRADE_BLESSING)
      ) {
        target.handleSpecialDamage(
          Math.round(UPGRADE_BLESSED_SPEED_RATIO * pokemon.speed),
          board,
          AttackType.SPECIAL,
          pokemon,
          false,
          false
        )
      }
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addSpeed(-5 * pokemon.count.upgradeCount, pokemon, 0, false)
      pokemon.addAbilityPower(
        -5 * pokemon.count.upgradeCount,
        pokemon,
        0,
        false
      )
      pokemon.count.upgradeCount = 0
    })
  ],
  [Item.WIDE_LENS]: [
    new OnSimulationStartEffect(({ entity }) => {
      if (
        hasBlessing(entity, Blessing.WIDE_LENS_BLESSING) &&
        !isHeroRangeSetToOne(entity)
      ) {
        entity.range = WIDE_LENS_BLESSED_RANGE
      }
    }),
    new OnAttackEffect(({ pokemon, target, board }) => {
      pokemon.addCritChance(5, pokemon, 0, false)
      pokemon.count.wideLensCount++
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addCritChance(-5 * pokemon.count.wideLensCount, pokemon, 0, false)
      pokemon.count.wideLensCount = 0
    })
  ],

  [Item.MUSCLE_BAND]: [
    new OnDamageReceivedEffect(({ pokemon, damage }) => {
      if (pokemon.count.muscleBandCount < 20 && damage > 0) {
        pokemon.count.muscleBandCount++
        if (pokemon.count.muscleBandCount % 2 === 0) {
          pokemon.addAttack(1, pokemon, 0, false)
          pokemon.addDefense(2, pokemon, 0, false)
          pokemon.addSpeed(5, pokemon, 0, false)
        }
      }
    }),
    new OnItemRemovedEffect((pokemon) => {
      const stacks = Math.floor(pokemon.count.muscleBandCount / 2)
      pokemon.addAttack(-stacks, pokemon, 0, false)
      pokemon.addDefense(-2 * stacks, pokemon, 0, false)
      pokemon.addSpeed(-5 * stacks, pokemon, 0, false)
      pokemon.count.muscleBandCount = 0
    })
  ],

  [Item.MACH_RIBBON]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effectsSet.add(new MachRibbonEffect())
    }),
    new OnItemRemovedEffect((pokemon) => {
      for (const effect of pokemon.effectsSet) {
        if (effect instanceof MachRibbonEffect) {
          pokemon.addSpeed(-15 * effect.count, pokemon, 0, false)
          pokemon.effectsSet.delete(effect)
          pokemon.count.machRibbonCount = 0
          break
        }
      }
    })
  ],

  [Item.GREEN_ORB]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effectsSet.add(new GreenOrbEffect())
    }),
    new OnItemRemovedEffect((pokemon) => {
      for (const effect of pokemon.effectsSet) {
        if (effect instanceof GreenOrbEffect) {
          pokemon.effectsSet.delete(effect)
          break
        }
      }
    })
  ],

  [Item.DEEP_SEA_TOOTH]: [
    new OnAttackEffect(({ pokemon, hasAttackKilled }) => {
      pokemon.addPP(5, pokemon, 0, false)
      if (hasAttackKilled) refundDeepSeaToothKill(pokemon)
    }),
    new OnKillEffect(({ attacker }) => {
      if (attacker.isResolvingBasicAttack) return
      // one refund per cast, or chaining AoE casters refill instantly
      if (deepSeaToothRefundedCast.get(attacker) === attacker.count.ult) return
      deepSeaToothRefundedCast.set(attacker, attacker.count.ult)
      refundDeepSeaToothKill(attacker)
    })
  ],

  [Item.AMULET_COIN]: [
    new OnKillEffect(({ attacker }) => {
      if (attacker.player) {
        attacker.player.addMoney(1, true, attacker)
        attacker.count.moneyCount += 1
        attacker.count.amuletCoinCount += 1
      }
    })
  ],
  [Item.BOOSTER_ENERGY]: [
    new OnKillEffect(({ attacker }) => {
      if (!attacker.player) return

      const pokemon = attacker.refToBoardPokemon
      pokemon.boosterEnergyCount = (pokemon.boosterEnergyCount ?? 0) + 1

      const stack = pokemon.boosterEnergyCount % 5
      attacker.count.boosterEnergyCount = stack === 0 ? 5 : stack

      if (pokemon.boosterEnergyCount % 5 === 0) {
        const component = pickRandomIn(ItemComponents)
        attacker.player.items.push(component)
      }
    })
  ],
  [Item.SMOKE_BALL]: [
    new OnDamageReceivedEffect(({ pokemon, board }) => {
      if (pokemon.hp > 0 && pokemon.hp < 0.4 * pokemon.maxHP) {
        dropSmokeBall(pokemon, board)
      }
    }),
    new OnDeathEffect(({ pokemon, board }) => dropSmokeBall(pokemon, board))
  ],

  [Item.COMFEY]: [
    new OnItemGainedEffect((pokemon) => {
      const comfey = PokemonFactory.createPokemonFromName(Pkm.COMFEY)
      pokemon.addMaxHP(comfey.maxHP, pokemon, 0, false)
      pokemon.addAttack(comfey.atk, pokemon, 0, false)
      pokemon.addDefense(comfey.def, pokemon, 0, false)
      pokemon.addSpecialDefense(comfey.speDef, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      const comfey = PokemonFactory.createPokemonFromName(Pkm.COMFEY)
      pokemon.addMaxHP(-comfey.maxHP, pokemon, 0, false)
      pokemon.addAttack(-comfey.atk, pokemon, 0, false)
      pokemon.addDefense(-comfey.def, pokemon, 0, false)
      pokemon.addSpecialDefense(-comfey.speDef, pokemon, 0, false)
    }),
    new OnAbilityCastEffect((pokemon, board, target, crit) => {
      if (pokemon.items.has(Item.COMFEY) === false) return
      AbilityStrategies[Ability.FLORAL_HEALING].process(
        pokemon,
        board,
        target,
        crit,
        true
      )
    }, Item.COMFEY),
    new OnResurrectEffect(dropComfey, Item.COMFEY),
    new OnDeathEffect(dropComfey, Item.COMFEY)
  ],

  [Item.ELECTIRIZER]: [
    new OnAttackEffect(({ pokemon, target, board }) => {
      if (target && pokemon.count.attackCount % 3 === 0) {
        target.status.triggerParalysis(2000, target, pokemon)
      }
    })
  ],

  [Item.WISE_GLASSES]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.SPECIAL_ATTACKS)
    })
  ],

  [Item.TERRAIN_EXTENDER]: [
    new OnSimulationStartEffect(({ entity }) => {
      const terrainTypes = [
        Synergy.ELECTRIC,
        Synergy.GRASS,
        Synergy.PSYCHIC,
        Synergy.FAIRY
      ]
      const fieldEffect = schemaValues(entity.types).find((type) =>
        terrainTypes.includes(type)
      )
      switch (fieldEffect) {
        case Synergy.ELECTRIC:
          entity.status.addElectricField(entity)
          break
        case Synergy.GRASS:
          entity.status.addGrassField(entity)
          break
        case Synergy.PSYCHIC:
          entity.status.addPsychicField(entity)
          break
        case Synergy.FAIRY:
          entity.status.addFairyField(entity)
          break
      }
    }),
    new OnAbilityCastEffect((pokemon, board) => {
      board.cells.forEach((ally) => {
        if (ally && ally.team === pokemon.team && ally.id !== pokemon.id) {
          if (
            pokemon.status.electricField &&
            !ally.status.electricField &&
            ally.types.has(Synergy.ELECTRIC)
          ) {
            ally.status.addElectricField(ally)
          }
          if (
            pokemon.status.grassField &&
            !pokemon.forestsCursed &&
            !ally.status.grassField &&
            ally.types.has(Synergy.GRASS)
          ) {
            ally.status.addGrassField(ally)
          }
          if (
            pokemon.status.psychicField &&
            !ally.status.psychicField &&
            ally.types.has(Synergy.PSYCHIC)
          ) {
            ally.status.addPsychicField(ally)
          }
          if (
            pokemon.status.fairyField &&
            !ally.status.fairyField &&
            ally.types.has(Synergy.FAIRY)
          ) {
            ally.status.addFairyField(ally)
          }
        }
      })
    })
  ],

  [Item.RUNNING_SHOES]: [
    () => new RunningShoesOnMoveEffect(), // needs new instance of effect for each pokemon due to internal stack counter
    new OnItemRemovedEffect((pokemon) => {
      const stacks =
        Array.from(pokemon.effectsSet).find(
          (effect) => effect instanceof RunningShoesOnMoveEffect
        )?.stacks ?? 0
      pokemon.addSpeed(-5 * stacks, pokemon, 0, false)
    })
  ],

  [Item.REAPER_CLOTH]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.ABILITY_CRIT)
      if (AbilityStrategies[pokemon.skill].canCritByDefault) {
        pokemon.addCritPower(50, pokemon, 0, false)
      }
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.effects.delete(EffectEnum.ABILITY_CRIT)
      if (AbilityStrategies[pokemon.skill].canCritByDefault) {
        pokemon.addCritPower(-50, pokemon, 0, false)
      }
    }),
    new OnKillEffect(({ attacker }) => {
      if (!hasBlessing(attacker, Blessing.REAPER_CLOTH_BLESSING)) return
      attacker.addAbilityPower(REAPER_CLOTH_AP_ON_KILL, attacker, 0, false)
    })
  ],

  [Item.BLUE_ORB]: [blueOrbOnAttackEffect],

  [Item.RED_ORB]: [
    () => {
      let attacksSinceEruption = 0
      return new OnAttackEffect(({ pokemon, target, board }) => {
        if (!target || !hasBlessing(pokemon, Blessing.RUBY_ORB)) return
        attacksSinceEruption++
        if (attacksSinceEruption < RUBY_ORB_ERUPTION_INTERVAL) return
        attacksSinceEruption = 0
        pokemon.broadcastAbility({
          skill: "FLARE_BLITZ",
          ap: 0,
          positionX: target.positionX,
          positionY: target.positionY
        })
        board
          .getAdjacentCells(target.positionX, target.positionY, true)
          .forEach((cell) => {
            if (!cell.value || cell.value.team === pokemon.team) return
            cell.value.status.triggerBurn(
              RUBY_ORB_ERUPTION_BURN_DURATION,
              cell.value,
              pokemon
            )
            cell.value.handleSpecialDamage(
              RUBY_ORB_ERUPTION_DAMAGE,
              board,
              AttackType.SPECIAL,
              pokemon,
              false,
              false
            )
          })
      })
    }
  ],

  [Item.POKEMONOMICON]: [pokemonomiconOnDamageEffect],

  [Item.LOADED_DICE]: [loadedDiceOnAttackEffect],

  [Item.STICKY_BARB]: [
    new OnAttackReceivedEffect(({ pokemon, attacker }) => {
      if (
        attacker &&
        !isProtectedFromRetaliation(attacker) &&
        distanceC(
          pokemon.positionX,
          pokemon.positionY,
          attacker.positionX,
          attacker.positionY
        ) === 1
      ) {
        const board = pokemon.simulation.board
        const damage = Math.round(3 + 0.15 * pokemon.def)
        const otherAdjacentEnemies = hasBlessing(
          pokemon,
          Blessing.STICKY_BARB_BLESSING
        )
          ? board
              .getAdjacentCells(pokemon.positionX, pokemon.positionY)
              .map((cell) => cell.value)
              .filter(
                (enemy): enemy is PokemonEntity =>
                  enemy != null &&
                  enemy !== attacker &&
                  enemy.team !== pokemon.team &&
                  !isProtectedFromRetaliation(enemy)
              )
          : []
        ;[attacker, ...otherAdjacentEnemies].forEach((enemy) => {
          enemy.handleDamage({
            damage,
            board,
            attackType: AttackType.TRUE,
            attacker: pokemon,
            shouldTargetGainMana: true
          })
          enemy.status.triggerWound(3000, enemy, pokemon)
        })
      }
    })
  ],

  [Item.AQUA_EGG]: [
    new OnAbilityCastEffect((pokemon) => {
      const ppRegained = max(pokemon.maxPP - 10)(
        Math.round(0.2 * pokemon.maxPP + 2 * pokemon.count.ult)
      )
      pokemon.addPP(ppRegained, pokemon, 0, false)
    }),
    () => {
      let hasHatched = false
      return new OnAbilityCastEffect((pokemon) => {
        if (hasHatched || !hasBlessing(pokemon, Blessing.AQUA_EGG_BLESSING))
          return
        const coord =
          pokemon.simulation.getClosestFreeCellToPokemonEntity(pokemon)
        if (!coord) return
        hasHatched = true
        const phione = pokemon.simulation.addPokemon(
          PokemonFactory.createPokemonFromName(Pkm.PHIONE, pokemon.player),
          coord.x,
          coord.y,
          pokemon.team,
          true
        )
        phione.effectsSet.add(
          new OnAbilityCastEffect((caster, board) => {
            board.cells.forEach((cell) => {
              if (cell && cell.team === caster.team) {
                cell.addPP(AQUA_EGG_PHIONE_ALLY_PP, caster, 0, false)
              }
            })
          })
        )
      })
    }
  ],

  [Item.SCOPE_LENS]: [
    new OnAttackEffect(({ pokemon, target, crit }) => {
      if (crit && target) {
        const ppStolen = max(target.pp)(
          hasBlessing(pokemon, Blessing.SCOPE_LENS_BLESSING)
            ? SCOPE_LENS_BLESSED_PP_STEAL
            : 10
        )
        pokemon.addPP(ppStolen, pokemon, 0, false)
        target.addPP(-ppStolen, pokemon, 0, false)
        target.count.manaBurnCount++
      }
    })
  ],

  [Item.RAZOR_FANG]: [
    () => {
      let isFollowUpAttack = false
      return new OnAttackEffect(({ pokemon, target, board, crit }) => {
        if (
          !crit ||
          !target ||
          target.hp <= 0 ||
          isFollowUpAttack ||
          !hasBlessing(pokemon, Blessing.RAZOR_FANG_BLESSING)
        )
          return
        isFollowUpAttack = true
        // state.attack reads pokemon.atk, so the weaker hit is staged on it
        const fullAttack = pokemon.atk
        pokemon.atk = Math.round(
          fullAttack * RAZOR_FANG_FOLLOW_UP_ATTACK_RATIO
        )
        pokemon.state.attack(pokemon, board, target)
        pokemon.atk = fullAttack
        isFollowUpAttack = false
      })
    }
  ],

  [Item.STAR_DUST]: [
    new OnAbilityCastEffect((pokemon, board) => {
      const shield = Math.round(0.5 * pokemon.maxPP)
      pokemon.addShield(shield, pokemon, 0, false)
      pokemon.count.starDustCount++
      if (hasBlessing(pokemon, Blessing.STAR_DUST_BLESSING)) {
        const adjacentShield = Math.round(
          shield * STAR_DUST_ADJACENT_SHIELD_RATIO
        )
        board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .forEach((cell) => {
            if (cell.value && cell.value.team === pokemon.team) {
              cell.value.addShield(adjacentShield, pokemon, 0, false)
            }
          })
      }
    }),
    new OnItemGainedEffect((pokemon) => {
      pokemon.effects.add(EffectEnum.IMMUNITY_BURN)
      ;(pokemon.status.burn = false),
        (pokemon.status.burnCooldown = 0),
        (pokemon.status.burnOrigin = undefined)
    })
  ],

  [Item.LEPPA_BERRY]: [
    new OnAbilityCastEffect((pokemon) => {
      pokemon.eatBerry(Item.LEPPA_BERRY)
    })
  ],

  [Item.BABIRI_BERRY]: [
    new OnAttackReceivedEffect(({ pokemon, crit }) => {
      if (crit) {
        pokemon.eatBerry(Item.BABIRI_BERRY)
      }
    })
  ],

  [Item.MAX_ELIXIR]: [
    new OnAbilityCastEffect((pokemon) => {
      if (pokemon.count.ult === 1) {
        pokemon.commands.push(
          new DelayedCommand(() => {
            pokemon.addPP(pokemon.maxPP, pokemon, 0, false)
            pokemon.removeItem(Item.MAX_ELIXIR, false)
          }, 1000)
        )
      }
    })
  ],

  [Item.ABSORB_BULB]: [
    new OnDamageReceivedEffect(({ pokemon, board }) => {
      if (pokemon.hp < 0.5 * pokemon.maxHP) {
        const damage =
          pokemon.physicalDamageReduced + pokemon.specialDamageReduced
        pokemon.broadcastAbility({ skill: Ability.EXPLOSION })
        board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .forEach((cell) => {
            if (cell.value && cell.value.team !== pokemon.team) {
              cell.value.handleSpecialDamage(
                damage,
                board,
                AttackType.SPECIAL,
                pokemon,
                false,
                false
              )
            }
          })
        pokemon.removeItem(Item.ABSORB_BULB)
      }
    })
  ],

  [Item.CHAMPIONS_MASK]: [
    () => new ChampionsMaskEffect(),
    new OnSimulationStartEffect(({ entity, player }) => {
      if (!player?.blessings?.includes(Blessing.CHAMPIONS_MASK)) return
      const fightingTier = getSynergyTier(player.synergies, Synergy.FIGHTING)
      entity.addShield(
        CHAMPIONS_MASK_SHIELD_PER_FIGHTING_TIER * fightingTier,
        entity,
        0,
        false
      )
      entity.addCritChance(
        CHAMPIONS_MASK_CRIT_PER_FIGHTING_TIER * fightingTier,
        entity,
        0,
        false
      )
      entity.addCritPower(
        CHAMPIONS_MASK_CRIT_PER_FIGHTING_TIER * fightingTier,
        entity,
        0,
        false
      )
    }, Item.CHAMPIONS_MASK)
  ],

  [Item.METEORITE]: [
    new OnItemDroppedEffect(({ pokemon, player }) => {
      if (pokemon?.passive === Passive.ALIEN_DNA) {
        if (pokemon.name === Pkm.DEOXYS) {
          player.transformPokemon(pokemon, Pkm.DEOXYS_ATTACK)
        } else if (pokemon.name === Pkm.DEOXYS_ATTACK) {
          player.transformPokemon(pokemon, Pkm.DEOXYS_DEFENSE)
        } else if (pokemon.name === Pkm.DEOXYS_DEFENSE) {
          player.transformPokemon(pokemon, Pkm.DEOXYS_SPEED)
        } else if (pokemon.name === Pkm.DEOXYS_SPEED) {
          player.transformPokemon(pokemon, Pkm.DEOXYS)
        }
      }
      return false // prevent item from being equipped
    })
  ],

  [Item.PINK_NECTAR]: [createNectarEffect(Pkm.ORICORIO_PA_U)],
  [Item.YELLOW_NECTAR]: [createNectarEffect(Pkm.ORICORIO_POMPOM)],
  [Item.RED_NECTAR]: [createNectarEffect(Pkm.ORICORIO_BAILE)],
  [Item.PURPLE_NECTAR]: [createNectarEffect(Pkm.ORICORIO_SENSU)],

  [Item.ROTOM_CATALOG]: [
    new OnItemDroppedEffect(({ pokemon, player }) => {
      if (pokemon?.passive === Passive.ROTOM) {
        if (pokemon.name === Pkm.ROTOM) {
          player.transformPokemon(pokemon, Pkm.ROTOM_HEAT)
        } else if (pokemon.name === Pkm.ROTOM_HEAT) {
          player.transformPokemon(pokemon, Pkm.ROTOM_WASH)
        } else if (pokemon.name === Pkm.ROTOM_WASH) {
          player.transformPokemon(pokemon, Pkm.ROTOM_FROST)
        } else if (pokemon.name === Pkm.ROTOM_FROST) {
          player.transformPokemon(pokemon, Pkm.ROTOM_FAN)
        } else if (pokemon.name === Pkm.ROTOM_FAN) {
          player.transformPokemon(pokemon, Pkm.ROTOM_MOW)
        } else if (pokemon.name === Pkm.ROTOM_MOW) {
          player.transformPokemon(pokemon, Pkm.ROTOM_DRONE)
        } else if (pokemon.name === Pkm.ROTOM_DRONE) {
          player.transformPokemon(pokemon, Pkm.ROTOM)
        }
      }
      return false // prevent item from being equipped
    })
  ],

  // should not "unevolve" to kyurem
  [Item.DNA_SPLICER]: [
    new OnItemDroppedEffect(({ pokemon, player }) => {
      if (pokemon?.name === Pkm.KYUREM) {
        player.transformPokemon(pokemon, Pkm.KYUREM_WHITE)
      } else if (pokemon?.name === Pkm.KYUREM_WHITE) {
        player.transformPokemon(pokemon, Pkm.KYUREM_BLACK)
      } else if (pokemon?.name === Pkm.KYUREM_BLACK) {
        player.transformPokemon(pokemon, Pkm.KYUREM_WHITE)
      }
      return false
    })
  ],

  [Item.ZYGARDE_CUBE]: [
    new OnItemDroppedEffect(({ pokemon, player }) => {
      if (pokemon?.passive === Passive.ZYGARDE) {
        if (pokemon.name === Pkm.ZYGARDE_10) {
          player.transformPokemon(pokemon, Pkm.ZYGARDE_50)
        } else if (pokemon.name === Pkm.ZYGARDE_50) {
          player.transformPokemon(pokemon, Pkm.ZYGARDE_10)
        }
      }
      return false // prevent item from being equipped
    })
  ],
  [Item.ADAMANT_CRYSTAL]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      if (pokemon?.passive === Passive.DIALGA) {
        if (pokemon.name === Pkm.DIALGA) {
          player.transformPokemon(pokemon, Pkm.ORIGIN_DIALGA)
        } else if (pokemon.name === Pkm.ORIGIN_DIALGA) {
          player.transformPokemon(pokemon, Pkm.DIALGA)
        }
      }
      return false // prevent item from being equipped
    })
  ],
  [Item.LUSTROUS_GLOBE]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      if (pokemon?.passive === Passive.PALKIA) {
        if (pokemon.name === Pkm.PALKIA) {
          player.transformPokemon(pokemon, Pkm.ORIGIN_PALKIA)
        } else if (pokemon.name === Pkm.ORIGIN_PALKIA) {
          player.transformPokemon(pokemon, Pkm.PALKIA)
        }
      }
      return false // prevent item from being equipped
    })
  ],

  [Item.TEAL_MASK]: [ogerponMaskEffect],
  [Item.WELLSPRING_MASK]: [ogerponMaskEffect],
  [Item.CORNERSTONE_MASK]: [ogerponMaskEffect],
  [Item.HEARTHFLAME_MASK]: [ogerponMaskEffect],

  [Item.FIRE_SHARD]: [
    fireShardEffect({ attack: FIRE_SHARD_ATTACK, speed: FIRE_SHARD_SPEED })
  ],
  [Item.FIRE_SHARD_X]: [
    fireShardEffect({ attack: FIRE_SHARD_X_ATTACK, speed: FIRE_SHARD_X_SPEED })
  ],
  [Item.FIRE_SHARD_Y]: [
    fireShardEffect({
      abilityPower: FIRE_SHARD_Y_ABILITY_POWER,
      speed: FIRE_SHARD_Y_SPEED
    })
  ],

  [Item.CELL_BATTERY]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      if (pokemon.types.has(Synergy.ELECTRIC) && !pokemon.supercharged) {
        pokemon.supercharged = true
        removeInArray(player.items, item)
      }

      return false // prevent item from being equipped
    })
  ],

  [Item.RECYCLE_TICKET]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      let consummed = false
      pokemon.items.forEach((heldItem) => {
        const recipe = ItemRecipe[heldItem]
        if (recipe) {
          player.items.push(...recipe)
          pokemon.removeItem(heldItem, player)
          consummed = true
        } else if (isIn(ItemComponents, heldItem)) {
          player.items.push(heldItem)
          pokemon.removeItem(heldItem, player)
          consummed = true
        }
        if (Scarves.includes(heldItem)) {
          removeInArray(player.scarvesItems, heldItem)
        }
      })

      if (consummed) {
        removeInArray(player.items, item)
        if (player.blessings?.includes(Blessing.WOBBUFFETS_GOLD_PRIZE)) {
          player.items.push(pickRandomIn(ItemComponents))
        }
      }

      return false // prevent item from being equipped
    })
  ],

  [Item.EXCHANGE_TICKET]: [
    new OnItemDroppedEffect(({ pokemon, player, item, room }) => {
      return false // prevent item from being equipped
    })
  ],

  [Item.CHEF_HAT]: [
    chefCookEffect,
    new OnItemDroppedEffect(({ pokemon }) => {
      const canEquip = pokemon.types.has(Synergy.GOURMET)
      return canEquip
    })
  ],

  [Item.EVIOLITE]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      const canEquip = pokemon.hasEvolution
      return canEquip
    })
  ],

  [Item.PICNIC_SET]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      if (pokemon.canEat) {
        let nbSandwiches = 0
        schemaValues(player.board).forEach((pkm) => {
          if (
            pkm.canEat &&
            pokemon &&
            distanceC(
              pkm.positionX,
              pkm.positionY,
              pokemon.positionX,
              pokemon.positionY
            ) <= 1
          ) {
            pkm.dishes.add(Item.SANDWICH)
            pkm.action = PokemonActionState.EAT
            nbSandwiches++
          }
        })
        removeInArray(player.items, item)
        if (nbSandwiches >= 9) {
          player.titles.add(Title.PICNICKER)
        }
      }

      return false // prevent item from being equipped
    })
  ],

  [Item.LAPRAS_PASSPORT]: [
    new OnItemDroppedEffect(({ pokemon, player, item, room }) => {
      const previousMap = player.map
      const chosenSynergies = schemaValues(pokemon.types)
      const maps = Object.values(DungeonPMDO).filter(
        (map) => map !== previousMap
      )
      let nbMaxInCommon = 0,
        candidateMaps: DungeonPMDO[] = []
      maps.forEach((map) => {
        const synergies = RegionDetails[map].synergies
        const inCommon = synergies.filter((s) => chosenSynergies.includes(s))

        if (inCommon.length > nbMaxInCommon) {
          nbMaxInCommon = inCommon.length
          candidateMaps = [map]
        } else if (inCommon.length === nbMaxInCommon) {
          candidateMaps.push(map)
        }
      })

      const newMap = pickRandomIn(candidateMaps)
      room.broadcast(Transfer.PRELOAD_MAPS, [newMap])

      player.spawnWanderingPokemon({
        pkm: Pkm.LAPRAS,
        type: WandererType.DIALOG,
        behavior: WandererBehavior.SPECTATE,
        data: newMap
      })
      setTimeout(() => {
        player.map = newMap
        player.regions.push(newMap)
        player.updateRegionalPool(room.state, true, previousMap)
        grantRegionalTreasuresOnRegionChange(player)
      }, LAPRAS_TRAVEL_DURATION)

      removeInArray(player.items, item)
      return false // prevent item from being equipped
    })
  ],

  ...Object.fromEntries(
    Flavors.map((flavor) => [
      flavor,
      [
        new OnItemDroppedEffect(
          ({ pokemon }) => pokemon.skill === Ability.DECORATE
        ) // is then consummed by ItemEvolutionRule
      ]
    ])
  ),

  [Item.MALICIOUS_ARMOR]: [
    new OnItemDroppedEffect(({ pokemon, player, room, item }) => {
      return pokemon.passive === Passive.CHARCADET // is then consummed by ItemEvolutionRule
    })
  ],

  [Item.AUSPICIOUS_ARMOR]: [
    new OnItemDroppedEffect(({ pokemon, player, room, item }) => {
      return pokemon.passive === Passive.CHARCADET // is then consummed by ItemEvolutionRule
    })
  ],

  [Item.SCROLL_OF_DARKNESS]: [
    new OnItemDroppedEffect(({ pokemon, player, room, item }) => {
      return pokemon.passive === Passive.KUBFU // is then consummed by ItemEvolutionRule
    })
  ],

  [Item.SCROLL_OF_WATERS]: [
    new OnItemDroppedEffect(({ pokemon, player, room, item }) => {
      return pokemon.passive === Passive.KUBFU // is then consummed by ItemEvolutionRule
    })
  ],

  [Item.RARE_CANDY]: [
    new OnItemDroppedEffect(({ pokemon, player, room, item }) => {
      const evolution = EvolutionManager.getEvolution(pokemon, player)
      if (
        !evolution ||
        evolution === Pkm.DEFAULT ||
        isMegaEvolutionLocked(evolution) ||
        pokemon.items.has(Item.EVIOLITE) ||
        pokemon.items.size >= 3
      ) {
        return false // prevent item from being equipped
      }
      const pokemonEvolved = EvolutionManager.evolveOneStep(
        pokemon,
        player,
        room.state,
        item
      )
      if (!pokemonEvolved) return false

      pokemonEvolved.items.add(item)
      removeInArray(player.items, item)
      if (pokemonEvolved.items.has(Item.SHINY_CHARM)) {
        pokemonEvolved.shiny = true
      }

      room.checkEvolutionsAfterItemAcquired(player.id, pokemon, item)
      player.updateSynergies()
      return false // prevent default logic after item equipped due to pokemon having evolved
    })
  ],

  [Item.STAR_PIECE]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.stars = max(5)(pokemon.stars + 1)
      if (pokemon.stars === 5 && pokemon.player) {
        pokemon.player.titles.add(Title.FIVE_STARS)
      }
      pokemon.status.triggerRuneProtect(60000, pokemon, pokemon)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.stars = min(1)(pokemon.stars - 1)
      pokemon.status.runeProtectCooldown = 0
    })
  ],

  [Item.OLD_ROD]: [new FishingRodEffect(Item.OLD_ROD)],
  [Item.GOOD_ROD]: [new FishingRodEffect(Item.GOOD_ROD)],
  [Item.SUPER_ROD]: [new FishingRodEffect(Item.SUPER_ROD)],

  [Item.RICH_MULCH]: [
    new OnItemDroppedEffect(() => {
      return false // prevent item from being equipped
    })
  ],
  [Item.AMAZE_MULCH]: [
    new OnItemDroppedEffect(({ pokemon, player, item }) => {
      if (FlowerPotMons.includes(pokemon.name)) {
        pokemon.addMaxHP(50)
        pokemon.ap += 30
        removeInArray(player.items, item)
      }
      return false // prevent item from being equipped
    })
  ],

  [Item.BRONZE_DOJO_TICKET]: [new DojoTicketOnItemDroppedEffect(1)],
  [Item.SILVER_DOJO_TICKET]: [new DojoTicketOnItemDroppedEffect(2)],
  [Item.GOLD_DOJO_TICKET]: [new DojoTicketOnItemDroppedEffect(3)],

  ...Object.fromEntries(
    MemoryDiscs.map((memory) => [
      memory,
      [
        new OnItemDroppedEffect(
          ({ pokemon }) => PkmFamily[pokemon.name] === Pkm.TYPE_NULL
        )
      ]
    ])
  ),
  [Item.SPELL_TAG]: [
    new OnDeathEffect(({ attacker }) => {
      attacker?.status.triggerCurse(10000, attacker)
    })
  ],

  [Item.EXPLOSIVE_BAND]: [
    new OnShieldDepletedEffect(({ pokemon, board }) => {
      if (!pokemon.items.has(Item.EXPLOSIVE_BAND)) {
        return // failsafe
      }
      // The first time user shield is depleted, this item explodes,
      // dealing 50% of all shield gained so far as special damage to adjacent enemies.
      const adjacentCells = board.getAdjacentCells(
        pokemon.positionX,
        pokemon.positionY
      )
      const dps =
        pokemon.team === Team.BLUE_TEAM
          ? pokemon.simulation.blueDpsMeter
          : pokemon.simulation.redDpsMeter
      const shieldGained = dps.get(pokemon.id)?.shield ?? 0
      const explosionDamage = Math.round(0.5 * shieldGained)

      pokemon.broadcastAbility({ skill: "EXPLOSION" })
      pokemon.removeItem(Item.EXPLOSIVE_BAND)

      adjacentCells.forEach((cell) => {
        if (cell.value && cell.value.team !== pokemon.team) {
          cell.value.handleSpecialDamage(
            explosionDamage,
            board,
            AttackType.SPECIAL,
            pokemon,
            false,
            false
          )
        }
      })
    })
  ],

  [Item.EFFICIENT_BANDANNA]: [
    new OnSimulationStartEffect(({ entity, simulation }) => {
      ;[-1, 0, 1].forEach((offset) => {
        const ally = simulation.board.getEntityOnCell(
          entity.positionX + offset,
          entity.positionY
        )
        if (ally) {
          ally.maxPP = Math.round(0.85 * ally.maxPP)
        }
      })
    }, Item.EFFICIENT_BANDANNA)
  ],

  // [Item.LUCKY_RIBBON]: [
  //   new OnSimulationStartEffect(({ entity }) => {
  //     entity.addDodgeChance(0.15, entity, 0, false)
  //   }, Item.LUCKY_RIBBON)
  // ],
  [Item.SOOTHE_BELL]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effectsSet.add(new SootheBellEffect())
    }),
    new OnItemRemovedEffect((pokemon) => {
      for (const effect of pokemon.effectsSet) {
        if (effect instanceof SootheBellEffect) {
          pokemon.effectsSet.delete(effect)
          break
        }
      }
    })
  ],
  [Item.EXP_CHARM]: [
    new OnAttackReceivedEffect(({ pokemon, totalDamage, isAttackSuccessful }) => {
      if (!isAttackSuccessful || totalDamage <= 0) return
      const basePPGain = hasBlessing(pokemon, Blessing.EXP_CHARM_BLESSING)
        ? 2 + (pokemon.player?.experienceManager.level ?? 0)
        : 2
      const ppGain = basePPGain + pokemon.count.expCharmCount
      pokemon.addPP(ppGain, pokemon, 0, false)
      if (chance(0.3, pokemon) && pokemon.count.expCharmCount < 10) {
        pokemon.count.expCharmCount++
      }
    }),
    new OnDeathEffect(({ pokemon }) => {
      if (pokemon.player && !pokemon.isGhostOpponent) {
        pokemon.player.addExperience(
          hasBlessing(pokemon, Blessing.EXP_CHARM_BLESSING)
            ? EXP_CHARM_BLESSED_EXPERIENCE
            : 1
        )
      }
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.count.expCharmCount = 0
    })
  ],
  [Item.CLEAR_AMULET]: [
    () => {
      const effect = new (class extends PeriodicEffect {
        storedStatus: string | null = null
        constructor() {
          super(
            (pokemon) => {
              if (effect.storedStatus) return
              const s = pokemon.status
              if (s.burn) effect.storedStatus = "burn"
              else if (s.poisonStacks > 0) effect.storedStatus = "poison"
              else if (s.paralysis) effect.storedStatus = "paralysis"
              else if (s.freeze) effect.storedStatus = "freeze"
              else if (s.sleep) effect.storedStatus = "sleep"
              else if (s.confusion) effect.storedStatus = "confusion"
              else if (s.armorReduction) effect.storedStatus = "armorReduction"
              else if (s.fatigue) effect.storedStatus = "fatigue"
              else if (s.silence) effect.storedStatus = "silence"
              else if (s.curse) effect.storedStatus = "curse"
              else if (s.wound) effect.storedStatus = "wound"
              else if (s.flinch) effect.storedStatus = "flinch"
              else if (s.blinded) effect.storedStatus = "blinded"
              else if (s.locked) effect.storedStatus = "locked"
              else if (s.charm) effect.storedStatus = "charm"
              else if (s.fear) effect.storedStatus = "fear"
              else if (s.possessed) effect.storedStatus = "possessed"

              if (effect.storedStatus) {
                pokemon.status.triggerRuneProtect(10000, pokemon, pokemon)
                if (hasBlessing(pokemon, Blessing.CLEAR_AMULET_BLESSING)) {
                  pokemon.effectsSet.add(new ClearAmuletHardeningEffect())
                }
                if (effect.storedStatus === "possessed") {
                  pokemon.status.possessedCooldown = 0
                  pokemon.team =
                    pokemon.team === Team.BLUE_TEAM
                      ? Team.RED_TEAM
                      : Team.BLUE_TEAM
                }
              }
            },
            Item.CLEAR_AMULET,
            500
          )
        }
      })()
      return effect
    },
    new OnAttackEffect(({ pokemon, target, board }) => {
      const storedEffect = [...pokemon.effectsSet].find(
        (e) => e instanceof PeriodicEffect && (e as any).storedStatus
      ) as any
      if (!storedEffect?.storedStatus) return
      if (pokemon.effects.has(EffectEnum.CLEAR_AMULET_TRIGGERED)) return
      pokemon.broadcastAbility({
        skill: "CLEAR_AMULET"
      })
      pokemon.effects.add(EffectEnum.CLEAR_AMULET_TRIGGERED)

      const cells = board.getAdjacentCells(pokemon.positionX, pokemon.positionY)
      cells.forEach((cell) => {
        if (!cell.value || cell.value.team === pokemon.team) return
        const enemy = cell.value

        switch (storedEffect.storedStatus) {
          case "burn":
            enemy.status.triggerBurn(5000, enemy, pokemon)
            break
          case "poison":
            enemy.status.triggerPoison(5000, enemy, pokemon)
            break
          case "paralysis":
            enemy.status.triggerParalysis(5000, enemy, pokemon)
            break
          case "freeze":
            enemy.status.triggerFreeze(5000, enemy, pokemon)
            break
          case "sleep":
            enemy.status.triggerSleep(5000, enemy)
            break
          case "confusion":
            enemy.status.triggerConfusion(5000, enemy, pokemon)
            break
          case "armorReduction":
            enemy.status.triggerArmorReduction(5000, enemy)
            break
          case "fatigue":
            enemy.status.triggerFatigue(5000, enemy, pokemon)
            break
          case "silence":
            enemy.status.triggerSilence(5000, enemy, pokemon)
            break
          case "curse":
            enemy.status.triggerCurse(5000, enemy)
            break
          case "wound":
            enemy.status.triggerWound(5000, enemy, pokemon)
            break
          case "flinch":
            enemy.status.triggerFlinch(5000, enemy, pokemon)
            break
          case "blinded":
            enemy.status.triggerBlinded(5000, enemy, pokemon)
            break
          case "locked":
            enemy.status.triggerLocked(5000, enemy)
            break
          case "charm":
            enemy.status.triggerCharm(5000, enemy, pokemon)
            break
          case "fear":
            enemy.status.triggerFear(5000, enemy, pokemon)
            break
          case "possessed":
            enemy.status.triggerPossessed(5000, enemy, pokemon)
            break
        }
      })
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.effects.delete(EffectEnum.CLEAR_AMULET_TRIGGERED)
      pokemon.effectsSet.forEach((effect) => {
        if (effect instanceof ClearAmuletHardeningEffect) {
          pokemon.effectsSet.delete(effect)
        }
      })
    })
  ],
  [Item.DESTINY_KNOT]: [
    new OnDeathEffect(({ pokemon, board }) => {
      const allies = board.cells.filter(
        (cell) =>
          cell &&
          cell.team === pokemon.team &&
          cell.id !== pokemon.id &&
          cell.hp > 0
      ) as PokemonEntity[]
      const strongest = getStrongestUnit(allies)
      if (!strongest) return
      strongest.addAttack(pokemon.baseAtk, strongest, 0, false)
      strongest.addLuck(pokemon.luck, strongest, 0, false)
      if (hasBlessing(pokemon, Blessing.DESTINY_KNOT_BLESSING)) {
        strongest.addDefense(pokemon.baseDef, strongest, 0, false)
        strongest.addSpecialDefense(pokemon.baseSpeDef, strongest, 0, false)
        strongest.addSpeed(pokemon.baseSpeed, strongest, 0, false)
      }
    })
  ],
  [Item.LUCKY_PUNCH]: [
    new OnAttackEffect(({ pokemon, target, board }) => {
      if (!target) return
      if (target.items.size === 0) return

      const item = schemaValues(target.items)[0]!
      const dx = Math.sign(target.positionX - pokemon.positionX)
      const dy = Math.sign(target.positionY - pokemon.positionY)
      const behindEntity = board.getEntityOnCell(
        target.positionX + dx,
        target.positionY + dy
      )
      if (!behindEntity || behindEntity.team !== target.team) return
      if (behindEntity.items.size >= 3) return
      target.removeItem(item)
      behindEntity.addItem(item)

      const isBlessed = hasBlessing(pokemon, Blessing.LUCKY_PUNCH_BLESSING)
      if (isBlessed) {
        const thrownItemDamage = Math.round(
          LUCKY_PUNCH_THROWN_ITEM_ATTACK_RATIO * pokemon.atk
        )
        behindEntity.handleDamage({
          damage: thrownItemDamage,
          board,
          attackType: AttackType.PHYSICAL,
          attacker: pokemon,
          shouldTargetGainMana: true
        })
      }
      if (isBlessed || chance(0.3, pokemon)) {
        target.status.triggerConfusion(2000, target, pokemon)
      }
    })
  ],
  [Item.GRIP_CLAW]: [
    () => {
      let lastRolledAttackCount = -1
      return new OnAttackEffect(({ pokemon, target, board }) => {
        if (pokemon.count.attackCount === lastRolledAttackCount) return
        lastRolledAttackCount = pokemon.count.attackCount
        if (
          !target ||
          target.hp <= 0 ||
          !chance(GRIP_CLAW_ADDITIONAL_ATTACK_CHANCE, pokemon)
        )
          return
        pokemon.count.attackCount++
        lastRolledAttackCount = pokemon.count.attackCount
        pokemon.state.attack(pokemon, board, target)
      })
    },
    new OnAttackEffect(({ pokemon, target }) => {
      if (!hasBlessing(pokemon, Blessing.GRIP_CLAW_BLESSING)) return
      if (target) {
        const targetCritBonus = Math.round(
          100 * (target.critPower - GRIP_CLAW_MIN_TARGET_CRIT_POWER)
        )
        const stolen = clamp(targetCritBonus, 0, GRIP_CLAW_CRIT_POWER)
        if (stolen > 0) target.addCritPower(-stolen, pokemon, 0, false)
      }
      pokemon.addCritPower(GRIP_CLAW_CRIT_POWER, pokemon, 0, false)
      pokemon.count.gripClawCount++
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addCritPower(
        -GRIP_CLAW_CRIT_POWER * pokemon.count.gripClawCount,
        pokemon,
        0,
        false
      )
      pokemon.count.gripClawCount = 0
    })
  ],

  [Item.COVERT_CLOAK]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.effectsSet.add(
        new CovertCloakEffect(
          hasBlessing(pokemon, Blessing.COVERT_CLOAK_BLESSING)
            ? COVERT_CLOAK_BLESSED_INTERVAL
            : 4000
        )
      )
    }),
    new OnItemRemovedEffect((pokemon) => {
      for (const effect of pokemon.effectsSet) {
        if (effect instanceof CovertCloakEffect) {
          pokemon.effectsSet.delete(effect)
          break
        }
      }
    })
  ],
  [Item.FLUFFY_TAIL]: [
    new OnItemGainedEffect((pokemon) => {
      pokemon.addDodgeChance(0.15, pokemon, 0, false)
    }),
    new OnItemRemovedEffect((pokemon) => {
      pokemon.addDodgeChance(-0.15, pokemon, 0, false)
    })
  ],
  [Item.TIGHT_BELT]: [
    new OnSimulationStartEffect(({ entity }) => {
      entity.items.delete(Item.TIGHT_BELT)
      const newItems: Item[] = []
      for (let n = 0; n < 2; n++) {
        const eligibleItems = CraftableItemsNoScarves.filter(
          (i) =>
            !isIn(SynergyStones, i) &&
            !newItems.includes(i) &&
            !entity.items.has(i) &&
            i !== Item.WONDER_BOX
        )
        newItems.push(pickRandomIn(eligibleItems))
      }
      const itemCapacity = getItemCapacity(
        entity.simulation.room?.state.specialGameRule
      )
      newItems.forEach((item) => {
        if (entity.items.size < itemCapacity) {
          entity.items.add(item)
          entity.applyItemEffect(item)
        }
      })
      entity.status.triggerParalysis(300000, entity, entity)
    })
  ],
  [Item.WHITE_FLUTE]: [
    new OnAttackEffect(({ pokemon, target }) => {
      if (target && pokemon.speed > target.speed && chance(0.3, pokemon)) {
        target.status.triggerArmorReduction(3000, target)
      }
    })
  ],
  [Item.TINKAGEAR]: [
    new OnSimulationStartEffect(({ entity }) => {
      const heldItemCount = entity.items.size
      entity.addSpeed(
        TINKAGEAR_BASE_SPEED_RATIO_PER_ITEM * entity.baseSpeed * heldItemCount,
        entity,
        0,
        false
      )
      entity.addPP(TINKAGEAR_PP_PER_ITEM * heldItemCount, entity, 0, false)
    })
  ],
  [Item.FAIRY_FEATHER]: [
    new OnAttackEffect(({ pokemon, target }) => {
      if (hasBlessing(pokemon, Blessing.FAIRY_FEATHER_BLESSING)) {
        pokemon.addLuck(FAIRY_FEATHER_LUCK_ON_ATTACK, pokemon, 0, false)
        pokemon.addDefense(FAIRY_FEATHER_DEFENSE_ON_ATTACK, pokemon, 0, false)
      }
      if (!target) return
      if (
        target &&
        chance(0.3, pokemon) &&
        target.items.has(Item.TWIST_BAND) === false
      ) {
        target.addAttack(-2, pokemon, 0, false)
      }
    })
  ],
  [Item.BALL]: [
    new OnAbilityCastEffect((pokemon, board) => {
      // When casting ability, throws the ball to the furthest FIELD ally to grant them the BALL and 50 SHIELD.

      const fieldAllies = board.cells.filter<PokemonEntity>(
        (p): p is PokemonEntity =>
          p != null &&
          p.id !== pokemon.id &&
          p.team === pokemon.team &&
          p.items.size < 3 &&
          p.items.has(Item.BALL) === false &&
          p.types.has(Synergy.FIELD)
      )

      let furthestFieldAlly: PokemonEntity | null = null
      let maxDistance = 0
      for (const ally of fieldAllies) {
        const distance = distanceM(
          ally.positionX,
          ally.positionY,
          pokemon.positionX,
          pokemon.positionY
        )
        if (distance > maxDistance) {
          furthestFieldAlly = ally
          maxDistance = distance
        }
      }

      if (furthestFieldAlly) {
        const travelTime = Math.round(
          (maxDistance * 1000) / (4 * (1 + pokemon.speed / 100))
        )
        pokemon.broadcastAbility({
          skill: "BALL",
          positionX: pokemon.positionX,
          positionY: pokemon.positionY,
          targetX: furthestFieldAlly.positionX,
          targetY: furthestFieldAlly.positionY,
          delay: travelTime
        })
        furthestFieldAlly.commands.push(
          new DelayedCommand(() => {
            furthestFieldAlly.addItem(Item.BALL)
            furthestFieldAlly.addShield(50, pokemon, 0, false)
          }, 500)
        )
        pokemon.removeItem(Item.BALL)
      } else {
        // If no FIELD ally with a free item slot at sight, throws the ball to the furthest enemy instead,
        // dealing [30,SP]% of user's SPEEED as PHYSICAL

        const enemies = board.cells.filter<PokemonEntity>(
          (p): p is PokemonEntity => p != null && p.team !== pokemon.team
        )
        let furthestEnemy: PokemonEntity | null = null
        let maxDistance = 0
        for (const enemy of enemies) {
          const distance = distanceM(
            enemy.positionX,
            enemy.positionY,
            pokemon.positionX,
            pokemon.positionY
          )
          if (distance > maxDistance) {
            furthestEnemy = enemy
            maxDistance = distance
          }
        }

        if (furthestEnemy) {
          const damage = Math.round(0.3 * pokemon.speed)
          const travelTime = Math.round(
            (maxDistance * 1000) / (4 * (1 + pokemon.speed / 100))
          )
          pokemon.broadcastAbility({
            skill: "BALL",
            positionX: pokemon.positionX,
            positionY: pokemon.positionY,
            targetX: furthestEnemy.positionX,
            targetY: furthestEnemy.positionY,
            delay: travelTime
          })
          furthestEnemy.commands.push(
            new DelayedCommand(() => {
              furthestEnemy.handleDamage({
                damage,
                attackType: AttackType.PHYSICAL,
                attacker: pokemon,
                board,
                shouldTargetGainMana: true
              })
            }, travelTime)
          )
          pokemon.removeItem(Item.BALL)
        }
      }
    })
  ]
}
// AWAKENING: dropping a weather rock on a Rock-synergy Pokémon starts
// crystallising it instead of equipping the rock. The rock is consumed into a
// charge that fills over the next prep rounds (see updatePlayerBetweenStages).
// Only one crystallisation can run at a time
const weatherRockAwakeningEffect = new OnItemDroppedEffect(
  ({ pokemon, player, item }) => {
    // A Pokémon that item-evolves from this weather rock evolves on drop, and
    // the rock is NOT consumed: it returns to the bench to keep setting the
    // weather.
    if (
      pokemon.evolutionRule.type === EvolutionRuleType.ITEM &&
      pokemon.evolutionRule.itemsTriggeringEvolution.includes(item) &&
      !pokemon.items.has(Item.EVIOLITE)
    ) {
      EvolutionManager.evolve(pokemon, player, item)
      return false // not equipped; the rock stays on the bench
    }

    // Weather rocks are never equipped — they either crystallise a Rock Pokémon
    // (see canCrystallise) or stay on the bench, where they set the weather.
    // Crystal Guardian: its Onix may crystallise again, but a rock whose
    // synergy it already has would add nothing
    const rockSynergy = AwakeningTypes[item as string as Awakening]
    const canCrystalliseAgain =
      isCrystalGuardian(pokemon, player) &&
      rockSynergy !== undefined &&
      !pokemon.types.has(rockSynergy)
    if (
      !canCrystallise(pokemon, player) ||
      (isOnBench(pokemon) && !isCrystalGuardian(pokemon, player)) ||
      (pokemon.awakening !== Awakening.NONE && !canCrystalliseAgain) ||
      pokemon.awakeningRock !== "" ||
      schemaValues(player.board).filter((p) => p.awakeningRock !== "").length >=
        (player.blessings?.includes(Blessing.CRYSTAL_CLUSTERS)
          ? CRYSTAL_CLUSTERS_SIMULTANEOUS
          : 1) ||
      // STAR_PIECE's extra star only lands on the fight entity, so it is
      // counted here by hand for the planning board
      (item === Item.ELDER_CRYSTAL &&
        pokemon.stars + (pokemon.items.has(Item.STAR_PIECE) ? 1 : 0) < 3)
    ) {
      return false // reject: the rock stays on the bench
    }
    // Commit: the rock is locked onto this Pokémon and starts charging. Resync
    // the weather rocks so the now-in-use rock leaves the bench (and the Rock
    // synergy won't hand it straight back).
    pokemon.awakeningRock = item
    pokemon.awakeningCharge = 0
    player.updateWeatherRocks()
    return false // consumed into the charge, not equipped
  }
)

// AWAKENING: every weather rock, when dropped on a Rock Pokémon, starts the
// crystallisation charge instead of being equipped. Guard against double
// registration (this module can be re-evaluated by the dev hot-reloader).
for (const rock of WeatherRocks) {
  const effects = (ItemEffects[rock] ??= [])
  if (!effects.includes(weatherRockAwakeningEffect)) {
    effects.push(weatherRockAwakeningEffect)
  }
}
