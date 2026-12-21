import { SynergyTiers } from "../config/game/synergies"
import { Ability } from "../types/enum/Ability"
import { FROZEN_MAW_HP, FROZEN_MAW_PP_ON_ATTACK } from "../types/enum/Blessing"
import { Synergy } from "../types/enum/Synergy"
import { OnAttackEffect, OnRevivedEffect } from "./effects/effect"
import type { PokemonEntity } from "./pokemon-entity"

const GHOST_CURSE_DODGE = 0.1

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

  const ghostCurse = SynergyTiers[Synergy.GHOST].find((curse) =>
    glalie.effects.has(curse)
  )
  if (ghostCurse) {
    glalie.effects.delete(ghostCurse)
    glalie.dodge = Math.max(0, glalie.dodge - GHOST_CURSE_DODGE)
  }
  glalie.types.delete(Synergy.GHOST)
  glalie.types.add(Synergy.MONSTER)
  applyMonsterSynergy(glalie)

  glalie.effectsSet.add(
    new OnAttackEffect(({ pokemon }) => {
      pokemon.addPP(FROZEN_MAW_PP_ON_ATTACK, pokemon, 0, false)
    })
  )
  // resurrect() rebuilds stats from the board unit, still a GHOST Glalie
  glalie.effectsSet.add(
    new OnRevivedEffect(({ pokemon }) => {
      addFrozenMawHP(pokemon)
      if (ghostCurse) {
        pokemon.dodge = Math.max(0, pokemon.dodge - GHOST_CURSE_DODGE)
      }
    })
  )
}
