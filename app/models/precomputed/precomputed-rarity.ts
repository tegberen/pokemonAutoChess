import { Rarity } from "../../types/enum/Game"
import type { Pkm } from "../../types/enum/Pokemon"
import type { IPrecomputedPokemon } from "../../types/interfaces/PokemonData"
import { precomputedPokemonsImplemented } from "./precomputed-pokemons"

console.time("precompute-rarity")

const rarities = Object.keys(Rarity) as Rarity[]
const data = Object.fromEntries<IPrecomputedPokemon[]>(
  rarities.map((r) => [r, []])
) as { [r in Rarity]: IPrecomputedPokemon[] }

precomputedPokemonsImplemented.forEach((pokemon) => {
  data[pokemon.rarity].push(pokemon)
})

//logger.debug(data)

export const PRECOMPUTED_POKEMONS_PER_RARITY = {} as {
  [key in Rarity]: Pkm[]
}

for (const r in data) {
  PRECOMPUTED_POKEMONS_PER_RARITY[r] = data[r]
    .sort(indexSort)
    .map((p) => p.name)
}

console.timeEnd("precompute-rarity")

function indexSort(a: IPrecomputedPokemon, b: IPrecomputedPokemon) {
  const aIndex = parseFloat(a.index.replace("-", "."))
  const bIndex = parseFloat(b.index.replace("-", "."))
  return aIndex - bIndex
}
