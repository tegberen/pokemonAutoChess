import {
  DRAGON_PULSE_CAST_FLIGHT_MS,
  DRAGON_PULSE_WAVE_FLIGHT_MS
} from "../config/game/abilities"
import { Ability } from "../types/enum/Ability"
import {
  Blessing,
  MEGA_DRAMPA_PARALYSIS_CHANCE,
  MEGA_DRAMPA_PARALYSIS_DURATION,
  MEGA_DRAMPA_PARALYSIS_FACTOR,
  REVERBERATING_THUNDERCLAP_CAST_STARS
} from "../types/enum/Blessing"
import { AttackType, Team } from "../types/enum/Game"
import { Passive } from "../types/enum/Passive"
import { Synergy } from "../types/enum/Synergy"
import { chance } from "../utils/random"
import type { Board } from "./board"
import { OnShieldDepletedEffect } from "./effects/effect"
import type { PokemonEntity } from "./pokemon-entity"
import { DelayedCommand } from "./simulation-command"

const DRAGON_PULSE_AP_PER_HIT = 5
const DRAGON_PULSE_DAMAGE_BY_STAR = [10, 15, 20, 40, 80]

export function castDragonPulseOnFirstShieldBreak(ally: PokemonEntity) {
  let hasCast = false
  ally.effectsSet.add(
    new OnShieldDepletedEffect(({ pokemon, board }) => {
      const isEligible =
        pokemon.types.has(Synergy.NORMAL) || pokemon.types.has(Synergy.DRAGON)
      if (hasCast || !isEligible) return
      const target =
        pokemon.state.getNearestTargetAtSight(pokemon, board)?.target ??
        board.getClosestEnemy(
          pokemon.positionX,
          pokemon.positionY,
          pokemon.team === Team.BLUE_TEAM ? Team.RED_TEAM : Team.BLUE_TEAM
        )
      if (!target) return
      hasCast = true
      pokemon.broadcastAbility({
        skill: Ability.DRAGON_PULSE,
        targetX: target.positionX,
        targetY: target.positionY
      })
      releaseDragonPulse({
        caster: pokemon,
        board,
        target,
        crit: false,
        stars: REVERBERATING_THUNDERCLAP_CAST_STARS,
        casterGainsAP: pokemon.heroBlessings.has(
          Blessing.REVERBERATING_THUNDERCLAP
        )
      })
    })
  )
}

export function recordDrampaQuest(drampa: PokemonEntity) {
  if (
    drampa.isGhostOpponent ||
    !drampa.heroBlessings.has(Blessing.REVERBERATING_THUNDERCLAP)
  ) {
    return
  }
  drampa.player?.recordMegaQuestBest(
    Blessing.REVERBERATING_THUNDERCLAP,
    Math.floor(drampa.ap)
  )
}

export function releaseDragonPulse({
  caster,
  board,
  target,
  crit,
  stars = caster.stars,
  casterGainsAP = true
}: {
  caster: PokemonEntity
  board: Board
  target: PokemonEntity
  crit: boolean
  stars?: number
  casterGainsAP?: boolean
}) {
  const damage = DRAGON_PULSE_DAMAGE_BY_STAR[stars - 1] ?? 80
  const isMegaDrampa = caster.passive === Passive.MEGA_DRAMPA
  const allies = [...caster.simulation.getTeamEntities(caster.team).values()]
  const strongestDrampa = allies.find(
    (ally) =>
      ally !== caster &&
      ally.player === caster.player &&
      ally.heroBlessings.has(Blessing.REVERBERATING_THUNDERCLAP)
  )

  const hit = (enemy: PokemonEntity) => {
    const isParalyzed = isMegaDrampa && enemy.status.paralysis
    enemy.handleSpecialDamage(
      isParalyzed ? damage * MEGA_DRAMPA_PARALYSIS_FACTOR : damage,
      board,
      AttackType.SPECIAL,
      caster,
      crit
    )
    if (
      isMegaDrampa &&
      enemy.hp > 0 &&
      chance(MEGA_DRAMPA_PARALYSIS_CHANCE, caster)
    ) {
      enemy.status.triggerParalysis(
        MEGA_DRAMPA_PARALYSIS_DURATION,
        enemy,
        caster
      )
    }
    if (casterGainsAP) gainDragonPulseAP(caster)
    if (strongestDrampa && strongestDrampa.hp > 0) {
      gainDragonPulseAP(strongestDrampa)
    }
  }

  const spreadFrom = (
    sources: PokemonEntity[],
    wave: number,
    onLanding?: (struckEnemies: PokemonEntity[]) => void
  ) => {
    const flyingAt: PokemonEntity[] = []
    sources.forEach(({ positionX, positionY }) => {
      getEnemiesReachedByWave(
        board,
        positionX,
        positionY,
        caster.team,
        isMegaDrampa
      ).forEach((enemy) => {
        caster.broadcastAbility({
          skill: "DRAGON_PULSE_SPREAD",
          positionX,
          positionY,
          targetX: enemy.positionX,
          targetY: enemy.positionY,
          data: { wave, endsOnEnemy: flyingAt.includes(enemy) ? 0 : 1 }
        })
        flyingAt.push(enemy)
      })
    })
    if (flyingAt.length === 0) return
    caster.commands.push(
      new DelayedCommand(() => {
        const struckEnemies = new Set<PokemonEntity>()
        flyingAt.forEach((enemy) => {
          if (enemy.hp <= 0) return
          struckEnemies.add(enemy)
          hit(enemy)
        })
        onLanding?.([...struckEnemies])
      }, DRAGON_PULSE_WAVE_FLIGHT_MS)
    )
  }

  caster.commands.push(
    new DelayedCommand(() => {
      if (target.hp <= 0) return
      hit(target)
      spreadFrom([target], 1, (struckEnemies) => spreadFrom(struckEnemies, 2))
    }, DRAGON_PULSE_CAST_FLIGHT_MS)
  )
}

function gainDragonPulseAP(pokemon: PokemonEntity) {
  pokemon.addAbilityPower(DRAGON_PULSE_AP_PER_HIT, pokemon, 0, false, false)
}

export function getEnemiesReachedByWave(
  board: Board,
  x: number,
  y: number,
  casterTeam: Team,
  crossesFreeTile: boolean
): PokemonEntity[] {
  return board
    .getOuterRangeCells(x, y, crossesFreeTile ? 2 : 1)
    .filter(
      (cell) =>
        cell.value &&
        cell.value.team !== casterTeam &&
        (Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y)) === 1 ||
          hasFreeTileBetween(board, x, y, cell.x, cell.y))
    )
    .map((cell) => cell.value as PokemonEntity)
}

function hasFreeTileBetween(
  board: Board,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
) {
  const stepsTowards = (from: number, to: number) => {
    const middle = (from + to) / 2
    return [...new Set([Math.floor(middle), Math.ceil(middle)])]
  }
  return stepsTowards(fromX, toX).some((x) =>
    stepsTowards(fromY, toY).some(
      (y) => board.getEntityOnCell(x, y) === undefined
    )
  )
}
