import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { MegaForm } from "../types/enum/Blessing"

export function megaEvolveWithMegaStone(
  player: Player,
  pokemon: Pokemon,
  megaForm: MegaForm
) {
  const mega = player.transformPokemon(pokemon, megaForm.mega)
  mega.supercharged = pokemon.supercharged
  mega.chosenOne = pokemon.chosenOne
  // Crystal Guardian: an already crystallized Steelix can be charging another
  // rock, which a form change drops
  mega.awakeningRock = pokemon.awakeningRock
  mega.awakeningCharge = pokemon.awakeningCharge
  if (mega.awakeningRock !== "") player.updateWeatherRocks()
}
