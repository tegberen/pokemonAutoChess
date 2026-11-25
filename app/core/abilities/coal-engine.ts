import {
  INCINERATE_FLIGHT_MS,
  INCINERATE_RELEASE_MS,
  TAR_SHOT_FLIGHT_MS,
  TAR_SHOT_STAGGER_MS,
  TAR_SHOT_WINDUP_MS
} from "../../config/game/abilities"
import { AttackType } from "../../types/enum/Game"
import { distanceC } from "../../utils/distance"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const TAR_SHOT_DEBUFF_MS = 5000
// each tile away gives 10% less; the far corner of the board still gets 30%
const STEAM_ENGINE_REACH_TILES = 10
const STEAM_ENGINE_PUFF_MS_PER_TILE = 60

export class CoalEngineStrategy extends AbilityStrategy {
  process(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    super.process(pokemon, board, target, crit, true)
    switch (pokemon.count.ult % 3) {
      case 1:
        this.steamEngine(pokemon, board)
        break
      case 2:
        this.tarShot(pokemon, board, target, crit)
        break
      default:
        this.incinerate(pokemon, board, target, crit)
    }
  }

  tarShot(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    const speedLoss = [5, 10, 20, 40][pokemon.stars - 1] ?? 40
    const ballCount = [1, 2, 3, 4][pokemon.stars - 1] ?? 4
    const tarredEnemies = new Set<PokemonEntity>()
    board
      .getClosestEnemies(pokemon.positionX, pokemon.positionY, target.team)
      .slice(0, ballCount)
      .forEach((enemy, index) => {
        const landingX = enemy.positionX
        const landingY = enemy.positionY
        const launchMs = TAR_SHOT_WINDUP_MS + index * TAR_SHOT_STAGGER_MS
        pokemon.broadcastAbility({
          skill: "TAR_SHOT",
          targetX: landingX,
          targetY: landingY,
          delay: launchMs
        })
        pokemon.commands.push(
          new DelayedCommand(() => {
            board
              .getAdjacentCells(landingX, landingY, true)
              .forEach(({ value: splashed }) => {
                if (
                  !splashed ||
                  splashed.team === pokemon.team ||
                  splashed.hp <= 0 ||
                  tarredEnemies.has(splashed)
                ) {
                  return
                }
                tarredEnemies.add(splashed)
                splashed.status.triggerBurn(
                  TAR_SHOT_DEBUFF_MS,
                  splashed,
                  pokemon
                )
                splashed.status.triggerArmorReduction(
                  TAR_SHOT_DEBUFF_MS,
                  splashed
                )
                splashed.addSpeed(-speedLoss, pokemon, 1, crit)
              })
          }, launchMs + TAR_SHOT_FLIGHT_MS)
        )
      })
  }

  steamEngine(pokemon: PokemonEntity, board: Board) {
    const speedGain = [10, 20, 40, 80][pokemon.stars - 1] ?? 80
    pokemon.broadcastAbility({ skill: "STEAM_ENGINE" })
    board.forEach((x, y, ally) => {
      if (!ally || ally.team !== pokemon.team || ally.hp <= 0) return
      const tilesAway = distanceC(x, y, pokemon.positionX, pokemon.positionY)
      if (tilesAway >= STEAM_ENGINE_REACH_TILES) return
      const share =
        (STEAM_ENGINE_REACH_TILES - tilesAway) / STEAM_ENGINE_REACH_TILES
      ally.addSpeed(Math.round(speedGain * share), pokemon, 0, false)
      if (ally !== pokemon) {
        pokemon.broadcastAbility({
          skill: "STEAM_ENGINE_PUFF",
          positionX: x,
          positionY: y,
          targetX: x,
          targetY: y,
          delay: tilesAway * STEAM_ENGINE_PUFF_MS_PER_TILE
        })
      }
    })
  }

  incinerate(
    pokemon: PokemonEntity,
    board: Board,
    target: PokemonEntity,
    crit: boolean
  ) {
    const damage = [20, 40, 80, 160][pokemon.stars - 1] ?? 160
    const landingX = target.positionX
    const landingY = target.positionY
    pokemon.broadcastAbility({ skill: "INCINERATE_CHARGE" })
    pokemon.broadcastAbility({
      skill: "INCINERATE",
      targetX: landingX,
      targetY: landingY,
      delay: INCINERATE_RELEASE_MS
    })
    pokemon.commands.push(
      new DelayedCommand(() => {
        board
          .getAdjacentCells(landingX, landingY, true)
          .forEach(({ x, y, value: enemy }) => {
            if (!enemy || enemy.team === pokemon.team || enemy.hp <= 0) return
            if (x !== landingX || y !== landingY) {
              pokemon.broadcastAbility({
                skill: "INCINERATE_SPLASH",
                positionX: x,
                positionY: y,
                targetX: x,
                targetY: y
              })
            }
            enemy.handleSpecialDamage(
              enemy.status.burn ? damage * 2 : damage,
              board,
              AttackType.SPECIAL,
              pokemon,
              crit
            )
          })
      }, INCINERATE_RELEASE_MS + INCINERATE_FLIGHT_MS)
    )
  }
}
