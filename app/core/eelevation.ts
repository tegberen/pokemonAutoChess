import { ItemStats } from "../config/game/items"
import { Blessing, EELEVATION_STEAL_BY_STAR } from "../types/enum/Blessing"
import { Stat } from "../types/enum/Game"
import { Item } from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { sum } from "../utils/array"
import { schemaValues } from "../utils/schemas"
import type { PokemonEntity } from "./pokemon-entity"

type StolenStat = "speed" | "ap"

export type EelevationRecord = {
  [stat in StolenStat]: { fromItems: number; atStart: number; stolen: number }
}

export function startEelevation(champion: PokemonEntity) {
  const fromItems = (stat: Stat) =>
    sum(
      schemaValues(champion.items).map((item) => ItemStats[item]?.[stat] ?? 0)
    )
  champion.eelevationRecord = {
    speed: {
      fromItems: fromItems(Stat.SPEED),
      atStart: champion.speed,
      stolen: 0
    },
    ap: { fromItems: fromItems(Stat.AP), atStart: champion.ap, stolen: 0 }
  }
}

// synergy bonuses are part of atStart, and what was already stolen is left
// out, or the first steal would decide every later one
export function getEelevationStat(champion: PokemonEntity): StolenStat {
  const record = champion.eelevationRecord
  if (!record) return "speed"
  const gained = (stat: StolenStat) =>
    record[stat].fromItems +
    champion[stat] -
    record[stat].atStart -
    record[stat].stolen
  return gained("ap") > gained("speed") ? "ap" : "speed"
}

export function stealWithEelevation(
  champion: PokemonEntity,
  target: PokemonEntity,
  stat: StolenStat
) {
  if (target.items.has(Item.TWIST_BAND)) return
  const amount =
    EELEVATION_STEAL_BY_STAR[
      Math.min(champion.stars, EELEVATION_STEAL_BY_STAR.length) - 1
    ]
  const addStat = (pokemon: PokemonEntity, value: number) =>
    stat === "ap"
      ? pokemon.addAbilityPower(value, champion, 0, false)
      : pokemon.addSpeed(value, champion, 0, false)

  const hasStatToSteal = target[stat] > 0
  if (hasStatToSteal) addStat(target, -Math.min(amount, target[stat]))
  const before = champion[stat]
  addStat(champion, hasStatToSteal ? amount : amount / 2)
  if (champion.eelevationRecord) {
    champion.eelevationRecord[stat].stolen += champion[stat] - before
  }
}

export function recordEelektrossQuest(champion: PokemonEntity) {
  if (champion.name !== Pkm.EELEKTROSS || champion.isGhostOpponent) return
  champion.player?.recordMegaQuestBest(
    Blessing.EELEVATION,
    Math.floor(Math.max(champion.ap, champion.speed))
  )
}
