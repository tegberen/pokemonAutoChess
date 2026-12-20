import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { Blessing } from "../types/enum/Blessing"
import { AttackType } from "../types/enum/Game"
import { Item, type SynergyGem, SynergyGivenByGem } from "../types/enum/Item"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import { removeInArray } from "../utils/array"
import { min } from "../utils/number"
import { schemaValues } from "../utils/schemas"
import type { Board } from "./board"
import type { PokemonEntity } from "./pokemon-entity"
import { isProtectedFromRetaliation } from "./retaliation"

const GEM_SHIELD_REFLECT_RATIO = 0.5

export function canEatGems(player: Player, pokemon: Pokemon) {
  return (
    player.blessings?.includes(Blessing.GEM_FEAST) === true &&
    PkmFamily[pokemon.name] === Pkm.SABLEYE
  )
}

// the gem's synergy level moves into Sableye, which counts for it once fielded
export function feedGem(player: Player, sableye: Pokemon, gem: SynergyGem) {
  const synergy = SynergyGivenByGem[gem]
  if (sableye.types.has(synergy)) return false
  removeInArray<Item>(player.items, gem)
  player.bonusSynergies.set(
    synergy,
    min(0)((player.bonusSynergies.get(synergy) ?? 0) - 1)
  )
  sableye.keptSynergies.push(synergy)
  player.updateSynergies()
  return true
}

export function recordSableyeQuest(player: Player) {
  if (!player.blessings?.includes(Blessing.GEM_FEAST)) return
  const synergyCounts = schemaValues(player.board)
    .filter(({ name }) => PkmFamily[name] === Pkm.SABLEYE)
    .map(({ types }) => types.size)
  player.recordMegaQuestBest(Blessing.GEM_FEAST, Math.max(0, ...synergyCounts))
}

export function reflectWithGemShield(
  holder: PokemonEntity,
  attacker: PokemonEntity | null,
  damageTaken: number,
  attackType: AttackType,
  board: Board
) {
  if (
    !attacker ||
    attacker.team === holder.team ||
    isProtectedFromRetaliation(attacker) ||
    attackType === AttackType.TRUE
  ) {
    return
  }
  attacker.handleDamage({
    damage: Math.round(damageTaken * GEM_SHIELD_REFLECT_RATIO),
    board,
    attackType: AttackType.SPECIAL,
    attacker: holder,
    shouldTargetGainMana: true,
    isRetaliation: true
  })
}
