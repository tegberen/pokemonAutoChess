import {
  getSecretBazaarHeal,
  SECRET_BAZAAR_GOLD,
  SECRET_BAZAAR_GOLD_IF_BENCH_FULL,
  SECRET_BAZAAR_SWEETS,
  SECRET_BAZAAR_TAILORED_GEM_CHANCE,
  SECRET_BAZAAR_TICKETS,
  SECRET_BAZAAR_TRAVEL_ITEMS,
  type SecretBazaarStall,
  type SecretBazaarVisitor
} from "../config/game/secret-bazaar"
import { SynergyTiersThresholds } from "../config/game/synergies"
import type Player from "../models/colyseus-models/player"
import type GameRoom from "../rooms/game-room"
import type GameState from "../rooms/states/game-state"
import {
  Item,
  Sweets,
  type SynergyGem,
  SynergyGems,
  SynergyGivenByGem
} from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { healPlayerLife } from "../utils/player-life"
import { chance, pickNRandomIn, pickRandomIn } from "../utils/random"

export function grantSecretBazaarReward(
  stall: SecretBazaarStall,
  player: Player,
  state: GameState,
  room: GameRoom
) {
  if (stall === Pkm.MIME_JR) {
    healPlayerLife(player, getSecretBazaarHeal(state.gameMode), state)
    return
  }
  if (player.isBot) return
  if (stall === Pkm.SHEDINJA) {
    player.items.push(...SECRET_BAZAAR_TRAVEL_ITEMS)
    player.hasLegendaryReroll = true
  } else if (stall === Pkm.LICKILICKY) {
    player.items.push(...SECRET_BAZAAR_TICKETS)
  } else if (state.secretBazaarVisitor !== "") {
    openVisitorBag(state.secretBazaarVisitor, player, room)
  }
}

function openVisitorBag(
  visitor: SecretBazaarVisitor,
  player: Player,
  room: GameRoom
) {
  switch (visitor) {
    case Pkm.SPINDA:
      player.items.push(
        ...pickNRandomIn([...new Set(Sweets)], SECRET_BAZAAR_SWEETS)
      )
      break
    case Pkm.SABLEYE:
      giveGem(player)
      break
    case Pkm.CHIMECHO:
      if (!room.miniGame.grantCarouselPokemon(player, Pkm.DITTO, room)) {
        giveGold(player, SECRET_BAZAAR_GOLD_IF_BENCH_FULL)
      }
      break
    case Pkm.MEOWTH:
      giveGold(player, SECRET_BAZAAR_GOLD)
      break
    case Pkm.MUNCHLAX:
      player.items.push(Item.PICNIC_SET)
      break
    case Pkm.MAKUHITA:
      player.items.push(Item.BRONZE_DOJO_TICKET)
      break
  }
}

function giveGold(player: Player, amount: number) {
  player.addMoney(amount, true, null)
  player.showIncomePopup?.(amount)
}

// gems of the active synergies that are not at their highest level yet
export function getGemsOfUnfinishedSynergies(player: Player): SynergyGem[] {
  return SynergyGems.filter((gem) => {
    const synergy = SynergyGivenByGem[gem]
    const level = player.synergies.get(synergy) ?? 0
    const thresholds = SynergyTiersThresholds[synergy]
    return level >= thresholds[0] && level < thresholds.at(-1)!
  })
}

export function grantSynergyGem(player: Player, gem: SynergyGem) {
  const synergy = SynergyGivenByGem[gem]
  player.bonusSynergies.set(
    synergy,
    (player.bonusSynergies.get(synergy) ?? 0) + 1
  )
  player.items.push(gem)
  player.updateSynergies()
}

function giveGem(player: Player) {
  const gemsOfUnfinishedSynergies = getGemsOfUnfinishedSynergies(player)
  const isTailored =
    gemsOfUnfinishedSynergies.length > 0 &&
    chance(SECRET_BAZAAR_TAILORED_GEM_CHANCE)
  grantSynergyGem(
    player,
    pickRandomIn(isTailored ? gemsOfUnfinishedSynergies : SynergyGems)
  )
}
