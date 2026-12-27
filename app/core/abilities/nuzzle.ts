import { NUZZLE_CONTACT_MS } from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

export class NuzzleStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    const destination = board.getFarthestTargetCoordinateAvailablePlace(pokemon)
    target = destination?.target ?? target
    super.process(pokemon, board, target, crit, true)

    const damage = [25, 50, 100, 200][pokemon.stars - 1] ?? 200
    const duration = [3000, 3000, 3000, 6000][pokemon.stars - 1] ?? 6000

    pokemon.broadcastAbility({
      targetX: target.positionX,
      targetY: target.positionY,
      casterId: pokemon.id,
      data: {
        destinationX: destination?.x ?? pokemon.positionX,
        destinationY: destination?.y ?? pokemon.positionY
      }
    })

    if (destination) {
      pokemon.setTarget(destination.target)
      pokemon.moveTo(destination.x, destination.y, board, false)
      // no basic attack before the dash arrives
      pokemon.cooldown = NUZZLE_CONTACT_MS
    }

    pokemon.commands.push(
      new DelayedCommand(() => {
        if (pokemon.hp <= 0 || target.hp <= 0) return
        // the contact comes after the cast, but its KO is the ability's
        const wasProcessingAbility = pokemon.isProcessingAbility
        pokemon.isProcessingAbility = true
        target.status.triggerParalysis(duration, target, pokemon)
        target.handleSpecialDamage(
          damage,
          board,
          AttackType.SPECIAL,
          pokemon,
          crit,
          true
        )
        pokemon.isProcessingAbility = wasProcessingAbility
      }, NUZZLE_CONTACT_MS)
    )
  }
}
