import { Emotion } from "../../types/enum/Emotion"
import { GameModification } from "../../types/enum/Game"
import {
  CraftableItems,
  Item,
  ItemComponentsNoFossilOrScarf,
  ItemRecipe
} from "../../types/enum/Item"
import { Pkm } from "../../types/enum/Pokemon"
import type { Synergy } from "../../types/enum/Synergy"
import type {
  ICasualPick,
  ISeasonProgress
} from "../../types/interfaces/UserMetadata"
import { ScholarSynergies, SynergyTiersThresholds } from "./synergies"
import type { Theme } from "./theme"

export type SeasonRewardKind = "booster" | "poke" | "ticket"

export interface SeasonReward {
  kind: SeasonRewardKind
  amount: number
}

export interface SeasonPortrait {
  id: string
  pokemon: Pkm
  label: string
  src: string
}

const SUNGLASSES_EEVEELUTIONS: { pokemon: Pkm; name: string }[] = [
  { pokemon: Pkm.VAPOREON, name: "Vaporeon" },
  { pokemon: Pkm.JOLTEON, name: "Jolteon" },
  { pokemon: Pkm.FLAREON, name: "Flareon" },
  { pokemon: Pkm.ESPEON, name: "Espeon" },
  { pokemon: Pkm.UMBREON, name: "Umbreon" },
  { pokemon: Pkm.LEAFEON, name: "Leafeon" },
  { pokemon: Pkm.GLACEON, name: "Glaceon" },
  { pokemon: Pkm.SYLVEON, name: "Sylveon" }
]

const WASHED_SPINDA_EMOTIONS: Emotion[] = [
  Emotion.NORMAL,
  Emotion.HAPPY,
  Emotion.PAIN,
  Emotion.ANGRY,
  Emotion.WORRIED,
  Emotion.SAD,
  Emotion.CRYING,
  Emotion.SHOUTING,
  Emotion.TEARY_EYED,
  Emotion.DETERMINED,
  Emotion.JOYOUS,
  Emotion.INSPIRED,
  Emotion.SURPRISED,
  Emotion.DIZZY,
  Emotion.SIGH,
  Emotion.STUNNED
]

const SUNGLASSES_PORTRAITS: SeasonPortrait[] = SUNGLASSES_EEVEELUTIONS.map(
  ({ pokemon, name }) => ({
    id: `sunglasses-${name.toLowerCase()}`,
    pokemon,
    label: `Sunglasses ${name}`,
    src: `assets/season/sunglasses-${name.toLowerCase()}.png`
  })
)

const WASHED_SPINDA_PORTRAITS: SeasonPortrait[] = WASHED_SPINDA_EMOTIONS.map(
  (emotion) => ({
    id: `washed-spinda-${emotion.toLowerCase()}`,
    pokemon: Pkm.SPINDA,
    label: `Washed Spinda ${emotion}`,
    src: `assets/season/washed-spinda-${emotion.toLowerCase()}.png`
  })
)

const MEGA_BONDS_EMOTIONS: Emotion[] = [
  Emotion.NORMAL,
  Emotion.HAPPY,
  Emotion.PAIN,
  Emotion.ANGRY,
  Emotion.WORRIED,
  Emotion.SAD,
  Emotion.CRYING,
  Emotion.SHOUTING,
  Emotion.TEARY_EYED,
  Emotion.DETERMINED,
  Emotion.JOYOUS,
  Emotion.INSPIRED,
  Emotion.SURPRISED,
  Emotion.DIZZY,
  Emotion.SIGH,
  Emotion.STUNNED
]

function createNamedPortraits(
  slug: string,
  pokemon: Pkm,
  label: string,
  expressions: string[]
): SeasonPortrait[] {
  return expressions.map((expression) => ({
    id: `${slug}-${expression}`,
    pokemon,
    label: `${label} ${expression}`,
    src: `assets/season/${slug}-${expression}.png`
  }))
}

const MEGA_BONDS_EXPRESSIONS = MEGA_BONDS_EMOTIONS.map((emotion) =>
  emotion.toLowerCase()
)

const MEGA_BONDS_PORTRAITS: SeasonPortrait[] = [
  ...createNamedPortraits("bowtie-kecleon", Pkm.KECLEON, "Bowtie Kecleon", [
    ...MEGA_BONDS_EXPRESSIONS,
    "special0",
    "special1"
  ]),
  ...createNamedPortraits("fancy-glaceon", Pkm.GLACEON, "Fancy Glaceon", [
    "normal"
  ]),
  ...createNamedPortraits("scarf-altaria", Pkm.ALTARIA, "Scarf Altaria", [
    ...MEGA_BONDS_EXPRESSIONS,
    "special0"
  ])
]

// only append: a portrait's place in this list is what gets synced, and
// PokemonCustoms has room for 64
export const SEASON_PORTRAITS: SeasonPortrait[] = [
  {
    id: "ancient-mew",
    pokemon: Pkm.MEW,
    label: "Ancient Mew",
    src: "assets/season/ancient-mew.png"
  },
  {
    id: "ancient-mew-special",
    pokemon: Pkm.MEW,
    label: "Ancient Mew",
    src: "assets/season/ancient-mew-special.png"
  },
  ...SUNGLASSES_PORTRAITS,
  ...WASHED_SPINDA_PORTRAITS,
  ...MEGA_BONDS_PORTRAITS
]

export function getSeasonPortrait(id: string) {
  return SEASON_PORTRAITS.find((portrait) => portrait.id === id)
}

export type SeasonCurrency = "poke" | "ticket"

export type SeasonShopItem =
  | "portrait"
  | "duo-badge"
  | "theme"
  | "wonder-pick"
  | "booster"

export interface SeasonShopOffer {
  id: string
  item: SeasonShopItem
  label: string
  price: { currency: SeasonCurrency; amount: number }
  oneTime: boolean
  seasonExclusive?: boolean
  portraitIds?: string[]
  theme?: Theme
}

const SEASON_EVERGREEN_OFFERS: SeasonShopOffer[] = [
  {
    id: "wonder-pick",
    item: "wonder-pick",
    label: "Shiny Wonder Pick",
    price: { currency: "ticket", amount: 10 },
    oneTime: false
  },
  {
    id: "booster-poke",
    item: "booster",
    label: "Booster",
    price: { currency: "poke", amount: 100 },
    oneTime: false
  }
]

export type SeasonCroagunkTradeItem =
  | "shiny-ticket"
  | "booster"
  | "casual-pick"

export interface SeasonCroagunkTradeOffer {
  id: string
  item: SeasonCroagunkTradeItem
  label: string
  price: number
  amount: number
}

export const SEASON_CROAGUNK_TRADE_INTERVAL_MS = 86_400_000

export const SEASON_CROAGUNK_OFFERS: SeasonCroagunkTradeOffer[] = [
  {
    id: "shiny-ticket",
    item: "shiny-ticket",
    label: "Shiny Ticket",
    price: 100,
    amount: 1
  },
  {
    id: "boosters",
    item: "booster",
    label: "Boosters",
    price: 100,
    amount: 2
  },
  {
    id: "casual-picks",
    item: "casual-pick",
    label: "Wonder Picks",
    price: 100,
    amount: 3
  }
]

export const SPINDA_CAFE_DISHES: Item[] = [
  Item.TEA,
  Item.CURRY,
  Item.POFFIN,
  Item.CASTELIACONE,
  Item.WHIPPED_DREAM,
  Item.HONEY,
  Item.FRUIT_JUICE,
  Item.MOOMOO_MILK,
  Item.SPINDA_COCKTAIL,
  Item.BERRY_JUICE,
  Item.BINDING_MOCHI,
  Item.STRAWBERRY_SWEET,
  Item.LOVE_SWEET,
  Item.BERRY_SWEET,
  Item.SANDWICH,
  Item.HEARTY_STEW
]

export function getCroagunkTradeOffer(id: string | undefined) {
  return SEASON_CROAGUNK_OFFERS.find((offer) => offer.id === id) ?? null
}

export interface SeasonDefinition {
  id: string
  name: string
  mascot: Pkm
  bannerSrc: string
  startsAt: number
  endsAt: number
  stepRewards: SeasonReward[]
  exclusiveOffers: SeasonShopOffer[]
}

export function getSeasonShopOffers(
  season: SeasonDefinition | null
): SeasonShopOffer[] {
  return [...(season?.exclusiveOffers ?? []), ...SEASON_EVERGREEN_OFFERS]
}

function createPortraitSetOffer(
  id: string,
  label: string,
  portraits: SeasonPortrait[],
  ticketPrice: number
): SeasonShopOffer {
  return {
    id,
    item: "portrait",
    label,
    price: { currency: "ticket", amount: ticketPrice },
    oneTime: true,
    seasonExclusive: true,
    portraitIds: portraits.map((portrait) => portrait.id)
  }
}

export const SEASON_BOOSTER_CARD_COUNT = 10
export const SEASON_BOOSTER_SHINY_CHANCE = 1 / 1000
export const SEASON_BOOSTER_HOLO_CHANCE = 1 / 5
export const SEASON_DUPLICATE_CARD_TICKETS = 5
export const UNOWN_DUPLICATE_CATCH_TICKETS = 50
export const SEASON_WONDER_PICK_CARD_COUNT = 5
export const SEASON_WONDER_PICK_FREE_REROLLS = 1
export const SEASON_CASUAL_PICK_INTERVAL_MS = 4 * 60 * 60 * 1000
export const SEASON_CASUAL_PICK_MAX_CHARGES = 2
export const SEASON_CASUAL_PICK_HOLO_CARDS = 1

// a player who never picked starts with one charge. The Croagunk Swap can grant
// charges above the cap: refills still stop at the cap and never take them away
export function getCasualPickCharges(
  casualPick: ICasualPick | undefined,
  now = Date.now()
) {
  const currentWindow = Math.floor(now / SEASON_CASUAL_PICK_INTERVAL_MS)
  if (!casualPick?.chargeWindow) return 1
  const elapsedWindows = currentWindow - casualPick.chargeWindow
  const refilled = Math.min(
    SEASON_CASUAL_PICK_MAX_CHARGES,
    casualPick.charges + Math.max(0, elapsedWindows)
  )
  return Math.max(casualPick.charges, refilled)
}

export function getNextCasualPickChargeAt(now = Date.now()) {
  const currentWindow = Math.floor(now / SEASON_CASUAL_PICK_INTERVAL_MS)
  return (currentWindow + 1) * SEASON_CASUAL_PICK_INTERVAL_MS
}

export const SEASON_MILESTONE_STEPS = [10, 15, 20]
export const SEASON_TICKETS_PER_LOGIN_AFTER_LAST_STEP = 50
export const SEASON_MIN_STAGE_FOR_CHALLENGES = 14
export const SEASON_SOLO_TOP_RANK = 4
export const SEASON_DUO_TOP_RANK = 2

export type SeasonChallengePeriod = "daily" | "weekly" | "gym"

export type SeasonChallengeId =
  | "daily-play"
  | "daily-learn"
  | "daily-top"
  | "gym-leaders"
  | "weekly-games"
  | "weekly-three-stars"
  | "weekly-win"

export interface SeasonChallengeDefinition {
  id: SeasonChallengeId
  period: SeasonChallengePeriod
  goal: number
  reward: SeasonReward
}

const WEEKLY_REWARD: SeasonReward = { kind: "poke", amount: 150 }

export const SEASON_DAILY_CHALLENGES: SeasonChallengeDefinition[] = [
  {
    id: "daily-play",
    period: "daily",
    goal: 1,
    reward: { kind: "booster", amount: 1 }
  },
  {
    id: "daily-learn",
    period: "daily",
    goal: 1,
    reward: { kind: "poke", amount: 20 }
  },
  {
    id: "daily-top",
    period: "daily",
    goal: 1,
    reward: { kind: "poke", amount: 20 }
  },
  {
    id: "gym-leaders",
    period: "gym",
    goal: 1,
    reward: { kind: "booster", amount: 2 }
  }
]

const SEASON_WEEKLY_CHALLENGES: SeasonChallengeDefinition[] = [
  { id: "weekly-games", period: "weekly", goal: 7, reward: WEEKLY_REWARD },
  {
    id: "weekly-three-stars",
    period: "weekly",
    goal: 15,
    reward: WEEKLY_REWARD
  },
  { id: "weekly-win", period: "weekly", goal: 1, reward: WEEKLY_REWARD }
]

export type SeasonLearnGoal =
  | { kind: "synergy"; synergy: Synergy }
  | { kind: "item"; item: Item }

export interface SeasonWinGoal {
  isDoubleUp: boolean
  modification: GameModification
}

// Solo or Duo with each mode: the weekly win rolls through all six
const SEASON_WIN_GOALS: SeasonWinGoal[] = [false, true].flatMap((isDoubleUp) =>
  Object.values(GameModification).map((modification) => ({
    isDoubleUp,
    modification
  }))
)

// only items built from two base components, never from a Fossil Stone or a
// Silk Scarf
const SEASON_LEARN_ITEMS = CraftableItems.filter((item) =>
  ItemRecipe[item]?.every((component) =>
    ItemComponentsNoFossilOrScarf.includes(component)
  )
)

export type GymLeadersPair = [Synergy, Synergy]

type SynergyCounts = { get(synergy: Synergy): number | undefined }

export interface GymLeadersTeam {
  partnerId: string
  gameStartedAt: number
  synergies: SynergyCounts
  partnerSynergies: SynergyCounts
}

export interface SeasonGameResult {
  modification: GameModification
  isDoubleUp: boolean
  rank: number
  stageReached: number
  threeStarEvolutions: number
  maxedSynergies: Synergy[]
  finalItems: Item[]
  gymLeadersTeam: GymLeadersTeam | null
}

// Sunny Shores closed a day early so this opens with the patch's restart
const MEGA_BONDS_STARTS_AT = Date.UTC(2026, 11, 31)

const DEFAULT_STEP_REWARDS: SeasonReward[] = [
  { kind: "poke", amount: 50 },
  { kind: "booster", amount: 1 },
  { kind: "poke", amount: 50 },
  { kind: "booster", amount: 1 },
  { kind: "booster", amount: 2 },
  { kind: "poke", amount: 75 },
  { kind: "booster", amount: 1 },
  { kind: "poke", amount: 75 },
  { kind: "booster", amount: 2 },
  { kind: "ticket", amount: 2 },
  { kind: "poke", amount: 100 },
  { kind: "booster", amount: 1 },
  { kind: "poke", amount: 100 },
  { kind: "booster", amount: 2 },
  { kind: "ticket", amount: 3 },
  { kind: "poke", amount: 150 },
  { kind: "booster", amount: 2 },
  { kind: "poke", amount: 150 },
  { kind: "booster", amount: 3 },
  { kind: "ticket", amount: 5 }
]

export const SEASONS: SeasonDefinition[] = [
  {
    id: "2026-11",
    name: "Wigglytuff's Guild",
    mascot: Pkm.WIGGLYTUFF,
    bannerSrc: "/assets/theme/newjourney/custombg.webp",
    // opens with the patch release, two days before its 1 November Patch Log
    startsAt: Date.UTC(2026, 9, 30),
    endsAt: Date.UTC(2026, 10, 27),
    stepRewards: DEFAULT_STEP_REWARDS,
    exclusiveOffers: [
      createPortraitSetOffer(
        "season-portrait",
        "Mystery Gift",
        SEASON_PORTRAITS.filter((portrait) => portrait.pokemon === Pkm.MEW),
        5
      ),
      {
        id: "season-theme",
        item: "theme",
        label: "Mystery Theme",
        price: { currency: "ticket", amount: 5 },
        oneTime: true,
        seasonExclusive: true,
        theme: "onsen"
      }
    ]
  },
  {
    id: "2026-12",
    name: "Sunny Shores",
    mascot: Pkm.PIKACHU_SURFER,
    bannerSrc: "/assets/theme/sunnyshores/custombg.webp",
    startsAt: Date.UTC(2026, 10, 27),
    endsAt: MEGA_BONDS_STARTS_AT,
    stepRewards: DEFAULT_STEP_REWARDS,
    exclusiveOffers: [
      createPortraitSetOffer(
        "sunglasses-set",
        "Mystery Gift",
        SUNGLASSES_PORTRAITS,
        5
      ),
      createPortraitSetOffer(
        "washed-spinda-set",
        "Mystery Gift",
        WASHED_SPINDA_PORTRAITS,
        5
      )
    ]
  },
  {
    id: "2027-01",
    name: "Mega Bonds",
    mascot: Pkm.DRAGONITE,
    bannerSrc: "/assets/theme/cloudparade/custombg.webp",
    startsAt: MEGA_BONDS_STARTS_AT,
    endsAt: Date.UTC(2027, 1, 1),
    stepRewards: DEFAULT_STEP_REWARDS,
    exclusiveOffers: [
      {
        id: "duo-badge",
        item: "duo-badge",
        label: "Mystery Gift",
        price: { currency: "ticket", amount: 10 },
        oneTime: true,
        seasonExclusive: true
      },
      createPortraitSetOffer(
        "mega-bonds-set",
        "Mystery Gift",
        MEGA_BONDS_PORTRAITS,
        5
      )
    ]
  }
]

const MS_PER_DAY = 86_400_000

export function getActiveSeason(now = Date.now()): SeasonDefinition | null {
  return (
    SEASONS.find((season) => season.startsAt <= now && now < season.endsAt) ??
    null
  )
}

export function getUpcomingSeason(now = Date.now()): SeasonDefinition | null {
  return SEASONS.find((season) => now < season.startsAt) ?? null
}

export function getSeasonById(id: string | undefined) {
  return SEASONS.find((season) => season.id === id) ?? null
}

export function getSeasonStepsReached(
  progress: ISeasonProgress,
  season: SeasonDefinition
) {
  return Math.min(progress.loginDays, season.stepRewards.length)
}

export function getUtcDayKey(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10)
}

const SATURDAY = 6
const SUNDAY = 0

// Spinda's Café opens on weekends: one free tasting a UTC day
export function isSpindaCafeOpen(now = Date.now()) {
  const day = new Date(now).getUTCDay()
  return day === SATURDAY || day === SUNDAY
}

// the coming Saturday 00:00 UTC, read while the café is closed
export function getNextSpindaCafeOpening(now = Date.now()) {
  const daysUntilSaturday = (SATURDAY - new Date(now).getUTCDay() + 7) % 7
  return getNextUtcMidnight(now) + (daysUntilSaturday - 1) * MS_PER_DAY
}

// the same dish all day for a player, a different one for each player
export function getSpindaCafeDish(uid: string, now = Date.now()): Item {
  const seed = `${uid}:${getUtcDayKey(now)}`
  let hash = 0
  for (const character of seed) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return SPINDA_CAFE_DISHES[hash % SPINDA_CAFE_DISHES.length]
}

// a multiply-only hash like the Spinda dish's walks through the synergies one
// step a day, the shift is what makes each day a real reroll
export function getGymLeadersPair(
  uid: string,
  now = Date.now()
): GymLeadersPair {
  let hash = 2166136261
  const mix = (value: number) => {
    hash = Math.imul(hash ^ value, 16777619)
    hash ^= hash >>> 15
    return hash >>> 0
  }
  for (const character of `${uid}:${getUtcDayKey(now)}`) {
    mix(character.charCodeAt(0))
  }
  const synergyCount = ScholarSynergies.length
  const firstIndex = mix(0) % synergyCount
  const offsetToSecond = 1 + (mix(1) % (synergyCount - 1))
  return [
    ScholarSynergies[firstIndex],
    ScholarSynergies[(firstIndex + offsetToSecond) % synergyCount]
  ]
}

function holdsGymLeadersSide(
  synergies: SynergyCounts,
  synergyAtHighestTier: Synergy,
  synergyAtLowestTier: Synergy
) {
  return (
    (synergies.get(synergyAtHighestTier) ?? 0) >=
      SynergyTiersThresholds[synergyAtHighestTier].at(-1)! &&
    (synergies.get(synergyAtLowestTier) ?? 0) >=
      SynergyTiersThresholds[synergyAtLowestTier][0]
  )
}

export function isGymLeadersPairCompleted(
  [first, second]: GymLeadersPair,
  { synergies, partnerSynergies }: GymLeadersTeam
) {
  return (
    (holdsGymLeadersSide(synergies, first, second) &&
      holdsGymLeadersSide(partnerSynergies, second, first)) ||
    (holdsGymLeadersSide(synergies, second, first) &&
      holdsGymLeadersSide(partnerSynergies, first, second))
  )
}

export function getUtcWeekKey(now = Date.now()) {
  const date = new Date(now)
  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  return getUtcDayKey(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceMonday
    )
  )
}

// alternates a synergy day and an item day. Synergy days use the Scholar
// title's list, so Baby and Prodigy are left out
export function getSeasonDailyLearnGoal(now = Date.now()): SeasonLearnGoal {
  const dayIndex = Math.floor(now / MS_PER_DAY)
  const rotation = Math.floor(dayIndex / 2)
  if (dayIndex % 2 === 0) {
    return {
      kind: "synergy",
      synergy: ScholarSynergies[rotation % ScholarSynergies.length]
    }
  }
  return {
    kind: "item",
    item: SEASON_LEARN_ITEMS[rotation % SEASON_LEARN_ITEMS.length]
  }
}

export function getUtcWeekIndex(now: number) {
  return Math.floor(Date.parse(getUtcWeekKey(now)) / MS_PER_DAY / 7)
}

// the win goal turns once per full cycle of weekly challenges, so each time
// "Win a game" comes back it asks for a new format and mode
export function getSeasonWeeklyWinGoal(now = Date.now()): SeasonWinGoal {
  const cycle = Math.floor(
    getUtcWeekIndex(now) / SEASON_WEEKLY_CHALLENGES.length
  )
  return SEASON_WIN_GOALS[cycle % SEASON_WIN_GOALS.length]
}

export function getSeasonWeeklyChallenge(now = Date.now()) {
  const weekIndex = getUtcWeekIndex(now)
  return SEASON_WEEKLY_CHALLENGES[weekIndex % SEASON_WEEKLY_CHALLENGES.length]
}

export function getNextUtcMidnight(now = Date.now()) {
  return Math.floor(now / MS_PER_DAY) * MS_PER_DAY + MS_PER_DAY
}

export function getNextUtcMonday(now = Date.now()) {
  return Date.parse(getUtcWeekKey(now)) + 7 * MS_PER_DAY
}
