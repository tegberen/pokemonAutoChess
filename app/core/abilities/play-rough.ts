import { Blessing } from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class PlayRoughStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const castStars = pokemon.heroBlessings.has(Blessing.SUCKER_CRUNCH)
      ? 1
      : pokemon.stars
    const damage = [30, 60, 120, 150, 300][castStars - 1] ?? 300
    target.status.triggerCharm(2500, target, pokemon, false)
    target.handleSpecialDamage(
      damage,
      board,
      AttackType.SPECIAL,
      pokemon,
      crit
    )
  }
}
