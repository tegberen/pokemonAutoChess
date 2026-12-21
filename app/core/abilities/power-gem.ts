import {
  POWER_GEM_BEAM_STAGGER_MS,
  POWER_GEM_BEAM_TRAVEL_MS,
  POWER_GEM_FIRST_BEAM_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class PowerGemStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    const gemCount = [4, 4, 4, 4, 8][pokemon.stars - 1] ?? 8
    pokemon.broadcastAbility({
      targetX: target.positionX,
      targetY: target.positionY,
      data: { gemCount }
    })
    const damagePerGem = pokemon.atk
    for (let gemIndex = 0; gemIndex < gemCount; gemIndex++) {
      pokemon.commands.push(
        new DelayedCommand(
          () => {
            if (target.hp <= 0) return
            target.handleSpecialDamage(
              damagePerGem,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
          },
          POWER_GEM_FIRST_BEAM_MS +
            gemIndex * POWER_GEM_BEAM_STAGGER_MS +
            POWER_GEM_BEAM_TRAVEL_MS
        )
      )
    }
  }
}
