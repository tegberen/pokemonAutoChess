import type { MapSchema } from "@colyseus/schema"
import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { Wanderer } from "../models/colyseus-models/wanderer"
import { SynergyTiers } from "../config/game/synergies"
import PokemonFactory from "../models/pokemon-factory"
import type GameRoom from "../rooms/game-room"
import type GameState from "../rooms/states/game-state"
import {
  Blessing,
  BOUNTIFUL_HARVEST_STAGES_SKIPPED,
  DOUBLE_TROUBLE_RARITIES,
  ITEM_DUPLICATION_COPIES,
  ITEM_DUPLICATION_STAGES_BETWEEN_COPIES,
  MIRROR_IMAGE_STATS_PER_STAR
} from "../types/enum/Blessing"
import type { EffectEnum } from "../types/enum/Effect"
import {
  DoubleUpTradeableItems,
  type Item,
  ItemComponentsNoScarf,
  ItemsTinkatonCanCopy,
  SynergyGems,
  SynergyGivenByGem
} from "../types/enum/Item"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import type { Synergy } from "../types/enum/Synergy"
import {
  TINKATON_READY,
  WandererBehavior,
  WandererType
} from "../types/enum/Wanderer"
import { isIn } from "../utils/array"
import {
  getBenchSize,
  getFirstAvailablePositionInBench,
  isOnBenchOutsideTideGuardianSlot
} from "../utils/board"
import { min } from "../utils/number"
import type { Effect } from "./effects/effect"
import type { PokemonEntity } from "./pokemon-entity"

export function hasBlessingInPair(
  state: GameState,
  player: Player,
  blessing: Blessing
): boolean {
  return (
    player.blessings.includes(blessing) ||
    state.getDoubleUpPartner(player)?.blessings.includes(blessing) === true
  )
}

export function canOfferForTrade(
  state: GameState,
  player: Player,
  item: Item
): boolean {
  return isIn(SynergyGems, item)
    ? hasBlessingInPair(state, player, Blessing.JEWELLERY_EXCHANGE)
    : DoubleUpTradeableItems.includes(item)
}

export function areTradeOffersCompatible(
  state: GameState,
  player: Player,
  item: Item,
  partnerItem: Item
): boolean {
  if (isIn(SynergyGems, item) || isIn(SynergyGems, partnerItem)) {
    return isIn(SynergyGems, item) && isIn(SynergyGems, partnerItem)
  }
  return (
    ItemComponentsNoScarf.includes(item) ===
      ItemComponentsNoScarf.includes(partnerItem) ||
    hasBlessingInPair(state, player, Blessing.UNFAIR_TRADES)
  )
}

// a gem gives its synergy through bonusSynergies, so that level moves with it
export function moveSynergyOfTradedGem(
  giver: Player,
  receiver: Player,
  item: Item
) {
  if (!isIn(SynergyGems, item)) return
  const synergy = SynergyGivenByGem[item]
  giver.bonusSynergies.set(
    synergy,
    min(0)((giver.bonusSynergies.get(synergy) ?? 0) - 1)
  )
  receiver.bonusSynergies.set(
    synergy,
    (receiver.bonusSynergies.get(synergy) ?? 0) + 1
  )
}

export function spawnTinkatonForItemCopies(player: Player) {
  player.tinkatonCopiesLeft = ITEM_DUPLICATION_COPIES
  player.spawnWanderingPokemon({
    pkm: Pkm.TINKATON,
    shiny: false,
    type: WandererType.TINKATON_COPY,
    behavior: WandererBehavior.SPECTATE,
    data: TINKATON_READY
  })
}

export function sendItemCopyToPartner(
  state: GameState,
  player: Player,
  item: Item
) {
  if (state.finale || !ItemsTinkatonCanCopy.includes(item)) return
  const partner = state.getDoubleUpPartner(player)
  const tinkaton = getTinkaton(player)
  if (!partner?.alive || tinkaton?.data !== TINKATON_READY) return
  partner.items.push(item)
  player.tinkatonCopiesLeft--
  if (player.tinkatonCopiesLeft > 0) {
    tinkaton.data = ITEM_DUPLICATION_STAGES_BETWEEN_COPIES.toString()
  } else {
    player.wanderers.delete(tinkaton.id)
  }
}

export function advanceTinkatonRest(player: Player) {
  const tinkaton = getTinkaton(player)
  if (!tinkaton || tinkaton.data === TINKATON_READY) return
  tinkaton.data = (Number(tinkaton.data) - 1).toString()
}

export function getTinkaton(player: Player): Wanderer | undefined {
  return [...player.wanderers.values()].find(
    ({ type }) => type === WandererType.TINKATON_COPY
  )
}

// Croagunk and Tinkaton stay all game, the other wanderers leave every stage
export function clearPassingWanderers(player: Player) {
  ;[...player.wanderers.values()].forEach(({ id, type }) => {
    if (
      type !== WandererType.CROAGUNK_TRADE &&
      type !== WandererType.TINKATON_COPY
    ) {
      player.wanderers.delete(id)
    }
  })
}

export function isFieldedByPartner(
  state: GameState,
  player: Player,
  name: Pkm
): boolean {
  const partner = state.getDoubleUpPartner(player)
  if (!partner?.alive) return false
  return [...partner.board.values()].some(
    (pokemon) =>
      PkmFamily[pokemon.name] === PkmFamily[name] &&
      !isOnBenchOutsideTideGuardianSlot(pokemon)
  )
}

export function addMirrorImageStats(entity: PokemonEntity) {
  const { attack, abilityPower, defense, specialDefense, maxHP } =
    MIRROR_IMAGE_STATS_PER_STAR
  entity.addAttack(attack * entity.stars, entity, 0, false)
  entity.addAbilityPower(abilityPower * entity.stars, entity, 0, false)
  entity.addDefense(defense * entity.stars, entity, 0, false)
  entity.addSpecialDefense(specialDefense * entity.stars, entity, 0, false)
  entity.addMaxHP(maxHP * entity.stars, entity, 0, false)
}

// the partner's own fight, as long as it runs apart from the crier's
export function getPartnerTeamToCheer(
  crier: PokemonEntity
): MapSchema<PokemonEntity> | undefined {
  const { simulation, player } = crier
  const state = simulation.room?.state
  if (!state || !player || crier.isGhostOpponent) return
  const partner = state.getDoubleUpPartner(player)
  if (!partner?.alive) return
  if (!hasBlessingInPair(state, player, Blessing.CHEERLEADERS)) return
  const partnerFight = state.simulations.get(partner.simulationId)
  if (!partnerFight?.started || partnerFight.finished) return
  if (partnerFight === simulation) return
  return partnerFight.bluePlayerId === partner.id
    ? partnerFight.blueTeam
    : partnerFight.redTeam
}

const STATS_GIVEN_BY_SYNERGIES = [
  "atk",
  "def",
  "speDef",
  "ap",
  "speed",
  "maxHP",
  "hp",
  "shield",
  "critChance",
  "critPower",
  "dodge",
  "luck",
  "range"
] as const

export interface SynergyGain {
  stats: number[]
  effects: EffectEnum[]
  effectsSet: Effect[]
}

export function recordSynergyGain(
  entity: PokemonEntity,
  effect: EffectEnum,
  applyEffect: () => void
) {
  const statsBefore = STATS_GIVEN_BY_SYNERGIES.map((stat) => entity[stat])
  const effectsBefore = new Set(entity.effects)
  const effectsSetBefore = new Set(entity.effectsSet)
  applyEffect()
  entity.synergyGains.set(effect, {
    stats: STATS_GIVEN_BY_SYNERGIES.map(
      (stat, index) => entity[stat] - statsBefore[index]
    ),
    effects: [...entity.effects].filter((added) => !effectsBefore.has(added)),
    effectsSet: [...entity.effectsSet].filter(
      (added) => !effectsSetBefore.has(added)
    )
  })
}

export function takeBackSynergyGain(entity: PokemonEntity, synergy: Synergy) {
  SynergyTiers[synergy].forEach((effect) => {
    const gain = entity.synergyGains.get(effect)
    if (!gain) return
    STATS_GIVEN_BY_SYNERGIES.forEach((stat, index) => {
      entity[stat] -= gain.stats[index]
    })
    gain.effects.forEach((added) => entity.effects.delete(added))
    gain.effectsSet.forEach((added) => entity.effectsSet.delete(added))
    entity.synergyGains.delete(effect)
  })
}

export function queueDoubleTroubleGift(
  pokemonBeforeEvolution: Pokemon,
  pokemonEvolved: Pokemon,
  player: Player
) {
  if (
    player.blessings?.includes(Blessing.DOUBLE_TROUBLE) &&
    pokemonBeforeEvolution.stars === 2 &&
    pokemonEvolved.stars === 3 &&
    DOUBLE_TROUBLE_RARITIES.includes(pokemonEvolved.rarity)
  ) {
    player.doubleTroubleGifts.push(pokemonBeforeEvolution.name)
  }
}

// a gift waits for as long as the partner's bench is full
export function deliverDoubleTroubleGifts(state: GameState, room: GameRoom) {
  if (state.finale) return
  state.players.forEach((player) => {
    if (player.doubleTroubleGifts.length === 0) return
    const partner = state.getDoubleUpPartner(player)
    if (!partner?.alive) return
    const freeBenchX = getFirstAvailablePositionInBench(
      partner.board,
      getBenchSize(partner.blessings)
    )
    if (freeBenchX === null) return
    const gift = PokemonFactory.createPokemonFromName(
      player.doubleTroubleGifts.shift()!,
      partner
    )
    gift.positionX = freeBenchX
    gift.positionY = 0
    partner.board.set(gift.id, gift)
    gift.onAcquired(partner)
    partner.updateSynergies()
    room.checkEvolutionsAfterPokemonAcquired(partner.id)
  })
}

export function getBerryTreeStageOnceEmptied(player: Player): number {
  return player.blessings?.includes(Blessing.BOUNTIFUL_HARVEST)
    ? BOUNTIFUL_HARVEST_STAGES_SKIPPED
    : 0
}
