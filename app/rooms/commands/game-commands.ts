import { Command } from "@colyseus/command"
import {
  anchorPlayerAvatars,
  removePlayerAvatar,
  spawnPlayerAvatar,
  updatePlayerAvatars
} from "../../core/player-avatars"
import { MapSchema, SetSchema, StateView } from "@colyseus/schema"
import { type Client, updateLobby } from "colyseus"
import {
  AdditionalPicksStages,
  ARMORY_ASSIST_EXTRA_TIME,
  ArmoryAssistStages,
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH,
  BENCH_MAX_WIDTH,
  FIGHTING_PHASE_DURATION,
  GOLDEN_BERRY_TREE_TYPES,
  GRASS_BERRY_HARVEST_EXPERIENCE,
  getAltFormForPlayer,
  ITEM_CAROUSEL_BASE_DURATION,
  ItemCarouselStages,
  ItemSellPricesAtTown,
  EVOLUTION_LAB_REWARD_COMPONENTS,
  EVOLUTION_LAB_REWARD_OPTIONS,
  EvolutionLabRewardKinds,
  getItemCapacity,
  getRerollCostForBlessings,
  HALLOWEEN_GHOST_GOLD_REWARD,
  HALLOWEEN_GHOST_WANDERER,
  isHalloweenGhostSeason,
  MAX_PLAYERS_PER_GAME,
  MIRROR_BAZAAR_DURATION,
  MIRROR_WORLD_EXTRA_TIME,
  MIRROR_WORLD_FREE_ROLLS,
  MIRROR_WORLD_FREE_ROLLS_AT,
  MIRROR_WORLD_STAGE,
  OUTLAW_GOLD_REWARD,
  PkmsWithAltForms,
  PORTAL_CAROUSEL_BASE_DURATION,
  PortalCarouselStages,
  GUILD_DURATION,
  GUILD_STAGE,
  GUILD_VISIT_STAGE,
  SECRET_BAZAAR_DURATION,
  SECRET_BAZAAR_STAGE,
  SHINY_UNOWN_ENCOUNTER_CHANCE,
  StageDuration,
  TIDE_GUARDIAN_SLOT_X,
  TRAINING_BAG_ABILITY_POWER,
  TRAINING_BAG_ATTACK,
  TREASURE_BOX_LIFE_THRESHOLD,
  UNOWN_ENCOUNTER_CHANCE
} from "../../config"
import {
  applyLoanSharkTier,
  Blessings,
  consumeGreedyWishTier,
  getBlessingsAvailable,
  isBlessingChoicePending,
  isHeroBlessing,
  peekGreedyWishTier,
  rollBlessingTier
} from "../../config/game/blessings"
import {
  advanceWonderMail,
  offerBlessingChoice,
  applyBlessingTrigger,
  applyRecurringBlessingGrants,
  applyScheduledBlessingGrants,
  settleUniqueImbalance,
  transformWatchAndLearn,
  updateFullSpectrumProgress,
  countSeaCrystalSale,
  checkBlessingQuests,
  checkFullSpectrumReward,
  checkIndecisionSynergies,
  recordLineUpQuest,
  updatePrismaticQuests,
  absorbFertileSoil,
  forgeSilverSpoons,
  weaveMotherYarn,
  sendTeddiursasExploring,
  returnHoneyExplorers,
  grantAdoptionBaby,
  serveFestivePicnicDishes,
  rollWaterFountainPonds,
  GemBySynergy,
  grantSweetTreat,
  grantSynergyAwareItem,
  grantRobinGemsReward
} from "../../services/blessings"
import {
  claimGuildReward,
  dismissGuildRewardVisitor,
  inviteGuildRewardVisitor,
  settleGuildBounty
} from "../../core/guild"
import {
  getChosenGuildBounty,
  getGuildGuardianBounties,
  getGuildGuardianStages
} from "../../models/guild-guardian-stages"
import { unlockNextSeasonalHerdDeerling } from "../../core/seasonal-herd"
import { ScribbleShapeType } from "../../config/game/scribble-shapes"
import { PlayerBlessings } from "../../models/colyseus-models/player-blessings"
import { offerGiftChoice } from "../../services/armory-options"
import { rollScribbleQuiz } from "../../services/scribble-quiz"
import { UNOWN_DUPLICATE_CATCH_TICKETS } from "../../config/game/season"
import { catchUnownWanderer } from "../../services/season-shop"
import { WATER_FOUNTAIN_REROLL_INTERVAL } from "../../config/game/water-ponds"
import { AbilityStrategies } from "../../core/abilities/abilities"
import { castAbility } from "../../core/abilities/cast"
import {
  OnChangePositionEffect,
  OnItemDroppedEffect,
  OnSpotlightChangeEffect,
  OnStageStartEffect
} from "../../core/effects/effect"
import { cookPackedLunch, ItemEffects } from "../../core/effects/items"
import {
  bazaarOfferNeedsBench,
  grantBazaarOffer
} from "../../core/bazaar"
import { PassiveEffects } from "../../core/effects/passives"
import {
  endIgnitionRound,
  groundDigEffect,
  SynergyEffects
} from "../../core/effects/synergies"
import {
  advanceTinkatonRest,
  areTradeOffersCompatible,
  canOfferForTrade,
  clearPassingWanderers,
  deliverDoubleTroubleGifts,
  getBerryTreeStageOnceEmptied,
  getTinkaton,
  hasBlessingInPair,
  moveSynergyOfTradedGem,
  sendItemCopyToPartner
} from "../../core/duo-wishes"
import { giveRandomEgg } from "../../core/eggs"
import { createIncantationSide } from "../../core/ghost-incantations"
import {
  isJuggernautChampionCopy
} from "../../core/evolution-logic/count-evolution-handler"
import { EvolutionManager } from "../../core/evolution-logic/evolution-manager"
import {
  canItemGoOnFlowerPot,
  getFlowerPotsUnlocked,
  getWishItemOnPot,
  giveNectarsOfFullyGrownPots
} from "../../core/flower-pots"
import { canEatGems, feedGem } from "../../core/gem-feast"
import { selectDoubleUpMatchups, selectMatchups } from "../../core/matchmaking"
import { megaEvolveWithMegaStone } from "../../core/mega-evolution"
import {
  callMirrorWorldAlly,
  getReflection,
  makeReflectionOwner,
  recordReflections
} from "../../core/mirror-world"
import { canSell, PokemonEntity } from "../../core/pokemon-entity"
import {
  getPrisonBottleCooldown,
  hasHoopasHelp
} from "../../core/prison-bottle"
import { rollExplorerBonusReward } from "../../core/seeds"
import Simulation from "../../core/simulation"
import {
  getStrongestUnitOfFamily,
  getUnitScore
} from "../../core/unit-score"
import { getLevelUpCost } from "../../models/colyseus-models/experience-manager"
import type Player from "../../models/colyseus-models/player"
import {
  PlayerChoice,
  type PlayerChoiceType
} from "../../models/colyseus-models/player-choice"
import {
  getPokemonForLookup,
  type Pokemon
} from "../../models/colyseus-models/pokemon"
import Synergies, {
  computeSynergies,
  getSynergyTier
} from "../../models/colyseus-models/synergies"
import { Effects } from "../../models/effects"
import { openMysteryBox } from "../../models/mystery-box"
import PokemonFactory, {
  getPokemonBaseline
} from "../../models/pokemon-factory"
import { getPokemonData } from "../../models/precomputed/precomputed-pokemon-data"
import { getBuyPrice, getSellPrice } from "../../models/shop"
import { updatePlayerTitlesAfterFight } from "../../models/titles"
import {
  type IClient,
  type IDragDropCombineMessage,
  type IDragDropItemMessage,
  type IDragDropMessage,
  RemovableItems,
  Role,
  Title,
  TMPerAbility,
  Transfer
} from "../../types"
import { EvolutionRuleType } from "../../types/EvolutionRules"
import { Ability } from "../../types/enum/Ability"
import { Awakening, AwakeningTypes } from "../../types/enum/Awakening"
import {
  Blessing,
  HEALTHY_START_MAX_HP,
  HOOPAS_HELP_GOLD_PER_SEND,
  LEAVE_FOR_GOOD_RARITIES,
  LEAVE_FOR_GOOD_XP,
  SEASON_OF_GIVING_STAGE,
  BLESSING_SELECTION_STAGES,
  BLESSING_SELECTION_EXTRA_TIME,
  FAST_DELIVERY_RETURN_DELAY,
  BlessingTier,
  BlessingTrigger,
  getMegaFormOfStone,
  getTeamSlots,
  isWishMega,
  LUMBERJACK_CRIT_POWER_PER_TREE,
  LUMBERJACK_MAX_HP_PER_TREE,
  isBlessingSelectionStage,
  JIRACHI_WISH_SELECTION_STAGE,
  PRISMATIC_REROLL_CHANCE,
  PRISMATIC_REROLL_FREE_ROLLS,
  LIFE_PRICE_REROLLS_PER_LIFE,
  LIFE_PRICE_LIFE_PER_PAYMENT,
  STURDY_DEFENSE,
  STURDY_MAX_HP,
  STURDY_SPECIAL_DEFENSE,
  UP_IS_UP_GOLD,
  UP_IS_UP_LIFE,
  WISE_SPENDING_EXP_PER_REROLL,
  GEM_HARVEST_CHARGE_REDUCTION,
  CRYSTAL_GUARDIAN_MAX_HP_PER_CRYSTAL,
  GRUDGE_SUBSTITUTE_SELL_COST,
  isGrudgeSubstitute,
  SIMULATION_SCOPED_HERO_BLESSINGS,
  WISH_GRANTED_FAMILY_SYNERGIES,
  WISH_SWAPPED_FORM_SYNERGIES,
  WonderMailAction,
  WRATHFUL_DEFENCE_RAGE_DURATION
} from "../../types/enum/Blessing"
import {
  createWonderTradePokemon,
  checkConvergentParadoxRewards,
  checkRainbowHourReward,
  grantRainbowHourEevee,
  getUniqueFieldCap,
  isPokemonManifestationLocked,
  isUniqueFieldCapReached
} from "../../services/blessings"
import { DungeonPMDO } from "../../types/enum/Dungeon"
import { EffectEnum } from "../../types/enum/Effect"
import {
  BattleResult,
  GameMode,
  GamePhaseState,
  JUGGERNAUT_BASE_HP_BONUS,
  JuggernautFeedStats,
  JuggernautStatFlatAmount,
  PokemonActionState,
  Rarity,
  Stat,
  Team
} from "../../types/enum/Game"
import {
  ConsumableItems,
  CraftableItemsNoScarves,
  CraftableNoStonesOrScarves,
  Dishes,
  Item,
  ItemComponents,
  ItemComponentsNoFossilOrScarf,
  ItemComponentsNoScarf,
  ArtificialItems,
  Berries,
  ItemRecipe,
  ItemsSoldAtTown,
  Mulches,
  Scarves,
  Seeds,
  ShinyItems,
  SpecialItems,
  Sweets,
  SynergyGems,
  SynergyGivenByGem,
  SynergyGivenByItem,
  SynergyStones,
  TMs,
  Tools,
  UnholdableItems
} from "../../types/enum/Item"
import {
  Passive,
  URSHIFU_RAPID_TRAINING_SPEED,
  URSHIFU_SINGLE_TRAINING_CRIT_POWER
} from "../../types/enum/Passive"
import {
  Pkm,
  PkmFamily,
  PkmIndex,
  PkmRegionalVariants,
  Unowns,
  UnownsForScribble
} from "../../types/enum/Pokemon"
import { PrismaticQuest } from "../../types/enum/PrismaticQuest"
import { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { Synergy } from "../../types/enum/Synergy"
import { TownEncounters } from "../../types/enum/TownEncounter"
import { WandererBehavior, WandererType } from "../../types/enum/Wanderer"
import type { IDetailledPokemon } from "../../types/models/bot-v2"
import type { DisplayText } from "../../types/strings/DisplayText"
import { isIn, removeInArray } from "../../utils/array"
import { canEatMoreDishes } from "../../utils/dishes"
import { getAvatarString } from "../../utils/avatar"
import {
  getFirstAvailablePositionInBench,
  getFirstAvailablePositionOnBoard,
  getFreeSpaceOnBench,
  isFrozenTideGuardian,
  isOnBench,
  isOnBenchOutsideTideGuardianSlot,
  isPositionEmpty,
  isTideGuardianSlot,
  isTideGuardianSlotUnlocked,
  wouldSeatBoardUnitAsTideGuardian,
  getBenchSize
} from "../../utils/board"
import { repeat } from "../../utils/function"
import { logger } from "../../utils/logger"
import { max } from "../../utils/number"
import { healPlayerLife } from "../../utils/player-life"
import {
  chance,
  pickNRandomIn,
  pickRandomIn,
  randomBetween,
  simpleHashSeededCoinFlip
} from "../../utils/random"
import { resetArraySchema, schemaValues } from "../../utils/schemas"
import { ExpTable, XP_PER_PURCHASE } from "../../config/game/experience"
import {
  GUIDE_INFINITE_GOLD,
  GUIDE_CAROUSEL_OUTRO_DURATION,
  GUIDE_PICK_OUTRO_DURATION,
  isProtectedFromSelling
} from "../../core/guide/guide-lesson"
import {
  getGuideAllowedCrafts,
  getGuideAllowedItems,
  getGuideBuyableUnits,
  getGuideItemTarget,
  isGuideActionAllowed,
  isGuideWaitingOnPlayer,
  updateGuideProgress
} from "../../core/guide/guide-progress"
import { isGuideWildStage } from "../../core/guide/guide-opponents"
import { isCrystalGuardian } from "../../core/crystal-guardian"
import { canCrystallise } from "../../core/crystallisation"
import {
  getGuideCarouselTarget,
  getGuideForcedPickItem,
  getGuideLesson,
  getGuideRipeBerries,
  getGuideStartingLevel,
  getGuideStageRewards,
  getGuideXpPurchases,
  getPveStage,
  isPveStage
} from "../../core/guide/guide-stage"
import { resolvePveStage } from "../../models/pve-stages"
import { getWeather } from "../../utils/weather"
import type GameRoom from "../game-room"
import type GameState from "../states/game-state"
import {
  resetFossilShopWeight,
  onFossilUnlockHarvest,
  onFossilUnlockCombatEnd,
  onFossilUnlockCombatStart,
  onFossilUnlockReroll,
  onFossilUnlockRoundStart
} from "../../services/fossil-unlocks"

const DOUBLE_UP_REINFORCEMENT_PORTAL_OPEN_AT = 500
const DOUBLE_UP_REINFORCEMENT_SEND_AT = 3000
const DOUBLE_UP_REINFORCEMENT_VIEW_SWITCH_DELAY = 650
const DOUBLE_UP_REINFORCEMENT_LANDING_DELAY = 1200

export class OnBuyPokemonCommand extends Command<
  GameRoom,
  {
    playerId: string
    index: number
  }
> {
  execute({ playerId, index }) {
    if (
      playerId === undefined ||
      index === undefined ||
      !this.state.players.has(playerId)
    )
      return
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return
    if (isBlessingChoicePending(player.choices)) return
    // the bench stays free until the Mystery Box opens after the first portal
    if (
      this.state.specialGameRule === SpecialGameRule.MISFITS &&
      this.state.stageLevel === 0
    ) {
      return
    }

    // BAZAAR: this slot holds a purchasable item offer instead of a Pokémon
    const bazaarSlot = player.bazaarShop ? player.bazaarSlots[index] : ""
    if (bazaarSlot) {
      const offer = JSON.parse(bazaarSlot) as {
        item: string
        price: number
        category: string
      }
      const needsBench = bazaarOfferNeedsBench(offer.category)
      const canBuy =
        player.money >= offer.price &&
        (!needsBench || getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) > 0)
      if (!canBuy) return
      player.money -= offer.price
      grantBazaarOffer(offer, player, this.state)
      // one purchase per bazaar: advance to a regular shop and spend the bazaar's
      // free reroll, same as picking from an unown shop
      this.state.shop.assignShop(player, true, this.state)
      if (player.shopFreeRolls > 0) player.shopFreeRolls -= 1
      this.room.checkEvolutionsAfterPokemonAcquired(playerId)
      return
    }

    const name = player.shop[index]

    const buyable = getGuideBuyableUnits(this.state)
    if (buyable && !buyable.includes(name)) {
      // the shop still draws normally, but only the lesson's units are live
      return
    }
    if (!name || name === Pkm.DEFAULT) return

    let pokemon = PokemonFactory.createPokemonFromName(name, player)

    if (
      this.state.specialGameRule === SpecialGameRule.EVOLUTION_LAB &&
      pokemon.hasEvolution
    ) {
      // keep Bergmite as 1-star once its evolution is on board, so it can still
      // be carried by Avalugg / Hisui Avalugg
      const keepBergmite =
        name === Pkm.BERGMITE &&
        schemaValues(player.board).some(
          (p) => p.name === Pkm.AVALUGG || p.name === Pkm.HISUI_AVALUGG
        )
      if (!keepBergmite) {
        const evolutionName = EvolutionManager.getEvolution(
          pokemon,
          player,
          this.state.stageLevel
        )
        pokemon = PokemonFactory.createPokemonFromName(evolutionName, player)
      }
    }

    if (
      this.state.specialGameRule === SpecialGameRule.JUGGERNAUT &&
      player.firstPartner &&
      PkmFamily[name] === PkmFamily[player.firstPartner]
    ) {
      // remember which stat this copy feeds (its shop color)
      pokemon.juggernautStat = player.shopJuggernautStats[index] ?? ""
      // Unique/Legendary copies are feed-only: null their combat stats
      const rarity = getPokemonData(name).rarity
      if (rarity === Rarity.UNIQUE || rarity === Rarity.LEGENDARY) {
        pokemon.atk = 0
        pokemon.def = 0
        pokemon.speDef = 0
        pokemon.ap = -100
      }
    }
    const isEvolution =
      pokemon.evolutionRule &&
      pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
      EvolutionManager.canEvolveIfGettingOne(pokemon, player)

    const isAllFoursFreeBuy =
      player.allFoursFreeBuyPending &&
      getPokemonData(name).rarity === Rarity.EPIC
    const cost = isAllFoursFreeBuy
      ? 0
      : getBuyPrice(name, this.state.specialGameRule, player)
    const freeSpaceOnBench = getFreeSpaceOnBench(player.board, getBenchSize(player.blessings))
    const hasSpaceOnBench = freeSpaceOnBench > 0 || isEvolution

    const canBuy = player.money >= cost && hasSpaceOnBench
    if (!canBuy) return

    player.money -= cost
    player.boughtPokemonThisRound = true
    advanceWonderMail(player, WonderMailAction.BUY)
    resetFossilShopWeight(player, name)
    if (isAllFoursFreeBuy) player.allFoursFreeBuyPending = false

    /* HYPER_HYPER_ROLL mints the 3-star outright: the 8 extra copies are never
       taken from the shared pool, so the lobby's common lines are untouched */
    if (
      player.hyperHyperRollPending &&
      getPokemonData(name).rarity === Rarity.COMMON
    ) {
      const secondStage = EvolutionManager.getEvolution(
        pokemon,
        player,
        this.state.stageLevel
      )
      if (secondStage !== pokemon.name) {
        const secondStagePokemon = PokemonFactory.createPokemonFromName(
          secondStage,
          player
        )
        const thirdStage = EvolutionManager.getEvolution(
          secondStagePokemon,
          player,
          this.state.stageLevel
        )
        if (thirdStage !== secondStage) {
          player.hyperHyperRollPending = false
          pokemon = PokemonFactory.createPokemonFromName(thirdStage, player)
        }
      }
    }

    const x = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
    pokemon.positionX = x !== null ? x : -1
    pokemon.positionY = 0
    player.addWishSynergies([pokemon])
    player.board.set(pokemon.id, pokemon)
    pokemon.onAcquired(player)

    if (
      pokemon.passive === Passive.UNOWN &&
      (player.effects.has(EffectEnum.TRANSCENDENCE) ||
        player.shopsSinceLastUnownShop === 0) &&
      player.shopFreeRolls > 0 &&
      player.shop.every((p) => Unowns.includes(p) || p === Pkm.DEFAULT)
    ) {
      // reset shop after picking in a unown shop
      this.state.shop.assignShop(player, true, this.state)
      player.shopFreeRolls -= 1
    } else {
      player.shop[index] = Pkm.DEFAULT
      if (player.shopJuggernautStats.length > index) {
        player.shopJuggernautStats[index] = ""
      }
    }

    this.room.checkEvolutionsAfterPokemonAcquired(playerId)
  }
}

export class OnRemoveFromShopCommand extends Command<
  GameRoom,
  {
    playerId: string
    index: number
  }
> {
  execute({ playerId, index }) {
    if (
      playerId === undefined ||
      index === undefined ||
      !this.state.players.has(playerId)
    )
      return
    /* A guide deals its own shop, so discarding a slot throws away a unit the
       lesson put there and cannot put back. */
    if (getGuideLesson(this.state)) return
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return

    // BAZAAR item slot: no Pokémon underneath, just clear the offer
    if (player.bazaarShop && player.bazaarSlots[index]) {
      player.bazaarSlots[index] = ""
      player.shop[index] = Pkm.DEFAULT
      player.shopLocked = true
      return
    }

    const name = player.shop[index]
    if (!name || name === Pkm.DEFAULT) return

    const cost = getBuyPrice(name, this.state.specialGameRule, player)
    if (player.money >= cost) {
      player.shop[index] = Pkm.DEFAULT
      player.shopLocked = true
      this.state.shop.releasePokemon(name, player, this.state)
    }
  }
}

export class OnPokemonCatchCommand extends Command<
  GameRoom,
  {
    client: Client
    playerId: string
    id: string
  }
> {
  async execute({ client, playerId, id }) {
    if (playerId === undefined || !this.state.players.has(playerId)) return
    const player = this.state.players.get(playerId)
    const wanderer = player?.wanderers.get(id)

    if (!player || !player.alive || !wanderer) return
    if (wanderer.type === WandererType.GUILD_REWARD) {
      claimGuildReward(player, this.state)
      player.boardSize = this.room.getTeamSize(player.board, player.blessings)
      return
    }
    player.wanderers.delete(id)

    if (wanderer.type === WandererType.UNOWN) {
      if (client.auth) {
        const { uid } = client.auth
        catchUnownWanderer(uid, wanderer.pkm, wanderer.shiny)
          .then((result) => {
            if (result && !result.card.new) {
              client.send(Transfer.UNOWN_DUPLICATE_TICKETS, {
                id: wanderer.id,
                tickets: UNOWN_DUPLICATE_CATCH_TICKETS
              })
            }
          })
          .catch((error) =>
            logger.error("Error catching Unown wanderer", error)
          )
      }
    } else if (wanderer.type === WandererType.CATCHABLE) {
      const pokemon = PokemonFactory.createPokemonFromName(wanderer.pkm, player)
      const freeSpaceOnBench = getFreeSpaceOnBench(player.board, getBenchSize(player.blessings))
      const hasSpaceOnBench =
        freeSpaceOnBench > 0 ||
        (pokemon.evolutionRule &&
          pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
          EvolutionManager.canEvolveIfGettingOne(pokemon, player))

      if (hasSpaceOnBench) {
        const x = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
        pokemon.positionX = x !== null ? x : -1
        pokemon.positionY = 0
        player.board.set(pokemon.id, pokemon)
        pokemon.onAcquired(player)
        this.room.checkEvolutionsAfterPokemonAcquired(playerId)
      }
    } else if (wanderer.type === WandererType.OUTLAW) {
      if (wanderer.pkm === Pkm.TOGEPI_MAFIA) {
        // give additonally a random egg when Mafia Togepi pogchamp
        giveRandomEgg(player, false, this.state)
      }
      player.addMoney(OUTLAW_GOLD_REWARD, true, null)
      removeInArray(player.items, Item.WANTED_NOTICE)
    } else if (wanderer.type === WandererType.HALLOWEEN_GHOST) {
      player.addMoney(HALLOWEEN_GHOST_GOLD_REWARD, true, null)
    }
  }
}

// the receiver's updateSynergies adds back the ones their own Wishes grant
function stripWishGrantedTypes(pokemon: Pokemon) {
  const nativeTypes = getPokemonData(pokemon.name).types
  WISH_GRANTED_FAMILY_SYNERGIES.forEach(({ family, synergy }) => {
    if (PkmFamily[pokemon.name] !== family) return
    if (nativeTypes.includes(synergy)) return
    pokemon.types.delete(synergy)
  })
  WISH_SWAPPED_FORM_SYNERGIES.forEach(({ form, lost, gained }) => {
    if (pokemon.name !== form) return
    pokemon.types.delete(gained)
    pokemon.types.add(lost)
  })
  pokemon.types.delete(Synergy.PRODIGY)
}

function applyWonderTrade(
  sent: Pokemon,
  sender: Player,
  partner: Player,
  state: GameState
): Pokemon {
  if (!sender.blessings.includes(Blessing.WONDER_TRADE)) return sent
  const traded = createWonderTradePokemon(sent, partner)
  if (!traded) return sent
  state.shop.releasePokemon(sent.name, sender, state)
  return traded
}

function applyLeaveForGoodEvolution(
  arrival: Pokemon,
  sender: Player,
  partner: Player,
  state: GameState
) {
  if (
    !sender.blessings.includes(Blessing.LEAVE_FOR_GOOD) ||
    sender.leaveForGoodEvolutionUsed ||
    !LEAVE_FOR_GOOD_RARITIES.includes(arrival.rarity) ||
    arrival.stars !== 1 ||
    !arrival.hasEvolution ||
    isJuggernautChampionCopy(arrival, partner)
  )
    return
  if (EvolutionManager.evolveOneStep(arrival, partner, state)) {
    sender.leaveForGoodEvolutionUsed = true
  }
}

// Rotom's catalog or Charcadet's armor is no use without its Pokémon
function moveItemsTiedToUnique(
  unique: Pokemon,
  sender: Player,
  partner: Player
) {
  const itemsBefore = [...sender.items]
  unique.afterSell(sender)
  const itemsLeft = [...sender.items]
  itemsBefore.forEach((item) => {
    const index = itemsLeft.indexOf(item)
    if (index >= 0) itemsLeft.splice(index, 1)
    else partner.items.push(item)
  })
}

function sendPokemonToPartner(
  state: GameState,
  room: GameRoom,
  sender: Player,
  pokemon: Pokemon,
  item: Item
) {
  if (state.finale) return
  const partner = state.players.get(sender.doubleUpPartnerId)
  if (!partner || !partner.alive) return
  if (
    sender.blessings?.includes(Blessing.COLONY) &&
    PkmFamily[pokemon.name] === Pkm.SCATTERBUG
  )
    return

  // Consume the Prison Bottle and start cooldown
  removeInArray(sender.items, item)
  sender.doubleUpSendCooldown = getPrisonBottleCooldown(
    pokemon.rarity,
    sender.blessings
  )

  // Remove from sender's board
  sender.board.delete(pokemon.id)
  sender.updateSynergies()
  if (pokemon.awakeningRock !== "") sender.updateWeatherRocks()
  sender.boardSize = room.getTeamSize(sender.board, sender.blessings)

  // Place Pokemon on partner's bench
  room.clock.setTimeout(() => {
    const freeX = getFirstAvailablePositionInBench(partner.board, getBenchSize(partner.blessings))
    if (freeX === null) {
      // Partner bench full — return to sender and refund bottle
      const senderX = getFirstAvailablePositionInBench(sender.board, getBenchSize(sender.blessings))
      if (senderX !== null) {
        pokemon.positionX = senderX
        pokemon.positionY = 0
        sender.board.set(pokemon.id, pokemon)
        sender.updateSynergies()
        if (pokemon.awakeningRock !== "") sender.updateWeatherRocks()
        sender.items.push(Item.PRISON_BOTTLE)
        sender.doubleUpSendCooldown = 0
      }
      return
    }
    // success: remove items
    const itemsToReturn = schemaValues(pokemon.items)
    pokemon.removeItems(itemsToReturn, sender)
    itemsToReturn.forEach((item) => {
      sender.items.push(item)
    })
    sender.updateSynergies()

    stripWishGrantedTypes(pokemon)
    if (pokemon.rarity === Rarity.UNIQUE) {
      moveItemsTiedToUnique(pokemon, sender, partner)
    }
    const arrival = applyWonderTrade(pokemon, sender, partner, state)
    if (sender.blessings.includes(Blessing.HEALTHY_START)) {
      arrival.addMaxHP(HEALTHY_START_MAX_HP)
    }
    arrival.positionX = freeX
    arrival.positionY = 0
    partner.board.set(arrival.id, arrival)
    // A Prison Bottle transfer is an acquisition for the receiving player too.
    // Keep it on the same lifecycle as shop/pick rewards before resolving merges.
    // Cosmoem's own hook takes back the HP that evolving gave it
    if (arrival.name !== Pkm.COSMOEM) arrival.onAcquired(partner)
    applyLeaveForGoodEvolution(arrival, sender, partner, state)
    if (hasHoopasHelp(sender.blessings)) {
      sender.addBlessingGold(HOOPAS_HELP_GOLD_PER_SEND)
    }
    if (partner.blessings.includes(Blessing.LEAVE_FOR_GOOD)) {
      partner.addExperience(LEAVE_FOR_GOOD_XP)
    }
    partner.updateSynergies()
    partner.boardSize = room.getTeamSize(partner.board, partner.blessings)
    room.checkEvolutionsAfterPokemonAcquired(partner.id)
  }, 500)
}

function offerTradeItem(state: GameState, player: Player, item: Item) {
  if (state.finale) return false
  if (!canOfferForTrade(state, player, item)) return false
  const croagunk = [...player.wanderers.values()].find(
    (w) => w.type === WandererType.CROAGUNK_TRADE
  )
  if (!croagunk) return false
  // If already offered, refund previous item before accepting new one
  if (player.doubleUpTradeOffer) {
    player.items.push(player.doubleUpTradeOffer as Item)
    player.doubleUpTradeOffer = ""
    croagunk.data = ""
  }
  removeInArray(player.items, item)
  player.doubleUpTradeOffer = item
  croagunk.data = item
  const partner = state.players.get(player.doubleUpPartnerId)
  if (!partner?.alive || !partner.doubleUpTradeOffer) return true
  // Both offered — check compatibility before swapping
  const partnerItem = partner.doubleUpTradeOffer as Item
  if (!areTradeOffersCompatible(state, player, item, partnerItem)) {
    // Mismatch — refund both, clear visuals
    player.items.push(item)
    player.doubleUpTradeOffer = ""
    croagunk.data = ""
    partner.items.push(partnerItem)
    partner.doubleUpTradeOffer = ""
    const partnerCroagunk = [...partner.wanderers.values()].find(
      (w) => w.type === WandererType.CROAGUNK_TRADE
    )
    if (partnerCroagunk) partnerCroagunk.data = ""
    return false
  }
  // Compatible — execute swap
  player.items.push(partnerItem)
  partner.items.push(item)
  if (isIn(SynergyGems, item)) {
    moveSynergyOfTradedGem(player, partner, item)
    moveSynergyOfTradedGem(partner, player, partnerItem)
    player.updateSynergies()
    partner.updateSynergies()
  }
  player.doubleUpTradeOffer = ""
  partner.doubleUpTradeOffer = ""
  croagunk.data = ""
  const partnerCroagunk = [...partner.wanderers.values()].find(
    (w) => w.type === WandererType.CROAGUNK_TRADE
  )
  if (partnerCroagunk) partnerCroagunk.data = ""
  return true
}
export class OnCancelTradeOfferCommand extends Command<
  GameRoom,
  { playerId: string }
> {
  execute({ playerId }) {
    const player = this.state.players.get(playerId)
    if (!player?.doubleUpTradeOffer) return
    const croagunk = [...player.wanderers.values()].find(
      (w) => w.type === WandererType.CROAGUNK_TRADE
    )
    player.items.push(player.doubleUpTradeOffer as Item)
    player.doubleUpTradeOffer = ""
    if (croagunk) croagunk.data = ""
  }
}

function getFinalePartner(
  room: GameRoom,
  player: Player | undefined
): Player | null {
  const state = room.state
  if (!player || state.gameMode !== GameMode.DOUBLE_UP) return null
  if (!state.gameFinished || state.finale || room.finalePlayed) return null
  // the next tournament round waits on this room
  if (room.metadata?.tournamentId) return null
  const partner = state.players.get(player.doubleUpPartnerId)
  if (!partner) return null
  // rank, not alive: a double KO team wins while already out
  const bothWon = [player, partner].every(
    (p) => p.rank === 1 && !p.hasLeftGame
  )
  return bothWon ? partner : null
}

// accepting is the partner sending a request too
export class OnFinaleRequestCommand extends Command<
  GameRoom,
  { playerId: string }
> {
  execute({ playerId }) {
    const player = this.state.players.get(playerId)
    const partner = getFinalePartner(this.room, player)
    const requesterClient = this.room.clients.find(
      (cli) => cli.auth?.uid === playerId
    )
    const partnerClient = partner
      ? this.room.clients.find((cli) => cli.auth?.uid === partner.id)
      : undefined
    if (!player || !partner || (!partner.isBot && !partnerClient)) {
      requesterClient?.send(Transfer.FINALE_DECLINED)
      return
    }
    if (partner.isBot || this.room.finaleRequesterIds.has(partner.id)) {
      this.startFinale([player, partner])
      return
    }
    if (this.room.finaleRequesterIds.has(playerId)) return
    this.room.finaleRequesterIds.add(playerId)
    partnerClient?.send(Transfer.FINALE_PROPOSAL, { playerId })
    this.room.scheduleGameEndDisposal()
  }

  startFinale(finalists: Player[]) {
    this.room.finaleRequesterIds.clear()
    this.room.cancelGameEndDisposal()
    this.room.finalePlayed = true
    this.state.finale = true
    this.state.hasMirrorWorld = false
    this.state.gameFinished = false
    finalists.forEach((player) => {
      this.room.finaleLifeByPlayerId.set(player.id, player.life)
      if (!player.alive) {
        this.room.finaleRevivedIds.add(player.id)
        player.alive = true
        if (!player.isBot) {
          spawnPlayerAvatar(this.state, player.id)
          this.state.shop.assignShop(player, false, this.state)
        }
      }
      if (player.doubleUpTradeOffer) {
        player.items.push(player.doubleUpTradeOffer as Item)
        player.doubleUpTradeOffer = ""
      }
      const croagunk = [...player.wanderers.values()].find(
        (w) => w.type === WandererType.CROAGUNK_TRADE
      )
      if (croagunk) player.wanderers.delete(croagunk.id)
      const tinkaton = getTinkaton(player)
      if (tinkaton) player.wanderers.delete(tinkaton.id)
      // the game ended into a picking phase that dealt this stage's choices again
      ;[...player.choices].forEach((choice) =>
        removeInArray(player.choices, choice)
      )
    })
    this.state.phase = GamePhaseState.PICK
    this.state.time =
      (StageDuration[this.state.stageLevel] ?? StageDuration.DEFAULT) * 1000
    this.state.roundTime = Math.round(this.state.time / 1000)
    this.state.updatePhaseNeeded = false
    anchorPlayerAvatars(this.state)
    this.room.broadcast(Transfer.FINALE_START, {
      playerIds: finalists.map((p) => p.id)
    })
  }
}

export class OnFinaleDeclineCommand extends Command<
  GameRoom,
  { playerId: string }
> {
  execute({ playerId }) {
    const player = this.state.players.get(playerId)
    if (!player) return
    const requesterId = player.doubleUpPartnerId
    if (!this.room.finaleRequesterIds.delete(requesterId)) return
    this.room.clients
      .find((cli) => cli.auth?.uid === requesterId)
      ?.send(Transfer.FINALE_DECLINED)
  }
}

export class OnDragDropPokemonCommand extends Command<
  GameRoom,
  {
    client: IClient
    detail: IDragDropMessage
  }
> {
  execute({ client, detail }) {
    const commands = []
    let success = false
    let dittoReplaced = false
    const message = {
      updateBoard: true,
      updateItems: true
    }
    const playerId = client.auth.uid
    const player = this.state.players.get(playerId)

    if (player && player.alive) {
      message.updateItems = false
      const pokemon = player.board.get(detail.id)
      const { x, y } = detail

      const isOpenTideGuardianSlot =
        isTideGuardianSlot(x, y) &&
        isTideGuardianSlotUnlocked(player.synergies)
      // from fight start the chair is fixed, so the guardian cannot be picked
      // after seeing the opponent's board; it stays fixed through the carousel
      const touchesChairOutsidePreparation =
        this.state.phase !== GamePhaseState.PICK &&
        (isTideGuardianSlot(x, y) ||
          (pokemon !== undefined &&
            isTideGuardianSlot(pokemon.positionX, pokemon.positionY)))
      if (pokemon && touchesChairOutsidePreparation) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: "preparation_phase_only" satisfies DisplayText,
          pokemonId: pokemon.id
        })
        return
      }
      if (
        pokemon &&
        x != null &&
        y != null &&
        isTideGuardianSlotUnlocked(player.synergies) &&
        wouldSeatBoardUnitAsTideGuardian(pokemon, x, y, player.board)
      ) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: "from_bench_only" satisfies DisplayText,
          pokemonId: pokemon.id
        })
        return
      }
      if (
        pokemon &&
        !isFrozenTideGuardian(pokemon, player.synergies) &&
        x != null &&
        y != null &&
        !wouldSeatBoardUnitAsTideGuardian(pokemon, x, y, player.board) &&
        x >= 0 &&
        (x < (y === 0 ? getBenchSize(player.blessings) : BOARD_WIDTH) ||
          isOpenTideGuardianSlot) &&
        y >= 0 &&
        y < BOARD_SIDE_HEIGHT
      ) {
        const dropOnBench = y == 0
        const dropFromBench = isOnBench(pokemon)

        if (
          pokemon.name === Pkm.DITTO &&
          dropFromBench &&
          !isPositionEmpty(x, y, player.board) &&
          !(this.state.phase === GamePhaseState.FIGHT && y > 0)
        ) {
          const pokemonToClone = player.getPokemonAt(x, y)
          if (pokemonToClone && pokemonToClone.canBeCloned) {
            dittoReplaced = true
            player.gameStats.dittosUsed += 1
            let pkm = getPokemonBaseline(pokemonToClone.name)
            if (PkmsWithAltForms.includes(pkm)) {
              pkm = getAltFormForPlayer(pkm, player)
            }
            const replaceDitto = PokemonFactory.createPokemonFromName(
              pkm,
              player
            )
            // cloned copy keeps its stat; cloning the champion rolls a random one
            replaceDitto.juggernautStat = pokemonToClone.juggernautStat
            if (
              this.state.specialGameRule === SpecialGameRule.JUGGERNAUT &&
              player.firstPartner &&
              PkmFamily[replaceDitto.name] === PkmFamily[player.firstPartner] &&
              !replaceDitto.juggernautStat
            ) {
              replaceDitto.juggernautStat = pickRandomIn(JuggernautFeedStats)
            }
            // Unique/Legendary feed-copies are feed-only: null combat stats
            const dittoRarity = getPokemonData(replaceDitto.name).rarity
            if (
              replaceDitto.juggernautStat !== "" &&
              (dittoRarity === Rarity.UNIQUE ||
                dittoRarity === Rarity.LEGENDARY)
            ) {
              replaceDitto.atk = 0
              replaceDitto.def = 0
              replaceDitto.speDef = 0
              replaceDitto.ap = -100
            }
            replaceDitto.onAcquired(player)
            pokemon.items.forEach((item) => {
              player.items.push(item)
            })
            player.board.delete(detail.id)
            const position = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
            if (position !== null) {
              replaceDitto.positionX = position
              replaceDitto.positionY = 0
              player.board.set(replaceDitto.id, replaceDitto)
              success = true
              message.updateBoard = false
            }
          } else if (dropOnBench) {
            success = this.swapPokemonPositions(player, pokemon, x, y)
          }
        } else if (
          pokemon.name === Pkm.MELTAN &&
          player.getPokemonAt(x, y)?.name === Pkm.MELMETAL
        ) {
          // Meltan can merge with Melmetal
          const melmetal = player.getPokemonAt(x, y)!
          melmetal.addMaxHP(50)
          melmetal.addAttack(5)
          pokemon.items.forEach((item) => {
            player.items.push(item)
          })
          player.board.delete(pokemon.id)
          success = true
        } else if (
          this.state.specialGameRule === SpecialGameRule.JUGGERNAUT &&
          player.firstPartner &&
          pokemon.juggernautStat !== "" && // dragged is a feed copy (has a color)
          player.getPokemonAt(x, y) != null &&
          PkmFamily[player.getPokemonAt(x, y)!.name] ===
            PkmFamily[player.firstPartner] &&
          player.getPokemonAt(x, y)!.juggernautStat === "" // target is the champion
        ) {
          // feed a copy: every feed grants HP, its color adds a stat (green = bigger HP)
          const champion = player.getPokemonAt(x, y)!
          const feedStat = (pokemon.juggernautStat as Stat) || Stat.HP
          if (feedStat !== Stat.HP) {
            champion.addMaxHP(JUGGERNAUT_BASE_HP_BONUS)
          }
          champion.applyStat(feedStat, JuggernautStatFlatAmount[feedStat] ?? 0)
          pokemon.items.forEach((item) => {
            if (!SpecialItems.includes(item)) player.items.push(item)
          })
          player.board.delete(pokemon.id)
          // clean up any pillar the fed copy left behind (Timburr line)
          player.updatePillars()
          success = true
        } else if (dropOnBench && dropFromBench) {
          // Drag and drop pokemons through bench has no limitation
          success = this.swapPokemonPositions(player, pokemon, x, y)
        } else if (this.state.phase == GamePhaseState.PICK) {
          // On pick, allow to drop on / from board
          const target = player.getPokemonAt(x, y)

          if (dropOnBench) {
            if (
              pokemon.canBeBenched &&
              (!target ||
                (target.canBePlaced &&
                  !isPokemonManifestationLocked(player, target.id) &&
                  !isUniqueFieldCapReached(player, target, pokemon) &&
                  this.room.hasTeamRoomFor(player, target, pokemon)))
            ) {
              // From board to bench (bench to bench is already handled)
              success = this.swapPokemonPositions(player, pokemon, x, y)
            }
          } else if (
            pokemon.canBePlaced &&
            !isPokemonManifestationLocked(player, pokemon.id) &&
            !isUniqueFieldCapReached(player, pokemon, target ?? undefined) &&
            (!target || target.canBeBenched) &&
            (!dropFromBench ||
              this.room.hasTeamRoomFor(player, pokemon, target ?? undefined))
          ) {
            success = this.swapPokemonPositions(player, pokemon, x, y)
          }
        }
      }

      if (!success && client.send) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
      }
      if (dittoReplaced) {
        this.room.checkEvolutionsAfterPokemonAcquired(playerId)
      }

      if (success) {
        player.updateSynergies()
        checkRainbowHourReward(player)
        checkConvergentParadoxRewards(player)
        player.boardSize = this.room.getTeamSize(player.board, player.blessings)
      }
    }
    if (commands.length > 0) {
      return commands
    }
  }

  swapPokemonPositions(
    player: Player,
    pokemon: Pokemon,
    x: number,
    y: number
  ): boolean {
    const pokemonToSwap = player.getPokemonAt(x, y)
    const lockedActions = [
      PokemonActionState.EXPLORING,
      PokemonActionState.DIGGING
    ]
    if (
      lockedActions.includes(pokemon.action) ||
      (pokemonToSwap != null && lockedActions.includes(pokemonToSwap.action))
    ) {
      return false
    }
    if (pokemonToSwap) {
      const oldX = pokemonToSwap.positionX
      const oldY = pokemonToSwap.positionY
      pokemonToSwap.positionX = pokemon.positionX
      pokemonToSwap.positionY = pokemon.positionY
      onPokemonChangePosition({
        pokemon: pokemonToSwap,
        newX: pokemon.positionX,
        newY: pokemon.positionY,
        oldX,
        oldY,
        player,
        state: this.state,
        room: this.room
      })
    }
    const oldX = pokemon.positionX
    const oldY = pokemon.positionY
    pokemon.positionX = x
    pokemon.positionY = y
    onPokemonChangePosition({
      pokemon,
      newX: x,
      newY: y,
      oldX,
      oldY,
      player,
      state: this.state,
      room: this.room
    })
    return true
  }
}

export class OnSwitchBenchAndBoardCommand extends Command<
  GameRoom,
  {
    client: Client
    pokemonId: string
  }
> {
  execute({ client, pokemonId }) {
    const playerId = client.auth.uid
    const player = this.room.state.players.get(playerId)
    if (!player || !player.alive) return

    const pokemon = player.board.get(pokemonId)
    if (!pokemon) return

    if (this.state.phase !== GamePhaseState.PICK) return // can't switch pokemons if not in pick phase
    if (isFrozenTideGuardian(pokemon, player.synergies)) return

    if (pokemon.positionY === 0) {
      // pokemon is on bench, switch to board
      const destination = getFirstAvailablePositionOnBoard(
        player.board,
        pokemon.range
      )
      if (
        pokemon.canBePlaced &&
        !isPokemonManifestationLocked(player, pokemon.id) &&
        !isUniqueFieldCapReached(player, pokemon) &&
        destination &&
        this.room.hasTeamRoomFor(player, pokemon)
      ) {
        const [x, y] = destination
        const oldX = pokemon.positionX
        const oldY = pokemon.positionY
        pokemon.positionX = x
        pokemon.positionY = y
        onPokemonChangePosition({
          pokemon,
          newX: x,
          newY: y,
          oldX,
          oldY,
          player,
          state: this.state,
          room: this.room
        })
        checkRainbowHourReward(player)
        checkConvergentParadoxRewards(player)
      }
    } else {
      // pokemon is on board, switch to bench
      const x = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
      if (x !== null && pokemon.canBeBenched) {
        const oldX = pokemon.positionX
        const oldY = pokemon.positionY
        pokemon.positionX = x
        pokemon.positionY = 0
        onPokemonChangePosition({
          pokemon,
          newX: x,
          newY: 0,
          oldX: oldX,
          oldY: oldY,
          player,
          state: this.state,
          room: this.room
        })
      }
    }

    player.updateSynergies()
    player.boardSize = this.room.getTeamSize(player.board, player.blessings)
  }
}

export class OnDragDropCombineCommand extends Command<
  GameRoom,
  {
    client: Client
    detail: IDragDropCombineMessage
  }
> {
  execute({ client, detail }) {
    const playerId = client.auth.uid
    const message = {
      updateBoard: true,
      updateItems: true
    }
    const player = this.state.players.get(playerId)

    if (!player || !player.alive) return

    message.updateBoard = false
    message.updateItems = true

    const itemA = detail.itemA
    const itemB = detail.itemB

    //verify player has both items
    if (!player.items.includes(itemA) || !player.items.includes(itemB)) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }
    // check for two if both items are same
    else if (itemA == itemB) {
      let count = 0
      player.items.forEach((item) => {
        if (item == itemA) {
          count++
        }
      })

      if (count < 2) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    }

    let result: Item | undefined = undefined

    if (itemA === Item.EXCHANGE_TICKET || itemB === Item.EXCHANGE_TICKET) {
      const exchangedItem = itemA === Item.EXCHANGE_TICKET ? itemB : itemA
      if (ItemComponentsNoScarf.includes(exchangedItem)) {
        result = pickRandomIn(
          ItemComponentsNoFossilOrScarf.filter((i) => i !== exchangedItem)
        )
      } else if (SynergyStones.includes(exchangedItem)) {
        result = pickRandomIn(SynergyStones.filter((i) => i !== exchangedItem))
      } else if (CraftableItemsNoScarves.includes(exchangedItem)) {
        result = pickRandomIn(
          CraftableNoStonesOrScarves.filter((i) => i !== exchangedItem)
        )
      } else {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    } else if (itemA === Item.DUBIOUS_DISC_BLESSING_ITEM || itemB === Item.DUBIOUS_DISC_BLESSING_ITEM) {
      const copiedItem = itemA === Item.DUBIOUS_DISC_BLESSING_ITEM ? itemB : itemA
      if (!isIn(ArtificialItems, copiedItem)) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      /* the copy is kept out of artificialItems, which is pruned when the
         ARTIFICIAL synergy drops, so it survives regardless of the level */
      removeInArray(player.items, Item.DUBIOUS_DISC_BLESSING_ITEM)
      player.items.push(copiedItem)
      player.updateSynergies()
      return
    } else if (itemA === Item.RECYCLE_TICKET || itemB === Item.RECYCLE_TICKET) {
      const recycledItem = itemA === Item.RECYCLE_TICKET ? itemB : itemA
      const recipe = ItemRecipe[recycledItem]
      if (!recipe) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      if (Scarves.includes(recycledItem)) {
        removeInArray(player.scarvesItems, recycledItem)
      }
      removeInArray(player.items, itemA)
      removeInArray(player.items, itemB)
      player.items.push(recipe[0])
      player.items.push(recipe[1])
      if (player.blessings?.includes(Blessing.WOBBUFFETS_GOLD_PRIZE)) {
        player.items.push(pickRandomIn(ItemComponents))
      }
      player.updateSynergies()
      return
    } else {
      // find recipe result
      const recipes = Object.entries(ItemRecipe) as [Item, Item[]][]
      for (const [key, value] of recipes) {
        if (
          (value[0] == itemA && value[1] == itemB) ||
          (value[0] == itemB && value[1] == itemA)
        ) {
          result = key
          break
        }
      }
    }

    if (!result) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    const allowedCrafts = getGuideAllowedCrafts(this.state)
    if (allowedCrafts && !allowedCrafts.includes(result)) {
      // the step names the items to build; anything else would burn components
      client.send(Transfer.GUIDE_WRONG_CRAFT, allowedCrafts)
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    {
      if (itemA === Item.SILK_SCARF || itemB === Item.SILK_SCARF) {
        player.scarvesItems.push(result)
      }

      player.items.push(result)
      removeInArray(player.items, itemA)
      removeInArray(player.items, itemB)
      grantRainbowHourEevee(player, result)
    }

    player.updateSynergies()
  }
}

export class OnDragDropItemCommand extends Command<
  GameRoom,
  {
    client: Client
    detail: IDragDropItemMessage
  }
> {
  execute({
    client,
    detail
  }: {
    client: Client
    detail: IDragDropItemMessage
  }) {
    const playerId = client.auth.uid
    const message = {
      updateBoard: true,
      updateItems: true
    }
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return

    message.updateBoard = false
    message.updateItems = true

    const { zone, index, id: item } = detail

    if (!player.items.includes(item)) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    let pokemon: Pokemon | undefined
    if (zone === "flower-pot-zone") {
      // a pot's flower may already be out fighting, so its loadout is locked for the round
      if (this.state.phase === GamePhaseState.FIGHT) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      const nbPots = getFlowerPotsUnlocked(player).length
      if (index >= nbPots) {
        // has not unlocked that flower pot yet
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      pokemon = player.flowerPots[index]
      if (!pokemon || !canItemGoOnFlowerPot(item)) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      if (item === Item.RICH_MULCH) {
        if (pokemon.evolution === Pkm.DEFAULT) {
          client.send(Transfer.DRAG_DROP_CANCEL, {
            ...message,
            text: "fully_grown" satisfies DisplayText,
            pokemonId: pokemon.id
          })
          return
        }
        // pots carry items, so skipping ahead to grow the strongest carrier first
        // would concentrate the item spike on it
        const earlierPotsFullyGrown = player.flowerPots
          .slice(0, index)
          .every((pot) => pot.evolution === Pkm.DEFAULT)
        if (!earlierPotsFullyGrown) {
          client.send(Transfer.DRAG_DROP_CANCEL, {
            ...message,
            text: "mulch_in_order" satisfies DisplayText,
            pokemonId: pokemon.id
          })
          return
        }
        const potEvolution = PokemonFactory.createPokemonFromName(
          pokemon.evolution,
          player
        )
        potEvolution.action = PokemonActionState.SLEEP
        // the pot is replaced by a brand new Pokemon, so any Amaze Mulch buffs
        // already spent on it and anything it holds have to be carried across by hand
        const potBaseline = PokemonFactory.createPokemonFromName(
          pokemon.name,
          player
        )
        potEvolution.addMaxHP(pokemon.hp - potBaseline.hp)
        potEvolution.ap += pokemon.ap - potBaseline.ap
        schemaValues(pokemon.items).forEach((heldItem) =>
          potEvolution.items.add(heldItem)
        )
        if (potEvolution.items.has(Item.SHINY_CHARM)) {
          potEvolution.shiny = true
        }
        player.flowerPots[index] = potEvolution
        if (
          potEvolution.evolution === Pkm.DEFAULT &&
          player.blessings?.includes(Blessing.AMAZING_GARDENING)
        ) {
          player.items.push(Item.AMAZE_MULCH)
        }
        const hasOricorio = schemaValues(player.board).some(
          (p) => p.passive === Passive.NECTAR
        )
        if (hasOricorio) {
          giveNectarsOfFullyGrownPots(player)
        }
        removeInArray(player.items, item)
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    } else if (zone === "berry-tree-zone") {
      const nbTrees = getSynergyTier(player.synergies, Synergy.GRASS)

      if (item === Item.RICH_MULCH && index < nbTrees) {
        player.berryTreesStages[index] = 3
        removeInArray(player.items, item)
      } else if (item === Item.AMAZE_MULCH && index < nbTrees) {
        player.berryTreesType[index] = pickRandomIn(
          GOLDEN_BERRY_TREE_TYPES.filter(
            (b) => player.berryTreesType.includes(b) === false
          )
        )
        player.berryTreesStages[index] = 3
        removeInArray(player.items, item)
      }
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    } else if (zone === "tide-guardian-zone") {
      if (!isTideGuardianSlotUnlocked(player.synergies)) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      pokemon = player.getPokemonAt(TIDE_GUARDIAN_SLOT_X, 0)
      if (pokemon && this.state.phase === GamePhaseState.FIGHT) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: "preparation_phase_only" satisfies DisplayText,
          pokemonId: pokemon.id
        })
        return
      }
    } else if (zone === "croagunk-trade-zone") {
      if (
        this.state.gameMode === GameMode.DOUBLE_UP &&
        this.state.phase === GamePhaseState.PICK
      ) {
        if (offerTradeItem(this.state, player, item)) {
          this.room.clients
            .filter((cli) =>
              [player.id, player.doubleUpPartnerId].includes(cli.auth?.uid)
            )
            .forEach((cli) => cli.send(Transfer.TRADE_OFFER_ACCEPTED))
        }
      } else {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    } else if (zone === "tinkaton-copy-zone") {
      if (this.state.phase === GamePhaseState.PICK) {
        sendItemCopyToPartner(this.state, player, item)
      }
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    } else {
      const x = index % BENCH_MAX_WIDTH
      const y = Math.floor(index / BENCH_MAX_WIDTH)
      pokemon = player.getPokemonAt(x, y)
    }

    if (!pokemon) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (pokemon.supportiveSoul || pokemon.truffleCottagePet) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (getGuideLesson(this.state)) {
      const guideItemTarget = getGuideItemTarget(this.state)
      const guideAllowedItems = getGuideAllowedItems(this.state)
      /* Equipping is locked like everything else in a guide: a step opens it by
         naming the body it teaches, and only then. A component dropped on a
         whim is a component the stage that spends it will not find. An empty
         list tells the player nothing equips here, the same way crafting does. */
      if (!guideItemTarget) {
        client.send(Transfer.GUIDE_WRONG_ITEM, [])
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      if (PkmFamily[pokemon.name] !== PkmFamily[guideItemTarget]) {
        client.send(Transfer.GUIDE_WRONG_TARGET, guideItemTarget)
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      if (guideAllowedItems && !guideAllowedItems.includes(item)) {
        client.send(Transfer.GUIDE_WRONG_ITEM, guideAllowedItems)
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    }

    if (item === Item.POKE_RADAR) {
      let requestSent = false
      if (
        this.state.gameMode === GameMode.DOUBLE_UP &&
        player.doubleUpPartnerId
      ) {
        const partner = this.state.players.get(player.doubleUpPartnerId)
        if (partner && partner.alive) {
          this.room.clients
            .filter((cli) => cli.auth?.uid === partner.id)
            .forEach((cli) =>
              cli.send(Transfer.SPEAKER_REQUEST, {
                playerId: player.id,
                pokemon: pokemon!.name
              })
            )
          requestSent = true
        }
      }
      client.send(
        Transfer.DRAG_DROP_CANCEL,
        requestSent
          ? {
              ...message,
              text: "request_sent" satisfies DisplayText,
              pokemonId: pokemon.id
            }
          : message
      )
      return
    }

    if (
      item === Item.LETTER &&
      isOnBenchOutsideTideGuardianSlot(pokemon) &&
      pokemon.types.has(Synergy.FLYING)
    ) {
      if (
        [PokemonActionState.EXPLORING, PokemonActionState.DIGGING].includes(
          pokemon.action
        )
      ) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      pokemon.action = PokemonActionState.EXPLORING

      const hasFasterDelivery = schemaValues(player.board).some(
        (p) => p.name === Pkm.PELIPPER
      )
      const baseDelay =
        pokemon.name === Pkm.GYARADOS
          ? 5
          : 2
      // Gyarados keeps its deliberately slow delivery despite being FLYING
      const returnDelay =
        player.blessings?.includes(Blessing.FAST_DELIVERY) &&
        pokemon.types.has(Synergy.FLYING) &&
        pokemon.name !== Pkm.GYARADOS
          ? FAST_DELIVERY_RETURN_DELAY
          : Math.max(1, baseDelay - (hasFasterDelivery ? 1 : 0))

      player.pokemonsExploring.push({
        pokemonId: pokemon.id,
        returnStage: this.state.stageLevel + returnDelay
      })
      removeInArray(player.items, item)
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (
      [PokemonActionState.EXPLORING, PokemonActionState.DIGGING].includes(
        pokemon.action
      )
    ) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    const megaForm = getMegaFormOfStone(item)
    if (megaForm) {
      const canUseStone =
        pokemon.name === megaForm.base &&
        !isPokemonManifestationLocked(player, pokemon.id)
      if (canUseStone && this.state.phase !== GamePhaseState.PICK) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: "preparation_phase_only" satisfies DisplayText,
          pokemonId: pokemon.id
        })
        return
      }
      if (canUseStone) {
        removeInArray(player.items, item)
        megaEvolveWithMegaStone(player, pokemon, megaForm)
        player.boardSize = this.room.getTeamSize(player.board, player.blessings)
      }
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (isIn(SynergyGems, item) && canEatGems(player, pokemon)) {
      const refusal: DisplayText | null =
        this.state.phase !== GamePhaseState.PICK
          ? "preparation_phase_only"
          : isPokemonManifestationLocked(player, pokemon.id) ||
              !feedGem(player, pokemon, item)
            ? "not_hungry"
            : null
      client.send(
        Transfer.DRAG_DROP_CANCEL,
        refusal ? { ...message, text: refusal, pokemonId: pokemon.id } : message
      )
      return
    }

    // TMs and mulches refuse any other Pokemon before its passive gets a say
    const isFoodForRecycler =
      pokemon.passive === Passive.RECYCLE && isIn([...TMs, ...Mulches], item)
    const onItemDroppedEffects: OnItemDroppedEffect[] = [
      ...((isFoodForRecycler ? undefined : ItemEffects[item])?.filter(
        (effect) => effect instanceof OnItemDroppedEffect
      ) ?? []),
      ...(PassiveEffects[pokemon.passive]?.filter(
        (effect) => effect instanceof OnItemDroppedEffect
      ) ?? [])
    ]
    for (const onItemDroppedEffect of onItemDroppedEffects) {
      const shouldEquipItem = onItemDroppedEffect.apply({
        pokemon,
        player,
        item,
        room: this.room
      })
      if (shouldEquipItem === false) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
    }

    if (isIn(Dishes, item)) {
      if (
        canEatMoreDishes(pokemon, player.blessings) &&
        !pokemon.dishes.has(item)
      ) {
        if (pokemon.festivePicnicDish != null) {
          pokemon.dishes.delete(pokemon.festivePicnicDish)
          pokemon.festivePicnicDish = null
        }
        pokemon.dishes.add(item)
        pokemon.action = PokemonActionState.EAT
        removeInArray(player.items, item)
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        pokemon.items.add(item) // add the item just in time for the evolution
        const pokemonEvolved = this.room.checkEvolutionsAfterItemAcquired(
          playerId,
          pokemon,
          item
        )
        if (pokemonEvolved) pokemonEvolved.items.delete(item)
        else pokemon.items.delete(item)
        return
      } else {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: (pokemon.dishes.size > 0
            ? "belly_full"
            : "not_hungry") satisfies DisplayText,
          pokemonId: pokemon.id
        })
        return
      }
    }
    if (
      item === Item.PRISON_BOTTLE &&
      this.state.gameMode === GameMode.DOUBLE_UP
    ) {
      if (this.state.finale) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      const prisonBottleHint: DisplayText | null = !isOnBench(pokemon)
        ? "send_from_bench"
        : this.state.phase !== GamePhaseState.PICK
          ? "send_during_preparation"
          : null
      if (prisonBottleHint) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: prisonBottleHint,
          pokemonId: pokemon.id
        })
        return
      }
    }
    if (
      item === Item.PRISON_BOTTLE &&
      this.state.gameMode === GameMode.DOUBLE_UP &&
      this.state.phase === GamePhaseState.PICK &&
      isOnBench(pokemon)
    ) {
      const isUniqueSendable =
        hasBlessingInPair(this.state, player, Blessing.UNIQUE_IMBALANCE) &&
        canPlayerSell(player, pokemon)
      if (
        (pokemon.rarity === Rarity.UNIQUE && !isUniqueSendable) ||
        pokemon.rarity === Rarity.LEGENDARY ||
        pokemon.name === Pkm.EGG ||
        pokemon.name === Pkm.SUBSTITUTE ||
        pokemon.name === Pkm.PILLAR_WOOD ||
        pokemon.name === Pkm.PILLAR_IRON ||
        pokemon.name === Pkm.PILLAR_CONCRETE ||
        pokemon.name === Pkm.EEVEE ||
        pokemon.name === Pkm.EEVEE_MAFIA ||
        pokemon.name === Pkm.VAPOREON ||
        pokemon.name === Pkm.JOLTEON ||
        pokemon.name === Pkm.FLAREON ||
        pokemon.name === Pkm.ESPEON ||
        pokemon.name === Pkm.UMBREON ||
        pokemon.name === Pkm.LEAFEON ||
        pokemon.name === Pkm.GLACEON ||
        pokemon.name === Pkm.SYLVEON ||
        pokemon.items.has(Item.RARE_CANDY) ||
        isWishMega(pokemon.name, player.blessings) ||
        /* the generic check below is never reached: this branch returns first,
           and a manifestation must not leave the player it is bound to */
        isPokemonManifestationLocked(player, pokemon.id)
      ) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      const partner = this.state.getDoubleUpPartner(player)
      if (
        partner &&
        getFirstAvailablePositionInBench(
          partner.board,
          getBenchSize(partner.blessings)
        ) === null
      ) {
        client.send(Transfer.DRAG_DROP_CANCEL, {
          ...message,
          text: "partner_bench_full",
          pokemonId: pokemon.id
        })
        return
      }
      sendPokemonToPartner(this.state, this.room, player, pokemon, item)
      return
    }

    if (isIn(UnholdableItems, item) && !ConsumableItems.includes(item)) {
      // Unholdable and non-consummable items should have zero interaction on any Pokémon
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (
      pokemon.canHoldItems === false &&
      !(isIn(UnholdableItems, item) && isIn(ConsumableItems, item)) // unholdable consumable items like dishes or dojo tickets can still be used on pokemon that can't hold items, since they are consumed right away and don't actually get held by the pokemon
    ) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    if (isPokemonManifestationLocked(player, pokemon.id)) {
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    const isBasicItem = ItemComponents.includes(item)
    const existingBasicItemToCombine = schemaValues(pokemon.items).find((i) =>
      ItemComponents.includes(i)
    )

    /* BERRY_BREAKFAST: a full Pokémon can still take a berry, as a dish rather
       than a held item — it is eaten at the start of the fight */
    if (
      pokemon.items.size >= getItemCapacity(this.state.specialGameRule) &&
      isIn(Berries, item) &&
      player.blessings?.includes(Blessing.BERRY_BREAKFAST) &&
      !pokemon.dishes.has(item)
    ) {
      pokemon.dishes.add(item)
      pokemon.action = PokemonActionState.EAT
      removeInArray(player.items, item)
      client.send(Transfer.DRAG_DROP_CANCEL, message)
      return
    }

    // check if full items and nothing to combine
    if (
      pokemon.items.size >= getItemCapacity(this.state.specialGameRule) &&
      !(isBasicItem && existingBasicItemToCombine) &&
      !isIn(UnholdableItems, item)
    ) {
      client.send(Transfer.DRAG_DROP_CANCEL, {
        ...message,
        text: "full" satisfies DisplayText,
        pokemonId: pokemon.id
      })
      return
    }

    if (!isBasicItem && pokemon.items.has(item)) {
      // prevent adding twice the same item
      client.send(Transfer.DRAG_DROP_CANCEL, {
        ...message,
        text: "already_held" satisfies DisplayText,
        pokemonId: pokemon.id
      })
      return
    }

    if (isBasicItem && existingBasicItemToCombine) {
      const recipe = Object.entries(ItemRecipe).find(
        ([_result, recipe]) =>
          (recipe[0] === existingBasicItemToCombine && recipe[1] === item) ||
          (recipe[0] === item && recipe[1] === existingBasicItemToCombine)
      )

      if (!recipe) {
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }

      const itemCombined = recipe[0] as Item

      const allowedOnPokemon = getGuideAllowedCrafts(this.state)
      if (allowedOnPokemon && !allowedOnPokemon.includes(itemCombined)) {
        client.send(Transfer.GUIDE_WRONG_CRAFT, allowedOnPokemon)
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }

      if (recipe[1].includes(Item.SILK_SCARF)) {
        player.scarvesItems.push(itemCombined)
      }

      pokemon.items.delete(existingBasicItemToCombine)
      removeInArray(player.items, item)
      grantRainbowHourEevee(player, itemCombined)

      if (pokemon.items.has(itemCombined)) {
        // pokemon already has the combined item so the second one pops off and go to player inventory
        player.items.push(itemCombined)
      } else if (
        (isIn(SynergyStones, itemCombined) ||
          itemCombined === Item.FRIEND_BOW) &&
        pokemon.types.has(SynergyGivenByItem[itemCombined])
      ) {
        // combining into a synergy stone on a pokemon that already has this synergy makes the stone pops off and go to player inventory
        player.items.push(itemCombined)
      } else {
        pokemon.addItem(itemCombined, player)
      }
    } else {
      if (
        isIn(SynergyStones, item) &&
        pokemon.types.has(SynergyGivenByItem[item])
      ) {
        // prevent combining into a synergy stone on a pokemon that already has this synergy
        client.send(Transfer.DRAG_DROP_CANCEL, message)
        return
      }
      pokemon.addItem(item, player)
      removeInArray(player.items, item)
    }

    if (pokemon.items.has(Item.SHINY_CHARM)) {
      pokemon.shiny = true
    }

    this.room.checkEvolutionsAfterItemAcquired(playerId, pokemon, item)

    if (pokemon.items.has(item) && isIn(UnholdableItems, item)) {
      // if the item is not holdable, we immediately remove it from the pokemon items
      // It is added just in time for ItemEvolutionRule to be checked
      pokemon.items.delete(item)
      if (!isIn(ConsumableItems, item) && !isIn(Mulches, item)) {
        // item is not holdable and has not been consumed, so we add it back to player items
        player.items.push(item)
      }
    }

    player.updateSynergies()
  }
}

export class OnSellPokemonCommand extends Command<
  GameRoom,
  {
    client: Client
    pokemonId: string
  }
> {
  execute({ client, pokemonId }) {
    const player = this.state.players.get(client.auth.uid)

    if (!player || !player.alive) return

    const pokemon = player.board.get(pokemonId)
    if (!pokemon) return
    if (!isOnBench(pokemon) && this.state.phase === GamePhaseState.FIGHT) {
      return // can't sell a pokemon currently fighting
    }
    if (isFrozenTideGuardian(pokemon, player.synergies)) return
    if (
      this.state.phase === GamePhaseState.FIGHT &&
      isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
    ) {
      return
    }
    if (
      [PokemonActionState.EXPLORING, PokemonActionState.DIGGING].includes(
        pokemon.action
      )
    ) {
      return
    }

    if (!canPlayerSell(player, pokemon)) return

    const lesson = getGuideLesson(this.state)
    if (
      lesson &&
      isProtectedFromSelling(lesson, pokemon.name, this.state.stageLevel)
    ) {
      // the rest of the script is built on this line, so it cannot be sold away
      this.room.clients
        .find((cli) => cli.auth.uid === player.id)
        ?.send(Transfer.GUIDE_PROTECTED_UNIT, pokemon.name)
      return
    }

    sellPokemon(this.room, player, pokemon)
    advanceWonderMail(player, WonderMailAction.SELL)
  }
}

function canPlayerSell(player: Player, pokemon: Pokemon): boolean {
  // getting rid of a Grudge substitute has to be paid for
  const canPaySale =
    !isGrudgeSubstitute(pokemon) || player.money >= GRUDGE_SUBSTITUTE_SELL_COST
  return (
    canPaySale &&
    !pokemon.supportiveSoul &&
    !pokemon.wildCardLeader &&
    !pokemon.truffleCottagePet &&
    !pokemon.chosenOne &&
    canSell(pokemon.name)
  )
}

function sellPokemon(room: GameRoom, player: Player, pokemon: Pokemon) {
  const state = room.state
  const isManifested = isPokemonManifestationLocked(player, pokemon.id)
  if (isManifested) {
    removeInArray(player.manifestedPokemonIds, pokemon.id)
  }

  player.board.delete(pokemon.id)
  state.shop.releasePokemon(pokemon.name, player, state)

  const sellPrice =
    isManifested ||
    (getUniqueFieldCap(player) !== null && pokemon.rarity === Rarity.UNIQUE)
      ? 0
      : getSellPrice(
          pokemon,
          state.specialGameRule,
          false,
          player.blessings,
          player.board
        )
  player.addMoney(sellPrice, false, null)
  pokemon.items.forEach((it) => {
    player.items.push(it)
  })
  countSeaCrystalSale(player, state, pokemon, sellPrice)

  player.updateSynergies()
  if (pokemon.awakeningRock !== "") {
    // sold mid-crystallisation: hand the weather rock straight back to the
    // bench now (the Pokémon is already off the board, so it no longer counts
    // as "charging").
    player.updateWeatherRocks()
  }
  player.boardSize = room.getTeamSize(player.board, player.blessings)
  pokemon.afterSell(player)
}

export class OnShopRerollCommand extends Command<GameRoom, string> {
  execute(id) {
    const player = this.state.players.get(id)
    if (!player || !player.alive) return
    if (!isGuideActionAllowed(this.state, "reroll")) return
    if (isBlessingChoicePending(player.choices)) return
    const thinkFastActive =
      this.state.phase === GamePhaseState.PICK &&
      player.blessingsRef?.thinkFastActive === true
    const rollCost =
      player.shopFreeRolls > 0 || thinkFastActive
        ? 0
        : getRerollCostForBlessings(
            player.blessings,
            this.state.specialGameRule,
            this.state.stageLevel
          )
    const canRoll = (player?.money ?? 0) >= rollCost
    const paysWithLife =
      player.shopFreeRolls <= 0 &&
      !thinkFastActive &&
      player.blessings?.includes(Blessing.LIFE_PRICE) === true
    const lifePriceDue =
      paysWithLife &&
      (player.lifePriceRerolls + 1) % LIFE_PRICE_REROLLS_PER_LIFE === 0

    if (canRoll) {
      if (paysWithLife) {
        player.lifePriceRerolls++
        if (lifePriceDue) this.payLifePrice(player)
      }
      player.gameStats.rerollCount++
      player.rerollsSinceLastDitto++
      player.advancePrismaticQuest(PrismaticQuest.REROLL)
      player.money -= rollCost
      onFossilUnlockReroll(player)
      if (!thinkFastActive && player.shopFreeRolls > 0) {
        player.shopFreeRolls--
      } else if (!thinkFastActive) {
        const repeatBallHolders = schemaValues(player.board).filter((p) =>
          p.items.has(Item.REPEAT_BALL)
        )
        if (repeatBallHolders.length > 0)
          player.shopFreeRolls += repeatBallHolders.length
      }
      if (player.blessings?.includes(Blessing.WISE_SPENDING)) {
        player.addExperience(WISE_SPENDING_EXP_PER_REROLL)
      }
      /* chains on its own: the free roll re-enters this command and rolls again */
      if (
        player.blessings?.includes(Blessing.PRISMATIC_REROLL) &&
        chance(PRISMATIC_REROLL_CHANCE)
      ) {
        player.shopFreeRolls += PRISMATIC_REROLL_FREE_ROLLS
      }
      this.state.shop.assignShop(player, true, this.state)
      advanceWonderMail(player, WonderMailAction.REROLL)
    }
  }

  // the partner shares the cost, but neither is ever brought below 1 HP
  payLifePrice(player: Player) {
    const payers = [player]
    if (player.doubleUpTeamId) {
      this.state.players.forEach((other: Player) => {
        if (
          other !== player &&
          other.alive &&
          other.doubleUpTeamId === player.doubleUpTeamId
        ) {
          payers.push(other)
        }
      })
    }
    payers.forEach((payer) => {
      payer.life = Math.max(1, payer.life - LIFE_PRICE_LIFE_PER_PAYMENT)
    })
  }
}

export class OnLockCommand extends Command<GameRoom, string> {
  execute(id) {
    const player = this.state.players.get(id)
    if (!player || !player.alive) return
    player.shopLocked = !player.shopLocked
  }
}

export class OnSpectateCommand extends Command<
  GameRoom,
  {
    id: string
    spectatedPlayerId: string
  }
> {
  execute({ id, spectatedPlayerId }) {
    const player = this.state.players.get(id)
    if (!player) return
    player.spectatedPlayerId = spectatedPlayerId
  }
}

export class OnLevelUpCommand extends Command<
  GameRoom,
  {
    id: string
  }
> {
  execute(id) {
    const player = this.state.players.get(id)
    if (!player || !player.alive) return
    if (!isGuideActionAllowed(this.state, "levelup")) return
    if (isBlessingChoicePending(player.choices)) return
    if (player.blessings?.includes(Blessing.WISE_SPENDING)) return

    const cost = getLevelUpCost(this.state.specialGameRule)
    if (player.money >= cost && player.experienceManager.canLevelUp()) {
      player.addExperience(XP_PER_PURCHASE)
      player.money -= cost
      advanceWonderMail(player, WonderMailAction.LEVEL_UP)
      if (player.blessings?.includes(Blessing.UP_IS_UP)) {
        player.addBlessingGold(UP_IS_UP_GOLD)
        healPlayerLife(player, UP_IS_UP_LIFE, this.state)
      }
    }
  }
}

export class OnPickBerryCommand extends Command<
  GameRoom,
  {
    playerId: string
    berryIndex: number
  }
> {
  execute({ playerId, berryIndex }) {
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return
    /* Grass grows berries on its own, so a guide would otherwise hand the
       player free items on every stage the lesson is not talking about them.
       Harvesting opens only on the stages that ripen a tree on purpose. */
    if (getGuideLesson(this.state) && getGuideRipeBerries(this.state) === null) {
      return
    }
    if (player.berryTreesStages[berryIndex] >= 3) {
      player.berryTreesStages[berryIndex] = getBerryTreeStageOnceEmptied(player)
      const type =
        getSynergyTier(player.synergies, Synergy.GRASS) === 4
          ? GOLDEN_BERRY_TREE_TYPES[berryIndex]
          : player.berryTreesType[berryIndex]
      player.items.push(type)
      if (player.blessings.includes(Blessing.BOUNTIFUL_HARVEST)) {
        const partner = this.state.getDoubleUpPartner(player)
        if (partner?.alive) partner.items.push(type)
      }
      player.addExperience(GRASS_BERRY_HARVEST_EXPERIENCE)
      onFossilUnlockHarvest(player)
    }
  }
}

export class OnChopBerryTreeCommand extends Command<
  GameRoom,
  {
    playerId: string
    berryIndex: number
  }
> {
  execute({ playerId, berryIndex }) {
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return
    if (!player.blessings?.includes(Blessing.LUMBERJACK)) return
    if (getGuideLesson(this.state)) return
    if (!(player.berryTreesStages[berryIndex] >= 3)) return
    const lumberjack = getStrongestUnitOfFamily(
      schemaValues(player.board),
      Pkm.TREECKO
    )
    if (!lumberjack) return
    player.berryTreesStages[berryIndex] = getBerryTreeStageOnceEmptied(player)
    // kept on the board unit, so evolving, dojo and Prison Bottle carry it over
    lumberjack.addCritPower(LUMBERJACK_CRIT_POWER_PER_TREE)
    lumberjack.addMaxHP(LUMBERJACK_MAX_HP_PER_TREE)
    player.addExperience(GRASS_BERRY_HARVEST_EXPERIENCE)
    player.advanceMegaQuest(Blessing.LUMBERJACK)
  }
}

export class OnRemoveFlowerPotItemsCommand extends Command<
  GameRoom,
  {
    playerId: string
    potIndex: number
  }
> {
  execute({ playerId, potIndex }) {
    const player = this.state.players.get(playerId)
    if (!player || !player.alive) return
    if (this.state.phase === GamePhaseState.FIGHT) return
    if (potIndex >= getFlowerPotsUnlocked(player).length) return
    const pot = player.flowerPots[potIndex]
    if (!pot) return
    // a wish's item is bolted on, so it stays behind when the rest comes off
    const wishItem = getWishItemOnPot(player, pot)
    const itemsHeld = schemaValues(pot.items).filter((i) => i !== wishItem)
    if (itemsHeld.length === 0) return
    pot.removeItems(itemsHeld, player)
    itemsHeld.forEach((item) => player.items.push(item))
    player.updateSynergies()
  }
}

export class OnJoinCommand extends Command<GameRoom, { client: Client }> {
  async execute({ client }) {
    try {
      //logger.debug("onJoin", client.auth.uid)
      if (!client.userData) client.userData = {}
      client.userData.spectatedPlayerId = client.auth.uid
      client.view = new StateView()
      const players = schemaValues(this.state.players)
      const connectedPlayer = players.find((p) => p.id === client.auth.uid)
      if (connectedPlayer) {
        /*logger.info(
          `${client.auth.displayName} (${client.id}) joined game room ${this.room.roomId}`
        )*/
        client.view.add(connectedPlayer)
        if (this.room.testLab) players.forEach((p) => client.view.add(p))
        if (this.state.players.size >= MAX_PLAYERS_PER_GAME) {
          const humanPlayers = players.filter((p) => !p.isBot)
          if (humanPlayers.length === 1) {
            humanPlayers[0].titles.add(Title.LONE_WOLF)
          }
        }
      } else {
        this.state.spectators.add(client.auth.uid)
      }
    } catch (error) {
      logger.error(error)
    }
  }
}

export class OnUpdateCommand extends Command<
  GameRoom,
  {
    deltaTime: number
  }
> {
  execute({ deltaTime }) {
    if (deltaTime) {
      /* The clock stops while a guide step is waiting on the player, so reading
         never costs them the round and a scripted carousel never closes before
         they have taken what it is holding. Everything else still ticks: the
         minigame has to keep running or the carousel would be unplayable. */
      if (!this.isGuidePaused()) {
        this.state.time -= deltaTime
        if (Math.round(this.state.time / 1000) != this.state.roundTime) {
          this.state.roundTime = Math.round(this.state.time / 1000)
        }
      }
      /* outside the phase branches: the avatar walks through both the pick
         phase and the fight, which is what makes it feel like one thing */
      updatePlayerAvatars(this.state, deltaTime)
      if (this.state.gameMode === GameMode.DOUBLE_UP) {
        deliverDoubleTroubleGifts(this.state, this.room)
        this.state.players.forEach((player) => {
          transformWatchAndLearn(player, this.state, this.room)
          updateFullSpectrumProgress(player, this.state)
        })
      }
      if (this.state.time < 0) {
        this.state.updatePhaseNeeded = true
      } else if (this.state.phase == GamePhaseState.FIGHT) {
        let everySimulationFinished = true

        this.state.simulations.forEach((simulation) => {
          if (!simulation.finished) {
            if (simulation.started) simulation.update(deltaTime)
            everySimulationFinished = false
          }
        })

        if (this.state.gameMode === GameMode.DOUBLE_UP && !this.state.finale) {
          grantRobinGemsForFinishedDoubleUpSimulations(this.state)
          this.checkDoubleUpReinforcements()
        }
        if (everySimulationFinished && !this.state.updatePhaseNeeded) {
          // wait for 3 seconds victory anim before moving to next stage
          this.state.time = 3000
          this.state.updatePhaseNeeded = true
        }
      } else if (this.state.phase === GamePhaseState.TOWN) {
        this.room.miniGame.update(deltaTime)
        if (this.state.hasMirrorWorld && this.state.secretBazaarVisitor) {
          this.room.miniGame.updateMirrorBazaar(this.state, deltaTime)
        }
      }
      if (this.state.updatePhaseNeeded && this.state.time < 0) {
        return [new OnUpdatePhaseCommand()]
      }
    }
  }
  isGuidePaused(): boolean {
    if (this.state.gameMode !== GameMode.GUIDE) return false
    const player = schemaValues(this.state.players).find((p) => !p.isBot)
    if (!player) return false

    if (this.state.phase === GamePhaseState.TOWN) {
      // a scripted carousel waits until its component has been collected
      const target = getGuideCarouselTarget(this.state)
      if (target === null) return false
      /* Read the avatar, not the inventory. A carousel item only moves into
         player.items when the town phase ends, and the phase cannot end while
         this pause is holding the clock - waiting on the inventory deadlocks
         the run the moment the player picks the component up. */
      let hasPickedUp = false
      this.state.avatars.forEach((avatar) => {
        if (avatar.id === player.id && avatar.itemId !== "") hasPickedUp = true
      })
      if (!hasPickedUp) return true
      /* Nobody else is on the map, so there is nothing to wait for once the
         component is in hand - cut whatever is left of the carousel short. */
      if (this.state.time > GUIDE_CAROUSEL_OUTRO_DURATION) {
        this.state.time = GUIDE_CAROUSEL_OUTRO_DURATION
      }
      return false
    }

    if (this.state.phase !== GamePhaseState.PICK) return false
    /* The clock stops only while a step is still waiting on the player, so
       reading is never rushed but the round still resolves on its own once they
       are done - the same rhythm as any other autochess turn. */
    updateGuideProgress(this.state, player)
    /* A pity floor counts the rolls done on its own step, so its baseline moves
       with the step - otherwise a stage's second roll lesson inherits the first
       one's count and resolves instantly. */
    if (this.state.guideTrackedStep !== this.state.guideStep) {
      this.state.guideTrackedStep = this.state.guideStep
      this.state.guideStepRerollBase = player.gameStats.rerollCount
    }

    const waitingOnPlayer = isGuideWaitingOnPlayer(this.state)
    /* Nothing left to ask on this stage, so cut the rest of the timer short the
       same way a finished carousel does. This also covers the stages a lesson
       skips entirely, which have no steps to wait on in the first place. */
    if (
      !waitingOnPlayer &&
      this.state.time > GUIDE_PICK_OUTRO_DURATION
    ) {
      this.state.time = GUIDE_PICK_OUTRO_DURATION
    }
    return waitingOnPlayer
  }

  /* A stage's opening shop is dealt the units its steps need, but a rolling step
     earlier on the same stage washes that away - so a step that names a unit
     re-offers it if it has gone. Rolling steps are exempt: there the search is
     the lesson, and the pity floor is what bounds it. */

  checkDoubleUpReinforcements() {
    this.state.simulations.forEach((sim) => {
      if (!sim.finished || sim.reinforcementsSent) return
      const sinceFinished = Date.now() - sim.finishedAt
      if (sinceFinished < DOUBLE_UP_REINFORCEMENT_PORTAL_OPEN_AT) return
      if (!sim.winnerId) return // draw, no reinforcements

      // Ghost battle where the ghost side wins → no reinforcements
      if (sim.isGhostBattle && sim.winnerId === sim.redPlayerId) return

      const winnerIsBlue = sim.winnerId === sim.bluePlayerId
      const winnerPlayer = winnerIsBlue ? sim.bluePlayer : sim.redPlayer
      if (!winnerPlayer) return // PVE fight

      // Find partner's running sim via doubleUpPartnerId on the Player
      const partnerPlayer = this.state.players.get(
        winnerPlayer.doubleUpPartnerId
      )
      if (!partnerPlayer?.alive) return

      const partnerSim = this.state.simulations.get(partnerPlayer.simulationId)
      if (!partnerSim || partnerSim.finished || !partnerSim.started) return

      if (!sim.reinforcementPortalOpened) {
        sim.reinforcementPortalOpened = true
        this.room.broadcast(Transfer.DOUBLE_UP_REINFORCEMENT_PORTAL, {
          simulationId: sim.id,
          team: winnerIsBlue ? Team.BLUE_TEAM : Team.RED_TEAM,
          phase: "open",
          count: 0
        })
      }
      if (sinceFinished < DOUBLE_UP_REINFORCEMENT_SEND_AT) return

      sim.reinforcementsSent = true
      this.sendReinforcements(sim, partnerSim)
    })
  }

  sendReinforcements(source: Simulation, target: Simulation) {
    const winnerIsBlue = source.winnerId === source.bluePlayerId
    const winnerPlayer = winnerIsBlue ? source.bluePlayer : source.redPlayer
    if (!winnerPlayer) return

    const partnerIsBlue =
      target.bluePlayer?.id === winnerPlayer.doubleUpPartnerId
    const partnerTeam = partnerIsBlue ? Team.BLUE_TEAM : Team.RED_TEAM

    if (
      !partnerIsBlue &&
      target.redPlayer?.id !== winnerPlayer.doubleUpPartnerId
    ) {
      return
    }

    const winningTeam = winnerIsBlue ? source.blueTeam : source.redTeam
    const survivors: PokemonEntity[] = []
    winningTeam.forEach((e) => {
      if (e.hp > 0 && !e.name.startsWith("UNOWN"))
        survivors.push(e as PokemonEntity)
    })
    if (survivors.length === 0) return

    const landingCells = target.getFreeCells(partnerTeam, survivors.length)
    this.room.broadcast(Transfer.DOUBLE_UP_REINFORCEMENT_PORTAL, {
      simulationId: source.id,
      team: winnerIsBlue ? Team.BLUE_TEAM : Team.RED_TEAM,
      phase: "depart",
      count: survivors.length
    })
    this.room.clock.setTimeout(() => {
      if (target.finished) return
      this.room.clients
        .find((cli) => cli.auth.uid === winnerPlayer.id)
        ?.send(Transfer.DOUBLE_UP_REINFORCEMENT_SENT, {
          partnerPlayerId: winnerPlayer.doubleUpPartnerId
        })
      this.room.broadcast(Transfer.DOUBLE_UP_REINFORCEMENT_PORTAL, {
        simulationId: target.id,
        team: partnerTeam,
        phase: "arrive",
        count: landingCells.length
      })
    }, DOUBLE_UP_REINFORCEMENT_VIEW_SWITCH_DELAY)
    this.room.clock.setTimeout(() => {
      if (target.finished) return
      this.landReinforcements(
        target,
        partnerTeam,
        winnerPlayer,
        survivors,
        landingCells
      )
    }, DOUBLE_UP_REINFORCEMENT_LANDING_DELAY)
  }

  landReinforcements(
    target: Simulation,
    partnerTeam: Team,
    winnerPlayer: Player,
    survivors: PokemonEntity[],
    landingCells: { x: number; y: number }[]
  ) {
    for (const [index, entity] of survivors.entries()) {
      const plannedCell = landingCells[index]
      const coord =
        plannedCell &&
        target.board.getEntityOnCell(plannedCell.x, plannedCell.y) === undefined
          ? plannedCell
          : target.getFirstFreeCell(partnerTeam)
      if (!coord) {
        // logger.warn(`[DoubleUp] No free cell for reinforcement — stopping`)
        break
      }
      const reinforcement = target.addPokemon(
        entity.refToBoardPokemon as Pokemon,
        coord.x,
        coord.y,
        partnerTeam,
        true,
        true // skip synergy effects from partner
      )
      reinforcement.sourcePlayer = winnerPlayer
      // e.g. comfey will be attached here
      reinforcement.items.clear()
      entity.items.forEach((item) => reinforcement.items.add(item))
      // negative status effects are not carried over, therefore do not bring over (most) positive status effects
      // positive effects we ignore: spikeArmor, magigBounce, reflect, pokerus, rage

      // bring over light status and exception for these two positive status effects: runeProtect, resurrection
      reinforcement.status.light = entity.status.light
      reinforcement.status.resurrection = entity.status.resurrection
      reinforcement.status.runeProtect = entity.status.runeProtect
      reinforcement.status.runeProtectCooldown =
        entity.status.runeProtectCooldown

      // bring over current active fields (debatable, since technically positie status in wiki)
      reinforcement.status.grassField = entity.status.grassField
      reinforcement.status.fairyField = entity.status.fairyField
      reinforcement.status.psychicField = entity.status.psychicField
      reinforcement.status.electricField = entity.status.electricField

      // bring over current stats
      reinforcement.atk = entity.atk
      reinforcement.def = entity.def
      reinforcement.speDef = entity.speDef
      reinforcement.ap = entity.ap
      reinforcement.speed = entity.speed
      reinforcement.critChance = entity.critChance
      reinforcement.critPower = entity.critPower
      reinforcement.range = entity.range
      reinforcement.luck = entity.luck
      reinforcement.dodge = entity.dodge
      reinforcement.shield = entity.shield
      reinforcement.maxHP = entity.maxHP
      reinforcement.hp = Math.min(entity.hp, reinforcement.maxHP)
      reinforcement.pp = 0

      // bring over item stack counts to prevent double-stacking from current stats
      // TODO: after merge, add JAC specifig item counts: WIDE_LENS, GRIP_CLAW, EXP_CHARM
      reinforcement.count.muscleBandCount = entity.count.muscleBandCount
      reinforcement.count.machRibbonCount = entity.count.machRibbonCount
      reinforcement.count.upgradeCount = entity.count.upgradeCount
      reinforcement.count.soulDewCount = entity.count.soulDewCount
      reinforcement.count.soundCryCount = entity.count.soundCryCount
      reinforcement.count.wideLensCount = entity.count.wideLensCount
      reinforcement.count.gripClawCount = entity.count.gripClawCount
      reinforcement.count.expCharmCount = entity.count.expCharmCount

      // overwrite with players synergy effects
      Array.from(reinforcement.effects).forEach((e) =>
        reinforcement.effects.delete(e)
      )
      entity.effects.forEach((e) => reinforcement.effects.add(e))
      reinforcement.effectsSet = new Set(entity.effectsSet)

      reinforcement.heroBlessings = new Set(
        [...entity.heroBlessings].filter(
          (blessing) => !SIMULATION_SCOPED_HERO_BLESSINGS.includes(blessing)
        )
      )
      reinforcement.isBlessedHero = reinforcement.heroBlessings.size > 0
      reinforcement.skill = entity.skill
      reinforcement.index = entity.index
      reinforcement.maxPP = entity.maxPP
      reinforcement.axeBlastExecuteChance = entity.axeBlastExecuteChance
      reinforcement.ignitionShard = entity.ignitionShard
      reinforcement.ignited = entity.ignited
      reinforcement.hasMirrorImageStats = entity.hasMirrorImageStats
      reinforcement.isHelpingPartner = !entity.isSpawn
      target.teamsJoinedByPartner.add(partnerTeam)
      if (
        hasBlessingInPair(this.state, winnerPlayer, Blessing.WRATHFUL_DEFENCE)
      ) {
        reinforcement.status.triggerRage(
          WRATHFUL_DEFENCE_RAGE_DURATION,
          reinforcement
        )
      }
    }
    // only Rituals come along: the Hexings and rewards were already used up in
    // the winner's own fight
    if (!target.incantationSides.has(winnerPlayer.id)) {
      const partnerSide = createIncantationSide(
        partnerTeam,
        winnerPlayer,
        new Set(survivors.flatMap((survivor) => [...survivor.effects])),
        false
      )
      if (partnerSide) {
        partnerSide.hexings = []
        target.incantationSides.set(winnerPlayer.id, partnerSide)
      }
    }
  }
}

function grantRobinGemsForFinishedDoubleUpSimulations(state: GameState) {
  state.simulations.forEach((simulation) => {
    if (!simulation.finished || simulation.robinGemsRewardProcessed) return
    simulation.robinGemsRewardProcessed = true
    if (!simulation.winnerId || simulation.redPlayerId === "pve") return
    if (
      simulation.isGhostBattle &&
      simulation.winnerId === simulation.redPlayerId
    ) {
      return
    }
    const winner =
      simulation.winnerId === simulation.bluePlayerId
        ? simulation.bluePlayer
        : simulation.redPlayer
    if (winner) grantRobinGemsReward(winner, state)
  })
}

/* A PVE board has no Player, so nothing ever computed its synergies and every
   wild encounter fought with none active. Slowking's classes are a Psychic comp
   and are meant to play like one, so the board's own synergies are derived here
   and handed to the simulation. */
function buildPveEffects(board: MapSchema<Pokemon>): Set<EffectEnum> {
  const synergies = new Synergies(computeSynergies(schemaValues(board)))
  const effects = new Effects()
  effects.update(synergies, board)
  return new Set(effects)
}

export class OnUpdatePhaseCommand extends Command<GameRoom> {
  execute() {
    this.state.updatePhaseNeeded = false
    if (this.state.phase == GamePhaseState.TOWN) {
      if (this.state.secretBazaarVisitor !== "") {
        this.room.miniGame.stopSecretBazaar(this.state, this.room)
        this.initializeTownPhase()
        return
      }
      if (this.state.isGuildOpen) {
        this.room.miniGame.stopGuild(this.state)
        this.initializePickingPhase()
        return
      }
      this.stopTownPhase()
      /* Normally Stage level is bumped after a fighting phase, but since magikarp is round 1, we need to increase stage level from 0 -> 1 to avoid a PVP round 1. There is probably a better solution*/
      if (this.state.stageLevel === 0) {
        const mysteryBox = this.state.mysteryBox
        if (mysteryBox) {
          this.state.players.forEach((player) =>
            openMysteryBox(player, mysteryBox, this.state)
          )
        }
        this.state.stageLevel = 1
      }
      this.initializePickingPhase()
    } else if (this.state.phase == GamePhaseState.PICK) {
      this.stopPickingPhase()
      this.removeUnitsOverTeamSize()
      this.checkForLazyTeam()
      this.initializeFightingPhase()
    } else if (this.state.phase == GamePhaseState.FIGHT) {
      if (this.state.finale) {
        this.stopFinaleFight()
        return
      }
      this.stopFightingPhase()
      if (
        this.state.stageLevel === SECRET_BAZAAR_STAGE &&
        this.state.gameMode !== GameMode.GUIDE &&
        !this.state.gameFinished
      ) {
        this.initializeSecretBazaarPhase()
      } else if (
        this.state.stageLevel === GUILD_VISIT_STAGE &&
        this.state.hasGuild &&
        !this.state.gameFinished
      ) {
        this.initializeGuildPhase()
      } else if (
        (ItemCarouselStages.includes(this.state.stageLevel) ||
          PortalCarouselStages.includes(this.state.stageLevel)) &&
        !this.state.gameFinished
      ) {
        this.initializeTownPhase()
      } else {
        this.initializePickingPhase()
      }
    }
  }

  computeAchievements() {
    this.state.players.forEach((player) => {
      updatePlayerTitlesAfterFight(player, this.state)
      player.updateGameStats(this.state)
    })
  }

  checkEndGame(): boolean {
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      return this.checkEndGameDoubleUp()
    }

    if (this.state.gameMode === GameMode.GUIDE) {
      return this.checkEndGameGuide()
    }

    const playersAlive = schemaValues(this.state.players).filter((p) => p.alive)
    // a draw can leave nobody alive; checkDeath already ranked those players
    if (playersAlive.length > 1) return false
    this.finishGame(playersAlive)
    return true
  }

  finishGame(winners: Player[]) {
    this.state.gameFinished = true
    if (this.state.gameMode === GameMode.DOUBLE_UP && winners.length > 0) {
      this.room.broadcast(Transfer.DOUBLE_UP_VICTORY, {
        winnerIds: winners.map((winner) => winner.id),
        finaleAvailable: !this.room.metadata?.tournamentId
      })
    }
    if (this.room.dailyDuel && winners.length > 0) {
      // the eliminated keep the rank they died with, so the next two by rank
      // stand beside the winner
      const runnersUp = schemaValues(this.state.players)
        .filter((player) => !winners.includes(player))
        .sort((a, b) => a.rank - b.rank)
      this.room.broadcast(Transfer.DAILY_DUEL_VICTORY, {
        podiumIds: [winners[0], ...runnersUp]
          .slice(0, 3)
          .map((player) => player.id)
      })
    }
    winners.forEach((winner) => {
      const client = this.room.clients.find(
        (cli) => cli.auth.uid === winner.id
      )
      if (client) client.send(Transfer.FINAL_RANK, 1)
    })
    this.room.scheduleGameEndDisposal()
  }

  stopFinaleFight() {
    this.state.simulations.forEach((simulation) => {
      if (!simulation.finished) simulation.onFinish()
      simulation.stop()
    })
    this.room.finaleLifeByPlayerId.forEach((life, playerId) => {
      const player = this.state.players.get(playerId)
      if (player) player.life = life
    })
    this.room.finaleLifeByPlayerId.clear()
    this.room.finaleRevivedIds.forEach((playerId) => {
      const player = this.state.players.get(playerId)
      if (!player) return
      player.alive = false
      removePlayerAvatar(this.state, player.id)
      if (!player.isBot) this.state.shop.releaseCurrentShop(player, this.state)
    })
    this.room.finaleRevivedIds.clear()
    this.state.finale = false
    this.state.gameFinished = true
    this.room.broadcast(Transfer.FINALE_END)
    this.room.scheduleGameEndDisposal()
  }

  /* A guide run is solo, so the usual "last player standing" test would end it
     on the first check. It ends when the scripted stages run out instead. */
  checkEndGameGuide(): boolean {
    // checked before the stage counter is bumped, so the last scripted fight is
    // the one that ends the run
    const lesson = getGuideLesson(this.state)
    if (!lesson || this.state.stageLevel < lesson.lastStage) return false

    // No FINAL_RANK: finishing a lesson is not winning a game, and the podium
    // screen would congratulate the player for beating a scripted opponent.
    this.finishGame([])
    return true
  }

  checkEndGameDoubleUp(): boolean {
    const playersAlive = schemaValues(this.state.players).filter((p) => p.alive)
    const aliveTeams = new Set(playersAlive.map((p) => p.doubleUpTeamId))
    if (aliveTeams.size > 1) return false
    // a double KO leaves nobody alive; the less-negative team is ranked first
    const winners =
      playersAlive.length > 0
        ? playersAlive
        : schemaValues(this.state.players).filter((p) => p.rank === 1)
    this.finishGame(winners)
    return true
  }

  computeIncome(isPVE: boolean) {
    this.state.players.forEach((player) => {
      let income = 0
      if (player.alive && !player.isBot) {
        const nbGimmighoulCoins = player.items.filter(
          (item) => item === Item.GIMMIGHOUL_COIN
        ).length
        const nbAmuletCoins =
          player.items.filter((item) => item === Item.AMULET_COIN).length +
          schemaValues(player.board).filter((pokemon) =>
            pokemon.items.has(Item.AMULET_COIN)
          ).length
        const nbRedScales = player.items.filter(
          (item) => item === Item.RED_SCALE
        ).length
        player.maxInterest = 5 + nbGimmighoulCoins - nbAmuletCoins
        player.interest = max(player.maxInterest)(Math.floor(player.money / 10))
        income += player.interest
        if (!isPVE) {
          income += max(5)(player.streak)
        }
        income += 5
        income += nbRedScales * 5
        player.addMoney(income, true, null)
        if (income > 0) {
          const client = this.room.clients.find(
            (cli) => cli.auth.uid === player.id
          )
          client?.send(Transfer.PLAYER_INCOME, income)
        }
        player.addExperience(2)
      }
    })
  }

  checkDeath() {
    const newlyDead: Player[] = []

    if (this.state.gameMode === GameMode.GUIDE) {
      // a lesson is never lost: a scripted round still costs life, but running
      // out of it must not cut the guide short
      this.state.players.forEach((player) => {
        if (player.life <= 0) player.life = 1
      })
      return
    }

    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      const teams = new Map<string, Player[]>()
      this.state.players.forEach((player) => {
        if (!player.alive || !player.doubleUpTeamId) return
        const team = teams.get(player.doubleUpTeamId) ?? []
        team.push(player)
        teams.set(player.doubleUpTeamId, team)
      })
      teams.forEach((team) => {
        if (!team.some((player) => player.life <= 0)) return
        const protector = team.find(
          (player) =>
            player.blessings?.includes(Blessing.STURDY) &&
            !player.sturdyTriggered
        )
        if (protector) this.triggerSturdy(protector, team)
      })
    }

    // Pass 1: mark all dead, release shop/board
    this.state.players.forEach((player: Player) => {
      if (player.life <= 0 && player.alive) {
        if (
          player.blessings?.includes(Blessing.STURDY) &&
          !player.sturdyTriggered
        ) {
          this.triggerSturdy(player, [player])
          return
        }
        if (!player.isBot) {
          this.state.shop.releaseCurrentShop(player, this.state)
          player.board.forEach((pokemon) => {
            if (pokemon.truffleCottagePet) return
            this.state.shop.releasePokemon(pokemon.name, player, this.state)
          })
        }
        player.alive = false
        removePlayerAvatar(this.state, player.id)
        player.doubleUpEliminationRound = this.state.stageLevel
        player.spectatedPlayerId = player.id
        newlyDead.push(player)
      }
    })

    // Pass 2: rank all dead together
    if (newlyDead.length > 0 && this.state.gameMode === GameMode.DOUBLE_UP) {
      this.room.rankPlayers()
      this.room.settleDuoElo()
    }

    // Pass 3: send correct rank to each
    newlyDead.forEach((player) => {
      // a dead rank 1 is a double KO: finishGame sends it after the victory broadcast
      if (this.state.gameMode === GameMode.DOUBLE_UP && player.rank === 1) {
        return
      }
      const client = this.room.clients.find((cli) => cli.auth.uid === player.id)
      if (client) {
        client.send(Transfer.FINAL_RANK, player.rank)
      }
    })
  }

  triggerSturdy(protector: Player, protectedPlayers: Player[]) {
    protector.sturdyTriggered = true
    protectedPlayers.forEach((player) => {
      if (player.life <= 0) player.life = 1
    })
    protector.board.forEach((pokemon) => {
      pokemon.addMaxHP(STURDY_MAX_HP)
      pokemon.addDefense(STURDY_DEFENSE)
      pokemon.addSpecialDefense(STURDY_SPECIAL_DEFENSE)
    })
  }

  /* Gold is unlimited in a guide and the level is dictated by the lesson, so a
     player who misplays an earlier stage still arrives at the next one in the
     state its instructions assume. */
  applyGuideStageSetup() {
    if (this.state.gameMode !== GameMode.GUIDE) return
    const player = schemaValues(this.state.players).find((p) => !p.isBot)
    if (!player) return

    player.money = GUIDE_INFINITE_GOLD

    /* Applied before the clients are told the phase changed, so each tree is
       already the right berry by the time the board renders it. */
    const ripeBerries = getGuideRipeBerries(this.state)
    ripeBerries?.forEach((berry, index) => {
      player.berryTreesType[index] = berry
      player.berryTreesStages[index] = 3
    })

    const level = getGuideStartingLevel(this.state)
    if (level !== null) {
      if (player.experienceManager.level !== level) {
        player.experienceManager.level = level
        player.boardSize = this.room.getTeamSize(player.board, player.blessings)
      }
      /* expNeeded is its own synced field and is what the XP bar shows as its
         denominator, so setting the level without it leaves the bar reading
         against the previous level's threshold. */
      player.experienceManager.expNeeded =
        player.experienceManager.expNeededAtLevel(level)
      /* Start the bar far enough along that the lesson's stated number of XP
         purchases is exactly what it takes, instead of leaving the player to
         buy blind from zero. */
      const purchases = getGuideXpPurchases(this.state)
      player.experienceManager.experience =
        purchases === null
          ? 0
          : Math.max(0, (ExpTable[level] ?? 0) - XP_PER_PURCHASE * purchases)
    }
  }

  initializePickingPhase() {
    this.state.phase = GamePhaseState.PICK
    this.state.players.forEach(onFossilUnlockRoundStart)
    this.state.players.forEach((player) =>
      inviteGuildRewardVisitor(player, this.state)
    )
    anchorPlayerAvatars(this.state)
    this.state.time =
      (StageDuration[this.state.stageLevel] ?? StageDuration.DEFAULT) * 1000


    this.applyGuideStageSetup()

    if (
      this.state.hasMirrorWorld &&
      this.state.stageLevel === MIRROR_WORLD_STAGE
    ) {
      this.state.time += MIRROR_WORLD_EXTRA_TIME
      this.room.clock.setTimeout(() => {
        this.state.players.forEach((player) => {
          if (player.alive) player.shopFreeRolls += MIRROR_WORLD_FREE_ROLLS
        })
      }, MIRROR_WORLD_FREE_ROLLS_AT)
    }

    // the booster or the Wonder Pick is opened, rerolled and played out first
    if (
      this.state.stageLevel === 1 &&
      (this.state.specialGameRule === SpecialGameRule.SMEARGLE_PACK ||
        this.state.specialGameRule === SpecialGameRule.WILD_CARD)
    ) {
      this.state.time += 10000
    }

    /* reading 3 blessings and their rerolls does not fit in a normal pick phase */
    if (
      this.state.blessingsEnabled &&
      (this.state.blessingsUnderTest.length > 0 ||
        isBlessingSelectionStage(
          this.state.stageLevel,
          this.state.jirachiWishSelection
        ))
    ) {
      this.state.time += BLESSING_SELECTION_EXTRA_TIME
    }

    if (
      this.state.stageLevel === 1 &&
      this.state.gameMode === GameMode.DOUBLE_UP
    ) {
      this.state.players.forEach((player: Player) => {
        player.items.push(Item.PRISON_BOTTLE)
      })
    }
    if (
      this.state.specialGameRule === SpecialGameRule.LIGHT_SHOW &&
      this.state.stageLevel > 0
    ) {
      const nbShapes = Object.values(ScribbleShapeType).length
      this.state.players.forEach((player: Player) => {
        if (!player.alive || player.isBot) return
        if (player.scribbleShapesCollected.length >= nbShapes) return
        const { pokemons, stat } = rollScribbleQuiz()
        player.choices.push(
          new PlayerChoice({ type: "scribble_quiz", pokemons, quizStat: stat })
        )
      })
    }

    if (this.state.stageLevel % WATER_FOUNTAIN_REROLL_INTERVAL === 1) {
      this.state.players.forEach((player: Player) => {
        if (!player.alive) return
        if (player.blessings?.includes(Blessing.WATER_FOUNTAIN)) {
          rollWaterFountainPonds(player)
        }
      })
    }

    this.state.players.forEach((player: Player) => {
      if (!player.alive) return
      absorbFertileSoil(player)
      forgeSilverSpoons(player)
      weaveMotherYarn(player, this.room)
      returnHoneyExplorers(player, this.state, this.room)
      grantAdoptionBaby(player)
      serveFestivePicnicDishes(player)
      endIgnitionRound(player)
    })

    if (
      [2, 4].includes(this.state.stageLevel) &&
      this.state.specialGameRule === SpecialGameRule.TECHNOLOGIC
    ) {
      this.state.players.forEach((player: Player) => {
        const itemsSet = Tools.filter(
          (item) => player.artificialItems.includes(item) === false
        )
        player.choices.push(
          new PlayerChoice({
            type: "item",
            items: pickNRandomIn(itemsSet, 3)
          })
        )
      })
    }

    // EVOLUTION_LAB replaces add-picks with a reward choice
    if (
      AdditionalPicksStages.includes(this.state.stageLevel) &&
      this.state.specialGameRule === SpecialGameRule.EVOLUTION_LAB
    ) {
      this.state.players.forEach((player: Player) => {
        if (player.isBot) return
        const rewards = pickNRandomIn(
          [...EvolutionLabRewardKinds],
          EVOLUTION_LAB_REWARD_OPTIONS
        )
        const items: Item[] = []
        if (rewards.includes("gem")) {
          const gemCandidates = player.synergies
            .getTopSynergies(2)
            .map((syn) => SynergyGems.find((g) => SynergyGivenByGem[g] === syn))
            .filter((g): g is (typeof SynergyGems)[number] => g != null)
          items.push(
            gemCandidates.length > 0
              ? pickRandomIn(gemCandidates)
              : pickRandomIn([...SynergyGems])
          )
        }
        const items2 = rewards.includes("components")
          ? pickNRandomIn(ItemComponentsNoScarf, EVOLUTION_LAB_REWARD_COMPONENTS)
          : []
        player.choices.push(
          new PlayerChoice({
            type: "evolution_lab_reward",
            rewards,
            items,
            items2
          })
        )
      })
    } else if (
      AdditionalPicksStages.includes(this.state.stageLevel) &&
      !this.room.testLab
    ) {
      const pool =
        this.state.stageLevel === AdditionalPicksStages[0]
          ? this.room.additionalUncommonPool
          : this.state.stageLevel === AdditionalPicksStages[1]
            ? this.room.additionalRarePool
            : this.room.additionalEpicPool
      // proposing what a Wish already seeded would be a pick that changes nothing
      const popUnproposedPokemon = () => {
        let pokemon = pool.pop()
        while (pokemon && this.state.additionalPokemons.includes(pokemon)) {
          pokemon = pool.pop()
        }
        return pokemon
      }
      let remainingAddPicks = 8
      this.state.players.forEach((player: Player) => {
        if (!player.isBot) {
          const items = pickNRandomIn(ItemComponentsNoScarf, 3)
          /* A guide picks an additional Pokemon for the component it carries,
             so the component the lesson needs has to actually be on offer. */
          const guidePickItem = getGuideForcedPickItem(this.state)
          if (guidePickItem && !items.includes(guidePickItem)) {
            items[0] = guidePickItem
          }
          // SIX_PACK: a second component paired with each add-pick proposition
          const items2 =
            this.state.specialGameRule === SpecialGameRule.SIX_PACK
              ? pickNRandomIn(ItemComponentsNoScarf, 3)
              : undefined
          const pokemons: Pkm[] = []
          for (let i = 0; i < 3; i++) {
            const p = popUnproposedPokemon()
            if (p) {
              // If the Pokemon has a regional variant in the player's region, show that instead of the base form.
              // Base form will still be added to the pool for all players
              const regionalVariants = (PkmRegionalVariants[p] ?? []).filter(
                (pkm) =>
                  getPokemonForLookup(pkm).isInRegion(
                    player.map === "town" ? DungeonPMDO.AmpPlains : player.map
                  )
              )
              if (regionalVariants.length > 0) {
                pokemons.push(pickRandomIn(regionalVariants))
              } else {
                pokemons.push(p)
              }
            }
          }
          player.choices.push(
            new PlayerChoice({
              type: "addPick",
              pokemons,
              items,
              items2,
              canReroll:
                this.state.hasBlessing(
                  player.id,
                  Blessing.ADDITIONAL_RETHINK_I
                ) ||
                this.state.hasBlessing(
                  player.id,
                  Blessing.ADDITIONAL_RETHINK_II
                ),
              // Rethink II rerolls each pokemon and item slot independently
              rerollableSlots: this.state.hasBlessing(
                player.id,
                Blessing.ADDITIONAL_RETHINK_II
              )
                ? pokemons.map(() => true)
                : [],
              rerollableItemSlots: this.state.hasBlessing(
                player.id,
                Blessing.ADDITIONAL_RETHINK_II
              )
                ? items.map(() => true)
                : []
            })
          )
          remainingAddPicks--
        }
      })

      repeat(remainingAddPicks)(() => {
        const p = popUnproposedPokemon()
        if (p) {
          this.state.shop.addAdditionalPokemon(p, this.state)
        }
      })

      // update regional pokemons in case some regional variants of add picks are now available
      this.state.players.forEach((p) => p.updateRegionalPool(this.state, false))
    }

    this.state.players.forEach((player: Player) => {
      if (!player.alive) return
      applyScheduledBlessingGrants(player, this.state)
      applyRecurringBlessingGrants(player, this.state)
      checkBlessingQuests(player, this.state)
      updatePrismaticQuests(player)
      if (ItemCarouselStages.includes(this.state.stageLevel)) {
        applyBlessingTrigger(player, this.state, BlessingTrigger.CAROUSEL_END)
      }
    })

    if (
      this.state.blessingsEnabled &&
      !this.room.testLab &&
      (this.state.blessingsUnderTest.length > 0 ||
        isBlessingSelectionStage(
          this.state.stageLevel,
          this.state.jirachiWishSelection
        ))
    ) {
      // Jirachi's extra selection is a side roll on the stage 4 pool: it keeps
      // the stage 4 -> 12 tier chain the wiki odds table shows
      const isJirachiWishSelection =
        this.state.jirachiWishSelection &&
        this.state.stageLevel === JIRACHI_WISH_SELECTION_STAGE
      const poolStage = isJirachiWishSelection
        ? BLESSING_SELECTION_STAGES[0]
        : this.state.stageLevel
      /* the sandbox still rolls, since forcing a tier there can leave the
         under-test list with nothing to propose */
      const lobbyTier =
        this.state.prismaticWishes && this.state.blessingsUnderTest.length === 0
          ? BlessingTier.PRISMATIC
          : rollBlessingTier(
              this.state.blessingsUnderTest,
              isJirachiWishSelection
                ? undefined
                : this.state.previousBlessingTier
            )
      if (!isJirachiWishSelection) this.state.previousBlessingTier = lobbyTier
      const heroBlessingsDrawnThisSelection = new Set<Blessing>()
      this.state.players.forEach((player: Player) => {
        if (player.isBot || !player.alive) return
        const tierAfterLoan = applyLoanSharkTier(player, lobbyTier)
        if (tierAfterLoan === null) return
        const playerTier = peekGreedyWishTier(player, tierAfterLoan)
        const blessingPool = getBlessingsAvailable(
          playerTier,
          poolStage,
          player,
          this.state.getDoubleUpPartner(player),
          this.state.blessingsUnderTest
        ).filter(
          (blessing) =>
            this.state.blessingsUnderTest.length > 0 ||
            !heroBlessingsDrawnThisSelection.has(blessing)
        )
        if (blessingPool.length === 0) return
        consumeGreedyWishTier(player, tierAfterLoan)
        offerBlessingChoice(player, blessingPool, poolStage)
          .filter(isHeroBlessing)
          .forEach((hero) => heroBlessingsDrawnThisSelection.add(hero))
      })
    }

    if (
      this.state.gameMode === GameMode.DOUBLE_UP &&
      ArmoryAssistStages.includes(this.state.stageLevel) &&
      !this.state.gameFinished
    ) {
      this.state.time += ARMORY_ASSIST_EXTRA_TIME
      const firstGroup: Player[] = []
      const secondGroup: Player[] = []
      // Make groups by user id
      this.state.players.forEach((p) => {
        if (p.id < p.doubleUpPartnerId) firstGroup.push(p)
        else secondGroup.push(p)
      })
      const partnersToPrompt =
        this.state.stageLevel === ArmoryAssistStages[0] ||
        this.state.stageLevel === ArmoryAssistStages[2]
          ? firstGroup
          : secondGroup

      partnersToPrompt.forEach((p) => offerGiftChoice(p, this.state))
    }

    if (
      this.state.stageLevel === SEASON_OF_GIVING_STAGE &&
      !this.state.gameFinished
    ) {
      const givers = schemaValues(this.state.players).filter(
        (p) =>
          p.alive &&
          p.blessings.includes(Blessing.SEASON_OF_GIVING) &&
          this.state.getDoubleUpPartner(p)?.alive
      )
      if (givers.length > 0) this.state.time += ARMORY_ASSIST_EXTRA_TIME
      givers.forEach((p) => offerGiftChoice(p, this.state))
    }

    const commands = new Array<Command>()

    this.state.players.forEach((p) => this.updatePlayerBetweenStages(p))

    if (!this.room.testLab) this.spawnWanderingPokemons()

    // PvE stage initialization
    const pveStageBase = getPveStage(this.state, this.state.stageLevel)
    if (pveStageBase) {
      const allOptions = pveStageBase.variants
        ? [pveStageBase, ...pveStageBase.variants]
        : [pveStageBase]
      const rolled =
        this.state.pveVariantIndexByStage.get(`${this.state.stageLevel}`) ?? 0
      this.state.currentPveVariantIndex =
        rolled < allOptions.length ? rolled : 0

      this.state.shinyEncounter =
        this.state.townEncounter === TownEncounters.CELEBI ||
        (this.state.specialGameRule === SpecialGameRule.SHINY_HUNTER &&
          pveStageBase.shinyChance !== undefined) ||
        chance(pveStageBase.shinyChance ?? 0)

      if (this.state.shinyEncounter && pveStageBase.baseIsShinyOnly) {
        this.state.currentPveVariantIndex = 0
        this.state.pveVariantIndexByStage.set(`${this.state.stageLevel}`, 0)
      }
    }

    // Kecleon previews each gift round one stage ahead
    const giftShopPreviewStages = [
      ArmoryAssistStages[0] - 1,
      ArmoryAssistStages[2] - 1
    ]
    if (
      giftShopPreviewStages.includes(this.state.stageLevel) &&
      this.state.gameMode === GameMode.DOUBLE_UP &&
      !this.state.gameFinished
    ) {
      this.state.players.forEach((player: Player) => {
        if (player.alive && !player.isBot) {
          player.spawnWanderingPokemon({
            pkm: Pkm.KECLEON_PURPLE,
            shiny: false,
            type: WandererType.DIALOG,
            behavior: WandererBehavior.SPECTATE,
            data: ""
          })
        }
      })
    }

    return commands
  }

  updatePlayerBetweenStages(player: Player) {
    const board = schemaValues(player.board)

    const explorersReturning = player.pokemonsExploring.filter(
      (e) => e.returnStage === this.state.stageLevel
    )

    explorersReturning.forEach((e) => {
      const pokemon = player.board.get(e.pokemonId)
      if (pokemon) {
        pokemon.action = PokemonActionState.IDLE
        const rolledSeed = pickRandomIn(Seeds)
        const bonus =
          pokemon.name === Pkm.GYARADOS
            ? null
            : rollExplorerBonusReward(pokemon.rarity)
        const client = this.room.clients.find((c) => c.auth.uid === player.id)

        if (pokemon.name === Pkm.CORVIKNIGHT) {
          const position = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
          if (position !== null) {
            const mareep = PokemonFactory.createPokemonFromName(
              Pkm.MAREEP,
              player
            )
            mareep.positionX = position
            mareep.positionY = 0
            player.board.set(mareep.id, mareep)
          }
        }

        this.room.clock.setTimeout(() => {
          const seed = player.addSeedToBag(rolledSeed)
          if (bonus) {
            if (bonus === Item.COIN) {
              player.addMoney(1, true, null)
              client?.send(Transfer.PLAYER_INCOME, 1)
            } else if (bonus === Item.NUGGET) {
              player.addMoney(3, true, null)
              client?.send(Transfer.PLAYER_INCOME, 3)
            } else if (bonus === Item.BIG_NUGGET) {
              player.addMoney(10, true, null)
              client?.send(Transfer.PLAYER_INCOME, 10)
            } else {
              player.items.push(bonus)
            }
          }
          if (pokemon.name === Pkm.GYARADOS) player.items.push(Item.RED_SCALE)
          if (client) {
            const dishes: Item[] = []
            if (seed) dishes.push(seed)
            if (bonus) dishes.push(bonus)
            if (pokemon.name === Pkm.GYARADOS) dishes.push(Item.RED_SCALE)
            if (dishes.length > 0) {
              client.send(Transfer.COOK, { pokemonId: pokemon.id, dishes })
            }
          }
        }, 2750)
      }
    })

    player.pokemonsExploring = player.pokemonsExploring.filter(
      (e) => e.returnStage > this.state.stageLevel
    )

    if (explorersReturning.length > 0) {
      this.room.checkEvolutionsAfterPokemonAcquired(player.id)
      player.grantLetterIfEligible()
    }

    // Encounter effects
    if (
      player.items.includes(Item.TREASURE_BOX) &&
      player.life <= TREASURE_BOX_LIFE_THRESHOLD
    ) {
      removeInArray(player.items, Item.TREASURE_BOX)

      let rewards: Item[] = []
      let rewardsIcons: Item[] | undefined = undefined
      switch (this.state.treasureBoxRewardGiven) {
        case "sweets":
          rewardsIcons = [Item.SWEETS]
          rewards = pickNRandomIn(Sweets, 5)
          break
        case "itemComponents":
          rewards = pickNRandomIn(ItemComponents, 4)
          break
        case "componentsAndTickets":
          rewards = [
            ...pickNRandomIn(ItemComponents, 2),
            Item.RECYCLE_TICKET,
            Item.EXCHANGE_TICKET
          ]
          break
        case "craftableItems":
          rewards = pickNRandomIn(CraftableNoStonesOrScarves, 2)
          break
        case "mushrooms":
          rewardsIcons = [Item.MUSHROOMS]
          rewards = [Item.TINY_MUSHROOM, Item.BIG_MUSHROOM, Item.BALM_MUSHROOM]
          break
        case "goldBow":
          rewards = [Item.GOLD_BOW]
          break
        case "gold":
        default:
          rewards = [Item.BIG_NUGGET]
          break
      }

      player.spawnWanderingPokemon({
        pkm: Pkm.XATU,
        shiny: false,
        type: WandererType.DIALOG,
        behavior: WandererBehavior.SPECTATE,
        data: (rewardsIcons ?? rewards).join(";"),
        delay: 3000
      })

      setTimeout(() => {
        if (rewards[0] === Item.BIG_NUGGET) {
          const moneyGained = 10
          player.addMoney(moneyGained, true, null)
          const client = this.room.clients.find(
            (cli) => cli.auth.uid === player.id
          )
          client?.send(Transfer.PLAYER_INCOME, moneyGained)
        } else {
          player.items.push(...rewards)
        }
      }, 10000)
    }

    while (player.items.includes(Item.LEFTOVERS)) {
      player.items.splice(player.items.indexOf(Item.LEFTOVERS), 1)
    }

    // Run after old Leftovers expire, otherwise Sweet Treats' newly converted
    // Leftovers would be removed immediately by the cleanup above.
    if (player.blessings?.includes(Blessing.SWEET_TREATS)) {
      grantSweetTreat(player)
    }

    player.fastFoodDishes.forEach((delivery) => delivery.roundsLeft--)
    player.fastFoodDishes
      .filter((delivery) => delivery.roundsLeft <= 0)
      .forEach((delivery) => {
        const index = player.items.indexOf(delivery.dish)
        if (index >= 0) {
          player.items.splice(index, 1)
          player.items.push(Item.LEFTOVERS)
        }
      })
    player.fastFoodDishes = player.fastFoodDishes.filter(
      (delivery) => delivery.roundsLeft > 0
    )

    const rottingItems: Map<Item, Item> = new Map([
      // order matters to not convert several times in a row
      [Item.SIRUPY_APPLE, Item.LEFTOVERS],
      [Item.SWEET_APPLE, Item.SIRUPY_APPLE],
      [Item.TART_APPLE, Item.SWEET_APPLE]
    ])

    for (const rottingItem of rottingItems.keys()) {
      while (player.items.includes(rottingItem as Item)) {
        const index = player.items.indexOf(rottingItem)
        const newItem = rottingItems.get(rottingItem)
        if (index >= 0 && newItem) {
          // SEE https://github.com/colyseus/schema/issues/192
          player.items.splice(index, 1)
          player.items.push(newItem)
        }
      }
    }

    if (
      player.pokemonsTrainingInDojo.some(
        (p) => p.returnStage === this.state.stageLevel
      )
    ) {
      const returningPokemons = player.pokemonsTrainingInDojo.filter(
        (p) => p.returnStage === this.state.stageLevel
      )
      returningPokemons.forEach((p) => {
        const substitute = schemaValues(player.board).find(
          (s) => s.name === Pkm.SUBSTITUTE && s.id === p.pokemon.id
        )
        if (!substitute) return
        p.pokemon.hp += [50, 100, 150][p.ticketLevel - 1] ?? 0
        p.pokemon.maxHP += [50, 100, 150][p.ticketLevel - 1] ?? 0
        p.pokemon.atk += [5, 10, 15][p.ticketLevel - 1] ?? 0
        p.pokemon.ap += [15, 30, 45][p.ticketLevel - 1] ?? 0
        p.pokemon.positionX = substitute.positionX
        p.pokemon.positionY = substitute.positionY
        player.board.delete(substitute.id)
        player.board.set(p.pokemon.id, p.pokemon)
        /* Set schemas needs to be reset to fix reactivity issues ; bug on Colyseus Schema ? */
        p.pokemon.types = new SetSchema<Synergy>(schemaValues(p.pokemon.types))
        p.pokemon.items = new SetSchema<Item>(schemaValues(p.pokemon.items))

        this.room.checkEvolutionsAfterPokemonAcquired(player.id)
        if (player.blessings?.includes(Blessing.TRAINING_MONTAGE)) {
          player.items.push(Item.BRONZE_DOJO_TICKET)
        }
        player.pokemonsTrainingInDojo.splice(
          player.pokemonsTrainingInDojo.indexOf(p),
          1
        )
      })
    }

    // Synergy effects on stage start
    player.synergies
      .getActiveSynergyTiers()
      .flatMap((synergyTier: EffectEnum) => SynergyEffects[synergyTier])
      .filter((p) => p instanceof OnStageStartEffect)
      .forEach((effect) => effect.apply({ player, room: this.room }))

    /* TREASURE_TRAIL and ARCHEOLOGY dig without Ground. Skipped when Ground is
       active, since the loop above already ran the same effect */
    if (
      (player.blessings?.includes(Blessing.TREASURE_TRAIL) ||
        player.blessings?.includes(Blessing.ARCHEOLOGY)) &&
      getSynergyTier(player.synergies, Synergy.GROUND) === 0
    ) {
      groundDigEffect.apply({ player, room: this.room })
    }

    // Pokemon effects on stage start
    board.forEach((pokemon) => {
      // Passives updating every stage
      const passiveEffects =
        PassiveEffects[pokemon.passive]?.filter(
          (p) => p instanceof OnStageStartEffect
        ) ?? []
      passiveEffects.forEach((effect) =>
        effect.apply({ pokemon, player, room: this.room })
      )

      // Held item effects on stage start
      const itemEffects =
        schemaValues(pokemon.items)
          .flatMap((item) => ItemEffects[item])
          ?.filter((p) => p instanceof OnStageStartEffect) ?? []
      itemEffects.forEach((effect) =>
        effect.apply({ pokemon, player, room: this.room })
      )

      // AWAKENING: crystallise a charging weather rock one third per stage. The
      // rock stays locked to the Pokémon while the bar fills and only pops off
      // back to the bench once it is full (the Pokémon shatters into its
      // awakened state) — never mid-charge.
      // Crystallisation only progresses while the Pokémon is fielded on the
      // board, or is the Crystal Guardian on the Tide Guardian chair; a
      // charging Pokémon parked on the bench simply pauses.
      if (
        pokemon.awakeningRock !== "" &&
        (!isOnBench(pokemon) || isCrystalGuardian(pokemon, player))
      ) {
        if (!canCrystallise(pokemon, player)) {
          pokemon.awakeningRock = ""
          pokemon.awakeningCharge = 0
          player.updateWeatherRocks()
        } else {
          const chargeNeeded =
            3 -
            (player.blessings?.includes(Blessing.GEM_HARVEST)
              ? GEM_HARVEST_CHARGE_REDUCTION
              : 0)
          pokemon.awakeningCharge = Math.min(3, pokemon.awakeningCharge + 1)
          if (pokemon.awakeningCharge >= chargeNeeded) {
            const crystalRock = pokemon.awakeningRock as Awakening
            if (isCrystalGuardian(pokemon, player)) {
              pokemon.applyStat(Stat.HP, CRYSTAL_GUARDIAN_MAX_HP_PER_CRYSTAL)
              player.advanceMegaQuest(Blessing.CRYSTAL_GUARDIAN)
            }
            // Crystal Guardian: only the first crystal awakens; later ones just
            // add their synergy, so the unit keeps a single awakening effect
            if (pokemon.awakening === Awakening.NONE) {
              pokemon.awakening = crystalRock
              player.advanceMegaQuest(Blessing.COVER_ME_IN_DIAMONDS)
            } else {
              const crystalRockSynergy = AwakeningTypes[crystalRock]
              if (crystalRockSynergy) {
                pokemon.keptSynergies.push(crystalRockSynergy)
              }
            }
            pokemon.awakeningRock = ""
            // rock freed → resync weather rocks so it returns to the bench
            player.updateWeatherRocks()
            // recompute synergies now so the awakened type shows immediately,
            // without waiting for the next board interaction
            player.updateSynergies()
            /* GEM_HARVEST: the crystal leaves behind a gem of its own type.
               Kept last so the awakening itself completes regardless */
            if (player.blessings?.includes(Blessing.GEM_HARVEST)) {
              const crystalSynergy = AwakeningTypes[crystalRock]
              const gem = crystalSynergy ? GemBySynergy[crystalSynergy] : null
              // a gem grants its synergy through bonusSynergies, not by being held
              if (gem) grantSynergyAwareItem(player, gem)
            }
          }
        }
      }

      // Condition based evolutions on stage start
      if (
        pokemon.evolutionRule.type === EvolutionRuleType.STATE ||
        pokemon.evolutionRule.type === EvolutionRuleType.STACK
      ) {
        EvolutionManager.tryEvolve(pokemon, player, this.state)
      }
    })

    // Unholdable item effects on stage start
    player.items.forEach((item) => {
      const itemEffects =
        ItemEffects[item]?.filter((p) => p instanceof OnStageStartEffect) ?? []
      itemEffects.forEach((effect) => effect.apply({ player, room: this.room }))
    })

    cookPackedLunch(player, this.room)
  }

  removeUnitsOverTeamSize() {
    this.state.players.forEach((player) => {
      if (player.isBot || !player.alive) return
      const fieldedUnits = schemaValues(player.board).filter(
        (pokemon) => pokemon.positionY !== 0
      )
      const isMega = (pokemon: Pokemon) =>
        isWishMega(pokemon.name, player.blessings)
      if (!fieldedUnits.some(isMega)) return

      const isOverTeamSize = () =>
        this.room.getTeamSize(player.board, player.blessings) >
        player.experienceManager.level
      const weakestFirst = fieldedUnits
        .filter(
          (pokemon) =>
            !isMega(pokemon) &&
            pokemon.canBeBenched &&
            getTeamSlots(pokemon, player.blessings) > 0
        )
        .sort((a, b) => getUnitScore(a) - getUnitScore(b))

      for (const pokemon of weakestFirst) {
        if (!isOverTeamSize()) break
        const benchX = getFirstAvailablePositionInBench(
          player.board,
          getBenchSize(player.blessings)
        )
        if (benchX !== null) {
          const oldX = pokemon.positionX
          const oldY = pokemon.positionY
          pokemon.positionX = benchX
          pokemon.positionY = 0
          onPokemonChangePosition({
            pokemon,
            newX: benchX,
            newY: 0,
            oldX,
            oldY,
            player,
            state: this.state,
            room: this.room
          })
        } else if (canPlayerSell(player, pokemon)) {
          sellPokemon(this.room, player, pokemon)
        }
      }
      player.updateSynergies()
      player.boardSize = this.room.getTeamSize(player.board, player.blessings)
    })
  }

  checkForLazyTeam() {
    // force move on board some units if room available
    this.state.players.forEach((player, key) => {
      if (player.isBot) return

      const teamSize = this.room.getTeamSize(player.board, player.blessings)
      const maxTeamSize = player.experienceManager.level
      if (teamSize < maxTeamSize) {
        const numberOfPokemonsToMove = maxTeamSize - teamSize
        for (let i = 0; i < numberOfPokemonsToMove; i++) {
          const freeSlots =
            maxTeamSize - this.room.getTeamSize(player.board, player.blessings)
          const pokemon = schemaValues(player.board)
            .filter(
              (p) =>
                isOnBenchOutsideTideGuardianSlot(p) &&
                p.canBePlaced &&
                !isPokemonManifestationLocked(player, p.id) &&
                !isUniqueFieldCapReached(player, p) &&
                ![
                  PokemonActionState.EXPLORING,
                  PokemonActionState.DIGGING
                ].includes(p.action) &&
                /* TEMPLE_OF_LANGUAGE Unown are free to field, so autofill would
                   otherwise dump every one of them onto the board */
                getTeamSlots(p, player.blessings) > 0 &&
                getTeamSlots(p, player.blessings) <= freeSlots
            )
            .sort((a, b) => a.positionX - b.positionX)[0]
          if (pokemon) {
            const coordinates = getFirstAvailablePositionOnBoard(
              player.board,
              pokemon.types.has(Synergy.DARK) && pokemon.range === 1
                ? 3
                : pokemon.range
            )

            if (coordinates) {
              const oldX = pokemon.positionX
              const oldY = pokemon.positionY
              pokemon.positionX = coordinates[0]
              pokemon.positionY = coordinates[1]
              onPokemonChangePosition({
                pokemon,
                newX: coordinates[0],
                newY: coordinates[1],
                oldX,
                oldY,
                player,
                state: this.state,
                room: this.room
              })
            }
          }
        }
        if (numberOfPokemonsToMove > 0) {
          player.updateSynergies()
          player.boardSize = this.room.getTeamSize(player.board, player.blessings)
        }
      }
    })
  }

  stopPickingPhase() {
    this.state.players.forEach((player) => {
      // auto pick choices if player did not choose in time
      const autoPickChoices: PlayerChoiceType[] = [
        "addPick",
        "item",
        "starter",
        "unique",
        "legendary",
        "evolution_lab_reward",
        /* a blessing choice left open is a blessing banked: its scheduled
           grants all fire at once when it is finally picked ten stages later */
        "blessing",
        "glorious_battle",
        "supply",
        "starter_choice",
        "wild_card"
      ]
      player.choices
        .filter((choice) => autoPickChoices.includes(choice.type))
        .forEach((choice) => {
          const nbOptions =
            choice.type === "evolution_lab_reward"
              ? choice.rewards.length
              : choice.pokemons.length ||
                choice.items.length ||
                choice.blessings.length
          if (nbOptions === 0) return
          /* same rule the client greys the card out with: a blessing that has
             to land a pokemon on a full bench is refused, which would leave
             the choice pending and bank it into the next stage */
          const benchIsFull = getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) === 0
          const isPickable = (optionIndex: number) =>
            choice.type !== "blessing" ||
            !benchIsFull ||
            Blessings[choice.blessings[optionIndex]]
              ?.grantsPokemonImmediately !== true

          const firstPick = randomBetween(0, nbOptions - 1)
          for (let offset = 0; offset < nbOptions; offset++) {
            const optionIndex = (firstPick + offset) % nbOptions
            if (!isPickable(optionIndex)) continue
            this.room.pickChoice(player.id, choice.id, optionIndex, true)
            const stillPending =
              player.choices.findIndex((c) => c.id === choice.id) !== -1
            if (!stillPending) break
          }
        })
      if (player.blessingsRef) player.blessingsRef.thinkFastActive = false

      // an unanswered gift is lost, not held into later stages
      player.choices
        .filter((choice) => choice.type === "armory_assist")
        .forEach((choice) => removeInArray(player.choices, choice))
      dismissGuildRewardVisitor(player)
    })
  }

  stopFightingPhase() {
    const isPVE = isPveStage(this.state, this.state.stageLevel)

    this.state.simulations.forEach((simulation) => {
      if (!simulation.finished) {
        simulation.onFinish()
      }
    })
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      grantRobinGemsForFinishedDoubleUpSimulations(this.state)
    } else if (!isPVE) {
      this.state.players.forEach((player) => {
        if (player.alive) grantRobinGemsReward(player, this.state)
      })
    }
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      const lifeBeforeDoubleUpDamage = new Map<string, number>()
      this.state.players.forEach((player) =>
        lifeBeforeDoubleUpDamage.set(player.id, player.life)
      )
      this.applyDoubleUpDamage()
      this.syncTeamLife()
      // partners share one life total, so each Shield Supply counts the
      // team's loss, not only the fight its owner lost
      this.state.players.forEach((player) => {
        const lifeLost =
          (lifeBeforeDoubleUpDamage.get(player.id) ?? player.life) -
          player.life
        player.advanceSupply(Blessing.SHIELD_SUPPLY, lifeLost)
      })
      this.room.rankPlayers()
    }

    // Double Up: countdown Prison Bottle cooldown
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      this.state.players.forEach((player: Player) => {
        advanceTinkatonRest(player)
        if (player.alive && player.doubleUpSendCooldown > 0) {
          player.doubleUpSendCooldown--
          if (player.doubleUpSendCooldown === 0) {
            player.items.push(Item.PRISON_BOTTLE)
          }
        }
      })
    }
    // stop all simulations
    this.state.simulations.forEach((simulation) => {
      simulation.stop()
    })

    this.state.players.forEach(onFossilUnlockCombatEnd)

    this.computeAchievements()
    this.checkDeath()
    const isGameFinished = this.checkEndGame()

    if (!isGameFinished) {
      this.state.stageLevel += 1
      this.room.setMetadata({ stageLevel: this.state.stageLevel })
      this.computeIncome(isPVE)
      this.state.players.forEach((player: Player) => {
        settleUniqueImbalance(player, this.state)
        clearPassingWanderers(player)
        if (player.alive) {
          // Fake bots XP bar
          if (player.isBot) {
            player.experienceManager.level = max(9)(
              Math.round(this.state.stageLevel / 2)
            )
          }

          /* Guide rewards are the lesson's item timeline, so they are handed
             over whether the sparring match was won or lost. */
          const guideRewards = getGuideStageRewards(
            this.state,
            this.state.stageLevel - 1
          )
          if (guideRewards.length > 0 && !player.isBot) {
            guideRewards.forEach((item) => player.items.push(item))
          }

          // Give PVE rewards to players
          if (isPVE && player.history.at(-1)?.result === BattleResult.WIN) {
            while (player.pveRewards.length > 0) {
              const reward = player.pveRewards.pop()!
              player.items.push(reward)
            }

            if (player.pveRewardsPropositions.length > 0) {
              player.choices.push(
                new PlayerChoice({
                  type: "item",
                  items: schemaValues(player.pveRewardsPropositions),
                  isPveReward: true,
                  // SIX_PACK: each item option comes paired with a second item
                  items2:
                    player.pveRewardsPropositions2.length > 0
                      ? schemaValues(player.pveRewardsPropositions2)
                      : undefined
                })
              )
              player.pveRewardsPropositions.clear()
              player.pveRewardsPropositions2.clear()
            }
          }

          if (isPVE && this.state.stageLevel - 1 === GUILD_STAGE) {
            settleGuildBounty(
              player,
              player.history.at(-1)?.result === BattleResult.WIN,
              this.state
            )
          }

          applyBlessingTrigger(
            player,
            this.state,
            isPVE ? BlessingTrigger.PVE_END : BlessingTrigger.PVP_END
          )

          this.spawnBabyEggs(player, isPVE)

          // Update Pokémon that have special effects between stages
          player.board.forEach((pokemon, key) => {
            if (pokemon.evolutionRule?.type === EvolutionRuleType.HATCH) {
              EvolutionManager.updateHatch(pokemon, player)
            }

            if (pokemon.action === PokemonActionState.TRAINING) {
              // the masters coach from anywhere they are owned, bench included
              const coaches = schemaValues(player.board)
              const coachedCritPower = coaches.some(
                (p) => p.passive === Passive.URSHIFU_SINGLE
              )
                ? URSHIFU_SINGLE_TRAINING_CRIT_POWER
                : 0
              const coachedSpeed = coaches.some(
                (p) => p.passive === Passive.URSHIFU_RAPID
              )
                ? URSHIFU_RAPID_TRAINING_SPEED
                : 0
              const trainsAbilityPower =
                this.state.trainingBagStatByPlayerId.get(player.id) === Stat.AP
              const train = (trainee: Pokemon) => {
                if (trainsAbilityPower) {
                  trainee.addAbilityPower(TRAINING_BAG_ABILITY_POWER)
                } else {
                  trainee.addAttack(TRAINING_BAG_ATTACK)
                }
                trainee.addMaxHP(
                  Math.ceil(0.1 * getPokemonData(trainee.name).hp)
                )
                trainee.addCritPower(coachedCritPower)
                trainee.addSpeed(coachedSpeed)
              }
              if (pokemon.name === Pkm.PIKACHU) {
                // the transform returns a new unit, so it claims the training
                train(player.transformPokemon(pokemon, Pkm.PIKACHU_LIBRE))
                return
              }
              train(pokemon)
              pokemon.action = PokemonActionState.IDLE
            }
          })

          // Refreshes effects (Tapu Terrains, or if player lost Psychic 6 after Unown diseappeared)
          player.updateSynergies()

          // Refreshes shop
          if (!player.isBot) {
            if (!player.shopLocked) {
              if (player.shop.every((p) => Unowns.includes(p))) {
                // player stayed on unown shop and did nothing, so we remove its free roll
                player.shopFreeRolls -= 1
              }
              if (player.bazaarShop && player.shopFreeRolls > 0) {
                // player left a bazaar shop untouched, so its free roll is spent
                player.shopFreeRolls -= 1
              }

              this.state.shop.assignShop(player, false, this.state)
            } else {
              this.state.shop.refillShop(player, this.state)
              player.shopLocked = false
              player.unownReminiscences = 0
            }
          }
        }
      })
      // Update Bots after unown deletion so unown in bot boards are not deleted
      this.state.botManager.updateBots()
    }
  }
  // a team plays two fights per round on one life total, so each lost fight
  // weighs half: on average the team loses as much as a solo player
  applyDoubleUpDamage() {
    const lostFightDamageByTeamId = new Map<string, number>()
    const addLostFightDamage = (
      losingPlayer: Player | undefined,
      opposingTeam: Simulation["blueTeam"]
    ) => {
      if (!losingPlayer || !losingPlayer.alive) return
      const teamId = losingPlayer.doubleUpTeamId || losingPlayer.id
      lostFightDamageByTeamId.set(
        teamId,
        (lostFightDamageByTeamId.get(teamId) ?? 0) +
          this.room.computeRoundDamage(opposingTeam, this.state.stageLevel)
      )
    }

    this.state.simulations.forEach((sim) => {
      if (sim.redPlayerId === "pve") return

      const isDraw = !sim.winnerId
      // a draw hurts both sides, as in solo
      if (isDraw || sim.winnerId === sim.redPlayerId) {
        addLostFightDamage(sim.bluePlayer, sim.redTeam)
      }
      if (sim.isGhostBattle) return
      if (isDraw || sim.winnerId === sim.bluePlayerId) {
        addLostFightDamage(sim.redPlayer, sim.blueTeam)
      }
    })

    this.state.players.forEach((player) => {
      if (!player.alive) return
      const lostFightDamage =
        lostFightDamageByTeamId.get(player.doubleUpTeamId || player.id) ?? 0
      const teamDamage = Math.ceil(lostFightDamage / 2)
      if (teamDamage <= 0) return
      player.life -= teamDamage
      const client = this.room.clients.find((c) => c.auth.uid === player.id)
      client?.send(Transfer.PLAYER_DAMAGE, teamDamage)
    })
  }

  syncTeamLife() {
    const teams = new Map<string, Player[]>()
    this.state.players.forEach((p) => {
      if (!p.doubleUpTeamId || !p.alive) return
      if (!teams.has(p.doubleUpTeamId)) teams.set(p.doubleUpTeamId, [])
      teams.get(p.doubleUpTeamId)!.push(p)
    })
    teams.forEach((players) => {
      const minLife = Math.min(...players.map((p) => p.life))
      players.forEach((p) => {
        p.life = minLife
      })
    })
  }

  stopTownPhase() {
    // the replay is over as soon as its carousel closes, so the next carousel
    // of the run is dealt normally again
    this.state.guideRewinding = false
    this.room.miniGame.stop(this.room.state, this.room)
    this.state.players.forEach((player: Player) => {
      const croagunk = [...player.wanderers.values()].find(
        (w) => w.type === WandererType.CROAGUNK_TRADE
      )
      if (croagunk) croagunk.data = "" // clear item before syncing
      clearPassingWanderers(player)
    })
    // need to clear item sprite when refunded (= failed trade)
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      this.state.players.forEach((player: Player) => {
        if (player.doubleUpTradeOffer) {
          player.items.push(player.doubleUpTradeOffer as Item)
          player.doubleUpTradeOffer = ""
          const croagunk = [...player.wanderers.values()].find(
            (w) => w.type === WandererType.CROAGUNK_TRADE
          )
          if (croagunk) croagunk.data = ""
        }
        if (player.alive) {
          const hasCroagunk = [...player.wanderers.values()].some(
            (w) => w.type === WandererType.CROAGUNK_TRADE
          )
          if (!hasCroagunk) {
            player.spawnWanderingPokemon({
              pkm: Pkm.CROAGUNK,
              shiny: false,
              type: WandererType.CROAGUNK_TRADE,
              behavior: WandererBehavior.SPECTATE
            })
          }
        }
      })
    }
  }

  initializeSecretBazaarPhase() {
    this.state.phase = GamePhaseState.TOWN
    this.room.miniGame.initializeSecretBazaar(this.state)
    this.state.time = this.state.hasMirrorWorld
      ? MIRROR_BAZAAR_DURATION
      : SECRET_BAZAAR_DURATION
    this.state.roundTime = Math.round(this.state.time / 1000)
  }

  initializeGuildPhase() {
    this.state.phase = GamePhaseState.TOWN
    this.room.miniGame.initializeGuild(this.state)
    this.state.time = GUILD_DURATION
    this.state.roundTime = Math.round(this.state.time / 1000)
  }

  initializeTownPhase() {
    this.state.phase = GamePhaseState.TOWN
    this.room.miniGame.initialize(this.state, this.room)

    const nbPlayersAlive = schemaValues(this.state.players).filter(
      (p) => p.alive
    ).length

    let minigamePhaseDuration = ITEM_CAROUSEL_BASE_DURATION
    if (PortalCarouselStages.includes(this.state.stageLevel)) {
      minigamePhaseDuration = PORTAL_CAROUSEL_BASE_DURATION
    } else if (this.state.stageLevel !== ItemCarouselStages[0]) {
      minigamePhaseDuration += nbPlayersAlive * 2000
    }
    if (this.state.townEncounter != null) {
      minigamePhaseDuration += 5000
    }
    this.state.time = minigamePhaseDuration

    this.state.players.forEach((player: Player) => {
      if (player.alive) {
        const itemsToSell = player.items.filter((item) =>
          isIn(ItemsSoldAtTown, item)
        )
        let totalMoneyGained = 0
        itemsToSell.forEach((item) => {
          player.money += ItemSellPricesAtTown[item] ?? 0
          totalMoneyGained += ItemSellPricesAtTown[item] ?? 0
          removeInArray<Item>(player.items, item)
        })
        if (totalMoneyGained > 0) {
          const client = this.room.clients.find(
            (cli) => cli.auth.uid === player.id
          )
          client?.send(Transfer.PLAYER_INCOME, totalMoneyGained)
        }
      }
    })
  }

  initializeFightingPhase() {
    this.state.simulations.clear()
    this.state.phase = GamePhaseState.FIGHT
    this.state.time = FIGHTING_PHASE_DURATION
    this.state.roundTime = Math.round(this.state.time / 1000)
    const { testLab } = this.room
    if (!testLab) updateLobby(this.room)
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      this.state.players.forEach((player: Player) => {
        if (player.doubleUpTradeOffer) {
          player.items.push(player.doubleUpTradeOffer as Item)
          player.doubleUpTradeOffer = ""
        }
      })
    }
    this.state.players.forEach((player: Player) => {
      if (player.alive) {
        player.registerPlayedPokemons()
        player.checkDerpyTitle()
        onFossilUnlockCombatStart(player)
        // the board quests read the locked combat board, so rotating
        // synergies between rounds still counts toward Indecision
        checkFullSpectrumReward(player, this.state)
        checkIndecisionSynergies(player)
        updatePrismaticQuests(player)
        recordLineUpQuest(player)
        sendTeddiursasExploring(player, this.state.stageLevel)
        if (player.blessings.includes(Blessing.SEASONAL_HERD)) {
          unlockNextSeasonalHerdDeerling(player, this.state)
        }
      }
    })
    if (this.room.dailyDuel || this.room.tournamentFinal) {
      this.room.championRunRecorder.recordStage(
        this.state.players.values(),
        this.state.stageLevel
      )
    }
    // pick-phase effects ran on the champions' boards too, and their
    // recorded stats already include that growth
    this.state.botManager.reloadChampionBoards()

    // an unanswered question counts as a wrong answer
    this.state.players.forEach((player: Player) => {
      player.choices
        .filter((choice) => choice.type === "scribble_quiz")
        .forEach((choice) => removeInArray(player.choices, choice))
    })

    recordReflections(this.state)

    const pveStageBase = this.state.finale
      ? null
      : getPveStage(this.state, this.state.stageLevel)
    if (pveStageBase) {
      const pveStage = resolvePveStage(
        pveStageBase,
        this.state.currentPveVariantIndex
      )

      // In Double Up, both players of a team fight together in one shared
      // fight against a strengthened PVE encounter
      const groups: Player[][] = []
      if (this.state.gameMode === GameMode.DOUBLE_UP) {
        const teams = new Map<string, Player[]>()
        this.state.players.forEach((player: Player) => {
          if (!player.alive) return
          if (player.doubleUpTeamId) {
            if (!teams.has(player.doubleUpTeamId)) {
              teams.set(player.doubleUpTeamId, [])
            }
            teams.get(player.doubleUpTeamId)!.push(player)
          } else {
            groups.push([player])
          }
        })
        teams.forEach((teamPlayers) => groups.push(teamPlayers))
      } else {
        this.state.players.forEach((player: Player) => {
          if (player.alive) groups.push([player])
        })
      }

      groups.forEach((group) => {
        // at GUILD_STAGE of a Guild game, everyone fights their own guardian
        const guardianStages = getGuildGuardianStages(
          pveStage,
          getGuildGuardianBounties(
            this.state,
            this.state.stageLevel,
            group.map((player) => player.id)
          )
        )
        const reflection = getReflection(this.state, group[0])
        group.forEach((player) => {
          const bounty = getChosenGuildBounty(this.state, player.id)
          const playerStage =
            guardianStages.find(
              (stage) => stage.name === `item.${bounty}`
            ) ?? pveStage
          player.forgottenPvePokemon = null
          player.forgottenPveItems = []
          player.opponentId = "pve"
          player.opponentName = playerStage.name
          player.opponentAvatar = getAvatarString(
            PkmIndex[playerStage.avatar],
            this.state.shinyEncounter,
            playerStage.emotion
          )
          /* Slowking is running the class, not ambushing anyone. The stages a
             guide reuses from the real game keep their WILD label. */
          player.opponentTitle =
            this.state.gameMode === GameMode.GUIDE &&
            !isGuideWildStage(this.state.stageLevel)
              ? "TEACHER"
              : "WILD"
          if (reflection) {
            player.opponentName = "mirror_world.reflection"
            player.opponentAvatar = player.avatar
            player.opponentTitle = ""
          }
          player.team = Team.BLUE_TEAM

          /* A guide's components come from its own timeline, so the wild
             rounds it reuses must not also hand out their usual drops - the
             lesson's text names exactly what is in the inventory. */
          const isGuide = this.state.gameMode === GameMode.GUIDE
          const rewards = isGuide
            ? ([] as Item[])
            : (playerStage.getRewards?.(player, this.state.shinyEncounter) ??
              ([] as Item[]))
          resetArraySchema(player.pveRewards, rewards)

          const gaveShinyItemReward = rewards.some((item) =>
            isIn(ShinyItems, item)
          )

          const wantsShinyPropositions =
            !gaveShinyItemReward &&
            this.state.shinyEncounter &&
            this.state.stageLevel > 1
          const rewardsPropositions = isGuide
            ? ([] as Item[])
            : wantsShinyPropositions
              ? pickNRandomIn(ShinyItems, 3)
              : (playerStage.getRewardsPropositions?.(player, false) ??
                ([] as Item[]))

          resetArraySchema(player.pveRewardsPropositions, rewardsPropositions)

          // SIX_PACK: pair each reward proposition with a second item —
          // a component early, but a full/completed item after stage 20
          const sixPackPairPool =
            this.state.stageLevel > PortalCarouselStages[2]
              ? CraftableItemsNoScarves
              : ItemComponentsNoScarf
          const rewardsPropositions2 =
            this.state.specialGameRule === SpecialGameRule.SIX_PACK
              ? rewardsPropositions.map(() => pickRandomIn(sixPackPairPool))
              : []
          resetArraySchema(
            player.pveRewardsPropositions2,
            rewardsPropositions2
          )
        })

        const [player, partner] = group
        const [firstStage, ...otherGuardianStages] =
          guardianStages.length > 0 ? guardianStages : [pveStage]
        const reflectionOwner =
          reflection && makeReflectionOwner(reflection, player, this.state)
        const pveBoard =
          reflectionOwner?.board ??
          PokemonFactory.makePveBoard(
            firstStage,
            this.state.shinyEncounter,
            this.state.townEncounter
          )
        otherGuardianStages.forEach((stage) =>
          PokemonFactory.makePveBoard(
            stage,
            this.state.shinyEncounter,
            this.state.townEncounter
          ).forEach((guardian) => pveBoard.set(guardian.id, guardian))
        )
        if (group.length > 1 && !reflection) {
          PokemonFactory.scalePveBoardForDoubleUp(
            pveBoard,
            group,
            this.state.stageLevel
          )
        }
        const weather = getWeather(
          player,
          partner ?? null,
          pveBoard,
          false,
          this.state.townEncounters.has(Pkm.CASTFORM)
        )
        const simulation = new Simulation(
          crypto.randomUUID(),
          this.room,
          player,
          reflectionOwner ?? {
            id: "pve",
            board: pveBoard,
            effects: buildPveEffects(pveBoard)
          },
          this.state.stageLevel,
          weather,
          false,
          partner
        )
        group.forEach((p) => {
          p.simulationId = simulation.id
        })
        if (reflectionOwner) {
          reflectionOwner.simulationId = simulation.id
          callMirrorWorldAlly(simulation)
        }
        this.state.simulations.set(simulation.id, simulation)
        simulation.start()
      })
    } else {
      const matchups =
        testLab?.matchup ??
        (this.state.gameMode === GameMode.DOUBLE_UP
          ? selectDoubleUpMatchups(this.state)
          : selectMatchups(this.state))
      this.state.simulationPaused = !testLab // 2 seconds pause for portal transition animation

      matchups.forEach((matchup) => {
        const { bluePlayer, redPlayer, ghost } = matchup
        const weather =
          testLab?.settings.weather ??
          getWeather(
            bluePlayer,
            redPlayer,
            redPlayer.board,
            ghost,
            this.state.townEncounters.has(Pkm.CASTFORM)
          )
        const simulationId = crypto.randomUUID()

        bluePlayer.simulationId = simulationId
        bluePlayer.team = Team.BLUE_TEAM
        bluePlayer.opponentId = redPlayer.id
        bluePlayer.opponentName = matchup.ghost
          ? `Ghost of ${redPlayer.name}`
          : redPlayer.name
        bluePlayer.opponentAvatar = redPlayer.avatar
        bluePlayer.opponentTitle = redPlayer.title ?? ""

        if (!matchup.ghost) {
          redPlayer.simulationId = simulationId
          redPlayer.team = Team.RED_TEAM
          redPlayer.opponentId = bluePlayer.id
          redPlayer.opponentName = bluePlayer.name
          redPlayer.opponentAvatar = bluePlayer.avatar
          redPlayer.opponentTitle = bluePlayer.title ?? ""
        }

        const simulation = new Simulation(
          simulationId,
          this.room,
          bluePlayer,
          redPlayer,
          this.state.stageLevel,
          weather,
          matchup.ghost
        )

        this.state.simulations.set(simulation.id, simulation)
        if (testLab) {
          simulation.start()
          return
        }
        setTimeout(() => {
          this.state.simulationPaused = false
          simulation.start()
        }, 2500) // 2 seconds for portal transition animation, 500 ms for latency
      })
    }

    /* after every simulation exists, so each player's side is known */
    anchorPlayerAvatars(this.state)

    if (this.state.specialGameRule === SpecialGameRule.TOWN_FESTIVAL) {
      this.state.simulations.forEach((simulation) => {
        const unown = pickRandomIn(UnownsForScribble)
        ;[
          simulation.bluePlayer,
          simulation.bluePartnerPlayer,
          simulation.redPlayer
        ].forEach((player) => {
          if (
            !player ||
            (simulation.isGhostBattle && player === simulation.redPlayer)
          )
            return
          const wanderer = player.spawnWanderingPokemon({
            pkm: unown,
            shiny: false,
            type: WandererType.UNOWN_SPELL,
            behavior: WandererBehavior.SPECTATE
          })
          this.clock.setTimeout(() => {
            player.wanderers.delete(wanderer.id)
            if (simulation.finished) return
            const caster = new PokemonEntity(
              PokemonFactory.createPokemonFromName(unown),
              9,
              2,
              player.team,
              simulation
            )
            castAbility(
              AbilityStrategies[caster.skill],
              caster,
              simulation.board,
              null,
              false
            )
          }, 10000)
        })
      })
    }
  }

  spawnWanderingPokemons() {
    if (this.state.gameFinished) return
    const isPVE = isPveStage(this.state, this.state.stageLevel)

    this.state.players.forEach((player: Player) => {
      if (player.alive && !player.isBot) {
        const client = this.room.clients.find(
          (cli) => cli.auth.uid === player.id
        )
        if (!client) return

        if (chance(UNOWN_ENCOUNTER_CHANCE)) {
          if (isHalloweenGhostSeason()) {
            player.spawnWanderingPokemon({
              pkm: HALLOWEEN_GHOST_WANDERER,
              // the Ghost has no shiny sprite
              shiny: false,
              type: WandererType.HALLOWEEN_GHOST,
              behavior: WandererBehavior.RUN_THROUGH,
              delay: Math.round((5 + 15 * Math.random()) * 1000)
            })
          } else {
            player.spawnWanderingPokemon({
              pkm: pickRandomIn(Unowns),
              shiny: chance(SHINY_UNOWN_ENCOUNTER_CHANCE),
              type: WandererType.UNOWN,
              behavior: WandererBehavior.RUN_THROUGH,
              delay: Math.round((5 + 15 * Math.random()) * 1000)
            })
          }
        }

        if (this.state.outlawStage != null) {
          const outlawPkm = simpleHashSeededCoinFlip(
            this.state.preparationId + "outlaw"
          )
            ? Pkm.DROWZEE
            : Pkm.TOGEPI_MAFIA
          if (this.state.stageLevel === this.state.outlawStage) {
            player.spawnWanderingPokemon({
              pkm: outlawPkm,
              shiny: false,
              type: WandererType.OUTLAW,
              behavior: WandererBehavior.RUN_THROUGH,
              delay: Math.round((5 + 15 * Math.random()) * 1000)
            })
          } else if (this.state.stageLevel < this.state.outlawStage) {
            const magnezoneChance = chance(this.state.stageLevel * 0.04)
            if (magnezoneChance) {
              player.spawnWanderingPokemon({
                pkm: Pkm.MAGNEZONE,
                shiny: false,
                type: WandererType.DIALOG,
                behavior: WandererBehavior.RUN_THROUGH,
                delay: Math.round((5 + 15 * Math.random()) * 1000)
              })
            } else {
              for (let i = 0; i < randomBetween(1, 3); i++) {
                player.spawnWanderingPokemon({
                  pkm: Pkm.MAGNEMITE,
                  shiny: false,
                  type: WandererType.DIALOG,
                  behavior: WandererBehavior.RUN_THROUGH,
                  delay: Math.round((5 + 15 * Math.random()) * 1000)
                })
              }
            }
          } else if (this.state.stageLevel > this.state.outlawStage) {
            removeInArray(player.items, Item.WANTED_NOTICE)
          }
        }

        if (
          isPVE &&
          player.blessings?.includes(Blessing.GOTTA_CATCH_EM_ALL)
        ) {
          const nbPokemonsToSpawn = Math.ceil(this.state.stageLevel / 2)
          for (let i = 0; i < nbPokemonsToSpawn; i++) {
            const pkm = this.state.shop.pickPokemon(
              player,
              this.state,
              -1,
              true
            )
            player.spawnWanderingPokemon({
              pkm,
              type: WandererType.CATCHABLE,
              behavior: WandererBehavior.RUN_THROUGH,
              delay: 4000 + i * 400
            })
          }
        }
      }
    })
  }

  spawnBabyEggs(player: Player, isPVE: boolean) {
    const hasBabyActive =
      player.effects.has(EffectEnum.HATCHER) ||
      player.effects.has(EffectEnum.BREEDER)
    const hasLostLastBattle =
      player.history.at(-1)?.result === BattleResult.DEFEAT
    let nbEggsFound = 0
    let givesLegendEgg = false

    if (hasLostLastBattle && hasBabyActive) {
      const EGG_CHANCE = 0.1
      const playerEggChanceStacked = player.eggChance
      const babies = schemaValues(player.board).filter(
        (p) => !isOnBench(p) && p.types.has(Synergy.BABY)
      )

      for (const baby of babies) {
        if (chance(EGG_CHANCE, baby)) {
          nbEggsFound++
        }
        if (player.effects.has(EffectEnum.HATCHER) && nbEggsFound === 0) {
          player.eggChance += max(0.2)(
            Math.pow(EGG_CHANCE, 1 - baby.luck / 100)
          )
        }
      }

      // Second chance with chance stacked after lose streaks
      if (
        nbEggsFound === 0 &&
        (player.effects.has(EffectEnum.BREEDER) ||
          chance(playerEggChanceStacked))
      ) {
        nbEggsFound = 1 // baby >= 5 guarantees at least 1 egg after a defeat
      }
    } else if (!isPVE) {
      // winning a PvP fight resets the stacked egg chance
      player.eggChance = 0
    }

    if (
      this.state.specialGameRule === SpecialGameRule.OMELETTE_COOK &&
      [2, 3, 4].includes(this.state.stageLevel)
    ) {
      nbEggsFound = 1
      givesLegendEgg = true
      // the hatch grants a Wish, which needs the player's blessing state
      if (!player.blessingsRef) {
        const owned = new PlayerBlessings()
        this.state.blessingsByPlayerId.set(player.id, owned)
        player.blessingsRef = owned
      }
    }

    for (let i = 0; i < nbEggsFound; i++) {
      if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) === 0) continue
      const egg = giveRandomEgg(player, false, this.state)
      if (egg && givesLegendEgg) egg.legendEgg = true
      if (player.effects.has(EffectEnum.HATCHER)) {
        player.eggChance = 0 // getting an egg resets the stacked egg chance
      }
    }
  }
}

export class OnOverwriteBoardCommand extends Command<GameRoom> {
  execute({
    playerId,
    board
  }: {
    playerId: string
    board: IDetailledPokemon[]
  }) {
    const player = this.room.state.players.get(playerId)
    if (!player || player.role !== Role.ADMIN) return
    player.board.clear()
    board.forEach((p) => {
      const pokemon = PokemonFactory.createPokemonFromName(p.name, p)
      pokemon.positionX = p.x
      pokemon.positionY = p.y
      pokemon.addItems(p.items, player)
      player.board.set(pokemon.id, pokemon)
    })
    player.updateSynergies()
    player.boardSize = this.room.getTeamSize(player.board, player.blessings)
  }
}

/* Replays the lesson's rewind stage with the taught pick already gone, so the
   player has to build the same item from the other component. Only the item is
   undone, not the whole run: everything else the player did on this stage was
   correct and stays. */
export class OnGuideRewindCommand extends Command<GameRoom> {
  execute() {
    const lesson = getGuideLesson(this.state)
    const rewind = lesson?.rewind
    if (!rewind || this.state.stageLevel !== rewind.stage) return

    const player = schemaValues(this.state.players).find((p) => !p.isBot)
    if (!player) return

    const holderFamily = rewind.holder ? PkmFamily[rewind.holder] : null

    const takeItemOffBoard = (item: Item, family: Pkm | null): boolean => {
      let removed = false
      player.board.forEach((pokemon) => {
        if (removed) return
        if (family && PkmFamily[pokemon.name] !== family) return
        if (!pokemon.items.has(item)) return
        pokemon.removeItems([item], player)
        removed = true
      })
      return removed
    }

    /* Unwind what the stage produced, looking at the holder it was built onto
       before the bag. An earlier stage can have put the same component on
       another unit - Carnivine and the Rowlet line both end up with a
       GREEN_ORB here - and taking it off the win condition instead would be
       silent and unrecoverable. A named holder is never overreached past. */
    rewind.takeBack.forEach((item) => {
      if (holderFamily && takeItemOffBoard(item, holderFamily)) return
      if (player.items.includes(item)) {
        removeInArray(player.items, item)
        return
      }
      if (!holderFamily) takeItemOffBoard(item, null)
    })
    // and hand the components back so the other branch is actually craftable
    rewind.restore.forEach((item) => player.items.push(item))

    this.state.guideRewinding = true
    this.state.phase = GamePhaseState.TOWN
    this.room.miniGame.initialize(this.state, this.room)
    this.state.time = ITEM_CAROUSEL_BASE_DURATION
    this.state.updatePhaseNeeded = false
  }
}

export class OnDevCommand extends Command<GameRoom> {
  execute(msg: { action: string }) {
    if (msg.action === "skipStage") {
      // Advance synchronously so a follow-up skip cannot be overwritten by
      // the timer assigned while the next phase is being initialized.
      return [new OnUpdatePhaseCommand()]
    }
  }
}

export function onPokemonChangePosition({
  pokemon,
  newX,
  newY,
  player,
  oldX,
  oldY,
  state,
  room,
  doNotRemoveItems = false
}: {
  pokemon: Pokemon
  newX: number
  newY: number
  player: Player
  oldX: number
  oldY: number
  state: GameState
  room: GameRoom
  doNotRemoveItems?: boolean
}) {
  // called after manually changing position of the pokemon on board

  if (newY === 0 && !doNotRemoveItems) {
    const unloadsEverything =
      player.blessings?.includes(Blessing.CROAGUNKS_AID) ||
      (player.blessings?.includes(Blessing.SILVER_SPOON) === true &&
        PkmFamily[pokemon.name] === Pkm.ABRA) ||
      (player.blessings?.includes(Blessing.MOTHER_YARN) === true &&
        PkmFamily[pokemon.name] === Pkm.SEWADDLE)
    const itemsToRemove = schemaValues(pokemon.items).filter((item) => {
      return (
        isIn(RemovableItems, item) ||
        (unloadsEverything && item !== Item.RARE_CANDY)
      )
    })
    player.items.push(...itemsToRemove)
    pokemon.removeItems(itemsToRemove, player)

    if (pokemon.tm && TMPerAbility.has(pokemon.tm)) {
      // MOVE_TUTOR never consumed a HUMAN's TM, so giving it back would duplicate it
      const keptTM =
        player.blessings?.includes(Blessing.MOVE_TUTOR) === true &&
        pokemon.types.has(Synergy.HUMAN)
      if (!keptTM) player.items.push(TMPerAbility.get(pokemon.tm)!)
      pokemon.tm = Ability.DEFAULT
      pokemon.skill = pokemon.baseSkill
      pokemon.maxPP = pokemon.baseMaxPP
    }
  }

  if (pokemon.passive !== Passive.NONE) {
    const hasLight = player.synergies.hasSynergyActive(Synergy.LIGHT)
    const inSpotlight =
      hasLight &&
      ((newX === player.lightX && newY === player.lightY) ||
        pokemon.items.has(Item.SHINY_STONE))

    PassiveEffects[pokemon.passive]?.forEach((effect) => {
      if (effect instanceof OnChangePositionEffect) {
        effect.apply({
          pokemon,
          player,
          state,
          room,
          oldX,
          oldY,
          newX,
          newY
        })
      }

      if (effect instanceof OnSpotlightChangeEffect) {
        effect.apply({
          pokemon,
          player,
          inSpotlight
        })
      }
    })
  }

  const entersTideGuardianChair =
    isTideGuardianSlot(newX, newY) && !isTideGuardianSlot(oldX, oldY)
  const leavesTideGuardianChair =
    isTideGuardianSlot(oldX, oldY) && !isTideGuardianSlot(newX, newY)
  if (entersTideGuardianChair && pokemon.name === Pkm.PIKACHU) {
    player.transformPokemon(pokemon, Pkm.PIKACHU_SURFER)
    return
  }
  if (
    leavesTideGuardianChair &&
    pokemon.name === Pkm.PIKACHU_SURFER &&
    !pokemon.items.has(Item.SURFBOARD)
  ) {
    player.transformPokemon(pokemon, Pkm.PIKACHU)
    return
  }

  if (pokemon.name === Pkm.MANTYKE || pokemon.name === Pkm.REMORAID) {
    // can't be done as an OnChangePositionEffect because of circular dependency with evolution manager, so we do it here manually
    for (const pokemon of player.board.values()) {
      if (pokemon.name === Pkm.MANTYKE) {
        EvolutionManager.tryEvolve(pokemon, player, player.board)
      }
    }
  }
}
