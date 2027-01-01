import {
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH,
  FAIRY_WANDS_BY_SYNERGY_LEVEL,
  getHighestSynergyTier,
  RegionDetails,
  SynergyTiersThresholds,
  TownEncounterSellPrice
} from "../config"
import {
  Blessings,
  SYNERGIES_WITH_BLESSINGS,
  SYNERGY_FAMILIES,
  WATER_FOUNTAIN_REGIONS,
  drawBlessingOptions,
  getBlessingsAvailable,
  getMaxItemBlessingOptions,
  getMaxSynergyBlessingOptions,
  isBlessingChoicePending,
  isHeroBlessing
} from "../config/game/blessings"
import { ItemStats } from "../config/game/items"
import { getAltFormForPlayer } from "../config/game/pokemons"
import { RarityCost } from "../config/game/shop"
import { rollWaterPonds } from "../config/game/water-ponds"
import { spawnTinkatonForItemCopies } from "../core/duo-wishes"
import { giveRandomEgg } from "../core/eggs"
import { EvolutionManager } from "../core/evolution-logic/evolution-manager"
import { getFieldedHeroOfFamily } from "../core/unit-score"
import {
  getUnlockedFlowerPots,
  grantWishItemToFlowerPot
} from "../core/flower-pots"
import type Player from "../models/colyseus-models/player"
import { PlayerBlessings } from "../models/colyseus-models/player-blessings"
import { PlayerChoice } from "../models/colyseus-models/player-choice"
import { PokemonClasses, type Pokemon } from "../models/colyseus-models/pokemon"
import { getSynergyTier } from "../models/colyseus-models/synergies"
import { advanceFossilUnlockProgress, unlockFossil } from "./fossil-unlocks"
import { WaterPond } from "../models/colyseus-models/water-pond"
import PokemonFactory from "../models/pokemon-factory"
import {
  getPokemonData,
  getRegularsTier1
} from "../models/precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_RARITY } from "../models/precomputed/precomputed-rarity"
import { PRECOMPUTED_POKEMONS_PER_TYPE } from "../models/precomputed/precomputed-types"
import type GameRoom from "../rooms/game-room"
import type GameState from "../rooms/states/game-state"
import { Title, Transfer } from "../types"
import { EvolutionRuleType } from "../types/EvolutionRules"
import { Awakening, AwakeningTypes } from "../types/enum/Awakening"
import {
  ADOPTION_FALLBACK,
  ALL_FOR_ONE_MAX_HP_RATIO,
  ARCHEOLOGY_RARITY_WEIGHTS,
  AUTO_CRAFTING_COMPONENTS,
  BABY_OPENER_BABIES_GRANTED,
  BABY_OPENER_MAX_COST,
  BEING_OF_KNOWLEDGE_MAX_LEVEL,
  BERRY_GROWTH_GOLDEN_BERRIES_GRANTED,
  BERRY_GROWTH_GOLDEN_BERRIES_STAGE,
  CONVERGENT_PARADOX_GENESECT_TIER,
  CURSE_OF_CORAL_LAST_STAGE,
  GROUND_HOLE_ROW_STARTS,
  GROUND_HOLE_MAX_DEPTH,
  GYM_TRAINER_ROSTERS,
  GYM_TRAINER_UNLOCK_STAGE,
  BLESSING_SELECTION_STAGES,
  OFF_SYNERGY_FAMILY_WISH_GOLD,
  Blessing,
  BlessingTier,
  BlessingTrigger,
  GAMBLE_REWARDS,
  GEM_FEAST_GEMS,
  GOLDEN_FLIP_PRISMATIC_CHANCE,
  BP_REWARDS_COMPONENTS,
  BP_REWARDS_RECURRING_COMPONENTS,
  BP_REWARDS_ROUND_INTERVAL,
  CALCULATED_LOSS_GOLD,
  CALLED_SHOT_GOLD,
  CALLED_SHOT_STREAK,
  CLIMBING_THE_LADDER_EXP_DISCOUNT,
  CLIMBING_THE_LADDER_MAX_LEVEL,
  CLIMBING_THE_LADDER_MIN_LEVEL,
  FERTILE_SOIL_ABSORB_ROUNDS,
  FLEXIBILITY_COMPONENTS,
  FLEXIBILITY_FOSSIL_STONES,
  HARD_COMMIT_STAGES,
  HERO_BLESSING_ADDS_TO_POOL,
  ENDLESS_NIGHTMARE_EXTRA_GIFTS,
  HERO_BLESSING_FAMILY,
  HERO_BLESSING_GIFT,
  HERO_BLESSING_HATCH_MAX_HP,
  HERO_BLESSINGS_WITH_STRONG_GIFT,
  SEASONAL_HERD_DEERLINGS,
  HERO_BLESSING_FAMILY_FOUND_EVERYWHERE,
  getKnightAndPrincessPair,
  KNIGHT_AND_PRINCESS_DAMAGE_PER_RALTS,
  ITEM_GRANTED_BY_BLESSING,
  LANGUAGE_BARRIER_UNOWNS_GRANTED,
  MANIFESTATION_UNLOCK_STAGE,
  MIX_AND_MATCH_I_FIELD_CAP,
  MIX_AND_MATCH_I_UNIQUES,
  MIX_AND_MATCH_II_FIELD_CAP,
  MIX_AND_MATCH_II_UNIQUES,
  MORE_EQUAL_THAN_OTHERS_GOLD,
  MORE_EQUAL_THAN_OTHERS_GOLD_FOR_OTHERS,
  MOVE_TUTOR_MAX_PP,
  PLUNDER_GOLD_MULTIPLIER,
  QUICK_CLAW_COMPENSATION_STAGE,
  RAINBOW_HOUR_EEVEELUTIONS_TARGET,
  RAINBOW_HOUR_FOSSIL_STONES,
  RAINBOW_HOUR_GOLD_REWARD,
  PARK_BENCH_FULL_BENCH_EXPERIENCE,
  PARK_BENCH_WATER_POKEMONS,
  PARK_BENCH_FOSSILS,
  RANK_UP_EXPERIENCE,
  RANK_UP_LAST_STAGE,
  ROCKY_BEGINNINGS_POKEMONS,
  SHADY_PRICE_FREE_ROLLS,
  SHADY_PRICE_MAX_LEVEL,
  SIX_SEVEN_GOLD,
  SIX_SEVEN_LIFE_COST,
  SPINDA_CASINO_JACKPOT_GOLD,
  SPINDA_CASINO_PULL_MS,
  SPINDA_CASINO_REWARD,
  SPINDA_CASINO_SLOTS,
  type SpindaCasinoSlot,
  QUICK_STREAK_GOLD,
  INSTANT_TREASURE_BOX_GOLD,
  REGIONAL_SPECIALTIES_PASSPORTS,
  NEST_EGGS_GRANTED,
  RUNE_STONE_COMPONENTS,
  RUNE_SWORD_COMPONENTS,
  GLORIOUS_BATTLE_ITEMS,
  SEA_CRYSTAL_GOLD_REQUIRED,
  VIKING_HELMET_COMPONENTS,
  SILVER_SPOON_ROUNDS_BY_STAR,
  MOTHER_YARN_STAGES_BY_STAR,
  MOTHER_YARN_WEAVE_ANIMATION_DURATION,
  HONEY_EXPLORATION_STAGES_BY_STAR,
  HONEY_EXPLORATION_FRIEND_RARITIES,
  STARTER_CHOICE_OPTIONS,
  SOUL_BLAZE_FIRE_SHARDS,
  SYNARCH_GEMS_PER_UNIQUE,
  SYNERGY_BLESSING_GIFT,
  TRASH_TO_TREASURE_ROUNDS_BY_STAR,
  TRASH_TO_TREASURE_TRASH_GRANTED_MAX,
  TRASH_TO_TREASURE_TRASH_GRANTED_MIN,
  ADVENTURE_BAG_I_DELAY_ROUNDS,
  ADVENTURE_BAG_II_DELAY_ROUNDS,
  ADVENTURE_BAG_I_REWARD,
  ADVENTURE_BAG_II_REWARD,
  CATCH_OF_THE_DAY_TWO_STAR_CHANCE,
  DIVIDENDS_GOLD,
  DIVIDENDS_STAGES,
  FAST_LEARNER_EXPERIENCE,
  FAST_LEARNER_EXTRA_ROUNDS,
  LOAN_SHARK_GOLD,
  ON_WATCH_GOLD,
  ON_WATCH_LIFE,
  ON_WATCH_SHOP_GOLD,
  GOLD_PYRAMID_FULL_PYRAMID_GOLD,
  GOLD_PYRAMID_PLAYERS_PER_GOLD,
  TRUFFLE_COTTAGE_SECOND_PET_STAGE,
  EPIC_REVENGE_LOSSES_REWARDED,
  GOLDEN_CANOPY_PVE_GOLD,
  SupplyItems,
  WONDER_MAIL_FIRST_CODE_LENGTH,
  WONDER_MAIL_GOLD_PER_ACTION,
  WonderMailStages,
  getWonderMailBlessing,
  WonderMailAction,
  TIDY_UP_EXPERIENCE,
  WINDOW_SHOPPING_FREE_ROLLS,
  WINDOW_SHOPPING_ROUND_FREE_ROLLS,
  MOUNTAIN_EGG_FREE_ROLLS,
  WOBBUFFETS_GOLD_PRIZE_RECYCLE_TICKETS,
  getGymTrainerRoster,
  getPlayerDamageDealtRequired,
  BLESSING_OPTIONS_PER_SELECTION,
  BLESSING_REROLLS_PER_OPTION,
  WONDER_TRADE_MAX_ULTRA_STARS,
  BOUNTIFUL_HARVEST_STAGES_SKIPPED,
  FULL_SPECTRUM_PARTNER_PROGRESS_KEY,
  FULL_SPECTRUM_REWARDED_KEY,
  FULL_SPECTRUM_SYNERGIES_REQUIRED,
  UNIQUE_IMBALANCE_REWARD_STAGE
} from "../types/enum/Blessing"
import type { DungeonPMDO } from "../types/enum/Dungeon"
import {
  BattleResult,
  GamePhaseState,
  PokemonActionState,
  Rarity,
  Stat
} from "../types/enum/Game"
import {
  Berries,
  CraftableItemsNoScarves,
  Dishes,
  DishesGoingToInventory,
  GoldenBerries,
  HerbaMysticas,
  Item,
  ItemComponents,
  ItemComponentsNoScarf,
  ItemRecipe,
  Sweets,
  SynergyGems,
  SynergyGivenByGem,
  SynergyStones,
  Tools,
  WeatherRocks
} from "../types/enum/Item"
import {
  Pkm,
  PkmDuos,
  PkmFamily,
  PkmRegionalVariants,
  Unowns
} from "../types/enum/Pokemon"
import {
  PrismaticQuest,
  PrismaticQuestDefinitions,
  PrismaticQuestsInOrder,
  getPrismaticQuestClaimedKey
} from "../types/enum/PrismaticQuest"
import {
  isMegaEvolutionLocked,
  SpecialGameRule
} from "../types/enum/SpecialGameRule"
import { Synergy } from "../types/enum/Synergy"
import {
  LAPRAS_TRAVEL_DURATION,
  WandererBehavior,
  WandererType
} from "../types/enum/Wanderer"
import { isIn, removeInArray } from "../utils/array"
import {
  getFirstAvailablePositionInBench,
  getFirstAvailablePositionOnBoard,
  getFreeSpaceOnBench,
  getLastAvailablePositionInBench,
  isOnBench,
  isOnBenchOutsideTideGuardianSlot,
  getBenchSize
} from "../utils/board"
import { healPlayerLife, sacrificePlayerLife } from "../utils/player-life"
import {
  chance,
  pickNRandomIn,
  pickRandomIn,
  randomBetween,
  randomWeighted,
  shuffleArray
} from "../utils/random"
import { max } from "../utils/number"
import { SEASONS, getCurrentSeason } from "../utils/season"
import { schemaValues } from "../utils/schemas"

const BOOSTER_PACK_LATE_STAGE = 12
const BOOSTER_PACKS: Partial<
  Record<
    Blessing,
    { value: number; lateValue: number; guaranteedRarity: Rarity }
  >
> = {
  [Blessing.BOOSTER_PACK_I]: {
    value: 10,
    lateValue: 12,
    guaranteedRarity: Rarity.UNCOMMON
  },
  [Blessing.BOOSTER_PACK_II]: {
    value: 15,
    lateValue: 18,
    guaranteedRarity: Rarity.RARE
  },
  [Blessing.BOOSTER_PACK_III]: {
    value: 20,
    lateValue: 24,
    guaranteedRarity: Rarity.EPIC
  }
}
const RELIC_FRAGMENT_GOLD = 5
const CROAGUNKS_AID_EXCHANGE_TICKETS = 2
const CROAGUNKS_AID_GOLD_GAINED = 10
const ADDITIONAL_RETHINK_GOLD = { I: 5, II: 10 }
const BAG_OF_SWEETS_AMOUNT = 8
const BANANA_BUSINESS_NANAB_BERRIES = 3
const WOBBUFFETS_SILVER_PRIZE_RECYCLE_TICKETS = 2
const TREASURE_HUNT_I_GEMS = 2
const TREASURE_HUNT_II_GEMS = 4
const GIMMIGHOULS_TREASURE_COINS = 2
const GIMMIGHOUL_COIN_GOLD_ON_ACQUIRE = 5
const LEGENDARY_GAMBIT_STAGE = 20
const DEEP_INVESTMENTS_PAYOUT_STAGE = 16
const DEEP_INVESTMENTS_PROFIT = 35
const POTION_LIFE_HEALED = 10
const POTION_GOLD_GAINED = 5
const TRANSFORM_STAGE = 20
const TAXES_GOLD_GAINED = 8
const MUNCHLAX_DELIVERY_GOLD_GAINED = 5
const FREE_COUPON_GOLD_GAINED = 8
const HYPER_HYPER_ROLL_FREE_ROLLS = 10
const QUICK_CLAW_GOLD_GAINED = 5
const TAXES_GOLD_TAKEN_FROM_OTHERS = 1
const CINCCINOS_GIFTS_III_CRAFTED_ITEMS = 2
const ITEMS_CRAFTED_FROM_SILK_SCARF = (
  Object.keys(ItemRecipe) as Item[]
).filter((item) => ItemRecipe[item]?.includes(Item.SILK_SCARF))

function giftRandomItems(
  player: Player,
  amount: number,
  pool: Item[]
): boolean {
  pickNRandomIn(pool, amount).forEach((item) => player.items.push(item))
  return true
}

function giftRandomSynergyGems(player: Player, amount: number): boolean {
  pickNRandomIn(SynergyGems, amount).forEach((gem) => {
    const synergy = SynergyGivenByGem[gem]
    player.bonusSynergies.set(
      synergy,
      (player.bonusSynergies.get(synergy) ?? 0) + 1
    )
    player.items.push(gem)
  })
  player.updateSynergies()
  return true
}

function giftPokemonOfRarityAndStars(
  player: Player,
  rarity: Rarity,
  stars: number
): boolean {
  const candidates = PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter(
    (pkm: Pkm) =>
      getPokemonData(pkm).stars === stars &&
      !isMegaEvolutionLocked(pkm)
  )
  if (candidates.length === 0) return false

  const freeCellX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
  if (freeCellX === null) return false

  const pokemon = PokemonFactory.createPokemonFromName(
    getAltFormForPlayer(pickRandomIn(candidates), player),
    player
  )
  pokemon.positionX = freeCellX
  pokemon.positionY = 0
  player.board.set(pokemon.id, pokemon)
  pokemon.onAcquired(player)
  return true
}

// the guaranteed unit first, then units of that rarity or the one below
// until the value is spent; a remainder too small for both becomes one
// cheaper unit, so the pack is worth exactly its value
function rollBoosterPackRarities(
  value: number,
  guaranteedRarity: Rarity
): Rarity[] {
  const rarityByCost = [
    Rarity.COMMON,
    Rarity.UNCOMMON,
    Rarity.RARE,
    Rarity.EPIC,
    Rarity.ULTRA
  ]
  const fillRarities = [
    rarityByCost[rarityByCost.indexOf(guaranteedRarity) - 1],
    guaranteedRarity
  ]
  const rarities = [guaranteedRarity]
  let remaining = value - RarityCost[guaranteedRarity]
  while (remaining > 0) {
    const affordable = fillRarities.filter(
      (rarity) => RarityCost[rarity] <= remaining
    )
    const rarity =
      affordable.length > 0
        ? pickRandomIn(affordable)
        : rarityByCost[remaining - 1]
    rarities.push(rarity)
    remaining -= RarityCost[rarity]
  }
  return rarities
}

// a unit that does not fit on the bench is paid out at its value instead
function giftBoosterPack(
  player: Player,
  state: GameState,
  blessing: Blessing
): boolean {
  const pack = BOOSTER_PACKS[blessing]
  if (!pack) return false
  const value =
    state.stageLevel >= BOOSTER_PACK_LATE_STAGE ? pack.lateValue : pack.value
  rollBoosterPackRarities(value, pack.guaranteedRarity).forEach(
    (rarity) => {
      if (!giftPokemonOfRarityAndStars(player, rarity, 1)) {
        player.addMoney(RarityCost[rarity], true, null)
      }
    }
  )
  return true
}

function giftLegendaryMatchingTopSynergy(player: Player): boolean {
  const [topSynergy] = player.synergies.getTopSynergies(1)
  const legendaries = PRECOMPUTED_POKEMONS_PER_RARITY[
    Rarity.LEGENDARY
  ].filter((pkm) => !isMegaEvolutionLocked(pkm))
  const matching = legendaries.filter((pkm: Pkm) =>
    getPokemonData(pkm).types.includes(topSynergy)
  )
  const candidates = matching.length > 0 ? matching : legendaries

  const freeCellX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
  if (freeCellX === null) return false

  const pokemon = PokemonFactory.createPokemonFromName(
    pickRandomIn(candidates),
    player
  )
  pokemon.positionX = freeCellX
  pokemon.positionY = 0
  player.board.set(pokemon.id, pokemon)
  pokemon.onAcquired(player)
  return true
}

function scheduleBlessingGrant(
  player: Player,
  state: GameState,
  blessing: Blessing,
  stages: number[],
  value?: number
) {
  stages.forEach((stage) => {
    if (stage > state.stageLevel) {
      player.scheduledBlessingGrants.push({ stage, blessing, value })
      return
    }
    const granted = blessingScheduledEffectService[blessing]?.(
      player,
      state,
      value
    )
    if (granted === false) {
      player.scheduledBlessingGrants.push({
        stage: state.stageLevel + 1,
        blessing,
        value
      })
    }
  })
}

function nextStages(state: GameState, count: number): number[] {
  return Array.from(
    { length: count },
    (_, index) => state.stageLevel + index + 1
  )
}

export function countSeaCrystalSale(
  player: Player,
  state: GameState,
  soldPokemon: Pokemon,
  sellPrice: number
) {
  if (
    !player.blessings.includes(Blessing.SEA_CRYSTAL) ||
    player.seaCrystalGoldSold >= SEA_CRYSTAL_GOLD_REQUIRED ||
    // the species' own types: a WATER_STONE must not make any unit count
    !getPokemonData(soldPokemon.name).types.includes(Synergy.WATER)
  ) {
    return
  }
  player.seaCrystalGoldSold += sellPrice
  player.blessingsRef?.questProgress.set(
    Blessing.SEA_CRYSTAL,
    player.seaCrystalGoldSold
  )
  if (player.seaCrystalGoldSold >= SEA_CRYSTAL_GOLD_REQUIRED) {
    scheduleBlessingGrant(player, state, Blessing.SEA_CRYSTAL, [
      state.stageLevel
    ])
  }
}

export function applyScheduledBlessingGrants(player: Player, state: GameState) {
  const dueGrants = player.scheduledBlessingGrants.filter(
    (grant) => grant.stage <= state.stageLevel
  )
  player.scheduledBlessingGrants = player.scheduledBlessingGrants.filter(
    (grant) => grant.stage > state.stageLevel
  )
  dueGrants.forEach((grant) => {
    const granted = blessingScheduledEffectService[grant.blessing]?.(
      player,
      state,
      grant.value
    )
    /* a gift that could not land on a full bench is owed, not forfeited: every
       scheduled blessing promises its reward outright */
    if (granted === false) {
      player.scheduledBlessingGrants.push({
        ...grant,
        stage: state.stageLevel + 1
      })
    }
  })
}

// counts the active synergies each of the two has and the other has not
function countSynergiesNotShared(player: Player, partner: Player) {
  const ofPlayer = player.synergies.getActiveSynergies()
  const ofPartner = partner.synergies.getActiveSynergies()
  return {
    ofPlayer: ofPlayer.filter((synergy) => !ofPartner.includes(synergy)).length,
    ofPartner: ofPartner.filter((synergy) => !ofPlayer.includes(synergy)).length
  }
}

export function updateFullSpectrumProgress(player: Player, state: GameState) {
  if (
    player.fullSpectrumRewarded ||
    !player.blessings.includes(Blessing.FULL_SPECTRUM)
  )
    return
  const partner = state.getDoubleUpPartner(player)
  const progress = player.blessingsRef?.questProgress
  if (!partner || !progress) return
  const { ofPlayer, ofPartner } = countSynergiesNotShared(player, partner)
  if (progress.get(Blessing.FULL_SPECTRUM) !== ofPlayer) {
    progress.set(Blessing.FULL_SPECTRUM, ofPlayer)
  }
  if (progress.get(FULL_SPECTRUM_PARTNER_PROGRESS_KEY) !== ofPartner) {
    progress.set(FULL_SPECTRUM_PARTNER_PROGRESS_KEY, ofPartner)
  }
}

export function checkFullSpectrumReward(player: Player, state: GameState) {
  if (
    player.fullSpectrumRewarded ||
    !player.blessings.includes(Blessing.FULL_SPECTRUM)
  )
    return
  const partner = state.getDoubleUpPartner(player)
  if (!partner?.alive) return
  const { ofPlayer, ofPartner } = countSynergiesNotShared(player, partner)
  if (Math.min(ofPlayer, ofPartner) < FULL_SPECTRUM_SYNERGIES_REQUIRED) return
  player.fullSpectrumRewarded = true
  player.blessingsRef?.questProgress.set(FULL_SPECTRUM_REWARDED_KEY, 1)
  player.titles.add(Title.IRIDESCENT)
  partner.titles.add(Title.IRIDESCENT)
  partner.synergies.getActiveSynergies().forEach((synergy) => {
    const gem = GemBySynergy[synergy]
    if (gem) grantSynergyAwareItem(player, gem)
  })
}

export function rememberBlessingToLearn(
  picker: Player,
  blessing: Blessing,
  state: GameState
) {
  if (state.stageLevel < BLESSING_SELECTION_STAGES[1]) return
  const learner = state.getDoubleUpPartner(picker)
  if (!learner?.blessings.includes(Blessing.WATCH_AND_LEARN)) return
  learner.blessingToLearn ??= blessing
}

function canLearnBlessing(
  player: Player,
  blessing: Blessing,
  state: GameState
): boolean {
  const { isOfferedToOnePerPair, isAvailable } = Blessings[blessing]
  if (isOfferedToOnePerPair || player.blessings.includes(blessing)) return false
  if (isHeroBlessing(blessing) && player.blessings.some(isHeroBlessing)) {
    return false
  }
  // version I and II of one Wish often exclude each other
  const withoutRank = (name: Blessing) => name.replace(/_I+$/, "")
  const ownsOtherRank = player.blessings.some(
    (owned) => withoutRank(owned) === withoutRank(blessing)
  )
  return (
    !ownsOtherRank ||
    isAvailable?.(
      player,
      state.stageLevel,
      state.getDoubleUpPartner(player)
    ) !== false
  )
}

// waits for the learner's own pick, which could be that very Wish, and for a
// free bench slot if the Wish needs one
export function transformWatchAndLearn(
  player: Player,
  state: GameState,
  room: GameRoom
) {
  const blessing = player.blessingToLearn
  if (
    !blessing ||
    !player.alive ||
    state.phase !== GamePhaseState.PICK ||
    isBlessingChoicePending(player.choices) ||
    !canLearnBlessing(player, blessing, state) ||
    isBlockedByFullBench(player, blessing) ||
    !room.grantBlessing(player, blessing, getSynergiesWithoutPokemon(player))
  )
    return
  player.blessingToLearn = null
  removeInArray(player.blessings, Blessing.WATCH_AND_LEARN)
  if (player.blessingsRef) {
    removeInArray(player.blessingsRef.blessings, Blessing.WATCH_AND_LEARN)
  }
}

export function settleUniqueImbalance(player: Player, state: GameState) {
  if (
    state.stageLevel !== UNIQUE_IMBALANCE_REWARD_STAGE ||
    !player.blessings.includes(Blessing.UNIQUE_IMBALANCE)
  )
    return
  const partner = state.getDoubleUpPartner(player)
  const winner =
    partner?.alive &&
    getUniquesCountingDuosOnce(partner).length >
      getUniquesCountingDuosOnce(player).length
      ? partner
      : player
  scheduleBlessingGrant(winner, state, Blessing.UNIQUE_IMBALANCE, [
    state.stageLevel
  ])
}

export function grantSynergyAwareItem(player: Player, item: Item) {
  if (SynergyGems.includes(item as (typeof SynergyGems)[number])) {
    const synergy = SynergyGivenByGem[item]
    player.bonusSynergies.set(
      synergy,
      (player.bonusSynergies.get(synergy) ?? 0) + 1
    )
    player.items.push(item)
    player.updateSynergies()
  } else {
    player.items.push(item)
  }
}

export const GemBySynergy = Object.entries(SynergyGivenByGem).reduce(
  (acc, [gem, synergy]) => {
    acc[synergy as Synergy] = gem as Item
    return acc
  },
  {} as { [synergy in Synergy]?: Item }
)

function getGemOfHighestSynergy(player: Player): Item | undefined {
  const levels = [...player.synergies.entries()].filter(
    ([synergy, level]) => level > 0 && GemBySynergy[synergy as Synergy]
  )
  if (levels.length === 0) return
  const highestLevel = Math.max(...levels.map(([, level]) => level))
  const [synergy] = pickRandomIn(
    levels.filter(([, level]) => level === highestLevel)
  )
  return GemBySynergy[synergy as Synergy]
}

function getOneStarPokemonsOfSynergy(rarity: Rarity, synergy: Synergy) {
  return PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter((pkm: Pkm) => {
    const data = getPokemonData(pkm)
    return data.stars === 1 && data.types.includes(synergy)
  })
}

function giftUncommonsOfSynergy(
  player: Player,
  synergy: Synergy,
  amount: number
) {
  pickNRandomIn(
    getOneStarPokemonsOfSynergy(Rarity.UNCOMMON, synergy),
    amount
  ).forEach((pkm) => giftPokemonIfBenchHasRoom(player, pkm))
}

// not every synergy has a 1 STAR Common or Rare, so those fall back to an Uncommon
function giftOneStarOfSynergy(
  player: Player,
  synergy: Synergy,
  rarity: Rarity.COMMON | Rarity.RARE
) {
  const candidates = getOneStarPokemonsOfSynergy(rarity, synergy)
  if (candidates.length === 0) {
    giftUncommonsOfSynergy(player, synergy, 1)
    return
  }
  giftPokemonIfBenchHasRoom(player, pickRandomIn(candidates))
}

// the Wish is only owned after its effect runs, so an item bolted on before the
// gift's synergy update, or before a refused pick, fell back into the inventory
function giftThenBoltWishItemOnPot(
  player: Player,
  blessing: Blessing,
  gift: Pkm
): boolean {
  if (!giftPokemonIfBenchHasRoom(player, gift)) return false
  grantWishItemToFlowerPot(player, blessing)
  return true
}

function itemBlessingEffects() {
  const grants = Object.entries(ITEM_GRANTED_BY_BLESSING) as [Blessing, Item][]
  return Object.fromEntries(
    grants.map(([blessing, item]) => [
      blessing,
      (player: Player) => {
        player.items.push(item)
        return true
      }
    ])
  )
}

/* the pair of items each COMBO blessing opens with, one per synergy it bridges.
   CONVERGENT_PARADOX and SHEDDING_SCALES open differently and are written out */
const COMBO_BLESSING_ITEMS: { [blessing in Blessing]?: [Item, Item] } = {
  [Blessing.MIDNIGHT_SUN]: [Item.DUSK_STONE, Item.LIGHT_BALL],
  [Blessing.STEAM_ENGINE]: [Item.FIRE_STONE, Item.THUNDER_STONE],
  [Blessing.CRYSTAL_EXOSKELETON]: [Item.EVER_STONE, Item.SHED_SHELL],
  [Blessing.BLIGHTED_GARDEN]: [Item.INCENSE, Item.POKERUS_VIAL],
  [Blessing.MONSTROUS_GLUTTONY]: [Item.BERSERK_GENE, Item.COOKING_POT],
  [Blessing.FROZEN_OCEAN]: [Item.ICE_STONE, Item.SURFBOARD],
  [Blessing.MAGICAL_METAL]: [Item.METAL_COAT, Item.MOON_STONE],
  [Blessing.FURY_UNLEASHED]: [Item.WHITE_FLUTE, Item.MACHO_BRACE],
  [Blessing.HUMAN_HORROR]: [Item.SPELL_TAG, Item.WISE_GLASSES],
  [Blessing.HYDRATED_CELLS]: [Item.REVEAL_GLASS, Item.WATER_STONE],
  [Blessing.SYMBIOTIC_SYMPHONY]: [Item.LEAF_STONE, Item.METRONOME],
  [Blessing.EARTHEN_BARRIER]: [Item.EXPLORER_KIT, Item.FRIEND_BOW],
  [Blessing.MIND_RUSH]: [Item.DAWN_STONE, Item.RUNNING_SHOES]
}

function comboBlessingGrants() {
  return Object.fromEntries(
    Object.entries(COMBO_BLESSING_ITEMS).map(([blessing, items]) => [
      blessing,
      (player: Player) => {
        items.forEach((item) => grantSynergyAwareItem(player, item))
        return true
      }
    ])
  )
}

// one starter is locked like a Manifestation, so it cannot be sold straight
// back for gold
function gymTrainerGrants() {
  return Object.fromEntries(
    Object.entries(GYM_TRAINER_ROSTERS).map(([blessing, roster]) => [
      blessing,
      (player: Player, state: GameState) => {
        if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < roster.starters.length) {
          return false
        }
        const lockedStarter =
          roster.lockedStarter ??
          [...roster.starters].sort(
            (a, b) =>
              RarityCost[getPokemonData(b).rarity] -
              RarityCost[getPokemonData(a).rarity]
          )[0]
        roster.starters
          .filter((pkm) => getPokemonData(pkm).additional)
          .forEach((pkm) => state.shop.addAdditionalPokemon(pkm, state, true))
        roster.starters
          .filter((pkm) => pkm !== lockedStarter)
          .forEach((pkm) => giftPokemonIfBenchHasRoom(player, pkm))
        const locked = giftLockedPokemon(player, lockedStarter)
        if (locked) {
          scheduleBlessingGrant(player, state, blessing as Blessing, [
            GYM_TRAINER_UNLOCK_STAGE
          ])
        }
        return true
      }
    ])
  )
}

function gymTrainerReleases() {
  return Object.fromEntries(
    Object.keys(GYM_TRAINER_ROSTERS).map((blessing) => [
      blessing,
      (player: Player) => releaseManifestedPokemons(player)
    ])
  )
}

// only the copies the trainer handed out and never merged still count as his
// team, so a line the player already grew past is left alone
function promoteGymTrainerStarters(player: Player) {
  const roster = getGymTrainerRoster(player.blessings)
  if (!roster) return
  roster.starters.forEach((starter) => {
    const stillFirstStage = schemaValues(player.board).find(
      (pokemon) =>
        pokemon.stars === 1 &&
        pokemon.hasEvolution &&
        PkmFamily[pokemon.name] === PkmFamily[starter]
    )
    if (stillFirstStage) {
      EvolutionManager.evolveWithoutCopies(stillFirstStage, player)
    }
  })
}

// the same rule the choice screen greys a card out by
function isBlockedByFullBench(player: Player, blessing: Blessing) {
  const definition = Blessings[blessing]
  return (
    definition.grantsPokemonImmediately === true &&
    getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < (definition.benchSlotsRequired ?? 1)
  )
}

const EXCLUDED_FROM_RANDOM_GRANTS = new Set<Blessing>([Blessing.SIX_SEVEN])

// every Wish that hands out a random Wish, so one cannot chain into another
const GAMBLE_BLESSINGS = new Set<Blessing>([
  ...(Object.keys(GAMBLE_REWARDS) as Blessing[]),
  Blessing.GOLDEN_FLIP
])

export function grantRandomBlessingOfTier(
  player: Player,
  state: GameState,
  room: GameRoom | undefined,
  tier: BlessingTier
): Blessing | undefined {
  // a choice can be banked and picked stages later, and every definition is
  // gated on a selection stage, so asking for the current one matches nothing
  const selectionStage =
    BLESSING_SELECTION_STAGES.filter(
      (stage) => stage <= state.stageLevel
    ).at(-1) ?? BLESSING_SELECTION_STAGES[0]
  const candidates = shuffleArray(
    getBlessingsAvailable(
      tier,
      selectionStage,
      player,
      state.getDoubleUpPartner(player)
    ).filter(
      (blessing) =>
        !GAMBLE_BLESSINGS.has(blessing) &&
        !EXCLUDED_FROM_RANDOM_GRANTS.has(blessing) &&
        isBlockedByFullBench(player, blessing) === false
    )
  )
  const synergiesWithoutPokemon = getSynergiesWithoutPokemon(player)
  for (const blessing of candidates) {
    const applyEffect = blessingEffectService[blessing]
    if (applyEffect && applyEffect(player, state, room) === false) continue
    payOffSynergyFamilyWishGold(player, blessing, synergiesWithoutPokemon)
    state.blessingsByPlayerId.get(player.id)?.blessings.push(blessing)
    player.blessings.push(blessing)
    return blessing
  }
}

// the bench counts: a benched unit still means the player runs that synergy
export function getSynergiesWithoutPokemon(player: Player): Synergy[] {
  const ownedUnits = schemaValues(player.board)
  return Object.values(Synergy).filter(
    (synergy) => !ownedUnits.some((pokemon) => pokemon.types.has(synergy))
  )
}

// offers a Wish selection drawn from the pool and returns every Wish drawn,
// the spare ones for rerolls included
export function offerBlessingChoice(
  player: Player,
  blessingPool: Blessing[],
  poolStage: number
): Blessing[] {
  const drawn = drawBlessingOptions(
    blessingPool,
    BLESSING_OPTIONS_PER_SELECTION * (1 + BLESSING_REROLLS_PER_OPTION),
    getMaxSynergyBlessingOptions(poolStage),
    getMaxItemBlessingOptions(poolStage),
    poolStage
  )
  const proposedBlessings = drawn.slice(0, BLESSING_OPTIONS_PER_SELECTION)
  const rerollCandidates = drawn.slice(BLESSING_OPTIONS_PER_SELECTION)
  player.offeredBlessings.push(...proposedBlessings)
  const blessingChoice = new PlayerChoice({
    type: "blessing",
    blessings: proposedBlessings,
    rerollCandidates,
    // the spare blessings are shared: any slot can take the next one.
    // So a slot can reroll while spares are left, not only when it has
    // one of its own. rerollBlessingSlot takes from the same pile
    rerollableSlots: proposedBlessings.map(() => rerollCandidates.length > 0)
  })
  player.synergiesWithoutPokemonByWishChoiceId.set(
    blessingChoice.id,
    getSynergiesWithoutPokemon(player)
  )
  player.choices.push(blessingChoice)
  return drawn
}

export function payOffSynergyFamilyWishGold(
  player: Player,
  blessing: Blessing,
  synergiesWithoutPokemon: Synergy[]
) {
  const { family, synergy } = Blessings[blessing]
  if (family === undefined || !SYNERGY_FAMILIES.includes(family)) return
  if (synergy === undefined || !synergiesWithoutPokemon.includes(synergy)) {
    return
  }
  player.addBlessingGold(OFF_SYNERGY_FAMILY_WISH_GOLD)
}

function gambleGrants() {
  return Object.fromEntries(
    Object.entries(GAMBLE_REWARDS).map(([blessing, reward]) => [
      blessing,
      (player: Player) => {
        player.addBlessingGold(reward.gold)
        return true
      }
    ])
  )
}

// called after the Gamble is recorded, so the reward shows as the newer Wish
export function grantGambleReward(
  player: Player,
  state: GameState,
  room: GameRoom | undefined,
  picked: Blessing
) {
  const reward = GAMBLE_REWARDS[picked]
  if (reward) grantRandomBlessingOfTier(player, state, room, reward.tier)
}

export function rollGoldenFlipTier() {
  return chance(GOLDEN_FLIP_PRISMATIC_CHANCE)
    ? BlessingTier.PRISMATIC
    : BlessingTier.SILVER
}

function synergyFamilyEffects(
  family: "BADGE" | "CREST",
  pokemonGranted: number
) {
  return Object.fromEntries(
    SYNERGIES_WITH_BLESSINGS.map((synergy) => [
      `${synergy}_${family}_BLESSING`,
      (player: Player) => {
        if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < pokemonGranted) return false
        // a Crest hands out the item its Crown leads with, a Badge the gem
        const item =
          family === "CREST"
            ? CrownBlessingContent[`${synergy}_CROWN_BLESSING` as Blessing]
                ?.items[0]
            : GemBySynergy[synergy]
        if (item) grantSynergyAwareItem(player, item)
        giftUncommonsOfSynergy(player, synergy, 1)
        giftOneStarOfSynergy(
          player,
          synergy,
          family === "CREST" ? Rarity.RARE : Rarity.COMMON
        )
        return true
      }
    ])
  )
}

const CrownBlessingContent: {
  [blessing in Blessing]?: { items: Item[]; pokemon: Pkm }
} = {
  [Blessing.NORMAL_CROWN_BLESSING]: {
    items: [Item.FRIEND_BOW, Item.COVER_BAND],
    pokemon: Pkm.JIGGLYPUFF
  },
  [Blessing.FLYING_CROWN_BLESSING]: {
    items: [Item.AIR_BALLOON, Item.RAZOR_CLAW],
    pokemon: Pkm.QUAXWELL
  },
  [Blessing.FIELD_CROWN_BLESSING]: {
    items: [Item.RUNNING_SHOES, Item.DESTINY_KNOT],
    pokemon: Pkm.TORRACAT
  },
  [Blessing.DARK_CROWN_BLESSING]: {
    items: [Item.DUSK_STONE, Item.BLACK_BELT],
    pokemon: Pkm.FROGADIER
  },
  [Blessing.GROUND_CROWN_BLESSING]: {
    items: [Item.EXPLORER_KIT, Item.SAFETY_GOGGLES],
    pokemon: Pkm.NIDORINO
  },
  [Blessing.PSYCHIC_CROWN_BLESSING]: {
    items: [Item.DAWN_STONE, Item.AQUA_EGG],
    pokemon: Pkm.HATTREM
  },
  [Blessing.GRASS_CROWN_BLESSING]: {
    items: [Item.LEAF_STONE, Item.GREEN_ORB],
    pokemon: Pkm.ELDEGOSS
  },
  [Blessing.BUG_CROWN_BLESSING]: {
    items: [Item.SHED_SHELL, Item.RELIC_CROWN],
    pokemon: Pkm.CHARJABUG
  },
  [Blessing.WATER_CROWN_BLESSING]: {
    items: [Item.WATER_STONE, Item.CHOICE_SPECS],
    pokemon: Pkm.WARTORTLE
  },
  [Blessing.AQUATIC_CROWN_BLESSING]: {
    items: [Item.SURFBOARD, Item.SHELL_BELL],
    pokemon: Pkm.PIKACHU
  },
  [Blessing.POISON_CROWN_BLESSING]: {
    items: [Item.POKERUS_VIAL, Item.UPGRADE],
    pokemon: Pkm.NIDORINA
  },
  [Blessing.FAIRY_CROWN_BLESSING]: {
    items: [Item.MOON_STONE, Item.LOADED_DICE],
    pokemon: Pkm.DELCATTY
  },
  [Blessing.FIGHTING_CROWN_BLESSING]: {
    items: [Item.MACHO_BRACE, Item.ROCKY_HELMET],
    pokemon: Pkm.MACHOKE
  },
  [Blessing.FIRE_CROWN_BLESSING]: {
    items: [Item.FIRE_STONE, Item.XRAY_VISION],
    pokemon: Pkm.TORRACAT
  },
  [Blessing.GHOST_CROWN_BLESSING]: {
    items: [Item.SPELL_TAG, Item.MAX_REVIVE],
    pokemon: Pkm.GLALIE
  },
  [Blessing.ROCK_CROWN_BLESSING]: {
    items: [Item.EVER_STONE, Item.FAIRY_FEATHER],
    pokemon: Pkm.NACLSTACK
  },
  [Blessing.MONSTER_CROWN_BLESSING]: {
    items: [Item.BERSERK_GENE, Item.WIDE_LENS],
    pokemon: Pkm.GROVYLE
  },
  [Blessing.AMORPHOUS_CROWN_BLESSING]: {
    items: [Item.REVEAL_GLASS, Item.PUNCHING_GLOVE],
    pokemon: Pkm.PALOSSAND
  },
  [Blessing.WILD_CROWN_BLESSING]: {
    items: [Item.WHITE_FLUTE, Item.RED_ORB],
    pokemon: Pkm.AMBIPOM
  },
  [Blessing.SOUND_CROWN_BLESSING]: {
    items: [Item.METRONOME, Item.EFFICIENT_BANDANNA],
    pokemon: Pkm.JIGGLYPUFF
  },
  [Blessing.FLORA_CROWN_BLESSING]: {
    items: [Item.INCENSE, Item.SOUL_DEW],
    pokemon: Pkm.FLOETTE
  },
  [Blessing.STEEL_CROWN_BLESSING]: {
    items: [Item.METAL_COAT, Item.FLAME_ORB],
    pokemon: Pkm.MAGNETON
  },
  [Blessing.ELECTRIC_CROWN_BLESSING]: {
    items: [Item.THUNDER_STONE, Item.BLUE_ORB],
    pokemon: Pkm.CHARJABUG
  },
  [Blessing.ICE_CROWN_BLESSING]: {
    items: [Item.ICE_STONE, Item.POWER_LENS],
    pokemon: Pkm.GLALIE
  },
  [Blessing.HUMAN_CROWN_BLESSING]: {
    items: [Item.WISE_GLASSES, Item.MUSCLE_BAND],
    pokemon: Pkm.MACHOKE
  },
  [Blessing.DRAGON_CROWN_BLESSING]: {
    items: [Item.DRAGON_SCALE, Item.DEEP_SEA_TOOTH],
    pokemon: Pkm.CHARMELEON
  },
  [Blessing.LIGHT_CROWN_BLESSING]: {
    items: [Item.LIGHT_BALL, Item.STAR_DUST],
    pokemon: Pkm.CLEFAIRY
  },
  [Blessing.GOURMET_CROWN_BLESSING]: {
    items: [Item.COOKING_POT, Item.BIG_EATER_BELT],
    pokemon: Pkm.NACLSTACK
  },
  [Blessing.FOSSIL_CROWN_BLESSING]: {
    items: [Item.OLD_AMBER, Item.KINGS_ROCK],
    pokemon: Pkm.PILOSWINE
  },
  [Blessing.ARTIFICIAL_CROWN_BLESSING]: {
    items: [Item.TINKAGEAR, Item.WONDER_BOX],
    pokemon: Pkm.MAGNETON
  }
}

const crownEffects = Object.fromEntries(
  Object.entries(CrownBlessingContent).map(([blessing, content]) => [
    blessing,
    (player: Player) => {
      if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < 1) return false
      content.items.forEach((item) => grantSynergyAwareItem(player, item))
      // kept out of the table so a Crest never inherits it as its lead item
      player.items.push(Item.LAPRAS_PASSPORT)
      giftPokemonIfBenchHasRoom(player, content.pokemon)
      return true
    }
  ])
)

const SONG_REINFORCEMENT_STAGES = [17]
const SUPPORTIVE_SOUL_ITEM_STAGES = [10, 20]
const SUPPORTIVE_SOUL_ITEMS = [
  Item.GRACIDEA_FLOWER,
  Item.ABILITY_SHIELD,
  Item.EFFICIENT_BANDANNA,
  Item.GREEN_ORB
]

function grantSupportiveSoulItem(player: Player) {
  const companion = schemaValues(player.board).find(
    (pokemon) => pokemon.supportiveSoul
  )
  if (!companion || companion.items.size >= 3) return
  const availableItems = SUPPORTIVE_SOUL_ITEMS.filter(
    (item) => !companion.items.has(item)
  )
  if (availableItems.length === 0) return
  companion.items.add(pickRandomIn(availableItems))
}

function updateSupportiveSoulRoundsLeft(player: Player, state: GameState) {
  const companion = schemaValues(player.board).find(
    (pokemon) => pokemon.supportiveSoul
  )
  const nextItemStage = player.scheduledBlessingGrants
    .filter((grant) => grant.blessing === Blessing.SUPPORTIVE_SOUL)
    .map((grant) => grant.stage)
    .sort((a, b) => a - b)[0]
  if (!companion || companion.items.size >= 3 || nextItemStage === undefined) {
    player.blessingsRef?.questProgress.delete(Blessing.SUPPORTIVE_SOUL)
    return
  }
  player.blessingsRef?.questProgress.set(
    Blessing.SUPPORTIVE_SOUL,
    Math.max(0, nextItemStage - state.stageLevel)
  )
}

function recycleTrashToTreasure(player: Player) {
  schemaValues(player.board)
    .filter((pokemon) => PkmFamily[pokemon.name] === Pkm.BELDUM)
    .forEach((pokemon) => {
      if (!pokemon.items.has(Item.TRASH)) {
        pokemon.trashToTreasureRounds = 0
        return
      }
      pokemon.trashToTreasureRounds += 1
      const roundsRequired =
        TRASH_TO_TREASURE_ROUNDS_BY_STAR[Math.min(pokemon.stars, 3) - 1] ?? 1
      if (pokemon.trashToTreasureRounds < roundsRequired) return
      pokemon.removeItem(Item.TRASH, player)
      pokemon.addItem(pickRandomIn(Tools), player)
      pokemon.trashToTreasureRounds = 0
    })
}

const SongBlessingContent: {
  [blessing in Blessing]?: { instrument: Item; reinforcement: Pkm }
} = {
  [Blessing.HEATRANS_SONG]: {
    instrument: Item.FIERY_DRUM,
    reinforcement: Pkm.FLETCHLING
  },
  [Blessing.RAYQUAZAS_SONG]: {
    instrument: Item.SKY_MELODICA,
    reinforcement: Pkm.SHINX
  },
  [Blessing.MEWS_SONG]: {
    instrument: Item.GRASS_CORNET,
    reinforcement: Pkm.GROOKEY
  },
  [Blessing.GROUDONS_SONG]: {
    instrument: Item.TERRA_CYMBAL,
    reinforcement: Pkm.DUSKULL
  },
  [Blessing.ARTICUNOS_SONG]: {
    instrument: Item.ICY_FLUTE,
    reinforcement: Pkm.FRIGIBAX
  },
  [Blessing.GIRATINAS_SONG]: {
    instrument: Item.ROCK_HORN,
    reinforcement: Pkm.RHYHORN
  },
  [Blessing.KYOGRES_SONG]: {
    instrument: Item.AQUA_MONICA,
    reinforcement: Pkm.SOBBLE
  }
}

function pickSongBlessing(
  player: Player,
  state: GameState,
  blessing: Blessing
): boolean {
  const song = SongBlessingContent[blessing]
  if (!song) return false
  player.items.push(song.instrument)
  scheduleBlessingGrant(player, state, blessing, SONG_REINFORCEMENT_STAGES)
  return true
}

function grantSongReinforcement(player: Player, blessing: Blessing): boolean {
  const song = SongBlessingContent[blessing]
  if (!song) return true
  return giftPokemonIfBenchHasRoom(player, song.reinforcement)
}

function giftBabiesUnderCost(
  player: Player,
  maxCost: number,
  count: number
): boolean {
  if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < count) return false
  const candidates = (PRECOMPUTED_POKEMONS_PER_TYPE[Synergy.BABY] ?? []).filter(
    (pkm) => RarityCost[getPokemonData(pkm).rarity] <= maxCost
  )
  if (candidates.length === 0) return false
  pickNRandomIn(candidates, Math.min(count, candidates.length)).forEach((pkm) =>
    giftPokemonIfBenchHasRoom(player, pkm)
  )
  return true
}

export function isWaterFountainRegion(map: DungeonPMDO | "town"): boolean {
  return map !== "town" && WATER_FOUNTAIN_REGIONS.includes(map)
}

/* the ponds need a region whose water tiles look like water, so picking the
   blessing travels there first, and getWaterFountainPortalMap keeps every later
   region change inside the list. The ponds are rolled on arrival, otherwise they
   would show up in the region being left behind for the length of the travel */
export function applyWaterFountain(
  player: Player,
  state: GameState,
  room: GameRoom | undefined
) {
  const previousMap = player.map
  if (isWaterFountainRegion(previousMap)) {
    rollWaterFountainPonds(player)
    return
  }

  const newMap = pickRandomIn(
    WATER_FOUNTAIN_REGIONS.filter((map) => map !== previousMap)
  )
  room?.broadcast(Transfer.PRELOAD_MAPS, [newMap])
  player.spawnWanderingPokemon({
    pkm: Pkm.LAPRAS,
    type: WandererType.DIALOG,
    behavior: WandererBehavior.SPECTATE,
    data: newMap
  })
  setTimeout(() => {
    player.map = newMap
    player.regions.push(newMap)
    player.updateRegionalPool(state, true, previousMap)
    grantRegionalTreasuresOnRegionChange(player)
    rollWaterFountainPonds(player)
  }, LAPRAS_TRAVEL_DURATION)
}

/* A WATER_FOUNTAIN player can only travel to regions where ponds render, so the
   portal they took is swapped for an eligible one among those offered. Only the
   offered maps are preloaded by the client, so when none of them is eligible the
   player stays where they are rather than landing on a map with no tileset */
export function getWaterFountainPortalMap(
  player: Player,
  portalMap: DungeonPMDO,
  offeredMaps: DungeonPMDO[]
): DungeonPMDO | null {
  if (
    player.blessings?.includes(Blessing.WATER_FOUNTAIN) !== true ||
    isWaterFountainRegion(portalMap)
  ) {
    return portalMap
  }
  const eligible = offeredMaps.filter(
    (map) => isWaterFountainRegion(map) && map !== player.map
  )
  return eligible.length > 0 ? pickRandomIn(eligible) : null
}

// one at a time: items are a set, so a second spoon would have nowhere to go
export function forgeSilverSpoons(player: Player) {
  if (player.blessings?.includes(Blessing.SILVER_SPOON) !== true) return
  schemaValues(player.board).forEach((pokemon) => {
    if (PkmFamily[pokemon.name] !== Pkm.ABRA) return
    if (pokemon.items.has(Item.TWISTED_SPOON)) return
    const component = schemaValues(pokemon.items).find(
      (item) => isIn(ItemComponents, item) && item !== Item.TWISTED_SPOON
    )
    if (!component) {
      pokemon.silverSpoonRounds = 0
      return
    }
    pokemon.silverSpoonRounds += 1
    const roundsRequired =
      SILVER_SPOON_ROUNDS_BY_STAR[Math.min(pokemon.stars, 3) - 1] ?? 1
    if (pokemon.silverSpoonRounds < roundsRequired) return
    pokemon.removeItems([component], player)
    pokemon.addItems([Item.TWISTED_SPOON], player)
    pokemon.silverSpoonRounds = 0
  })
}

// a unit holds at most one loose component: a second one crafts with it on drop
export function weaveMotherYarn(player: Player, room: GameRoom) {
  if (player.blessings?.includes(Blessing.MOTHER_YARN) !== true) return
  const weaver = getFieldedHeroOfFamily(player, Pkm.SEWADDLE)
  if (!weaver) return
  const component = schemaValues(weaver.items).find((item) =>
    isIn(ItemComponents, item)
  )
  if (!component) {
    weaver.motherYarnStages = 0
    return
  }
  weaver.motherYarnStages += 1
  const stagesRequired =
    MOTHER_YARN_STAGES_BY_STAR[Math.min(weaver.stars, 3) - 1] ?? 1
  if (weaver.motherYarnStages < stagesRequired) return
  const wovenItem = getItemCraftedFrom(component, Item.SILK_SCARF)
  if (!wovenItem) return
  weaver.motherYarnStages = 0
  // like COOK, waits out the client rebuilding its board sprites for the new phase
  room.clock.setTimeout(() => {
    room.broadcast(Transfer.MOTHER_YARN_WOVEN, {
      pokemonId: weaver.id,
      component,
      wovenItem
    })
    // the item swaps in as the woven item lands on the weaver, not before
    room.clock.setTimeout(() => {
      const stillWeaving =
        player.board.get(weaver.id) === weaver &&
        !isOnBenchOutsideTideGuardianSlot(weaver) &&
        weaver.items.has(component)
      if (!stillWeaving) return
      // items are a set, so a copy already held would swallow the new one
      if (weaver.items.has(wovenItem)) {
        weaver.removeItems([wovenItem], player)
        player.items.push(wovenItem)
      }
      weaver.removeItems([component], player)
      weaver.addItems([wovenItem], player)
      Object.entries(ItemStats[wovenItem] ?? {}).forEach(([stat, value]) =>
        weaver.applyStat(stat === Stat.SHIELD ? Stat.HP : (stat as Stat), value)
      )
    }, MOTHER_YARN_WEAVE_ANIMATION_DURATION)
  }, 1000)
}

export function sendTeddiursasExploring(player: Player, stageLevel: number) {
  if (player.blessings?.includes(Blessing.HONEY_EXPLORATION) !== true) return
  schemaValues(player.board).forEach((pokemon) => {
    if (
      !isOnBenchOutsideTideGuardianSlot(pokemon) ||
      PkmFamily[pokemon.name] !== Pkm.TEDDIURSA
    ) {
      return
    }
    if (
      pokemon.action === PokemonActionState.EXPLORING ||
      pokemon.action === PokemonActionState.DIGGING
    ) {
      return
    }
    pokemon.action = PokemonActionState.EXPLORING
    const stagesAway =
      HONEY_EXPLORATION_STAGES_BY_STAR[Math.min(pokemon.stars, 3) - 1] ?? 1
    player.honeyExplorers.push({
      pokemonId: pokemon.id,
      returnStage: stageLevel + stagesAway
    })
  })
}

export function returnHoneyExplorers(
  player: Player,
  state: GameState,
  room: GameRoom
) {
  const returning = player.honeyExplorers.filter(
    (explorer) => explorer.returnStage <= state.stageLevel
  )
  player.honeyExplorers = player.honeyExplorers.filter(
    (explorer) => explorer.returnStage > state.stageLevel
  )
  returning.forEach(({ pokemonId }) => {
    const explorer = player.board.get(pokemonId)
    if (!explorer) return
    explorer.action = PokemonActionState.IDLE
    player.items.push(Item.HONEY)
    const friend = pickHoneyExplorationFriend(player, state)
    if (friend) {
      if (getPokemonData(friend).additional) {
        state.shop.addAdditionalPokemon(friend, state, true)
      }
      giftPokemonIfBenchHasRoom(player, friend, 0, (pokemon) => {
        pokemon.honeyExplorationFriend = true
        pokemon.sellsForFree = true
        pokemon.types.add(Synergy.WILD)
      })
    }
    // like COOK, waits out the client rebuilding its board sprites for the new phase
    room.clock.setTimeout(() => {
      room.clients
        .find((client) => client.auth.uid === player.id)
        ?.send(Transfer.COOK, { pokemonId, dishes: [Item.HONEY] })
    }, 1000)
  })
  // explorers are skipped by merges while away, so copies may be waiting on them
  if (returning.length > 0) room.checkEvolutionsAfterPokemonAcquired(player.id)
}

function pickHoneyExplorationFriend(
  player: Player,
  state: GameState
): Pkm | undefined {
  // regular pool friends arrive at 2 STAR, add-picks at their 1 STAR base;
  // uniques and legendaries have a single form
  const isFriend = (pkm: Pkm, rarity: Rarity) => {
    const { regional, additional, unlockable, types, stars } = getPokemonData(pkm)
    // an already WILD friend would gain nothing from the WILD it is given
    if (unlockable || types.includes(Synergy.WILD)) return false
    if (regional && !player.canFindRegionalPokemon(pkm, state)) return false
    if (rarity === Rarity.UNIQUE || rarity === Rarity.LEGENDARY) return true
    return stars === (additional ? 1 : 2)
  }
  const { rarities } =
    HONEY_EXPLORATION_FRIEND_RARITIES.find(
      ({ fromStage }) => state.stageLevel >= fromStage
    ) ?? { rarities: [Rarity.RARE] }
  // the rarity is rolled first, so a rarity with many species does not crowd out the other
  const friendsByRarity = rarities
    .map((rarity) =>
      PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter((pkm) =>
        isFriend(pkm, rarity)
      )
    )
    .filter((friends) => friends.length > 0)
  if (friendsByRarity.length === 0) return undefined
  return pickRandomIn(pickRandomIn(friendsByRarity))
}

function getItemCraftedFrom(itemA: Item, itemB: Item): Item | undefined {
  const components = [itemA, itemB].sort().join()
  return (Object.entries(ItemRecipe) as [Item, Item[]][]).find(
    ([, recipe]) => [...recipe].sort().join() === components
  )?.[0]
}

/* a non ground pokemon standing on a fully dug hole for long enough absorbs the
   soil, turning it into a Ground type with the matching awakening */
export function absorbFertileSoil(player: Player) {
  if (player.blessings?.includes(Blessing.FERTILE_SOIL) !== true) return
  schemaValues(player.board).forEach((pokemon) => {
    const holeIndex = (pokemon.positionY - 1) * BOARD_WIDTH + pokemon.positionX
    const isRooted =
      isOnBench(pokemon) === false &&
      player.groundHoles[holeIndex] === 5 &&
      pokemon.types.has(Synergy.GROUND) === false
    if (!isRooted) {
      player.fertileSoilRounds.delete(pokemon.id)
      return
    }
    const rounds = (player.fertileSoilRounds.get(pokemon.id) ?? 0) + 1
    player.fertileSoilRounds.set(pokemon.id, rounds)
    if (rounds >= FERTILE_SOIL_ABSORB_ROUNDS) {
      pokemon.types.add(Synergy.GROUND)
      pokemon.awakening = Awakening.SMOOTH_ROCK
      player.fertileSoilRounds.delete(pokemon.id)
      player.updateSynergies()
    }
  })
}

/* Babies in a fixed cheapest first order, so the adoption queue is the same
   every game and cannot be skipped ahead by buying one yourself */
export function getAdoptionOrder(): Pkm[] {
  return (PRECOMPUTED_POKEMONS_PER_TYPE[Synergy.BABY] ?? [])
    .filter((pkm) => getPokemonData(pkm).stars === 1)
    .sort((a, b) => {
      const costDifference =
        RarityCost[getPokemonData(a).rarity] -
        RarityCost[getPokemonData(b).rarity]
      return costDifference !== 0 ? costDifference : a.localeCompare(b)
    })
}

/* aggregates like SWEETS are placeholders resolved at cook time, inventory
   dishes are never eaten, and herba mysticas pick a flavour per eater */
const FESTIVE_PICNIC_DISHES = Dishes.filter(
  (dish) =>
    dish !== Item.SWEETS &&
    dish !== Item.MUSHROOMS &&
    dish !== Item.BERRIES &&
    isIn(DishesGoingToInventory, dish) === false &&
    isIn(HerbaMysticas, dish) === false
)

export function serveFestivePicnicDishes(player: Player) {
  if (player.blessings?.includes(Blessing.FESTIVE_PICNIC) !== true) return
  player.board.forEach((pokemon) => {
    if (pokemon.dishes.size > 0 || !pokemon.canEat) return
    const dish = pickRandomIn(FESTIVE_PICNIC_DISHES)
    pokemon.dishes.add(dish)
    pokemon.festivePicnicDish = dish
  })
}

export function grantAdoptionBaby(player: Player) {
  if (player.blessings?.includes(Blessing.ADOPTION) !== true) return
  const next = getAdoptionOrder().find(
    (pkm) => player.adoptedBabies.includes(pkm) === false
  )
  const baby = next ?? ADOPTION_FALLBACK
  if (giftPokemonIfBenchHasRoom(player, baby) && next) {
    player.adoptedBabies.push(next)
  }
}

/* megas are earned by stacking their base form, so digging one up would hand
   over the payoff for free. Carbink, Diancie and Aerodactyl stay diggable */
const ARCHEOLOGY_EXCLUDED_FOSSILS: Pkm[] = [
  Pkm.MEGA_AERODACTYL,
  Pkm.MEGA_DIANCIE
]

function pickArcheologyFossil(rarity: Rarity, stars?: number): Pkm | null {
  const candidates = (
    PRECOMPUTED_POKEMONS_PER_TYPE[Synergy.FOSSIL] ?? []
  ).filter((pkm) => {
    if (ARCHEOLOGY_EXCLUDED_FOSSILS.includes(pkm)) return false
    const data = getPokemonData(pkm)
    return (
      data.rarity === rarity && (stars === undefined || data.stars === stars)
    )
  })
  return candidates.length > 0 ? pickRandomIn(candidates) : null
}

/* digging out a hole unearths a fossil, a whole row a fossil unique.
   Each row only ever pays once */
export function grantArcheologyRewards(player: Player, index: number) {
  if (player.blessings?.includes(Blessing.ARCHEOLOGY) !== true) return

  const rarity = randomWeighted<Rarity>(ARCHEOLOGY_RARITY_WEIGHTS)
  if (rarity) {
    const fossil = pickArcheologyFossil(rarity, 1)
    if (fossil) giftPokemonIfBenchHasRoom(player, fossil)
  }

  const row = Math.floor(index / BOARD_WIDTH)
  const rowStart = row * BOARD_WIDTH
  const isRowDug = player.groundHoles
    .slice(rowStart, rowStart + BOARD_WIDTH)
    .every((hole) => hole === 5)
  if (isRowDug && player.archeologyRowsRewarded.includes(row) === false) {
    player.archeologyRowsRewarded.push(row)
    const unique = pickArcheologyFossil(Rarity.UNIQUE)
    if (unique) giftPokemonIfBenchHasRoom(player, unique)
  }
}

export function rollWaterFountainPonds(player: Player) {
  const ponds = player.blessingsRef?.waterPonds
  if (!ponds) return
  ponds.clear()
  rollWaterPonds().forEach(({ pondType, cells }) => {
    ponds.push(new WaterPond(pondType, cells))
  })
}

function giftPokemonIfBenchHasRoom(
  player: Player,
  pkm: Pkm,
  bonusMaxHp = 0,
  prepare?: (pokemon: Pokemon) => void
): boolean {
  const freeCellX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
  if (freeCellX === null) return false
  const pokemon = PokemonFactory.createPokemonFromName(
    getAltFormForPlayer(pkm, player),
    player
  )
  prepare?.(pokemon)
  pokemon.hp += bonusMaxHp
  pokemon.maxHP += bonusMaxHp
  pokemon.positionX = freeCellX
  pokemon.positionY = 0
  player.board.set(pokemon.id, pokemon)
  pokemon.onAcquired(player)
  /* gifted copies have to merge like bought ones, or a blessing handing out
     repeats of the same line leaves three 1-stars sitting on the bench */
  player.board.forEach((boardPokemon) => {
    if (
      boardPokemon.hasEvolution &&
      boardPokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
      boardPokemon.action !== PokemonActionState.EXPLORING
    ) {
      EvolutionManager.tryEvolve(boardPokemon, player)
    }
  })
  return true
}

function grantPanicButtonUnown(player: Player): boolean {
  const freeCellX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
  if (freeCellX === null) return false
  const unown = PokemonFactory.createPokemonFromName(Pkm.UNOWN_Q, player)
  unown.maxPP = 10
  unown.baseMaxPP = 10
  unown.positionX = freeCellX
  unown.positionY = 0
  player.board.set(unown.id, unown)
  unown.onAcquired(player)
  return true
}

const NEXT_RARITY: Partial<Record<Rarity, Rarity>> = {
  [Rarity.COMMON]: Rarity.UNCOMMON,
  [Rarity.UNCOMMON]: Rarity.RARE,
  [Rarity.RARE]: Rarity.EPIC,
  [Rarity.EPIC]: Rarity.ULTRA
}

function createPokemonWithStars(pkm: Pkm, stars: number, player: Player) {
  let pokemon = PokemonFactory.createPokemonFromName(
    getAltFormForPlayer(pkm, player),
    player
  )
  while (pokemon.stars < stars && pokemon.hasEvolution) {
    const evolution = EvolutionManager.getEvolution(pokemon, player)
    if (evolution === pokemon.name) break
    pokemon = PokemonFactory.createPokemonFromName(evolution, player)
  }
  return pokemon
}

function getNextRarityCandidates(
  rarity: Rarity,
  stars: number,
  player: Player
): Pkm[] {
  const rarityPool = PRECOMPUTED_POKEMONS_PER_RARITY[rarity]
  return getRegularsTier1(rarityPool).filter(
    (pkm) =>
      rarityPool.some(
        (evolution) =>
          PkmFamily[evolution] === PkmFamily[pkm] &&
          getPokemonData(evolution).stars === stars
      ) && player.canFindPokemonOnMap(pkm)
  )
}

export function createWonderTradePokemon(
  sent: Pokemon,
  receiver: Player
): Pokemon | null {
  const rarity = NEXT_RARITY[sent.rarity]
  if (!rarity) return null
  const stars =
    rarity === Rarity.ULTRA
      ? Math.min(sent.stars, WONDER_TRADE_MAX_ULTRA_STARS)
      : sent.stars
  const candidates = getNextRarityCandidates(rarity, stars, receiver)
  if (candidates.length === 0) return null
  return createPokemonWithStars(pickRandomIn(candidates), stars, receiver)
}

function applyAllForOne(
  player: Player,
  state: GameState,
  room?: GameRoom
): boolean {
  const sacrificed = schemaValues(player.board).filter(
    // a locked manifestation is not the player's to spend yet
    (pokemon) =>
      pokemon.rarity !== Rarity.UNIQUE &&
      pokemon.manifestationLocked === false &&
      !pokemon.truffleCottagePet
  )
  if (sacrificed.length === 0) return false
  const maxHP = Math.round(
    sacrificed.reduce((total, pokemon) => total + pokemon.maxHP, 0) *
      ALL_FOR_ONE_MAX_HP_RATIO
  )
  const fieldPosition = sacrificed.find((pokemon) => pokemon.positionY > 0)
  sacrificed.forEach((pokemon) => {
    player.board.delete(pokemon.id)
    state.shop.releasePokemon(pokemon.name, player, state)
    pokemon.items.forEach((item) => player.items.push(item))
  })
  const substitute = PokemonFactory.createPokemonFromName(
    Pkm.SUBSTITUTE,
    player
  )
  substitute.hp = maxHP
  substitute.maxHP = maxHP
  substitute.positionX =
    fieldPosition?.positionX ??
    getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings)) ??
    0
  substitute.positionY = fieldPosition?.positionY ?? 0
  player.board.set(substitute.id, substitute)
  substitute.onAcquired(player)
  player.updateSynergies()
  if (room) player.boardSize = room.getTeamSize(player.board, player.blessings)
  return true
}

function applyRainbowKey(
  player: Player,
  state: GameState,
  room?: GameRoom
): boolean {
  const transformations = schemaValues(player.board).flatMap((pokemon) => {
    if (
      pokemon.rarity === Rarity.UNIQUE ||
      pokemon.rarity === Rarity.HATCH ||
      pokemon.action === PokemonActionState.EXPLORING ||
      // transforming it would hand back an unlocked unit before stage 20
      pokemon.manifestationLocked
    )
      return []
    const nextRarity = NEXT_RARITY[pokemon.rarity]
    if (!nextRarity) return []
    const candidates = getNextRarityCandidates(
      nextRarity,
      pokemon.stars,
      player
    )
    if (candidates.length === 0) return []
    return [{ pokemon, replacement: pickRandomIn(candidates) }]
  })
  if (transformations.length === 0) return false
  const expectedPokemonIds = new Set(
    schemaValues(player.board)
      .filter(
        (pokemon) =>
          transformations.some(
            (transformation) => transformation.pokemon.id === pokemon.id
          ) === false
      )
      .map((pokemon) => pokemon.id)
  )
  const transformedPokemons: Pokemon[] = []
  transformations.forEach(({ pokemon, replacement }) => {
    const transformed = createPokemonWithStars(
      replacement,
      pokemon.stars,
      player
    )
    transformed.positionX = pokemon.positionX
    transformed.positionY = pokemon.positionY
    transformed.shiny = pokemon.shiny
    transformed.emotion = pokemon.emotion
    pokemon.items.forEach((item) => transformed.items.add(item))
    player.board.delete(pokemon.id)
    state.shop.releasePokemon(pokemon.name, player, state)
    player.board.set(transformed.id, transformed)
    expectedPokemonIds.add(transformed.id)
    transformedPokemons.push(transformed)
  })
  transformedPokemons.forEach((pokemon) => pokemon.onAcquired(player))
  player.board.forEach((pokemon) => {
    if (!expectedPokemonIds.has(pokemon.id)) player.board.delete(pokemon.id)
  })
  player.updateSynergies()
  if (room) {
    room.checkEvolutionsAfterPokemonAcquired(player.id)
  } else {
    player.board.forEach((pokemon) => {
      if (
        pokemon.hasEvolution &&
        pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
        pokemon.action !== PokemonActionState.EXPLORING
      ) {
        EvolutionManager.tryEvolve(pokemon, player)
      }
    })
  }
  return true
}

/* the five Gold quest blessings only hand out an existing Mission Order; the
   mission's own completion logic already pays it out */
function grantMissionOrderQuest(player: Player, missionOrder: Item): boolean {
  player.items.push(missionOrder)
  const commons = PRECOMPUTED_POKEMONS_PER_RARITY.COMMON.filter(
    (pkm) =>
      getPokemonData(pkm).stars === 2 && player.canFindPokemonOnMap(pkm)
  )
  if (commons.length > 0) {
    giftPokemonIfBenchHasRoom(player, pickRandomIn(commons))
  }
  return true
}

function moveToRegionWherePokemonIsFound(
  player: Player,
  state: GameState,
  room: GameRoom | undefined,
  pkm: Pkm,
  requiredSynergy?: Synergy
) {
  const previousMap = player.map
  const regionalMon = new PokemonClasses[pkm](pkm)
  const isValidRegion = (map: DungeonPMDO) =>
    regionalMon.isInRegion(map, state) &&
    (!requiredSynergy ||
      RegionDetails[map]?.synergies.includes(requiredSynergy) === true)
  if (previousMap !== "town" && isValidRegion(previousMap)) {
    player.updateRegionalPool(state, true, previousMap)
    return
  }

  const candidateMaps = (Object.keys(RegionDetails) as DungeonPMDO[]).filter(
    (map) => map !== previousMap && isValidRegion(map)
  )
  if (candidateMaps.length === 0) return

  const newMap = pickRandomIn(candidateMaps)
  room?.broadcast(Transfer.PRELOAD_MAPS, [newMap])
  player.spawnWanderingPokemon({
    pkm: Pkm.LAPRAS,
    type: WandererType.DIALOG,
    behavior: WandererBehavior.SPECTATE,
    data: newMap
  })
  setTimeout(() => {
    player.map = newMap
    player.regions.push(newMap)
    player.updateRegionalPool(state, true, previousMap)
    grantRegionalTreasuresOnRegionChange(player)
  }, LAPRAS_TRAVEL_DURATION)
}

function grantSinnohsCoolest(player: Player, state: GameState): boolean {
  if (!giftPokemonIfBenchHasRoom(player, Pkm.STARAVIA)) return false
  player.updateRegionalPool(state, true, player.map, [
    Blessing.SINNOHS_COOLEST
  ])
  const hasStaraptor = schemaValues(player.board).some(
    (pokemon) => PkmFamily[pokemon.name] === Pkm.STARLY && pokemon.stars >= 3
  )
  if (hasStaraptor && !player.sinnohsCoolestRewardGranted) {
    player.items.push(Item.SAFETY_GOGGLES)
    player.sinnohsCoolestRewardGranted = true
  }
  return true
}

export const MANIFESTATION_AP_POKEMONS = [
  Pkm.DRIZZILE,
  Pkm.DUOSION,
  Pkm.LUXIO,
  Pkm.THWACKEY
]
export const MANIFESTATION_AD_POKEMONS = [
  Pkm.ARCTIBAX,
  Pkm.BISHARP,
  Pkm.FLETCHINDER,
  Pkm.PORYGON_2
]
export const MANIFESTATION_DEF_POKEMONS = [
  Pkm.CHANSEY,
  Pkm.DUSCLOPS,
  Pkm.GURDURR,
  Pkm.SWADLOON
]

export function grantRainbowHourEevee(player: Player, craftedItem: Item) {
  if (
    !player.blessings?.includes(Blessing.RAINBOW_HOUR) ||
    !isIn(SynergyStones, craftedItem)
  )
    return
  giftPokemonIfBenchHasRoom(player, Pkm.EEVEE)
}

/* EARTHEN_BARRIER pays one scarf per fully dug row, counted rather than flagged
   so rows already finished when the wish is made are paid for too */
export function grantEarthenBarrierScarves(player: Player) {
  if (!player.blessings?.includes(Blessing.EARTHEN_BARRIER)) return
  const fullyDugRows = GROUND_HOLE_ROW_STARTS.filter((rowStart) =>
    player.groundHoles
      .slice(rowStart, rowStart + BOARD_WIDTH)
      .every((hole) => hole === GROUND_HOLE_MAX_DEPTH)
  ).length
  while (player.earthenBarrierScarvesGranted < fullyDugRows) {
    player.earthenBarrierScarvesGranted++
    player.items.push(Item.SILK_SCARF)
  }
}

/* CONVERGENT_PARADOX pays out as the two halves come online: the amber once
   ARTIFICIAL is up, and Genesect once FOSSIL joins it. Both only ever land once */
export function checkConvergentParadoxRewards(player: Player) {
  if (!player.blessings?.includes(Blessing.CONVERGENT_PARADOX)) return
  const hasArtificial =
    getSynergyTier(player.synergies, Synergy.ARTIFICIAL) >=
    CONVERGENT_PARADOX_GENESECT_TIER
  if (hasArtificial && !player.convergentParadoxAmberGranted) {
    player.convergentParadoxAmberGranted = true
    player.items.push(Item.OLD_AMBER)
  }
  if (
    hasArtificial &&
    !player.convergentParadoxGenesectGranted &&
    getSynergyTier(player.synergies, Synergy.FOSSIL) >=
      CONVERGENT_PARADOX_GENESECT_TIER
  ) {
    player.convergentParadoxGenesectGranted = true
    advanceFossilUnlockProgress(player, Pkm.GENESECT)
  }
}

export function checkRainbowHourReward(player: Player) {
  if (
    player.rainbowHourRewarded ||
    !player.blessings?.includes(Blessing.RAINBOW_HOUR)
  )
    return
  const fieldedEeveelutions = new Set(
    schemaValues(player.board)
      .filter(
        (pokemon) =>
          pokemon.positionY !== 0 && PkmFamily[pokemon.name] === Pkm.EEVEE
      )
      .map((pokemon) => pokemon.name)
  )
  fieldedEeveelutions.delete(Pkm.EEVEE)
  if (fieldedEeveelutions.size >= RAINBOW_HOUR_EEVEELUTIONS_TARGET) {
    player.rainbowHourRewarded = true
    player.addMoney(RAINBOW_HOUR_GOLD_REWARD, true, null)
    player.titles.add(Title.PRIDE)
  }
}

export function isPokemonManifestationLocked(
  player: Player,
  pokemonId: string
): boolean {
  return player.manifestedPokemonIds.includes(pokemonId)
}

export function getUniqueFieldCap(player: Player): number | null {
  if (player.blessings?.includes(Blessing.MIX_AND_MATCH_II))
    return MIX_AND_MATCH_II_FIELD_CAP
  if (player.blessings?.includes(Blessing.MIX_AND_MATCH_I))
    return MIX_AND_MATCH_I_FIELD_CAP
  return null
}

export function isUniqueFieldCapReached(
  player: Player,
  pokemonBeingPlaced: Pokemon,
  pokemonLeavingBoard?: Pokemon
): boolean {
  const cap = getUniqueFieldCap(player)
  if (cap === null || pokemonBeingPlaced.rarity !== Rarity.UNIQUE) return false
  /* a swap frees the slot the other unit is vacating, so a one-for-one unique
     trade stays legal even while sitting exactly on the cap */
  const fieldedUniques = schemaValues(player.board).filter(
    (pokemon) =>
      pokemon.positionY !== 0 &&
      pokemon.rarity === Rarity.UNIQUE &&
      pokemon.id !== pokemonBeingPlaced.id &&
      pokemon.id !== pokemonLeavingBoard?.id
  ).length
  return fieldedUniques >= cap
}

function regionSynergies(player: Player): Synergy[] {
  return player.map === "town"
    ? []
    : (RegionDetails[player.map]?.synergies ?? [])
}

export function grantRegionalTreasuresOnRegionChange(player: Player) {
  if (player.blessings?.includes(Blessing.REGIONAL_TREASURES)) {
    grantRegionalGem(player)
  }
  if (player.blessings?.includes(Blessing.REGIONAL_TREASURES_II)) {
    grantRegionalTreasures2(player)
  }
}

/* STARTER_CHOICE copies are minted fresh rather than drawn from the pool, so
   nine of them never starve the lobby of that common line */
// false only when a copy is still owed but could not land on a full bench
export function giftStarterChoiceCopy(player: Player): boolean {
  if (!player.starterChoicePokemon) return true
  return giftPokemonIfBenchHasRoom(player, player.starterChoicePokemon)
}

function payGoldPyramidIncome(player: Player, state: GameState) {
  const alivePlayers = schemaValues(state.players).filter((p) => p.alive)
  const playersInPyramid = alivePlayers.filter(
    (p) => p.goldPyramidLevel !== -1
  ).length
  player.addBlessingGold(
    playersInPyramid === alivePlayers.length
      ? GOLD_PYRAMID_FULL_PYRAMID_GOLD
      : Math.floor(playersInPyramid / GOLD_PYRAMID_PLAYERS_PER_GOLD)
  )
}

export function applyRecurringBlessingGrants(player: Player, state: GameState) {
  if (player.starterChoiceRoundsLeft > 0 && giftStarterChoiceCopy(player)) {
    player.starterChoiceRoundsLeft -= 1
  }

  if (
    player.blessings?.includes(Blessing.BP_REWARDS) &&
    state.stageLevel >= player.bpRewardsNextStage
  ) {
    player.items.push(
      ...pickNRandomIn(ItemComponents, BP_REWARDS_RECURRING_COMPONENTS)
    )
    player.bpRewardsNextStage += BP_REWARDS_ROUND_INTERVAL
  }
  if (player.blessings?.includes(Blessing.BP_REWARDS)) {
    player.blessingsRef?.questProgress.set(
      Blessing.BP_REWARDS,
      Math.max(0, player.bpRewardsNextStage - state.stageLevel)
    )
  }
  if (player.blessings?.includes(Blessing.SUPPORTIVE_SOUL)) {
    updateSupportiveSoulRoundsLeft(player, state)
  }
  if (player.blessings?.includes(Blessing.TRASH_TO_TREASURE)) {
    recycleTrashToTreasure(player)
  }
  if (player.blessings?.includes(Blessing.GOLD_PYRAMID)) {
    payGoldPyramidIncome(player, state)
  }
  // a full bench skips this round's copy: queued copies would pile up
  if (
    player.blessings?.includes(Blessing.STAR_SHOWER) &&
    player.starShowerFamily
  ) {
    giftPokemonIfBenchHasRoom(player, player.starShowerFamily)
  }
  grantOwedRecruits(player)
  if (getWonderMailBlessing(player.blessings)) {
    replaceUnreachableWonderMailSteps(player)
  }
}

export function grantSweetTreat(player: Player) {
  // A treat left in inventory for one full round becomes Leftovers before the
  // next round's fresh treat is granted. Consumed treats are simply absent.
  if (player.sweetTreat) {
    const staleTreatIndex = player.items.indexOf(player.sweetTreat)
    if (staleTreatIndex >= 0) {
      // ArraySchema does not reliably synchronize an in-place splice
      // replacement to clients. Remove and add as two tracked mutations.
      player.items.splice(staleTreatIndex, 1)
      player.items.push(Item.LEFTOVERS)
    }
  }
  player.sweetTreat = pickRandomIn([Item.CASTELIACONE, Item.WHIPPED_DREAM])
  player.items.push(player.sweetTreat)
}

function buryExcadrite(player: Player) {
  if (player.buriedItems.includes(Item.EXCADRITE)) return
  const undugTiles = player.buriedItems
    .map((_, index) => index)
    .filter((index) => player.groundHoles[index] < 5)
  const undugTilesWithoutTreasure = undugTiles.filter(
    (index) => player.buriedItems[index] == null
  )
  const tiles =
    undugTilesWithoutTreasure.length > 0
      ? undugTilesWithoutTreasure
      : undugTiles
  if (tiles.length > 0) player.buriedItems[pickRandomIn(tiles)] = Item.EXCADRITE
}

/* TREASURE_TRAIL: point at an undug tile that still holds something, or clear
   the marker once the board has nothing left to find */
export function revealNextBuriedTreasure(
  player: Player,
  state: GameState,
  // the on-pick call runs before the blessing is registered on the player
  skipBlessingCheck = false
) {
  const owned = state.blessingsByPlayerId.get(player.id)
  if (!owned) return
  if (
    !skipBlessingCheck &&
    !player.blessings?.includes(Blessing.TREASURE_TRAIL)
  )
    return
  if (
    owned.treasureTrailHighlight >= 0 &&
    player.buriedItems[owned.treasureTrailHighlight] != null &&
    player.groundHoles[owned.treasureTrailHighlight] < 5
  ) {
    return // the current marker is still pointing at something
  }
  const candidates = player.buriedItems
    .map((item, index) => ({ item, index }))
    .filter(({ item, index }) => item != null && player.groundHoles[index] < 5)
    .map(({ index }) => index)
  owned.treasureTrailHighlight =
    candidates.length > 0 ? pickRandomIn(candidates) : -1
}

export function grantRegionalGem(player: Player) {
  const gems = regionSynergies(player)
    .map((synergy) => GemBySynergy[synergy])
    .filter((gem): gem is Item => gem != null)
  if (gems.length > 0) grantSynergyAwareItem(player, pickRandomIn(gems))
}

export function grantRegionalTreasures2(player: Player) {
  regionSynergies(player).forEach((synergy) => {
    const gem = GemBySynergy[synergy]
    if (gem) grantSynergyAwareItem(player, gem)
  })
}

function grantManifestation(
  player: Player,
  state: GameState,
  blessing: Blessing,
  candidates: Pkm[],
  heldItem: Item
): boolean {
  const pokemon = giftLockedPokemon(player, pickRandomIn(candidates), heldItem)
  if (!pokemon) return false
  scheduleBlessingGrant(player, state, blessing, [MANIFESTATION_UNLOCK_STAGE])
  return true
}

// parked on the far right, out of the way of the bench the player actually uses
function giftLockedPokemon(player: Player, pkm: Pkm, heldItem?: Item) {
  const freeCellX = getLastAvailablePositionInBench(player.board, getBenchSize(player.blessings))
  if (freeCellX === null) return null
  const pokemon = PokemonFactory.createPokemonFromName(
    getAltFormForPlayer(pkm, player),
    player
  )
  pokemon.positionX = freeCellX
  pokemon.positionY = 0
  if (heldItem) pokemon.items.add(heldItem)
  pokemon.manifestationLocked = true
  player.board.set(pokemon.id, pokemon)
  pokemon.onAcquired(player)
  player.manifestedPokemonIds.push(pokemon.id)
  return pokemon
}

function releaseManifestedPokemons(player: Player) {
  player.manifestedPokemonIds.forEach((id) => {
    const pokemon = player.board.get(id)
    if (pokemon) pokemon.manifestationLocked = false
  })
  player.manifestedPokemonIds = []
  /* the copies the lock held apart may now be a complete set */
  player.board.forEach((pokemon) => {
    if (
      pokemon.hasEvolution &&
      pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
      pokemon.action !== PokemonActionState.EXPLORING
    ) {
      EvolutionManager.tryEvolve(pokemon, player)
    }
  })
}

function getGiftableUniques(): Pkm[] {
  return PRECOMPUTED_POKEMONS_PER_RARITY[Rarity.UNIQUE].filter(
    (pkm) =>
      PkmFamily[pkm] !== Pkm.COSMOG &&
      !isMegaEvolutionLocked(pkm) &&
      !Object.values(PkmDuos).some((members) => members.includes(pkm))
  )
}

function giftRandomUniques(player: Player, amount: number): boolean {
  if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < amount) return false
  pickNRandomIn(getGiftableUniques(), amount).forEach((pkm: Pkm) =>
    giftPokemonIfBenchHasRoom(player, pkm)
  )
  return true
}

function giftUniqueOfHighestSynergy(player: Player): boolean {
  const uniques = getGiftableUniques()
  const matchingUniques = player.synergies
    .getTopSynergies(Object.keys(Synergy).length)
    .map((synergy) =>
      uniques.filter((pkm) => getPokemonData(pkm).types.includes(synergy))
    )
    .find((matching) => matching.length > 0)
  return giftPokemonIfBenchHasRoom(
    player,
    pickRandomIn(matchingUniques ?? uniques)
  )
}

// a duo is one pick, so it only counts once
function getUniquesCountingDuosOnce(player: Player): Pokemon[] {
  const countedDuos = new Set<string>()
  return schemaValues(player.board).filter((pokemon) => {
    if (pokemon.rarity !== Rarity.UNIQUE) return false
    const duo = Object.entries(PkmDuos).find(([, members]) =>
      members.includes(pokemon.name)
    )?.[0]
    if (!duo) return true
    if (countedDuos.has(duo)) return false
    countedDuos.add(duo)
    return true
  })
}

function grantWindowShoppingRerolls(player: Player) {
  if (!player.boughtPokemonThisRound) {
    player.shopFreeRolls += WINDOW_SHOPPING_ROUND_FREE_ROLLS
  }
  player.boughtPokemonThisRound = false
}

function rewardTidyBench(player: Player) {
  const benchSize = getBenchSize(player.blessings)
  if (getFreeSpaceOnBench(player.board, benchSize) === benchSize) {
    player.addExperience(TIDY_UP_EXPERIENCE)
  }
}

const CATCH_OF_THE_DAY_RARITIES = [
  Rarity.UNCOMMON,
  Rarity.RARE,
  Rarity.EPIC,
  Rarity.ULTRA
]

// PvE rounds fall on stages 9, 14, 19 and 24
function catchOfTheDayRarityIndex(stage: number): number {
  if (stage <= 10) return 0
  if (stage <= 15) return 1
  if (stage <= 20) return 2
  return 3
}

// the catch is rolled now and queued, so a full bench only delays it
function scheduleCatchOfTheDay(player: Player, state: GameState) {
  const stars = chance(CATCH_OF_THE_DAY_TWO_STAR_CHANCE) ? 2 : 1
  const encodedCatch = catchOfTheDayRarityIndex(state.stageLevel) * 10 + stars
  scheduleBlessingGrant(
    player,
    state,
    Blessing.CATCH_OF_THE_DAY,
    [state.stageLevel],
    encodedCatch
  )
}

function wishGiftCandidates(
  player: Player,
  rarity: Rarity,
  stars: number
): Pkm[] {
  return PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter(
    (pkm: Pkm) =>
      getPokemonData(pkm).stars === stars &&
      !isMegaEvolutionLocked(pkm) &&
      player.canFindPokemonOnMap(pkm)
  )
}

// an additional Pokémon joins the shop pool, listed under Added by Wishes
function giftWishPokemon(player: Player, state: GameState, pkm: Pkm) {
  if (getPokemonData(pkm).additional) {
    state.shop.addAdditionalPokemon(PkmFamily[pkm], state, true)
  }
  return giftPokemonIfBenchHasRoom(player, pkm)
}

function giftPokemonOfTopSynergy(
  player: Player,
  state: GameState,
  rarity: Rarity
): boolean {
  const [topSynergy] = player.synergies.getTopSynergies(1)
  const familiesOnBoard = new Set(
    schemaValues(player.board).map((pokemon) => PkmFamily[pokemon.name])
  )
  const candidates = wishGiftCandidates(player, rarity, 1)
  const tailored = candidates.filter(
    (pkm) =>
      getPokemonData(pkm).types.includes(topSynergy) &&
      !familiesOnBoard.has(PkmFamily[pkm])
  )
  const pool = tailored.length > 0 ? tailored : candidates
  if (pool.length === 0) return true
  return giftWishPokemon(player, state, pickRandomIn(pool))
}

function placeTruffleCottagePet(player: Player): boolean {
  const pet = PokemonFactory.createPokemonFromName(Pkm.LECHONK, player)
  const fieldPosition = getFirstAvailablePositionOnBoard(
    player.board,
    pet.range
  )
  if (!fieldPosition) return false
  pet.truffleCottagePet = true
  pet.canBeBenched = false
  pet.canBeSold = false
  pet.items.add(Item.CHEF_HAT)
  pet.canHoldItems = false
  pet.positionX = fieldPosition[0]
  pet.positionY = fieldPosition[1]
  player.board.set(pet.id, pet)
  return true
}

function rewardEpicRevengeLoss(player: Player, state: GameState) {
  if (player.epicRevengeLossesLeft <= 0) return
  if (player.history.at(-1)?.result !== BattleResult.DEFEAT) return
  const familiesOnBoard = new Set(
    schemaValues(player.board).map((pokemon) => PkmFamily[pokemon.name])
  )
  const candidates = wishGiftCandidates(player, Rarity.EPIC, 1)
  const newFamilies = candidates.filter(
    (pkm) => !familiesOnBoard.has(PkmFamily[pkm])
  )
  const pool = newFamilies.length > 0 ? newFamilies : candidates
  if (pool.length === 0) return
  // a full bench keeps the reward for the next loss
  if (!giftWishPokemon(player, state, pickRandomIn(pool))) return
  player.epicRevengeLossesLeft -= 1
}

function openSupply(player: Player, blessing: Blessing): boolean {
  const supplyItems = SupplyItems[blessing]
  if (!supplyItems) return true
  player.choices.push(
    new PlayerChoice({ type: "supply", items: [...supplyItems] })
  )
  return true
}

function openWonderMail(
  player: Player,
  state: GameState,
  blessing: Blessing
): boolean {
  dealWonderMailCode(player, WONDER_MAIL_FIRST_CODE_LENGTH)
  WonderMailStages[blessing]?.forEach((stage, index) => {
    if (stage <= state.stageLevel) return
    scheduleBlessingGrant(
      player,
      state,
      blessing,
      [stage],
      WONDER_MAIL_FIRST_CODE_LENGTH + index + 1
    )
  })
  return true
}

function dealWonderMailCode(player: Player, length: number) {
  const ref = player.blessingsRef
  if (!ref) return
  const canBuyExperience = player.experienceManager.canLevelUp()
  let unitsOwned = player.board.size
  const code: WonderMailAction[] = []
  for (let step = 0; step < length; step++) {
    const action = pickRandomIn(
      Object.values(WonderMailAction).filter(
        (candidate) =>
          (candidate !== WonderMailAction.LEVEL_UP || canBuyExperience) &&
          (candidate !== WonderMailAction.SELL || unitsOwned > 0)
      )
    )
    if (action === WonderMailAction.BUY) unitsOwned++
    if (action === WonderMailAction.SELL) unitsOwned--
    code.push(action)
  }
  ref.wonderMailCode.clear()
  ref.wonderMailCode.push(...code)
  ref.wonderMailProgress = 0
}

export function replaceUnreachableWonderMailSteps(player: Player) {
  const ref = player.blessingsRef
  if (!ref || player.experienceManager.canLevelUp()) return
  const codeLength = ref.wonderMailCode.length
  for (let step = ref.wonderMailProgress; step < codeLength; step++) {
    if (ref.wonderMailCode[step] === WonderMailAction.LEVEL_UP) {
      ref.wonderMailCode[step] = WonderMailAction.REROLL
    }
  }
}

// a wrong action keeps the longest tail of recent actions that still starts
// the code, so R R R on code R R B leaves two steps lit, not zero
export function advanceWonderMail(player: Player, action: WonderMailAction) {
  if (!getWonderMailBlessing(player.blessings)) return
  const ref = player.blessingsRef
  if (!ref) return
  const code = [...ref.wonderMailCode]
  if (code.length === 0 || ref.wonderMailProgress >= code.length) return
  const recentActions = [...code.slice(0, ref.wonderMailProgress), action]
  let matched = 0
  for (let k = recentActions.length; k > 0; k--) {
    const tail = recentActions.slice(-k)
    if (tail.every((recent, i) => recent === code[i])) {
      matched = k
      break
    }
  }
  ref.wonderMailProgress = matched
  if (matched === code.length) {
    player.addBlessingGold(WONDER_MAIL_GOLD_PER_ACTION * code.length)
  } else {
    replaceUnreachableWonderMailSteps(player)
  }
}

function grantOwedRecruits(player: Player) {
  while (player.owedRecruits.length > 0) {
    if (!giftPokemonIfBenchHasRoom(player, player.owedRecruits[0])) return
    player.owedRecruits.shift()
  }
}

function openAdventureBag(
  player: Player,
  state: GameState,
  blessing: Blessing,
  reward: number,
  delayRounds: number
): boolean {
  player.addBlessingGold(reward)
  player.shopFreeRolls += reward
  healPlayerLife(player, reward, state)
  scheduleBlessingGrant(player, state, blessing, [
    state.stageLevel + delayRounds
  ])
  return true
}

function grantCalculatedLoss(player: Player) {
  if (player.history.at(-1)?.result !== BattleResult.DEFEAT) return
  player.addBlessingGold(CALCULATED_LOSS_GOLD)
  player.shopFreeRolls += 1
}

function refundPlunderedGold(player: Player) {
  const spent = player.plunderGoldSpentThisFight ?? 0
  player.plunderGoldSpentThisFight = 0
  if (spent > 0 && player.history.at(-1)?.result === BattleResult.WIN) {
    player.addMoney(spent * PLUNDER_GOLD_MULTIPLIER, true, null)
  }
}

export function grantRobinGemsReward(player: Player, state: GameState) {
  if (!state.hasBlessing(player.id, Blessing.ROBIN_GEMS)) return
  const latestBattle = player.history.at(-1)
  if (!latestBattle || latestBattle.result !== BattleResult.WIN) return
  if (player.robinGemsOpponentsRewarded.includes(latestBattle.id)) return
  const opponent = state.players.get(latestBattle.id)
  if (!opponent) return
  const gemSynergies = [...opponent.synergies.entries()].filter(
    ([synergy, count]) => count > 0 && GemBySynergy[synergy] !== undefined
  )
  if (gemSynergies.length === 0) return
  const activeGemSynergies = gemSynergies.filter(
    ([synergy, count]) => count >= SynergyTiersThresholds[synergy][0]
  )
  const eligibleGemSynergies =
    activeGemSynergies.length > 0 ? activeGemSynergies : gemSynergies
  const highestCount = Math.max(
    ...eligibleGemSynergies.map(([, count]) => count)
  )
  const highestSynergies = eligibleGemSynergies
    .filter(([, count]) => count === highestCount)
    .map(([synergy]) => synergy)
  const gem = GemBySynergy[pickRandomIn(highestSynergies)]
  if (gem) grantSynergyAwareItem(player, gem)
  player.robinGemsOpponentsRewarded.push(latestBattle.id)
}

function heroBlessingEffect(
  blessing: Blessing,
  player: Player,
  state: GameState,
  room?: GameRoom
): boolean {
  const gift = HERO_BLESSING_GIFT[blessing]
  const bonusMaxHp =
    gift &&
    (getPokemonData(gift).rarity === Rarity.HATCH ||
      HERO_BLESSINGS_WITH_STRONG_GIFT.includes(blessing))
      ? HERO_BLESSING_HATCH_MAX_HP
      : 0
  if (
    gift &&
    giftPokemonIfBenchHasRoom(
      player,
      getAltFormForPlayer(gift, player),
      bonusMaxHp
    ) === false
  )
    return false
  const family = HERO_BLESSING_FAMILY[blessing]
  if (!family) return true

  if (HERO_BLESSING_ADDS_TO_POOL.includes(blessing)) {
    const normalForm = (Object.keys(PkmRegionalVariants) as Pkm[]).find((pkm) =>
      PkmRegionalVariants[pkm]!.includes(family)
    )
    state.shop.addAdditionalPokemon(normalForm ?? family, state, true)
  }
  if (HERO_BLESSING_FAMILY_FOUND_EVERYWHERE[blessing]) {
    player.updateRegionalPool(state, true, player.map, [blessing])
  }
  return true
}

const CHARGING_UP_DAMAGE_PER_CELL_BATTERY = 12
const BURNING_SHARDS_DAMAGE_PER_FIRE_SHARD = 12

export function updatePrismaticQuests(player: Player) {
  if (!player.hasPrismaticQuests()) return
  player.recordPrismaticQuestBest(PrismaticQuest.CRIT, player.money)
  player.recordPrismaticQuestBest(
    PrismaticQuest.EXPAND,
    player.experienceManager.level
  )
  player.trackPrismaticBoardQuests()
}

export function recordLineUpQuest(player: Player) {
  if (!player.hasPrismaticQuests()) return
  const occupied = new Set(
    schemaValues(player.board)
      .filter((pokemon) => pokemon.positionY > 0)
      .map((pokemon) => `${pokemon.positionX},${pokemon.positionY}`)
  )
  let longest = 0
  for (let y = 1; y < BOARD_SIDE_HEIGHT; y++) {
    let sideBySide = 0
    for (let x = 0; x < BOARD_WIDTH; x++) {
      sideBySide = occupied.has(`${x},${y}`) ? sideBySide + 1 : 0
      longest = Math.max(longest, sideBySide)
    }
  }
  player.recordPrismaticQuestBest(PrismaticQuest.LINE_UP, longest)
}

// a synergy counts once its final tier has been reached at any point, so the
// two do not have to be active together
export function checkIndecisionSynergies(player: Player) {
  if (!player.hasPrismaticQuests()) return
  Object.values(Synergy).forEach((synergy) => {
    const maxTier = getHighestSynergyTier(synergy)
    if (
      (player.synergies.get(synergy) ?? 0) >= maxTier &&
      !player.indecisionSynergiesReached.has(synergy)
    ) {
      player.indecisionSynergiesReached.add(synergy)
      player.advancePrismaticQuest(PrismaticQuest.INDECISION)
    }
  })
}

export function claimPrismaticQuest(player: Player, quest: PrismaticQuest) {
  const progress = player.blessingsRef?.questProgress
  const definition = PrismaticQuestDefinitions[quest]
  if (
    !progress ||
    !definition ||
    !player.hasPrismaticQuests() ||
    progress.has(getPrismaticQuestClaimedKey(quest)) ||
    player.getPrismaticQuestProgress(quest) < definition.target
  ) {
    return
  }
  const claimsEveryQuest =
    player.specialGameRule === SpecialGameRule.QUEST_BOARD
  const alreadyClaimedOne = PrismaticQuestsInOrder.some((claimed) =>
    progress.has(getPrismaticQuestClaimedKey(claimed))
  )
  if (!claimsEveryQuest && alreadyClaimedOne) return
  progress.set(getPrismaticQuestClaimedKey(quest), 1)
  player.items.push(definition.reward)
}

const blessingShardRewards: {
  [blessing in Blessing]?: { item: Item; damagePerGrant: number }
} = {
  [Blessing.CHARGING_UP]: {
    item: Item.CELL_BATTERY,
    damagePerGrant: CHARGING_UP_DAMAGE_PER_CELL_BATTERY
  },
  [Blessing.BURNING_SHARDS]: {
    item: Item.FIRE_SHARD,
    damagePerGrant: BURNING_SHARDS_DAMAGE_PER_FIRE_SHARD
  }
}

export function checkBlessingQuests(player: Player, state: GameState) {
  const owned = state.blessingsByPlayerId.get(player.id)
  if (!owned) return

  owned.blessings.forEach((blessing) => {
    const shardReward = blessingShardRewards[blessing]
    if (shardReward) {
      const earned = Math.floor(
        player.gameStats.totalPlayerDamageDealt /
          getPlayerDamageDealtRequired(
            shardReward.damagePerGrant,
            state.gameMode
          )
      )
      const alreadyGranted =
        player.blessingQuestThresholdsReached.get(blessing) ?? 0
      if (earned > alreadyGranted) {
        for (let i = alreadyGranted; i < earned; i++) {
          player.items.push(
            shardReward.item === Item.FIRE_SHARD
              ? player.fireShardVersion
              : shardReward.item
          )
        }
        player.blessingQuestThresholdsReached.set(blessing, earned)
      }
    }
  })
}

export function applyBlessingTrigger(
  player: Player,
  state: GameState,
  trigger: BlessingTrigger
) {
  const owned = state.blessingsByPlayerId.get(player.id)
  if (!owned) return
  owned.blessings.forEach((blessing) => {
    blessingTriggerEffectService[blessing]?.[trigger]?.(player, state)
  })
}

function grantRankUpExperience(player: Player, state: GameState) {
  if (state.stageLevel > RANK_UP_LAST_STAGE) return
  player.addExperience(RANK_UP_EXPERIENCE)
}

function giftRaltsForRaltsLineDamage(player: Player) {
  if (player.raltsLineDamage < KNIGHT_AND_PRINCESS_DAMAGE_PER_RALTS) return
  const { hasGardevoir, hasGallade } = getKnightAndPrincessPair(
    schemaValues(player.board)
  )
  if (hasGardevoir && hasGallade) return
  if (giftPokemonIfBenchHasRoom(player, Pkm.RALTS)) {
    player.raltsLineDamage -= KNIGHT_AND_PRINCESS_DAMAGE_PER_RALTS
  }
}

function rewardFullBench(player: Player) {
  if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) === 0) {
    player.addExperience(PARK_BENCH_FULL_BENCH_EXPERIENCE)
  }
}

export const blessingTriggerEffectService: {
  [blessing in Blessing]?: {
    [trigger in BlessingTrigger]?: (player: Player, state: GameState) => void
  }
} = {
  [Blessing.BERRY_POUCH]: {
    [BlessingTrigger.PVE_END]: (player) =>
      player.items.push(pickRandomIn(Berries)),
    [BlessingTrigger.PVP_END]: (player) =>
      player.items.push(pickRandomIn(Berries))
  },

  [Blessing.THE_KNIGHT_AND_THE_PRINCESS]: {
    [BlessingTrigger.PVE_END]: giftRaltsForRaltsLineDamage,
    [BlessingTrigger.PVP_END]: giftRaltsForRaltsLineDamage
  },

  [Blessing.PARK_BENCH]: {
    [BlessingTrigger.PVE_END]: rewardFullBench,
    [BlessingTrigger.PVP_END]: rewardFullBench
  },

  // a round is PVE or PVP, never both, so the two together fire once per round
  [Blessing.RANK_UP]: {
    [BlessingTrigger.PVE_END]: grantRankUpExperience,
    [BlessingTrigger.PVP_END]: grantRankUpExperience
  },

  [Blessing.SCHOOL_BUS]: {
    [BlessingTrigger.PVE_END]: (player) => {
      giftPokemonIfBenchHasRoom(player, Pkm.WISHIWASHI)
    }
  },

  [Blessing.BANANA_BUSINESS]: {
    [BlessingTrigger.PVE_END]: (player) => {
      for (let i = 0; i < BANANA_BUSINESS_NANAB_BERRIES; i++) {
        player.items.push(Item.NANAB_BERRY)
      }
    }
  },

  [Blessing.SWEET_SUBSCRIPTION]: {
    [BlessingTrigger.PVE_END]: (player) =>
      player.items.push(pickRandomIn(Sweets)),
    [BlessingTrigger.PVP_END]: (player) =>
      player.items.push(pickRandomIn(Sweets))
  },

  [Blessing.MUNCHLAX_DELIVERY]: {
    [BlessingTrigger.CAROUSEL_END]: (player) =>
      player.items.push(Item.PICNIC_SET)
  },

  [Blessing.PLUNDER]: {
    [BlessingTrigger.PVE_END]: (player) => refundPlunderedGold(player),
    [BlessingTrigger.PVP_END]: (player) => refundPlunderedGold(player)
  },

  [Blessing.CALCULATED_LOSS]: {
    [BlessingTrigger.PVE_END]: (player) => grantCalculatedLoss(player),
    [BlessingTrigger.PVP_END]: (player) => grantCalculatedLoss(player)
  },

  [Blessing.WINDOW_SHOPPING]: {
    [BlessingTrigger.PVE_END]: (player) => grantWindowShoppingRerolls(player),
    [BlessingTrigger.PVP_END]: (player) => grantWindowShoppingRerolls(player)
  },

  [Blessing.EPIC_REVENGE]: {
    [BlessingTrigger.PVP_END]: (player, state) =>
      rewardEpicRevengeLoss(player, state)
  },

  [Blessing.TIDY_UP]: {
    [BlessingTrigger.PVP_END]: (player) => rewardTidyBench(player)
  },

  [Blessing.CATCH_OF_THE_DAY]: {
    [BlessingTrigger.PVE_END]: (player, state) =>
      scheduleCatchOfTheDay(player, state)
  },

  [Blessing.ON_WATCH]: {
    [BlessingTrigger.CAROUSEL_END]: (player, state) => {
      // a locked player has nothing affordable left at a shop encounter
      const wasShopEncounter =
        state.townEncounter != null &&
        state.townEncounter in TownEncounterSellPrice
      player.addBlessingGold(
        wasShopEncounter ? ON_WATCH_SHOP_GOLD : ON_WATCH_GOLD
      )
      healPlayerLife(player, ON_WATCH_LIFE, state)
    }
  },

  [Blessing.GOLDEN_CANOPY]: {
    [BlessingTrigger.PVE_END]: (player) =>
      player.addBlessingGold(GOLDEN_CANOPY_PVE_GOLD)
  },

  [Blessing.RECRUIT]: {
    [BlessingTrigger.PVP_END]: (player) => grantOwedRecruits(player)
  },

  [Blessing.CURSE_OF_CORAL]: {
    // the stage has already advanced, so this still pays after the stage 11 fight
    [BlessingTrigger.PVP_END]: (player, state) => {
      if (state.stageLevel > CURSE_OF_CORAL_LAST_STAGE) return
      giftPokemonIfBenchHasRoom(player, Pkm.CORSOLA)
    }
  },

  [Blessing.PANIC_BUTTON]: {
    [BlessingTrigger.PVE_END]: (player) => {
      grantPanicButtonUnown(player)
    }
  },

  [Blessing.TEMPLE_OF_LANGUAGE]: {
    [BlessingTrigger.PVE_END]: (player) =>
      giftPokemonIfBenchHasRoom(player, pickRandomIn(Unowns))
  },

  [Blessing.GARDENING]: {
    [BlessingTrigger.PVP_END]: (player) => {
      if (player.history.at(-1)?.result !== BattleResult.DEFEAT) return
      const floraCount = player.synergies.get(Synergy.FLORA) ?? 0
      const mulchGained = [...SynergyTiersThresholds[Synergy.FLORA]]
        .reverse()
        .find((threshold) => floraCount >= threshold)
      if (mulchGained) player.collectMulch(mulchGained)
    }
  }
}

export const blessingScheduledEffectService: {
  [blessing in Blessing]?: (
    player: Player,
    state: GameState,
    value?: number
    // false means the grant could not land and is re-queued for the next stage
  ) => void | boolean
} = {
  [Blessing.UNIQUE_IMBALANCE]: (player) => giftUniqueOfHighestSynergy(player),

  [Blessing.HARD_COMMIT]: (player, state, value) => {
    const gem = SynergyGems[value ?? 0]
    if (gem) grantSynergyAwareItem(player, gem)
  },

  [Blessing.ADVENTURE_BAG_I]: (player, state) =>
    giftPokemonOfTopSynergy(player, state, Rarity.RARE),

  [Blessing.ADVENTURE_BAG_II]: (player, state) =>
    giftPokemonOfTopSynergy(player, state, Rarity.ULTRA),

  [Blessing.FAST_LEARNER]: (player) => {
    player.addExperience(FAST_LEARNER_EXPERIENCE)
  },

  [Blessing.DIVIDENDS]: (player) => {
    player.addBlessingGold(DIVIDENDS_GOLD)
  },

  [Blessing.CATCH_OF_THE_DAY]: (player, state, value) => {
    const encodedCatch = value ?? 1
    const rarity = CATCH_OF_THE_DAY_RARITIES[Math.floor(encodedCatch / 10)]
    const candidates = wishGiftCandidates(player, rarity, encodedCatch % 10)
    if (candidates.length === 0) return true
    return giftWishPokemon(player, state, pickRandomIn(candidates))
  },

  ...gymTrainerReleases(),

  [Blessing.WONDER_MAIL_I]: (player, _state, value) =>
    dealWonderMailCode(player, value ?? WONDER_MAIL_FIRST_CODE_LENGTH),
  [Blessing.WONDER_MAIL_II]: (player, _state, value) =>
    dealWonderMailCode(player, value ?? WONDER_MAIL_FIRST_CODE_LENGTH),
  [Blessing.WONDER_MAIL_III]: (player, _state, value) =>
    dealWonderMailCode(player, value ?? WONDER_MAIL_FIRST_CODE_LENGTH),
  [Blessing.TRUFFLE_COTTAGE]: (player) => placeTruffleCottagePet(player),
  [Blessing.SEA_CRYSTAL]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.PHIONE),

  [Blessing.MANIFESTATION_AP]: (player) => releaseManifestedPokemons(player),

  [Blessing.MANIFESTATION_AD]: (player) => releaseManifestedPokemons(player),

  [Blessing.MANIFESTATION_DEF]: (player) => releaseManifestedPokemons(player),

  /* items always land, so these return void rather than a grant result: an
     expression body would leak the push's number into the union */
  [Blessing.CINCCINOS_GIFTS_I]: (player) => {
    player.items.push(Item.SILK_SCARF)
  },

  [Blessing.CINCCINOS_GIFTS_II]: (player) => {
    player.items.push(Item.SILK_SCARF)
  },

  [Blessing.RELIC_FRAGMENT]: (player) => {
    player.items.push(Item.LAPRAS_PASSPORT)
  },

  [Blessing.ITEMFINDER_I]: (player) => {
    player.items.push(pickRandomIn(ItemComponents))
  },

  [Blessing.ITEMFINDER_II]: (player) => {
    player.items.push(pickRandomIn(ItemComponents))
  },

  [Blessing.ITEMFINDER_III]: (player) => {
    player.items.push(pickRandomIn(ItemComponents))
  },

  [Blessing.LEGENDARY_GAMBIT]: (player) =>
    giftLegendaryMatchingTopSynergy(player),

  [Blessing.DEEP_INVESTMENTS]: (player, _state, value) => {
    player.addMoney(value ?? 0, true, null)
  },

  [Blessing.TRANSFORM]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.DITTO),

  [Blessing.HEATRANS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.HEATRANS_SONG),

  [Blessing.RAYQUAZAS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.RAYQUAZAS_SONG),

  [Blessing.MEWS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.MEWS_SONG),

  [Blessing.GROUDONS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.GROUDONS_SONG),

  [Blessing.ARTICUNOS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.ARTICUNOS_SONG),

  [Blessing.GIRATINAS_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.GIRATINAS_SONG),

  [Blessing.KYOGRES_SONG]: (player) =>
    grantSongReinforcement(player, Blessing.KYOGRES_SONG),

  [Blessing.SUPPORTIVE_SOUL]: (player) => grantSupportiveSoulItem(player)
}

function grantRandomUnowns(player: Player) {
  if (
    getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) <
    LANGUAGE_BARRIER_UNOWNS_GRANTED
  ) {
    return false
  }
  for (let i = 0; i < LANGUAGE_BARRIER_UNOWNS_GRANTED; i++) {
    giftPokemonIfBenchHasRoom(player, pickRandomIn(Unowns))
  }
  return true
}

function grantSpindaCasinoSlot(player: Player, slot: SpindaCasinoSlot) {
  if (slot === "JACKPOT") player.addBlessingGold(SPINDA_CASINO_JACKPOT_GOLD)
  else if (slot === "FREE_ROLLS") player.shopFreeRolls += SPINDA_CASINO_REWARD
  else if (slot === "GOLD") player.addBlessingGold(SPINDA_CASINO_REWARD)
  else player.addExperience(SPINDA_CASINO_REWARD)
}

// every pull is rolled up front for the client's slot machine, then paid as
// its reels stop
function pullSpindaCasino(player: Player, room?: GameRoom) {
  const pulls: SpindaCasinoSlot[] = [pickRandomIn(SPINDA_CASINO_SLOTS)]
  while (pulls.at(-1) === "JACKPOT") {
    pulls.push(pickRandomIn(SPINDA_CASINO_SLOTS))
  }
  if (!room) {
    pulls.forEach((slot) => grantSpindaCasinoSlot(player, slot))
    return
  }
  room.clients
    .find((client) => client.auth.uid === player.id)
    ?.send(Transfer.SPINDA_CASINO_PULLS, pulls)
  pulls.forEach((slot, index) => {
    room.clock.setTimeout(
      () => grantSpindaCasinoSlot(player, slot),
      (index + 1) * SPINDA_CASINO_PULL_MS
    )
  })
}

export const blessingEffectService: {
  [blessing in Blessing]?: (
    player: Player,
    state: GameState,
    room?: GameRoom
  ) => boolean
} = {
  ...itemBlessingEffects(),
  ...synergyFamilyEffects("BADGE", 2),
  ...synergyFamilyEffects("CREST", 2),
  ...crownEffects,
  ...gymTrainerGrants(),

  [Blessing.GYM_LEADER]: (player) => {
    promoteGymTrainerStarters(player)
    player.items.push(Item.LAPRAS_PASSPORT)
    return true
  },

  [Blessing.LUNCH_MONEY]: () => true,
  [Blessing.CALCULATED_LOSS]: () => true,
  [Blessing.ADVENTURE_BAG_I]: (player, state) =>
    openAdventureBag(
      player,
      state,
      Blessing.ADVENTURE_BAG_I,
      ADVENTURE_BAG_I_REWARD,
      ADVENTURE_BAG_I_DELAY_ROUNDS
    ),
  [Blessing.ADVENTURE_BAG_II]: (player, state) =>
    openAdventureBag(
      player,
      state,
      Blessing.ADVENTURE_BAG_II,
      ADVENTURE_BAG_II_REWARD,
      ADVENTURE_BAG_II_DELAY_ROUNDS
    ),
  [Blessing.LOAN_SHARK]: (player) => {
    player.addBlessingGold(LOAN_SHARK_GOLD)
    player.loanSharkPending = true
    return true
  },
  [Blessing.FAST_LEARNER]: (player, state) => {
    player.addExperience(FAST_LEARNER_EXPERIENCE)
    scheduleBlessingGrant(
      player,
      state,
      Blessing.FAST_LEARNER,
      nextStages(state, FAST_LEARNER_EXTRA_ROUNDS)
    )
    return true
  },
  [Blessing.DIVIDENDS]: (player, state) => {
    player.addBlessingGold(DIVIDENDS_GOLD)
    scheduleBlessingGrant(
      player,
      state,
      Blessing.DIVIDENDS,
      DIVIDENDS_STAGES.filter((stage) => stage > state.stageLevel)
    )
    return true
  },
  [Blessing.CATCH_OF_THE_DAY]: () => true,
  [Blessing.TIDY_UP]: () => true,
  [Blessing.CONQUEST]: () => true,
  [Blessing.WINDOW_SHOPPING]: (player) => {
    player.shopFreeRolls += WINDOW_SHOPPING_FREE_ROLLS
    player.boughtPokemonThisRound = false
    return true
  },
  [Blessing.ON_WATCH]: () => true,
  [Blessing.GOLD_PYRAMID]: () => true,
  [Blessing.ODD_REMEDY]: () => true,
  [Blessing.TRUFFLE_COTTAGE]: (player, state) => {
    if (!placeTruffleCottagePet(player)) return false
    scheduleBlessingGrant(
      player,
      state,
      Blessing.TRUFFLE_COTTAGE,
      [TRUFFLE_COTTAGE_SECOND_PET_STAGE].filter(
        (stage) => stage > state.stageLevel
      )
    )
    return true
  },
  [Blessing.EPIC_REVENGE]: (player) => {
    player.epicRevengeLossesLeft = EPIC_REVENGE_LOSSES_REWARDED
    return true
  },
  [Blessing.HEAL_PULSE_I]: () => true,
  [Blessing.HEAL_PULSE_II]: () => true,
  [Blessing.DEEP_FOCUS_I]: () => true,
  [Blessing.DEEP_FOCUS_II]: () => true,
  [Blessing.TIME_PRESSURE]: () => true,
  [Blessing.MOMENTUM]: () => true,
  [Blessing.FULL_STEAM]: () => true,
  [Blessing.STATIC_CHARGE_I]: () => true,
  [Blessing.STATIC_CHARGE_II]: () => true,
  [Blessing.SAFE_HARBOR]: () => true,
  [Blessing.GOLDEN_CANOPY]: () => true,
  [Blessing.SWORD_SUPPLY]: (player) =>
    openSupply(player, Blessing.SWORD_SUPPLY),
  [Blessing.SHIELD_SUPPLY]: (player) =>
    openSupply(player, Blessing.SHIELD_SUPPLY),
  [Blessing.SPELL_SUPPLY]: (player) =>
    openSupply(player, Blessing.SPELL_SUPPLY),
  [Blessing.STAR_SHOWER]: () => true,
  [Blessing.RECRUIT]: () => true,
  [Blessing.STEADY_COURSE]: () => true,
  [Blessing.WONDER_MAIL_I]: (player, state) =>
    openWonderMail(player, state, Blessing.WONDER_MAIL_I),
  [Blessing.WONDER_MAIL_II]: (player, state) =>
    openWonderMail(player, state, Blessing.WONDER_MAIL_II),
  [Blessing.WONDER_MAIL_III]: (player, state) =>
    openWonderMail(player, state, Blessing.WONDER_MAIL_III),
  [Blessing.WEATHER_INSTITUTE]: (player) =>
    giftPokemonIfBenchHasRoom(
      player,
      pickRandomIn([Pkm.SNOVER, Pkm.LARVESTA, Pkm.BARBOACH])
    ),
  [Blessing.ADDITIONAL_RETHINK_I]: (player) => {
    player.addMoney(ADDITIONAL_RETHINK_GOLD.I, true, null)
    return true
  },
  [Blessing.ADDITIONAL_RETHINK_II]: (player) => {
    player.addMoney(ADDITIONAL_RETHINK_GOLD.II, true, null)
    return true
  },
  [Blessing.A_NEW_FRIEND]: (player) => {
    const candidates = getRegularsTier1(
      PRECOMPUTED_POKEMONS_PER_RARITY[Rarity.UNCOMMON]
    ).filter((pkm) => getPokemonData(pkm).stages === 3)
    if (candidates.length === 0) return false
    const pokemon = getAltFormForPlayer(pickRandomIn(candidates), player)
    player.aNewFriendPokemon = pokemon
    if (player.giftAnewFriendCopy()) return true
    player.aNewFriendPokemon = null
    return false
  },
  [Blessing.BP_REWARDS]: (player, state) => {
    player.items.push(...pickNRandomIn(ItemComponents, BP_REWARDS_COMPONENTS))
    player.bpRewardsNextStage = state.stageLevel + BP_REWARDS_ROUND_INTERVAL
    const owned =
      state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
    state.blessingsByPlayerId.set(player.id, owned)
    player.blessingsRef = owned
    owned.questProgress.set(Blessing.BP_REWARDS, BP_REWARDS_ROUND_INTERVAL)
    return true
  },
  [Blessing.GREEDY_WISH]: (player) => {
    player.greedyWishPending = true
    return true
  },

  ...gambleGrants(),
  [Blessing.CALLED_SHOT]: (player) => {
    player.streak = CALLED_SHOT_STREAK
    player.calledShotPending = true
    player.addBlessingGold(CALLED_SHOT_GOLD)
    return true
  },
  [Blessing.VAMPIRIC]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.MACHOP),
  [Blessing.PROTECT_THE_WEAK]: () => true,
  [Blessing.STURDY]: () => true,
  [Blessing.ALL_FOR_ONE]: (player, state, room) =>
    applyAllForOne(player, state, room),
  [Blessing.RAINBOW_KEY]: (player, state, room) =>
    applyRainbowKey(player, state, room),
  [Blessing.SUPPORTIVE_SOUL]: (player, state, room) => {
    const substitute = PokemonFactory.createPokemonFromName(
      Pkm.SUBSTITUTE,
      player
    )
    const fieldPosition = getFirstAvailablePositionOnBoard(
      player.board,
      substitute.range
    )
    if (!fieldPosition) return false
    substitute.supportiveSoul = true
    substitute.canBeBenched = false
    substitute.positionX = fieldPosition[0]
    substitute.positionY = fieldPosition[1]
    player.board.set(substitute.id, substitute)
    grantSupportiveSoulItem(player)
    scheduleBlessingGrant(
      player,
      state,
      Blessing.SUPPORTIVE_SOUL,
      SUPPORTIVE_SOUL_ITEM_STAGES.map((rounds) => state.stageLevel + rounds)
    )
    const owned =
      state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
    owned.questProgress.set(
      Blessing.SUPPORTIVE_SOUL,
      SUPPORTIVE_SOUL_ITEM_STAGES[0]
    )
    state.blessingsByPlayerId.set(player.id, owned)
    player.blessingsRef = owned
    player.updateSynergies()
    if (room)
      player.boardSize = room.getTeamSize(player.board, player.blessings)
    return true
  },
  [Blessing.LANCES_ACE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.DRATINI),
  [Blessing.SILVER_SPOON]: (player) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.ABRA)) return false
    player.items.push(pickRandomIn(ItemComponents), pickRandomIn(ItemComponents))
    return true
  },
  [Blessing.PANIC_BUTTON]: (player) => grantPanicButtonUnown(player),
  [Blessing.HAIL_TO_THE_KING]: (player) => {
    player.items.push(Item.RELIC_STATUE)
    return true
  },
  [Blessing.TRASH_TO_TREASURE]: (player, state) => {
    if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < 2) return false
    state.shop.addAdditionalPokemon(Pkm.TRUBBISH, state, true)
    giftPokemonIfBenchHasRoom(player, Pkm.TRUBBISH)
    giftPokemonIfBenchHasRoom(player, Pkm.BELDUM)
    const trashGranted = randomBetween(
      TRASH_TO_TREASURE_TRASH_GRANTED_MIN,
      TRASH_TO_TREASURE_TRASH_GRANTED_MAX
    )
    for (let i = 0; i < trashGranted; i++) {
      player.items.push(Item.TRASH)
    }
    return true
  },
  [Blessing.CHARGING_MY_BUG]: (player, state, room) =>
    heroBlessingEffect(Blessing.CHARGING_MY_BUG, player, state, room),
  [Blessing.NEUROFORCE]: () => true,
  [Blessing.SINNOHS_COOLEST]: (player, state) =>
    grantSinnohsCoolest(player, state),
  [Blessing.AXE_BLAST]: (player, state, room) =>
    heroBlessingEffect(Blessing.AXE_BLAST, player, state, room),
  [Blessing.SWEET_TREATS]: (player) => {
    grantSweetTreat(player)
    return true
  },
  [Blessing.SNIFFER_DOG]: (player, state, room) =>
    heroBlessingEffect(Blessing.SNIFFER_DOG, player, state, room),
  [Blessing.JESTER]: (player, state, room) =>
    heroBlessingEffect(Blessing.JESTER, player, state, room),
  [Blessing.TOXIC_RESONANCE]: (player, state, room) =>
    heroBlessingEffect(Blessing.TOXIC_RESONANCE, player, state, room),
  [Blessing.GRAND_IGNITION]: (player, state, room) =>
    heroBlessingEffect(Blessing.GRAND_IGNITION, player, state, room),
  [Blessing.VALOR]: (player, state, room) =>
    heroBlessingEffect(Blessing.VALOR, player, state, room),
  [Blessing.COLONY]: (player, state, room) =>
    heroBlessingEffect(Blessing.COLONY, player, state, room),
  [Blessing.SAND_BUDDIES]: (player, state, room) =>
    heroBlessingEffect(Blessing.SAND_BUDDIES, player, state, room),
  [Blessing.GLAIVE_STRIKE]: (player, state, room) =>
    heroBlessingEffect(Blessing.GLAIVE_STRIKE, player, state, room),
  [Blessing.MOUNTAIN_EGG]: (player, state, room) => {
    if (!heroBlessingEffect(Blessing.MOUNTAIN_EGG, player, state, room)) {
      return false
    }
    player.shopFreeRolls += MOUNTAIN_EGG_FREE_ROLLS
    return true
  },
  [Blessing.MOTHER_YARN]: (player, state, room) =>
    heroBlessingEffect(Blessing.MOTHER_YARN, player, state, room),
  [Blessing.CELL_BRAWLER]: (player, state, room) =>
    heroBlessingEffect(Blessing.CELL_BRAWLER, player, state, room),
  [Blessing.GALE_WINGS]: (player, state, room) =>
    heroBlessingEffect(Blessing.GALE_WINGS, player, state, room),
  [Blessing.MULTISHOT]: (player, state, room) =>
    heroBlessingEffect(Blessing.MULTISHOT, player, state, room),
  [Blessing.DECELERATE]: (player, state, room) =>
    heroBlessingEffect(Blessing.DECELERATE, player, state, room),
  [Blessing.JUNGLE_CACOPHONY]: (player, state, room) =>
    heroBlessingEffect(Blessing.JUNGLE_CACOPHONY, player, state, room),
  [Blessing.HONEY_EXPLORATION]: (player, state, room) =>
    heroBlessingEffect(Blessing.HONEY_EXPLORATION, player, state, room),
  [Blessing.KINGS_GAMBIT]: (player, state, room) =>
    heroBlessingEffect(Blessing.KINGS_GAMBIT, player, state, room),
  [Blessing.APEX_PREDATOR]: (player, state, room) =>
    heroBlessingEffect(Blessing.APEX_PREDATOR, player, state, room),
  [Blessing.INFINITE_CONVERSION]: (player, state, room) =>
    heroBlessingEffect(Blessing.INFINITE_CONVERSION, player, state, room),
  [Blessing.STONE_SADDLE]: (player, state, room) =>
    heroBlessingEffect(Blessing.STONE_SADDLE, player, state, room),
  [Blessing.ITS_GOING_DOWN]: (player, state, room) =>
    heroBlessingEffect(Blessing.ITS_GOING_DOWN, player, state, room),
  [Blessing.ROLLOUT_RALLY]: (player, state, room) =>
    heroBlessingEffect(Blessing.ROLLOUT_RALLY, player, state, room),
  [Blessing.YOU_FORGOT_SOMETHING]: () => true,
  [Blessing.THINK_FAST]: (player, state) => {
    const owned =
      state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
    state.blessingsByPlayerId.set(player.id, owned)
    player.blessingsRef = owned
    owned.thinkFastActive = true
    return true
  },
  [Blessing.WISE_SPENDING]: () => true,
  [Blessing.BIRTHDAY_PRESENT]: () => true,
  [Blessing.UP_IS_UP]: () => true,

  [Blessing.CHARGING_UP]: (player) => {
    if (giftPokemonIfBenchHasRoom(player, Pkm.MAREEP) === false) return false
    player.items.push(Item.CELL_BATTERY)
    return true
  },

  [Blessing.BURNING_SHARDS]: (player) => {
    if (giftPokemonIfBenchHasRoom(player, Pkm.SCORBUNNY) === false) return false
    player.items.push(player.fireShardVersion)
    return true
  },

  [Blessing.BOOSTER_PACK_I]: (player, state) =>
    giftBoosterPack(player, state, Blessing.BOOSTER_PACK_I),
  [Blessing.BOOSTER_PACK_II]: (player, state) =>
    giftBoosterPack(player, state, Blessing.BOOSTER_PACK_II),
  [Blessing.BOOSTER_PACK_III]: (player, state) =>
    giftBoosterPack(player, state, Blessing.BOOSTER_PACK_III),

  [Blessing.CROAGUNKS_AID]: (player) => {
    player.addMoney(CROAGUNKS_AID_GOLD_GAINED, true, null)
    for (let i = 0; i < CROAGUNKS_AID_EXCHANGE_TICKETS; i++) {
      player.items.push(Item.EXCHANGE_TICKET)
    }
    return true
  },

  [Blessing.BAG_OF_SWEETS]: (player) =>
    giftRandomItems(player, BAG_OF_SWEETS_AMOUNT, Sweets),

  [Blessing.WOBBUFFETS_SILVER_PRIZE]: (player) => {
    player.items.push(Item.SILVER_DOJO_TICKET)
    for (let i = 0; i < WOBBUFFETS_SILVER_PRIZE_RECYCLE_TICKETS; i++) {
      player.items.push(Item.RECYCLE_TICKET)
    }
    return true
  },

  [Blessing.TREASURE_HUNT_I]: (player) =>
    giftRandomSynergyGems(player, TREASURE_HUNT_I_GEMS),


  [Blessing.TREASURE_HUNT_II]: (player) =>
    giftRandomSynergyGems(player, TREASURE_HUNT_II_GEMS),

  [Blessing.GIMMIGHOULS_TREASURE]: (player) => {
    player.items.push(Item.AMULET_COIN)
    for (let i = 0; i < GIMMIGHOULS_TREASURE_COINS; i++) {
      player.items.push(Item.GIMMIGHOUL_COIN)
      player.addMoney(GIMMIGHOUL_COIN_GOLD_ON_ACQUIRE, true, null)
    }
    return true
  },

  [Blessing.INSTANT_HYPER_ROLL]: (player) =>
    giftPokemonOfRarityAndStars(player, Rarity.COMMON, 3),

  [Blessing.ARCANE_METALS]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.MAGNEMITE),

  [Blessing.GARDENING]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.GOSSIFLEUR),

  [Blessing.DOUBLE_WINDFALL]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.FLABEBE),

  [Blessing.FLYTRAP]: (player) =>
    giftThenBoltWishItemOnPot(player, Blessing.FLYTRAP, Pkm.GOSSIFLEUR),

  [Blessing.MEGA_SOL]: (player) =>
    giftThenBoltWishItemOnPot(player, Blessing.MEGA_SOL, Pkm.GOSSIFLEUR),

  [Blessing.BABY_OPENER]: (player) =>
    giftBabiesUnderCost(
      player,
      BABY_OPENER_MAX_COST,
      BABY_OPENER_BABIES_GRANTED
    ),

  /* the gift goes first in every effect that also hands out an item: a refused
     pick is retried, and the item would be paid out on each attempt */
  [Blessing.REPLICATOR]: (player) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.KLINK)) return false
    player.items.push(Item.DUBIOUS_DISC_BLESSING_ITEM)
    return true
  },

  [Blessing.FIND_A_LOST_WAND]: (player) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.HATENNA)) return false
    // only the FAIRY 2 roll, which is the first entry in the wand table
    const offered = player.fairyWandChoicesRolls[0]
    const lostWand = offered
      ? FAIRY_WANDS_BY_SYNERGY_LEVEL[0].find(
          (wand) => offered.includes(wand) === false
        )
      : undefined
    if (lostWand) {
      player.items.push(lostWand)
      player.blessingWands.push(lostWand)
    }
    return true
  },

  [Blessing.FAST_FOOD_DELIVERY]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.NACLI),

  [Blessing.CHEFS_GREED]: () => true,

  [Blessing.BERRY_BREAKFAST]: (player) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.SMOLIV)) return false
    player.items.push(...pickNRandomIn(Berries, 3))
    return true
  },

  [Blessing.VERDANT_GROWTH]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.CHESPIN),

  [Blessing.DIGGING_EQUIPMENT]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.NIDORANM),

  [Blessing.CRYSTAL_CLUSTERS]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.SNORUNT),

  [Blessing.CRYSTAL_MUTATION]: (player) => {
    const rockUnique = [...player.board.values()].find(
      (pokemon) =>
        pokemon.types.has(Synergy.ROCK) &&
        pokemon.rarity === Rarity.UNIQUE &&
        pokemon.awakening === Awakening.NONE
    )
    if (!rockUnique) return false
    rockUnique.awakening = pickRandomIn(
      Object.keys(AwakeningTypes) as Awakening[]
    )
    rockUnique.awakeningRock = ""
    rockUnique.awakeningCharge = 0
    player.updateWeatherRocks()
    /* GEM_HARVEST: a mutation is a crystallisation that skipped the charging,
       so it leaves the same gem behind */
    if (player.blessings?.includes(Blessing.GEM_HARVEST)) {
      const crystalSynergy = AwakeningTypes[rockUnique.awakening]
      const gem = crystalSynergy ? GemBySynergy[crystalSynergy] : null
      if (gem) grantSynergyAwareItem(player, gem)
    }
    return true
  },

  [Blessing.ECHO_CHAMBER]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.IGGLYBUFF),

  [Blessing.ZAP]: (player) => giftPokemonIfBenchHasRoom(player, Pkm.GRUBBIN),

  [Blessing.SEEING_TRIPLE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.GRUBBIN),

  [Blessing.SACRIFICE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.TREECKO),

  [Blessing.DRAGON_KING]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.CHARMANDER),

  [Blessing.ASCENSION]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.CHERRIM),

  [Blessing.SHARE_THE_SPOTLIGHT]: () => true,

  [Blessing.SLIPSTREAM]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.QUAXLY),

  [Blessing.SHAPELESS_SYNERGIES]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.TYNAMO),

  [Blessing.LANGUAGE_BARRIER]: (player) => grantRandomUnowns(player),

  /* MOVE_TUTOR also applies to TMs taught later, in the TM item effect */
  [Blessing.MOVE_TUTOR]: (player) => {
    player.board.forEach((pokemon) => {
      if (pokemon.tm) pokemon.maxPP = MOVE_TUTOR_MAX_PP
    })
    return true
  },

  [Blessing.WRAPPED_UP]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.IGGLYBUFF),

  [Blessing.BRACE_FOR_IMPACT]: () => true,

  [Blessing.SHODAN]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.MACHOP),

  [Blessing.FROST_BARRIER]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.SNORUNT),

  [Blessing.SECOND_WIND]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.LITTEN),

  [Blessing.FIRST_WIND]: () => true,

  [Blessing.RESURGENCE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.PILOSWINE),

  [Blessing.TIDAL_SURGE]: () => true,

  [Blessing.ARCHEOLOGY]: () => true,

  [Blessing.MONSTER_KING]: () => true,

  [Blessing.ADOPTION]: () => true,

  [Blessing.GRUDGE]: () => true,

  [Blessing.TIDAL_GUARDIAN]: (player) => {
    player.grantAbyssalLegendLugia(true)
    return true
  },

  [Blessing.OVERLOAD]: () => true,

  [Blessing.BULL_LEAPING]: () => true,

  [Blessing.ICY_REFLECTION]: () => true,

  [Blessing.EXPLOIT]: () => true,

  [Blessing.RIPPLING_EFFECTS]: () => true,

  [Blessing.LASTING_EFFECTS]: () => true,

  [Blessing.LONE_WOLF]: () => true,

  [Blessing.PARTING_GIFT]: () => true,

  [Blessing.REQUIEM]: () => true,

  [Blessing.REVEILLE]: () => true,

  [Blessing.CRITICAL_RUSH_I]: () => true,

  [Blessing.CRITICAL_RUSH_II]: () => true,

  [Blessing.CRITICAL_PATH_I]: () => true,

  [Blessing.CRITICAL_PATH_II]: () => true,

  [Blessing.PULSE_SHIELD_I]: () => true,

  [Blessing.PULSE_SHIELD_II]: () => true,

  [Blessing.MINIMALIST_I]: () => true,

  [Blessing.MINIMALIST_II]: () => true,

  [Blessing.GUARD_FORMATION]: () => true,

  [Blessing.BRAVE_FORMATION]: () => true,

  [Blessing.TOUGH_FORMATION]: () => true,

  [Blessing.MYSTOGAN]: () => true,

  [Blessing.MAGNETOSPHERE]: () => true,

  [Blessing.GEM_HARVEST]: () => true,

  [Blessing.FURIOUS_FABRIC]: (player) => {
    player.items.push(Item.SILK_SCARF)
    return true
  },

  [Blessing.LIMIT_BREAKER]: () => true,

  [Blessing.CHAMPIONS_MASK]: (player) => {
    player.items.push(Item.CHAMPIONS_MASK)
    return true
  },

  ...comboBlessingGrants(),

  [Blessing.CONVERGENT_PARADOX]: (player) => {
    // its Genesect unlock is tracked in that panel, so the wish opens it
    if (player.fossilUnlocksRef) player.fossilUnlocksRef.revealed = true
    checkConvergentParadoxRewards(player)
    return true
  },

  [Blessing.EARTHEN_BARRIER]: (player) => {
    COMBO_BLESSING_ITEMS[Blessing.EARTHEN_BARRIER]?.forEach((item) =>
      grantSynergyAwareItem(player, item)
    )
    grantEarthenBarrierScarves(player)
    return true
  },

  [Blessing.SHEDDING_SCALES]: (player, state, room) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.DRATINI)) return false
    moveToRegionWherePokemonIsFound(
      player,
      state,
      room,
      Pkm.DRATINI,
      Synergy.DRAGON
    )
    return true
  },

  [Blessing.SOUL_BLAZE]: (player) => {
    for (let i = 0; i < SOUL_BLAZE_FIRE_SHARDS; i++) {
      player.items.push(player.fireShardVersion)
    }
    return true
  },

  [Blessing.AUTO_CRAFTING]: (player) => {
    player.items.push(...pickNRandomIn(ItemComponents, AUTO_CRAFTING_COMPONENTS))
    return true
  },

  [Blessing.CENTER_STAGE]: () => true,

  [Blessing.HIEROGLYPHS]: (player) => grantRandomUnowns(player),

  [Blessing.BURNING_FORCE]: () => true,
  [Blessing.SPIKY_GUARD]: () => true,
  [Blessing.DRILL_I]: () => true,
  [Blessing.DRILL_II]: () => true,
  [Blessing.SHATTER_I]: () => true,
  [Blessing.SHATTER_II]: () => true,
  [Blessing.SURGE_I]: () => true,
  [Blessing.SURGE_II]: () => true,
  [Blessing.EMPOWER_I]: () => true,
  [Blessing.EMPOWER_II]: () => true,
  [Blessing.GEAR_SHIELD_I]: () => true,
  [Blessing.GEAR_SHIELD_II]: () => true,
  [Blessing.HEART_SHIELD_I]: () => true,
  [Blessing.HEART_SHIELD_II]: () => true,
  [Blessing.LAYERED_ARMOR]: () => true,
  [Blessing.MORPH_BALL]: () => true,
  [Blessing.ORB_WAND]: () => true,
  [Blessing.SHADY_PRICE]: (player) => {
    player.shopFreeRolls += SHADY_PRICE_FREE_ROLLS
    player.experienceManager.lockMaxLevel(SHADY_PRICE_MAX_LEVEL)
    return true
  },
  [Blessing.LIFE_PRICE]: () => true,
  [Blessing.SYNCHRONISED_SPEED_I]: (player) => {
    player.items.push(Item.MAGNET)
    return true
  },
  [Blessing.SYNCHRONISED_SPEED_II]: (player) => {
    player.items.push(Item.MAGNET)
    return true
  },
  [Blessing.MAGIC_SHIELD_I]: () => true,
  [Blessing.MAGIC_SHIELD_II]: () => true,
  [Blessing.BRUTE_SHIELD_I]: () => true,
  [Blessing.BRUTE_SHIELD_II]: () => true,
  [Blessing.STAR_GUARD]: () => true,
  [Blessing.MACHINE_RESIDUE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.KLANG),
  [Blessing.CALCULATED_OFFENCE]: () => true,
  [Blessing.ROBIN_GEMS]: () => true,

  [Blessing.FESTIVE_PICNIC]: (player) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.NACLI)) return false
    serveFestivePicnicDishes(player)
    return true
  },

  [Blessing.FOGBOUND_LAKE]: () => true,

  [Blessing.WATER_FOUNTAIN]: (player, state, room) => {
    applyWaterFountain(player, state, room)
    giftPokemonIfBenchHasRoom(player, Pkm.SQUIRTLE)
    return true
  },

  [Blessing.ABSOLUTE_DARKNESS]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.IMPIDIMP),

  [Blessing.TOXIC_BURST]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.SPINARAK),

  [Blessing.EXHAUSTING_FLAME]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.LITTEN),

  [Blessing.ETERNAL_RAGE]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.AIPOM),

  [Blessing.ATLANTEAN_MAGIC]: () => true,

  [Blessing.STAR_CROSSED_SEAS]: (player, state) => {
    if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < 2) {
      return false
    }
    giftPokemonIfBenchHasRoom(player, Pkm.SHELLOS_EAST_SEA)
    giftPokemonIfBenchHasRoom(player, Pkm.SHELLOS_WEST_SEA)
    player.updateRegionalPool(state, true, player.map, [
      Blessing.STAR_CROSSED_SEAS
    ])
    return true
  },

  [Blessing.WOBBUFFETS_GOLD_PRIZE]: (player) => {
    player.items.push(Item.GOLD_DOJO_TICKET)
    for (let i = 0; i < WOBBUFFETS_GOLD_PRIZE_RECYCLE_TICKETS; i++) {
      player.items.push(Item.RECYCLE_TICKET)
    }
    return true
  },

  [Blessing.COPYCATS]: (player, state) => {
    const partner = state.getDoubleUpPartner(player)
    if (!partner) return true
    // both are read first: the first gem could change the other's highest
    const gemOfPlayer = getGemOfHighestSynergy(player)
    const gemOfPartner = getGemOfHighestSynergy(partner)
    if (gemOfPartner) grantSynergyAwareItem(player, gemOfPartner)
    if (gemOfPlayer) grantSynergyAwareItem(partner, gemOfPlayer)
    return true
  },

  [Blessing.UNIQUE_IMBALANCE]: (player) => giftRandomUniques(player, 1),

  [Blessing.BOUNTIFUL_HARVEST]: (player) => {
    player.berryTreesStages.forEach((stage, index) => {
      player.berryTreesStages[index] = max(3)(
        stage + BOUNTIFUL_HARVEST_STAGES_SKIPPED
      )
    })
    return true
  },

  [Blessing.UNFAIR_TRADES]: (player) => {
    player.items.push(pickRandomIn(ItemComponentsNoScarf))
    return true
  },

  [Blessing.ITEM_DUPLICATION]: (player) => {
    spawnTinkatonForItemCopies(player)
    return true
  },

  [Blessing.HARD_COMMIT]: (player, state) => {
    const gem = pickRandomIn(SynergyGems)
    grantSynergyAwareItem(player, gem)
    // the roll is remembered as its index, the only shape a scheduled grant carries
    scheduleBlessingGrant(
      player,
      state,
      Blessing.HARD_COMMIT,
      HARD_COMMIT_STAGES,
      SynergyGems.indexOf(gem)
    )
    return true
  },

  [Blessing.REGIONAL_TREASURES]: (player) => {
    grantRegionalGem(player)
    return true
  },

  [Blessing.REGIONAL_TREASURES_II]: (player) => {
    grantRegionalTreasures2(player)
    return true
  },

  [Blessing.SYNARCH]: (player) => {
    const baseSynergies = getUniquesCountingDuosOnce(player).flatMap(
      (unique) => [...getPokemonData(unique.name).types]
    )
    const gems = baseSynergies
      .map((synergy) => GemBySynergy[synergy])
      .filter((gem): gem is Item => gem != null)
    while (gems.length < SYNARCH_GEMS_PER_UNIQUE) {
      gems.push(pickRandomIn(SynergyGems))
    }
    gems.forEach((gem) => grantSynergyAwareItem(player, gem))
    return true
  },

  [Blessing.FLEXIBILITY]: (player) => {
    for (let i = 0; i < FLEXIBILITY_FOSSIL_STONES; i++) {
      player.items.push(Item.FOSSIL_STONE)
    }
    pickNRandomIn(ItemComponents, FLEXIBILITY_COMPONENTS).forEach((component) =>
      player.items.push(component)
    )
    return true
  },

  [Blessing.RAINBOW_HOUR]: (player) => {
    for (let i = 0; i < RAINBOW_HOUR_FOSSIL_STONES; i++) {
      player.items.push(Item.FOSSIL_STONE)
    }
    return true
  },

  [Blessing.MANIFESTATION_AP]: (player, state) =>
    grantManifestation(
      player,
      state,
      Blessing.MANIFESTATION_AP,
      MANIFESTATION_AP_POKEMONS,
      Item.SOUL_DEW
    ),

  [Blessing.MANIFESTATION_AD]: (player, state) =>
    grantManifestation(
      player,
      state,
      Blessing.MANIFESTATION_AD,
      MANIFESTATION_AD_POKEMONS,
      Item.FLAME_ORB
    ),

  [Blessing.MANIFESTATION_DEF]: (player, state) =>
    grantManifestation(
      player,
      state,
      Blessing.MANIFESTATION_DEF,
      MANIFESTATION_DEF_POKEMONS,
      Item.ROCKY_HELMET
    ),

  [Blessing.MIX_AND_MATCH_I]: (player) =>
    giftRandomUniques(player, MIX_AND_MATCH_I_UNIQUES),

  [Blessing.MIX_AND_MATCH_II]: (player) =>
    giftRandomUniques(player, MIX_AND_MATCH_II_UNIQUES),

  [Blessing.MORE_EQUAL_THAN_OTHERS]: (player, state) => {
    player.addMoney(MORE_EQUAL_THAN_OTHERS_GOLD, true, null)
    player.items.push(pickRandomIn(ItemComponents))
    state.players.forEach((otherPlayer) => {
      if (otherPlayer.id !== player.id && otherPlayer.alive) {
        otherPlayer.addMoney(MORE_EQUAL_THAN_OTHERS_GOLD_FOR_OTHERS, true, null)
      }
    })
    return true
  },

  [Blessing.QUEST_EVOLVE]: (player) =>
    grantMissionOrderQuest(player, Item.MISSION_ORDER_PINK),
  [Blessing.QUEST_DESTROY]: (player) =>
    grantMissionOrderQuest(player, Item.MISSION_ORDER_RED),
  [Blessing.QUEST_LEVEL_UP]: (player) =>
    grantMissionOrderQuest(player, Item.MISSION_ORDER_BLUE),
  [Blessing.QUEST_DIVERSIFY]: (player) =>
    grantMissionOrderQuest(player, Item.MISSION_ORDER_GREEN),
  [Blessing.QUEST_PROSPER]: (player) =>
    grantMissionOrderQuest(player, Item.MISSION_ORDER_GOLD),

  [Blessing.PRISMATIC_QUEST]: () => true,

  [Blessing.KINGDOM]: () => true,
  [Blessing.BASTION]: () => true,
  [Blessing.PALACE]: () => true,
  [Blessing.SIX_SEVEN]: (player, state) => {
    player.addMoney(SIX_SEVEN_GOLD, true, null)
    sacrificePlayerLife(player, SIX_SEVEN_LIFE_COST, state)
    return true
  },
  [Blessing.LECHONK_BANK]: () => true,
  [Blessing.ALL_ABOARD]: () => true,
  [Blessing.LUMINOUS_SPRING]: () => true,
  // paid after the pick so the pick's GOLD toast leaves it to the coin flip
  [Blessing.EPIC_COMMITMENT]: (player, state, room) => {
    if (room) room.clock.setTimeout(() => player.payEpicCommitment(), 0)
    else player.payEpicCommitment()
    return true
  },
  [Blessing.SPINDA_CASINO]: (player, state, room) => {
    pullSpindaCasino(player, room)
    return true
  },
  [Blessing.QUICK_STREAK]: (player) => {
    player.addMoney(QUICK_STREAK_GOLD, true, null)
    return true
  },
  [Blessing.INSTANT_TREASURE_BOX]: (player) => {
    if (chance(0.5)) player.addMoney(INSTANT_TREASURE_BOX_GOLD, true, null)
    else player.items.push(pickRandomIn(CraftableItemsNoScarves))
    return true
  },
  [Blessing.NEST_EGGS]: (player, state) => {
    for (let i = 0; i < NEST_EGGS_GRANTED; i++) {
      const egg = giveRandomEgg(player, false, state)
      if (!egg) continue
      egg.stacks = egg.stacksRequired - 1
      EvolutionManager.updateHatch(egg, player)
    }
    return true
  },
  [Blessing.VIKING_HELMET]: (player) => {
    player.items.push(pickRandomIn(VIKING_HELMET_COMPONENTS))
    return true
  },
  [Blessing.RUNE_SWORD]: (player) => {
    player.items.push(pickRandomIn(RUNE_SWORD_COMPONENTS))
    return true
  },
  [Blessing.RUNE_STONE]: (player) => {
    player.items.push(pickRandomIn(RUNE_STONE_COMPONENTS))
    return true
  },
  [Blessing.UNITY_CORE]: () => true,
  [Blessing.CORE_REACTOR]: () => true,
  [Blessing.MOXIE]: () => true,
  [Blessing.VICTORIOUS]: (player) => {
    player.victoriousCastPending = true
    return true
  },
  [Blessing.FURTHER_BEYOND]: () => true,
  [Blessing.SHARK_BAIT]: () => true,
  [Blessing.FROZEN_CHRYSALIS]: () => true,
  [Blessing.GLORIOUS_BATTLE]: (player) => {
    player.choices.push(
      new PlayerChoice({
        type: "glorious_battle",
        items: [...GLORIOUS_BATTLE_ITEMS]
      })
    )
    return true
  },
  [Blessing.SEA_CRYSTAL]: () => true,
  [Blessing.GOTTA_CATCH_EM_ALL]: () => true,
  [Blessing.REGIONAL_SPECIALTIES]: (player) => {
    player.applyRegionalSpecialties()
    for (let i = 0; i < REGIONAL_SPECIALTIES_PASSPORTS; i++) {
      player.items.push(Item.LAPRAS_PASSPORT)
    }
    return true
  },
  [Blessing.IMPENDING_DOOM]: () => true,

  [Blessing.SYNCHRONICITY]: (player) => {
    player.items.push(Item.SYNCHRO_MASHINE)
    return true
  },

  [Blessing.STARTER_CHOICE]: (player) => {
    const commons = PRECOMPUTED_POKEMONS_PER_RARITY.COMMON.filter((pkm) => {
      const data = getPokemonData(pkm)
      return (
        data.stars === 1 &&
        data.stagesWithoutLockedMegas >= 3 &&
        player.canFindPokemonOnMap(pkm)
      )
    })
    if (commons.length === 0) return false
    player.choices.push(
      new PlayerChoice({
        type: "starter_choice",
        pokemons: pickNRandomIn(commons, STARTER_CHOICE_OPTIONS)
      })
    )
    return true
  },

  [Blessing.CURSE_OF_CORAL]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.CORSOLA),

  [Blessing.TRAINING_MONTAGE]: (player) => {
    player.items.push(Item.BRONZE_DOJO_TICKET)
    return true
  },

  [Blessing.TREASURE_TRAIL]: (player, state) => {
    // pickChoice reuses this entry when it registers the blessing right after
    const owned =
      state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
    state.blessingsByPlayerId.set(player.id, owned)
    player.blessingsRef = owned
    revealNextBuriedTreasure(player, state, true)
    return true
  },

  [Blessing.ALL_FOURS]: (player, state) => {
    state.shop.assignAllEpicShop(player, state)
    player.items.push(Item.BRONZE_DOJO_TICKET)
    player.allFoursFreeBuyPending = true
    // the themed shop can be rolled away without paying for it
    player.shopFreeRolls += 1
    return true
  },

  [Blessing.BEING_OF_KNOWLEDGE]: (player) => {
    player.experienceManager.raiseMaxLevel(BEING_OF_KNOWLEDGE_MAX_LEVEL)
    player.tryGrantBeingOfKnowledgeUxie(true)
    return true
  },

  [Blessing.HYPER_HYPER_ROLL]: (player) => {
    player.hyperHyperRollPending = true
    player.shopFreeRolls += HYPER_HYPER_ROLL_FREE_ROLLS
    return true
  },

  [Blessing.QUICK_CLAW]: (player, state) => {
    player.addMoney(QUICK_CLAW_GOLD_GAINED, true, null)
    if (state.stageLevel >= QUICK_CLAW_COMPENSATION_STAGE) {
      player.items.push(pickRandomIn(ItemComponents))
    }
    return true
  },

  [Blessing.CLIMBING_THE_LADDER]: (player) => {
    player.experienceManager.raiseMaxLevel(CLIMBING_THE_LADDER_MAX_LEVEL)
    player.experienceManager.expDiscount = CLIMBING_THE_LADDER_EXP_DISCOUNT
    if (player.experienceManager.level < CLIMBING_THE_LADDER_MIN_LEVEL) {
      player.experienceManager.level = CLIMBING_THE_LADDER_MIN_LEVEL
      player.experienceManager.experience = 0
    }
    player.experienceManager.expNeeded =
      player.experienceManager.expNeededAtLevel(player.experienceManager.level)
    return true
  },

  [Blessing.SOUL_DRAIN]: (player, state, room) =>
    heroBlessingEffect(Blessing.SOUL_DRAIN, player, state, room),

  [Blessing.FLOWER_QUEEN]: (player, state, room) => {
    if (
      heroBlessingEffect(Blessing.FLOWER_QUEEN, player, state, room) === false
    )
      return false
    player.items.push(Item.METRONOME)
    return true
  },

  [Blessing.LEAF_TORNADO]: (player, state, room) =>
    heroBlessingEffect(Blessing.LEAF_TORNADO, player, state, room),

  [Blessing.MARIACHI_MAYHEM]: (player, state, room) =>
    heroBlessingEffect(Blessing.MARIACHI_MAYHEM, player, state, room),

  [Blessing.ICEBREAKER]: (player, state, room) =>
    heroBlessingEffect(Blessing.ICEBREAKER, player, state, room),

  [Blessing.HIGH_BREACHING]: (player, state, room) =>
    heroBlessingEffect(Blessing.HIGH_BREACHING, player, state, room),

  [Blessing.RAMPAGE]: (player, state, room) =>
    heroBlessingEffect(Blessing.RAMPAGE, player, state, room),

  [Blessing.FROST_BURST]: (player, state, room) =>
    heroBlessingEffect(Blessing.FROST_BURST, player, state, room),

  // an unlock rather than a gift: Amaura joins this player's own shop pool
  [Blessing.AURORA_BOREALIS]: (player) => {
    if (player.fossilUnlocksRef) player.fossilUnlocksRef.revealed = true
    unlockFossil(player, Pkm.AMAURA)
    return true
  },

  [Blessing.THIRD_EYE]: (player, state, room) =>
    heroBlessingEffect(Blessing.THIRD_EYE, player, state, room),

  [Blessing.RADIANCE]: (player, state, room) =>
    heroBlessingEffect(Blessing.RADIANCE, player, state, room),

  [Blessing.PACK_ATTACK]: (player, state, room) =>
    heroBlessingEffect(Blessing.PACK_ATTACK, player, state, room),

  [Blessing.MOLE_MAZE]: (player, state, room) => {
    if (!heroBlessingEffect(Blessing.MOLE_MAZE, player, state, room)) {
      return false
    }
    buryExcadrite(player)
    return true
  },

  [Blessing.GALVANIC_RAIN]: (player, state, room) =>
    heroBlessingEffect(Blessing.GALVANIC_RAIN, player, state, room),

  [Blessing.PRIMAL_MAGNETISM]: (player, state, room) =>
    heroBlessingEffect(Blessing.PRIMAL_MAGNETISM, player, state, room),

  [Blessing.DREEPY_DEPLOYMENT]: (player, state, room) =>
    heroBlessingEffect(Blessing.DREEPY_DEPLOYMENT, player, state, room),

  [Blessing.SALT_SHAKER]: (player, state, room) =>
    heroBlessingEffect(Blessing.SALT_SHAKER, player, state, room),

  [Blessing.CYBER_BLADE]: (player, state, room) =>
    heroBlessingEffect(Blessing.CYBER_BLADE, player, state, room),

  [Blessing.WICKED_HUNTER]: (player, state, room) =>
    heroBlessingEffect(Blessing.WICKED_HUNTER, player, state, room),

  [Blessing.CLANGOROUS_SOULBLAZE]: (player, state, room) =>
    heroBlessingEffect(Blessing.CLANGOROUS_SOULBLAZE, player, state, room),

  [Blessing.WINDY_SANDS]: (player, state, room) =>
    heroBlessingEffect(Blessing.WINDY_SANDS, player, state, room),

  [Blessing.THUNDER_AND_LIGHTNING]: (player, state, room) =>
    heroBlessingEffect(Blessing.THUNDER_AND_LIGHTNING, player, state, room),

  [Blessing.GOOEY_GLOBULES]: (player, state, room) =>
    heroBlessingEffect(Blessing.GOOEY_GLOBULES, player, state, room),

  [Blessing.CRYSTAL_GUARDIAN]: (player, state, room) =>
    heroBlessingEffect(Blessing.CRYSTAL_GUARDIAN, player, state, room),

  [Blessing.FLEUR_DE_LURE]: (player, state, room) =>
    heroBlessingEffect(Blessing.FLEUR_DE_LURE, player, state, room),

  [Blessing.LUNARIAN]: (player, state, room) =>
    heroBlessingEffect(Blessing.LUNARIAN, player, state, room),

  [Blessing.SHINTO_SHRINE_MIRROR]: (player, state, room) =>
    heroBlessingEffect(Blessing.SHINTO_SHRINE_MIRROR, player, state, room),

  [Blessing.UNSEALED_GOLEMANCY]: (player, state, room) =>
    heroBlessingEffect(Blessing.UNSEALED_GOLEMANCY, player, state, room),

  [Blessing.LIGHT_OF_OLIVINE]: (player, state, room) =>
    heroBlessingEffect(Blessing.LIGHT_OF_OLIVINE, player, state, room),

  [Blessing.CURSED_COFFIN]: (player, state, room) =>
    heroBlessingEffect(Blessing.CURSED_COFFIN, player, state, room),

  [Blessing.ROLLING_SNOWBALL]: (player, state, room) =>
    heroBlessingEffect(Blessing.ROLLING_SNOWBALL, player, state, room),

  [Blessing.SWAMP_FATHER]: (player, state, room) =>
    heroBlessingEffect(Blessing.SWAMP_FATHER, player, state, room),
  [Blessing.UNSTABLE_VOLCANO]: (player, state, room) =>
    heroBlessingEffect(Blessing.UNSTABLE_VOLCANO, player, state, room),
  [Blessing.AURA_READER]: (player, state, room) =>
    heroBlessingEffect(Blessing.AURA_READER, player, state, room),
  [Blessing.LIGHTNING_ROD]: (player, state, room) =>
    heroBlessingEffect(Blessing.LIGHTNING_ROD, player, state, room),
  [Blessing.MOUNTAIN_EATER]: (player, state, room) =>
    heroBlessingEffect(Blessing.MOUNTAIN_EATER, player, state, room),
  [Blessing.VANISHING_ACT]: (player, state, room) => {
    if (!heroBlessingEffect(Blessing.VANISHING_ACT, player, state, room)) {
      return false
    }
    player.addSpawnGhostToRolledFatedChoice()
    return true
  },
  [Blessing.REGROWING_FANGS]: (player, state, room) =>
    heroBlessingEffect(Blessing.REGROWING_FANGS, player, state, room),
  [Blessing.SCRAPPY]: (player, state, room) =>
    heroBlessingEffect(Blessing.SCRAPPY, player, state, room),
  [Blessing.KELP_FOREST]: (player, state, room) =>
    heroBlessingEffect(Blessing.KELP_FOREST, player, state, room),
  [Blessing.EELEVATION]: (player, state, room) =>
    heroBlessingEffect(Blessing.EELEVATION, player, state, room),

  [Blessing.GEM_FEAST]: (player) =>
    giftRandomSynergyGems(player, GEM_FEAST_GEMS),
  [Blessing.HAZARD_STACKING]: (player, state, room) =>
    heroBlessingEffect(Blessing.HAZARD_STACKING, player, state, room),
  [Blessing.SUCKER_CRUNCH]: (player, state, room) =>
    heroBlessingEffect(Blessing.SUCKER_CRUNCH, player, state, room),
  [Blessing.EL_LUCHADOR]: (player, state, room) =>
    heroBlessingEffect(Blessing.EL_LUCHADOR, player, state, room),
  [Blessing.REVERBERATING_THUNDERCLAP]: (player, state, room) =>
    heroBlessingEffect(Blessing.REVERBERATING_THUNDERCLAP, player, state, room),
  [Blessing.FATED_FLAME]: (player, state, room) =>
    heroBlessingEffect(Blessing.FATED_FLAME, player, state, room),
  [Blessing.COVER_ME_IN_DIAMONDS]: (player, state, room) =>
    heroBlessingEffect(Blessing.COVER_ME_IN_DIAMONDS, player, state, room),
  [Blessing.FROZEN_MAW]: (player, state, room) =>
    heroBlessingEffect(Blessing.FROZEN_MAW, player, state, room),
  [Blessing.LUMBERJACK]: (player, state, room) =>
    heroBlessingEffect(Blessing.LUMBERJACK, player, state, room),
  [Blessing.BLOOD_IN_THE_WATER]: (player, state, room) =>
    heroBlessingEffect(Blessing.BLOOD_IN_THE_WATER, player, state, room),
  [Blessing.THE_KNIGHT_AND_THE_PRINCESS]: (player, state, room) =>
    heroBlessingEffect(
      Blessing.THE_KNIGHT_AND_THE_PRINCESS,
      player,
      state,
      room
    ),
  [Blessing.ENDLESS_NIGHTMARE]: (player, state, room) => {
    if (!heroBlessingEffect(Blessing.ENDLESS_NIGHTMARE, player, state, room)) {
      return false
    }
    ENDLESS_NIGHTMARE_EXTRA_GIFTS.forEach((pkm) => {
      state.shop.addAdditionalPokemon(pkm, state, true)
      giftPokemonIfBenchHasRoom(player, pkm)
    })
    return true
  },

  [Blessing.BONEMERANG_RANGER]: (player, state, room) =>
    heroBlessingEffect(Blessing.BONEMERANG_RANGER, player, state, room),

  [Blessing.SPOOKY_SCARECROW]: (player, state, room) =>
    heroBlessingEffect(Blessing.SPOOKY_SCARECROW, player, state, room),

  [Blessing.PURRFECT_PLAN]: (player, state, room) =>
    heroBlessingEffect(Blessing.PURRFECT_PLAN, player, state, room),
  [Blessing.HATCHERY]: (player, state, room) =>
    heroBlessingEffect(Blessing.HATCHERY, player, state, room),
  [Blessing.ROYAL_ROMANCE]: (player, state, room) =>
    heroBlessingEffect(Blessing.ROYAL_ROMANCE, player, state, room),
  [Blessing.CAPTAINS_BOUNTY]: (player, state, room) =>
    heroBlessingEffect(Blessing.CAPTAINS_BOUNTY, player, state, room),
  [Blessing.INFILTRATOR]: (player, state, room) =>
    heroBlessingEffect(Blessing.INFILTRATOR, player, state, room),
  [Blessing.JOLLY_ROGER]: (player, state, room) =>
    heroBlessingEffect(Blessing.JOLLY_ROGER, player, state, room),
  [Blessing.BUBBLE_RESCUE]: (player, state, room) =>
    heroBlessingEffect(Blessing.BUBBLE_RESCUE, player, state, room),
  [Blessing.ANCIENT_POWER]: (player, state, room) =>
    heroBlessingEffect(Blessing.ANCIENT_POWER, player, state, room),
  [Blessing.OCEAN_KING]: (player, state, room) =>
    heroBlessingEffect(Blessing.OCEAN_KING, player, state, room),

  [Blessing.SEASONAL_HERD]: (player, state) => {
    const deerling =
      SEASONAL_HERD_DEERLINGS[SEASONS.indexOf(getCurrentSeason())]
    if (!giftPokemonIfBenchHasRoom(player, deerling)) return false
    state.shop.addAdditionalPokemon(deerling, state, true)
    player.seasonalHerdUnlockedDeerlings.push(deerling)
    return true
  },

  // an unlock like Aurora Borealis: Cranidos joins this player's own shop pool
  [Blessing.PRIMAL_RAMPAGE]: (player) => {
    if (player.fossilUnlocksRef) player.fossilUnlocksRef.revealed = true
    unlockFossil(player, Pkm.CRANIDOS)
    return true
  },

  [Blessing.ICE_SPEAR]: (player, state, room) =>
    heroBlessingEffect(Blessing.ICE_SPEAR, player, state, room),

  [Blessing.FROST_GEAR]: (player, state, room) =>
    heroBlessingEffect(Blessing.FROST_GEAR, player, state, room),

  [Blessing.SHUTTLE_BUS]: (player, state, room) =>
    heroBlessingEffect(Blessing.SHUTTLE_BUS, player, state, room),

  [Blessing.PLUNDER]: (player, state, room) =>
    heroBlessingEffect(Blessing.PLUNDER, player, state, room),

  [Blessing.OLIVE_GARDEN]: (player, state, room) =>
    heroBlessingEffect(Blessing.OLIVE_GARDEN, player, state, room),

  [Blessing.ORBITAL_STRIKE]: (player, state, room) =>
    heroBlessingEffect(Blessing.ORBITAL_STRIKE, player, state, room),

  [Blessing.ROOSTING_FLOCK]: (player, state, room) =>
    heroBlessingEffect(Blessing.ROOSTING_FLOCK, player, state, room),

  [Blessing.SPORE_CLOUDS]: (player) =>
    giftThenBoltWishItemOnPot(player, Blessing.SPORE_CLOUDS, Pkm.FLABEBE),

  [Blessing.AMAZING_GARDENING]: (player) => {
    const fullyEvolvedFlowers = getUnlockedFlowerPots(player).filter(
      (pot) => pot.evolution === Pkm.DEFAULT
    ).length
    for (let i = 0; i < fullyEvolvedFlowers; i++) {
      player.items.push(Item.AMAZE_MULCH)
    }
    return true
  },

  [Blessing.NOT_THE_BEES]: () => true,

  [Blessing.RIVALRY]: () => true,

  [Blessing.COLOUR_CHANGE]: (player) => {
    player.items.push(Item.LAPRAS_PASSPORT)
    return true
  },

  [Blessing.AZURE_FLUTE]: (player) => {
    player.items.push(Item.LAPRAS_PASSPORT)
    return true
  },

  [Blessing.SAFARI_ENCOUNTER]: (player, state) => {
    const encounterables = (Object.keys(PkmFamily) as Pkm[]).filter((pkm) => {
      const data = getPokemonData(pkm)
      return (
        data.additional &&
        data.stars === 1 &&
        state.additionalPokemons.includes(pkm) === false
      )
    })
    const candidates = player.synergies
      .getTopSynergies(Object.keys(Synergy).length)
      .filter((synergy) => (player.synergies.get(synergy) ?? 0) > 0)
      .map((synergy) =>
        encounterables.filter((pkm) =>
          getPokemonData(pkm).types.includes(synergy)
        )
      )
      .find((matches) => matches.length > 0)
    if (!candidates) return false
    /* seeding the pool is lobby-wide and cannot be undone, so refuse before it
       rather than after the gift fails */
    if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < 1) return false
    const encountered = pickRandomIn(candidates)
    state.shop.addAdditionalPokemon(encountered, state, true)
    if (!giftPokemonIfBenchHasRoom(player, encountered)) return false
    player.items.push(Item.BRONZE_DOJO_TICKET)
    return true
  },

  [Blessing.POTION]: (player, state) => {
    healPlayerLife(player, POTION_LIFE_HEALED, state)
    player.addMoney(POTION_GOLD_GAINED, true, null)
    return true
  },

  [Blessing.POCKET_DAYCARE]: (player, state) => {
    if (giveRandomEgg(player, false, state) == null) return false
    player.items.push(Item.BRONZE_DOJO_TICKET)
    return true
  },

  [Blessing.TRANSFORM]: (player, state) => {
    if (!giftPokemonIfBenchHasRoom(player, Pkm.DITTO)) return false
    scheduleBlessingGrant(player, state, Blessing.TRANSFORM, [TRANSFORM_STAGE])
    return true
  },

  [Blessing.TAXES]: (player, state) => {
    player.addMoney(TAXES_GOLD_GAINED, true, null)
    state.players.forEach((otherPlayer) => {
      if (otherPlayer.id !== player.id && otherPlayer.alive) {
        // money is a uint16: a broke player taxed below zero wraps to 65535
        const taxed = Math.min(TAXES_GOLD_TAKEN_FROM_OTHERS, otherPlayer.money)
        otherPlayer.addMoney(-taxed, false, null)
      }
    })
    return true
  },

  [Blessing.ROCKY_BEGINNINGS]: (player) => {
    if (getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) < ROCKY_BEGINNINGS_POKEMONS) {
      return false
    }
    const matching = PRECOMPUTED_POKEMONS_PER_RARITY[Rarity.COMMON]
      .concat(PRECOMPUTED_POKEMONS_PER_RARITY[Rarity.UNCOMMON])
      .concat(PRECOMPUTED_POKEMONS_PER_RARITY[Rarity.RARE])
      .filter((pkm: Pkm) => {
        const data = getPokemonData(pkm)
        return data.stars === 1 && data.types.includes(Synergy.ROCK)
      })
    pickNRandomIn(matching, ROCKY_BEGINNINGS_POKEMONS).forEach((pkm) =>
      giftPokemonIfBenchHasRoom(player, pkm)
    )
    player.weatherRocks.push(pickRandomIn(WeatherRocks))
    player.updateWeatherRocks()
    return true
  },

  [Blessing.HEATRANS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.HEATRANS_SONG),

  [Blessing.RAYQUAZAS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.RAYQUAZAS_SONG),

  [Blessing.MEWS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.MEWS_SONG),

  [Blessing.GROUDONS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.GROUDONS_SONG),

  [Blessing.ARTICUNOS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.ARTICUNOS_SONG),

  [Blessing.GIRATINAS_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.GIRATINAS_SONG),

  [Blessing.KYOGRES_SONG]: (player, state) =>
    pickSongBlessing(player, state, Blessing.KYOGRES_SONG),

  [Blessing.BERRY_POUCH]: (player) => {
    player.items.push(pickRandomIn(Berries))
    return true
  },

  // a fossil among the gifts opens the fossil menu, as Aurora Borealis does
  [Blessing.PARK_BENCH]: (player) => {
    pickNRandomIn(
      getOneStarPokemonsOfSynergy(Rarity.COMMON, Synergy.WATER),
      PARK_BENCH_WATER_POKEMONS
    ).forEach((pkm) => {
      giftPokemonIfBenchHasRoom(player, pkm)
      if (PARK_BENCH_FOSSILS.includes(pkm) && player.fossilUnlocksRef) {
        player.fossilUnlocksRef.revealed = true
      }
    })
    return true
  },

  [Blessing.RANK_UP]: (player) => {
    player.addExperience(RANK_UP_EXPERIENCE)
    return true
  },

  /* taken late there is little time left to grow anything, so the golden
     berries are the compensation for picking it on the last selection */
  [Blessing.BERRY_GROWTH]: (player, state) => {
    if (state.stageLevel >= BERRY_GROWTH_GOLDEN_BERRIES_STAGE) {
      for (let i = 0; i < BERRY_GROWTH_GOLDEN_BERRIES_GRANTED; i++) {
        player.items.push(pickRandomIn(GoldenBerries))
      }
    }
    return true
  },

  [Blessing.SCHOOL_BUS]: (player) =>
    giftPokemonIfBenchHasRoom(player, Pkm.WISHIWASHI),

  [Blessing.BANANA_BUSINESS]: (player) => {
    for (let i = 0; i < BANANA_BUSINESS_NANAB_BERRIES; i++) {
      player.items.push(Item.NANAB_BERRY)
    }
    return true
  },

  [Blessing.SWEET_SUBSCRIPTION]: (player) => {
    player.items.push(pickRandomIn(Sweets))
    return true
  },

  [Blessing.MUNCHLAX_DELIVERY]: (player) => {
    player.items.push(Item.PICNIC_SET)
    player.addMoney(MUNCHLAX_DELIVERY_GOLD_GAINED, true, null)
    return true
  },

  [Blessing.FREE_COUPON]: (player) => {
    player.addMoney(FREE_COUPON_GOLD_GAINED, true, null)
    return true
  },

  [Blessing.CINCCINOS_GIFTS_I]: (player, state) => {
    player.items.push(Item.SILK_SCARF)
    scheduleBlessingGrant(player, state, Blessing.CINCCINOS_GIFTS_I, [12])
    return true
  },

  [Blessing.CINCCINOS_GIFTS_II]: (player, state) => {
    player.items.push(Item.SILK_SCARF)
    player.items.push(Item.SILK_SCARF)
    scheduleBlessingGrant(player, state, Blessing.CINCCINOS_GIFTS_II, [12])
    return true
  },

  [Blessing.RELIC_FRAGMENT]: (player, state) => {
    player.items.push(Item.LAPRAS_PASSPORT)
    player.addMoney(RELIC_FRAGMENT_GOLD, true, null)
    scheduleBlessingGrant(player, state, Blessing.RELIC_FRAGMENT, [10, 20])
    return true
  },

  [Blessing.ITEMFINDER_I]: (player, state) => {
    player.items.push(pickRandomIn(ItemComponents))
    scheduleBlessingGrant(
      player,
      state,
      Blessing.ITEMFINDER_I,
      nextStages(state, 1)
    )
    return true
  },

  [Blessing.ITEMFINDER_II]: (player, state) => {
    player.items.push(pickRandomIn(ItemComponents))
    scheduleBlessingGrant(
      player,
      state,
      Blessing.ITEMFINDER_II,
      nextStages(state, 2)
    )
    return true
  },

  [Blessing.ITEMFINDER_III]: (player, state) => {
    player.items.push(pickRandomIn(ItemComponents))
    scheduleBlessingGrant(
      player,
      state,
      Blessing.ITEMFINDER_III,
      nextStages(state, 5)
    )
    return true
  },

  [Blessing.LEGENDARY_GAMBIT]: (player, state) => {
    scheduleBlessingGrant(player, state, Blessing.LEGENDARY_GAMBIT, [
      LEGENDARY_GAMBIT_STAGE
    ])
    return true
  },

  [Blessing.DEEP_INVESTMENTS]: (player, state) => {
    const investedGold = player.money
    player.addMoney(-investedGold, false, null)
    scheduleBlessingGrant(
      player,
      state,
      Blessing.DEEP_INVESTMENTS,
      [DEEP_INVESTMENTS_PAYOUT_STAGE],
      investedGold + DEEP_INVESTMENTS_PROFIT
    )
    return true
  },

  [Blessing.CINCCINOS_GIFTS_III]: (player) => {
    player.items.push(Item.SILK_SCARF)
    pickNRandomIn(
      ITEMS_CRAFTED_FROM_SILK_SCARF,
      CINCCINOS_GIFTS_III_CRAFTED_ITEMS
    ).forEach((item) => player.items.push(item))
    return true
  }
}

for (const [blessing, gift] of Object.entries(SYNERGY_BLESSING_GIFT) as [
  Blessing,
  Pkm
][]) {
  const applyOwnEffect = blessingEffectService[blessing]
  blessingEffectService[blessing] = (player, state, room) =>
    giftPokemonIfBenchHasRoom(player, gift) &&
    (applyOwnEffect?.(player, state, room) ?? true)
}
