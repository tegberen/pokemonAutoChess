import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import {
  Blessing,
  ICEBREAKER_LUCK_ON_KO,
  ICEBREAKER_SPEED_ON_KO
} from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { getPiercingFlightMs, hitOnImpact } from "./hit-on-impact"

export class WaveSplashStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    // User shrouds itself in water, gaining [20,SP]% of its max HP as SHIELD, then slams into the target with its whole body to inflict [20,SP]% of its max HP as SPECIAL
    const shieldPercent = [0.2, 0.2, 0.2, 0.5][pokemon.stars - 1] ?? 0.5
    const shieldAmount = Math.round(pokemon.maxHP * shieldPercent)
    pokemon.addShield(shieldAmount, pokemon, 1, crit)
    const isBlessed = pokemon.heroBlessings?.has(Blessing.ICEBREAKER)
    const damage = Math.round(pokemon.maxHP * shieldPercent)
    const flightMs = getPiercingFlightMs(
      pokemon,
      target,
      PROJECTILE_TIMINGS.WAVE_SPLASH
    )
    hitOnImpact(pokemon, flightMs, () => {
      if (target.hp <= 0) return
      const { death } = target.handleSpecialDamage(
        isBlessed && target.status.freeze ? 9999 : damage,
        board,
        isBlessed && target.status.freeze
          ? AttackType.TRUE
          : AttackType.SPECIAL,
        pokemon,
        crit
      )
      if (isBlessed && death) {
        pokemon.addShield(shieldAmount, pokemon, 1, crit)
        pokemon.addLuck(ICEBREAKER_LUCK_ON_KO, pokemon, 0, false)
        pokemon.addSpeed(ICEBREAKER_SPEED_ON_KO, pokemon, 0, false)
      }
    })
  }
}
