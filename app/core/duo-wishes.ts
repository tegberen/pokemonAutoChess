import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import PokemonFactory from "../models/pokemon-factory"
import type GameRoom from "../rooms/game-room"
import type GameState from "../rooms/states/game-state"
import {
  Blessing,
  BOUNTIFUL_HARVEST_STAGES_SKIPPED,
  DOUBLE_TROUBLE_RARITIES
} from "../types/enum/Blessing"
import { getBenchSize, getFirstAvailablePositionInBench } from "../utils/board"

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
