import { encodeGhostIncantation } from "../config/game/ghost-incantations"
import type Player from "../models/colyseus-models/player"
import { PlayerBlessings } from "../models/colyseus-models/player-blessings"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { WaterPond } from "../models/colyseus-models/water-pond"
import type {
  IChampionRunPlayer,
  IChampionRunStage,
  IChampionRunUnit
} from "../models/mongo-models/champion-run"
import PokemonFactory from "../models/pokemon-factory"
import type GameState from "../rooms/states/game-state"
import { Emotion } from "../types"
import type { Synergy } from "../types/enum/Synergy"
import { resetArraySchema, schemaValues } from "../utils/schemas"

const UNIT_STATS = [
  "atk",
  "ap",
  "def",
  "speDef",
  "speed",
  "range",
  "maxPP",
  "critChance",
  "critPower",
  "luck",
  "shield"
] as const satisfies (keyof Pokemon & keyof IChampionRunUnit)[]

const UNIT_STATE = [
  "tm",
  "skill",
  "index",
  "stars",
  "evolution",
  "passive",
  "passive2",
  "action",
  "pp",
  "stacks",
  "stacksRequired",
  "supercharged",
  "aura",
  "awakening",
  "awakeningRock",
  "awakeningCharge",
  "supportiveSoul",
  "chosenOne",
  "ignited",
  "ignitionCooldown",
  "wildCardLeader",
  "manifestationLocked",
  "truffleCottagePet",
  "honeyExplorationFriend",
  "oddRemedySize"
] as const satisfies (keyof Pokemon & keyof IChampionRunUnit)[]

// the granted flags keep a later updateSynergies from paying a Wish twice
const PLAYER_STATE = [
  "map",
  "maxInterest",
  "rivalryAttackGained",
  "rivalryMaxHpGained",
  "victoriousCastPending",
  "starShowerFamily",
  "forgottenPvePokemon",
  "holdsRocksWithMegaSteelix",
  "rainbowDropletGranted",
  "fogboundLakeLightGranted",
  "abyssalLegendLugiaGranted",
  "crystalClustersRocksGranted",
  "convergentParadoxAmberGranted",
  "convergentParadoxGenesectGranted",
  "earthenBarrierScarvesGranted",
  "claimedGuildBounty"
] as const satisfies (keyof Player & keyof IChampionRunPlayer)[]

function pickFields<T, K extends keyof T>(
  source: T,
  fields: readonly K[]
): Pick<T, K> {
  const picked = {} as Pick<T, K>
  for (const field of fields) {
    // a run saved before a field existed keeps the default
    if (source[field] !== undefined) picked[field] = source[field]
  }
  return picked
}

function snapshotUnit(pokemon: Pokemon): IChampionRunUnit {
  return {
    name: pokemon.name,
    x: pokemon.positionX,
    y: pokemon.positionY,
    shiny: pokemon.shiny,
    emotion: pokemon.emotion,
    hp: pokemon.maxHP,
    items: schemaValues(pokemon.items),
    types: schemaValues(pokemon.types),
    dishes: schemaValues(pokemon.dishes),
    dishChefMaxHP: Object.fromEntries(pokemon.dishChefMaxHP),
    mountainEggDishes: [...pokemon.mountainEggDishes],
    keptSynergies: [...pokemon.keptSynergies],
    ...pickFields(pokemon, UNIT_STATS),
    ignitionShard: pokemon.ignitionShard,
    ...pickFields(pokemon, UNIT_STATE)
  }
}

function restoreUnit(unit: IChampionRunUnit): Pokemon {
  const pokemon = PokemonFactory.createPokemonFromName(unit.name, {
    emotion: unit.emotion ?? Emotion.NORMAL,
    shiny: !!unit.shiny
  })
  pokemon.positionX = unit.x
  pokemon.positionY = unit.y
  if (unit.types) {
    pokemon.types.clear()
    unit.types.forEach((type) => pokemon.types.add(type))
  }
  unit.items.forEach((item) => pokemon.items.add(item))
  unit.dishes?.forEach((dish) => pokemon.dishes.add(dish))
  pokemon.dishChefMaxHP = new Map(
    Object.entries(unit.dishChefMaxHP ?? {})
  ) as Pokemon["dishChefMaxHP"]
  pokemon.mountainEggDishes = [...(unit.mountainEggDishes ?? [])]
  pokemon.keptSynergies = [...(unit.keptSynergies ?? [])]
  Object.assign(pokemon, pickFields(unit, UNIT_STATE))
  pokemon.ignitionShard = unit.ignitionShard ?? ""
  return pokemon
}

// recorded stats already hold every permanent buff
function restoreUnitStats(pokemon: Pokemon, unit: IChampionRunUnit) {
  pokemon.maxHP = unit.hp
  pokemon.hp = unit.hp
  Object.assign(pokemon, pickFields(unit, UNIT_STATS))
}

function snapshotPlayer(player: Player): IChampionRunPlayer {
  return {
    ...pickFields(player, PLAYER_STATE),
    items: [...player.items],
    synergies: Object.fromEntries(player.synergies.entries()),
    bonusSynergies: Object.fromEntries(player.bonusSynergies),
    rerollCount: player.gameStats.rerollCount,
    fairyWands: [...player.fairyWands],
    fairyWandChoicesRolls: player.fairyWandChoicesRolls.map((roll) => [
      ...roll
    ]),
    blessingWands: [...player.blessingWands],
    weatherRocks: [...player.weatherRocks],
    groundHoles: [...player.groundHoles],
    flowerPots: [...player.flowerPots].map(snapshotUnit),
    flowerPotsSpawnOrder: [...player.flowerPotsSpawnOrder],
    ghostIncantations: player.ghostIncantations.map((incantation) => ({
      ...incantation
    })),
    forgottenPveItems: [...player.forgottenPveItems],
    waterPonds: [...(player.blessingsRef?.waterPonds ?? [])].map((pond) => ({
      pondType: pond.pondType,
      cells: [...pond.cells]
    }))
  }
}

// synergies are copied as they were, never recomputed: updateSynergies also
// hands out and takes back items (wands, rocks, scarves, rods) as tiers move
function restorePlayer(player: Player, saved: IChampionRunPlayer) {
  Object.assign(player, pickFields(saved, PLAYER_STATE))
  resetArraySchema(player.items, saved.items)
  player.synergies.forEach((_, synergy) =>
    player.synergies.set(synergy, saved.synergies[synergy] ?? 0)
  )
  player.bonusSynergies = new Map(
    Object.entries(saved.bonusSynergies ?? {})
  ) as Map<Synergy, number>
  player.gameStats.rerollCount = saved.rerollCount
  resetArraySchema(player.fairyWands, saved.fairyWands)
  player.fairyWandChoicesRolls = saved.fairyWandChoicesRolls.map((roll) => [
    ...roll
  ])
  player.blessingWands = [...saved.blessingWands]
  player.weatherRocks = [...saved.weatherRocks]
  saved.groundHoles.forEach((depth, index) => {
    player.groundHoles[index] = depth
  })
  saved.flowerPots.forEach((pot, index) => {
    const flower = restoreUnit(pot)
    restoreUnitStats(flower, pot)
    player.flowerPots[index] = flower
  })
  player.flowerPotsSpawnOrder = [...saved.flowerPotsSpawnOrder]
  player.ghostIncantations = saved.ghostIncantations.map((incantation) => ({
    ...incantation
  }))
  if (player.ghostIncantationsRef) {
    resetArraySchema(
      player.ghostIncantationsRef.written,
      saved.ghostIncantations.map(encodeGhostIncantation)
    )
  }
  player.forgottenPveItems = [...saved.forgottenPveItems]
  if (player.blessingsRef) {
    resetArraySchema(
      player.blessingsRef.waterPonds,
      saved.waterPonds.map((pond) => new WaterPond(pond.pondType, pond.cells))
    )
  }
  player.effects.update(player.synergies, player.board)
}

function restoreBlessings(
  player: Player,
  state: GameState,
  stage: IChampionRunStage
) {
  const owned =
    state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
  state.blessingsByPlayerId.set(player.id, owned)
  player.blessingsRef = owned
  player.blessings.splice(0, player.blessings.length, ...stage.blessings)
  resetArraySchema(owned.blessings, stage.blessings)
  owned.questProgress.clear()
  for (const [key, value] of Object.entries(
    stage.blessingQuestProgress ?? {}
  )) {
    owned.questProgress.set(key, value)
  }
}

export function snapshotChampionStage(
  player: Player,
  stage: number
): IChampionRunStage {
  return {
    stage,
    level: player.experienceManager.level,
    lightX: player.lightX,
    lightY: player.lightY,
    money: player.money,
    blessings: [...player.blessings],
    blessingQuestProgress: Object.fromEntries(
      player.blessingsRef?.questProgress.entries() ?? []
    ),
    player: snapshotPlayer(player),
    board: schemaValues(player.board).map(snapshotUnit)
  }
}

export function restoreChampionStage(
  player: Player,
  state: GameState,
  stage: IChampionRunStage
) {
  player.experienceManager.level = stage.level
  player.lightX = stage.lightX
  player.lightY = stage.lightY
  // gold-scaling effects read it, and a bot never spends
  if (stage.money !== undefined) player.money = stage.money
  restoreBlessings(player, state, stage)

  player.board.forEach((_, key) => {
    player.board.delete(key)
  })
  const placed = stage.board.map((unit) => {
    const pokemon = restoreUnit(unit)
    player.board.set(pokemon.id, pokemon)
    return { pokemon, unit }
  })

  if (stage.player) restorePlayer(player, stage.player)
  else player.updateSynergies()

  placed.forEach(({ pokemon, unit }) => restoreUnitStats(pokemon, unit))
  // a fight finds the ignited units by id, and these ones have new ids
  player.ignitedPokemonIds = placed
    .filter(({ pokemon }) => pokemon.ignited)
    .map(({ pokemon }) => pokemon.id)
}
