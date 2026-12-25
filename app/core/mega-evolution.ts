import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import type { MegaForm } from "../types/enum/Blessing"
import { onMegaCharizardEvolved } from "./fated-flame"

export function megaEvolveWithMegaStone(
  player: Player,
  pokemon: Pokemon,
  megaForm: MegaForm
) {
  const mega = player.transformPokemon(pokemon, megaForm.mega)
  mega.supercharged = pokemon.supercharged
  onMegaCharizardEvolved(player, mega.name)
  keepIgnition(player, pokemon, mega)
  mega.chosenOne = pokemon.chosenOne
  // Crystal Guardian: an already crystallized Steelix can be charging another
  // rock, which a form change drops
  mega.awakeningRock = pokemon.awakeningRock
  mega.awakeningCharge = pokemon.awakeningCharge
  if (mega.awakeningRock !== "") player.updateWeatherRocks()
}

function keepIgnition(player: Player, pokemon: Pokemon, mega: Pokemon) {
  mega.ignitionCooldown = pokemon.ignitionCooldown
  if (!player.ignitedPokemonIds.includes(pokemon.id)) return
  player.ignitedPokemonIds.push(mega.id)
  mega.setIgnited(true, player.fireShardVersion)
}
