import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { precomputedPokemonsImplemented } from "../../../../../models/precomputed/precomputed-pokemons"
import type { Pokemon } from "../../../../../models/colyseus-models/pokemon"
import { Passive } from "../../../../../types/enum/Passive"
import { Pkm, PkmFamily, PkmIndex } from "../../../../../types/enum/Pokemon"
import { Synergy, SynergyArray } from "../../../../../types/enum/Synergy"
import { PassivesAssociatedToWeather } from "../../../../../types/enum/Weather"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { WeatherSupportPassives } from "../../../../../utils/weather"
import { addIconsToDescription } from "../../utils/descriptions"
import jsxTextContent, { cc } from "../../utils/jsx"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import SynergyIcon from "../icons/synergy-icon"
import { SearchInput } from "../search-input/search-input"

type PassiveEntry = {
  passive: Passive
  pokemons: Pokemon[]
  lowercaseSearchText: string
}
type PassiveCard = { families: Pkm[]; entries: PassiveEntry[] }
type PassiveSection = {
  id: string
  synergy: Synergy | null
  cards: PassiveCard[]
}

const byPokedexOrder = (a: Pokemon, b: Pokemon) =>
  PkmIndex[PkmFamily[a.name]].localeCompare(PkmIndex[PkmFamily[b.name]]) ||
  a.stars - b.stars

const sharedSectionId = "wiki-passives-shared"
const minimumFamiliesForSharedPassive = 4

// already listed per weather on the wiki's Weather tab
const passivesShownOnWeatherTab = new Set<Passive>([
  ...(Object.keys(WeatherSupportPassives) as Passive[]),
  ...[...PassivesAssociatedToWeather.values()].flat(),
  Passive.LANDORUS,
  Passive.THUNDURUS,
  Passive.TORNADUS,
  Passive.ENAMORUS,
  Passive.DROUGHT_OR_SANDSTORM,
  Passive.DROUGHT_OR_ZENITH,
  Passive.ECLIPSE_OR_MAGNET_STORM,
  Passive.ECLIPSE_OR_MURKY,
  Passive.ECLIPSE_OR_NIGHT,
  Passive.RAIN_OR_STORM
])

export default function WikiPassives() {
  const { t: tBase, i18n } = useTranslation()
  const t = tBase as any
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTabIndex, setSelectedTabIndex] = useState(0)

  const sections = useMemo(() => {
    const pokemonsByPassive = new Map<Passive, Pokemon[]>()
    precomputedPokemonsImplemented.forEach((pokemon) => {
      new Set([pokemon.passive, pokemon.passive2]).forEach((passive) => {
        if (!passive || passive === Passive.NONE) return
        if (passivesShownOnWeatherTab.has(passive)) return
        if (!i18n.exists(`passive_description.${passive}`)) return
        pokemonsByPassive.set(passive, [
          ...(pokemonsByPassive.get(passive) ?? []),
          pokemon
        ])
      })
    })

    const sharedCards: PassiveCard[] = []
    const cardsByFamilies = new Map<string, PassiveCard>()
    pokemonsByPassive.forEach((pokemons, passive) => {
      const sortedPokemons = [...pokemons].sort(byPokedexOrder)
      const lowercaseSearchText = [
        ...sortedPokemons.map((pokemon) => t(`pkm.${pokemon.name}`)),
        jsxTextContent(
          addIconsToDescription(t(`passive_description.${passive}`))
        )
      ]
        .join("\n")
        .toLowerCase()
      const entry = { passive, pokemons: sortedPokemons, lowercaseSearchText }
      const families = [
        ...new Set(sortedPokemons.map((pokemon) => PkmFamily[pokemon.name]))
      ]
      if (families.length >= minimumFamiliesForSharedPassive) {
        sharedCards.push({ families: [], entries: [entry] })
        return
      }
      const familiesKey = families.join(",")
      const card = cardsByFamilies.get(familiesKey) ?? {
        families,
        entries: []
      }
      card.entries.push(entry)
      cardsByFamilies.set(familiesKey, card)
    })

    const firstPokemon = (card: PassiveCard) => card.entries[0].pokemons[0]
    const cardsBySynergy = new Map<Synergy, PassiveCard[]>()
    cardsByFamilies.forEach((card) => {
      card.entries.sort((a, b) =>
        byPokedexOrder(a.pokemons[0], b.pokemons[0])
      )
      const synergy = [...firstPokemon(card).types][0] ?? Synergy.NORMAL
      cardsBySynergy.set(synergy, [
        ...(cardsBySynergy.get(synergy) ?? []),
        card
      ])
    })

    const byFamilyName = (a: PassiveCard, b: PassiveCard) =>
      cardTitle(a).localeCompare(cardTitle(b))
    const synergySections: PassiveSection[] = SynergyArray.flatMap(
      (synergy) => {
        const cards = cardsBySynergy.get(synergy)
        if (!cards) return []
        return [
          {
            id: `wiki-passives-${synergy}`,
            synergy,
            cards: cards.sort(byFamilyName)
          }
        ]
      }
    )
    const sharedSection: PassiveSection = {
      id: sharedSectionId,
      synergy: null,
      cards: sharedCards.sort((a, b) =>
        byPokedexOrder(firstPokemon(a), firstPokemon(b))
      )
    }
    return [sharedSection, ...synergySections].filter(
      (section) => section.cards.length > 0
    )
  }, [i18n, t])

  const query = searchQuery.trim().toLowerCase()
  const shownSections = query
    ? sections
        .map((section) => {
          const sectionTitleMatches = sectionTitle(section)
            .toLowerCase()
            .includes(query)
          return {
            ...section,
            cards: sectionTitleMatches
              ? section.cards
              : section.cards.filter(({ entries }) =>
                  entries.some((entry) =>
                    entry.lowercaseSearchText.includes(query)
                  )
                )
          }
        })
        .filter((section) => section.cards.length > 0)
    : selectedTabIndex >= sections.length
      ? sections
      : sections.slice(selectedTabIndex, selectedTabIndex + 1)

  function cardTitle(card: PassiveCard): string {
    return card.families.map((family) => t(`pkm.${family}`)).join(" / ")
  }

  function sectionTitle(section: PassiveSection) {
    return section.synergy
      ? t(`synergy.${section.synergy}`)
      : t("wiki.passives.shared")
  }

  const renderShownSections = () => (
    <>
      {shownSections.map((section) => (
        <section key={section.id}>
          <h2>
            {section.synergy && <SynergyIcon type={section.synergy} />}
            {sectionTitle(section)}
            <span className="wiki-passives-count">{section.cards.length}</span>
          </h2>
          <ul className="wiki-passives-list">
            {section.cards.map((card) => (
              <li key={card.entries[0].passive} className="my-box">
                {card.families.length > 0 && <h3>{cardTitle(card)}</h3>}
                {card.entries.map(({ passive, pokemons }) => (
                  <div key={passive} className="wiki-passives-entry">
                    <ul className="wiki-passives-pokemons">
                      {pokemons.map((pokemon) => (
                        <li key={pokemon.name}>
                          <div
                            className={cc("pokemon-portrait", {
                              additional: pokemon.additional,
                              regional: pokemon.regional
                            })}
                            data-tooltip-id="game-pokemon-detail-tooltip"
                            data-tooltip-content={pokemon.name}
                          >
                            <img
                              src={getPortraitSrc(pokemon.index)}
                              alt={t(`pkm.${pokemon.name}`)}
                              decoding="async"
                              width={40}
                              height={40}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                    <p>
                      {addIconsToDescription(
                        t(`passive_description.${passive}`)
                      )}
                    </p>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )

  return (
    <div id="wiki-passives">
      <Tabs
        className="wiki-synergy-tabs"
        selectedIndex={selectedTabIndex}
        onSelect={(index) => setSelectedTabIndex(index)}
      >
        <TabList>
          {sections.map((section) => (
            <Tab key={section.id} title={sectionTitle(section)}>
              {section.synergy ? (
                <SynergyIcon type={section.synergy} />
              ) : (
                sectionTitle(section)
              )}
            </Tab>
          ))}
          <Tab key="all">{t("all")}</Tab>
        </TabList>
        <SearchInput value={searchQuery} onChange={setSearchQuery} />
        {sections.map((section) => (
          <TabPanel key={section.id}>{renderShownSections()}</TabPanel>
        ))}
        <TabPanel key="all">{renderShownSections()}</TabPanel>
      </Tabs>
      <GamePokemonDetailTooltip origin="wiki" />
    </div>
  )
}
