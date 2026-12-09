import React, { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { useLocation } from "react-router"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { Tooltip } from "../tooltip/tooltip"
import { RarityColor } from "../../../../../config"
import { Blessings } from "../../../../../config/game/blessings"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import { useMarkedSynergies } from "./marked-synergies"
import { PRECOMPUTED_POKEMONS_PER_TYPE } from "../../../../../models/precomputed/precomputed-types"
import { Emotion, type PkmWithCustom } from "../../../../../types"
import { Blessing } from "../../../../../types/enum/Blessing"
import { Rarity } from "../../../../../types/enum/Game"
import { Item } from "../../../../../types/enum/Item"
import {
  Pkm,
  PkmFamily,
  PkmIndex,
  PkmRegionalBaseVariants,
  PkmRegionalVariants
} from "../../../../../types/enum/Pokemon"
import {
  RulesWithAllPokemonsAvailable
} from "../../../../../types/enum/SpecialGameRule"
import type { Synergy } from "../../../../../types/enum/Synergy"
import type { IPokemonData } from "../../../../../types/interfaces/PokemonData"
import { groupBy } from "../../../../../utils/array"
import { getPortraitSrc } from "../../../../../utils/avatar"
import {
  selectConnectedPlayer,
  selectSpectatedPlayer,
  useAppSelector
} from "../../../hooks"
import { usePreferences } from "../../../preferences"
import { cc } from "../../utils/jsx"
import { LocalStoreKeys, localStore } from "../../utils/store"
import { Checkbox } from "../checkbox/checkbox"
import { GamePokemonDetailTooltip } from "../game/game-pokemon-detail"
import SynergyIcon from "../icons/synergy-icon"
import {
  filterPokemonsAccordingToPreferences,
  PokemonFilters
} from "../pokemon-filters/pokemon-filters"
import {
  BlessingStages,
  BlessingTooltipCard,
  blessingTierClass
} from "../synergy/blessing-tooltip-card"
import { SynergyOverlaps } from "../synergy-overlaps/synergy-overlaps"
import {
  BLESSING_TIER_ORDER,
  compareBlessingsBySynergy,
  getBlessingShortLabel
} from "../tier-list/blessing-short-label"
import { BlessingSynergyBadges } from "../tier-list/blessing-synergy-badges"

export default function PokemonPicker(props: {
  selected?: PkmWithCustom | Item
  selectEntity?: React.Dispatch<React.SetStateAction<PkmWithCustom | Item>>
  addEntity?: (e: PkmWithCustom) => void
  showDevItems?: boolean
  showBlessings?: boolean
  hideHoverDetail?: boolean
  canMarkSynergies?: boolean
}) {
  const { markedSynergies, toggleMarkedSynergy } = useMarkedSynergies()
  const pokemonTabs = [...Object.keys(PRECOMPUTED_POKEMONS_PER_TYPE), "none"]
  const tabs = [
    ...pokemonTabs,
    ...(props.showBlessings ? ["blessings"] : []),
    ...(props.showDevItems ? ["dev"] : [])
  ]
  const pokemonsPerTab: Pkm[][] = pokemonTabs.map((t) =>
    t === "none"
      ? [
          Pkm.KECLEON,
          Pkm.ARCEUS,
          Pkm.PILLAR_WOOD,
          Pkm.PILLAR_IRON,
          Pkm.PILLAR_CONCRETE,
          Pkm.EGG
        ]
      : PRECOMPUTED_POKEMONS_PER_TYPE[t]
  )

  return (
    <Tabs
      className="my-box"
      id="pokemon-picker"
      defaultIndex={localStore.get(LocalStoreKeys.LAST_TAB_OPENED_PICKER) ?? 0}
      onSelect={(index) =>
        localStore.set(LocalStoreKeys.LAST_TAB_OPENED_PICKER, index)
      }
    >
      <TabList>
        {tabs.map((t) => {
          return (
            <Tab
              key={t}
              className={cc("react-tabs__tab", {
                marked:
                  !!props.canMarkSynergies &&
                  markedSynergies.includes(t as Synergy)
              })}
            >
              {t === "blessings" ? (
                <img
                  className="blessings-tab-icon"
                  src="assets/icons/blessing_stats.svg"
                  alt="Blessings"
                />
              ) : t === "dev" ? (
                "Dev"
              ) : t === "none" ? (
                "?"
              ) : (
                <div
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", `synergy,${t}`)
                    e.stopPropagation() // Prevent tab switching
                  }}
                  onDragEnd={() => {
                    // Reset cursor after drag
                  }}
                  style={{
                    display: "block",
                    cursor: "var(--cursor-grab)",
                    userSelect: "none"
                  }}
                  onMouseDown={(e) => {
                    e.currentTarget.style.cursor = "var(--cursor-grabbing)"
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.style.cursor = "var(--cursor-grab)"
                  }}
                >
                  <SynergyIcon type={t as Synergy} />
                </div>
              )}
            </Tab>
          )
        })}
      </TabList>

      {pokemonsPerTab.map((pokemons, i) => {
        return (
          <TabPanel key={"pokemons-tab-" + i}>
            <PokemonPickerTab
              selected={props.selected}
              selectEntity={props.selectEntity}
              addEntity={props.addEntity}
              hideHoverDetail={props.hideHoverDetail}
              isMarked={
                props.canMarkSynergies
                  ? markedSynergies.includes(tabs[i] as Synergy)
                  : undefined
              }
              onToggleMark={() => toggleMarkedSynergy(tabs[i] as Synergy)}
              pokemons={pokemons}
              type={tabs[i] as Synergy}
            />
          </TabPanel>
        )
      })}
      {props.showBlessings && (
        <TabPanel>
          <div className="tier-list-blessings">
            {BLESSING_TIER_ORDER.map((tier) => (
              <section key={tier} className="tier-list-blessing-tier">
                <h3>{tier}</h3>
                <div>
                  {(Object.values(Blessing) as Blessing[])
                    .filter((blessing) => Blessings[blessing].tier === tier)
                    .sort(compareBlessingsBySynergy)
                    .map((blessing) => {
                      const tooltipId = `tier-list-blessing-${blessing}`
                      const shortLabel = getBlessingShortLabel(blessing)
                      return (
                        <React.Fragment key={blessing}>
                          <div
                            className={`tier-list-blessing-choice ${blessingTierClass(blessing)}`}
                            data-tooltip-id={tooltipId}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation()
                              e.dataTransfer.setData(
                                "text/plain",
                                `blessing,${blessing}`
                              )
                            }}
                          >
                            <img
                              src={`/assets/blessings/${Blessings[blessing].icon}.svg`}
                              alt={blessing}
                            />
                            <BlessingSynergyBadges blessing={blessing} />
                            {shortLabel && <span>{shortLabel}</span>}
                          </div>
                          <Tooltip
                            id={tooltipId}
                            className="custom-theme-tooltip blessing-panel-tooltip"
                            globalCloseEvents={{ scroll: true }}
                          >
                            <BlessingTooltipCard blessing={blessing}>
                              <BlessingStages blessing={blessing} />
                            </BlessingTooltipCard>
                          </Tooltip>
                        </React.Fragment>
                      )
                    })}
                </div>
              </section>
            ))}
          </div>
        </TabPanel>
      )}
      {props.showDevItems && (
        <TabPanel>
          <DevItemPicker
            selected={props.selected}
            selectEntity={props.selectEntity}
          />
        </TabPanel>
      )}
    </Tabs>
  )
}

function DevItemPicker(props: {
  selected?: PkmWithCustom | Item
  selectEntity?: React.Dispatch<React.SetStateAction<PkmWithCustom | Item>>
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const normalizedSearch = search.trim().toLocaleLowerCase()
  const items = Object.values(Item).filter((item) => {
    if (!normalizedSearch) return true
    return `${item} ${t(`item.${item}`)}`
      .toLocaleLowerCase()
      .includes(normalizedSearch)
  })

  return (
    <>
      <input
        className="dev-item-search"
        type="search"
        value={search}
        placeholder={`${t("search")}…`}
        autoFocus
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      <div className="dev-items">
        {items.map((item) => (
          <img
            key={item}
            src={`assets/item/${item}.png`}
            className={cc("item", { selected: item === props.selected })}
            data-tooltip-id="item-detail-tooltip"
            data-tooltip-content={item}
            onClick={() => props.selectEntity?.(item)}
            draggable
            onDragStart={(e) => {
              e.stopPropagation()
              e.dataTransfer.setData("text/plain", `item,${item}`)
            }}
          />
        ))}
      </div>
    </>
  )
}

function PokemonPickerTab(props: {
  pokemons: Pkm[]
  selected?: PkmWithCustom | Item
  selectEntity?: React.Dispatch<React.SetStateAction<PkmWithCustom | Item>>
  addEntity?: (e: PkmWithCustom) => void
  hideHoverDetail?: boolean
  isMarked?: boolean
  onToggleMark?: () => void
  type: Synergy | "none"
}) {
  const [preferences, setPreferences] = usePreferences()
  const { t } = useTranslation()
  const [isDragging, setIsDragging] = useState(false)

  function handleOnDragStart(e: React.DragEvent, name: Pkm) {
    e.stopPropagation()
    e.dataTransfer.setData("text/plain", `pokemon,${name}`)
    setIsDragging(true)
  }

  function handleOnDragEnd() {
    setIsDragging(false)
  }

  const ingame = useLocation().pathname === "/game"
  const [overlap, setOverlap] = useState<Synergy | null>(null)
  const additionalPokemons = useAppSelector(
    (state) => state.game.additionalPokemons
  )
  const specialGameRule = useAppSelector((state) => state.game.specialGameRule)
  const currentPlayer = useAppSelector(selectConnectedPlayer)
  const spectatedPlayer = useAppSelector(selectSpectatedPlayer)
  const player = currentPlayer ?? spectatedPlayer // when spectating another lobby, use that spectated player's data for team planner
  const regionalPokemons: Pkm[] = player?.regionalPokemons?.slice() ?? []

  const shouldIncludeNonPkm = props.type === "none"
  const filteredPokemons = useMemo(
    () =>
      filterPokemonsAccordingToPreferences(
        props.pokemons,
        preferences,
        shouldIncludeNonPkm
      )
        .map((p) => getPokemonData(p))
        .filter((p) => (overlap ? p.types.includes(overlap) : true))
        .filter((p) => {
          const family = PkmFamily[p.name]
          const baseVariantName = PkmRegionalBaseVariants[family] ?? family
          const regionalVariants = PkmRegionalVariants[family]
          const isInAddPicks = additionalPokemons.includes(baseVariantName)
          const isInRegion = p.regional && regionalPokemons.includes(family)
          const hasVariantInRegion = regionalVariants?.some((variant) =>
            regionalPokemons.includes(variant)
          )
          const isAvailable =
            (!p.regional || isInRegion) &&
            (!p.additional || isInAddPicks) &&
            !hasVariantInRegion
          return (
            !ingame ||
            !preferences.filterAvailableAddsAndRegionals ||
            isAvailable ||
            (specialGameRule != null &&
              RulesWithAllPokemonsAvailable.includes(specialGameRule))
          )
        }),
    [
      props.pokemons,
      overlap,
      preferences.showAdditionalPool,
      preferences.showRegionalPool,
      preferences.showRegularPool,
      preferences.showEvolutions,
      preferences.showAltForms,
      preferences.showMegaEvolutions,
      preferences.filterAvailableAddsAndRegionals,
      additionalPokemons,
      regionalPokemons,
      ingame,
      specialGameRule
    ]
  )

  const pokemonsPerRarity = useMemo(() => {
    const pokemonsPerRarity = groupBy(filteredPokemons, (p) => p.rarity)
    for (const rarity in pokemonsPerRarity) {
      pokemonsPerRarity[rarity].sort((a: IPokemonData, b: IPokemonData) => {
        if (a.regional !== b.regional) return +a.regional - +b.regional
        if (a.additional !== b.additional) return +a.additional - +b.additional
        if (PkmFamily[a.name] === PkmFamily[b.name]) return a.stars - b.stars
        return PkmIndex[PkmFamily[a.name]].localeCompare(
          PkmIndex[PkmFamily[b.name]]
        )
      })
    }
    return pokemonsPerRarity
  }, [filteredPokemons])

  return (
    <>
      <div
        className="filters"
        style={{
          display: "flex",
          justifyContent: "end",
          gap: "1em"
        }}
      >
        {props.isMarked !== undefined && props.type !== "none" && (
          <button
            className={cc(
              "bubbly",
              props.isMarked ? "red" : "green",
              "mark-synergy-button"
            )}
            title={t("mark_synergy_in_shop_hint", {
              synergy: t(`synergy.${props.type}`)
            })}
            onClick={props.onToggleMark}
          >
            <img
              className="mark-synergy-pawn"
              src="assets/ui/planned.png"
              alt=""
            />
            {props.isMarked ? t("unmark") : t("mark")}
          </button>
        )}
        {ingame && (
          <Checkbox
            checked={preferences.filterAvailableAddsAndRegionals}
            onToggle={(checked) => {
              setPreferences({ filterAvailableAddsAndRegionals: checked })
            }}
            label={t("show_only_available_picks")}
            isDark
          />
        )}
        <PokemonFilters />
        {props.type !== "none" && (
          <SynergyOverlaps
            type={props.type}
            pokemons={filteredPokemons}
            overlap={overlap}
            setOverlap={setOverlap}
          />
        )}
      </div>
      <dl>
        {Object.values(Rarity).map((rarity) => (
          <React.Fragment key={rarity}>
            <dt
              style={{
                color: RarityColor[rarity],
                textTransform: "uppercase",
                fontWeight: "500",
                fontSize: "80%",
                alignContent: "center"
              }}
            >
              {t(`rarity.${rarity}`)}
            </dt>
            <dd style={{ display: "flex", flexWrap: "wrap", gap: "1px" }}>
              {(pokemonsPerRarity[rarity] ?? []).map((p) => (
                <div
                  className={cc("pokemon-portrait", {
                    additional: p.additional,
                    regional: p.regional,
                    selected: p.name === props.selected?.["name"]
                  })}
                  onClick={() => {
                    props.selectEntity?.({
                      name: p.name,
                      emotion: Emotion.NORMAL,
                      shiny: false
                    })
                  }}
                  onDoubleClick={(e) => {
                    e.preventDefault()
                    props.addEntity?.({
                      name: p.name,
                      emotion: Emotion.NORMAL,
                      shiny: false
                    })
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    props.addEntity?.({
                      name: p.name,
                      emotion: Emotion.NORMAL,
                      shiny: false
                    })
                  }}
                  key={p.name}
                  data-tooltip-id={
                    props.hideHoverDetail
                      ? undefined
                      : "game-pokemon-detail-tooltip"
                  }
                  data-tooltip-content={p.name}
                  draggable
                  onDragStart={(e) => handleOnDragStart(e, p.name)}
                  onDragEnd={handleOnDragEnd}
                >
                  <img src={getPortraitSrc(p.index)} />
                </div>
              ))}
            </dd>
          </React.Fragment>
        ))}
      </dl>
      {!props.hideHoverDetail && (
        <GamePokemonDetailTooltip
          origin="planner"
          {...(isDragging ? { isOpen: false } : {})}
        />
      )}
    </>
  )
}
