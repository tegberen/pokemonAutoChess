import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { Blessing } from "../types/enum/Blessing"
import { Pkm } from "../types/enum/Pokemon"
import { getFieldedHeroOfFamily } from "./unit-score"

// the Onix line member Crystal Guardian empowers, picked like a hero champion.
// It is the only unit that also crystallises on the Tide Guardian chair
export function isCrystalGuardian(pokemon: Pokemon, player: Player): boolean {
  if (!player.blessings?.includes(Blessing.CRYSTAL_GUARDIAN)) return false
  return getFieldedHeroOfFamily(player, Pkm.ONIX)?.id === pokemon.id
}
