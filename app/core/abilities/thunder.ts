import {
  THUNDER_MAX_STRIKES,
  THUNDER_STORM_GATHER_MS,
  THUNDER_STORM_MIN_STARS,
  THUNDER_STRIKE_STAGGER_MS
} from "../../config/game/abilities"
import { Ability } from "../../types/enum/Ability"
import { AttackType } from "../../types/enum/Game"
import { chance, pickNRandomIn } from "../../utils/random"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class ThunderStrategy extends AbilityStrategy {
  requiresTarget = false
  process(pokemon: PokemonEntity, board: Board, target: null, crit: boolean) {
    super.process(pokemon, board, target, crit, true)
    const damage = [25, 50, 100, 200, 400][pokemon.stars - 1] ?? 400
    const enemies = board.cells.filter(
      (cell) => cell && cell.team !== pokemon.team
    ) as PokemonEntity[]
    const targets = pickNRandomIn(enemies, THUNDER_MAX_STRIKES)
    const bringsStorm = pokemon.stars >= THUNDER_STORM_MIN_STARS
    if (bringsStorm) pokemon.broadcastAbility({ skill: "THUNDER_STORM" })
    targets.forEach((tg, index) => {
      tg.commands.push(
        new DelayedCommand(
          () => {
            if (chance(0.3, pokemon)) {
              tg.status.triggerParalysis(3000, tg, pokemon)
            }
            // the bolts land after the cast, but their KO's are the ability's
            const wasProcessingAbility = pokemon.isProcessingAbility
            pokemon.isProcessingAbility = true
            tg.handleSpecialDamage(
              damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
            pokemon.isProcessingAbility = wasProcessingAbility
            tg.broadcastAbility({
              skill: bringsStorm
                ? "THUNDER_STORM_STRIKE"
                : Ability.THUNDER_SHOCK,
              // the last bolt is always the biggest, however few there are
              ap: bringsStorm
                ? THUNDER_MAX_STRIKES - targets.length + index
                : tg.ap,
              targetX: tg.positionX,
              targetY: tg.positionY
            })
          },
          (bringsStorm ? THUNDER_STORM_GATHER_MS : 0) +
            index * THUNDER_STRIKE_STAGGER_MS
        )
      )
    })
  }
}
