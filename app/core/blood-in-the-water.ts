import PokemonFactory from "../models/pokemon-factory"
import {
  BLOOD_IN_THE_WATER_SHARPEDO_CHANCE,
  MEGA_SHARPEDO_HEAL_RATIO
} from "../types/enum/Blessing"
import { Passive } from "../types/enum/Passive"
import { Pkm } from "../types/enum/Pokemon"
import { chance } from "../utils/random"
import type { PokemonEntity } from "./pokemon-entity"

export function summonSharkOnFirstWound(
  champion: PokemonEntity,
  wounded: PokemonEntity
) {
  if (wounded.team === champion.team || wounded.hp <= 0) return
  if (champion.enemiesWoundedInTheWater.has(wounded.id)) return
  champion.enemiesWoundedInTheWater.add(wounded.id)

  const { simulation } = champion
  const landing = simulation.getClosestFreeCellToPokemonEntity(champion)
  if (!landing) return
  simulation.addPokemon(
    PokemonFactory.createPokemonFromName(
      chance(BLOOD_IN_THE_WATER_SHARPEDO_CHANCE, champion)
        ? Pkm.SHARPEDO
        : Pkm.CARVANHA,
      champion.player
    ),
    landing.x,
    landing.y,
    champion.team,
    true
  )
}

export function healFromWoundedPrey(
  attacker: PokemonEntity,
  target: PokemonEntity,
  damage: number
) {
  if (damage <= 0 || !target.status.wound || target.team === attacker.team) {
    return
  }
  const hasMegaSharpedo = attacker.simulation.board.cells.some(
    (ally) =>
      ally &&
      ally.team === attacker.team &&
      ally.passive === Passive.MEGA_SHARPEDO &&
      ally.hp > 0
  )
  if (!hasMegaSharpedo) return
  attacker.handleHeal(
    Math.ceil(MEGA_SHARPEDO_HEAL_RATIO * damage),
    attacker,
    0,
    false
  )
}
