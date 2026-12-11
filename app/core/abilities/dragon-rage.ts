import { Ability } from "../../types/enum/Ability"
import { AttackType } from "../../types/enum/Game"
import { max } from "../../utils/number"
import { OrientationArray, OrientationVector } from "../../utils/orientation"
import type { Board } from "../board"
import { PeriodicEffect } from "../effects/effect"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const DRAGON_RAGE_TICKS = 6
const DRAGON_RAGE_HEAL_RATIO = 0.4

class DragonRageEffect extends PeriodicEffect {
  ticksRemaining = DRAGON_RAGE_TICKS
  // only the SHIELD of this ability turns into HP, never SHIELD from elsewhere
  shieldGiven = 0

  constructor(crit: boolean) {
    super(
      (pokemon: PokemonEntity, board: Board) => {
        this.ticksRemaining--
        if (this.ticksRemaining < 0) {
          pokemon.effectsSet.delete(this)
          this.consumeShield(pokemon)
          return
        }
        this.grantShield(
          pokemon,
          [5, 10, 15, 20][pokemon.stars - 1] ?? 20,
          crit
        )

        OrientationArray.forEach((orientation, index) => {
          const [dx, dy] = OrientationVector[orientation]
          pokemon.commands.push(
            new DelayedCommand(() => {
              pokemon.broadcastAbility({
                skill: Ability.DRAGON_RAGE,
                positionX: pokemon.positionX,
                positionY: pokemon.positionY,
                targetX: pokemon.positionX + dx,
                targetY: pokemon.positionY + dy
              })
            }, 125 * index)
          )
        })

        const damage = [5, 10, 15, 20][pokemon.stars - 1] ?? 20
        board
          .getAdjacentCells(pokemon.positionX, pokemon.positionY)
          .forEach((cell) => {
            if (cell.value && cell.value.team !== pokemon.team) {
              cell.value.handleSpecialDamage(
                damage,
                board,
                AttackType.SPECIAL,
                pokemon,
                crit
              )
            }
          })
      },
      Ability.DRAGON_RAGE,
      1000
    )
  }

  grantShield(pokemon: PokemonEntity, amount: number, crit: boolean) {
    const shieldBefore = pokemon.shield
    pokemon.addShield(amount, pokemon, 1, crit)
    this.shieldGiven += pokemon.shield - shieldBefore
  }

  consumeShield(pokemon: PokemonEntity) {
    const shieldToConvert = max(pokemon.shield)(this.shieldGiven)
    this.shieldGiven = 0
    if (shieldToConvert <= 0) return
    pokemon.addShield(-shieldToConvert, pokemon, 0, false)
    pokemon.handleHeal(
      Math.round(shieldToConvert * DRAGON_RAGE_HEAL_RATIO),
      pokemon,
      0,
      false
    )
  }
}

export class DragonRageStrategy extends AbilityStrategy {
  requiresTarget = false
  process(pokemon: PokemonEntity, board: Board, target: null, crit: boolean) {
    super.process(pokemon, board, target, crit, true)
    let dragonRage = pokemon.getEffects(DragonRageEffect)[0]
    if (dragonRage) {
      dragonRage.consumeShield(pokemon)
      dragonRage.ticksRemaining = DRAGON_RAGE_TICKS
    } else {
      dragonRage = new DragonRageEffect(crit)
      pokemon.effectsSet.add(dragonRage)
    }
    const initialShield = [15, 30, 45, 60][pokemon.stars - 1] ?? 60
    dragonRage.grantShield(pokemon, initialShield, crit)
  }
}
