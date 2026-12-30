import type { ArraySchema, MapSchema, SetSchema } from "@colyseus/schema"
import type { GuildBounty } from "../config/game/guild"
import type { ScribbleShapeType } from "../config/game/scribble-shapes"
import type { ScribbleShape } from "../models/colyseus-models/scribble-shape"
import type { Blessing } from "./enum/Blessing"
import type { Board } from "../core/board"
import type Dps from "../core/dps"
import type { Effect as EffectClass } from "../core/effects/effect"
import type Count from "../models/colyseus-models/count"
import type ExperienceManager from "../models/colyseus-models/experience-manager"
import type { IPokemonRecord } from "../models/colyseus-models/game-record"
import type HistoryItem from "../models/colyseus-models/history-item"
import type Player from "../models/colyseus-models/player"
import type { PlayerChoice } from "../models/colyseus-models/player-choice"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { PokemonCustoms } from "../models/colyseus-models/pokemon-customs"
import type Status from "../models/colyseus-models/status"
import type Synergies from "../models/colyseus-models/synergies"
import type { Effects } from "../models/effects"
import type GameRoom from "../rooms/game-room"
import type { AttackSprite } from "./Animation"
import type { EvolutionRule } from "./EvolutionRules"
import type { Ability } from "./enum/Ability"
import type { ArmoryOptions } from "./enum/ArmoryOptions"
import type { Awakening } from "./enum/Awakening"
import type { DungeonPMDO } from "./enum/Dungeon"
import type { EffectEnum } from "./enum/Effect"
import type { SpecialGameRule } from "./enum/SpecialGameRule"
import type { Emotion } from "./enum/Emotion"
import type { FlowerPot } from "./enum/FlowerPot"
import type {
  GameMode,
  Orientation,
  PokemonActionState,
  Rarity,
  Stat,
  Team
} from "./enum/Game"
import type { Item } from "./enum/Item"
import type { Passive } from "./enum/Passive"
import type { Pkm } from "./enum/Pokemon"
import type { Synergy } from "./enum/Synergy"
import type { Weather } from "./enum/Weather"
import type { GameStats } from "./interfaces/GameStats"

export * from "./enum/Emotion"
export * from "./enum/FlowerPot"
export * from "./enum/Item"

export const CDN_URL =
  "https://raw.githubusercontent.com/keldaanCommunity/SpriteCollab/master"

export type PkmCustom = { shiny?: boolean; emotion?: Emotion }
export interface PkmWithCustom extends PkmCustom {
  name: Pkm
  seasonPortraitId?: string
}

export enum Role {
  ADMIN = "ADMIN",
  MODERATOR = "MODERATOR",
  ORGANIZER = "ORGANIZER",
  BASIC = "BASIC",
  BOT = "BOT",
  BOT_MANAGER = "BOT_MANAGER"
}

export enum Transfer {
  DRAG_DROP = "DRAG_DROP",
  DRAG_DROP_COMBINE = "DRAG_DROP_COMBINE",
  DRAG_DROP_ITEM = "DRAG_DROP_ITEM",
  SWITCH_BENCH_AND_BOARD = "SWITCH_BENCH_AND_BOARD",
  SELL_POKEMON = "SELL_POKEMON",
  REMOVE_FROM_SHOP = "REMOVE_FROM_SHOP",
  NEW_MESSAGE = "NEW_MESSAGE",
  CHANGE_NAME = "CHANGE_NAME",
  CHANGE_AVATAR = "CHANGE_AVATAR",
  ADD_BOT = "ADD_BOT",
  REMOVE_BOT = "REMOVE_BOT",
  TOGGLE_READY = "TOGGLE_READY",
  CHANGE_SCRIBBLE_EXTENDED = "CHANGE_SCRIBBLE_EXTENDED",
  CHANGE_BLESSINGS_ENABLED = "CHANGE_BLESSINGS_ENABLED",
  CHANGE_WHIMSY = "CHANGE_WHIMSY",
  CHANGE_GAME_MODIFICATION = "CHANGE_GAME_MODIFICATION",
  CHANGE_BLESSINGS_UNDER_TEST = "CHANGE_BLESSINGS_UNDER_TEST",
  REFRESH = "REFRESH",
  SPECTATE = "SPECTATE",
  LOCK = "LOCK",
  LEVEL_UP = "LEVEL_UP",
  SHOP = "SHOP",
  COOK = "COOK",
  MOUNTAIN_EGG_FEAST = "MOUNTAIN_EGG_FEAST",
  MOTHER_YARN_WOVEN = "MOTHER_YARN_WOVEN",
  DIG = "DIG",
  TIDE_WAVE_TREASURE = "TIDE_WAVE_TREASURE",
  GAME_START = "GAME_START",
  GAME_START_REQUEST = "GAME_START_REQUEST",
  GAME_END = "GAME_END",
  CHANGE_ROOM_NAME = "CHANGE_ROOM_NAME",
  CHANGE_ROOM_PASSWORD = "CHANGE_ROOM_PASSWORD",
  CHANGE_SPECIAL_RULE = "CHANGE_SPECIAL_RULE",
  USER = "USER",
  DRAG_DROP_CANCEL = "DRAG_DROP_CANCEL",
  SHOW_EMOTE = "SHOW_EMOTE",
  PARTNER_CHAT_AVAILABLE = "PARTNER_CHAT_AVAILABLE",
  PARTNER_CHAT_HISTORY = "PARTNER_CHAT_HISTORY",
  DOUBLE_UP_VICTORY = "DOUBLE_UP_VICTORY",
  DAILY_DUEL_VICTORY = "DAILY_DUEL_VICTORY",
  FINALE_REQUEST = "FINALE_REQUEST",
  FINALE_DECLINE = "FINALE_DECLINE",
  FINALE_PROPOSAL = "FINALE_PROPOSAL",
  FINALE_DECLINED = "FINALE_DECLINED",
  FINALE_START = "FINALE_START",
  FINALE_END = "FINALE_END",
  MOVE_AVATAR = "MOVE_AVATAR",
  RESET_AVATAR = "RESET_AVATAR",
  EQUIP_AVATAR_COSMETIC = "EQUIP_AVATAR_COSMETIC",
  FINAL_RANK = "FINAL_RANK",
  DOUBLE_UP_REINFORCEMENT_SENT = "DOUBLE_UP_REINFORCEMENT_SENT",
  DOUBLE_UP_REINFORCEMENT_PORTAL = "DOUBLE_UP_REINFORCEMENT_PORTAL",
  SPEAKER_REQUEST = "SPEAKER_REQUEST",
  SEARCH_BY_ID = "SEARCH_BY_ID",
  SET_TITLE = "SET_TITLE",
  REMOVE_MESSAGE = "REMOVE_MESSAGE",
  NEW_TOURNAMENT = "NEW_TOURNAMENT",
  DELETE_TOURNAMENT = "DELETE_TOURNAMENT",
  REMAKE_TOURNAMENT_LOBBY = "REMAKE_TOURNAMENT_LOBBY",
  PARTICIPATE_TOURNAMENT = "PARTICIPATE_TOURNAMENT",
  REGISTER_TOURNAMENT_TEAMS = "REGISTER_TOURNAMENT_TEAMS",
  START_TOURNAMENT = "START_TOURNAMENT",
  KICK_TOURNAMENT_PARTICIPANT = "KICK_TOURNAMENT_PARTICIPANT",
  TOURNAMENT_PARTNER = "TOURNAMENT_PARTNER",
  ADD_TOURNAMENT_TEST_PLAYERS = "ADD_TOURNAMENT_TEST_PLAYERS",
  SIMULATE_TOURNAMENT_ROUND = "SIMULATE_TOURNAMENT_ROUND",
  REPLACE_TOURNAMENT_PLAYER = "REPLACE_TOURNAMENT_PLAYER",
  START_TOURNAMENT_LOBBY = "START_TOURNAMENT_LOBBY",
  RENAME_TOURNAMENT = "RENAME_TOURNAMENT",
  GIVE_BOOSTER = "GIVE_BOOSTER",
  GIVE_PARTY_INVITATION = "GIVE_PARTY_INVITATION",
  SET_ROLE = "SET_ROLE",
  GIVE_TITLE = "GIVE_TITLE",
  SET_DOUBLE_UP_CHAMPION = "SET_DOUBLE_UP_CHAMPION",
  SET_SMEARGLE_SCRIBBLE_CHAMPION = "SET_SMEARGLE_SCRIBBLE_CHAMPION",
  SET_EVENT_NPC = "SET_EVENT_NPC",
  CHOICE = "CHOICE",
  REROLL_CHOICE = "REROLL_CHOICE",
  SELECT_SEED = "SELECT_SEED",
  KICK = "KICK",
  DELETE_ROOM = "DELETE_ROOM",
  BAN = "BAN",
  ALERT = "ALERT",
  POKEMON_DAMAGE = "POKEMON_DAMAGE",
  POKEMON_HEAL = "POKEMON_HEAL",
  DISPLAY_TEXT = "DISPLAY_TEXT",
  WANDERER = "WANDERER",
  WANDERER_CLICKED = "WANDERER_CLICKED",
  UNOWN_DUPLICATE_TICKETS = "UNOWN_DUPLICATE_TICKETS",
  VECTOR = "VECTOR",
  GUILD_BOUNTY = "GUILD_BOUNTY",
  LOADING_PROGRESS = "LOADING_PROGRESS",
  LOADING_COMPLETE = "LOADING_COMPLETE",
  PLAYER_INCOME = "PLAYER_INCOME",
  PLAYER_DAMAGE = "PLAYER_DAMAGE",
  ROOMS = "ROOMS",
  REQUEST_ROOM = "REQUEST_ROOM",
  ADD_ROOM = "ADD_ROOM",
  REMOVE_ROOM = "REMOVE_ROOM",
  UNBAN = "UNBAN",
  BOARD_EVENT = "BOARD_EVENT",
  CLEAR_BOARD_EVENT = "CLEAR_BOARD_EVENT",
  CLEAR_BOARD = "CLEAR_BOARD",
  SIMULATION_STOP = "SIMULATION_STOP",
  ABILITY = "ABILITY",
  SELECT_LANGUAGE = "SELECT_LANGUAGE",
  USER_PROFILE = "USER_PROFILE",
  PICK_BERRY = "PICK_BERRY",
  CHOP_BERRY_TREE = "CHOP_BERRY_TREE",
  REMOVE_FLOWER_POT_ITEMS = "REMOVE_FLOWER_POT_ITEMS",
  SWITCH_TRAINING_BAG = "SWITCH_TRAINING_BAG",
  SET_SCRIBBLE_PAINTING = "SET_SCRIBBLE_PAINTING",
  RESTORE_FOSSIL = "RESTORE_FOSSIL",
  CLAIM_PRISMATIC_QUEST = "CLAIM_PRISMATIC_QUEST",
  WRITE_INCANTATION = "WRITE_INCANTATION",
  PRELOAD_MAPS = "PRELOAD_MAPS",
  NPC_DIALOG = "NPC_DIALOG",
  DELETE_ACCOUNT = "DELETE_ACCOUNT",
  MAINTENANCE = "MAINTENANCE",
  RECONNECT_PROMPT = "RECONNECT_PROMPT",
  OVERWRITE_BOARD = "OVERWRITE_BOARD",
  NOTIFICATIONS = "NOTIFICATIONS",
  NOTIFICATION_SEEN = "NOTIFICATION_SEEN",
  CANCEL_TRADE_OFFER = "CANCEL_TRADE_OFFER",
  TRADE_OFFER_ACCEPTED = "TRADE_OFFER_ACCEPTED",
  SELECT_PARTNER = "SELECT_PARTNER",
  ARMORY_GIFT = "ARMORY_GIFT",
  DEV = "DEV",
  TEST_LAB = "TEST_LAB",
  BLESSING_SONG = "BLESSING_SONG",
  GALE_WINGS_COLLECT = "GALE_WINGS_COLLECT",
  BLESSING_REFUSED = "BLESSING_REFUSED",
  GOLDEN_FLIP_TOSS = "GOLDEN_FLIP_TOSS",
  GOLDEN_FLIP_RESULT = "GOLDEN_FLIP_RESULT",
  SPINDA_CASINO_PULLS = "SPINDA_CASINO_PULLS",
  GUIDE_ACK = "GUIDE_ACK",
  GUIDE_PROTECTED_UNIT = "GUIDE_PROTECTED_UNIT",
  GUIDE_WRONG_TARGET = "GUIDE_WRONG_TARGET",
  GUIDE_WRONG_CRAFT = "GUIDE_WRONG_CRAFT",
  GUIDE_WRONG_ITEM = "GUIDE_WRONG_ITEM"
}

export enum ReadWriteMode {
  WRITE = "WRITE",
  ERASE = "ERASE"
}

export interface ICreditName {
  contact: string
  discord: string
  name: string
}

export interface IChatV2 {
  id: string
  payload: string
  authorId: string
  author: string
  avatar: string
  time: number
}

export interface IClient {
  auth?: {
    uid: string
  }
}

export interface IDragDropMessage {
  x: number
  y: number
  id: string
}

export interface IDragDropItemMessage {
  zone: string
  index: number
  id: Item
}

export interface IDragDropCombineMessage {
  itemA: Item
  itemB: Item
}

export interface ISimplePlayer {
  games: number
  name: string
  id: string
  rank: number
  avatar: string
  title: Title | ""
  role: Role
  pokemons: IPokemonRecord[] | ArraySchema<IPokemonRecord>
  synergies:
    | Array<{ name: Synergy; value: number }>
    | ArraySchema<{ name: Synergy; value: number }>
}

export interface IAfterGamePlayer extends ISimplePlayer {
  gameStats: GameStats
  wishes: Blessing[] | ArraySchema<Blessing>
  bundles: ArmoryOptions[] | ArraySchema<ArmoryOptions>
}

export interface IGameHistorySimplePlayer extends ISimplePlayer {
  pokemons: IGameHistoryPokemonRecord[]
}

export interface IGameHistoryPokemonRecord extends IPokemonRecord {
  inventory: Item[]
}

export interface IPokemonAvatar {
  id: string
  name: Pkm
  shiny: boolean
  cosmetic: import("./enum/AvatarCosmetic").AvatarCosmeticId
  x: number
  y: number
  action: PokemonActionState
  orientation: Orientation
  portalId: string
  itemId: string
}

export interface IFloatingItem {
  id: string
  name: Item
  x: number
  y: number
  pkm: Pkm
}

export interface IPortal {
  id: string
  x: number
  y: number
}

export interface ISynergySymbol {
  id: string
  x: number
  y: number
  synergy: Synergy
  portalId: string
}

export interface IPlayer {
  id: string
  name: string
  avatar: string
  board: MapSchema<Pokemon>
  shop: ArraySchema<Pkm>
  shopJuggernautStats: ArraySchema<string>
  bazaarSlots: ArraySchema<string>
  firstPartner: Pkm | undefined
  simulationId: string
  team: Team
  experienceManager: ExperienceManager
  synergies: Synergies
  // undecorated server-side mirror; undefined on the client
  blessings?: Blessing[]
  money: number
  life: number
  shopLocked: boolean
  shopFreeRolls: number
  streak: number
  interest: number
  doubleUpPartnerId: string
  doubleUpTeamId: string
  doubleUpEliminationRound: number
  doubleUpGifts: ArraySchema<ArmoryOptions>
  opponentId: string
  opponentName: string
  opponentAvatar: string
  opponentTitle: Title | "WILD" | "TEACHER" | ""
  boardSize: number
  items: ArraySchema<Item>
  scarvesItems: ArraySchema<Item>
  fairyWands: ArraySchema<Item>
  rank: number
  alive: boolean
  history: ArraySchema<HistoryItem>
  pokemonCustoms: PokemonCustoms
  title: Title | ""
  role: Role
  choices: ArraySchema<PlayerChoice>
  loadingProgress: number
  berryTreesStages: number[]
  flowerPots: Pokemon[]
  flowerPotsSpawnOrder: FlowerPot[]
  mulch: number
  mulchCap: number
  effects: Effects
  isBot: boolean
  map: DungeonPMDO | "town"
  regionalPokemons: ArraySchema<Pkm>
  commonRegionalPool: Pkm[]
  uncommonRegionalPool: Pkm[]
  rareRegionalPool: Pkm[]
  epicRegionalPool: Pkm[]
  ultraRegionalPool: Pkm[]
  ghost: boolean
  eggChance: number
  cellBattery: number
  lightX: number
  lightY: number
  titles: Set<Title>
  regions: DungeonPMDO[]
  gameStats: GameStats
  groundHoles: number[]
  scribbleShapesCollected: ArraySchema<ScribbleShapeType>
  scribbleShapes: ArraySchema<ScribbleShape>
}

export interface IPokemon {
  id: string
  name: Pkm
  types: SetSchema<Synergy>
  rarity: Rarity
  index: string
  evolution: Pkm
  evolutions: Pkm[]
  evolutionRule: EvolutionRule
  positionX: number
  positionY: number
  speed: number
  def: number
  speDef: number
  atk: number
  hp: number
  maxHP: number
  shield: number
  range: number
  stars: number
  pp: number
  maxPP: number
  luck: number
  ap: number
  critChance: number
  critPower: number
  stacks: number
  stacksRequired: number
  skill: Ability
  tm: Ability
  passive: Passive
  passive2: Passive
  items: SetSchema<Item>
  dishes: SetSchema<Item>
  shiny: boolean
  emotion: Emotion
  additional: boolean
  unlockable: boolean
  regional: boolean
  action: PokemonActionState
  canBePlaced: boolean
  canBeCloned: boolean
  canHoldItems: boolean
  canEat: boolean
  deathCount: number
  killCount: number
  readonly hasEvolution: boolean
  readonly final: boolean
  supercharged: boolean
  aura: boolean
  ignited: boolean
  ignitionShard: Item | ""
  ignitionCooldown: number
  awakening: Awakening
  awakeningRock: string
  awakeningCharge: number
  boosterEnergyCount: number
  juggernautStat: string
  manifestationLocked: boolean
  festivePicnicDish: Item | null
  supportiveSoul: boolean
  wildCardLeader: boolean
  truffleCottagePet: boolean
  chosenOne: boolean
  trashToTreasureRounds: number
  honeyExplorationFriend: boolean
  sellsForFree: boolean
}

export interface IExperienceManager {
  level: number
  experience: number
  expNeeded: number
  maxLevel: number
}

export interface ISimulation {
  room: GameRoom
  board: Board
  id: string
  weather: Weather
  bluePlayer: IPlayer | undefined
  redPlayer: IPlayer | undefined
  blueEffects: Set<EffectEnum>
  redEffects: Set<EffectEnum>
  blueTeam: MapSchema<IPokemonEntity>
  redTeam: MapSchema<IPokemonEntity>
  blueDpsMeter: MapSchema<Dps>
  redDpsMeter: MapSchema<Dps>
  bluePlayerId: string
  redPlayerId: string
  bluePartnerPlayerId: string
  broadcastToSpectators(transfer: Transfer, data: any): void
}

export interface ISimulationCommand {
  delay: number
  executed: boolean
  update(dt: number): void
  execute(): void
}

export const DPS_TIDAL_WAVE_ID = "tidal-wave"
export const DPS_CURSE_ID = "curse"
export const DPS_SANDSTORM_ID = "sandstorm"
export const DPS_STORM_ID = "storm"
export const DPS_SPIKES_ID = "spikes"
export const DPS_STEALTH_ROCKS_ID = "stealth-rocks"
export const DPS_HAIL_ID = "hail"
export const DPS_EMBER_ID = "ember"
export const DPS_POISON_GAS_ID = "poison-gas"
export const DPS_TOXIC_SPIKES_ID = "toxic-spikes"
export const DPS_METEOR_SHOWER_ID = "meteor-shower"
export const DPS_UNISON_ID = "unison"
// the Unown dies as part of its own cast, so its shield needs a row that outlives it
export const DPS_LANGUAGE_BARRIER_ID = "language-barrier"

// Synthetic Battle-Stats rows that aggregate a board effect's damage/heal across
// a whole team, rather than belonging to a single Pokémon. They must be kept out
// of per-unit records and only shown on the tabs where they carry real numbers.
export const SYNTHETIC_DPS_IDS: ReadonlySet<string> = new Set([
  DPS_TIDAL_WAVE_ID,
  DPS_CURSE_ID,
  DPS_SANDSTORM_ID,
  DPS_STORM_ID,
  DPS_SPIKES_ID,
  DPS_STEALTH_ROCKS_ID,
  DPS_HAIL_ID,
  DPS_EMBER_ID,
  DPS_POISON_GAS_ID,
  DPS_TOXIC_SPIKES_ID,
  DPS_METEOR_SHOWER_ID,
  DPS_UNISON_ID,
  DPS_LANGUAGE_BARRIER_ID
])

export interface IDps {
  update(
    physicalDamage: number,
    specialDamage: number,
    trueDamage: number,
    physicalDamageReduced: number,
    specialDamageReduced: number,
    shieldDamageTaken: number,
    heal: number,
    shield: number
  )
  id: string
  name: string
  physicalDamage: number
  specialDamage: number
  trueDamage: number
  physicalDamageReduced: number
  specialDamageReduced: number
  shieldDamageTaken: number
  heal: number
  shield: number
}

export interface IPokemonEntity {
  simulation: ISimulation
  refToBoardPokemon: IPokemon
  get player(): IPlayer | undefined
  broadcastAbility(options: any): void
  applyStat(stat: Stat, value: number): void
  addAbilityPower(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addLuck(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addPP(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ): void
  addAttack(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addSpeed(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addMaxHP(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addShield(
    value: number,
    caster: IPokemonEntity,
    apBoost: number,
    crit: boolean
  ): void
  addDefense(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addSpecialDefense(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean,
    permanent?: boolean
  ): void
  addCritChance(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean
  ): void
  addCritPower(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean
  ): void
  addDodgeChance(
    value: number,
    caster: IPokemonEntity | "environment",
    apBoost: number,
    crit: boolean
  ): void
  addItem(item: Item, permanent?: boolean): void
  removeItem(item: Item, permanent?: boolean): boolean
  update(dt: number, board: Board, player: Player | undefined): void
  skydiveTo(x: number, y: number, board: Board): void
  toIdleState(): void
  toMovingState(): void
  isTargettableBy(
    attacker: IPokemonEntity,
    targetEnemies?: boolean,
    targetAllies?: boolean
  ): boolean
  setTarget(target: IPokemonEntity | null): void
  physicalDamage: number
  specialDamage: number
  trueDamage: number
  physicalDamageReduced: number
  specialDamageReduced: number
  shieldDamageTaken: number
  shieldDone: number
  positionX: number
  positionY: number
  action: PokemonActionState
  index: string
  id: string
  orientation: Orientation
  critChance: number
  maxHP: number
  pp: number
  maxPP: number
  atk: number
  def: number
  speDef: number
  luck: number
  baseTeam: Team
  baseAtk: number
  baseDef: number
  baseSpeDef: number
  baseSpeed: number
  speedBaseInUse: number
  hp: number
  shield: number
  team: number
  range: number
  speed: number
  targetX: number
  targetY: number
  targetEntityId: string
  rarity: Rarity
  name: Pkm
  effects: SetSchema<EffectEnum>
  items: SetSchema<Item>
  types: SetSchema<Synergy>
  stars: number
  skill: Ability
  tm: Ability
  passive: Passive
  passive2: Passive
  awakening: Awakening
  status: Status
  count: Count
  critPower: number
  ap: number
  healDone: number
  shiny: boolean
  emotion: Emotion
  stacks: number
  stacksRequired: number
  ignited: boolean
  ignitionShard: Item | ""
  icyReflectionCharge: number
  centerStageSpotlight: boolean
  combatBlessingTimer: number
  focusPunchCharge: number
  trueDamageMarkTimer: number
  lodgedFangs: number
  guildBountyAura: GuildBounty | ""
  isSpawn: boolean
  hydratedCellsPPPerSecond: number
  commands: ISimulationCommand[]
  effectsSet: Set<EffectClass>
  inSpotlight: boolean
  isBlessedHero: boolean
  isChosenOne: boolean
  isWildCardLeader: boolean
  ridesSurfboard: boolean
  isOnCriticalPath: boolean
  stoneSaddleRiderIndex: string
  hasFallenBelowHalfHp: boolean
}

export interface IStatus {
  burn: boolean
  fear: boolean
  silence: boolean
  fatigue: boolean
  poisonStacks: number
  freeze: boolean
  protect: boolean
  sleep: boolean
  confusion: boolean
  wound: boolean
  resurrection: boolean
  resurrecting: boolean
  paralysis: boolean
  pokerus: boolean
  locked: boolean
  possessed: boolean
  blinded: boolean
  armorReduction: boolean
  runeProtect: boolean
  electricField: boolean
  psychicField: boolean
  grassField: boolean
  fairyField: boolean
}

export interface ICount {
  crit: number
  ult: number
  fieldCount: number
  fairyCritCount: number
  attackCount: number
  fightingBlockCount: number
  dodgeCount: number
  starDustCount: number
  tripleAttackCount: number
  staticHolderCount: number
  muscleBandCount: number
  machRibbonCount: number
  spellBlockedCount: number
  manaBurnCount: number
  moneyCount: number
}

export interface IPreparationMetadata {
  name: string
  ownerName: string
  passwordProtected: boolean
  type: "preparation"
  gameStartedAt: string | null
  gameMode: GameMode
  whitelist: string[]
  blacklist: string[]
  playersInfo: string[]
  tournamentId: string | null
  bracketId: string | null
  scribbleExtended: boolean
  whimsy: boolean
  blessingsEnabled: boolean
  specialGameRule: SpecialGameRule | null
  dailyDuel: boolean
  tournamentFinal?: boolean
  // when the lobby starts by itself, so staff can show a countdown
  autoStartAt: string | null
}

export interface IGameMetadata {
  name: string
  ownerName: string
  gameMode: GameMode
  whimsy: boolean
  blessingsEnabled: boolean
  specialGameRule: SpecialGameRule | null
  dailyDuel: boolean
  playerIds: string[]
  playersInfo: string[]
  stageLevel: number
  type: "game"
  tournamentId: string | null
  bracketId: string | null
}

export interface ISuggestionUser {
  name: string
  level: number
  id: string
  avatar: string
  banned?: boolean
}

export enum Title {
  NOVICE = "NOVICE",
  ROOKIE = "ROOKIE",
  AMATEUR = "AMATEUR",
  VETERAN = "VETERAN",
  PRO = "PRO",
  EXPERT = "EXPERT",
  ELITE = "ELITE",
  MASTER = "MASTER",
  GRAND_MASTER = "GRAND_MASTER",
  BIRD_KEEPER = "BIRD_KEEPER",
  BLACK_BELT = "BLACK_BELT",
  BUG_MANIAC = "BUG_MANIAC",
  CUTE_MANIAC = "CUTE_MANIAC",
  DELINQUENT = "DELINQUENT",
  DRAGON_TAMER = "DRAGON_TAMER",
  FIREFIGHTER = "FIREFIGHTER",
  TEAM_ROCKET_GRUNT = "TEAM_ROCKET_GRUNT",
  HIKER = "HIKER",
  LONE_WOLF = "LONE_WOLF",
  KINDLER = "KINDLER",
  GARDENER = "GARDENER",
  MUSEUM_DIRECTOR = "MUSEUM_DIRECTOR",
  ENGINEER = "ENGINEER",
  TELEKINESIST = "TELEKINESIST",
  ELECTRICIAN = "ELECTRICIAN",
  GEOLOGIST = "GEOLOGIST",
  MYTH_TRAINER = "MYTH_TRAINER",
  SURFER = "SURFER",
  POKEMON_RANGER = "POKEMON_RANGER",
  CAMPER = "CAMPER",
  RIVAL = "RIVAL",
  SKIER = "SKIER",
  POKEFAN = "POKEFAN",
  HEX_MANIAC = "HEX_MANIAC",
  SHADY = "SHADY",
  MUSICIAN = "MUSICIAN",
  BABYSITTER = "BABYSITTER",
  ALCHEMIST = "ALCHEMIST",
  BERSERKER = "BERSERKER",
  BLOB = "BLOB",
  CHEF = "CHEF",
  HARLEQUIN = "HARLEQUIN",
  TACTICIAN = "TACTICIAN",
  STRATEGIST = "STRATEGIST",
  NURSE = "NURSE",
  GARDIAN = "GARDIAN",
  COLLECTOR = "COLLECTOR",
  DUKE = "DUKE",
  DUCHESS = "DUCHESS",
  CHAMPION = "CHAMPION",
  ELITE_FOUR_MEMBER = "ELITE_FOUR_MEMBER",
  GYM_LEADER = "GYM_LEADER",
  GYM_CHALLENGER = "GYM_CHALLENGER",
  GYM_TRAINER = "GYM_TRAINER",
  ACE_TRAINER = "ACE_TRAINER",
  TYRANT = "TYRANT",
  SURVIVOR = "SURVIVOR",
  GAMBLER = "GAMBLER",
  NATURAL = "NATURAL",
  BOT_BUILDER = "BOT_BUILDER",
  SHINY_SEEKER = "SHINY_SEEKER",
  ARCHEOLOGIST = "ARCHEOLOGIST",
  PRIMAL = "PRIMAL",
  DENTIST = "DENTIST",
  FISHERMAN = "FISHERMAN",
  MOLE = "MOLE",
  BLOSSOMED = "BLOSSOMED",
  SIREN = "SIREN",
  FEARSOME = "FEARSOME",
  GOLDEN = "GOLDEN",
  LUCKY = "LUCKY",
  GIANT = "GIANT",
  DECURION = "DECURION",
  LEGEND = "LEGEND",
  CHOSEN_ONE = "CHOSEN_ONE",
  ANNIHILATOR = "ANNIHILATOR",
  VANQUISHER = "VANQUISHER",
  OUTSIDER = "OUTSIDER",
  GLUTTON = "GLUTTON",
  PICNICKER = "PICNICKER",
  STARGAZER = "STARGAZER",
  BLOODY = "BLOODY",
  ETERNAL = "ETERNAL",
  RUNNER = "RUNNER",
  FINISHER = "FINISHER",
  VICTORIOUS = "VICTORIOUS",
  AQUARIOPHILE = "AQUARIOPHILE",
  POFFIN_MASTER = "POFFIN_MASTER",
  TOP_GUN = "TOP_GUN",
  SCOUT = "SCOUT",
  RESCUE_TEAM_MEMBER = "RESCUE_TEAM_MEMBER",
  EXPLORER = "EXPLORER",
  POSTMAN = "POSTMAN",
  SURVEY_CORPS = "SURVEY_CORPS",
  GUILDMASTER = "GUILDMASTER",
  LEGIONNAIRE = "LEGIONNAIRE",
  FIVE_STARS = "FIVE_STARS",
  WHIMSY = "WHIMSY",
  STARRY = "STARRY",
  PRIDE = "PRIDE",
  IRIDESCENT = "IRIDESCENT",
  THE_SCRIBBLER = "THE_SCRIBBLER",
  THE_MISFIT = "THE_MISFIT",
  SHOW_OFF = "SHOW_OFF",
  ULTRA = "ULTRA",
  DUELIST = "DUELIST",
  HOT_STREAK = "HOT_STREAK",
  ANCIENT = "ANCIENT",
  WHALE = "WHALE",
  IKEBANA = "IKEBANA",
  // finishing one of Slowking's lessons, and finishing all of them
  BOTANIST = "BOTANIST",
  SCHOLAR = "SCHOLAR",
  DERPY = "DERPY",
  ARTIST = "ARTIST",
  SHINY = "SHINY",
  META = "META",
  WILD = "WILD",
  // sent a Tidal Wave with every one of the 32 properties, across games
  BEACH_BUM = "BEACH_BUM",
  // played enough different Wishes, across games
  BLESSED = "BLESSED"
}

export interface IBoardEvent {
  simulationId: string
  // broadcast visual event: a persistent BoardEffect (spikes, smoke, …) or a
  // transient weather strike (LIGHTNING_STRIKE, METEOR_SHOWER)
  effect: EffectEnum
  x: number
  y: number
}

export interface IAttackEvent {
  simulationId: string
  pokemonId: string
  targetX: number
  targetY: number
  travelTime: number
  delay: number
}

export { AttackSprite }
