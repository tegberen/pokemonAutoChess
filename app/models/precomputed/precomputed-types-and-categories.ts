import { isProdigyPokemon } from "../../config/game/synergies"
import { Rarity } from "../../types/enum/Game"
import { type Pkm, PkmFamily } from "../../types/enum/Pokemon"
import { isMegaEvolutionLocked } from "../../types/enum/SpecialGameRule"
import { Synergy } from "../../types/enum/Synergy"
import { precomputedPokemonsImplemented } from "./precomputed-pokemons"

console.time("precompute-types-and-categories")

const data: Partial<
  Record<
    Synergy,
    {
      pokemons: Pkm[]
      uniquePokemons: Pkm[]
      legendaryPokemons: Pkm[]
      additionalPokemons: Pkm[]
      unlockablePokemons: Pkm[]
      specialPokemons: Pkm[]
    }
  >
> = {}

precomputedPokemonsImplemented.forEach((pokemon) => {
  // only the Key Stone makes these, so a family must not be listed under a
  // synergy that only its Mega has (Slowpoke under ROCK through Mega Slowbro)
  if (isMegaEvolutionLocked(pokemon.name)) return
  const types: Synergy[] = [...pokemon.types]
  // PRODIGY comes from the Hatchery Wish rather than the Pokemon's own types
  if (isProdigyPokemon(pokemon)) types.push(Synergy.PRODIGY)
  types.forEach((type: Synergy) => {
    if (type in data === false) {
      data[type] = {
        pokemons: [],
        uniquePokemons: [],
        legendaryPokemons: [],
        additionalPokemons: [],
        unlockablePokemons: [],
        specialPokemons: []
      }
    }

    /* checked before rarity: an unlockable is unlockable whatever its rarity,
       and REGIGIGAS would otherwise be listed as an ordinary legendary */
    if (pokemon.unlockable) {
      if (
        !data[type]!.unlockablePokemons.some(
          (p) => PkmFamily[p] === PkmFamily[pokemon.name]
        )
      ) {
        data[type]!.unlockablePokemons.push(pokemon.name)
      }
    } else if (pokemon.rarity === Rarity.UNIQUE) {
      data[type]!.uniquePokemons.push(pokemon.name)
    } else if (pokemon.rarity === Rarity.LEGENDARY) {
      data[type]!.legendaryPokemons.push(pokemon.name)
    } else if (pokemon.rarity === Rarity.SPECIAL) {
      data[type]!.specialPokemons.push(pokemon.name)
    } else if (pokemon.additional) {
      if (
        !data[type]!.additionalPokemons.some(
          (p) => PkmFamily[p] === PkmFamily[pokemon.name]
        )
      ) {
        data[type]!.additionalPokemons.push(pokemon.name)
      }
    } else if (
      !data[type]!.pokemons.some(
        (p) => PkmFamily[p] === PkmFamily[pokemon.name]
      )
    ) {
      data[type]!.pokemons.push(pokemon.name)
    }
  })
})

export const PRECOMPUTED_POKEMONS_PER_TYPE_AND_CATEGORY = data as {
  [key in Synergy]: {
    pokemons: Pkm[]
    uniquePokemons: Pkm[]
    legendaryPokemons: Pkm[]
    additionalPokemons: Pkm[]
    unlockablePokemons: Pkm[]
    specialPokemons: Pkm[]
  }
}

//logger.debug(data)

console.timeEnd("precompute-types-and-categories")
