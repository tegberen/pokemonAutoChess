import {
  HYPER_BEAM_CHARGE_MS,
  HYPER_BEAM_RECOVERY_MS
} from "../../config/game/abilities"
import { Ability } from "../../types/enum/Ability"
import { AttackType } from "../../types/enum/Game"
import { Passive } from "../../types/enum/Passive"
import { Synergy } from "../../types/enum/Synergy"
import type { Board } from "../board"
import { effectInLine } from "../board"

import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"
import { TwisterStrategy } from "./twister"

const megaDragoniteTwister = new TwisterStrategy()

function castTwisterFromDragonFlyingAllies(
  dragonite: PokemonEntity,
  board: Board,
  target: PokemonEntity
) {
  board.cells
    .filter(
      (ally): ally is PokemonEntity =>
        ally != null &&
        ally.team === dragonite.team &&
        ally.hp > 0 &&
        ally.types.has(Synergy.DRAGON) &&
        ally.types.has(Synergy.FLYING)
    )
    .forEach((ally) => {
      // a bonus cast, so the ally keeps the PP it built towards its own ability
      const ppBeforeCast = ally.pp
      megaDragoniteTwister.process(ally, board, target, false)
      ally.pp = ppBeforeCast
    })
}

export class HyperBeamStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    pokemon.cooldown = HYPER_BEAM_CHARGE_MS
    pokemon.broadcastAbility({
      skill: "HYPER_BEAM_CHARGE",
      positionX: pokemon.positionX,
      positionY: pokemon.positionY
    })

    pokemon.commands.push(
      new DelayedCommand(() => {
        const damage = [65, 130, 250, 500][pokemon.stars - 1] ?? 500
        pokemon.broadcastAbility({
          skill: Ability.HYPER_BEAM,
          targetX: target.positionX,
          targetY: target.positionY
        })
        effectInLine(board, pokemon, target, (cell) => {
          if (cell.value != null && cell.value.team !== pokemon.team) {
            cell.value.handleSpecialDamage(
              damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
          }
        })
        // after the damage: a target that revives resets this cooldown
        pokemon.cooldown = Math.max(pokemon.cooldown, HYPER_BEAM_RECOVERY_MS)
        pokemon.status.triggerFatigue(5000, pokemon, pokemon)
        if (pokemon.passive === Passive.MEGA_DRAGONITE && pokemon.hp > 0) {
          castTwisterFromDragonFlyingAllies(pokemon, board, target)
        }
      }, HYPER_BEAM_CHARGE_MS)
    )
  }
}
