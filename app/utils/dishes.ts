import { DishByPkm } from "../config/game/dishes"
import type { IPokemon } from "../types"
import { Blessing } from "../types/enum/Blessing"
import { Item, Mushrooms, NonSpecialBerries, Sweets } from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { isIn } from "./array"
import { pickNRandomIn, randomWeighted } from "./random"

const MUSHROOM_WEIGHTS = {
  [Item.TINY_MUSHROOM]: 77,
  [Item.BIG_MUSHROOM]: 20,
  [Item.BALM_MUSHROOM]: 3
}

const TRUFFLE_COTTAGE_MUSHROOM_WEIGHTS = {
  [Item.TINY_MUSHROOM]: 60,
  [Item.BIG_MUSHROOM]: 30,
  [Item.BALM_MUSHROOM]: 10
}

export function getChefDish(chef: IPokemon): Item | null | undefined {
  if (chef.items.has(Item.COOKING_POT)) return Item.HEARTY_STEW
  if (
    chef.name.startsWith("ARCEUS") ||
    chef.name === Pkm.KECLEON ||
    chef.items.has(Item.GOURMET_MEMORY)
  ) {
    return Item.SANDWICH
  }
  return DishByPkm[chef.name]
}

export function isDishCookedByChef(dish: Item, chef: IPokemon): boolean {
  const chefDish = getChefDish(chef)
  if (chefDish === Item.BERRIES) return NonSpecialBerries.includes(dish)
  if (chefDish === Item.MUSHROOMS) return isIn(Mushrooms, dish)
  if (chefDish === Item.SWEETS) return isIn(Sweets, dish)
  return chefDish === dish
}

// BERRIES, MUSHROOMS and SWEETS stand for a random pick from their family
export function rollCookedDishes(
  dish: Item,
  count: number,
  chef: IPokemon
): Item[] {
  if (dish === Item.BERRIES) {
    return pickNRandomIn(
      NonSpecialBerries.filter((berry) => chef.items.has(berry) === false),
      count
    )
  }
  if (dish === Item.MUSHROOMS) {
    return Array.from(
      { length: count },
      () =>
        randomWeighted(
          chef.truffleCottagePet
            ? TRUFFLE_COTTAGE_MUSHROOM_WEIGHTS
            : MUSHROOM_WEIGHTS
        ) ?? Item.TINY_MUSHROOM
    )
  }
  if (dish === Item.SWEETS) return pickNRandomIn(Sweets, count)
  return Array.from({ length: count }, () => dish)
}

export function getDishCapacity(pokemon: IPokemon): number {
  return pokemon.items.has(Item.BIG_EATER_BELT) ? 2 : 1
}

export function canEatMoreDishes(
  pokemon: IPokemon,
  blessings?: Blessing[]
): boolean {
  /* FESTIVE_PICNIC fills every mouth at the start of the phase, so a cook would
     never find a free one: its handout can always be replaced instead */
  if (
    blessings?.includes(Blessing.FESTIVE_PICNIC) &&
    pokemon.festivePicnicDish != null
  ) {
    return true
  }
  return pokemon.canEat || pokemon.dishes.size < getDishCapacity(pokemon)
}
