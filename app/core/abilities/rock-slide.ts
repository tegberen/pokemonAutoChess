import {
  ROCK_SLIDE_HOP_MS,
  ROCK_SLIDE_PEBBLE,
  ROCK_SLIDE_STONE_HITS_MS,
  ROCK_SLIDE_STONES_BY_STAR
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { chance, pickNRandomIn } from "../../utils/random"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const HOP_CHANCE = 0.5
const HOP_DAMAGE_RATIO = 0.5

export class RockSlideStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit)
    const damage = [30, 60, 120, 150, 300][pokemon.stars - 1] ?? 300
    const maxNeighbours = [1, 2, 3, 4, 5][pokemon.stars - 1] ?? 5
    const stoneCount = ROCK_SLIDE_STONES_BY_STAR[pokemon.stars - 1] ?? 6
    const lastStone = stoneCount - 1
    // the boulder hops first, and the pebble is too small to hit anyone
    const hoppingStones = Array.from({ length: stoneCount }, (_, i) => i)
      .filter((stone) => stone === lastStone || stone !== ROCK_SLIDE_PEBBLE)
      .reverse()

    const adjacentEnemies = board
      .getAdjacentCells(target.positionX, target.positionY)
      .map((cell) => cell.value)
      .filter(
        (entity): entity is PokemonEntity =>
          entity !== undefined && entity.team !== pokemon.team && entity.hp > 0
      )
    pickNRandomIn(adjacentEnemies, maxNeighbours)
      .filter(() => chance(HOP_CHANCE, pokemon))
      .forEach((struck, index) => {
        const stone = hoppingStones[index]
        pokemon.broadcastAbility({
          skill: "ROCK_SLIDE_HOP",
          targetX: struck.positionX,
          targetY: struck.positionY,
          casterId: pokemon.id,
          data: { stone }
        })
        struck.commands.push(
          new DelayedCommand(() => {
            if (struck.hp <= 0) return
            // the stone lands after the cast, but its KO is the ability's
            const wasProcessingAbility = pokemon.isProcessingAbility
            pokemon.isProcessingAbility = true
            struck.handleSpecialDamage(
              damage * HOP_DAMAGE_RATIO,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
            pokemon.isProcessingAbility = wasProcessingAbility
          }, ROCK_SLIDE_STONE_HITS_MS[stone] + ROCK_SLIDE_HOP_MS)
        )
      })
    target.handleSpecialDamage(damage, board, AttackType.SPECIAL, pokemon, crit)
  }
}
