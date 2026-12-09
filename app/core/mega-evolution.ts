import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { MegaWish } from "../types/enum/Blessing"

export function megaEvolveWithMegaStone(
  player: Player,
  pokemon: Pokemon,
  megaWish: MegaWish
) {
  const mega = player.transformPokemon(pokemon, megaWish.mega)
  mega.supercharged = pokemon.supercharged
  mega.chosenOne = pokemon.chosenOne
  // Crystal Guardian: an already crystallized Steelix can be charging another
  // rock, which a form change drops
  mega.awakeningRock = pokemon.awakeningRock
  mega.awakeningCharge = pokemon.awakeningCharge
  if (mega.awakeningRock !== "") player.updateWeatherRocks()
}
