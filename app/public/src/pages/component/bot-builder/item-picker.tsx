import { t } from "i18next"
import type React from "react"
import { useState } from "react"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { Dishes, type PkmWithCustom } from "../../../../../types"
import {
  FreeOptions,
  PaidOptions
} from "../../../../../types/enum/ArmoryOptions"
import {
  Berries,
  CraftableItems,
  Item,
  ItemComponents,
  MemoryDiscs,
  ShinyItems,
  TMs,
  Tools,
  UnholdableItems,
  Wands
} from "../../../../../types/enum/Item"
import { isIn } from "../../../../../utils/array"
import { BundleDetailTooltip } from "../../../game/components/bundle-detail"
import { ItemDetailTooltip } from "../../../game/components/item-detail"
import { cc } from "../../utils/jsx"
import {
  type TierListSymbol,
  TierListSymbols
} from "../tier-list/tier-list-symbols"

export default function ItemPicker(props: {
  selected?: PkmWithCustom | Item
  selectEntity?: React.Dispatch<React.SetStateAction<PkmWithCustom | Item>>
  origin: "tier-list" | "bot-builder" | "team-planner"
  showUnholdableItems?: boolean
  infoPanel?: React.ReactNode
}) {
  function handleOnDragStart(e: React.DragEvent, item: Item | TierListSymbol) {
    e.stopPropagation()
    e.dataTransfer.setData("text/plain", `item,${item}`)
  }

  const tabs: {
    label: string
    key: string
    items: readonly (Item | TierListSymbol)[]
    hidden?: boolean
  }[] = [
    { label: t("components"), key: "components", items: ItemComponents },
    { label: t("craftable_items"), key: "craftable", items: CraftableItems },
    {
      label: t("food"),
      key: "food",
      items: [Item.CHEF_HAT, ...Berries, ...Dishes]
    },

    { label: t("tools"), key: "tools", items: Tools },
    {
      label: t("shiny_items"),
      key: "shiny_items",
      items: ShinyItems
    },
    {
      label: t("tm_short"),
      key: "tm",
      items: TMs
    },
    {
      label: t("wands"),
      key: "wands",
      items: Wands,
      hidden: props.origin === "team-planner" || props.origin === "bot-builder"
    },
    ...(props.showUnholdableItems
      ? [
          {
            label: t("bundles"),
            key: "bundles",
            items: [
              ...Object.values(FreeOptions),
              ...Object.values(PaidOptions)
            ] as unknown as Item[]
          }
        ]
      : []),
    {
      label: t("special_items"),
      key: "special_items",
      items: [
        Item.RUSTED_SWORD,
        Item.RUSTED_SHIELD,
        Item.TEAL_MASK,
        Item.WELLSPRING_MASK,
        Item.CORNERSTONE_MASK,
        Item.HEARTHFLAME_MASK,
        ...MemoryDiscs,
        Item.UTILITY_UMBRELLA
      ]
    },
    {
      label: t("tier_list.symbols"),
      key: "symbols",
      items: TierListSymbols,
      hidden: props.origin !== "tier-list"
    },
    {
      label: t("all"),
      key: "all",
      items: Object.values(Item),
      hidden: props.origin !== "team-planner" || process.env.MODE !== "dev"
    }
  ].filter((tab) => !tab.hidden)

  if (props.origin !== "tier-list") {
    tabs.forEach((tab) => {
      if (tab.key !== "tm" && tab.key !== "all") {
        tab.items = tab.items.filter((item) => !isIn(UnholdableItems, item))
      }
    })
  }

  return (
    <Tabs
      className="my-box"
      id="item-picker"
      defaultIndex={
        props.origin === "tier-list" || props.infoPanel
          ? 0
          : Math.max(
              0,
              tabs.findIndex((tab) => tab.key === "craftable")
            )
      }
    >
      <TabList>
        {props.infoPanel && (
          <Tab className="react-tabs__tab item-picker-info-tab">
            <img src="assets/ui/pokeball.svg" alt="" />
            {t("pokemon_info")}
          </Tab>
        )}
        {tabs.map((t) => (
          <Tab key={t.key}>{t.label}</Tab>
        ))}
      </TabList>
      {props.infoPanel && (
        <TabPanel className="react-tabs__tab-panel item-picker-info">
          {props.infoPanel}
        </TabPanel>
      )}
      {tabs.map((t) => (
        <TabPanel key={t.key}>
          {t.key === "all" ? (
            <AllItemsPanel
              items={t.items as Item[]}
              selected={props.selected}
              selectEntity={props.selectEntity}
            />
          ) : (
            t.items.map((item) => {
              if (isIn(TierListSymbols, item)) {
                return (
                  <img
                    key={item}
                    src={"assets/ui/" + item.toLowerCase() + ".svg"}
                    className={"symbol"}
                    draggable
                    onDragStart={(e) => handleOnDragStart(e, item)}
                  />
                )
              } else {
                return (
                  <img
                    key={item}
                    src={"assets/item/" + item + ".png"}
                    className={cc("item", {
                      selected: item === props.selected
                    })}
                    data-tooltip-id={
                      t.key === "bundles"
                        ? "bundle-detail-tooltip"
                        : "item-detail-tooltip"
                    }
                    data-tooltip-content={item}
                    onClick={() => props.selectEntity?.(item)}
                    draggable
                    onDragStart={(e) => handleOnDragStart(e, item)}
                  />
                )
              }
            })
          )}
        </TabPanel>
      ))}
      <ItemDetailTooltip />
      <BundleDetailTooltip />
    </Tabs>
  )
}

function AllItemsPanel(props: {
  items: Item[]
  selected?: PkmWithCustom | Item
  selectEntity?: React.Dispatch<React.SetStateAction<PkmWithCustom | Item>>
}) {
  const [search, setSearch] = useState("")
  const normalizedSearch = search.trim().toLocaleLowerCase()
  const items = props.items.filter((item) => {
    if (!normalizedSearch) return true
    return `${item} ${t(`item.${item}`)}`
      .toLocaleLowerCase()
      .includes(normalizedSearch)
  })

  return (
    <>
      <input
        className="all-items-search"
        type="search"
        value={search}
        placeholder={`${t("search")}…`}
        autoFocus
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      <div className="all-items">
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
