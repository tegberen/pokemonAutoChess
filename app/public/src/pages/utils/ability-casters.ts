import { PkmAltForms } from "../../../../config"
import { getPokemonData } from "../../../../models/precomputed/precomputed-pokemon-data"
import { Ability } from "../../../../types/enum/Ability"
import { Pkm } from "../../../../types/enum/Pokemon"
import { values } from "../../../../utils/object"

// one caster per ability, a regular form when there is one
export function getAbilityCasters() {
  const casters = new Map<Exclude<Ability, Ability.DEFAULT>, Pkm>()
  values(Pkm).forEach((pkm) => {
    const ability = getPokemonData(pkm).skill
    if (ability === Ability.DEFAULT) return
    const current = casters.get(ability)
    const replacesAltForm =
      current !== undefined &&
      PkmAltForms.includes(current) &&
      !PkmAltForms.includes(pkm)
    if (!current || replacesAltForm) casters.set(ability, pkm)
  })
  return casters
}
