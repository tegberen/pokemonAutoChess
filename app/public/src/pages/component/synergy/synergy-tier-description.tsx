import { useTranslation } from "react-i18next"
import type { SynergyTier } from "../../../../../config/game/synergies"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import {
  FIRE_SHARD_X_IGNITION_SPEED,
  FIRE_SHARD_Y_IGNITION_PP,
  IGNITION_SHIELD,
  IGNITION_SPEED
} from "../../../../../types/enum/Blessing"
import { EffectEnum } from "../../../../../types/enum/Effect"
import { GalarFossilRestorations } from "../../../../../types/enum/FossilUnlock"
import { Item } from "../../../../../types/enum/Item"
import { Passive } from "../../../../../types/enum/Passive"
import { type Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import "./synergy-tier-description.css"

export const FIRE_SHARD_IGNITION = {
  shard: Item.FIRE_SHARD,
  stats: `${IGNITION_SHIELD} SHIELD, ${IGNITION_SPEED} SPEED`
}

type Ignition = { shard: Item; stats: string }

export const MEGA_FIRE_SHARD_IGNITIONS: Ignition[] = [
  {
    shard: Item.FIRE_SHARD_X,
    stats: `${IGNITION_SHIELD} SHIELD, ${FIRE_SHARD_X_IGNITION_SPEED} SPEED`
  },
  {
    shard: Item.FIRE_SHARD_Y,
    stats: `${IGNITION_SHIELD} SHIELD, ${IGNITION_SPEED} SPEED, ${FIRE_SHARD_Y_IGNITION_PP} PP`
  }
]

// the wiki folds the Mega Charizard shards into its notes instead
export function SynergyTierDescription(props: {
  tier: SynergyTier
  showMegaFireShards?: boolean
}) {
  const { t } = useTranslation()
  const description = t(`effect_description.${props.tier}`)
  const paragraph = (
    <p className="synergy-description" style={{ whiteSpace: "pre-line" }}>
      {addIconsToDescription(description)}
    </p>
  )
  if (props.tier !== EffectEnum.DESOLATE_LAND) return paragraph
  return (
    <div>
      {paragraph}
      <IgnitionList
        ignitions={[
          FIRE_SHARD_IGNITION,
          ...(props.showMegaFireShards ? MEGA_FIRE_SHARD_IGNITIONS : [])
        ]}
      />
    </div>
  )
}

export function IgnitionList(props: { ignitions: Ignition[] }) {
  const { t } = useTranslation()
  return (
    <ul className="ignition-list">
      {props.ignitions.map(({ shard, stats }) => (
        <li key={shard}>
          <span>
            {addIconsToDescription(t("synergy_description.FIRE_IGNITE_THROUGH"))}
          </span>
          <img
            src={`assets/item/${shard}.png`}
            alt={t(`item.${shard}`)}
            title={t(`item.${shard}`)}
            width={32}
            height={32}
          />
          <span>{addIconsToDescription(stats)}</span>
        </li>
      ))}
    </ul>
  )
}

// shown under the FOSSIL (8) tier: the capstone is whichever Pokemon is
// restored, so each recipe comes with the passive it grants. restoredPokemon
// is the player's current restoration in game, highlighted; the wiki leaves it
// out and shows every recipe alike
export function FossilRestorationList(props: { restoredPokemon?: Pkm | "" }) {
  const { t } = useTranslation()
  return (
    <ul className="fossil-restoration-list">
      {GalarFossilRestorations.map(({ fossils, pokemon }) => (
        <li
          key={pokemon}
          className={cc({
            active: props.restoredPokemon === pokemon,
            inactive: !!props.restoredPokemon && props.restoredPokemon !== pokemon
          })}
        >
          <span className="fossil-restoration-recipe" aria-hidden="true">
            <img src={`assets/item/${fossils[0]}.webp`} alt="" />
            <span className="fossil-restoration-joiner">+</span>
            <img src={`assets/item/${fossils[1]}.webp`} alt="" />
            <span className="fossil-restoration-joiner">=</span>
          </span>
          <img
            className="fossil-restoration-portrait"
            src={getPortraitSrc(PkmIndex[pokemon])}
            alt={t(`pkm.${pokemon}`)}
            title={t(`pkm.${pokemon}`)}
            width={32}
            height={32}
          />
          <span className="fossil-restoration-effect">
            {getPokemonData(pokemon).passive === Passive.NONE
              ? null
              : addIconsToDescription(
                  t(`passive_description.${getPokemonData(pokemon).passive}`, {
                    defaultValue: ""
                  })
                )}
          </span>
        </li>
      ))}
    </ul>
  )
}
