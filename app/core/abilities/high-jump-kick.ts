import { Blessing } from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import { Item } from "../../types/enum/Item"
import { Pkm, PkmFamily } from "../../types/enum/Pokemon"
import { max } from "../../utils/number"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class HighJumpKickStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [15, 30, 45, 90][pokemon.stars - 1] ?? 90
    const ppStolen = max([40, 40, 70, 140][pokemon.stars - 1] ?? 140)(target.pp)
    if (target.items.has(Item.TWIST_BAND) === false) {
      pokemon.addPP(ppStolen, pokemon, 0, false)
      target.addPP(-ppStolen, pokemon, 0, false)
      target.count.manaBurnCount++
      if (
        PkmFamily[pokemon.name] === Pkm.BUNEARY &&
        !pokemon.isGhostOpponent
      ) {
        pokemon.ppStolenWithHighJumpKick += ppStolen
        pokemon.player?.recordMegaQuestBest(
          Blessing.SCRAPPY,
          pokemon.ppStolenWithHighJumpKick
        )
      }
    }
    target.handleSpecialDamage(damage, board, AttackType.SPECIAL, pokemon, crit)
  }
}
