import { RarityCost } from "../config/game/shop"
import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { IPokemon, IPokemonEntity } from "../types"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import {
  findTideGuardian,
  isOnBench,
  isTideGuardianSlotUnlocked
} from "../utils/board"
import { pickRandomIn } from "../utils/random"
import { schemaValues } from "../utils/schemas"

export function getUnitScore(pokemon: IPokemonEntity | IPokemon) {
  let score = 0
  score += 100 * pokemon.items.size
  score += 10 * pokemon.stars
  score += RarityCost[pokemon.rarity]
  return score
}

export function getStrongestUnit<T extends IPokemon | IPokemonEntity>(
  pokemons: T[]
): T {
  /*
    strongest is defined as:
    1) number of items
    2) stars level
    3) rarity cost
    */
  const pokemonScores = pokemons.map((pokemon) => getUnitScore(pokemon))
  const bestScore = Math.max(...pokemonScores)
  return pickRandomIn(pokemons.filter((p, i) => pokemonScores[i] === bestScore))
}

export function getStrongestUnitOfFamily<T extends IPokemon | IPokemonEntity>(
  pokemons: T[],
  family: Pkm
): T | undefined {
  const members = pokemons.filter((p) => PkmFamily[p.name] === family)
  return members.length === 0 ? undefined : getStrongestUnit(members)
}

// the Tide Guardian is the hero only when nobody of its family is on the board,
// the same rule as when it dives into a fight
export function getFieldedHeroOfFamily(
  player: Player,
  family: Pkm
): Pokemon | undefined {
  const heroOnBoard = getStrongestUnitOfFamily(
    schemaValues(player.board).filter((pokemon) => !isOnBench(pokemon)),
    family
  )
  if (heroOnBoard) return heroOnBoard
  if (!isTideGuardianSlotUnlocked(player.synergies)) return undefined
  const guardian = findTideGuardian(player.board)
  return guardian && PkmFamily[guardian.name] === family ? guardian : undefined
}

export function getStrongestUnits<T extends IPokemon | IPokemonEntity>(
  pokemons: T[],
  n: number
): T[] {
  const pokemonScores = pokemons.map((pokemon) => getUnitScore(pokemon))
  return pokemons
    .map((p, i) => ({ p, score: pokemonScores[i] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.p)
}
