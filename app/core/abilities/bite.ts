import {
  Blessing,
  JOLLY_ROGER_ABILITY_KO_GOLD,
  MAX_LODGED_FANGS,
  REGROWING_FANGS_DAMAGE_PER_FANG,
  SHRAPNEL_FANGS_ARMOR_BREAK_DURATION
} from "../../types/enum/Blessing"
import { AttackType } from "../../types/enum/Game"
import { Passive } from "../../types/enum/Passive"
import { distanceC } from "../../utils/distance"
import type { Board } from "../board"
import { stealGoldOnKO } from "../jolly-roger"
import type { PokemonEntity } from "../pokemon-entity"
import { AbilityStrategy } from "./ability-strategy"

export class BiteStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damageMultiplier = [3, 4, 5, 10][pokemon.stars - 1] ?? 10
    const ripsFangs = pokemon.heroBlessings.has(Blessing.REGROWING_FANGS)
    const rippedFangs = ripsFangs ? target.lodgedFangs : 0
    const damage = Math.ceil(
      damageMultiplier *
        pokemon.atk *
        (1 + REGROWING_FANGS_DAMAGE_PER_FANG * rippedFangs)
    )
    const healFactor = 0.5
    if (ripsFangs) target.lodgedFangs = 0
    const { takenDamage, death } = target.handleSpecialDamage(
      damage,
      board,
      AttackType.SPECIAL,
      pokemon,
      crit,
      false
    )
    pokemon.handleHeal(Math.ceil(healFactor * takenDamage), pokemon, 1, crit)
    if (takenDamage > 0) target.status.triggerFlinch(5000, target, pokemon)
    if (death && pokemon.heroBlessings.has(Blessing.JOLLY_ROGER)) {
      stealGoldOnKO(pokemon, target, JOLLY_ROGER_ABILITY_KO_GOLD)
    }
    if (rippedFangs === MAX_LODGED_FANGS && !pokemon.isGhostOpponent) {
      pokemon.player?.advanceMegaQuest(Blessing.REGROWING_FANGS)
    }
    if (rippedFangs > 0 && pokemon.passive === Passive.MEGA_FERALIGATR) {
      throwShrapnelFangs(pokemon, board, target, rippedFangs)
    }
  }
}

function throwShrapnelFangs(
  pokemon: PokemonEntity,
  board: Board,
  bitten: PokemonEntity,
  fangs: number
) {
  const struckEnemies: PokemonEntity[] = []
  board.forEach((x, y, enemy) => {
    if (enemy && enemy !== bitten && enemy.team !== pokemon.team) {
      struckEnemies.push(enemy)
    }
  })
  const distanceToBitten = (enemy: PokemonEntity) =>
    distanceC(
      bitten.positionX,
      bitten.positionY,
      enemy.positionX,
      enemy.positionY
    )
  struckEnemies
    .sort((a, b) => distanceToBitten(a) - distanceToBitten(b))
    .slice(0, fangs)
    .forEach((enemy) => {
      pokemon.broadcastAbility({
        skill: "SHRAPNEL_FANGS",
        positionX: bitten.positionX,
        positionY: bitten.positionY,
        targetX: enemy.positionX,
        targetY: enemy.positionY
      })
      enemy.status.triggerArmorReduction(
        SHRAPNEL_FANGS_ARMOR_BREAK_DURATION,
        enemy
      )
    })
}
