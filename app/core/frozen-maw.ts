import { Ability } from "../types/enum/Ability"
import {
  FROZEN_MAW_FREEZE_CHANCE,
  FROZEN_MAW_FREEZE_DURATION,
  FROZEN_MAW_HP,
  FROZEN_MAW_PP_ON_ATTACK
} from "../types/enum/Blessing"
import { chance } from "../utils/random"
import { OnAttackEffect, OnHitEffect, OnRevivedEffect } from "./effects/effect"
import type { PokemonEntity } from "./pokemon-entity"

function addFrozenMawHP(glalie: PokemonEntity) {
  glalie.maxHP += FROZEN_MAW_HP
  glalie.hp += FROZEN_MAW_HP
}

export function applyFrozenMaw(glalie: PokemonEntity) {
  addFrozenMawHP(glalie)
  glalie.baseHP += FROZEN_MAW_HP
  glalie.skill = Ability.CRUNCH

  glalie.effectsSet.add(
    new OnAttackEffect(({ pokemon }) => {
      pokemon.addPP(FROZEN_MAW_PP_ON_ATTACK, pokemon, 0, false)
    })
  )
  glalie.effectsSet.add(
    new OnHitEffect(({ attacker, target }) => {
      if (target.hp > 0 && chance(FROZEN_MAW_FREEZE_CHANCE, attacker)) {
        target.status.triggerFreeze(
          FROZEN_MAW_FREEZE_DURATION,
          target,
          attacker
        )
      }
    })
  )
  // resurrect() rebuilds stats from the board unit
  glalie.effectsSet.add(
    new OnRevivedEffect(({ pokemon }) => addFrozenMawHP(pokemon))
  )
}
