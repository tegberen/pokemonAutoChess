import { Blessing } from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import { type Board, effectInLine } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class AuraSphereStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [25, 50, 100, 200][pokemon.stars - 1] ?? 200
    const allyShield = [20, 40, 80][pokemon.stars - 1] ?? 80
    const shieldsAllies = pokemon.heroBlessings.has(Blessing.AURA_READER)
    effectInLine(board, pokemon, target, (cell) => {
      const reached = cell.value
      if (reached == null) return
      if (reached.team !== pokemon.team) {
        reached.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit
        )
        reached.status.triggerSilence(3000, reached, pokemon)
      } else if (shieldsAllies && reached !== pokemon) {
        const shieldBefore = reached.shield
        reached.addShield(allyShield, pokemon, 1, crit)
        if (!pokemon.isGhostOpponent) {
          pokemon.player?.advanceMegaQuest(
            Blessing.AURA_READER,
            reached.shield - shieldBefore
          )
        }
      }
    })
  }
}
