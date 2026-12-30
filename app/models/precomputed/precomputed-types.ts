import type { Pkm } from "../../types/enum/Pokemon"
import { Synergy } from "../../types/enum/Synergy"
import type { IPrecomputedPokemon } from "../../types/interfaces/PokemonData"
import { precomputedPokemonsImplemented } from "./precomputed-pokemons"

console.time("precompute-types")

const synergies = Object.keys(Synergy) as Synergy[]
const dataAll = Object.fromEntries<IPrecomputedPokemon[]>(
  synergies.map((s) => [s, []])
) as { [s in Synergy]: IPrecomputedPokemon[] }

precomputedPokemonsImplemented.forEach((pokemon) => {
  pokemon.types.forEach((type) => {
    dataAll[type].push(pokemon)
  })
})

export const PRECOMPUTED_POKEMONS_PER_TYPE = {} as {
  [key in Synergy]: Pkm[]
}

for (const s in dataAll) {
  PRECOMPUTED_POKEMONS_PER_TYPE[s] = dataAll[s]
    .sort(indexSort)
    .map((p) => p.name)
}

function indexSort(a: IPrecomputedPokemon, b: IPrecomputedPokemon) {
  const aIndex = parseFloat(a.index.replace("-", "."))
  const bIndex = parseFloat(b.index.replace("-", "."))
  return aIndex - bIndex
}

console.timeEnd("precompute-types")
