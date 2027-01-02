import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"

// on the simulation: a shot already in the air lands even if its caster faints
export function hitOnImpact(
  caster: PokemonEntity,
  flightMs: number,
  hit: () => void
) {
  caster.simulation.commands.push(new DelayedCommand(hit, flightMs))
}

export function getPiercingFlightMs(
  caster: { positionX: number; positionY: number },
  target: { positionX: number; positionY: number },
  { duration, tiles }: { duration: number; tiles: number }
) {
  const tilesAway = Math.hypot(
    target.positionX - caster.positionX,
    target.positionY - caster.positionY
  )
  return Math.round(Math.min(1, tilesAway / tiles) * duration)
}

export function getLeadingEdgeFlightMs(
  caster: PokemonEntity,
  target: { positionX: number; positionY: number },
  { duration, reachTiles }: { duration: number; reachTiles: number }
) {
  const tilesAway = Math.hypot(
    target.positionX - caster.positionX,
    target.positionY - caster.positionY
  )
  return Math.round(Math.max(0, 1 - reachTiles / tilesAway) * duration)
}
