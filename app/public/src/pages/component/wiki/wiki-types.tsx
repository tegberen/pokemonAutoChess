import { Fragment, useState } from "react"
import { useTranslation } from "react-i18next"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { RarityColor, SynergyTiersThresholds } from "../../../../../config"
import {
  isProdigyPokemon,
  SynergyTiers
} from "../../../../../config/game/synergies"
import { FlowerMonByPot } from "../../../../../core/flower-pots"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_TYPE } from "../../../../../models/precomputed/precomputed-types"
import { EffectEnum } from "../../../../../types/enum/Effect"
import { FlowerPots } from "../../../../../types/enum/FlowerPot"
import { Rarity } from "../../../../../types/enum/Game"
import { Pkm, PkmFamily } from "../../../../../types/enum/Pokemon"
import { Synergy, SynergyArray } from "../../../../../types/enum/Synergy"
import type { IPokemonData } from "../../../../../types/interfaces/PokemonData"
import { groupBy } from "../../../../../utils/array"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { usePreferences } from "../../../preferences"
import {
  addIconsToDescription,
  getGhostSpiritCoinSentence
} from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import SynergyIcon from "../icons/synergy-icon"
import {
  filterPokemonsAccordingToPreferences,
  PokemonFilters
} from "../pokemon-filters/pokemon-filters"
import {
  FossilRestorationList,
  IgnitionList,
  MEGA_FIRE_SHARD_IGNITIONS,
  SynergyTierDescription
} from "../synergy/synergy-tier-description"
import { SynergyOverlaps } from "../synergy-overlaps/synergy-overlaps"
import WikiAwakening from "./wiki-awakening"
import { WikiFairyWands } from "./wiki-fairy-wands"
import {
  WikiFossilRestorations,
  WikiFossilUnlocks
} from "./wiki-fossil-unlocks"
import { WikiGhostIncantations, WikiNotes } from "./wiki-ghost-incantations"
import { WikiLetterDelivery } from "./wiki-letter-delivery"
import { WikiTideGuardian } from "./wiki-tide-guardian"

// PRODIGY is granted by the Hatchery Wish, never part of a Pokemon's own types
const PRODIGY_POKEMONS = (Object.values(Pkm) as Pkm[]).filter((pkm) =>
  isProdigyPokemon(getPokemonData(pkm))
)

const flowerPotByPokemon = new Map(
  FlowerPots.flatMap((pot) => FlowerMonByPot[pot].map((pkm) => [pkm, pot] as const))
)

export default function WikiTypes({
  initialSynergy,
  onGoToWeather
}: {
  initialSynergy?: Synergy
  onGoToWeather?: () => void
}) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  return (
    <Tabs
      className="wiki-types wiki-synergy-tabs"
      defaultIndex={Math.max(
        0,
        Object.keys(Synergy).indexOf(initialSynergy ?? "")
      )}
    >
      <TabList>
        {(Object.keys(Synergy) as Synergy[]).map((type) => {
          return (
            <Tab key={"title-" + type}>
              <SynergyIcon type={type} />
            </Tab>
          )
        })}
        <Tab key="title-all">{t("all")}</Tab>
      </TabList>

      {(Object.keys(Synergy) as Synergy[]).map((r) => {
        return (
          <TabPanel key={r}>
            <WikiType type={r} onGoToWeather={onGoToWeather} />
          </TabPanel>
        )
      })}
      <TabPanel key="all">
        <WikiAllTypes />
      </TabPanel>
    </Tabs>
  )
}

export function WikiType(props: { type: Synergy; onGoToWeather?: () => void }) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const [preferences] = usePreferences()
  const [overlap, setOverlap] = useState<Synergy | null>(null)
  const synergyTiers = SynergyTiers[props.type]

  const pokemons = filterPokemonsAccordingToPreferences(
    props.type === Synergy.PRODIGY
      ? PRODIGY_POKEMONS
      : PRECOMPUTED_POKEMONS_PER_TYPE[props.type],
    preferences
  )
    .map((p) => getPokemonData(p))
    .sort((a, b) => a.stars - b.stars) // put first stage first

  const filteredPokemons = pokemons.filter((p) =>
    overlap ? p.types.includes(overlap) : true
  )

  const pokemonsPerRarity = groupBy(filteredPokemons, (p) => p.rarity)
  for (const rarity in pokemonsPerRarity) {
    const families = groupBy(
      pokemonsPerRarity[rarity as Rarity],
      (p) => PkmFamily[p.name]
    )
    pokemonsPerRarity[rarity] = Object.values(families)
      .sort((fa, fb) => {
        const a = fa[0],
          b = fb[0]
        if (a.regional !== b.regional) return +a.regional - +b.regional
        /* keys run most- to least-significant, so comparing unlockable before
           additional is what orders the groups regular, additional, unlockable */
        if (a.unlockable !== b.unlockable) return +a.unlockable - +b.unlockable
        if (a.additional !== b.additional) return +a.additional - +b.additional
        return a.index.localeCompare(b.index)
      })
      .flat()
      .sort((a, b) => {
        if (PkmFamily[a.name] === PkmFamily[b.name]) return a.stars - b.stars
        return 0
      })
  }

  return (
    <div style={{ padding: "0 1em" }}>
      <h2>
        <SynergyIcon type={props.type} /> {t(`synergy.${props.type}`)}
      </h2>
      <p>
        {addIconsToDescription(
          t(`synergy_description.${props.type}`, {
            additionalInfo:
              props.type === Synergy.GHOST ? getGhostSpiritCoinSentence() : ""
          })
        )}
      </p>
      {synergyTiers.map((tier: (typeof synergyTiers)[number], i) => {
        return (
          <Fragment key={t(`effect.${tier}`)}>
            <div style={{ display: "flex", alignItems: "flex-start" }}>
              <span style={{ whiteSpace: "nowrap" }}>
                ({SynergyTiersThresholds[props.type][i]}) {t(`effect.${tier}`)}
                :&nbsp;
              </span>
              <SynergyTierDescription tier={tier} />
            </div>
            {tier === EffectEnum.PRIMORDIAL_POWER && <FossilRestorationList />}
            {tier === EffectEnum.DESOLATE_LAND && (
              <WikiNotes>
                <IgnitionList ignitions={MEGA_FIRE_SHARD_IGNITIONS} />
              </WikiNotes>
            )}
          </Fragment>
        )
      })}

      <hr />
      <div style={{ float: "right", justifyItems: "end" }}>
        <PokemonFilters />
        <SynergyOverlaps
          type={props.type}
          pokemons={pokemons}
          overlap={overlap}
          setOverlap={setOverlap}
        />
      </div>
      <table>
        <tbody>
          {(Object.values(Rarity) as Rarity[]).map((rarity) => {
            return (
              <tr key={rarity}>
                <td style={{ color: RarityColor[rarity] }}>
                  {t(`rarity.${rarity}`)}
                </td>
                <td>
                  {(pokemonsPerRarity[rarity] ?? []).map((p) => {
                    const flowerPot = flowerPotByPokemon.get(p.name)
                    return (
                      <div
                        key={p.name}
                        className={cc("pokemon-portrait", {
                          additional: p.additional,
                          unlockable: p.unlockable,
                          regional: p.regional
                        })}
                      >
                        <img
                          src={getPortraitSrc(p.index)}
                          decoding="async"
                          width={40}
                          height={40}
                          data-tooltip-id="game-pokemon-detail-tooltip"
                          data-tooltip-content={p.name}
                        />
                        {flowerPot && (
                          <img
                            className="wiki-flower-pot"
                            src={`assets/environment/flower_pots/${flowerPot.toLowerCase()}.png`}
                            alt=""
                            width={20}
                            height={20}
                          />
                        )}
                      </div>
                    )
                  })}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {props.type === Synergy.AQUATIC && (
        <>
          <hr />
          <WikiTideGuardian />
        </>
      )}
      {props.type === Synergy.FLYING && (
        <>
          <hr />
          <WikiLetterDelivery heading="h3" showSeeds />
        </>
      )}
      {props.type === Synergy.FAIRY && (
        <>
          <hr />
          <WikiFairyWands />
        </>
      )}
      {props.type === Synergy.ROCK && (
        <>
          <hr />
          <WikiAwakening onGoToWeather={props.onGoToWeather} />
        </>
      )}
      {props.type === Synergy.GHOST && (
        <>
          <hr />
          <WikiGhostIncantations />
        </>
      )}
      {props.type === Synergy.FOSSIL && (
        <>
          <hr />
          <WikiFossilUnlocks />
          <hr />
          <WikiFossilRestorations />
        </>
      )}
      <GamePokemonDetailTooltip origin="wiki" />
    </div>
  )
}

export function WikiAllTypes() {
  const [preferences] = usePreferences()
  const rarityOrder = [
    Rarity.COMMON,
    Rarity.UNCOMMON,
    Rarity.RARE,
    Rarity.EPIC,
    Rarity.ULTRA,
    Rarity.HATCH,
    Rarity.UNIQUE,
    Rarity.LEGENDARY,
    Rarity.SPECIAL
  ]
  const pokemons = filterPokemonsAccordingToPreferences(
    Object.values(Pkm),
    preferences
  ).map((p) => getPokemonData(p))

  const pokemonsPerType = Object.fromEntries(
    SynergyArray.map((type) => [type as Synergy, [] as IPokemonData[]])
  )
  for (const p of pokemons) {
    for (const type of p.types) {
      pokemonsPerType[type].push(p)
    }
    if (isProdigyPokemon(p)) pokemonsPerType[Synergy.PRODIGY].push(p)
  }
  pokemonsPerType["protean"] = [
    getPokemonData(Pkm.KECLEON),
    getPokemonData(Pkm.ARCEUS)
  ]

  for (const type in pokemonsPerType) {
    pokemonsPerType[type].sort((a, b) =>
      a.rarity !== b.rarity
        ? rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity)
        : a.stars - b.stars
    ) // put first stage first
  }

  const { t: tBase } = useTranslation()
  const t = tBase as any
  const types = [...SynergyArray, "protean"] as const

  return (
    <>
      <div id="wiki-types-all">
        <div style={{ float: "right", justifyItems: "end" }}>
          <PokemonFilters />
        </div>
        {types.map((type) => {
          return (
            <section key={type}>
              <h2>
                {type === "protean" ? (
                  t("type_fluid")
                ) : (
                  <>
                    <SynergyIcon type={type} /> {t(`synergy.${type}`)}
                  </>
                )}
              </h2>
              <ul>
                {(pokemonsPerType[type] ?? []).map((p) => {
                  return (
                    <li
                      key={p.name}
                      className={cc("pokemon-portrait", {
                        additional: p.additional,
                        unlockable: p.unlockable,
                        regional: p.regional
                      })}
                    >
                      <img
                        src={getPortraitSrc(p.index)}
                        decoding="async"
                        width={40}
                        height={40}
                        data-tooltip-id="game-pokemon-detail-tooltip"
                        data-tooltip-content={p.name}
                      />
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      <GamePokemonDetailTooltip origin="wiki" />
    </>
  )
}
