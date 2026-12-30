import { Pkm } from "../../types/enum/Pokemon"
import type { IPrecomputedPokemon } from "../../types/interfaces/PokemonData"
import { schemaValues } from "../../utils/schemas"
import { getPokemonForLookup } from "../colyseus-models/pokemon"

// the client build replaces this file with its result (see esbuild.js), so a
// browser never has to build every Pokemon to open the game
export const PRECOMPUTED_POKEMON_LIST: IPrecomputedPokemon[] = Object.values(
  Pkm
)
  .filter((pkm) => pkm !== Pkm.DEFAULT)
  .map((pkm) => {
    const pokemon = getPokemonForLookup(pkm)
    return {
      name: pokemon.name,
      index: pokemon.index,
      skill: pokemon.skill,
      passive: pokemon.passive,
      passive2: pokemon.passive2,
      stars: pokemon.stars,
      rarity: pokemon.rarity,
      additional: pokemon.additional,
      unlockable: pokemon.unlockable,
      regional: pokemon.regional,
      hp: pokemon.hp,
      atk: pokemon.atk,
      def: pokemon.def,
      speDef: pokemon.speDef,
      speed: pokemon.speed,
      range: pokemon.range,
      maxPP: pokemon.maxPP,
      types: schemaValues(pokemon.types),
      evolution: pokemon.evolution,
      evolutions: pokemon.evolutions
    }
  })
