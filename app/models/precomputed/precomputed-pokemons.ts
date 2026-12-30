import { RarityCost } from "../../config"
import { Ability } from "../../types/enum/Ability"
import { Passive } from "../../types/enum/Passive"
import { PRECOMPUTED_POKEMON_LIST } from "./precomputed-pokemon-list"

const sortByRarityAndTier = (a, b) =>
  RarityCost[a.rarity] === RarityCost[b.rarity]
    ? a.stars - b.stars
    : RarityCost[a.rarity] - RarityCost[b.rarity]

export const precomputedPokemons = [...PRECOMPUTED_POKEMON_LIST].sort(
  sortByRarityAndTier
)

// filter out unimplemented pokemons
export const precomputedPokemonsImplemented = precomputedPokemons.filter(
  (pokemon) =>
    pokemon.skill !== Ability.DEFAULT || pokemon.passive !== Passive.NONE
)
