import { SynergyTiersThresholds } from "../../config"
import type Player from "../../models/colyseus-models/player"
import { getPokemonData } from "../../models/precomputed/precomputed-pokemon-data"
import {
  BABY_OPENER_BABIES_GRANTED,
  BLESSING_SELECTION_STAGES,
  Blessing,
  BlessingTier,
  GREEDY_WISH_PRISMATIC_GOLD,
  GYM_TRAINER_ROSTERS,
  HERO_BLESSING_EXTRA_SYNERGIES,
  ENDLESS_NIGHTMARE_EXTRA_GIFTS,
  HERO_BLESSING_GIFT,
  HERO_BLESSING_POKEMON,
  ITEM_BLESSING_STAGES_OVERRIDE,
  SYNERGY_BLESSING_GIFT,
  ITEM_GRANTED_BY_BLESSING,
  LANGUAGE_BARRIER_UNOWNS_GRANTED,
  MIX_AND_MATCH_I_UNIQUES,
  MIX_AND_MATCH_II_UNIQUES,
  NEST_EGGS_GRANTED,
  ROCKY_BEGINNINGS_POKEMONS,
  getGymTrainerRoster,
  PARK_BENCH_WATER_POKEMONS
} from "../../types/enum/Blessing"
import { DungeonPMDO } from "../../types/enum/Dungeon"
import { Rarity } from "../../types/enum/Game"
import type { Pkm } from "../../types/enum/Pokemon"
import { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { isWishOnlySynergy, Synergy } from "../../types/enum/Synergy"
import { randomWeighted, shuffleArray } from "../../utils/random"

export type BlessingFamily = "BADGE" | "CREST" | "CROWN" | "GYM_TRAINER"

export interface BlessingDefinition {
  tier: BlessingTier
  availableAtStages: number[]
  icon: string
  grantsPokemonImmediately: boolean
  // free bench slots the grant needs, when more than the one
  // grantsPokemonImmediately already implies
  benchSlotsRequired?: number
  synergy?: Synergy
  // the two synergies a combo blessing bridges, gated on the player's Unique
  synergies?: [Synergy, Synergy]
  isAvailable?: (player: Player, stage: number, partner?: Player) => boolean
  family?: BlessingFamily
  isItemBlessing?: boolean
  // needs a living Double Up partner to do anything, and a player owns one
  // at most so their effects never stack on one Pokemon
  isDuoBlessing?: boolean
  // once one player of a pair was offered it, their partner never is
  isOfferedToOnePerPair?: boolean
}

/* Ponds are drawn with the region's own water tiles, so WATER_FOUNTAIN only
   works in regions whose water slot is painted as actual water. Picking it
   travels the player here, and every later region change is redirected here */
export const WATER_FOUNTAIN_REGIONS: DungeonPMDO[] = [
  DungeonPMDO.AmpPlains,
  DungeonPMDO.AppleWoods,
  DungeonPMDO.BeachCave,
  DungeonPMDO.BrineCave,
  DungeonPMDO.CraggyCoast,
  DungeonPMDO.CrystalCave1,
  DungeonPMDO.CrystalCrossing,
  DungeonPMDO.DeepLimestoneCavern,
  DungeonPMDO.DeepSealedRuin,
  DungeonPMDO.DesertRegion,
  DungeonPMDO.DrenchedBluff,
  DungeonPMDO.ElectricMaze,
  DungeonPMDO.FarAmpPlains,
  DungeonPMDO.FinalMaze2,
  DungeonPMDO.FoggyForest,
  DungeonPMDO.ForestPath,
  DungeonPMDO.FrostyForest,
  DungeonPMDO.GrassMaze,
  DungeonPMDO.GreatCanyon,
  DungeonPMDO.HiddenHighland,
  DungeonPMDO.HiddenLand,
  DungeonPMDO.HowlingForest1,
  DungeonPMDO.IceAegisCave,
  DungeonPMDO.JoyousTower,
  DungeonPMDO.LapisCave,
  DungeonPMDO.LightningField,
  DungeonPMDO.LimestoneCavern,
  DungeonPMDO.LushPrairie,
  DungeonPMDO.MeteorCave,
  DungeonPMDO.MiracleSea,
  DungeonPMDO.MtSteel2,
  DungeonPMDO.MtTravail,
  DungeonPMDO.NorthernDesert1,
  DungeonPMDO.NorthwindField,
  DungeonPMDO.PurityForest2,
  DungeonPMDO.PurityForest7,
  DungeonPMDO.RescueTeamMaze,
  DungeonPMDO.RockPathTDS,
  DungeonPMDO.SkyTower,
  DungeonPMDO.SouthernJungle,
  DungeonPMDO.StormySea1,
  DungeonPMDO.StormySea2,
  DungeonPMDO.TinyMeadow,
  DungeonPMDO.TinyWoods,
  DungeonPMDO.WaterMaze
]

export const BLESSING_MAX_OPTIONS_PER_FAMILY = 2
// stage 4 offers at most one Badge, Crest or Crown, reroll spares included
export const BLESSING_MAX_SYNERGY_FAMILY_OPTIONS_AT_FIRST_STAGE = 1
export const SYNERGY_FAMILIES: BlessingFamily[] = ["BADGE", "CREST", "CROWN"]
export const BLESSING_MAX_SYNERGY_OPTIONS_BEFORE_GATE = 3
export const BLESSING_MAX_SYNERGY_OPTIONS_AFTER_GATE = 2

export const BLESSING_MAX_ITEM_OPTIONS_BY_STAGE: { [stage: number]: number } = {
  4: 2,
  12: 1
}

// The gate: from this stage on, a synergy blessing needs that synergy active,
// a Duo one needs a Unique of that synergy
export const BLESSING_SYNERGY_GATED_STAGE = 12

export function isSynergyActiveForPlayer(
  player: Pick<Player, "synergies">,
  synergy: Synergy
) {
  const threshold = SynergyTiersThresholds[synergy]?.[0]
  return (
    threshold !== undefined && (player.synergies.get(synergy) ?? 0) >= threshold
  )
}

export function hasUniqueOfSynergy(player: Player, synergies: Synergy[]) {
  return [...player.board.values()].some(
    (pokemon) =>
      pokemon.rarity === Rarity.UNIQUE &&
      synergies.some((synergy) => pokemon.types.has(synergy))
  )
}

export const BLESSING_MAX_HERO_OPTIONS = 2

function getHeroBlessingPokemon(blessing: Blessing): Pkm[] {
  const gift = HERO_BLESSING_GIFT[blessing]
  return gift !== undefined ? [gift] : (HERO_BLESSING_POKEMON[blessing] ?? [])
}

export function isHeroBlessing(blessing: Blessing) {
  return getHeroBlessingPokemon(blessing).length > 0
}

export function getHeroBlessingSynergies(blessing: Blessing): Synergy[] {
  return [
    ...getHeroBlessingPokemon(blessing).flatMap(
      (pokemon) => getPokemonData(pokemon).types
    ),
    ...(HERO_BLESSING_EXTRA_SYNERGIES[blessing] ?? [])
  ]
}

function isHeroRequirementMet(
  blessing: Blessing,
  player: Player,
  stage: number
) {
  if (stage < BLESSING_SYNERGY_GATED_STAGE || !isHeroBlessing(blessing)) {
    return true
  }
  const heroSynergies = getHeroBlessingSynergies(blessing)
  return (
    heroSynergies.some((synergy) => isSynergyActiveForPlayer(player, synergy)) ||
    hasUniqueOfSynergy(player, heroSynergies)
  )
}

function isSynergyRequirementMet(
  definition: BlessingDefinition,
  player: Player,
  stage: number
) {
  if (stage >= BLESSING_SYNERGY_GATED_STAGE && definition.synergies) {
    return hasUniqueOfSynergy(player, definition.synergies)
  }
  if (definition.synergy === undefined) return true
  if (stage < BLESSING_SYNERGY_GATED_STAGE) return true
  return definition.isDuoBlessing
    ? hasUniqueOfSynergy(player, [definition.synergy])
    : isSynergyActiveForPlayer(player, definition.synergy)
}

const areBlessingVariantsAvailable =
  (...variants: Blessing[]) =>
  (player: Player) =>
    variants.every((variant) => !player.blessings?.includes(variant))

// no player has a unique yet at the first selection, so only later ones ask
const needsUniqueOnceGated =
  (...synergies: Synergy[]) =>
  (player: Player, stage: number) =>
    stage < BLESSING_SYNERGY_GATED_STAGE ||
    hasUniqueOfSynergy(player, synergies)

// CRYSTAL_MUTATION awakens a rock unique, so it is pointless without one
const hasRockUnique = (player: Player) =>
  [...player.board.values()].some(
    (pokemon) =>
      pokemon.types.has(Synergy.ROCK) && pokemon.rarity === Rarity.UNIQUE
  )

export const CrownBlessingBySynergy: { [synergy in Synergy]?: Blessing } = {
  [Synergy.NORMAL]: Blessing.NORMAL_CROWN_BLESSING,
  [Synergy.FLYING]: Blessing.FLYING_CROWN_BLESSING,
  [Synergy.FIELD]: Blessing.FIELD_CROWN_BLESSING,
  [Synergy.DARK]: Blessing.DARK_CROWN_BLESSING,
  [Synergy.GROUND]: Blessing.GROUND_CROWN_BLESSING,
  [Synergy.PSYCHIC]: Blessing.PSYCHIC_CROWN_BLESSING,
  [Synergy.GRASS]: Blessing.GRASS_CROWN_BLESSING,
  [Synergy.BUG]: Blessing.BUG_CROWN_BLESSING,
  [Synergy.WATER]: Blessing.WATER_CROWN_BLESSING,
  [Synergy.AQUATIC]: Blessing.AQUATIC_CROWN_BLESSING,
  [Synergy.POISON]: Blessing.POISON_CROWN_BLESSING,
  [Synergy.FAIRY]: Blessing.FAIRY_CROWN_BLESSING,
  [Synergy.FIGHTING]: Blessing.FIGHTING_CROWN_BLESSING,
  [Synergy.FIRE]: Blessing.FIRE_CROWN_BLESSING,
  [Synergy.GHOST]: Blessing.GHOST_CROWN_BLESSING,
  [Synergy.ROCK]: Blessing.ROCK_CROWN_BLESSING,
  [Synergy.MONSTER]: Blessing.MONSTER_CROWN_BLESSING,
  [Synergy.AMORPHOUS]: Blessing.AMORPHOUS_CROWN_BLESSING,
  [Synergy.WILD]: Blessing.WILD_CROWN_BLESSING,
  [Synergy.SOUND]: Blessing.SOUND_CROWN_BLESSING,
  [Synergy.FLORA]: Blessing.FLORA_CROWN_BLESSING,
  [Synergy.STEEL]: Blessing.STEEL_CROWN_BLESSING,
  [Synergy.ELECTRIC]: Blessing.ELECTRIC_CROWN_BLESSING,
  [Synergy.ICE]: Blessing.ICE_CROWN_BLESSING,
  [Synergy.HUMAN]: Blessing.HUMAN_CROWN_BLESSING,
  [Synergy.DRAGON]: Blessing.DRAGON_CROWN_BLESSING,
  [Synergy.LIGHT]: Blessing.LIGHT_CROWN_BLESSING,
  [Synergy.GOURMET]: Blessing.GOURMET_CROWN_BLESSING,
  [Synergy.FOSSIL]: Blessing.FOSSIL_CROWN_BLESSING,
  [Synergy.ARTIFICIAL]: Blessing.ARTIFICIAL_CROWN_BLESSING
}

export const SYNERGIES_WITH_BLESSINGS = Object.values(Synergy).filter(
  (synergy) => synergy !== Synergy.BABY && !isWishOnlySynergy(synergy)
)

function synergyFamilyDefinitions(
  family: BlessingFamily,
  tier: BlessingTier,
  icon: string
) {
  return Object.fromEntries(
    SYNERGIES_WITH_BLESSINGS.map((synergy) => [
      `${synergy}_${family}_BLESSING`,
      {
        tier,
        availableAtStages: BLESSING_SELECTION_STAGES,
        icon,
        grantsPokemonImmediately: true,
        benchSlotsRequired: family === "CROWN" ? 1 : 2,
        synergy,
        family
      }
    ])
  ) as { [blessing in Blessing]: BlessingDefinition }
}

// every Gym Trainer is the same offer with a different pair, so the roster is
// the only thing written out. GYM_LEADER pays them off at stage 12
function gymTrainerDefinitions(): {
  [blessing in Blessing]: BlessingDefinition
} {
  const definitions: { [blessing: string]: BlessingDefinition } = {}
  Object.entries(GYM_TRAINER_ROSTERS).forEach(([blessing, roster]) => {
    definitions[blessing] = {
      tier: BlessingTier.SILVER,
      availableAtStages: [4],
      icon: "gym_trainer",
      grantsPokemonImmediately: true,
      benchSlotsRequired: roster.starters.length,
      synergies: roster.synergies,
      family: "GYM_TRAINER"
    }
  })
  return definitions as { [blessing in Blessing]: BlessingDefinition }
}

// every item blessing is named after the item it hands out, so its icon and
// definition are derived rather than written out one by one
function itemBlessingDefinitions() {
  return Object.fromEntries(
    (Object.keys(ITEM_GRANTED_BY_BLESSING) as Blessing[]).map((blessing) => [
      blessing,
      {
        tier: BlessingTier.GOLD,
        availableAtStages:
          ITEM_BLESSING_STAGES_OVERRIDE[blessing] ?? BLESSING_SELECTION_STAGES,
        icon: blessing.toLowerCase(),
        grantsPokemonImmediately: false,
        isItemBlessing: true
      }
    ])
  ) as { [blessing in Blessing]: BlessingDefinition }
}

const silverPyramidDefinition: BlessingDefinition = {
  tier: BlessingTier.SILVER,
  availableAtStages: [],
  icon: "gold_pyramid",
  grantsPokemonImmediately: false
}

export const Blessings: { [blessing in Blessing]: BlessingDefinition } = {
  ...itemBlessingDefinitions(),
  ...synergyFamilyDefinitions("BADGE", BlessingTier.SILVER, "rank_one"),
  ...synergyFamilyDefinitions("CREST", BlessingTier.GOLD, "rank_two"),
  ...synergyFamilyDefinitions("CROWN", BlessingTier.PRISMATIC, "rank_three"),
  ...gymTrainerDefinitions(),
  [Blessing.GYM_LEADER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "gym_leader",
    grantsPokemonImmediately: false,
    // nothing to promote without a trainer team picked at stage 4
    isAvailable: (player) => getGymTrainerRoster(player.blessings) !== undefined
  },
  [Blessing.HOOPAS_HELP_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "hoopas_help",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.HOOPAS_HELP_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "hoopas_help",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.HEALTHY_START]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "healthy_start",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.WONDER_TRADE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "wonder_trade",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.LEAVE_FOR_GOOD]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "leave_for_good",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.CHARITY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "charity",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.SEASON_OF_GIVING]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "season_of_giving",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.COPYCATS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "copycats",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.DOUBLE_TROUBLE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "double_trouble",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.DIG_TOGETHER]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dig_together",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    synergy: Synergy.GROUND
  },
  [Blessing.BOUNTIFUL_HARVEST]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "bountiful_harvest",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true,
    synergy: Synergy.GRASS
  },
  [Blessing.UNFAIR_TRADES]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "unfair_trades",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.JEWELLERY_EXCHANGE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "jewellery_exchange",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.ITEM_DUPLICATION]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "item_duplication",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.AGAINST_ALL_ODDS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "against_all_odds",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.MERCENARY_HELP]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "mercenary_help",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.WRATHFUL_DEFENCE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "wrathful_defence",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.MIRROR_IMAGE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "mirror_image",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.TELEPATHY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "telepathy",
    grantsPokemonImmediately: false,
    isDuoBlessing: true
  },
  [Blessing.CHEERLEADERS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cheerleaders",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true,
    isAvailable: (player, stage, partner) =>
      stage < BLESSING_SYNERGY_GATED_STAGE ||
      [player, partner].some(
        (member) => member && hasUniqueOfSynergy(member, [Synergy.SOUND])
      )
  },
  [Blessing.FULL_SPECTRUM]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "full_spectrum",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.WATCH_AND_LEARN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "watch_and_learn",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true,
    // bots never pick a Wish to learn from
    isAvailable: (_player, _stage, partner) => partner?.isBot === false
  },
  [Blessing.UNIQUE_IMBALANCE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "unique_imbalance",
    grantsPokemonImmediately: true,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true
  },
  [Blessing.PACKED_LUNCH]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "packed_lunch",
    grantsPokemonImmediately: false,
    isDuoBlessing: true,
    isOfferedToOnePerPair: true,
    synergy: Synergy.GOURMET
  },
  [Blessing.WOBBUFFETS_GOLD_PRIZE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "kit",
    grantsPokemonImmediately: false
  },
  [Blessing.HARD_COMMIT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "hard_commit",
    grantsPokemonImmediately: false
  },
  [Blessing.REGIONAL_TREASURES]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "regional_treasure",
    grantsPokemonImmediately: false
  },
  [Blessing.REGIONAL_TREASURES_II]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "regional_treasure",
    grantsPokemonImmediately: false
  },
  [Blessing.SYNARCH]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "synarch",
    grantsPokemonImmediately: false
  },
  [Blessing.FLEXIBILITY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "flexible",
    grantsPokemonImmediately: false
  },
  [Blessing.RAINBOW_HOUR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "rainbow_star",
    grantsPokemonImmediately: false
  },
  [Blessing.MANIFESTATION_AP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "crystal_ball",
    grantsPokemonImmediately: true,
    isItemBlessing: true
  },
  [Blessing.MANIFESTATION_AD]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "crystal_ball",
    grantsPokemonImmediately: true,
    isItemBlessing: true
  },
  [Blessing.MANIFESTATION_DEF]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "crystal_ball",
    grantsPokemonImmediately: true,
    isItemBlessing: true
  },
  [Blessing.MIX_AND_MATCH_I]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "mix_match",
    grantsPokemonImmediately: true,
    benchSlotsRequired: MIX_AND_MATCH_I_UNIQUES,
    /* filters the candidate rather than shrinking the pool, so a selection can
       still always fill 3 options */
    isAvailable: (player: Player) =>
      !player.pickedDuo &&
      !player.blessings?.includes(Blessing.MIX_AND_MATCH_II)
  },
  [Blessing.MIX_AND_MATCH_II]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "mix_match",
    grantsPokemonImmediately: true,
    benchSlotsRequired: MIX_AND_MATCH_II_UNIQUES,
    isAvailable: (player: Player) => !player.pickedDuo
  },
  [Blessing.PRISMATIC_REROLL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "prismatic_reroll",
    grantsPokemonImmediately: false
  },
  [Blessing.LUNCH_MONEY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "lunch_money",
    grantsPokemonImmediately: false
  },
  [Blessing.CALCULATED_LOSS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "calculator",
    grantsPokemonImmediately: false
  },
  [Blessing.A_NEW_FRIEND]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "new_friend",
    grantsPokemonImmediately: true
  },
  [Blessing.BP_REWARDS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "bp_rewards",
    grantsPokemonImmediately: false
  },
  [Blessing.GREEDY_WISH]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "greedy_wish",
    grantsPokemonImmediately: false
  },
  [Blessing.GAMBLE_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gamble",
    // false even though the reward Wish may hand out Pokemon: a full bench
    // only narrows which reward is drawn, it never refuses the Gamble
    grantsPokemonImmediately: false
  },
  [Blessing.GAMBLE_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gamble",
    grantsPokemonImmediately: false
  },
  [Blessing.GAMBLE_III]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gamble",
    grantsPokemonImmediately: false
  },
  [Blessing.GOLDEN_FLIP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "golden_flip",
    grantsPokemonImmediately: false
  },
  [Blessing.CALLED_SHOT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "called_shot",
    grantsPokemonImmediately: false,
    isAvailable: (player: Player) => player.streak <= 4
  },
  [Blessing.VAMPIRIC]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "vampiric",
    grantsPokemonImmediately: true,
    synergy: Synergy.HUMAN
  },
  [Blessing.PROTECT_THE_WEAK]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "protect_the_weak",
    grantsPokemonImmediately: false
  },
  [Blessing.STURDY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "sturdy",
    grantsPokemonImmediately: false
  },
  [Blessing.ALL_FOR_ONE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "all_for_one",
    grantsPokemonImmediately: false
  },
  [Blessing.RAINBOW_KEY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "rainbow_key",
    grantsPokemonImmediately: false
  },
  [Blessing.SUPPORTIVE_SOUL]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "supportive_soul",
    grantsPokemonImmediately: false
  },
  [Blessing.LANCES_ACE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "lances_ace",
    grantsPokemonImmediately: true
  },
  [Blessing.PANIC_BUTTON]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "panic_button",
    grantsPokemonImmediately: true
  },
  [Blessing.HAIL_TO_THE_KING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "hail_to_the_king",
    grantsPokemonImmediately: false
  },
  [Blessing.TRASH_TO_TREASURE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "trash_to_treasure",
    grantsPokemonImmediately: true,
    // a Trubbish and a Beldum
    benchSlotsRequired: 2
  },
  [Blessing.CHARGING_MY_BUG]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "car_battery",
    grantsPokemonImmediately: true
  },
  [Blessing.NEUROFORCE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "neuroforce",
    grantsPokemonImmediately: false
  },
  [Blessing.SINNOHS_COOLEST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "starly_goggles",
    grantsPokemonImmediately: true
  },
  [Blessing.SWEET_TREATS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "sweet_treats",
    grantsPokemonImmediately: false
  },
  [Blessing.YOU_FORGOT_SOMETHING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "bugle_call",
    grantsPokemonImmediately: false
  },
  [Blessing.THINK_FAST]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "infinity",
    grantsPokemonImmediately: false
  },
  [Blessing.WISE_SPENDING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "ink_swirl",
    grantsPokemonImmediately: false
  },
  [Blessing.BIRTHDAY_PRESENT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "stork_delivery",
    grantsPokemonImmediately: false
  },
  [Blessing.UP_IS_UP]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "caduceus",
    grantsPokemonImmediately: false
  },
  [Blessing.DROP_RATES]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "drop_rates",
    grantsPokemonImmediately: false
  },
  [Blessing.MORE_EQUAL_THAN_OTHERS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "cash",
    grantsPokemonImmediately: false
  },
  [Blessing.CLIMBING_THE_LADDER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "book_aura",
    grantsPokemonImmediately: false
  },
  [Blessing.FREE_COUPON]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "shopping_bag",
    grantsPokemonImmediately: false
  },
  [Blessing.BURNING_SHARDS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "burning_shards",
    grantsPokemonImmediately: true,
    synergy: Synergy.FIRE
  },
  [Blessing.LASTING_EFFECTS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "lasting_effects",
    grantsPokemonImmediately: false
  },
  [Blessing.RIPPLING_EFFECTS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "rippling_effects",
    grantsPokemonImmediately: false
  },
  [Blessing.EXPLOIT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "exploit",
    grantsPokemonImmediately: false
  },
  [Blessing.GUARD_FORMATION]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "guard_formation",
    grantsPokemonImmediately: false
  },
  [Blessing.BRAVE_FORMATION]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "brave_formation",
    grantsPokemonImmediately: false
  },
  [Blessing.TOUGH_FORMATION]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "tough_formation",
    grantsPokemonImmediately: false
  },
  [Blessing.BOOSTER_PACK_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "booster_pack_silver",
    grantsPokemonImmediately: true
  },
  [Blessing.CROAGUNKS_AID]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "croagunk_aid",
    grantsPokemonImmediately: false
  },
  [Blessing.BAG_OF_SWEETS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "bag_of_sweets",
    grantsPokemonImmediately: false
  },
  [Blessing.WOBBUFFETS_SILVER_PRIZE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "kit",
    grantsPokemonImmediately: false
  },
  [Blessing.TREASURE_HUNT_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gems",
    grantsPokemonImmediately: false
  },
  [Blessing.BOOSTER_PACK_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "booster_pack_gold",
    grantsPokemonImmediately: true
  },
  [Blessing.BOOSTER_PACK_III]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "booster_pack_prismatic",
    grantsPokemonImmediately: true
  },
  [Blessing.TREASURE_HUNT_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gems",
    grantsPokemonImmediately: false
  },
  [Blessing.GIMMIGHOULS_TREASURE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "coin_pile",
    grantsPokemonImmediately: false
  },
  [Blessing.INSTANT_HYPER_ROLL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "instant_hyperoll",
    grantsPokemonImmediately: true
  },
  [Blessing.CINCCINOS_GIFTS_III]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cinccino_bow",
    grantsPokemonImmediately: false
  },
  [Blessing.CINCCINOS_GIFTS_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cinccino_bow",
    grantsPokemonImmediately: false
  },
  [Blessing.CINCCINOS_GIFTS_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cinccino_bow",
    grantsPokemonImmediately: false
  },
  [Blessing.RELIC_FRAGMENT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "compass",
    grantsPokemonImmediately: false
  },
  [Blessing.ITEMFINDER_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "item_detector",
    grantsPokemonImmediately: false
  },
  [Blessing.ITEMFINDER_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "item_detector",
    grantsPokemonImmediately: false
  },
  [Blessing.ITEMFINDER_III]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "item_detector",
    grantsPokemonImmediately: false
  },
  [Blessing.LEGENDARY_GAMBIT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "legendary_gambit",
    grantsPokemonImmediately: false
  },
  [Blessing.DEEP_INVESTMENTS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "money_safe",
    grantsPokemonImmediately: false
  },
  [Blessing.BERRY_POUCH]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "berries_bowl",
    grantsPokemonImmediately: false
  },
  [Blessing.SCHOOL_BUS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fish_school",
    grantsPokemonImmediately: true
  },
  [Blessing.BANANA_BUSINESS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "banana_bundle",
    grantsPokemonImmediately: false
  },
  [Blessing.SWEET_SUBSCRIPTION]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "sweets",
    grantsPokemonImmediately: false
  },
  [Blessing.MUNCHLAX_DELIVERY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "basket",
    grantsPokemonImmediately: false
  },
  [Blessing.FORECAST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "kite",
    grantsPokemonImmediately: false
  },
  [Blessing.WEATHER_INSTITUTE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "windmill_house",
    grantsPokemonImmediately: true
  },
  [Blessing.BEEKEEPING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "honey_comb",
    grantsPokemonImmediately: false
  },
  [Blessing.ARCANE_METALS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "magnet_blast",
    grantsPokemonImmediately: true,
    synergy: Synergy.STEEL
  },
  [Blessing.VITAMINS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "vitamin_bottle",
    grantsPokemonImmediately: false
  },
  [Blessing.DRAGON_FANG]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dragon_orb",
    grantsPokemonImmediately: false
  },
  [Blessing.QUIET_STRENGTH]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "yin_yang",
    grantsPokemonImmediately: false
  },
  [Blessing.MISFORTUNE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "broken_bone",
    grantsPokemonImmediately: false
  },
  [Blessing.SYNCHRONISED_SPEED_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "metronome",
    grantsPokemonImmediately: false
  },
  [Blessing.SYNCHRONISED_SPEED_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "metronome",
    grantsPokemonImmediately: false
  },
  [Blessing.POTENTIAL_ENERGY_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "star_energy_swirl",
    grantsPokemonImmediately: false
  },
  [Blessing.POTENTIAL_ENERGY_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "star_energy_swirl",
    grantsPokemonImmediately: false
  },
  [Blessing.RIVALRY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "rival_arrows",
    grantsPokemonImmediately: false
  },
  [Blessing.SHINY_SAFEGUARD]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shiny_shield",
    grantsPokemonImmediately: false
  },
  [Blessing.CONTEMPT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dripping_star",
    grantsPokemonImmediately: false
  },
  [Blessing.MISFITS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "freedom_dove",
    grantsPokemonImmediately: false
  },
  [Blessing.GARDENING]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "watering_can",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLORA
  },
  [Blessing.DOUBLE_WINDFALL]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "double_windfall",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLORA
  },
  [Blessing.AMAZING_GARDENING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "water_tank",
    grantsPokemonImmediately: false,
    synergy: Synergy.FLORA
  },
  [Blessing.FLYTRAP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "flytrap",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLORA
  },
  [Blessing.MEGA_SOL]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "mega_sol",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLORA
  },
  [Blessing.SPORE_CLOUDS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "spore_clouds",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLORA
  },
  [Blessing.BLOSSOM_FESTIVAL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "flower_pot",
    grantsPokemonImmediately: false,
    synergy: Synergy.FLORA
  },
  [Blessing.NOT_THE_BEES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "beehive",
    grantsPokemonImmediately: false,
    synergy: Synergy.FLORA
  },
  [Blessing.BABY_OPENER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "baby_opener",
    grantsPokemonImmediately: true,
    benchSlotsRequired: BABY_OPENER_BABIES_GRANTED
  },
  [Blessing.REPLICATOR]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "computer_fan",
    grantsPokemonImmediately: true,
    synergy: Synergy.ARTIFICIAL
  },
  [Blessing.FIND_A_LOST_WAND]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "wizard_staff",
    grantsPokemonImmediately: true,
    synergy: Synergy.FAIRY,
    /* pointless before the FAIRY 2 wand choice has actually been resolved:
       there is no "wand not offered" until the roll has been made and picked */
    isAvailable: (player) =>
      isSynergyActiveForPlayer(player, Synergy.FAIRY) &&
      player.fairyWands.length > 0 &&
      player.choices.some((choice) => choice.type === "wand") === false
  },
  [Blessing.FAST_FOOD_DELIVERY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fridge",
    grantsPokemonImmediately: true,
    synergy: Synergy.GOURMET
  },
  [Blessing.CHEFS_GREED]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "ladle",
    grantsPokemonImmediately: false,
    synergy: Synergy.GOURMET
  },
  [Blessing.BERRY_BREAKFAST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "berry_breakfast",
    grantsPokemonImmediately: true,
    synergy: Synergy.GRASS
  },
  [Blessing.VERDANT_GROWTH]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "verdant_growth",
    grantsPokemonImmediately: true,
    synergy: Synergy.GRASS
  },
  [Blessing.GEM_RUSH]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "gold_mine",
    grantsPokemonImmediately: false,
    synergy: Synergy.GROUND
  },
  [Blessing.DIGGING_EQUIPMENT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dig_hole",
    grantsPokemonImmediately: true,
    synergy: Synergy.GROUND
  },
  [Blessing.CRYSTAL_MUTATION]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "crystal_growth",
    grantsPokemonImmediately: false,
    synergy: Synergy.ROCK,
    isAvailable: hasRockUnique
  },
  [Blessing.CRYSTAL_CLUSTERS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "crystal_shrine",
    grantsPokemonImmediately: true,
    synergy: Synergy.ROCK
  },
  [Blessing.BERSERKER_HORDES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "berserker_hordes",
    grantsPokemonImmediately: false,
    synergy: Synergy.WILD
  },
  [Blessing.ECHO_CHAMBER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "echo_chamber",
    grantsPokemonImmediately: true,
    synergy: Synergy.SOUND
  },
  [Blessing.LANGUAGE_BARRIER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "omega",
    grantsPokemonImmediately: true,
    benchSlotsRequired: LANGUAGE_BARRIER_UNOWNS_GRANTED,
    synergy: Synergy.PSYCHIC
  },
  [Blessing.MOVE_TUTOR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "move_tutor",
    grantsPokemonImmediately: false,
    synergy: Synergy.HUMAN
  },
  [Blessing.ZAP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "lightning_zap",
    grantsPokemonImmediately: true,
    synergy: Synergy.ELECTRIC
  },
  [Blessing.SEEING_TRIPLE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "triforce",
    grantsPokemonImmediately: true,
    synergy: Synergy.BUG
  },
  [Blessing.SACRIFICE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "sacrifice",
    grantsPokemonImmediately: true,
    synergy: Synergy.MONSTER
  },
  [Blessing.DRAGON_KING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dragon_king",
    grantsPokemonImmediately: true,
    synergy: Synergy.DRAGON
  },
  [Blessing.ASCENSION]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "ascension_angel",
    grantsPokemonImmediately: true,
    synergy: Synergy.LIGHT
  },
  [Blessing.SHARE_THE_SPOTLIGHT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "double_light",
    grantsPokemonImmediately: false,
    synergy: Synergy.LIGHT
  },
  [Blessing.SLIPSTREAM]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "slipstream_wing",
    grantsPokemonImmediately: true,
    synergy: Synergy.FLYING
  },
  [Blessing.SHAPELESS_SYNERGIES]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shapeless",
    grantsPokemonImmediately: true,
    synergy: Synergy.AMORPHOUS
  },
  [Blessing.WRAPPED_UP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "up_shield",
    grantsPokemonImmediately: true,
    synergy: Synergy.NORMAL
  },
  [Blessing.BRACE_FOR_IMPACT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "leather_vest",
    grantsPokemonImmediately: false
  },
  [Blessing.SHODAN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shodan",
    grantsPokemonImmediately: true,
    synergy: Synergy.FIGHTING
  },
  [Blessing.FROST_BARRIER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "frost_barrier",
    grantsPokemonImmediately: true,
    synergy: Synergy.ICE
  },
  [Blessing.SECOND_WIND]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "second_wind",
    grantsPokemonImmediately: true,
    synergy: Synergy.FIELD
  },
  [Blessing.FIRST_WIND]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "first_wind",
    grantsPokemonImmediately: false
  },
  [Blessing.RESURGENCE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "resurgence",
    grantsPokemonImmediately: true,
    synergy: Synergy.FOSSIL
  },
  [Blessing.TIDAL_SURGE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "trident",
    grantsPokemonImmediately: false,
    synergy: Synergy.AQUATIC
  },
  [Blessing.MONSTER_KING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "monster_king",
    grantsPokemonImmediately: false,
    synergy: Synergy.MONSTER
  },
  [Blessing.ADOPTION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "adoption",
    grantsPokemonImmediately: false,
    synergy: Synergy.BABY
  },
  [Blessing.RAINBOW_DROPLET]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "rainbow_droplet",
    grantsPokemonImmediately: false,
    synergy: Synergy.AMORPHOUS
  },
  [Blessing.ARCHEOLOGY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "archeology",
    grantsPokemonImmediately: false,
    synergy: Synergy.FOSSIL
  },
  [Blessing.LIMIT_BREAKER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "limit_breaker",
    grantsPokemonImmediately: false,
    synergy: Synergy.DRAGON
  },
  [Blessing.CHAMPIONS_MASK]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "champions_mask",
    grantsPokemonImmediately: false,
    synergy: Synergy.FIGHTING
  },
  [Blessing.AUTO_CRAFTING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "auto_crafting",
    grantsPokemonImmediately: false,
    synergy: Synergy.ARTIFICIAL
  },
  [Blessing.CENTER_STAGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "center_stage",
    grantsPokemonImmediately: false,
    synergy: Synergy.SOUND
  },
  [Blessing.HIEROGLYPHS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "hieroglyphs",
    grantsPokemonImmediately: true,
    benchSlotsRequired: LANGUAGE_BARRIER_UNOWNS_GRANTED,
    synergy: Synergy.PSYCHIC
  },
  [Blessing.FURIOUS_FABRIC]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "furious_fabric",
    grantsPokemonImmediately: false,
    synergy: Synergy.NORMAL
  },
  [Blessing.GEM_HARVEST]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gem_harvest",
    grantsPokemonImmediately: false,
    synergy: Synergy.ROCK
  },
  [Blessing.MAGNETOSPHERE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "magneto_sphere",
    grantsPokemonImmediately: false,
    synergy: Synergy.STEEL
  },
  [Blessing.MYSTOGAN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "mystogan",
    grantsPokemonImmediately: false,
    synergy: Synergy.FAIRY
  },
  [Blessing.SHOW_OFF]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "show_off",
    grantsPokemonImmediately: false
  },
  [Blessing.ADVENTURE_BAG_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "adventure_bag",
    grantsPokemonImmediately: false
  },
  [Blessing.ADVENTURE_BAG_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "adventure_bag",
    grantsPokemonImmediately: false
  },
  [Blessing.LOAN_SHARK]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "loan_shark",
    grantsPokemonImmediately: false
  },
  [Blessing.FAST_LEARNER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "fast_learner",
    grantsPokemonImmediately: false
  },
  [Blessing.DIVIDENDS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dividends",
    grantsPokemonImmediately: false
  },
  [Blessing.CATCH_OF_THE_DAY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "catch_of_the_day",
    grantsPokemonImmediately: false
  },
  [Blessing.TIDY_UP]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "tidy_up",
    grantsPokemonImmediately: false
  },
  [Blessing.CONQUEST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "conquest",
    grantsPokemonImmediately: false
  },
  [Blessing.WINDOW_SHOPPING]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "window_shopping",
    grantsPokemonImmediately: false
  },
  [Blessing.ON_WATCH]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "on_watch",
    grantsPokemonImmediately: false
  },
  [Blessing.GOLD_PYRAMID]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "gold_pyramid",
    grantsPokemonImmediately: false
  },
  [Blessing.SILVER_PYRAMID_II]: silverPyramidDefinition,
  [Blessing.SILVER_PYRAMID_III]: silverPyramidDefinition,
  [Blessing.SILVER_PYRAMID_IV]: silverPyramidDefinition,
  [Blessing.SILVER_PYRAMID_V]: silverPyramidDefinition,
  [Blessing.SILVER_PYRAMID_VI]: silverPyramidDefinition,
  [Blessing.SILVER_PYRAMID_VII]: silverPyramidDefinition,
  [Blessing.ODD_REMEDY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "odd_remedy",
    grantsPokemonImmediately: false
  },
  [Blessing.TRUFFLE_COTTAGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "truffle_cottage",
    grantsPokemonImmediately: false
  },
  [Blessing.EPIC_REVENGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "epic_revenge",
    grantsPokemonImmediately: false
  },
  [Blessing.HEAL_PULSE_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "heal_pulse",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.HEAL_PULSE_I,
      Blessing.HEAL_PULSE_II
    )
  },
  [Blessing.HEAL_PULSE_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "heal_pulse",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.HEAL_PULSE_I,
      Blessing.HEAL_PULSE_II
    )
  },
  [Blessing.DEEP_FOCUS_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "deep_focus",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.DEEP_FOCUS_I,
      Blessing.DEEP_FOCUS_II
    )
  },
  [Blessing.DEEP_FOCUS_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "deep_focus",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.DEEP_FOCUS_I,
      Blessing.DEEP_FOCUS_II
    )
  },
  [Blessing.TIME_PRESSURE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "time_pressure",
    grantsPokemonImmediately: false
  },
  [Blessing.MOMENTUM]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "momentum",
    grantsPokemonImmediately: false
  },
  [Blessing.FULL_STEAM]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "full_steam",
    grantsPokemonImmediately: false
  },
  [Blessing.STATIC_CHARGE_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "static_charge",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.STATIC_CHARGE_I,
      Blessing.STATIC_CHARGE_II
    )
  },
  [Blessing.STATIC_CHARGE_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "static_charge",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.STATIC_CHARGE_I,
      Blessing.STATIC_CHARGE_II
    )
  },
  [Blessing.SAFE_HARBOR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "safe_harbor",
    grantsPokemonImmediately: false
  },
  [Blessing.GOLDEN_CANOPY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "golden_canopy",
    grantsPokemonImmediately: false
  },
  [Blessing.SWORD_SUPPLY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "sword_supply",
    grantsPokemonImmediately: false
  },
  [Blessing.SHIELD_SUPPLY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shield_supply",
    grantsPokemonImmediately: false
  },
  [Blessing.SPELL_SUPPLY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "spell_supply",
    grantsPokemonImmediately: false
  },
  [Blessing.STAR_SHOWER]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "star_shower",
    grantsPokemonImmediately: false
  },
  [Blessing.RECRUIT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "recruit",
    grantsPokemonImmediately: false
  },
  [Blessing.STEADY_COURSE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "steady_course",
    grantsPokemonImmediately: false
  },
  [Blessing.WONDER_MAIL_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "wonder_mail",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.WONDER_MAIL_I,
      Blessing.WONDER_MAIL_II,
      Blessing.WONDER_MAIL_III
    )
  },
  [Blessing.WONDER_MAIL_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "wonder_mail",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.WONDER_MAIL_I,
      Blessing.WONDER_MAIL_II,
      Blessing.WONDER_MAIL_III
    )
  },
  [Blessing.WONDER_MAIL_III]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "wonder_mail",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.WONDER_MAIL_I,
      Blessing.WONDER_MAIL_II,
      Blessing.WONDER_MAIL_III
    )
  },
  [Blessing.FESTIVE_PICNIC]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "festive_picnic",
    grantsPokemonImmediately: true,
    synergy: Synergy.GOURMET
  },
  [Blessing.ICY_REFLECTION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "icy_reflection",
    grantsPokemonImmediately: false,
    synergy: Synergy.ICE
  },
  [Blessing.BULL_LEAPING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "bull_leaping",
    grantsPokemonImmediately: false,
    synergy: Synergy.FIELD
  },
  [Blessing.OVERLOAD]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "overload",
    grantsPokemonImmediately: false,
    synergy: Synergy.ELECTRIC
  },
  [Blessing.FOGBOUND_LAKE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "fogbound_lake",
    grantsPokemonImmediately: false,
    synergy: Synergy.BUG
  },
  [Blessing.TIDAL_GUARDIAN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "tidal_guardian",
    grantsPokemonImmediately: false,
    synergy: Synergy.AQUATIC
  },
  [Blessing.GRUDGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "grudge",
    grantsPokemonImmediately: false,
    synergy: Synergy.GHOST
  },
  [Blessing.SOUL_BLAZE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "soul_blaze",
    grantsPokemonImmediately: false,
    synergy: Synergy.FIRE
  },
  [Blessing.FERTILE_SOIL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fertile_soil",
    grantsPokemonImmediately: false,
    synergy: Synergy.GROUND
  },
  [Blessing.DEEP_WOUNDS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "deep_wounds",
    grantsPokemonImmediately: false,
    synergy: Synergy.DARK
  },
  [Blessing.FAST_DELIVERY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fast_delivery",
    grantsPokemonImmediately: false,
    synergy: Synergy.FLYING
  },
  [Blessing.MOLECULAR_CORROSION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "molecular_corrosion",
    grantsPokemonImmediately: false,
    synergy: Synergy.POISON
  },
  [Blessing.UNISON]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "unison",
    grantsPokemonImmediately: false,
    synergy: Synergy.HUMAN
  },
  [Blessing.BERRY_GROWTH]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "berry_growth",
    grantsPokemonImmediately: false,
    synergy: Synergy.GRASS
  },
  [Blessing.WATER_FOUNTAIN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "water_fountain",
    grantsPokemonImmediately: false,
    synergy: Synergy.WATER,
    isAvailable: (player) =>
      player.specialGameRule !== SpecialGameRule.LIGHT_SHOW
  },
  [Blessing.ATLANTEAN_MAGIC]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "water_magic",
    grantsPokemonImmediately: false,
    synergy: Synergy.WATER
  },
  [Blessing.STAR_CROSSED_SEAS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "sea",
    grantsPokemonImmediately: true,
    benchSlotsRequired: 2
  },
  [Blessing.ABSOLUTE_DARKNESS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "absolute_darkness",
    grantsPokemonImmediately: true,
    synergy: Synergy.DARK
  },
  [Blessing.TOXIC_BURST]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "toxic_burst",
    grantsPokemonImmediately: true,
    synergy: Synergy.POISON
  },
  [Blessing.EXHAUSTING_FLAME]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "exhausting_flame",
    grantsPokemonImmediately: true,
    synergy: Synergy.FIRE
  },
  [Blessing.ETERNAL_RAGE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "eternal_rage",
    grantsPokemonImmediately: true,
    synergy: Synergy.WILD
  },
  [Blessing.WILD_SUBSCRIPTION]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "wild_subscription",
    grantsPokemonImmediately: false,
    synergy: Synergy.WILD
  },
  [Blessing.CHOSEN_ONES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "bat_mask",
    grantsPokemonImmediately: false
  },
  [Blessing.ADDITIONAL_RETHINK_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "backward_time",
    grantsPokemonImmediately: false
  },
  [Blessing.ADDITIONAL_RETHINK_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "backward_time",
    grantsPokemonImmediately: false
  },
  [Blessing.QUEST_EVOLVE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "tied_scroll",
    grantsPokemonImmediately: true
  },
  [Blessing.QUEST_DESTROY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "tied_scroll",
    grantsPokemonImmediately: true
  },
  [Blessing.QUEST_LEVEL_UP]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "tied_scroll",
    grantsPokemonImmediately: true
  },
  [Blessing.QUEST_DIVERSIFY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "tied_scroll",
    grantsPokemonImmediately: true
  },
  [Blessing.QUEST_PROSPER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "tied_scroll",
    grantsPokemonImmediately: true
  },
  [Blessing.PRISMATIC_QUEST]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "quest_panel",
    grantsPokemonImmediately: false,
    isAvailable: (player) =>
      player.specialGameRule !== SpecialGameRule.QUEST_BOARD
  },
  [Blessing.KINGDOM]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "high_tower_castle",
    grantsPokemonImmediately: false
  },
  [Blessing.BASTION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "training_ground",
    grantsPokemonImmediately: false
  },
  [Blessing.PALACE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "palace",
    grantsPokemonImmediately: false
  },
  [Blessing.SIX_SEVEN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "six_seven",
    grantsPokemonImmediately: false
  },
  [Blessing.LECHONK_BANK]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "lechonk_bank",
    grantsPokemonImmediately: false
  },
  [Blessing.ALL_ABOARD]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "all_aboard",
    grantsPokemonImmediately: false
  },
  [Blessing.LUMINOUS_SPRING]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "luminous_spring",
    grantsPokemonImmediately: false
  },
  [Blessing.EPIC_COMMITMENT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "epic_commitment",
    grantsPokemonImmediately: false
  },
  [Blessing.SPINDA_CASINO]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "spinda_casino",
    grantsPokemonImmediately: false
  },
  [Blessing.QUICK_STREAK]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "quick_streak",
    grantsPokemonImmediately: false
  },
  [Blessing.INSTANT_TREASURE_BOX]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "instant_treasure_box",
    grantsPokemonImmediately: false
  },
  [Blessing.NEST_EGGS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "nest_eggs",
    grantsPokemonImmediately: true,
    benchSlotsRequired: NEST_EGGS_GRANTED
  },
  [Blessing.VIKING_HELMET]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "viking_helmet",
    grantsPokemonImmediately: false
  },
  [Blessing.RUNE_SWORD]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "rune_sword",
    grantsPokemonImmediately: false
  },
  [Blessing.RUNE_STONE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "rune_stone",
    grantsPokemonImmediately: false
  },
  [Blessing.UNITY_CORE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "unity_core",
    grantsPokemonImmediately: false
  },
  [Blessing.CORE_REACTOR]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "core_reactor",
    grantsPokemonImmediately: false
  },
  [Blessing.MOXIE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "moxie",
    grantsPokemonImmediately: false
  },
  [Blessing.VICTORIOUS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "victorious",
    grantsPokemonImmediately: false
  },
  [Blessing.FURTHER_BEYOND]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "further_beyond",
    grantsPokemonImmediately: false
  },
  [Blessing.FROZEN_CHRYSALIS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "frozen_chrysalis",
    grantsPokemonImmediately: false
  },
  [Blessing.GLORIOUS_BATTLE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "glorious_battle",
    grantsPokemonImmediately: false
  },
  [Blessing.SEA_CRYSTAL]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4, 12],
    icon: "sea_crystal",
    grantsPokemonImmediately: false
  },
  [Blessing.SHARK_BAIT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shark_bait",
    grantsPokemonImmediately: false
  },
  [Blessing.GOTTA_CATCH_EM_ALL]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "catch",
    grantsPokemonImmediately: false
  },
  [Blessing.REGIONAL_SPECIALTIES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "regional_specialties",
    grantsPokemonImmediately: false
  },
  [Blessing.IMPENDING_DOOM]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "impending_doom",
    grantsPokemonImmediately: false
  },
  [Blessing.SYNCHRONICITY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "synchronicity",
    grantsPokemonImmediately: false
  },
  [Blessing.STARTER_CHOICE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "starter_choice",
    grantsPokemonImmediately: true
  },
  [Blessing.CURSE_OF_CORAL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "coral",
    grantsPokemonImmediately: true
  },
  [Blessing.TEMPLE_OF_LANGUAGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4, 12],
    icon: "shiny_omega",
    grantsPokemonImmediately: false
  },
  [Blessing.TREASURE_TRAIL]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "treasure-trail",
    grantsPokemonImmediately: false
  },
  [Blessing.TRAINING_MONTAGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "training_montage",
    grantsPokemonImmediately: false
  },
  [Blessing.ALL_FOURS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "all_four",
    grantsPokemonImmediately: false
  },
  [Blessing.BEING_OF_KNOWLEDGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "egypt_eye",
    grantsPokemonImmediately: true
  },
  [Blessing.HYPER_HYPER_ROLL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "hyper_hyper_roll",
    grantsPokemonImmediately: false
  },
  [Blessing.BEAUTY_CONTEST]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "beauty_contest",
    grantsPokemonImmediately: false
  },
  [Blessing.QUICK_CLAW]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4, 12],
    icon: "claw",
    grantsPokemonImmediately: false
  },
  [Blessing.COLOUR_CHANGE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "colour_change",
    grantsPokemonImmediately: false
  },
  [Blessing.AZURE_FLUTE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "azure_flute",
    grantsPokemonImmediately: false
  },
  [Blessing.SAFARI_ENCOUNTER]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "high_grass",
    grantsPokemonImmediately: true
  },
  [Blessing.GYARODOS_TRES_QUATRO]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "fishing_pole",
    grantsPokemonImmediately: false
  },
  [Blessing.OLIVE_GARDEN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "olive_garden",
    grantsPokemonImmediately: true
  },
  [Blessing.ORBITAL_STRIKE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "orbital_strike",
    grantsPokemonImmediately: true
  },
  [Blessing.ROOSTING_FLOCK]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "roosting_flock",
    grantsPokemonImmediately: true
  },
  [Blessing.SOUL_DRAIN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "soul_drain",
    grantsPokemonImmediately: true
  },
  [Blessing.FLOWER_QUEEN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "flower_queen",
    grantsPokemonImmediately: true
  },
  [Blessing.LEAF_TORNADO]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "leaf_tornado",
    grantsPokemonImmediately: true
  },
  [Blessing.MARIACHI_MAYHEM]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "mariachi_mayhem",
    grantsPokemonImmediately: true
  },
  [Blessing.ICEBREAKER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "ice_breaker",
    grantsPokemonImmediately: true
  },
  [Blessing.HIGH_BREACHING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "high_breaching",
    grantsPokemonImmediately: true
  },
  [Blessing.RAMPAGE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "rampage",
    grantsPokemonImmediately: true
  },
  [Blessing.AXE_BLAST]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "axe_blast",
    grantsPokemonImmediately: true
  },
  [Blessing.SNIFFER_DOG]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "sniffer_dog",
    grantsPokemonImmediately: true
  },
  [Blessing.JESTER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "jester",
    grantsPokemonImmediately: true
  },
  [Blessing.TOXIC_RESONANCE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "toxic_resonance",
    grantsPokemonImmediately: true
  },
  [Blessing.GRAND_IGNITION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "grand_ignition",
    grantsPokemonImmediately: true
  },
  [Blessing.VALOR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "valor",
    grantsPokemonImmediately: true
  },
  [Blessing.COLONY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "colony",
    grantsPokemonImmediately: true
  },
  [Blessing.SAND_BUDDIES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "sand_buddies",
    grantsPokemonImmediately: true
  },
  [Blessing.GLAIVE_STRIKE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "glaive_strike",
    grantsPokemonImmediately: true
  },
  [Blessing.MOUNTAIN_EGG]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "mountain_egg",
    grantsPokemonImmediately: true
  },
  [Blessing.MOTHER_YARN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "mother_yarn",
    grantsPokemonImmediately: true
  },
  [Blessing.CELL_BRAWLER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "cell_brawler",
    grantsPokemonImmediately: true
  },
  [Blessing.GALE_WINGS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "gale_wings",
    grantsPokemonImmediately: true
  },
  [Blessing.MULTISHOT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "multishot",
    grantsPokemonImmediately: true
  },
  [Blessing.DECELERATE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "decelerate",
    grantsPokemonImmediately: true
  },
  [Blessing.JUNGLE_CACOPHONY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "jungle_cacophony",
    grantsPokemonImmediately: true
  },
  [Blessing.HONEY_EXPLORATION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "honey_exploration",
    grantsPokemonImmediately: true
  },
  [Blessing.KINGS_GAMBIT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "kings_gambit",
    grantsPokemonImmediately: true
  },
  [Blessing.APEX_PREDATOR]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "apex_predator",
    grantsPokemonImmediately: true
  },
  [Blessing.INFINITE_CONVERSION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "infinite_conversion",
    grantsPokemonImmediately: true
  },
  [Blessing.STONE_SADDLE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "rock_saddle",
    grantsPokemonImmediately: true
  },
  [Blessing.ITS_GOING_DOWN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "its_going_down",
    grantsPokemonImmediately: true
  },
  [Blessing.ROLLOUT_RALLY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "rollout_rally",
    grantsPokemonImmediately: true
  },
  [Blessing.FROST_BURST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "frost_burst",
    grantsPokemonImmediately: true
  },
  [Blessing.THIRD_EYE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "third_eye",
    grantsPokemonImmediately: true
  },
  [Blessing.AURORA_BOREALIS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "aurora_borealis",
    grantsPokemonImmediately: false
  },
  [Blessing.RADIANCE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "radiance",
    grantsPokemonImmediately: true
  },
  [Blessing.PACK_ATTACK]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "pack_attack",
    grantsPokemonImmediately: true
  },
  [Blessing.MOLE_MAZE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4, 12],
    icon: "mole",
    grantsPokemonImmediately: true,
    isAvailable: needsUniqueOnceGated(Synergy.GROUND)
  },
  [Blessing.GALVANIC_RAIN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "galvanic_rain",
    grantsPokemonImmediately: true
  },
  [Blessing.PRIMAL_MAGNETISM]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "primal_magnetism",
    grantsPokemonImmediately: true
  },
  [Blessing.DREEPY_DEPLOYMENT]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "dreepy_deployment",
    grantsPokemonImmediately: true
  },
  [Blessing.PRIMAL_RAMPAGE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "primal_rampage",
    grantsPokemonImmediately: false
  },
  [Blessing.SALT_SHAKER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "salt_shaker",
    grantsPokemonImmediately: true
  },
  [Blessing.CYBER_BLADE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cyber_blade",
    grantsPokemonImmediately: true
  },
  [Blessing.WICKED_HUNTER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "wicked_hunter",
    grantsPokemonImmediately: true
  },
  [Blessing.CLANGOROUS_SOULBLAZE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "clangorous_soulblaze",
    grantsPokemonImmediately: true
  },
  [Blessing.WINDY_SANDS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "windy_sands",
    grantsPokemonImmediately: true
  },
  [Blessing.THUNDER_AND_LIGHTNING]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "thunder_and_lightning",
    grantsPokemonImmediately: true
  },
  [Blessing.GOOEY_GLOBULES]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "gooey_globules",
    grantsPokemonImmediately: true
  },
  [Blessing.CRYSTAL_GUARDIAN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "crystal_guardian",
    grantsPokemonImmediately: true,
    isAvailable: hasRockUnique
  },
  [Blessing.FLEUR_DE_LURE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fleur_de_lure",
    grantsPokemonImmediately: true
  },
  [Blessing.LUNARIAN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "lunarian",
    grantsPokemonImmediately: true
  },
  [Blessing.SHINTO_SHRINE_MIRROR]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "shinto_shrine_mirror",
    grantsPokemonImmediately: true
  },
  [Blessing.UNSEALED_GOLEMANCY]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "unsealed_golemancy",
    grantsPokemonImmediately: true
  },
  [Blessing.LIGHT_OF_OLIVINE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "light_of_olivine",
    grantsPokemonImmediately: true
  },
  [Blessing.CURSED_COFFIN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "cursed_coffin",
    grantsPokemonImmediately: true
  },
  [Blessing.ROLLING_SNOWBALL]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "rolling_snowball",
    grantsPokemonImmediately: true
  },
  [Blessing.SWAMP_FATHER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "swamp_father",
    grantsPokemonImmediately: true
  },
  [Blessing.UNSTABLE_VOLCANO]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "unstable_volcano",
    grantsPokemonImmediately: true
  },
  [Blessing.AURA_READER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4, 12],
    icon: "aura_reader",
    grantsPokemonImmediately: true,
    isAvailable: needsUniqueOnceGated(Synergy.FIGHTING, Synergy.STEEL)
  },
  [Blessing.CHARGING_UP]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "charging_up",
    grantsPokemonImmediately: true,
    synergy: Synergy.ELECTRIC
  },
  [Blessing.LIGHTNING_ROD]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4, 12],
    icon: "lightning_rod",
    grantsPokemonImmediately: true
  },
  [Blessing.MOUNTAIN_EATER]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4, 12],
    icon: "mountain_eater",
    grantsPokemonImmediately: true
  },
  [Blessing.VANISHING_ACT]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "vanishing_act",
    grantsPokemonImmediately: true
  },
  [Blessing.REGROWING_FANGS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4, 12],
    icon: "regrowing_fangs",
    grantsPokemonImmediately: true,
    isAvailable: (player: Player) =>
      !player.blessings.includes(Blessing.JOLLY_ROGER)
  },
  [Blessing.SCRAPPY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "scrappy",
    grantsPokemonImmediately: true
  },
  [Blessing.KELP_FOREST]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "kelp_forest",
    grantsPokemonImmediately: true
  },
  [Blessing.EELEVATION]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "eelevation",
    grantsPokemonImmediately: true
  },
  [Blessing.GEM_FEAST]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "gem_feast",
    grantsPokemonImmediately: false
  },
  [Blessing.HAZARD_STACKING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "hazard_stacking",
    grantsPokemonImmediately: false
  },
  [Blessing.SUCKER_CRUNCH]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "sucker_crunch",
    grantsPokemonImmediately: false
  },
  [Blessing.FROZEN_MAW]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "frozen_maw",
    grantsPokemonImmediately: true
  },
  [Blessing.LUMBERJACK]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "lumberjack",
    grantsPokemonImmediately: true
  },
  [Blessing.BLOOD_IN_THE_WATER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4, 12],
    icon: "blood_in_the_water",
    grantsPokemonImmediately: true,
    isAvailable: needsUniqueOnceGated(Synergy.WILD)
  },
  [Blessing.THE_KNIGHT_AND_THE_PRINCESS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "the_knight_and_the_princess",
    grantsPokemonImmediately: true
  },
  [Blessing.ENDLESS_NIGHTMARE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "endless_nightmare",
    grantsPokemonImmediately: true,
    benchSlotsRequired: ENDLESS_NIGHTMARE_EXTRA_GIFTS.length + 1
  },
  [Blessing.EL_LUCHADOR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "el_luchador",
    grantsPokemonImmediately: false
  },
  [Blessing.REVERBERATING_THUNDERCLAP]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "reverberating_thunderclap",
    grantsPokemonImmediately: false
  },
  [Blessing.FATED_FLAME]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "fated_flame",
    grantsPokemonImmediately: true
  },
  [Blessing.COVER_ME_IN_DIAMONDS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "cover_me_in_diamonds",
    grantsPokemonImmediately: false
  },
  [Blessing.BONEMERANG_RANGER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "bonemerang_ranger",
    grantsPokemonImmediately: true
  },
  [Blessing.SPOOKY_SCARECROW]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "spooky_scarecrow",
    grantsPokemonImmediately: true
  },
  [Blessing.PURRFECT_PLAN]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "purrfect_plan",
    grantsPokemonImmediately: true
  },
  [Blessing.HATCHERY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [12],
    icon: "hatchery",
    grantsPokemonImmediately: true
  },
  [Blessing.ROYAL_ROMANCE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "royal_romance",
    grantsPokemonImmediately: true
  },
  [Blessing.CAPTAINS_BOUNTY]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "captains_bounty",
    grantsPokemonImmediately: true
  },
  [Blessing.INFILTRATOR]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "infiltrator",
    grantsPokemonImmediately: true
  },
  [Blessing.JOLLY_ROGER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "jolly_roger",
    grantsPokemonImmediately: true
  },
  [Blessing.BUBBLE_RESCUE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "bubble_rescue",
    grantsPokemonImmediately: true
  },
  [Blessing.OCEAN_KING]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4, 12],
    icon: "ocean_king",
    grantsPokemonImmediately: true,
    isAvailable: needsUniqueOnceGated(Synergy.NORMAL)
  },
  [Blessing.ANCIENT_POWER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "ancient_power",
    grantsPokemonImmediately: true
  },
  [Blessing.SEASONAL_HERD]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "seasonal_herd",
    grantsPokemonImmediately: true
  },
  [Blessing.SILVER_SPOON]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "silver_spoon",
    grantsPokemonImmediately: true
  },
  [Blessing.ICE_SPEAR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "ice_spear",
    grantsPokemonImmediately: true
  },
  [Blessing.FROST_GEAR]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "frost_gear",
    grantsPokemonImmediately: true
  },
  [Blessing.SHUTTLE_BUS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "shuttle_bus",
    grantsPokemonImmediately: true
  },
  [Blessing.PLUNDER]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "plunder",
    grantsPokemonImmediately: true
  },
  [Blessing.BURNING_FORCE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "burning_force",
    grantsPokemonImmediately: false
  },
  [Blessing.SPIKY_GUARD]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "spiky_guard",
    grantsPokemonImmediately: false
  },
  [Blessing.DRILL_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "drill",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.DRILL_I,
      Blessing.DRILL_II
    )
  },
  [Blessing.DRILL_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "drill",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.DRILL_I,
      Blessing.DRILL_II
    )
  },
  [Blessing.SHATTER_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shatter",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.SHATTER_I,
      Blessing.SHATTER_II
    )
  },
  [Blessing.SHATTER_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shatter",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.SHATTER_I,
      Blessing.SHATTER_II
    )
  },
  [Blessing.SURGE_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "surge",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.SURGE_I,
      Blessing.SURGE_II
    )
  },
  [Blessing.SURGE_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "surge",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.SURGE_I,
      Blessing.SURGE_II
    )
  },
  [Blessing.EMPOWER_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "empower",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.EMPOWER_I,
      Blessing.EMPOWER_II
    )
  },
  [Blessing.EMPOWER_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "empower",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.EMPOWER_I,
      Blessing.EMPOWER_II
    )
  },
  [Blessing.LONE_WOLF]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "lone_wolf",
    grantsPokemonImmediately: false
  },
  [Blessing.PARTING_GIFT]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "parting_gift",
    grantsPokemonImmediately: false
  },
  [Blessing.REVEILLE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "reveille",
    grantsPokemonImmediately: false
  },
  [Blessing.REQUIEM]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "requiem",
    grantsPokemonImmediately: false
  },
  [Blessing.CRITICAL_RUSH_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "critical_rush",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.CRITICAL_RUSH_I,
      Blessing.CRITICAL_RUSH_II
    )
  },
  [Blessing.CRITICAL_RUSH_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "critical_rush",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.CRITICAL_RUSH_I,
      Blessing.CRITICAL_RUSH_II
    )
  },
  [Blessing.CRITICAL_PATH_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "critical_path",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.CRITICAL_PATH_I,
      Blessing.CRITICAL_PATH_II
    )
  },
  [Blessing.CRITICAL_PATH_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "critical_path",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.CRITICAL_PATH_I,
      Blessing.CRITICAL_PATH_II
    )
  },
  [Blessing.PULSE_SHIELD_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "pulse_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.PULSE_SHIELD_I,
      Blessing.PULSE_SHIELD_II
    )
  },
  [Blessing.PULSE_SHIELD_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "pulse_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.PULSE_SHIELD_I,
      Blessing.PULSE_SHIELD_II
    )
  },
  [Blessing.MINIMALIST_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "minimalist",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.MINIMALIST_I,
      Blessing.MINIMALIST_II
    )
  },
  [Blessing.MINIMALIST_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "minimalist",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.MINIMALIST_I,
      Blessing.MINIMALIST_II
    )
  },
  [Blessing.GEAR_SHIELD_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gear_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.GEAR_SHIELD_I,
      Blessing.GEAR_SHIELD_II
    )
  },
  [Blessing.GEAR_SHIELD_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "gear_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.GEAR_SHIELD_I,
      Blessing.GEAR_SHIELD_II
    )
  },
  [Blessing.HEART_SHIELD_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "heart_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.HEART_SHIELD_I,
      Blessing.HEART_SHIELD_II
    )
  },
  [Blessing.HEART_SHIELD_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "heart_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.HEART_SHIELD_I,
      Blessing.HEART_SHIELD_II
    )
  },
  [Blessing.LAYERED_ARMOR]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "layered_armor",
    grantsPokemonImmediately: false
  },
  [Blessing.MORPH_BALL]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "morph_ball",
    grantsPokemonImmediately: false
  },
  [Blessing.ORB_WAND]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "orb_wand",
    grantsPokemonImmediately: false
  },
  [Blessing.LIFE_PRICE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [4],
    icon: "life_price",
    grantsPokemonImmediately: false
  },
  [Blessing.SHADY_PRICE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shady_price",
    grantsPokemonImmediately: false
  },
  [Blessing.RANK_UP]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "rank_up",
    grantsPokemonImmediately: false
  },
  [Blessing.PARK_BENCH]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "park_bench",
    grantsPokemonImmediately: true,
    benchSlotsRequired: PARK_BENCH_WATER_POKEMONS,
    synergy: Synergy.WATER
  },
  [Blessing.MAGIC_SHIELD_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "magic_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.MAGIC_SHIELD_I,
      Blessing.MAGIC_SHIELD_II
    )
  },
  [Blessing.MAGIC_SHIELD_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "magic_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.MAGIC_SHIELD_I,
      Blessing.MAGIC_SHIELD_II
    )
  },
  [Blessing.BRUTE_SHIELD_I]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "brute_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.BRUTE_SHIELD_I,
      Blessing.BRUTE_SHIELD_II
    )
  },
  [Blessing.BRUTE_SHIELD_II]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "brute_shield",
    grantsPokemonImmediately: false,
    isAvailable: areBlessingVariantsAvailable(
      Blessing.BRUTE_SHIELD_I,
      Blessing.BRUTE_SHIELD_II
    )
  },
  [Blessing.STAR_GUARD]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "star_guard",
    grantsPokemonImmediately: false
  },
  [Blessing.MACHINE_RESIDUE]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "machine_residue",
    grantsPokemonImmediately: true,
    synergy: Synergy.ARTIFICIAL
  },
  [Blessing.CALCULATED_OFFENCE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "calculated_offence",
    grantsPokemonImmediately: false
  },
  [Blessing.ROBIN_GEMS]: {
    tier: BlessingTier.GOLD,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "robin_gems",
    grantsPokemonImmediately: false
  },
  [Blessing.POTION]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [12],
    icon: "health_increase",
    grantsPokemonImmediately: false
  },
  [Blessing.POCKET_DAYCARE]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "egg",
    grantsPokemonImmediately: true
  },
  [Blessing.TRANSFORM]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "transform",
    grantsPokemonImmediately: true
  },
  [Blessing.TAXES]: {
    tier: BlessingTier.SILVER,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "robber_hand",
    grantsPokemonImmediately: false
  },
  [Blessing.ROCKY_BEGINNINGS]: {
    tier: BlessingTier.SILVER,
    availableAtStages: [4],
    icon: "rock",
    grantsPokemonImmediately: true,
    benchSlotsRequired: ROCKY_BEGINNINGS_POKEMONS,
    synergy: Synergy.ROCK
  },
  [Blessing.HEATRANS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.RAYQUAZAS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.MEWS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.GROUDONS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.ARTICUNOS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.GIRATINAS_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },
  [Blessing.KYOGRES_SONG]: {
    tier: BlessingTier.GOLD,
    availableAtStages: [12],
    icon: "instrument",
    grantsPokemonImmediately: false
  },

  [Blessing.MIDNIGHT_SUN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "midnight_sun",
    grantsPokemonImmediately: false,
    synergies: [Synergy.DARK, Synergy.LIGHT]
  },
  [Blessing.STEAM_ENGINE]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "steam_engine",
    grantsPokemonImmediately: false,
    synergies: [Synergy.FIRE, Synergy.ELECTRIC]
  },
  [Blessing.CONVERGENT_PARADOX]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: [4],
    icon: "convergent_paradox",
    grantsPokemonImmediately: false,
    synergies: [Synergy.ARTIFICIAL, Synergy.FOSSIL]
  },
  [Blessing.CRYSTAL_EXOSKELETON]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "crystal_exoskeleton",
    grantsPokemonImmediately: false,
    synergies: [Synergy.ROCK, Synergy.BUG]
  },
  [Blessing.BLIGHTED_GARDEN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "blighted_garden",
    grantsPokemonImmediately: false,
    synergies: [Synergy.FLORA, Synergy.POISON]
  },
  [Blessing.MONSTROUS_GLUTTONY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "monstrous_gluttony",
    grantsPokemonImmediately: false,
    synergies: [Synergy.MONSTER, Synergy.GOURMET]
  },
  [Blessing.SHEDDING_SCALES]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "shedding_scales",
    grantsPokemonImmediately: true,
    synergies: [Synergy.DRAGON, Synergy.FLYING]
  },
  [Blessing.FROZEN_OCEAN]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "frozen_ocean",
    grantsPokemonImmediately: false,
    synergies: [Synergy.AQUATIC, Synergy.ICE]
  },
  [Blessing.MAGICAL_METAL]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "magical_metal",
    grantsPokemonImmediately: false,
    synergies: [Synergy.STEEL, Synergy.FAIRY]
  },
  [Blessing.FURY_UNLEASHED]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "fury_unleashed",
    grantsPokemonImmediately: false,
    synergies: [Synergy.FIGHTING, Synergy.WILD]
  },
  [Blessing.HUMAN_HORROR]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "human_horror",
    grantsPokemonImmediately: false,
    synergies: [Synergy.GHOST, Synergy.HUMAN]
  },
  [Blessing.HYDRATED_CELLS]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "hydrated_cells",
    grantsPokemonImmediately: false,
    synergies: [Synergy.WATER, Synergy.AMORPHOUS]
  },
  [Blessing.SYMBIOTIC_SYMPHONY]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "symbiotic_symphony",
    grantsPokemonImmediately: false,
    synergies: [Synergy.GRASS, Synergy.SOUND]
  },
  [Blessing.EARTHEN_BARRIER]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "earthen_barrier",
    grantsPokemonImmediately: false,
    synergies: [Synergy.GROUND, Synergy.NORMAL]
  },
  [Blessing.MIND_RUSH]: {
    tier: BlessingTier.PRISMATIC,
    availableAtStages: BLESSING_SELECTION_STAGES,
    icon: "mind_rush",
    grantsPokemonImmediately: false,
    synergies: [Synergy.PSYCHIC, Synergy.FIELD]
  }
}

for (const blessing of Object.keys(SYNERGY_BLESSING_GIFT) as Blessing[]) {
  Blessings[blessing].grantsPokemonImmediately = true
}

export const BLESSING_TIER_CHANCES_FIRST: { [tier in BlessingTier]: number } = {
  [BlessingTier.SILVER]: 0.4,
  [BlessingTier.GOLD]: 0.5,
  [BlessingTier.PRISMATIC]: 0.1
}

// a Prismatic after a Silver makes the Silver pick it followed irrelevant, and
// with only two selections there is no third round to recover a Silver-Silver
export const BLESSING_TIER_CHANCES_AFTER: {
  [previous in BlessingTier]: { [tier in BlessingTier]: number }
} = {
  [BlessingTier.SILVER]: {
    [BlessingTier.SILVER]: 0.2,
    [BlessingTier.GOLD]: 0.75,
    [BlessingTier.PRISMATIC]: 0.05
  },
  [BlessingTier.GOLD]: {
    [BlessingTier.SILVER]: 0.25,
    [BlessingTier.GOLD]: 0.5,
    [BlessingTier.PRISMATIC]: 0.25
  },
  [BlessingTier.PRISMATIC]: {
    [BlessingTier.SILVER]: 0.5,
    [BlessingTier.GOLD]: 0.3,
    [BlessingTier.PRISMATIC]: 0.2
  }
}

export function rollBlessingTier(
  blessingsUnderTest: Blessing[] = [],
  previousTier?: BlessingTier
): BlessingTier {
  // sandbox mode wants the real odds across the whole set, so only the
  // under-test list derives its own
  const tierChances =
    blessingsUnderTest.length > 0 && !BLESSING_SANDBOX_MODE
      ? tierChancesForBlessingsUnderTest(blessingsUnderTest)
      : previousTier
        ? BLESSING_TIER_CHANCES_AFTER[previousTier]
        : BLESSING_TIER_CHANCES_FIRST
  return randomWeighted(tierChances) ?? BlessingTier.SILVER
}

export function peekGreedyWishTier(
  player: Player,
  tier: BlessingTier
): BlessingTier {
  if (!player.greedyWishPending) return tier
  if (tier === BlessingTier.SILVER) return BlessingTier.GOLD
  return BlessingTier.PRISMATIC
}

// Silver has no tier below it, so the loan takes that selection away instead
export function applyLoanSharkTier(
  player: Player,
  tier: BlessingTier
): BlessingTier | null {
  if (!player.loanSharkPending) return tier
  player.loanSharkPending = false
  if (tier === BlessingTier.SILVER) return null
  return tier === BlessingTier.PRISMATIC
    ? BlessingTier.GOLD
    : BlessingTier.SILVER
}

/* called once the selection is certain to be offered, so a wish is never spent
   on a tier that turns out to have nothing left to propose */
export function consumeGreedyWishTier(
  player: Player,
  tier: BlessingTier
): BlessingTier {
  if (!player.greedyWishPending) return tier
  const upgradedTier = peekGreedyWishTier(player, tier)
  player.greedyWishPending = false
  if (tier === BlessingTier.PRISMATIC) {
    player.addBlessingGold(GREEDY_WISH_PRISMATIC_GOLD)
  }
  return upgradedTier
}

function tierChancesForBlessingsUnderTest(blessingsUnderTest: Blessing[]): {
  [tier in BlessingTier]: number
} {
  const chances = {
    [BlessingTier.SILVER]: 0,
    [BlessingTier.GOLD]: 0,
    [BlessingTier.PRISMATIC]: 0
  }
  blessingsUnderTest.forEach((blessing) => {
    chances[Blessings[blessing].tier] = 1
  })
  return chances
}

export const BLESSING_SANDBOX_MODE: boolean = false

function getMaxOptionsPerFamily(family: BlessingFamily, stage: number) {
  return stage === BLESSING_SELECTION_STAGES[0] &&
    SYNERGY_FAMILIES.includes(family)
    ? BLESSING_MAX_SYNERGY_FAMILY_OPTIONS_AT_FIRST_STAGE
    : BLESSING_MAX_OPTIONS_PER_FAMILY
}

function isFamilyCapReached(
  alreadyDrawn: Blessing[],
  candidate: Blessing,
  stage: number
) {
  const { family } = Blessings[candidate]
  if (family === undefined) return false
  return (
    alreadyDrawn.filter((blessing) => Blessings[blessing].family === family)
      .length >= getMaxOptionsPerFamily(family, stage)
  )
}

export function getBlessingSynergy(blessing: Blessing): Synergy | undefined {
  return Blessings[blessing].synergy
}

// a Combo or a Gym Trainer bridges a pair rather than naming one synergy, but
// it is still a synergy pick and shares the same option cap
function isSynergyRelatedBlessing(blessing: Blessing): boolean {
  const { synergy, synergies } = Blessings[blessing]
  return synergy !== undefined || synergies !== undefined
}

function isSynergyOptionCapReached(
  alreadyDrawn: Blessing[],
  candidate: Blessing,
  maxSynergyOptions: number
) {
  if (!isSynergyRelatedBlessing(candidate)) return false
  return (
    alreadyDrawn.filter(isSynergyRelatedBlessing).length >= maxSynergyOptions
  )
}

export function getMaxSynergyBlessingOptions(stage: number) {
  return stage >= BLESSING_SYNERGY_GATED_STAGE
    ? BLESSING_MAX_SYNERGY_OPTIONS_AFTER_GATE
    : BLESSING_MAX_SYNERGY_OPTIONS_BEFORE_GATE
}

export function getMaxItemBlessingOptions(stage: number) {
  return BLESSING_MAX_ITEM_OPTIONS_BY_STAGE[stage] ?? 1
}

function isItemOptionCapReached(
  alreadyDrawn: Blessing[],
  candidate: Blessing,
  maxItemOptions: number
) {
  if (!Blessings[candidate].isItemBlessing) return false
  return (
    alreadyDrawn.filter((blessing) => Blessings[blessing].isItemBlessing)
      .length >= maxItemOptions
  )
}

function isHeroOptionCapReached(alreadyDrawn: Blessing[], candidate: Blessing) {
  if (!isHeroBlessing(candidate)) return false
  return (
    alreadyDrawn.filter(isHeroBlessing).length >= BLESSING_MAX_HERO_OPTIONS
  )
}

// these reach a pool only once the pick that unlocks them has been made, and
// that pick has no other payoff, so they take a slot rather than a chance
const GUARANTEED_BLESSINGS: Blessing[] = [Blessing.GYM_LEADER]

export function drawBlessingOptions(
  pool: Blessing[],
  amount: number,
  maxSynergyOptions: number,
  maxItemOptions: number,
  stage: number
): Blessing[] {
  const isGuaranteed = (blessing: Blessing) =>
    GUARANTEED_BLESSINGS.includes(blessing)
  const remaining = shuffleArray(pool.filter((b) => !isGuaranteed(b)))
  const drawn: Blessing[] = pool.filter(isGuaranteed).slice(0, amount)
  while (drawn.length < amount && remaining.length > 0) {
    const candidate = remaining.pop()!
    if (isFamilyCapReached(drawn, candidate, stage)) continue
    if (isSynergyOptionCapReached(drawn, candidate, maxSynergyOptions)) continue
    if (isItemOptionCapReached(drawn, candidate, maxItemOptions)) continue
    if (isHeroOptionCapReached(drawn, candidate)) continue
    drawn.push(candidate)
  }
  return drawn
}

// the shop stays locked while a Wish is offered, so the shop cannot be scouted
// or spent before committing to a Wish
export function isBlessingChoicePending(
  choices: Iterable<{ type: string }> | undefined
): boolean {
  if (!choices) return false
  for (const choice of choices) {
    if (choice.type === "blessing") return true
  }
  return false
}

// a Wish still waiting as a reroll spare counts, it can be shown any moment
function hasBeenOffered(player: Player, blessing: Blessing) {
  return (
    player.blessings.includes(blessing) ||
    player.offeredBlessings.includes(blessing) ||
    [...player.choices].some((choice) =>
      choice.rerollCandidates.includes(blessing)
    )
  )
}

// an unanswered selection counts, or two left open could each give one
function hasDuoBlessingOwnedOrPending(player: Player) {
  const isDuo = (blessing: Blessing) =>
    Blessings[blessing].isDuoBlessing === true
  return (
    player.blessings.some(isDuo) ||
    [...player.choices].some(
      (choice) =>
        choice.blessings.some(isDuo) || choice.rerollCandidates.some(isDuo)
    )
  )
}

function isDuoRequirementMet(
  blessing: Blessing,
  player: Player,
  partner: Player | undefined
) {
  const { isDuoBlessing, isOfferedToOnePerPair } = Blessings[blessing]
  if (!isDuoBlessing) return true
  if (!partner?.alive || hasDuoBlessingOwnedOrPending(player)) return false
  return !isOfferedToOnePerPair || !hasBeenOffered(partner, blessing)
}

export function getBlessingsAvailable(
  tier: BlessingTier,
  stage: number,
  player: Player,
  partner: Player | undefined,
  blessingsUnderTest: Blessing[] = []
): Blessing[] {
  const isTesting = blessingsUnderTest.length > 0
  return (Object.keys(Blessings) as Blessing[]).filter((blessing) => {
    const definition = Blessings[blessing]
    return (
      definition.tier === tier &&
      player.blessings?.includes(blessing) !== true &&
      isDuoRequirementMet(blessing, player, partner) &&
      (isTesting === false ||
        BLESSING_SANDBOX_MODE ||
        blessingsUnderTest.includes(blessing)) &&
      (isTesting ||
        BLESSING_SANDBOX_MODE ||
        definition.availableAtStages.includes(stage)) &&
      isSynergyRequirementMet(definition, player, stage) &&
      (isTesting || isHeroRequirementMet(blessing, player, stage)) &&
      (isTesting || !player.offeredBlessings.includes(blessing)) &&
      (isTesting ||
        !isHeroBlessing(blessing) ||
        !player.blessings?.some(isHeroBlessing)) &&
      (definition.isAvailable?.(player, stage, partner) ?? true)
    )
  })
}
