import { Item } from "../types/enum/Item"
import { Passive } from "../types/enum/Passive"
import type { PokemonEntity } from "./pokemon-entity"

export function isProtectedFromRetaliation(pokemon: PokemonEntity) {
  return (
    pokemon.items.has(Item.PROTECTIVE_PADS) ||
    pokemon.passive === Passive.MEGA_LOPUNNY
  )
}
