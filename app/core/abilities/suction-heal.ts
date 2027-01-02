import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { Blessing } from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import { Passive } from "../../types/enum/Passive"
import type { Board } from "../board"
import { getEelevationStat, stealWithEelevation } from "../eelevation"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

export class SuctionHealStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const damage = [15, 30, 60, 80, 120][pokemon.stars - 1] ?? 120
    const cells = board.getCellsInFront(pokemon, target, 2)
    const stolenStat = pokemon.heroBlessings.has(Blessing.EELEVATION)
      ? getEelevationStat(pokemon)
      : undefined

    const { duration, returnDuration } = PROJECTILE_TIMINGS.SUCTION_HEAL
    cells.forEach((cell) => {
      const enemy = cell.value
      if (!enemy || pokemon.team == enemy.team) return
      pokemon.broadcastAbility({
        positionX: pokemon.positionX,
        positionY: pokemon.positionY,
        targetX: enemy.positionX,
        targetY: enemy.positionY
      })
      hitOnImpact(pokemon, duration, () => {
        if (enemy.hp <= 0) return
        if (stolenStat) stealWithEelevation(pokemon, enemy, stolenStat)
        const attack = enemy.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
        hitOnImpact(pokemon, returnDuration, () => {
          if (pokemon.hp <= 0) return
          const { overheal } = pokemon.handleHeal(
            attack.takenDamage * 0.5,
            pokemon,
            0,
            false
          )
          if (overheal > 0 && pokemon.passive === Passive.MEGA_EELEKTROSS) {
            pokemon.addShield(overheal, pokemon, 0, false)
          }
        })
      })
    })
  }
}
