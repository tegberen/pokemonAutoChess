import type Player from "../models/colyseus-models/player"
import type {
  IChampionRun,
  IChampionRunStage
} from "../models/mongo-models/champion-run"
import type { ChampionRunSource } from "../config/game/bots"
import { RarityCost } from "../config/game/shop"
import { getCurrentGameVersion } from "../models/mongo-models/champion-run"
import { getPokemonData } from "../models/precomputed/precomputed-pokemon-data"
import { PkmIndex } from "../types/enum/Pokemon"
import { getAvatarString } from "../utils/avatar"
import { schemaValues } from "../utils/schemas"

export default class ChampionRunRecorder {
  stagesByPlayerId = new Map<string, IChampionRunStage[]>()

  recordStage(players: Iterable<Player>, stage: number) {
    for (const player of players) {
      if (player.isBot) continue
      if (!player.alive) {
        this.stagesByPlayerId.delete(player.id)
        continue
      }
      const stages = this.stagesByPlayerId.get(player.id) ?? []
      stages.push(snapshotChampionStage(player, stage))
      this.stagesByPlayerId.set(player.id, stages)
    }
  }

  // a Double Up pair wins together, so each partner takes only their own run
  takeRun(
    player: Player,
    source: ChampionRunSource,
    tournamentName?: string
  ): IChampionRun | null {
    const stages = this.stagesByPlayerId.get(player.id)
    this.stagesByPlayerId.delete(player.id)
    if (!stages || stages.length === 0) return null
    return {
      uid: player.id,
      name: player.name,
      avatar: getCarryAvatar(stages[stages.length - 1]) ?? player.avatar,
      source,
      tournamentName,
      gameVersion: getCurrentGameVersion(),
      wonAt: new Date(),
      stages
    }
  }
}

// the unit holding the most items, then the most stars, then the rarest,
// so two runs of the same winner show different faces
export function getCarryAvatar(stage: IChampionRunStage): string | null {
  const fighters = stage.board.filter((unit) => unit.y > 0)
  const ranked = fighters
    .map((unit) => ({ unit, data: getPokemonData(unit.name) }))
    .sort(
      (a, b) =>
        b.unit.items.length - a.unit.items.length ||
        b.data.stars - a.data.stars ||
        RarityCost[b.data.rarity] - RarityCost[a.data.rarity]
    )
  const carry = ranked[0]
  if (!carry) return null
  return getAvatarString(PkmIndex[carry.unit.name], carry.unit.shiny)
}

function snapshotChampionStage(
  player: Player,
  stage: number
): IChampionRunStage {
  return {
    stage,
    level: player.experienceManager.level,
    lightX: player.lightX,
    lightY: player.lightY,
    money: player.money,
    blessings: [...player.blessings],
    blessingQuestProgress: Object.fromEntries(
      player.blessingsRef?.questProgress.entries() ?? []
    ),
    board: schemaValues(player.board).map((pokemon) => ({
      name: pokemon.name,
      x: pokemon.positionX,
      y: pokemon.positionY,
      items: schemaValues(pokemon.items),
      shiny: pokemon.shiny,
      emotion: pokemon.emotion,
      tm: pokemon.tm,
      hp: pokemon.maxHP,
      atk: pokemon.atk,
      ap: pokemon.ap,
      def: pokemon.def,
      speDef: pokemon.speDef,
      speed: pokemon.speed,
      range: pokemon.range,
      maxPP: pokemon.maxPP,
      critChance: pokemon.critChance,
      critPower: pokemon.critPower,
      luck: pokemon.luck,
      shield: pokemon.shield,
      types: schemaValues(pokemon.types),
      skill: pokemon.skill,
      dishes: schemaValues(pokemon.dishes),
      stacks: pokemon.stacks,
      supercharged: pokemon.supercharged,
      aura: pokemon.aura,
      awakening: pokemon.awakening,
      awakeningRock: pokemon.awakeningRock,
      awakeningCharge: pokemon.awakeningCharge,
      supportiveSoul: pokemon.supportiveSoul,
      chosenOne: pokemon.chosenOne,
      ignited: pokemon.ignited,
      ignitionCooldown: pokemon.ignitionCooldown,
      wildCardLeader: pokemon.wildCardLeader,
      manifestationLocked: pokemon.manifestationLocked,
      oddRemedySize: pokemon.oddRemedySize
    }))
  }
}
