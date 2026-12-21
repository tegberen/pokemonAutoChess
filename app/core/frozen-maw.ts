import { Ability } from "../types/enum/Ability"
import { FROZEN_MAW_HP, FROZEN_MAW_PP_ON_ATTACK } from "../types/enum/Blessing"
import { EffectEnum } from "../types/enum/Effect"
import { Synergy } from "../types/enum/Synergy"
import { OnAttackEffect, OnRevivedEffect } from "./effects/effect"
import {
  rockDeathExplosionT1,
  rockDeathExplosionT2,
  rockDeathExplosionT3
} from "./effects/synergies"
import type { PokemonEntity } from "./pokemon-entity"

// the per-unit ROCK effects as simulation.applyEffect hands them out
const ROCK_ARMORS = [
  {
    effect: EffectEnum.BATTLE_ARMOR,
    defense: 10,
    explosion: rockDeathExplosionT1
  },
  {
    effect: EffectEnum.MOUTAIN_RESISTANCE,
    defense: 20,
    explosion: rockDeathExplosionT2
  },
  {
    effect: EffectEnum.DIAMOND_STORM,
    defense: 40,
    explosion: rockDeathExplosionT3
  }
]

function addFrozenMawHP(glalie: PokemonEntity) {
  glalie.maxHP += FROZEN_MAW_HP
  glalie.hp += FROZEN_MAW_HP
}

export function applyFrozenMaw(
  glalie: PokemonEntity,
  applyMonsterSynergy: (glalie: PokemonEntity) => void
) {
  addFrozenMawHP(glalie)
  glalie.baseHP += FROZEN_MAW_HP
  glalie.skill = Ability.CRUNCH

  const rockArmor = ROCK_ARMORS.find(({ effect }) => glalie.effects.has(effect))
  if (rockArmor) {
    glalie.effects.delete(rockArmor.effect)
    glalie.effectsSet.delete(rockArmor.explosion)
    glalie.addDefense(-rockArmor.defense, glalie, 0, false)
  }
  glalie.types.delete(Synergy.ROCK)
  glalie.types.add(Synergy.MONSTER)
  applyMonsterSynergy(glalie)

  glalie.effectsSet.add(
    new OnAttackEffect(({ pokemon }) => {
      pokemon.addPP(FROZEN_MAW_PP_ON_ATTACK, pokemon, 0, false)
    })
  )
  // resurrect() rebuilds stats from the board unit, still a ROCK Glalie
  glalie.effectsSet.add(
    new OnRevivedEffect(({ pokemon }) => {
      addFrozenMawHP(pokemon)
      if (rockArmor) pokemon.addDefense(-rockArmor.defense, pokemon, 0, false)
    })
  )
}
