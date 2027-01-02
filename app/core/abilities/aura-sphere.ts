import { PROJECTILE_TIMINGS } from "../../config/game/abilities"
import { CELL_WIDTH } from "../../config/game/board"
import { Blessing } from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import { type Board, effectInLine } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"
import { hitOnImpact } from "./hit-on-impact"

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
    const { charge, pxPerMs, pawPx, firstHitHold } =
      PROJECTILE_TIMINGS.AURASPHERE
    const casterX = pokemon.positionX
    const casterY = pokemon.positionY
    let enemiesPierced = 0
    effectInLine(board, pokemon, target, (cell) => {
      const reached = cell.value
      if (reached == null) return
      if (reached.team !== pokemon.team) {
        const tilesAway = Math.hypot(
          reached.positionX - casterX,
          reached.positionY - casterY
        )
        const flightMs =
          charge +
          Math.max(0, tilesAway * CELL_WIDTH - pawPx) / pxPerMs +
          (enemiesPierced++ > 0 ? firstHitHold : 0)
        hitOnImpact(pokemon, Math.round(flightMs), () => {
          if (reached.hp <= 0) return
          reached.handleSpecialDamage(
            damage,
            board,
            AttackType.SPECIAL,
            pokemon,
            crit
          )
          reached.status.triggerSilence(3000, reached, pokemon)
        })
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
