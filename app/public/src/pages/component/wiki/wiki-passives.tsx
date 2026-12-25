import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { Blessings } from "../../../../../config/game/blessings"
import { precomputedPokemonsImplemented } from "../../../../../models/precomputed/precomputed-pokemons"
import type { Pokemon } from "../../../../../models/colyseus-models/pokemon"
import {
  type Blessing,
  getMegaForms,
  getMegaQuestTextKey,
  MEGA_WISHES
} from "../../../../../types/enum/Blessing"
import { Passive } from "../../../../../types/enum/Passive"
import { Pkm, PkmFamily, PkmIndex } from "../../../../../types/enum/Pokemon"
import { isMegaWithoutWish } from "../../../../../types/enum/SpecialGameRule"
import { Synergy, SynergyArray } from "../../../../../types/enum/Synergy"
import { PassivesAssociatedToWeather } from "../../../../../types/enum/Weather"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { keys } from "../../../../../utils/object"
import { WeatherSupportPassives } from "../../../../../utils/weather"
import { addIconsToDescription } from "../../utils/descriptions"
import jsxTextContent, { cc } from "../../utils/jsx"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import SynergyIcon from "../icons/synergy-icon"
import { BlessingHistoryTooltip } from "../profile/game-history"
import { SearchInput } from "../search-input/search-input"

type PassiveEntry = {
  descriptionKey: string
  pokemons: Pokemon[]
  requiredWish?: Blessing
  lowercaseSearchText: string
}
type PassiveCard = { titlePokemons: Pkm[]; entries: PassiveEntry[] }
type PassiveSection = {
  id: string
  synergy: Synergy | null
  cards: PassiveCard[]
}

const byPokedexOrder = (a: Pokemon, b: Pokemon) =>
  PkmIndex[PkmFamily[a.name]].localeCompare(PkmIndex[PkmFamily[b.name]]) ||
  a.stars - b.stars

const isMega = (pokemon: Pokemon) => pokemon.name.startsWith("MEGA_")

const sharedSectionId = "wiki-passives-shared"
const megaSectionId = "wiki-passives-mega"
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
      if (isMegaWithoutWish(pokemon.name)) return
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
    const cardsByMegas = new Map<string, PassiveCard>()
    const createEntry = (
      descriptionKey: string,
      pokemons: Pokemon[],
      requiredWish?: Blessing
    ): PassiveEntry => ({
      descriptionKey,
      pokemons,
      requiredWish,
      lowercaseSearchText: [
        ...pokemons.map((pokemon) => t(`pkm.${pokemon.name}`)),
        jsxTextContent(addIconsToDescription(t(descriptionKey))),
        requiredWish ? t(`blessing.${requiredWish}.name`) : ""
      ]
        .join("\n")
        .toLowerCase()
    })
    const addToCard = (
      cards: Map<string, PassiveCard>,
      titlePokemons: Pkm[],
      entry: PassiveEntry
    ) => {
      const cardKey = titlePokemons.join(",")
      const card = cards.get(cardKey) ?? { titlePokemons, entries: [] }
      card.entries.push(entry)
      cards.set(cardKey, card)
    }

    pokemonsByPassive.forEach((pokemons, passive) => {
      const sortedPokemons = [...pokemons].sort(byPokedexOrder)
      const entry = createEntry(
        `passive_description.${passive}`,
        sortedPokemons
      )
      if (sortedPokemons.every(isMega)) {
        const megas = sortedPokemons.map((pokemon) => pokemon.name)
        addToCard(cardsByMegas, megas, entry)
        return
      }
      const families = [
        ...new Set(sortedPokemons.map((pokemon) => PkmFamily[pokemon.name]))
      ]
      if (families.length >= minimumFamiliesForSharedPassive) {
        sharedCards.push({ titlePokemons: [], entries: [entry] })
        return
      }
      addToCard(cardsByFamilies, families, entry)
    })
    keys(MEGA_WISHES).forEach((blessing) => {
      const megaWish = MEGA_WISHES[blessing]!
      getMegaForms(megaWish).forEach((megaForm) => {
        const { base, mega } = megaForm
        const basePokemons = precomputedPokemonsImplemented.filter(
          (pokemon) => pokemon.name === base
        )
        const entry = createEntry(
          getMegaQuestTextKey(megaWish, megaForm),
          basePokemons,
          blessing
        )
        addToCard(cardsByMegas, [mega], entry)
      })
    })

    const firstPokemon = (card: PassiveCard) => card.entries[0].pokemons[0]
    const sortEntries = (card: PassiveCard) =>
      card.entries.sort((a, b) =>
        byPokedexOrder(a.pokemons[0], b.pokemons[0])
      )
    cardsByMegas.forEach(sortEntries)
    const cardsBySynergy = new Map<Synergy, PassiveCard[]>()
    cardsByFamilies.forEach((card) => {
      sortEntries(card)
      const synergy = [...firstPokemon(card).types][0] ?? Synergy.NORMAL
      cardsBySynergy.set(synergy, [
        ...(cardsBySynergy.get(synergy) ?? []),
        card
      ])
    })

    const byCardTitle = (a: PassiveCard, b: PassiveCard) =>
      cardTitle(a).localeCompare(cardTitle(b))
    const synergySections: PassiveSection[] = SynergyArray.flatMap(
      (synergy) => {
        const cards = cardsBySynergy.get(synergy)
        if (!cards) return []
        return [
          {
            id: `wiki-passives-${synergy}`,
            synergy,
            cards: cards.sort(byCardTitle)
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
    const megaSection: PassiveSection = {
      id: megaSectionId,
      synergy: null,
      cards: [...cardsByMegas.values()].sort(byCardTitle)
    }
    return [megaSection, ...synergySections, sharedSection].filter(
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
    return card.titlePokemons.map((name) => t(`pkm.${name}`)).join(" / ")
  }

  function sectionIcon(section: PassiveSection) {
    if (section.synergy) return <SynergyIcon type={section.synergy} />
    if (section.id !== megaSectionId) return null
    return <img src="assets/types/MEGA.svg" alt="" className="synergy-icon" />
  }

  function sectionTitle(section: PassiveSection) {
    if (section.id === megaSectionId) return t("mega.title")
    return section.synergy
      ? t(`synergy.${section.synergy}`)
      : t("wiki.passives.shared")
  }

  function entryDescription({ descriptionKey, requiredWish }: PassiveEntry) {
    const description: string = t(descriptionKey)
    if (!requiredWish) return addIconsToDescription(description)
    const [beforeWish, afterWish] = t("mega.required_wish").split("{wish}")
    return (
      <>
        {addIconsToDescription(description.replace(/\.$/, ""))} {beforeWish}
        <span
          className="description-icon"
          data-tooltip-id="wiki-passives-wish-tooltip"
          data-tooltip-content={requiredWish}
        >
          <img
            src={`/assets/blessings/${Blessings[requiredWish].icon}.svg`}
            alt=""
          />
          {t(`blessing.${requiredWish}.name`)}
        </span>
        {afterWish}
      </>
    )
  }

  const renderShownSections = () => (
    <>
      {shownSections.map((section) => (
        <section key={section.id}>
          <h2>
            {sectionIcon(section)}
            {sectionTitle(section)}
            <span className="wiki-passives-count">{section.cards.length}</span>
          </h2>
          <ul className="wiki-passives-list">
            {section.cards.map((card) => (
              <li key={card.entries[0].descriptionKey} className="my-box">
                {card.titlePokemons.length > 0 && <h3>{cardTitle(card)}</h3>}
                {card.entries.map((entry) => (
                  <div
                    key={entry.descriptionKey}
                    className="wiki-passives-entry"
                  >
                    <ul className="wiki-passives-pokemons">
                      {entry.pokemons.map((pokemon) => (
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
                    <p>{entryDescription(entry)}</p>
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
              {sectionIcon(section) ?? sectionTitle(section)}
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
      <BlessingHistoryTooltip id="wiki-passives-wish-tooltip" />
    </div>
  )
}
