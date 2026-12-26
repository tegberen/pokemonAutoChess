import { ArraySchema, MapSchema, Schema, type, view } from "@colyseus/schema"
import {
  AdditionalPicksStages,
  GROUND_HOLES_LENGTH,
  FAIRY_WANDS_BY_SYNERGY_LEVEL,
  GHOST_NIGHT_SHADE_THRESHOLD,
  isProdigyPokemon,
  RegionDetails,
  SynergyTiersThresholds,
  TIDE_GUARDIAN_SLOT_X
} from "../../config"
import type { GuildBounty } from "../../config/game/guild"
import type { ScribbleShapeType } from "../../config/game/scribble-shapes"
import { getAltFormForPlayer } from "../../config/game/pokemons"
import { CollectionUtils } from "../../core/collection"
import {
  isMegaSteelixFielded,
  MAX_WEATHER_ROCKS,
  MEGA_STEELIX_EXTRA_WEATHER_ROCKS
} from "../../core/crystallisation"
import { getAvailableEmotions } from "../precomputed/precomputed-emotions"
import { ScribbleShape } from "./scribble-shape"
import { OnSpotlightChangeEffect } from "../../core/effects/effect"
import { PassiveEffects } from "../../core/effects/passives"
import { carryOverPermanentStats } from "../../core/evolution-logic/evolution-handler"
import { EvolutionManager } from "../../core/evolution-logic/evolution-manager"
import {
  MulchStockCaps,
  getFlowerPotsUnlocked,
  getRemainingFlowerEvolutions,
  getWishItemOnPot
} from "../../core/flower-pots"
import { updateFireShardVersion } from "../../core/fated-flame"
import { recordSableyeQuest } from "../../core/gem-feast"
import type { PokemonEntity } from "../../core/pokemon-entity"
import type GameState from "../../rooms/states/game-state"
import {
  type FlowerPot,
  FlowerPots,
  type IPlayer,
  type Role,
  SYNTHETIC_DPS_IDS,
  Title
} from "../../types"
import { EvolutionRuleType } from "../../types/EvolutionRules"
import { Ability } from "../../types/enum/Ability"
import {
  Blessing,
  BEING_OF_KNOWLEDGE_LEVEL,
  BEING_OF_KNOWLEDGE_UXIE_ATTACK,
  BEING_OF_KNOWLEDGE_UXIE_DEFENSE,
  RAINBOW_DROPLET_SYNERGIES_REQUIRED,
  BIRTHDAY_PRESENT_GOLD,
  CRYSTAL_CLUSTERS_ROCKS_GRANTED,
  EPIC_COMMITMENT_GOLD,
  EPIC_COMMITMENT_HEADS_GOLD,
  EPIC_COMMITMENT_LEVEL,
  PRIZE_MONEY_DAMAGE_REQUIRED,
  PRIZE_MONEY_GOLD,
  MEGA_WISHES,
  getKnightAndPrincessPair,
  getMegaForms,
  SUPPLY_EXTRA_ITEMS,
  getPlayerDamageDealtRequired,
  getSupplyPlayerHpRequired,
  SupplyItems,
  getSynergiesGivenByItem,
  HERO_BLESSING_FAMILY_FOUND_EVERYWHERE,
  WISH_GRANTED_FAMILY_SYNERGIES,
  WISH_SWAPPED_FORM_SYNERGIES,
  CONVERGENT_PARADOX_GENESECT_TIER,
  GOLD_PYRAMID_LEVELS,
  GOLD_PYRAMID_GOLD_TAKEN_BY_LEVEL
} from "../../types/enum/Blessing"
import { ROCK_AWAKENING_TIER } from "../../types/enum/Awakening"
import { PlayerBlessings } from "./player-blessings"
import { PlayerIncantations } from "./player-incantations"
import type { PlayerFossilUnlocks } from "./player-fossil-unlocks"
import { FOSSIL_RESTORATION_SYNERGY_LEVEL } from "../../types/enum/FossilUnlock"
import type { ScheduledBlessingGrant } from "../../types/enum/Blessing"
import type { DungeonPMDO } from "../../types/enum/Dungeon"
import {
  BattleResult,
  GameMode,
  PokemonActionState,
  Rarity,
  Team
} from "../../types/enum/Game"
import {
  AbilityPerTM,
  ArtificialItems,
  Item,
  type MissionOrder,
  NonSpecialBerries,
  Seeds,
  SynergyGemsBuried,
  SynergyGivenByItem,
  TMsBronze,
  TMsGold,
  TMsSilver,
  ToolsBuried,
  Wands,
  WeatherRocks
} from "../../types/enum/Item"
import { Passive } from "../../types/enum/Passive"
import {
  Pillars,
  Pkm,
  PkmFamily,
  PkmIndex,
  PkmRegionalBaseVariants,
  PkmRegionalVariants
} from "../../types/enum/Pokemon"
import { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { Synergy } from "../../types/enum/Synergy"
import { WandererBehavior, WandererType } from "../../types/enum/Wanderer"
import { Weather } from "../../types/enum/Weather"
import {
  type GameStats,
  initialGameStats
} from "../../types/interfaces/GameStats"
import type { IPokemonCollectionItemMongo } from "../../types/interfaces/UserMetadata"
import { isIn, removeInArray } from "../../utils/array"
import { getPokemonCustomFromAvatar } from "../../utils/avatar"
import {
  findTideGuardian,
  getFirstAvailablePositionInBench,
  getFirstAvailablePositionOnBoard,
  isOnBench,
  isTideGuardianSlotUnlocked,
  getBenchSize
} from "../../utils/board"
import { max, min } from "../../utils/number"
import {
  chance,
  pickNRandomIn,
  pickRandomIn,
  shuffleArray
} from "../../utils/random"
import { resetArraySchema, schemaValues } from "../../utils/schemas"
import { Effects } from "../effects"
import PokemonFactory, { getPokemonBaseline } from "../pokemon-factory"
import {
  getPokemonData,
  PRECOMPUTED_REGIONAL_MONS
} from "../precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_RARITY } from "../precomputed/precomputed-rarity"
import ExperienceManager from "./experience-manager"
import { GameStatsSchema } from "./game-stats"
import HistoryItem from "./history-item"
import { PlayerChoice } from "./player-choice"
import { Pokemon, PokemonClasses } from "./pokemon"
import { PokemonCustoms } from "./pokemon-customs"
import Synergies, {
  addSynergiesGivenByItems,
  computeSynergies,
  getSynergyTier
} from "./synergies"
import { Wanderer } from "./wanderer"
import { ArmoryOptions } from "../../types/enum/ArmoryOptions"
import {
  FatedRitual,
  GHOST_INCANTATION_SLOTS,
  type GhostIncantation,
  INCANTATION_COLUMNS,
  INCANTATION_OPTIONS_SHOWN,
  IncantationKind,
  encodeGhostIncantation,
  getIncantationStrength
} from "../../config/game/ghost-incantations"
import {
  PrismaticQuest,
  PrismaticQuestDefinitions,
  PrismaticQuestsInOrder,
  getPrismaticQuestProgressKey
} from "../../types/enum/PrismaticQuest"

// the top tier of each, so DERPY asks for both synergies fully capped
const DERPY_WATER_REQUIRED = 9
const DERPY_BUG_REQUIRED = 8

export function isHeroFamilyFoundEverywhere(pkm: Pkm, blessings: Blessing[]) {
  return blessings.some(
    (blessing) =>
      HERO_BLESSING_FAMILY_FOUND_EVERYWHERE[blessing] === PkmFamily[pkm]
  )
}

export default class Player extends Schema implements IPlayer {
  @type("string") id: string
  @type("string") simulationId = ""
  @type("number") team: Team = Team.BLUE_TEAM
  @type("string") name: string
  @type("string") avatar: string
  @type({ map: Pokemon }) board = new MapSchema<Pokemon>()
  @view() @type(["string"]) shop = new ArraySchema<Pkm>()
  // JUGGERNAUT: stat (color) fed by each shop copy, parallel to `shop` ("" if not a copy)
  @view() @type(["string"]) shopJuggernautStats = new ArraySchema<string>()
  @type(ExperienceManager) experienceManager = new ExperienceManager()
  @type({ map: "uint8" }) synergies = new Synergies()
  @type("uint16") money = process.env.MODE == "dev" ? 999 : 5
  @type("int16") life = process.env.MODE == "dev" ? 1000 : 100
  @view() @type("boolean") shopLocked: boolean = false
  @view() @type("uint8") shopFreeRolls: number = 0
  @type("uint8") streak: number = 0
  @type("uint8") maxInterest: number = 5
  @type("uint8") interest: number = 0
  @type("string") opponentId: string = ""
  @type("string") opponentName: string = ""
  @type("string") opponentAvatar: string = ""
  @type("string") opponentTitle: Title | "WILD" | "TEACHER" | "" = ""
  @type("string") doubleUpPartnerId: string = ""
  @type("string") doubleUpTeamId: string = ""
  @type("uint8") doubleUpSendCooldown: number = 0
  @type("string") doubleUpTradeOffer: string = ""
  @type("uint8") doubleUpEliminationRound: number = 999
  @type(["string"]) doubleUpGifts = new ArraySchema<ArmoryOptions>()
  @type("string") spectatedPlayerId: string
  @type("uint8") boardSize: number = 0
  @type(["string"]) items = new ArraySchema<Item>()
  @type(["string"]) scarvesItems = new ArraySchema<Item>()
  @type(["string"]) fairyWands = new ArraySchema<Item>()
  @type("uint8") rank: number
  @type("uint16") games: number // number of games played on this account
  @type("boolean") alive = true
  @type([HistoryItem]) history = new ArraySchema<HistoryItem>()
  @type({ map: "uint8" }) pokemonCustoms: PokemonCustoms =
    new MapSchema<number>()
  @type("string") emotesUnlocked = ""
  @type("string") title: Title | ""
  @type("string") role: Role
  @type([PlayerChoice]) choices = new ArraySchema<PlayerChoice>()
  @type(["string"]) pveRewards = new ArraySchema<Item>()
  @type(["string"]) pveRewardsPropositions = new ArraySchema<Item>()
  // SIX_PACK: second item paired with each reward proposition (same order)
  @type(["string"]) pveRewardsPropositions2 = new ArraySchema<Item>()
  @type(["string"]) scribbleShapesCollected = new ArraySchema<ScribbleShapeType>()
  @type([ScribbleShape]) scribbleShapes = new ArraySchema<ScribbleShape>()
  @type("float32") loadingProgress: number = 0
  @type(["string"]) berryTreesType: Item[] = pickNRandomIn(NonSpecialBerries, 3)
  @type(["uint8"]) berryTreesStages: number[] = [1, 1, 1]
  @type([Pokemon]) flowerPots: Pokemon[] = []
  @type("uint8") mulch: number = 0
  @type("uint8") mulchCap: number = MulchStockCaps[0]
  @type(["uint8"]) groundHoles: number[] = new Array(GROUND_HOLES_LENGTH).fill(
    0
  )
  @type("string") map: DungeonPMDO | "town"
  @type({ set: "string" }) effects: Effects = new Effects()
  @type(["string"]) regionalPokemons = new ArraySchema<Pkm>()
  @type("float32") eggChance: number = 0
  @type("uint8") cellBattery: number = 0
  @type({ map: Wanderer }) wanderers: Map<string, Wanderer> = new Map<
    string,
    Wanderer
  >()
  @type(GameStatsSchema) gameStats: GameStats = new GameStatsSchema({
    ...initialGameStats
  })
  commonRegionalPool: Pkm[] = new Array<Pkm>()
  uncommonRegionalPool: Pkm[] = new Array<Pkm>()
  rareRegionalPool: Pkm[] = new Array<Pkm>()
  epicRegionalPool: Pkm[] = new Array<Pkm>()
  ultraRegionalPool: Pkm[] = new Array<Pkm>()
  /* Fossil unlocks: the copies of unlocked Pokemon this player alone can draw,
     laid out like the regional pools so the shop can concat them in and deplete
     them the same way */
  commonUnlockPool: Pkm[] = new Array<Pkm>()
  uncommonUnlockPool: Pkm[] = new Array<Pkm>()
  rareUnlockPool: Pkm[] = new Array<Pkm>()
  epicUnlockPool: Pkm[] = new Array<Pkm>()
  ultraUnlockPool: Pkm[] = new Array<Pkm>()
  legendaryUnlockPool: Pkm[] = new Array<Pkm>()
  isBot: boolean
  stashedScarfCrafts: Item[] = []
  titles: Set<Title> = new Set<Title>()
  sinnohsCoolestRewardGranted = false
  thunderAndLightningFormGranted = false
  crystalGuardianRocksGranted = false
  holdsRocksWithMegaSteelix = false
  seasonalHerdUnlockedDeerlings: Pkm[] = []
  lifePriceRerolls = 0
  rerollsSinceLastDitto = 0
  artificialItems: Item[] = pickNRandomIn(ArtificialItems, 3)
  buriedItems: (Item | null)[] = initBuriedItems()
  tms: Item[] = pickRandomTMs()
  recycledTMs: Set<Item> = new Set<Item>()
  weatherRocks: Item[] = []
  randomComponentsGiven: Item[] = []
  randomEggsGiven: Pkm[] = []
  flowerPotsSpawnOrder: FlowerPot[] = shuffleArray([...FlowerPots])
  fairyWandChoicesRolls: Item[][] = FAIRY_WANDS_BY_SYNERGY_LEVEL.map(
    (wandsForLevel) => pickNRandomIn(wandsForLevel, 3)
  )
  lightX: number
  lightY: number
  ghost: boolean = false
  @type("string") firstPartner: Pkm | undefined
  // BAZAAR: per-slot item offers, parallel to `shop`; each entry is a JSON-encoded
  // offer or "" when the slot has none. Declared LAST (highest field index) on
  // purpose: adding a @type field earlier in the class shifts the wire index of
  // every field after it, so clients still on an older bundle mis-decode those
  // shifted fields and desync until they refresh. Keeping it last preserves every
  // existing field's index. Primitive string array so client `.onChange` fires reliably.
  @view() @type(["string"]) bazaarSlots = new ArraySchema<string>()
  // server-only (undecorated): the client infers a bazaar shop from bazaarSlots content
  bazaarShop = false
  // server-only: shop key (stage + rerolls) of the last bazaar shown, so the free
  // replacement shop after a buy doesn't re-trigger one
  bazaarLastShopKey = -1
  berserkerLastShopKey = -1
  // server-only: dig rows already paid out by GEM_RUSH, so they pay once
  gemRushRowsRewarded: number[] = []
  // ARCHEOLOGY: rows already paid out
  archeologyRowsRewarded: number[] = []
  // RAINBOW_DROPLET: the gem is only ever handed out once
  rainbowDropletGranted: boolean = false
  // server-only: the Abyssal Legend Lugia comes once per game
  abyssalLegendLugiaGranted: boolean = false
  // FOGBOUND_LAKE: whether the BUG 8 bonus to LIGHT is currently applied
  fogboundLakeLightGranted: boolean = false
  // MAGNETOSPHERE: even pulses attract, odd ones repel
  magnetospherePulseCount: number = 0
  // UNISON: blocked HUMAN damage stored since the last strike, built from each
  // unit's own counter so a KO'd HUMAN never takes its share back out
  unisonBond: number = 0
  unisonBlockedSeen = new Map<string, number>()
  unisonHasStruck: boolean = false
  unisonMsSinceStrike: number = 0
  // ADOPTION: babies already gifted, so the order never repeats one
  adoptedBabies: Pkm[] = []
  crystalClustersRocksGranted = false
  // server-only: FAST_FOOD_DELIVERY dishes and the rounds left before they rot
  fastFoodDishes: { dish: Item; roundsLeft: number }[] = []
  // server-only: Swadloons that just turned GHOST, emoted on the next tick
  ghostSwadloonIdsToEmote: string[] = []
  hasLeftGame: boolean = false
  bonusSynergies: Map<Synergy, number> = new Map<Synergy, number>()
  pokemonsExploring: {
    pokemonId: string
    returnStage: number
  }[] = []
  // HONEY_EXPLORATION trips, kept apart so they neither pay LETTER loot nor block a new LETTER
  honeyExplorers: {
    pokemonId: string
    returnStage: number
  }[] = []
  scheduledBlessingGrants: ScheduledBlessingGrant[] = []
  // server-only mirror of GameState.blessingsByPlayerId, so combat code can read
  // a player's blessings without reaching for the room state
  blessings: Blessing[] = []
  aNewFriendPokemon: Pkm | null = null
  bpRewardsNextStage = 0
  greedyWishPending = false
  loanSharkPending = false
  leaveForGoodEvolutionUsed = false
  doubleTroubleGifts: Pkm[] = []
  tinkatonCopiesLeft = 0
  fullSpectrumRewarded = false
  blessingToLearn: Blessing | null = null
  offeredBlessings: Blessing[] = []
  // taken when a Wish selection is offered, so benching or selling a unit
  // before the pick cannot earn a family Wish's off-synergy gold
  synergiesWithoutPokemonByWishChoiceId = new Map<string, Synergy[]>()
  pickedDuo = false
  boughtPokemonThisRound = false
  starShowerFamily: Pkm | null = null
  owedRecruits: Pkm[] = []
  calledShotPending = false
  epicRevengeLossesLeft = 0
  epicCommitmentPaid = false
  sturdyTriggered = false
  // server-only handle on the same entry, for writing synced quest progress
  blessingsRef: PlayerBlessings | null = null
  // server-only: Shedinja's Secret Bazaar stall, spent on the Legendary choice
  hasLegendaryReroll = false
  legendaryPortalSynergies: Synergy[] = []
  // won in the guardian fight, its reward still waits with Wigglytuff
  unclaimedGuildBounty: GuildBounty | null = null
  // the Guild bounty whose reward is active; the choice itself is synced
  // through GameState.guildBountyByPlayerId
  claimedGuildBounty: GuildBounty | null = null
  // server-only, set by the room: the client only toasts gains of 30+ itself
  showIncomePopup: ((amount: number) => void) | null = null
  // server-only handle on this player's entry in state.fossilUnlocksByPlayerId
  fossilUnlocksRef: PlayerFossilUnlocks | null = null
  // server-only, reset each combat: ARCHEN and SHIELDON score within one fight
  fossilRockExplosionArmorBreakIds: Set<string> = new Set<string>()
  fossilRockUnitsExplodedIds: Set<string> = new Set<string>()
  // server-only, reset each preparation phase: TYRUNT counts rerolls within one
  fossilRerollsThisPickPhase: number = 0
  /* server-only: an evolved Swinub was fielded when this combat started, so the
     unlock menu is revealed once the combat is over, win or lose */
  fossilUnlockRevealPending: boolean = false
  // guards updateFossilRestoration against recursing through updateSynergies
  fossilRestorationUpdating: boolean = false
  // server-only: synergies whose final tier the Indecision quest has banked
  indecisionSynergiesReached: Set<Synergy> = new Set<Synergy>()
  // server-only: Tidal Wave properties sent this game, for BEACH_BUM
  tideWavePropertiesSent: Set<Synergy> = new Set<Synergy>()
  // server-only: wands granted by FIND_A_LOST_WAND, exempt from synergy removal
  blessingWands: Item[] = []
  // server-only: the GHOST incantations written so far
  ghostIncantations: GhostIncantation[] = []
  ghostIncantationsRef: PlayerIncantations | null = null
  // server-only: the next slot's options, kept while GHOST drops below it so
  // moving a GHOST to the bench and back cannot reroll them
  rolledIncantationChoice: PlayerChoice | null = null
  // server-only: gold the PLUNDER champion spent casting Treasure Rush this fight
  plunderGoldSpentThisFight: number = 0
  // server-only: INFINITE_CONVERSION keeps a copied synergy once per opponent
  infiniteConversionOpponents = new Set<string>()
  // server-only: GALE_WINGS shards held, which the FIRE synergy's one-shard limit ignores
  galeWingsFireShards: number = 0
  // server-only: a fielded Mega Charizard turns every FIRE_SHARD into its own
  fireShardVersion: Item = Item.FIRE_SHARD
  hasMegaCharizardEvolved = false
  // server-only: RIVALRY gains are capped over the whole game
  rivalryAttackGained: number = 0
  rivalryMaxHpGained: number = 0
  // server-only: MANIFESTATION units, passive on the bench until stage 20
  manifestedPokemonIds: string[] = []
  // server-only: RAINBOW_HOUR pays its gold bounty only once
  rainbowHourRewarded: boolean = false
  convergentParadoxAmberGranted: boolean = false
  convergentParadoxGenesectGranted: boolean = false
  earthenBarrierScarvesGranted: number = 0
  // server-only: ALL_FOURS makes the first buy out of its epic shop free
  allFoursFreeBuyPending: boolean = false
  /* server-only: the current shop was minted outside the pool (ALL_FOURS,
     BERSERKER_HORDES), so it must not be released back into it */
  shopSlotsMinted: boolean = false
  // server-only: HYPER_HYPER_ROLL upgrades the next common bought to 3 stars
  hyperHyperRollPending: boolean = false
  // server-only: kept for the Duo bundle report's pick rates
  doubleUpGiftsOffered: ArmoryOptions[] = []
  // server-only: BEING_OF_KNOWLEDGE gifts its Uxie once, on reaching level 7
  beingOfKnowledgeUxieGranted: boolean = false
  // server-only: VICTORIOUS's guaranteed first cast, and the item
  // GLORIOUS_BATTLE grants once enough wins are counted
  victoriousCastPending = false
  gloriousBattleReward: Item | null = null
  supplyItemByBlessing = new Map<Blessing, Item>()
  gloriousBattleWins = 0
  // server-only: counted for the season's weekly "Evolve to 3 stars" challenge
  seasonThreeStarEvolutions = 0
  seaCrystalGoldSold = 0
  // server-only: STARTER_CHOICE's pick, and how many round-starts still owe a copy
  starterChoicePokemon: Pkm | null = null
  starterChoiceRoundsLeft: number = 0
  sweetTreat: Item | null = null
  forgottenPvePokemon: Pkm | null = null
  forgottenPveItems: Item[] = []
  blessingQuestThresholdsReached: Map<Blessing, number> = new Map<
    Blessing,
    number
  >()
  pokemonsPlayed: Set<Pkm> = new Set<Pkm>()
  pokemonsTrainingInDojo: {
    pokemon: Pokemon
    returnStage: number
    ticketLevel: number
  }[] = []
  specialGameRule: SpecialGameRule | null = null // its easier to duplicate this here and in gamestate than passing gamestate everywhere we need it
  gameMode: GameMode = GameMode.CUSTOM_LOBBY // duplicated from gamestate for the same reason as specialGameRule
  avatarSynergy: Synergy | null = null // synergy given to all pokemon in Avatar scribble, rolled once per game
  shopsSinceLastUnownShop: number = 0
  // FERTILE_SOIL: rounds each pokemon has stood on a fully dug hole
  fertileSoilRounds: Map<string, number> = new Map<string, number>()
  ignitedPokemonIds: string[] = []
  // BERRY_GROWTH: berries the trees carry when they are not golden
  berryTreesTypeBeforeGolden: Item[] = []
  robinGemsOpponentsRewarded: string[] = []
  raltsLineDamage = 0
  regions: DungeonPMDO[] = []
  unownReminiscences: number = 0
  maxLife: number = process.env.MODE == "dev" ? 1000 : 100

  constructor(
    id: string,
    name: string,
    games: number,
    avatar: string,
    isBot: boolean,
    rank: number,
    pokemonCollection: Map<string, IPokemonCollectionItemMongo>,
    title: Title | "",
    role: Role,
    state: GameState
  ) {
    super()
    this.id = id
    this.spectatedPlayerId = id
    this.name = name
    this.games = games
    this.avatar = avatar
    this.isBot = isBot
    this.rank = rank
    this.title = title
    this.role = role
    this.pokemonCustoms = new PokemonCustoms(pokemonCollection)
    this.specialGameRule = state.specialGameRule
    this.gameMode = state.gameMode
    if (state.scribbleExtended) {
      this.maxLife = 150
      this.life = this.maxLife
      this.experienceManager.maxLevel = 10
    }
    this.avatarSynergy = state.avatarSynergy
    this.flowerPots = initFlowerPots(this)
    const avatarCustom = getPokemonCustomFromAvatar(avatar)
    const avatarInCollection = pokemonCollection.get(
      PkmIndex[avatarCustom.name]
    )
    const emotesUnlocked =
      CollectionUtils.getEmotionsUnlocked(avatarInCollection)
    const unlockAllEmotes =
      typeof process !== "undefined" &&
      process.env.UNLOCK_ALL_COLLECTION === "true"
    this.emotesUnlocked = (
      unlockAllEmotes
        ? getAvailableEmotions(
            PkmIndex[avatarCustom.name],
            avatarCustom.shiny ?? false
          )
        : (avatarCustom.shiny
            ? emotesUnlocked.shinyEmotions
            : emotesUnlocked.emotions) ?? []
    ).join(",")

    this.lightX = state.lightX
    this.lightY = state.lightY
    this.map = "town"
    this.updateRegionalPool(state, true)

    if (isBot) {
      this.loadingProgress = 100
      this.lightX = 3
      this.lightY = 2
    }

    this.ghostIncantationsRef = new PlayerIncantations()
    state.ghostIncantationsByPlayerId.set(this.id, this.ghostIncantationsRef)

    if (state.specialGameRule === SpecialGameRule.QUEST_BOARD) {
      const owned = new PlayerBlessings()
      state.blessingsByPlayerId.set(this.id, owned)
      this.blessingsRef = owned
    }

    if (state.gameMode === GameMode.DOUBLE_UP && !isBot) {
      // used to request a pokemon to your partner
      this.items.push(Item.POKE_RADAR)
    }
  }

  /* lives on Player rather than services/blessings so combat, evolution and item
     code can bump a counter without importing that service and cycling */
  advanceBlessingQuest(blessing: Blessing, amount = 1) {
    if (!this.blessings?.includes(blessing) || !this.blessingsRef) return
    const progress = this.blessingsRef.questProgress
    progress.set(blessing, (progress.get(blessing) ?? 0) + amount)
  }

  // a finished goal never advances again, so the stone is given only once
  advanceMegaQuest(blessing: Blessing, amount = 1, goalIndex = 0) {
    const megaWish = MEGA_WISHES[blessing]
    const progress = this.blessingsRef?.questProgress
    if (!megaWish || !progress || !this.blessings?.includes(blessing)) return
    const { progressKey, target, stone: goalStone } =
      megaWish.questGoals[goalIndex]
    const previous = progress.get(progressKey) ?? 0
    if (previous >= target || amount <= 0) return
    progress.set(progressKey, Math.min(target, previous + amount))
    if (goalStone) {
      if (previous + amount >= target) this.items.push(goalStone)
      return
    }
    const isQuestComplete = megaWish.questGoals.every(
      (goal) => (progress.get(goal.progressKey) ?? 0) >= goal.target
    )
    if (isQuestComplete) {
      getMegaForms(megaWish).forEach(({ stone }) => this.items.push(stone))
    }
  }

  recordMegaQuestBest(blessing: Blessing, value: number, goalIndex = 0) {
    const goal = MEGA_WISHES[blessing]?.questGoals[goalIndex]
    const progress = this.blessingsRef?.questProgress
    if (!goal || !progress) return
    const previous = progress.get(goal.progressKey) ?? 0
    this.advanceMegaQuest(blessing, value - previous, goalIndex)
  }

  hasPrismaticQuests() {
    return (
      this.specialGameRule === SpecialGameRule.QUEST_BOARD ||
      this.blessings?.includes(Blessing.PRISMATIC_QUEST) === true
    )
  }

  advancePrismaticQuest(quest: PrismaticQuest, amount = 1) {
    if (!this.hasPrismaticQuests()) return
    const progress = this.blessingsRef?.questProgress
    if (!progress) return
    const key = getPrismaticQuestProgressKey(quest)
    progress.set(key, (progress.get(key) ?? 0) + amount)
    this.checkShinyTitle()
  }

  recordPrismaticQuestBest(quest: PrismaticQuest, value: number) {
    if (!this.hasPrismaticQuests()) return
    const progress = this.blessingsRef?.questProgress
    if (!progress) return
    const key = getPrismaticQuestProgressKey(quest)
    if (value > (progress.get(key) ?? 0)) progress.set(key, value)
    this.checkShinyTitle()
  }

  checkShinyTitle() {
    if (this.titles.has(Title.SHINY)) return
    const completedEveryQuest = PrismaticQuestsInOrder.every(
      (quest) =>
        this.getPrismaticQuestProgress(quest) >=
        PrismaticQuestDefinitions[quest].target
    )
    if (completedEveryQuest) this.titles.add(Title.SHINY)
  }

  getPrismaticQuestProgress(quest: PrismaticQuest): number {
    return (
      this.blessingsRef?.questProgress.get(
        getPrismaticQuestProgressKey(quest)
      ) ?? 0
    )
  }

  // paid once, the first time the player is at the required level
  payEpicCommitment() {
    if (this.epicCommitmentPaid) return
    if (this.experienceManager.level < EPIC_COMMITMENT_LEVEL) return
    this.epicCommitmentPaid = true
    const heads = chance(0.5)
    const gold = EPIC_COMMITMENT_GOLD + (heads ? EPIC_COMMITMENT_HEADS_GOLD : 0)
    this.addMoney(gold, true, null)
    if (this.blessingsRef) {
      this.blessingsRef.epicCommitmentFlip = heads ? "HEADS" : "TAILS"
    }
  }

  addExperience(value: number) {
    const previousLevel = this.experienceManager.level
    this.experienceManager.addExperience(value)
    this.recordPrismaticQuestBest(
      PrismaticQuest.EXPAND,
      this.experienceManager.level
    )
    if (this.blessings?.includes(Blessing.EPIC_COMMITMENT)) {
      this.payEpicCommitment()
    }
    if (
      this.blessings?.includes(Blessing.A_NEW_FRIEND) &&
      this.aNewFriendPokemon
    ) {
      for (
        let level = previousLevel + 1;
        level <= this.experienceManager.level;
        level++
      ) {
        this.giftAnewFriendCopy()
      }
    }
    if (this.blessings?.includes(Blessing.BIRTHDAY_PRESENT)) {
      for (
        let level = previousLevel + 1;
        level <= this.experienceManager.level;
        level++
      ) {
        this.grantBirthdayPresent(level)
      }
    }
    if (
      this.experienceManager.level >= 9 &&
      this.items.includes(Item.MISSION_ORDER_BLUE)
    ) {
      this.completeMissionOrder(Item.MISSION_ORDER_BLUE)
    }
    this.tryGrantBeingOfKnowledgeUxie()
  }

  giftAnewFriendCopy() {
    if (!this.aNewFriendPokemon) return false
    const x = getFirstAvailablePositionInBench(this.board, getBenchSize(this.blessings))
    if (x === null) return false
    const pokemon = PokemonFactory.createPokemonFromName(
      this.aNewFriendPokemon,
      this
    )
    pokemon.positionX = x
    pokemon.positionY = 0
    this.board.set(pokemon.id, pokemon)
    pokemon.onAcquired(this)
    this.board.forEach((boardPokemon) => {
      if (
        boardPokemon.hasEvolution &&
        boardPokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
        boardPokemon.action !== PokemonActionState.EXPLORING
      ) {
        EvolutionManager.tryEvolve(boardPokemon, this)
      }
    })
    this.updateSynergies()
    return true
  }

  private grantBirthdayPresent(level: number) {
    const rarity =
      level >= 9
        ? Rarity.ULTRA
        : level >= 8
          ? Rarity.EPIC
          : level >= 7
            ? Rarity.RARE
            : level >= 6
              ? Rarity.UNCOMMON
              : Rarity.COMMON
    const candidates = PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter(
      (pkm) =>
        getPokemonData(pkm).stars === 2 && this.canFindPokemonOnMap(pkm)
    )
    const benchX = getFirstAvailablePositionInBench(this.board, getBenchSize(this.blessings))
    if (candidates.length > 0 && benchX !== null) {
      // alt forms are their own family: the wrong Floette colour never merges
      const pokemon = PokemonFactory.createPokemonFromName(
        getAltFormForPlayer(pickRandomIn(candidates), this),
        this
      )
      pokemon.positionX = benchX
      pokemon.positionY = 0
      this.board.set(pokemon.id, pokemon)
      pokemon.onAcquired(this)
      this.updateSynergies()
    }
    this.addBlessingGold(BIRTHDAY_PRESENT_GOLD)
  }

  checkPrizeMoneyReward(previousPlayerDamageDealt: number) {
    if (!this.blessings?.includes(Blessing.LUNCH_MONEY)) return
    const damageRequired = getPlayerDamageDealtRequired(
      PRIZE_MONEY_DAMAGE_REQUIRED,
      this.gameMode
    )
    const payouts =
      Math.floor(this.gameStats.totalPlayerDamageDealt / damageRequired) -
      Math.floor(previousPlayerDamageDealt / damageRequired)
    if (payouts === 0) return
    this.addBlessingGold(payouts * PRIZE_MONEY_GOLD)
  }

  advanceSupply(blessing: Blessing, playerHp: number) {
    const supplyItems = SupplyItems[blessing]
    if (!supplyItems || !this.blessings.includes(blessing)) return
    if (playerHp <= 0 || !this.blessingsRef) return
    const required = getSupplyPlayerHpRequired(blessing, this.gameMode)
    const progress = this.blessingsRef.questProgress.get(blessing) ?? 0
    if (progress >= required) return
    this.advanceBlessingQuest(blessing, Math.min(playerHp, required - progress))
    if (progress + playerHp >= required) {
      const chosenItem =
        this.supplyItemByBlessing.get(blessing) ?? pickRandomIn(supplyItems)
      for (let i = 0; i < SUPPLY_EXTRA_ITEMS; i++) {
        this.items.push(chosenItem)
      }
    }
  }

  addBlessingGold(amount: number) {
    this.addMoney(amount, true, null)
    if (this.blessingsRef) this.blessingsRef.goldEarned += amount
    if (amount !== 0) this.showIncomePopup?.(amount)
  }

  get goldPyramidLevel(): number {
    return GOLD_PYRAMID_LEVELS.findIndex((level) =>
      this.blessings.includes(level)
    )
  }

  // Gold Pyramid recruits after the fight, its weaker copies at combat start.
  // A bot has no gold, so it pays from nothing
  recruitIntoGoldPyramid(
    recruit: Player,
    state: GameState,
    afterFight: boolean
  ) {
    const level = this.goldPyramidLevel
    if (level === -1 || recruit.goldPyramidLevel !== -1) return
    if ((level === 0) !== afterFight) return
    const goldToTake = GOLD_PYRAMID_GOLD_TAKEN_BY_LEVEL[level]
    const goldTaken = recruit.isBot
      ? goldToTake
      : Math.min(goldToTake, recruit.money)
    if (!recruit.isBot) {
      recruit.money -= goldTaken
      if (goldTaken > 0) recruit.showIncomePopup?.(-goldTaken)
    }
    this.addBlessingGold(goldTaken)
    const copy =
      GOLD_PYRAMID_LEVELS[Math.min(level + 1, GOLD_PYRAMID_LEVELS.length - 1)]
    const owned =
      state.blessingsByPlayerId.get(recruit.id) ?? new PlayerBlessings()
    state.blessingsByPlayerId.set(recruit.id, owned)
    recruit.blessingsRef = owned
    owned.blessings.push(copy)
    recruit.blessings.push(copy)
  }

  /* inlined rather than routed through services/blessings: importing that
     service here breaks every drag-drop through a circular init */
  /* skipBlessingCheck is for the on-pick call: the effect runs before the
     blessing is pushed onto player.blessings */
  tryGrantBeingOfKnowledgeUxie(skipBlessingCheck = false) {
    if (
      this.beingOfKnowledgeUxieGranted ||
      (!skipBlessingCheck &&
        !this.blessings?.includes(Blessing.BEING_OF_KNOWLEDGE)) ||
      this.experienceManager.level < BEING_OF_KNOWLEDGE_LEVEL
    )
      return
    const x = getFirstAvailablePositionInBench(this.board, getBenchSize(this.blessings))
    if (x === null) return
    this.beingOfKnowledgeUxieGranted = true
    const uxie = PokemonFactory.createPokemonFromName(Pkm.UXIE, this)
    // it is there to steal abilities, not to fight, so it keeps only its HP
    uxie.atk = BEING_OF_KNOWLEDGE_UXIE_ATTACK
    uxie.def = BEING_OF_KNOWLEDGE_UXIE_DEFENSE
    uxie.speDef = BEING_OF_KNOWLEDGE_UXIE_DEFENSE
    uxie.positionX = x
    uxie.positionY = 0
    this.board.set(uxie.id, uxie)
    uxie.onAcquired(this)
    this.updateSynergies()
  }

  addMoney(
    value: number,
    countTotalEarned: boolean,
    origin: PokemonEntity | null
  ) {
    if (origin?.isGhostOpponent) {
      return // do not count money earned by pokemons from a ghost player
    }
    this.money += value
    if (countTotalEarned && value > 0) this.gameStats.totalMoneyEarned += value
    this.recordPrismaticQuestBest(PrismaticQuest.CRIT, this.money)
    this.board.forEach((pokemon) => {
      if (pokemon.evolutionRule.type === EvolutionRuleType.MONEY) {
        EvolutionManager.tryEvolve(pokemon, this, this.money)
      }
    })
    if (
      this.gameStats.totalMoneyEarned >= 200 &&
      this.items.includes(Item.MISSION_ORDER_GOLD)
    ) {
      this.completeMissionOrder(Item.MISSION_ORDER_GOLD)
    }
  }

  addBattleResult(
    id: string,
    name: string,
    result: BattleResult,
    avatar: string,
    weather: Weather | undefined
  ) {
    this.history.push(
      new HistoryItem(
        id,
        name,
        result,
        avatar,
        weather ? weather : Weather.NEUTRAL
      )
    )
  }

  getPokemonAt(x: number, y: number): Pokemon | undefined {
    return schemaValues(this.board).find(
      (pokemon) => pokemon.positionX == x && pokemon.positionY == y
    )
  }

  transformPokemon(pokemon: Pokemon, newEntry: Pkm): Pokemon {
    const newPokemon = PokemonFactory.createPokemonFromName(newEntry, this)
    carryOverPermanentStats(newPokemon, [pokemon])
    // JUGGERNAUT: a form change keeps the feed-copy flag and re-nulls copies
    newPokemon.juggernautStat = pokemon.juggernautStat
    if (
      newPokemon.juggernautStat !== "" &&
      (getPokemonData(newPokemon.name).rarity === Rarity.UNIQUE ||
        getPokemonData(newPokemon.name).rarity === Rarity.LEGENDARY)
    ) {
      newPokemon.atk = 0
      newPokemon.def = 0
      newPokemon.speDef = 0
      newPokemon.ap = -100
    }
    pokemon.items.forEach((item) => {
      newPokemon.addItem(item, this)
      if (item === Item.SHINY_CHARM) {
        newPokemon.shiny = true
      }
    })
    newPokemon.dishes = pokemon.dishes
    newPokemon.festivePicnicDish = pokemon.festivePicnicDish
    newPokemon.sellsForFree = pokemon.sellsForFree
    newPokemon.positionX = pokemon.positionX
    newPokemon.positionY = pokemon.positionY
    this.board.delete(pokemon.id)
    this.board.set(newPokemon.id, newPokemon)
    newPokemon.onAcquired(this)
    this.updateSynergies()
    this.pokemonsPlayed.add(newPokemon.name)
    return newPokemon
  }

  /* Restoration is a Fossil (8) capstone: dropping below the tier takes the
     restored Pokemon back off the board, and reaching it again lets the player
     restore another. Re-entrancy guarded because removing a FOSSIL unit changes
     the very synergies this is reacting to. */
  updateFossilRestoration() {
    const unlocks = this.fossilUnlocksRef
    if (this.fossilRestorationUpdating || !unlocks) return
    if (unlocks.restoredPokemon === "") return
    if (
      (this.synergies.get(Synergy.FOSSIL) ?? 0) >=
      FOSSIL_RESTORATION_SYNERGY_LEVEL
    ) {
      return
    }

    const restored = schemaValues(this.board).find(
      (pokemon) => pokemon.name === unlocks.restoredPokemon
    )
    unlocks.restoredPokemon = ""
    if (!restored) return
    this.fossilRestorationUpdating = true
    this.board.delete(restored.id)
    this.updateSynergies()
    this.fossilRestorationUpdating = false
  }

  // Abyssal Legend: the first time this player reaches Aquatic (8), a Lugia
  // takes the Tide Guardian chair, or the bench when the chair is taken
  // the Wish passes hasWish itself: its effect runs before it is pushed to
  // the player's blessings
  grantAbyssalLegendLugia(
    hasWish = this.blessings?.includes(Blessing.TIDAL_GUARDIAN) === true
  ) {
    if (
      this.abyssalLegendLugiaGranted ||
      !hasWish ||
      !isTideGuardianSlotUnlocked(this.synergies)
    ) {
      return
    }
    const benchSlot = getFirstAvailablePositionInBench(
      this.board,
      getBenchSize(this.blessings)
    )
    const slotX =
      findTideGuardian(this.board) === undefined
        ? TIDE_GUARDIAN_SLOT_X
        : benchSlot
    if (slotX === null) return
    this.abyssalLegendLugiaGranted = true
    const lugia = PokemonFactory.createPokemonFromName(Pkm.LUGIA, this)
    lugia.positionX = slotX
    lugia.positionY = 0
    this.board.set(lugia.id, lugia)
    lugia.onAcquired(this)
  }

  addWishSynergies(pokemons: Pokemon[]) {
    WISH_GRANTED_FAMILY_SYNERGIES.forEach(({ blessing, family, synergy }) => {
      if (!this.blessings?.includes(blessing)) return
      pokemons.forEach((pokemon) => {
        if (PkmFamily[pokemon.name] === family) pokemon.types.add(synergy)
      })
    })
    WISH_SWAPPED_FORM_SYNERGIES.forEach(({ blessing, form, lost, gained }) => {
      if (!this.blessings?.includes(blessing)) return
      pokemons.forEach((pokemon) => {
        if (pokemon.name !== form) return
        pokemon.types.delete(lost)
        pokemon.types.add(gained)
      })
    })
    if (this.blessings?.includes(Blessing.HATCHERY)) {
      pokemons.forEach((pokemon) => {
        if (isProdigyPokemon(pokemon)) pokemon.types.add(Synergy.PRODIGY)
      })
    }
  }

  updateSynergies() {
    const pokemons: Pokemon[] = schemaValues(this.board).filter(
      (pokemon) => !pokemon.truffleCottagePet
    )
    if (this.blessings?.includes(Blessing.THE_KNIGHT_AND_THE_PRINCESS)) {
      const { hasGardevoir, hasGallade } = getKnightAndPrincessPair(pokemons)
      if (hasGardevoir && hasGallade) {
        this.advanceMegaQuest(Blessing.THE_KNIGHT_AND_THE_PRINCESS)
      }
    }
    this.addWishSynergies(pokemons)
    pokemons.forEach((pokemon) => {
      if (pokemon.honeyExplorationFriend) pokemon.types.add(Synergy.WILD)
      pokemon.keptSynergies.forEach((synergy) => pokemon.types.add(synergy))
    })
    const previousSynergies = this.synergies.toMap()
    let updatedSynergies = computeSynergies(
      pokemons,
      this.bonusSynergies,
      this.specialGameRule,
      this.avatarSynergy,
      [
        ...(this.blessings?.includes(Blessing.RAINBOW_HOUR) ? [Pkm.EEVEE] : []),
        ...(this.blessings?.includes(Blessing.BEAUTY_CONTEST)
          ? [Pkm.FEEBAS]
          : []),
        ...(this.blessings?.includes(Blessing.STAR_SHOWER) &&
        this.starShowerFamily
          ? [this.starShowerFamily]
          : []),
        ...(this.blessings?.includes(Blessing.GYARODOS_TRES_QUATRO)
          ? [Pkm.MAGIKARP]
          : []),
        ...(this.blessings?.includes(Blessing.COLONY) ? [Pkm.SCATTERBUG] : []),
        ...(this.blessings?.includes(Blessing.THUNDER_AND_LIGHTNING)
          ? [Pkm.TOXEL]
          : [])
      ],
      this.blessings
    )

    const normalNeedsRecomputing = this.updateScarves(
      previousSynergies,
      updatedSynergies
    )

    const artifNeedsRecomputing = this.updateArtificialItems(
      previousSynergies,
      updatedSynergies
    )
    if (artifNeedsRecomputing || normalNeedsRecomputing) {
      /* NOTE: computing twice is costly in performance but the safest way to get the synergies
      right after losing an artificial item or a scarf, since many edgecases may need to be 
      adressed when losing a type (Axew double dragon + artif item for example) ;
      it's not as easy as just decrementing by 1 in updatedSynergies map count
      */
      updatedSynergies = computeSynergies(
        pokemons,
        this.bonusSynergies,
        undefined,
        undefined,
        undefined,
        this.blessings
      )
    }

    if (
      this.blessings?.includes(Blessing.RAINBOW_DROPLET) &&
      this.rainbowDropletGranted === false
    ) {
      const amorphous = updatedSynergies.get(Synergy.AMORPHOUS) ?? 0
      const activeSynergies = [...updatedSynergies.entries()].filter(
        ([synergy, count]) =>
          count >= (SynergyTiersThresholds[synergy]?.[0] ?? Infinity)
      ).length
      const amorphousMax = SynergyTiersThresholds[Synergy.AMORPHOUS].at(-1) ?? 7
      if (
        amorphous >= amorphousMax &&
        activeSynergies >= RAINBOW_DROPLET_SYNERGIES_REQUIRED
      ) {
        this.rainbowDropletGranted = true
        // marks it as activated for the Effects tab, which reads questProgress
        this.advanceBlessingQuest(Blessing.RAINBOW_DROPLET)
        Object.values(Synergy)
          .filter((synergy) => synergy !== Synergy.AMORPHOUS)
          .forEach((synergy) =>
            this.bonusSynergies.set(
              synergy,
              (this.bonusSynergies.get(synergy) ?? 0) + 1
            )
          )
        updatedSynergies = computeSynergies(
        pokemons,
        this.bonusSynergies,
        undefined,
        undefined,
        undefined,
        this.blessings
      )
      }
    }

    if (this.blessings?.includes(Blessing.FOGBOUND_LAKE)) {
      const bugMax = SynergyTiersThresholds[Synergy.BUG].at(-1) ?? 8
      const hasBugMaxTier = (updatedSynergies.get(Synergy.BUG) ?? 0) >= bugMax
      if (hasBugMaxTier !== this.fogboundLakeLightGranted) {
        this.fogboundLakeLightGranted = hasBugMaxTier
        this.bonusSynergies.set(
          Synergy.LIGHT,
          Math.max(
            0,
            (this.bonusSynergies.get(Synergy.LIGHT) ?? 0) +
              (hasBugMaxTier ? 1 : -1)
          )
        )
        updatedSynergies = computeSynergies(
        pokemons,
        this.bonusSynergies,
        undefined,
        undefined,
        undefined,
        this.blessings
      )
      }
    }

    // effects raising every synergy, such as RAINBOW_DROPLET, would otherwise
    // show PRODIGY to players who never unlocked it
    if (!this.blessings?.includes(Blessing.HATCHERY)) {
      updatedSynergies.set(Synergy.PRODIGY, 0)
    }

    // pots are not board units, so only the synergies their items grant are counted.
    // computeSynergies is also what writes those types onto a holder, so a pot that
    // never goes through it needs them added here or the flower it spawns fights
    // without the synergy it is wearing
    this.flowerPots.forEach((pot) => {
      addSynergiesGivenByItems(pot, this.blessings)
      schemaValues(pot.items).forEach((item) => {
        getSynergiesGivenByItem(item, this.blessings).forEach((synergy) =>
          updatedSynergies.set(synergy, (updatedSynergies.get(synergy) ?? 0) + 1)
        )
      })
    })

    const previousLight = previousSynergies.get(Synergy.LIGHT) ?? 0
    const newLight = updatedSynergies.get(Synergy.LIGHT) ?? 0
    const minimumToGetLight = SynergyTiersThresholds[Synergy.LIGHT][0]
    const lightGained =
      previousLight < minimumToGetLight && newLight >= minimumToGetLight
    const lightLost =
      previousLight >= minimumToGetLight && newLight < minimumToGetLight

    updatedSynergies.forEach((value, synergy) =>
      this.synergies.set(synergy, value)
    )

    if (lightGained || lightLost) this.onLightChange(lightGained)

    this.grantAbyssalLegendLugia()

    if (
      previousSynergies.get(Synergy.WATER) !==
      updatedSynergies.get(Synergy.WATER)
    ) {
      this.updateFishingRods()
    }

    updateFireShardVersion(this)

    const holdsRocksWithMegaSteelix = isMegaSteelixFielded(this)
    if (
      previousSynergies.get(Synergy.ROCK) !==
        updatedSynergies.get(Synergy.ROCK) ||
      holdsRocksWithMegaSteelix !== this.holdsRocksWithMegaSteelix
    ) {
      this.holdsRocksWithMegaSteelix = holdsRocksWithMegaSteelix
      this.updateWeatherRocks()
    }

    if (
      previousSynergies.get(Synergy.FOSSIL) !==
      updatedSynergies.get(Synergy.FOSSIL)
    ) {
      this.updateFossilRestoration()
    }

    if (
      previousSynergies.get(Synergy.HUMAN) !==
      updatedSynergies.get(Synergy.HUMAN)
    ) {
      this.updateTms(previousSynergies, updatedSynergies)
    }

    if (
      previousSynergies.get(Synergy.GOURMET) !==
      updatedSynergies.get(Synergy.GOURMET)
    ) {
      this.updateChefsHats()
    }

    if (
      previousSynergies.get(Synergy.BUG) !== updatedSynergies.get(Synergy.BUG)
    ) {
      this.updateBugNest()
    }

    if (
      previousSynergies.get(Synergy.FAIRY) !==
      updatedSynergies.get(Synergy.FAIRY)
    ) {
      this.updateFairyWands()
    }

    if (
      previousSynergies.get(Synergy.GHOST) !==
      updatedSynergies.get(Synergy.GHOST)
    ) {
      this.updateGhostIncantations()
    }

    if (
      (updatedSynergies.get(Synergy.GHOST) ?? 0) >= GHOST_NIGHT_SHADE_THRESHOLD
    ) {
      this.titles.add(Title.SHADY)
    }

    this.effects.update(this.synergies, this.board)

    // locked pots hand their items back, which changes what those items were counting
    if (this.updateFlowerPotItems()) {
      this.updateSynergies()
      return
    }

    if (
      this.items.includes(Item.MISSION_ORDER_GREEN) &&
      this.synergies.countActiveSynergies() >= 8
    ) {
      this.completeMissionOrder(Item.MISSION_ORDER_GREEN)
    }

    if (
      this.items.includes(Item.MISSION_ORDER_PINK) &&
      schemaValues(this.board).filter((p) => p.stars >= 3).length >= 4
    ) {
      this.completeMissionOrder(Item.MISSION_ORDER_PINK)
    }

    if (previousSynergies.get(Synergy.FLYING) != updatedSynergies.get(Synergy.FLYING)) {
      this.updateLetters(previousSynergies, updatedSynergies)
    } else if (getSynergyTier(updatedSynergies, Synergy.FLYING) === 4) {
      this.grantLetterIfEligible()
    }

    recordSableyeQuest(this)
    this.trackPrismaticBoardQuests()
  }

  trackPrismaticBoardQuests() {
    if (!this.hasPrismaticQuests()) return
    this.recordPrismaticQuestBest(
      PrismaticQuest.SHINE,
      this.synergies.get(Synergy.LIGHT) ?? 0
    )
    let fieldedEpics = 0
    let ascended = false
    this.board.forEach((pokemon) => {
      if (
        pokemon.stars >= 3 &&
        pokemon.rarity !== Rarity.UNIQUE &&
        pokemon.rarity !== Rarity.LEGENDARY
      ) {
        ascended = true
      }
      if (pokemon.positionY > 0 && pokemon.rarity === Rarity.EPIC) {
        fieldedEpics++
      }
    })
    this.recordPrismaticQuestBest(PrismaticQuest.EPIC, fieldedEpics)
    if (ascended) this.recordPrismaticQuestBest(PrismaticQuest.ASCEND, 1)
  }

  // a pot the player no longer has the Flora tier for hands its items back to the bag
  updateFlowerPotItems(): boolean {
    const nbPotsUnlocked = getFlowerPotsUnlocked(this).length
    let anyItemReturned = false
    this.flowerPots.forEach((pot, index) => {
      if (index < nbPotsUnlocked || pot.items.size === 0) return
      const wishItem = getWishItemOnPot(this, pot)
      const itemsHeld = schemaValues(pot.items).filter((i) => i !== wishItem)
      if (itemsHeld.length === 0) return
      pot.removeItems(itemsHeld, this)
      itemsHeld.forEach((item) => this.items.push(item))
      anyItemReturned = true
    })
    return anyItemReturned
  }

  grantLetterIfEligible() {
    const hasFlying8 = getSynergyTier(this.synergies, Synergy.FLYING) === 4
    if (!hasFlying8) return

    const hasActiveDelivery =
      this.items.includes(Item.LETTER) || this.pokemonsExploring.length > 0
    if (!hasActiveDelivery) this.items.push(Item.LETTER)
  }

  addSeedToBag(rolledSeed: Item): Seeds | null {
    const unowned = Seeds.filter((s) => !this.items.includes(s))
    if (unowned.length === 0) return null
    const seed: Seeds =
      isIn(Seeds, rolledSeed) && !this.items.includes(rolledSeed)
        ? rolledSeed
        : pickRandomIn(unowned)
    this.items.push(seed)
    return seed
  }

  get activeSeed(): Seeds | "" {
    const seed = this.items.find((i) => isIn(Seeds, i))
    return isIn(Seeds, seed) ? seed : ""
  }

  armSeed(seed: Seeds) {
    const i = this.items.indexOf(seed)
    if (i === -1) return
    const firstSeedIdx = this.items.findIndex((it) => isIn(Seeds, it))
    if (firstSeedIdx === -1 || firstSeedIdx === i) return
    const previouslyActive = this.items[firstSeedIdx]
    this.items[firstSeedIdx] = seed
    this.items[i] = previouslyActive
  }

  updateLetters(
    previousSynergies: Map<Synergy, number>,
    updatedSynergies: Map<Synergy, number>
  ) {
    const previousFlyingStep = getSynergyTier(previousSynergies, Synergy.FLYING)
    const newFlyingStep = getSynergyTier(updatedSynergies, Synergy.FLYING)
    if (newFlyingStep === 4 && previousFlyingStep < 4) {
      this.grantLetterIfEligible()
    } else if (newFlyingStep < 4 && previousFlyingStep === 4) {
      let safetyLimit = 10
      while (this.items.includes(Item.LETTER) && safetyLimit-- > 0) {
        removeInArray(this.items, Item.LETTER)
      }
    }
  }

  updateArtificialItems(
    previousSynergies: Map<Synergy, number>,
    updatedSynergies: Map<Synergy, number>
  ): boolean {
    let needsRecomputingSynergiesAgain = false

    const previousNbArtifItems = getSynergyTier(
      previousSynergies,
      Synergy.ARTIFICIAL
    )
    const newNbArtifItems = getSynergyTier(updatedSynergies, Synergy.ARTIFICIAL)

    const removeArtificialItem = (item: Item) => {
      // first check held items
      const pokemons = schemaValues(this.board)
      for (const pokemon of pokemons) {
        if (pokemon.items.has(item)) {
          pokemon.removeItem(item, this)

          if (item in SynergyGivenByItem && !isOnBench(pokemon)) {
            needsRecomputingSynergiesAgain = true
          }
          return // break for loop to remove only one
        }
      }

      // if not found check player item bench
      removeInArray<Item>(this.items, item)
    }

    if (newNbArtifItems > previousNbArtifItems) {
      // some artificial items are gained
      const gainedArtificialItems = this.artificialItems.slice(
        previousNbArtifItems,
        newNbArtifItems
      )
      gainedArtificialItems.forEach((item) => {
        this.items.push(item)
      })
    } else if (newNbArtifItems < previousNbArtifItems) {
      // some artificial items are lost
      const lostArtificialItems = this.artificialItems.slice(
        newNbArtifItems,
        previousNbArtifItems
      )
      lostArtificialItems.forEach(removeArtificialItem)
    }

    if (this.blessings?.includes(Blessing.CONVERGENT_PARADOX)) {
      const hasParadoxArtificialTier =
        newNbArtifItems >= CONVERGENT_PARADOX_GENESECT_TIER
      if (hasParadoxArtificialTier && !this.convergentParadoxAmberGranted) {
        this.convergentParadoxAmberGranted = true
        this.items.push(Item.OLD_AMBER)
      } else if (
        !hasParadoxArtificialTier &&
        this.convergentParadoxAmberGranted
      ) {
        this.convergentParadoxAmberGranted = false
        removeArtificialItem(Item.OLD_AMBER)
      }
    }

    return needsRecomputingSynergiesAgain
  }

  // each NORMAL tier is one scarf. A tier change adds or removes exactly that
  // many scarves, whatever they came from: tying crafts to tier slots let a
  // scarf from elsewhere, or NULLIFY_BANDANNA's 2 scarves, get a craft copied
  // by a later tier gain
  updateScarves(
    previousSynergies: Map<Synergy, number>,
    updatedSynergies: Map<Synergy, number>
  ): boolean {
    const scarfChange =
      getSynergyTier(updatedSynergies, Synergy.NORMAL) -
      getSynergyTier(previousSynergies, Synergy.NORMAL)
    if (scarfChange > 0) {
      this.gainScarves(scarfChange)
      return false
    }
    if (scarfChange < 0) return this.loseScarves(-scarfChange)
    return false
  }

  // crafts taken by a tier loss come back first, the newest first
  gainScarves(scarvesToGain: number) {
    while (scarvesToGain > 0 && this.stashedScarfCrafts.length > 0) {
      const craft = this.stashedScarfCrafts.at(-1)!
      if (getScarvesUsedBy(craft) > scarvesToGain) {
        // a NULLIFY_BANDANNA owed 1 scarf comes back for a plain one
        if (!this.removeOwnedItem(Item.SILK_SCARF, true).removed) break
        scarvesToGain += 1
      }
      this.stashedScarfCrafts.pop()
      this.items.push(craft)
      this.scarvesItems.push(craft)
      scarvesToGain -= getScarvesUsedBy(craft)
    }
    for (; scarvesToGain > 0; scarvesToGain--) {
      this.items.push(Item.SILK_SCARF)
    }
  }

  // plain scarves go first, then the newest crafts, which are stashed so the
  // tier gives them back. Returns whether a fielded unit lost a synergy item
  loseScarves(scarvesToLose: number): boolean {
    let needsRecomputingSynergiesAgain = false
    while (
      scarvesToLose > 0 &&
      this.removeOwnedItem(Item.SILK_SCARF, true).removed
    ) {
      scarvesToLose--
    }
    while (scarvesToLose > 0 && this.scarvesItems.length > 0) {
      const craft = this.scarvesItems.pop()!
      const { removed, changedSynergies } = this.removeOwnedItem(craft, false)
      // a craft gone by other means, like a trade, is just forgotten
      if (!removed) continue
      if (changedSynergies) needsRecomputingSynergiesAgain = true
      this.stashedScarfCrafts.push(craft)
      if (getScarvesUsedBy(craft) > scarvesToLose) {
        // a NULLIFY_BANDANNA owed for 1 scarf leaves a plain one behind
        this.items.push(Item.SILK_SCARF)
        scarvesToLose = 0
      } else {
        scarvesToLose -= getScarvesUsedBy(craft)
      }
    }
    return needsRecomputingSynergiesAgain
  }

  removeOwnedItem(
    item: Item,
    inventoryFirst: boolean
  ): { removed: boolean; changedSynergies: boolean } {
    if (inventoryFirst && this.items.includes(item)) {
      removeInArray<Item>(this.items, item)
      return { removed: true, changedSynergies: false }
    }
    const holder = schemaValues(this.board).find((pokemon) =>
      pokemon.items.has(item)
    )
    if (holder) {
      holder.removeItem(item, this)
      return {
        removed: true,
        changedSynergies: item in SynergyGivenByItem && !isOnBench(holder)
      }
    }
    if (this.items.includes(item)) {
      removeInArray<Item>(this.items, item)
      return { removed: true, changedSynergies: false }
    }
    return { removed: false, changedSynergies: false }
  }

  updateWeatherRocks() {
    const nbWeatherRocks =
      Math.min(
        MAX_WEATHER_ROCKS,
        getSynergyTier(this.synergies, Synergy.ROCK)
      ) +
      (this.holdsRocksWithMegaSteelix ? MEGA_STEELIX_EXTRA_WEATHER_ROCKS : 0)

    /* CRYSTAL_CLUSTERS: reaching the awakening tier for the first time hands
       over two extra rocks outright, so they join the collected pool rather
       than the tier-capped inventory slice below */
    if (
      this.blessings?.includes(Blessing.CRYSTAL_CLUSTERS) &&
      !this.crystalClustersRocksGranted &&
      getSynergyTier(this.synergies, Synergy.ROCK) >= ROCK_AWAKENING_TIER
    ) {
      this.crystalClustersRocksGranted = true
      for (let i = 0; i < CRYSTAL_CLUSTERS_ROCKS_GRANTED; i++) {
        this.weatherRocks.push(pickRandomIn(WeatherRocks))
      }
    }

    let weatherRockInInventory
    do {
      weatherRockInInventory = this.items.findIndex((item, index) =>
        isIn(WeatherRocks, item)
      )
      if (weatherRockInInventory != -1) {
        this.items.splice(weatherRockInInventory, 1)
      }
    } while (weatherRockInInventory != -1)

    if (nbWeatherRocks > 0) {
      // The rocks you're entitled to hold: the most-recently collected ones, up
      // to the tier cap (and never more than you've actually collected).
      const nbOwned = Math.min(nbWeatherRocks, this.weatherRocks.length)
      const inInventory = this.weatherRocks.slice(-nbOwned)
      // Remove the SPECIFIC rocks currently locked into an awakening charge, by
      // type — they're in use until the Pokémon shatters. Removing by type (not
      // just by count) matters when the collected rocks are mixed: dropping the
      // icy rock must keep your fossil fragments, not trim whichever is last.
      let nbRocksInUse = 0
      schemaValues(this.board).forEach((p) => {
        if (p.awakeningRock !== "") {
          nbRocksInUse++
          const idx = inInventory.indexOf(p.awakeningRock as Item)
          if (idx !== -1) inInventory.splice(idx, 1)
        }
      })
      const inventoryCapacity = Math.max(0, nbOwned - nbRocksInUse)
      inInventory.splice(0, Math.max(0, inInventory.length - inventoryCapacity))
      this.items.push(...inInventory)
    }
  }

  updateTms(
    previousSynergies: Map<Synergy, number>,
    updatedSynergies: Map<Synergy, number>
  ) {
    const previousNbTMs = getSynergyTier(previousSynergies, Synergy.HUMAN)
    const newNbTMs = getSynergyTier(updatedSynergies, Synergy.HUMAN)
    if (previousNbTMs < newNbTMs) {
      // some TMs are gained
      const gainedTMs = this.tms
        .slice(previousNbTMs, newNbTMs)
        .filter((tm) => !this.recycledTMs.has(tm))
      this.items.push(...gainedTMs)
    } else if (newNbTMs < previousNbTMs) {
      // some TMs are lost, we need to remove them from the inventory and from the pokemons that hold them
      const lostTMs = this.tms.slice(newNbTMs, previousNbTMs)
      lostTMs.forEach((tm) => {
        removeInArray(this.items, tm)
        // UNIFORM lets the same TM be taught to several pokemon, so all lose it
        schemaValues(this.board)
          .filter((p) => p.tm === AbilityPerTM[tm])
          .forEach((pokemonWithThisTm) => {
            pokemonWithThisTm.tm = Ability.DEFAULT
            const baseData = getPokemonData(pokemonWithThisTm.name)
            pokemonWithThisTm.skill = baseData.skill
            pokemonWithThisTm.maxPP = baseData.pp
          })
      })
    }
  }

  updateFishingRods() {
    const fishingLevel = getSynergyTier(this.synergies, Synergy.WATER)

    if (this.items.includes(Item.OLD_ROD) && fishingLevel !== 1)
      removeInArray<Item>(this.items, Item.OLD_ROD)
    if (this.items.includes(Item.GOOD_ROD) && fishingLevel !== 2)
      removeInArray<Item>(this.items, Item.GOOD_ROD)
    if (this.items.includes(Item.SUPER_ROD) && fishingLevel !== 3)
      removeInArray<Item>(this.items, Item.SUPER_ROD)

    if (this.items.includes(Item.OLD_ROD) === false && fishingLevel === 1)
      this.items.push(Item.OLD_ROD)
    if (this.items.includes(Item.GOOD_ROD) === false && fishingLevel === 2)
      this.items.push(Item.GOOD_ROD)
    if (this.items.includes(Item.SUPER_ROD) === false && fishingLevel === 3)
      this.items.push(Item.SUPER_ROD)
  }

  updateChefsHats() {
    const gourmetLevel = getSynergyTier(this.synergies, Synergy.GOURMET)
    const newNbHats = [0, 1, 1, 2][gourmetLevel] ?? 0
    const hatHolders = schemaValues(this.board).filter(
      (p) => p.items.has(Item.CHEF_HAT) && !p.truffleCottagePet
    )
    let currentNbHats =
      this.items.filter((item) => item === Item.CHEF_HAT).length +
      hatHolders.length

    do {
      if (newNbHats > currentNbHats) {
        this.items.push(Item.CHEF_HAT)
        currentNbHats++
      } else if (newNbHats < currentNbHats) {
        if (this.items.includes(Item.CHEF_HAT)) {
          removeInArray<Item>(this.items, Item.CHEF_HAT)
          currentNbHats--
        } else {
          hatHolders.at(-1)?.removeItem(Item.CHEF_HAT, this)
          hatHolders.pop()
          currentNbHats--
        }
      }
    } while (newNbHats !== currentNbHats)
  }

  updateGhostIncantations() {
    const ghostLevel = this.synergies.get(Synergy.GHOST) ?? 0
    const unlockedSlots = GHOST_INCANTATION_SLOTS.filter(
      (slot) => ghostLevel >= slot.ghostLevel
    ).length
    for (let index = this.choices.length - 1; index >= 0; index--) {
      const choice = this.choices[index]
      if (choice.type !== "incantation") continue
      if (choice.incantationSlot >= unlockedSlots) {
        this.choices.splice(index, 1)
      } else {
        choice.incantationStrength = getIncantationStrength(
          choice.incantationKind as IncantationKind,
          ghostLevel
        )
      }
    }

    const nextSlot = this.ghostIncantations.length
    const isOffered = this.choices.some(
      (choice) => choice.type === "incantation"
    )
    if (nextSlot >= unlockedSlots || isOffered) return

    const rolled =
      this.rolledIncantationChoice?.incantationSlot === nextSlot
        ? this.rolledIncantationChoice
        : this.rollGhostIncantationChoice(nextSlot, ghostLevel)
    this.rolledIncantationChoice = rolled
    const choice = new PlayerChoice({
      type: "incantation",
      incantation: {
        kind: rolled.incantationKind as IncantationKind,
        slot: nextSlot,
        causes: [...rolled.incantationCauses],
        effects: [...rolled.incantationEffects],
        bonuses: [...rolled.incantationBonuses],
        strength: getIncantationStrength(
          rolled.incantationKind as IncantationKind,
          ghostLevel
        ),
        context: rolled.incantationContext
      }
    })
    if (this.isBot) {
      this.writeGhostIncantation(choice, [
        choice.incantationCauses[0],
        choice.incantationEffects[0],
        choice.incantationBonuses[0] ?? ""
      ])
    } else {
      this.choices.push(choice)
    }
  }

  // a Fated choice rolled before Peekaboo was taken may lack its bench option
  addSpawnGhostToRolledFatedChoice() {
    const rolled = this.rolledIncantationChoice
    if (
      rolled?.incantationKind !== IncantationKind.FATED ||
      rolled.incantationEffects.includes(FatedRitual.SPAWN_GHOST)
    ) {
      return
    }
    rolled.incantationEffects = [
      ...[...rolled.incantationEffects].slice(0, -1),
      FatedRitual.SPAWN_GHOST
    ]
    const offeredIndex = this.choices.findIndex(
      (choice) => choice.type === "incantation"
    )
    if (offeredIndex === -1) return
    // offered again under a new id, which clears what the client had selected
    this.choices.splice(offeredIndex, 1)
    this.updateGhostIncantations()
  }

  rollGhostIncantationChoice(slot: number, ghostLevel: number) {
    const { kind } = GHOST_INCANTATION_SLOTS[slot]
    const [causes, effects, bonuses = []] = INCANTATION_COLUMNS[kind]
    const firstHex = this.ghostIncantations.find(
      (written) => written.kind === IncantationKind.HEXING
    )
    const offeredCauses =
      slot === 1 ? causes.filter((cause) => cause !== firstHex?.cause) : causes
    const offeredEffects =
      slot === 1
        ? effects.filter((effect) => effect !== firstHex?.effect)
        : effects
    const offeredBonuses =
      slot === 1
        ? bonuses.filter((bonus) => bonus !== firstHex?.bonus)
        : bonuses
    const ritualTrigger =
      this.ghostIncantations.find(
        (written) => written.kind === IncantationKind.RITUAL
      )?.cause ?? ""
    const pickedEffects = pickNRandomIn(
      offeredEffects,
      INCANTATION_OPTIONS_SHOWN
    )
    const peekabooGuaranteesSpawnGhost =
      kind === IncantationKind.FATED &&
      this.blessings.includes(Blessing.VANISHING_ACT) &&
      !pickedEffects.includes(FatedRitual.SPAWN_GHOST)
    if (peekabooGuaranteesSpawnGhost) {
      pickedEffects[pickedEffects.length - 1] = FatedRitual.SPAWN_GHOST
    }
    return new PlayerChoice({
      type: "incantation",
      incantation: {
        kind,
        slot,
        causes: pickNRandomIn(offeredCauses, INCANTATION_OPTIONS_SHOWN),
        effects: pickedEffects,
        bonuses: pickNRandomIn(offeredBonuses, INCANTATION_OPTIONS_SHOWN),
        strength: getIncantationStrength(kind, ghostLevel),
        context: kind === IncantationKind.FATED ? ritualTrigger : ""
      }
    })
  }

  writeGhostIncantation(choice: PlayerChoice, selections: string[]) {
    const [cause, effect, bonus] = selections
    const isOffered = (option: string, offered: string[]) =>
      offered.length === 0 ? !option : offered.includes(option)
    if (
      !isOffered(cause, choice.incantationCauses) ||
      !isOffered(effect, choice.incantationEffects) ||
      !isOffered(bonus ?? "", choice.incantationBonuses)
    ) {
      return false
    }
    const incantation: GhostIncantation = {
      kind: choice.incantationKind as IncantationKind,
      cause,
      effect,
      bonus: bonus ?? ""
    }
    this.ghostIncantations.push(incantation)
    this.rolledIncantationChoice = null
    this.ghostIncantationsRef?.written.push(
      encodeGhostIncantation(incantation)
    )
    const choiceIndex = this.choices.findIndex((c) => c.id === choice.id)
    if (choiceIndex >= 0) this.choices.splice(choiceIndex, 1)
    this.updateGhostIncantations()
    return true
  }

  updateFairyWands() {
    const newFairyLevel = getSynergyTier(this.synergies, Synergy.FAIRY)
    const nbWandsByLevel = [0, 1, 2, 3, 4]
    const newNbWands = nbWandsByLevel[newFairyLevel] ?? 0
    /* wands granted by FIND_A_LOST_WAND are permanent, so they must not count
       towards the synergy total or a Fairy drop would strip one back out */
    const blessingWandsHeld = [...this.blessingWands]
    const currentNbWands = this.items.filter((item) => {
      if (!isIn(Wands, item)) return false
      const grantedIndex = blessingWandsHeld.indexOf(item)
      if (grantedIndex >= 0) {
        blessingWandsHeld.splice(grantedIndex, 1)
        return false
      }
      return true
    }).length
    const pendingChoices = this.choices.filter((c) => c.type === "wand")

    /* 4 cases to cover:
    - wands to be given
    - wands to be removed
    - wands choices to be given
    - wands choices to be removed
    */
    if (
      currentNbWands < newNbWands &&
      currentNbWands < this.fairyWands.length
    ) {
      // wands to be given
      const gainedWands = this.fairyWands.slice(currentNbWands, newNbWands)
      this.items.push(...gainedWands)
    }

    if (this.fairyWands.length + pendingChoices.length < newNbWands) {
      // player has to choose between wands
      for (
        let i = this.fairyWands.length + pendingChoices.length;
        i < newNbWands;
        i++
      ) {
        if (i in FAIRY_WANDS_BY_SYNERGY_LEVEL) {
          this.choices.push(
            new PlayerChoice({
              type: "wand",
              items: [...this.fairyWandChoicesRolls[i]]
            })
          )
        }
      }
    }

    if (
      pendingChoices.length > 0 &&
      newNbWands < currentNbWands + pendingChoices.length
    ) {
      // some pending choices need to be cancelled
      const nbChoicesToCancel = max(pendingChoices.length)(
        currentNbWands + pendingChoices.length - newNbWands
      )
      pendingChoices.slice(-nbChoicesToCancel).forEach((choiceToCancel) => {
        this.choices.splice(
          this.choices.findIndex((c) => c.id === choiceToCancel.id),
          1
        )
      })
    }

    if (newNbWands < currentNbWands) {
      // some wands are lost, we need to remove them from the inventory
      const lostWands = this.fairyWands.slice(newNbWands, currentNbWands)
      lostWands.forEach((wand) => {
        removeInArray(this.items, wand)
      })
    }

    /* MYSTOGAN: inlined rather than imported from core/effects/synergies, which
       would pull a combat module into player init */
    if (this.blessingsRef && this.blessings?.includes(Blessing.MYSTOGAN)) {
      const unshownWands: Item[] = []
      for (let tier = 0; tier < newFairyLevel; tier++) {
        const offered = this.fairyWandChoicesRolls[tier]
        const pool = FAIRY_WANDS_BY_SYNERGY_LEVEL[tier]
        if (!offered || !pool) continue
        const unshown = pool.find((wand) => offered.includes(wand) === false)
        if (unshown) unshownWands.push(unshown)
      }
      this.blessingsRef.mystoganWands = new ArraySchema<Item>(...unshownWands)
    }
  }

  updatePillars() {
    const expectedNbPillarsByRank = [0, 0, 0]
    schemaValues(this.board)
      .filter(
        (p) => getPokemonBaseline(p.name) === Pkm.TIMBURR && !isOnBench(p)
      )
      .forEach((p) => {
        expectedNbPillarsByRank[p.stars - 1] +=
          p.name === Pkm.CONKELDURR ? 2 : 1
      })

    for (let rank = 0; rank < 3; rank++) {
      const currentPillars = schemaValues(this.board).filter(
        (p) => p.name === Pillars[rank]
      )
      const nbExpectedPillars = expectedNbPillarsByRank[rank]
      if (currentPillars.length < nbExpectedPillars) {
        const nbPillarsToAdd = nbExpectedPillars - currentPillars.length
        for (let i = 0; i < nbPillarsToAdd; i++) {
          const freeSpace = getFirstAvailablePositionOnBoard(this.board, 1)
          if (freeSpace) {
            const pillar = PokemonFactory.createPokemonFromName(
              Pillars[rank],
              this
            )
            pillar.positionX = freeSpace[0]
            pillar.positionY = freeSpace[1]
            this.board.set(pillar.id, pillar)
          }
        }
      } else if (nbExpectedPillars < currentPillars.length) {
        for (let i = 0; i < currentPillars.length - nbExpectedPillars; i++) {
          this.board.delete(currentPillars[i].id)
        }
      }
    }
  }

  updateBugNest() {
    const hasBugNest = getSynergyTier(this.synergies, Synergy.BUG) >= 4
    let nest = schemaValues(this.board).find((p) => p.name === Pkm.BUG_NEST)
    if (hasBugNest && !nest) {
      const freeSpace = getFirstAvailablePositionOnBoard(this.board, 1)
      if (freeSpace) {
        nest = PokemonFactory.createPokemonFromName(Pkm.BUG_NEST, this)
        nest.positionX = freeSpace[0]
        nest.positionY = freeSpace[1]
        this.board.set(nest.id, nest)
      }
    } else if (nest && !hasBugNest) {
      this.board.delete(nest.id)
    }
  }

  // isInRegion answers "shares a synergy with this map", which only gates
  // regional Pokemon
  canFindPokemonOnMap(pkm: Pkm): boolean {
    return !getPokemonData(pkm).regional || this.canFindRegionalPokemon(pkm)
  }

  /* Single source of truth for "can this player encounter this regional mon".
     Every availability gate must go through this and not raw isInRegion, or a
     mon can end up seeded into the pool but filtered out of the shop roll */
  // pickedBlessings: a Wish being picked, whose effect runs before it joins
  // this.blessings
  canFindRegionalPokemon(
    pkm: Pkm,
    state?: GameState,
    pickedBlessings: Blessing[] = []
  ): boolean {
    if (this.map === "town") return false
    if (new PokemonClasses[pkm](pkm).isInRegion(this.map, state!)) return true
    const blessings = [...this.blessings, ...pickedBlessings]
    if (isHeroFamilyFoundEverywhere(pkm, blessings)) return true
    // the two Shellos have mutually exclusive region gates, so only
    // STAR_CROSSED_SEAS can make both findable at once
    return (
      (pkm === Pkm.SHELLOS_EAST_SEA || pkm === Pkm.SHELLOS_WEST_SEA) &&
      blessings.includes(Blessing.STAR_CROSSED_SEAS)
    )
  }

  applyRegionalSpecialties(previousMap?: string) {
    if (this.map === "town") return
    if (previousMap && previousMap !== "town") {
      const { synergies: previousSynergies } = RegionDetails[previousMap]
      previousSynergies.forEach((synergy) => {
        this.bonusSynergies.set(
          synergy,
          min(0)((this.bonusSynergies.get(synergy) ?? 0) - 1)
        )
      })
    }

    const { synergies, regionalSpeciality } = RegionDetails[this.map]
    synergies.forEach((synergy) => {
      this.bonusSynergies.set(
        synergy,
        (this.bonusSynergies.get(synergy) ?? 0) + 1
      )
    })
    this.updateSynergies()
    if (regionalSpeciality) {
      this.board.forEach((pokemon) => {
        if (pokemon.canEat && !pokemon.dishes.has(regionalSpeciality)) {
          pokemon.dishes.add(regionalSpeciality)
        }
      })
    }
  }

  updateRegionalPool(
    state: GameState,
    mapChanged: boolean,
    previousMap?: string,
    pickedBlessings: Blessing[] = []
  ) {
    if (this.map === "town") {
      resetArraySchema(this.regionalPokemons, [])
      return
    }

    const newRegionalPokemons = PRECOMPUTED_REGIONAL_MONS.filter((p) =>
      this.canFindRegionalPokemon(p, state, pickedBlessings)
    )

    if (mapChanged) {
      state.shop.resetRegionalPool(this)
      newRegionalPokemons.forEach((p) => {
        const isVariant = Object.values(PkmRegionalVariants).some((variants) =>
          variants.includes(p)
        )
        if (getPokemonData(p).stars === 1 && !isVariant) {
          state.shop.addRegionalPokemon(p, this)
        }
      })

      if (this.blessings?.includes(Blessing.REGIONAL_SPECIALTIES)) {
        this.applyRegionalSpecialties(previousMap)
      }

      // Cannot be a ConditionBasedEvolutionRule because it has another CountEvolutionRule for Wormadam
      const burmys = schemaValues(this.board).filter(
        (p) => p.passive === Passive.BURMY
      )
      if (burmys.length > 0 && state.stageLevel >= 20) {
        const cloakTypesByBurmy = new Map<Pkm, Synergy>([
          [Pkm.BURMY_PLANT, Synergy.GRASS],
          [Pkm.BURMY_SANDY, Synergy.GROUND],
          [Pkm.BURMY_TRASH, Synergy.ARTIFICIAL]
        ])
        const cloakTypes = burmys
          .map((burmy) => cloakTypesByBurmy.get(burmy.name))
          .filter((s): s is Synergy => s != null)
        if (
          cloakTypes.some(
            (type) =>
              RegionDetails[this.map]?.synergies.includes(type) === false
          )
        ) {
          const burmyEvolving = burmys[0]
          burmyEvolving.evolutionRule.divergentEvolution = () => Pkm.MOTHIM
          EvolutionManager.evolve(burmyEvolving, this)
        }
      }
    }

    newRegionalPokemons.sort(
      (a, b) => getPokemonData(a).stars - getPokemonData(b).stars
    )

    resetArraySchema(
      this.regionalPokemons,
      newRegionalPokemons.filter((p, index, array) => {
        const pkm = getPokemonData(PkmFamily[p])
        const evolution = pkm.evolution
        const baseVariant = PkmRegionalBaseVariants[p]
        if (baseVariant) {
          const basePkm = getPokemonData(baseVariant)
          if (basePkm.additional) {
            const addpickStages = {
              [Rarity.UNCOMMON]: AdditionalPicksStages[0],
              [Rarity.RARE]: AdditionalPicksStages[1],
              [Rarity.EPIC]: AdditionalPicksStages[2]
            }
            const addPickStage = addpickStages[basePkm.rarity]
            if (
              addPickStage > 0 &&
              (state.stageLevel < addPickStage ||
                state.additionalPokemons.includes(baseVariant) === false)
            ) {
              return false // do not show the regional variant if its base variant is not in additional picks
            }
          }
        }

        return (
          pkm.rarity !== Rarity.UNIQUE && // do not show uniques in regional pokemons
          pkm.rarity !== Rarity.LEGENDARY && // do not show legendaries in regional pokemons
          array.findIndex((p2) => PkmFamily[p] === PkmFamily[p2]) === index && // dedup same family
          !(
            evolution === p ||
            (evolution && getPokemonData(evolution).evolution === p)
          )
        ) // exclude non divergent evos
      })
    )
  }

  onLightChange(hasLightActive: boolean) {
    this.board.forEach((pokemon) => {
      const inSpotlight =
        hasLightActive &&
        ((pokemon.positionX === this.lightX &&
          pokemon.positionY === this.lightY) ||
          pokemon.items.has(Item.SHINY_STONE))

      PassiveEffects[pokemon.passive]?.forEach((effect) => {
        if (effect instanceof OnSpotlightChangeEffect) {
          effect.apply({ pokemon, player: this, inSpotlight })
        }
      })
    })
  }

  registerPlayedPokemons() {
    let legendaryCount = 0
    let count = 0
    this.board.forEach((pokemon) => {
        if (!isOnBench(pokemon) && pokemon.passive !== Passive.INANIMATE && pokemon.passive !== Passive.FIGHTING_SUBSTITUTE) {
        count++
        this.pokemonsPlayed.add(pokemon.name)
        if (pokemon.rarity === Rarity.LEGENDARY) {
          legendaryCount++
        }
      }
    })
    if (legendaryCount >= 3) {
      this.titles.add(Title.LEGEND)
    }
    if (count >= 10) {
      this.titles.add(Title.DECURION)
    }
  }

  checkDerpyTitle() {
    if (
      (this.synergies.get(Synergy.WATER) ?? 0) >= DERPY_WATER_REQUIRED &&
      (this.synergies.get(Synergy.BUG) ?? 0) >= DERPY_BUG_REQUIRED
    ) {
      this.titles.add(Title.DERPY)
    }
  }

  collectMulch(amount: number) {
    this.mulch += amount
    if (this.mulch >= this.mulchCap) {
      this.mulch = this.mulch % this.mulchCap
      const index = MulchStockCaps.indexOf(this.mulchCap)
      this.mulchCap = MulchStockCaps[index + 1] ?? MulchStockCaps.at(-1)
      const richMulchStillNeeded =
        this.flowerPots.reduce(
          (acc, pot) => acc + getRemainingFlowerEvolutions(pot.name),
          0
        ) - this.items.filter((i) => i === Item.RICH_MULCH).length
      this.items.push(
        richMulchStillNeeded <= 0 ? Item.AMAZE_MULCH : Item.RICH_MULCH
      )
    }
  }

  getFinalizedLines(): Set<Pkm> {
    if (this.specialGameRule === SpecialGameRule.FAMILY_OUTING) return new Set() // in family outing mode, do not remove finished lines from shop
    const finals = new Set(
      schemaValues(this.board)
        .filter((pokemon) => pokemon.final)
        .map((pokemon) => getPokemonBaseline(pokemon.name))
    )
    this.pokemonsTrainingInDojo.forEach((pokemonInDojo) => {
      if (pokemonInDojo.pokemon.final) {
        finals.add(getPokemonBaseline(pokemonInDojo.pokemon.name))
      }
    })
    // special case for burmy line because of the exclusive convergent evolution rule
    if (finals.has(Pkm.BURMY_PLANT)) {
      finals.add(Pkm.BURMY_TRASH)
      finals.add(Pkm.BURMY_SANDY)
    }
    if (this.blessings?.includes(Blessing.THE_KNIGHT_AND_THE_PRINCESS)) {
      const { hasGardevoir, hasGallade } = getKnightAndPrincessPair([
        ...schemaValues(this.board),
        ...this.pokemonsTrainingInDojo.map(({ pokemon }) => pokemon)
      ])
      if (!hasGardevoir || !hasGallade) finals.delete(Pkm.RALTS)
    }
    return finals
  }

  completeMissionOrder(missionOrder: MissionOrder) {
    removeInArray<Item>(this.items, missionOrder)
    this.spawnWanderingPokemon({
      shiny: false,
      pkm: Pkm.CHATOT,
      type: WandererType.DIALOG,
      behavior: WandererBehavior.SPECTATE
    })
    setTimeout(() => {
      this.addMoney(30, true, null)
    }, 7000)
  }

  chargeCellBattery(amount: number) {
    this.cellBattery += amount
    if (this.cellBattery >= 100) {
      this.items.push(Item.CELL_BATTERY)
      this.cellBattery %= 100
    }
  }

  updateGameStats(state: GameState) {
    const simulation = state.simulations.get(this.simulationId)
    if (!simulation) return
    const team = simulation.entities.filter((e) => e.team === this.team)

    this.gameStats.maxAP = Math.max(
      this.gameStats.maxAP,
      ...team.flatMap((e) => e.ap)
    )
    this.gameStats.maxAttack = Math.max(
      this.gameStats.maxAttack,
      ...team.flatMap((e) => e.atk)
    )
    this.gameStats.maxDefense = Math.max(
      this.gameStats.maxDefense,
      ...team.flatMap((e) => e.def)
    )
    this.gameStats.maxSpecialDefense = Math.max(
      this.gameStats.maxSpecialDefense,
      ...team.flatMap((e) => e.speDef)
    )
    this.gameStats.maxHP = Math.max(
      this.gameStats.maxHP,
      ...team.flatMap((e) => e.hp)
    )
    this.gameStats.maxSpeed = Math.max(
      this.gameStats.maxSpeed,
      ...team.flatMap((e) => e.speed)
    )

    const dps = simulation.getDpsMeter(this.id)
    if (dps) {
      // These records track each Pokémon's personal best (most damage or
      // healing done by a single unit). Leave the synthetic effect rows
      // (Tidal Wave, Curse) out of it: they're team-wide totals, not real
      // Pokémon, so they shouldn't set one of these "best single unit" records.
      const dpsList = schemaValues(dps).filter(
        (d) => !SYNTHETIC_DPS_IDS.has(d.id)
      )
      this.gameStats.maxHeal = Math.max(
        this.gameStats.maxHeal,
        ...dpsList.map((d) => d.heal)
      )
      this.gameStats.maxShield = Math.max(
        this.gameStats.maxShield,
        ...dpsList.map((d) => d.shield)
      )
      this.gameStats.maxPhysicalDamage = Math.max(
        this.gameStats.maxPhysicalDamage,
        ...dpsList.map((d) => d.physicalDamage)
      )
      this.gameStats.maxSpecialDamage = Math.max(
        this.gameStats.maxSpecialDamage,
        ...dpsList.map((d) => d.specialDamage)
      )
      this.gameStats.maxTrueDamage = Math.max(
        this.gameStats.maxTrueDamage,
        ...dpsList.map((d) => d.trueDamage)
      )
    }

    if (this.history.at(-1)?.result === BattleResult.WIN) {
      this.gameStats.maxWinStreak = Math.max(
        this.gameStats.maxWinStreak,
        this.streak
      )
    }
  }

  spawnWanderingPokemon({
    pkm,
    type,
    behavior,
    data,
    delay = 0,
    shiny = chance(0.01)
  }: {
    pkm: Pkm
    type: WandererType
    behavior: WandererBehavior
    data?: string
    delay?: number
    shiny?: boolean
  }): Wanderer {
    const id = crypto.randomUUID()
    const wanderer = new Wanderer({
      id,
      pkm,
      type,
      behavior,
      data,
      shiny
    })
    setTimeout(() => {
      this.wanderers.set(id, wanderer)
    }, delay)
    return wanderer
  }
}

function getScarvesUsedBy(craft: Item): number {
  return craft === Item.NULLIFY_BANDANNA ? 2 : 1
}

function pickRandomTMs() {
  const bronzeTM = pickRandomIn(TMsBronze)
  const silverTM = pickRandomIn(TMsSilver)
  const goldTM = pickRandomIn(TMsGold)
  return [bronzeTM, silverTM, goldTM]
}

function initBuriedItems() {
  const buriedItems: (Item | null)[] = new Array(24).fill(null)

  // 3 synergy gems
  for (let i = 0; i < 3; i++) {
    buriedItems[i] = pickRandomIn(SynergyGemsBuried)
  }

  // 4 trash (Trash, Leftovers, Coin, Nugget, Fossil Stone)
  for (let i = 3; i < 7; i++) {
    buriedItems[i] = pickRandomIn([
      Item.TRASH,
      Item.LEFTOVERS,
      Item.COIN,
      Item.NUGGET,
      Item.FOSSIL_STONE,
      Item.CELL_BATTERY
    ])
  }

  // 1 precious (tool, treasure box, big nugget)
  buriedItems[7] = chance(1 / 2)
    ? pickRandomIn(ToolsBuried)
    : pickRandomIn([Item.TREASURE_BOX, Item.BIG_NUGGET])

  shuffleArray(buriedItems)
  return buriedItems
}

function initFlowerPots(player: Player) {
  return [
    Pkm.HOPPIP,
    Pkm.BELLSPROUT,
    Pkm.CHIKORITA,
    Pkm.ODDISH,
    Pkm.BELLOSSOM
  ].map((pkm) => {
    const pokemon = PokemonFactory.createPokemonFromName(pkm, player)
    pokemon.action = PokemonActionState.SLEEP
    return pokemon
  })
}
