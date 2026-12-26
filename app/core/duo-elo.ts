import {
  ELO_K_FACTOR,
  LAST_PLACE_THAT_ALWAYS_GAINS_ELO
} from "../config/game/elo"

type DuoEloPlayer = {
  id: string
  doubleUpTeamId: string
  rank: number
  alive: boolean
  hasLeftGame: boolean
}

type DuoEloPlayers = { get(id: string): DuoEloPlayer | undefined }

type DuoEloTeam = {
  playerIds: string[]
  startingElo: number
  place: number | null
}

export type SettledDuoEloTeam = {
  playerIds: string[]
  place: number
  eloChange: number
}

const DUO_ELO_TEAM_COUNT = 4
const DUO_ELO_TEAM_SIZE = 2

function getChangeAgainst(ownElo: number, otherElo: number, hasWon: boolean) {
  const expected = 1 / (1 + 10 ** ((otherElo - ownElo) / 400))
  return Math.round(ELO_K_FACTOR * ((hasWon ? 1 : 0) - expected))
}

export function getDuoEloChange(
  ownElo: number,
  betterPlacedElos: number[],
  worsePlacedElos: number[]
): number {
  const changes = [
    ...betterPlacedElos.map((elo) => getChangeAgainst(ownElo, elo, false)),
    ...worsePlacedElos.map((elo) => getChangeAgainst(ownElo, elo, true))
  ]
  const averageChange = Math.floor(
    changes.reduce((sum, change) => sum + change, 0) / changes.length
  )
  const place = betterPlacedElos.length + 1
  return place <= LAST_PLACE_THAT_ALWAYS_GAINS_ELO
    ? Math.max(1, averageChange)
    : averageChange
}

// Kept from the start of the match: players who leave early are removed from
// the state, and their team still gets its final result
export class DuoEloMatch {
  private constructor(private readonly teams: DuoEloTeam[]) {}

  static create(
    players: DuoEloPlayer[],
    startingEloByPlayerId: ReadonlyMap<string, number>
  ): DuoEloMatch | null {
    const playerIdsByTeamId = new Map<string, string[]>()
    players.forEach(({ id, doubleUpTeamId }) => {
      const teammateIds = playerIdsByTeamId.get(doubleUpTeamId) ?? []
      playerIdsByTeamId.set(doubleUpTeamId, [...teammateIds, id])
    })
    const teams = [...playerIdsByTeamId.values()].map((playerIds) => ({
      playerIds,
      startingElo:
        playerIds.reduce(
          (sum, id) => sum + (startingEloByPlayerId.get(id) ?? NaN),
          0
        ) / playerIds.length,
      place: null
    }))
    const isComplete =
      teams.length === DUO_ELO_TEAM_COUNT &&
      teams.every(
        ({ playerIds, startingElo }) =>
          playerIds.length === DUO_ELO_TEAM_SIZE && Number.isFinite(startingElo)
      )
    return isComplete ? new DuoEloMatch(teams) : null
  }

  // A team takes the worst place still free once neither of its players is in
  // the game anymore, and the last team left is first. A placed team never
  // moves, so the Finale and its revives change nothing
  settleTeams(players: DuoEloPlayers): SettledDuoEloTeam[] {
    const unplacedTeams = this.teams.filter((team) => team.place === null)
    const teamsOut = unplacedTeams
      .filter((team) => !isStillPlaying(team, players))
      .sort(
        (a, b) => getLastKnownRank(b, players) - getLastKnownRank(a, players)
      )
    if (teamsOut.length === 0) return []

    const teamsLeft = unplacedTeams.filter((team) => !teamsOut.includes(team))
    const newlyPlacedTeams =
      teamsLeft.length === 1 ? [...teamsOut, ...teamsLeft] : teamsOut
    return newlyPlacedTeams.map((team, index) => {
      const place = unplacedTeams.length - index
      team.place = place
      const others = this.teams.filter((other) => other !== team)
      const isWorse = (other: DuoEloTeam) =>
        other.place !== null && other.place > place
      return {
        playerIds: team.playerIds,
        place,
        eloChange: getDuoEloChange(
          team.startingElo,
          others.filter((other) => !isWorse(other)).map((o) => o.startingElo),
          others.filter(isWorse).map((o) => o.startingElo)
        )
      }
    })
  }
}

function isStillPlaying({ playerIds }: DuoEloTeam, players: DuoEloPlayers) {
  return playerIds.some((id) => {
    const player = players.get(id)
    return player !== undefined && player.alive && !player.hasLeftGame
  })
}

// a team whose players were both removed from the state is ranked last
function getLastKnownRank({ playerIds }: DuoEloTeam, players: DuoEloPlayers) {
  const ranks = playerIds.flatMap((id) => players.get(id)?.rank ?? [])
  return ranks.length > 0 ? Math.max(...ranks) : DUO_ELO_TEAM_COUNT + 1
}
