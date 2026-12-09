import { Blessing } from "../../types/enum/Blessing"
import { EffectEnum } from "../../types/enum/Effect"
import { Pkm, PkmFamily } from "../../types/enum/Pokemon"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export function advanceAlakazamQuest(teleported: PokemonEntity) {
  if (teleported.isGhostOpponent) return
  if (PkmFamily[teleported.name] === Pkm.ABRA) return
  teleported.player?.advanceMegaQuest(Blessing.SILVER_SPOON)
}

export class TeleportStrategy extends AbilityStrategy {
  requiresTarget = false
  process(pokemon: PokemonEntity, board: Board, target: null, crit: boolean) {
    super.process(pokemon, board, target, false) // crit is handled with TELEPORT_NEXT_ATTACK effect
    advanceAlakazamQuest(pokemon)
    const safeCell = board.getFlyAwayCell(pokemon)
    if (safeCell) {
      pokemon.moveTo(safeCell.x, safeCell.y, board, false)
      pokemon.effects.add(EffectEnum.TELEPORT_NEXT_ATTACK)
    }
  }
}
