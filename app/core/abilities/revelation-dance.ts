import { AttackType } from "../../types/enum/Game"
import { Pkm } from "../../types/enum/Pokemon"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class RevelationDanceStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)

    const damage = [10, 20, 30, 60][pokemon.stars - 1] ?? 60
    const speedBuff = [3, 6, 10, 15][pokemon.stars - 1] ?? 15
    const atkBuff = [2, 4, 6, 10][pokemon.stars - 1] ?? 10
    const speDefBuff = [2, 4, 6, 10][pokemon.stars - 1] ?? 10
    const shieldBuff = [10, 20, 40, 80][pokemon.stars - 1] ?? 80

    board
      .getCellsInRange(
        pokemon.positionX,
        pokemon.positionY,
        pokemon.range,
        false
      )
      .forEach(({ value }) => {
        if (!value) return
        if (value.team !== pokemon.team) {
          value.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          return
        }
        switch (pokemon.name) {
          case Pkm.ORICORIO_BAILE:
            value.addSpeed(speedBuff, pokemon, 1, crit)
            break
          case Pkm.ORICORIO_POMPOM:
            value.addAttack(atkBuff, pokemon, 1, crit)
            break
          case Pkm.ORICORIO_PA_U:
            value.addSpecialDefense(speDefBuff, pokemon, 1, crit)
            break
          case Pkm.ORICORIO_SENSU:
            value.addShield(shieldBuff, pokemon, 1, crit)
            break
        }
      })
  }
}
