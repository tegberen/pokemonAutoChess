import { AttackType } from "../../types/enum/Game"
import { distanceC } from "../../utils/distance"
import type { Board } from "../board"
import { OnMoveEffect } from "../effects/effect"
import { getMoveSpeed } from "../move-speed"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"
import { castAbility } from "./cast"

class PursuitEffect extends OnMoveEffect {
  pursuerId: string
  chasePending = false
  constructor(pursuer: PokemonEntity) {
    super(({ oldX, oldY, newX, newY, pokemon: target, board }) => {
      if (
        this.chasePending ||
        pursuer.pursuitMarkedTargetId !== target.id ||
        pursuer.hp <= 0 ||
        target.hp <= 0 ||
        !pursuer.canMove ||
        pursuer.status.locked ||
        distanceC(oldX, oldY, newX, newY) <= 1 ||
        distanceC(pursuer.positionX, pursuer.positionY, newX, newY) <= 1
      ) {
        return
      }
      const landing = board.getClosestAvailablePlace(newX, newY)
      if (!landing) return
      pursuer.orientation = board.orientation(
        pursuer.positionX,
        pursuer.positionY,
        landing.x,
        landing.y,
        pursuer,
        undefined
      )
      pursuer.moveTo(landing.x, landing.y, board, false)
      pursuer.setTarget(target)
      const moveCooldown = Math.round(500 / getMoveSpeed(pursuer))
      this.chasePending = true
      pursuer.commands.push(
        new DelayedCommand(() => {
          this.chasePending = false
          if (pursuer.hp > 0 && target.hp > 0) {
            castAbility(new PursuitStrategy(), pursuer, board, target)
          }
        }, moveCooldown)
      )
    })
    this.pursuerId = pursuer.id
  }
}

export function pursue(
  pokemon: PokemonEntity,
  board: Board,
  target: PokemonEntity,
  crit: boolean
) {
  const damage = [35, 70, 140, 280][pokemon.stars - 1] ?? 280
  target.handleSpecialDamage(damage, board, AttackType.SPECIAL, pokemon, crit)
  pokemon.pursuitMarkedTargetId = target.id
  const alreadyMarkedByPokemon = [...target.effectsSet.values()].some(
    (effect) =>
      effect instanceof PursuitEffect && effect.pursuerId === pokemon.id
  )
  if (!alreadyMarkedByPokemon) {
    target.effectsSet.add(new PursuitEffect(pokemon))
  }
}

export class PursuitStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    pursue(pokemon, board, target, crit)
  }
}
