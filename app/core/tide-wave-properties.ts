import type Player from "../models/colyseus-models/player"
import { Item } from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { Synergy } from "../types/enum/Synergy"
import {
  findTideGuardian,
  getTideGuardianCountedSynergies,
  isTideGuardianSlotUnlocked
} from "../utils/board"
import type { PokemonEntity } from "./pokemon-entity"

export const TIDAL_WAVE_INTERVAL_MS = 8000
export const TIDAL_FLAVOUR_WAVE_INTERVAL_MS = 7000
export const CRASHING_DAMAGE_BONUS = 0.5
export const GOLDEN_DAMAGE_MALUS = 0.5
export const TROPICAL_HEAL_BONUS = 0.3
export const SERPENTINE_THREE_STAR_BONUS = 0.3
export const VERDANT_OVERHEAL_TO_MAX_HP = 0.5
export const ANCIENT_LOW_HP_THRESHOLD = 0.25
export const ANCIENT_LOW_HP_BONUS = 0.25
export const MURKY_GOLD_STOLEN = 1
// only the second wave pays, so a fight won before it steals nothing
export const MURKY_PAID_WAVE = 2
export const DELECTABLE_PERMANENT_HP = 2
export const DELECTABLE_PAID_WAVES = 3
export const GOLDEN_COMPONENT_CHANCE = 0.1
export const GOLDEN_NUGGET_CHANCE = 0.3
export const TIDE_WAVE_TREASURE_GOLD: Partial<Record<Item, number>> = {
  [Item.COIN]: 1,
  [Item.NUGGET]: 3
}
// the Aquatic Vivillon is the River pattern
export const PRODIGAL_WAVE_RIDERS = [
  Pkm.SEISMITOAD,
  Pkm.LUDICOLO,
  Pkm.VIVILLON_RIVER
]

// a team's wave carries the properties of every guardian seated at Aquatic (8),
// in seat order, each synergy once
export function getTideWaveSynergies(
  players: (Player | undefined)[]
): Synergy[] {
  const synergies = new Set<Synergy>()
  players.forEach((player) => {
    if (!player || !isTideGuardianSlotUnlocked(player.synergies)) return
    getTideGuardianCountedSynergies(findTideGuardian(player.board)).forEach(
      (synergy) => synergies.add(synergy)
    )
  })
  return [...synergies]
}

export function getTideWaveDamageMultiplier(
  synergies: Synergy[],
  target: PokemonEntity
): number {
  let multiplier = 1
  if (synergies.includes(Synergy.FIGHTING)) multiplier += CRASHING_DAMAGE_BONUS
  if (synergies.includes(Synergy.BABY)) multiplier -= GOLDEN_DAMAGE_MALUS
  if (synergies.includes(Synergy.DRAGON) && target.stars === 3) {
    multiplier += SERPENTINE_THREE_STAR_BONUS
  }
  return multiplier
}

export function getTideWaveHealMultiplier(
  synergies: Synergy[],
  target: PokemonEntity
): number {
  let multiplier = 1
  if (synergies.includes(Synergy.FLORA)) multiplier += TROPICAL_HEAL_BONUS
  if (synergies.includes(Synergy.DRAGON) && target.stars === 3) {
    multiplier += SERPENTINE_THREE_STAR_BONUS
  }
  return multiplier
}

export function applyTideWaveOverheal(
  ally: PokemonEntity,
  synergies: Synergy[],
  overheal: number
) {
  if (overheal <= 0) return
  if (synergies.includes(Synergy.GRASS)) {
    ally.addMaxHP(overheal * VERDANT_OVERHEAL_TO_MAX_HP, ally, 0, false)
  }
  if (synergies.includes(Synergy.FOSSIL)) {
    ally.addShield(overheal, ally, 0, false)
  }
}

export function applyTideWaveToAlly(
  ally: PokemonEntity,
  synergies: Synergy[],
  hpRatioBeforeWave: number
) {
  synergies.forEach((synergy) => {
    switch (synergy) {
      case Synergy.NORMAL:
        ally.addAttack(2, ally, 0, false)
        ally.addAbilityPower(5, ally, 0, false)
        ally.addShield(5, ally, 0, false)
        break
      case Synergy.FLYING:
        ally.addSpeed(10, ally, 0, false)
        break
      case Synergy.FIELD:
        if (ally.types.has(Synergy.FIELD)) ally.addPP(30, ally, 0, false)
        break
      case Synergy.PSYCHIC:
        ally.addAbilityPower(20, ally, 0, false)
        break
      case Synergy.STEEL:
        ally.addAttack(3, ally, 0, false)
        break
      case Synergy.LIGHT:
        ally.addPP(10, ally, 0, false)
        break
      case Synergy.ARTIFICIAL:
        ally.addShield(20, ally, 0, false)
        break
      case Synergy.FOSSIL:
        if (hpRatioBeforeWave < ANCIENT_LOW_HP_THRESHOLD) {
          ally.addAttack(ally.baseAtk * ANCIENT_LOW_HP_BONUS, ally, 0, false)
          ally.addShield(ally.maxHP * ANCIENT_LOW_HP_BONUS, ally, 0, false)
        }
        break
    }
  })
}

export function applyTideWaveToEnemy(
  enemy: PokemonEntity,
  synergies: Synergy[]
) {
  if (enemy.hp <= 0) return
  const status = enemy.status
  synergies.forEach((synergy) => {
    switch (synergy) {
      case Synergy.GROUND:
        status.triggerBlinded(2000, enemy, null)
        break
      case Synergy.BUG:
        status.triggerLocked(1000, enemy)
        break
      case Synergy.POISON:
        status.triggerPoison(2000, enemy, undefined)
        if (status.poisonStacks > 0) status.poisonedByTidalWave = true
        break
      case Synergy.FAIRY:
        status.triggerConfusion(1000, enemy, enemy)
        break
      case Synergy.FIRE:
        status.triggerBurn(2000, enemy, null)
        if (status.burn) status.burnedByTidalWave = true
        break
      case Synergy.GHOST:
        status.triggerSilence(1000, enemy)
        break
      case Synergy.ROCK:
        status.triggerArmorReduction(2000, enemy)
        break
      case Synergy.MONSTER:
        status.triggerFlinch(2000, enemy)
        break
      case Synergy.WILD:
        status.triggerWound(2000, enemy, undefined)
        break
      case Synergy.SOUND:
        status.triggerSleep(1000, enemy)
        break
      case Synergy.ELECTRIC:
        status.triggerParalysis(2000, enemy, null)
        break
      case Synergy.ICE:
        status.triggerFreeze(1000, enemy, undefined)
        break
      case Synergy.AMORPHOUS:
        enemy.addSpeed(-10, enemy, 0, false)
        break
    }
  })
}
