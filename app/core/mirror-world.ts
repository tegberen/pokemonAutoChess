import { BOARD_HEIGHT, BOARD_WIDTH } from "../config/game/board"
import {
  getMirrorWorldComponents,
  MIRROR_WORLD_ALLY,
  MIRROR_WORLD_COPIED_STAGE,
  MIRROR_WORLD_DOUBLE_UP_ALLY_STATS,
  MIRROR_WORLD_HEAL,
  MIRROR_WORLD_STAGE
} from "../config/game/mirror-world"
import {
  SECRET_BAZAAR_TICKETS,
  SECRET_BAZAAR_TRAVEL_ITEMS,
  type SecretBazaarStall
} from "../config/game/secret-bazaar"
import Player from "../models/colyseus-models/player"
import type { IChampionRunStage } from "../models/mongo-models/champion-run"
import PokemonFactory from "../models/pokemon-factory"
import type GameState from "../rooms/states/game-state"
import { Role } from "../types"
import { EffectEnum } from "../types/enum/Effect"
import { Team } from "../types/enum/Game"
import { ItemComponents, ItemComponentsNoScarf } from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { Synergy } from "../types/enum/Synergy"
import type { MirrorUnit } from "../types/mirror-world"
import { pickNRandomIn } from "../utils/random"
import { schemaValues } from "../utils/schemas"
import {
  restoreChampionStage,
  snapshotChampionStage
} from "./champion-snapshot"
import type Simulation from "./simulation"
import { getStrongestUnit } from "./unit-score"

const MIRROR_OWNER_ID = "pve"
const BOARD_ROWS = BOARD_HEIGHT / 2

export type MirrorOwner = Player & { id: typeof MIRROR_OWNER_ID }

export function grantMirrorBazaarGift(
  stall: SecretBazaarStall,
  player: Player,
  state: GameState
) {
  if (stall === Pkm.MIME_JR) {
    // both Double Up partners eat one, so neither heals the other as well
    player.life = Math.min(player.maxLife, player.life + MIRROR_WORLD_HEAL)
    return
  }
  if (player.isBot) return
  if (stall === Pkm.SHEDINJA) {
    player.items.push(...SECRET_BAZAAR_TRAVEL_ITEMS)
    player.hasLegendaryReroll = true
  } else if (stall === Pkm.LICKILICKY) {
    player.items.push(...SECRET_BAZAAR_TICKETS)
  } else {
    const nbComponentsHeld = [...player.items].filter((item) =>
      ItemComponents.includes(item)
    ).length
    player.items.push(
      ...pickNRandomIn(
        ItemComponentsNoScarf,
        getMirrorWorldComponents(nbComponentsHeld)
      )
    )
  }
}

export function recordReflections(state: GameState) {
  if (!state.hasMirrorWorld || state.stageLevel !== MIRROR_WORLD_COPIED_STAGE) {
    return
  }
  const teams = new Map<string, Player[]>()
  state.players.forEach((player) => {
    if (!player.alive) return
    const teamId = player.doubleUpTeamId || player.id
    teams.set(teamId, [...(teams.get(teamId) ?? []), player])
  })
  teams.forEach((players) => {
    const reflection = players
      .map((player) => copyFieldedTeam(player, state.stageLevel))
      .reduce(mergePartnerTeams)
    if (reflection.board.length === 0) return
    const shownUnits: MirrorUnit[] = reflection.board
      .filter((unit) => unit.y > 0)
      .map(({ name, x, y, hp, shiny, emotion, items }) => ({
        name,
        x,
        y,
        hp,
        shiny,
        emotion,
        items
      }))
    players.forEach((player) => {
      state.reflectionByPlayerId.set(player.id, reflection)
      state.shownReflectionByPlayerId.set(player.id, JSON.stringify(shownUnits))
    })
  })
}

// Wishes stay with the player: the mirror only copies the team itself
function copyFieldedTeam(
  player: Player,
  stageLevel: number
): IChampionRunStage {
  const stage = snapshotChampionStage(player, stageLevel)
  const benchFights = player.effects.has(EffectEnum.GESTALT)
  return {
    ...stage,
    blessings: [],
    blessingQuestProgress: {},
    board: stage.board.filter(
      (unit) =>
        !unit.truffleCottagePet &&
        (unit.y > 0 ||
          (benchFights && unit.types.includes(Synergy.PRODIGY)))
    )
  }
}

// Double Up partners fight side by side, so their reflections share one board
function mergePartnerTeams(
  team: IChampionRunStage,
  partnerTeam: IChampionRunStage
): IChampionRunStage {
  const board = [...team.board]
  partnerTeam.board.forEach((unit) => {
    const cell = getClosestFreeBoardCell(board, unit)
    if (cell) board.push({ ...unit, ...cell })
  })
  if (!team.player || !partnerTeam.player) return { ...team, board }
  const synergies = { ...team.player.synergies }
  Object.entries(partnerTeam.player.synergies).forEach(([synergy, level]) => {
    synergies[synergy] = Math.max(synergies[synergy] ?? 0, level)
  })
  return {
    ...team,
    board,
    money: Math.max(team.money ?? 0, partnerTeam.money ?? 0),
    player: {
      ...team.player,
      synergies,
      items: [...team.player.items, ...partnerTeam.player.items]
    }
  }
}

function getClosestFreeBoardCell(
  units: { x: number; y: number }[],
  { x, y }: { x: number; y: number }
): { x: number; y: number } | undefined {
  const distanceTo = (cell: { x: number; y: number }) =>
    Math.hypot(cell.x - x, cell.y - y)
  return Array.from({ length: BOARD_WIDTH * BOARD_ROWS }, (_, i) => ({
    x: i % BOARD_WIDTH,
    y: 1 + Math.floor(i / BOARD_WIDTH)
  }))
    .filter((cell) => !units.some((u) => u.x === cell.x && u.y === cell.y))
    .sort((a, b) => distanceTo(a) - distanceTo(b))[0]
}

export function getReflection(
  state: GameState,
  player: Player
): IChampionRunStage | undefined {
  if (!state.hasMirrorWorld || state.stageLevel !== MIRROR_WORLD_STAGE) return
  return state.reflectionByPlayerId.get(player.id)
}

// items and synergies read their owner's gold, light cell, pots... so the
// reflection fights for a stand-in that never joins the players
export function makeReflectionOwner(
  reflection: IChampionRunStage,
  player: Player,
  state: GameState
): MirrorOwner {
  const owner = new Player(
    MIRROR_OWNER_ID,
    player.name,
    0,
    player.avatar,
    true,
    player.rank,
    new Map(),
    "",
    Role.BOT,
    state
  )
  restoreChampionStage(owner, state, reflection)
  state.blessingsByPlayerId.delete(MIRROR_OWNER_ID)
  state.ghostIncantationsByPlayerId.delete(MIRROR_OWNER_ID)
  return owner as MirrorOwner
}

export function callMirrorWorldAlly(simulation: Simulation) {
  const allies = schemaValues(simulation.blueTeam)
  const column = allies.length > 0 ? getStrongestUnit(allies).positionX : 3
  const [backRowColumn] = Array.from({ length: BOARD_WIDTH }, (_, x) => x)
    .filter((x) => !simulation.board.getEntityOnCell(x, 0))
    .sort((a, b) => Math.abs(a - column) - Math.abs(b - column))
  const cell =
    backRowColumn !== undefined
      ? { x: backRowColumn, y: 0 }
      : simulation.getClosestFreeCellTo(column, 0, Team.BLUE_TEAM)
  if (!cell) return
  const ally = PokemonFactory.createPokemonFromName(MIRROR_WORLD_ALLY)
  if (simulation.bluePartnerPlayer) {
    Object.assign(ally, MIRROR_WORLD_DOUBLE_UP_ALLY_STATS)
  }
  simulation.addPokemon(ally, cell.x, cell.y, Team.BLUE_TEAM, true)
}
