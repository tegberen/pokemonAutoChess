import {
  GUILD_GUARDIAN_HP_MULTIPLIER,
  GUILD_GUARDIAN_POSITION_Y,
  GUILD_GUARDIAN_POSITIONS_X,
  GUILD_STAGE,
  type GuildBounty,
  GuildBountyDetails,
  isGuildBounty
} from "../config/game/guild"
import type GameState from "../rooms/states/game-state"
import { Stat } from "../types/enum/Game"
import { getPokemonData } from "./precomputed/precomputed-pokemon-data"
import type { PVEStage } from "./pve-stages"

type GuildState = Pick<
  GameState,
  "hasGuild" | "stageLevel" | "guildBountyByPlayerId"
>

export function getChosenGuildBounty(
  state: Pick<GameState, "guildBountyByPlayerId">,
  playerId: string
): GuildBounty | undefined {
  const bounty = state.guildBountyByPlayerId.get(playerId)
  return bounty && isGuildBounty(bounty) ? bounty : undefined
}

// what a group fights at GUILD_STAGE: one guardian per player with a bounty
export function getGuildGuardianBounties(
  state: GuildState,
  stageLevel: number,
  playerIds: string[]
): GuildBounty[] {
  if (!state.hasGuild || stageLevel !== GUILD_STAGE) return []
  return playerIds
    .map((playerId) => getChosenGuildBounty(state, playerId))
    .filter((bounty): bounty is GuildBounty => bounty !== undefined)
}

// replaces the stage's Pokemon and keeps its item rewards
export function makeGuildGuardianStage(
  baseStage: PVEStage,
  bounty: GuildBounty
): PVEStage {
  const { pkm } = GuildBountyDetails[bounty]
  return {
    ...baseStage,
    name: `item.${bounty}`,
    avatar: pkm,
    emotion: undefined,
    board: [[pkm, GUILD_GUARDIAN_POSITIONS_X[0], GUILD_GUARDIAN_POSITION_Y]],
    statBoosts: {
      [Stat.HP]: getPokemonData(pkm).hp * (GUILD_GUARDIAN_HP_MULTIPLIER - 1)
    },
    stats: undefined,
    skill: undefined,
    noPassives: true,
    marowakItems: undefined,
    variants: undefined
  }
}

// each guardian keeps its own stats, side by side in a Double Up fight
export function getGuildGuardianStages(
  baseStage: PVEStage,
  bounties: GuildBounty[]
): PVEStage[] {
  return bounties.map((bounty, index) => {
    const stage = makeGuildGuardianStage(baseStage, bounty)
    const x =
      bounties.length > 1
        ? GUILD_GUARDIAN_POSITIONS_X[index + 1]
        : GUILD_GUARDIAN_POSITIONS_X[0]
    stage.board = [
      [GuildBountyDetails[bounty].pkm, x, GUILD_GUARDIAN_POSITION_Y]
    ]
    return stage
  })
}
