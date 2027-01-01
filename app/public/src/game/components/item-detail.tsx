import type Phaser from "phaser"
import { GameObjects } from "phaser"
import React, { useMemo } from "react"
import ReactDOM from "react-dom/client"
import { useTranslation } from "react-i18next"
import { Tooltip } from "../../pages/component/tooltip/tooltip"
import { OneTimeGuildBounties } from "../../../../config/game/guild"
import { ItemStats, SynergyTiersThresholds } from "../../../../config"
import {
  Awakening,
  AwakeningTypes,
  ROCK_AWAKENING_TIER
} from "../../../../types/enum/Awakening"
import { Stat } from "../../../../types/enum/Game"
import {
  ConsumableItems,
  Item,
  ItemComponents,
  ItemRecipe,
  RemovableItems,
  ShinyItems,
  UnholdableItems,
  WeatherByWeatherRocks,
  WeatherRock,
  WeatherRocks
} from "../../../../types/enum/Item"
import { Synergy } from "../../../../types/enum/Synergy"
import { isIn } from "../../../../utils/array"
import { entries } from "../../../../utils/object"
import { getAwakeningFrameStyle } from "../../pages/utils/awakening-frame"
import { addIconsToDescription } from "../../pages/utils/descriptions"
import "./item-detail.css"

export function AwakeningPassive({ rock }: { rock: WeatherRock }) {
  const { t } = useTranslation()
  const awakening = rock as string as Exclude<Awakening, Awakening.NONE>
  const useKey =
    rock === Item.ELDER_CRYSTAL ? "awakening.use_elder" : "awakening.use"

  return (
    <>
      <div className="game-item-detail-awakening-label">
        <img src="/assets/icons/AWAKENING.svg" alt="" aria-hidden="true" />
        {t("awakening.heading")}
      </div>
      <p className="game-item-detail-awakening-requirement">
        {addIconsToDescription(
          t("awakening.requirement", {
            count: SynergyTiersThresholds[Synergy.ROCK][ROCK_AWAKENING_TIER - 1]
          })
        )}
      </p>
      <p className="game-item-detail-awakening-use">
        {addIconsToDescription(
          t(useKey, { type: AwakeningTypes[awakening] })
        )}
      </p>
      <div className="awakening-frame" style={getAwakeningFrameStyle(awakening)}>
        <div className="awakening-frame-text">
          <p>
            {addIconsToDescription(t(`effect_description.CRYSTALLISE_${rock}`))}
          </p>
        </div>
      </div>
    </>
  )
}

export function ItemDetailTooltipContent({
  item,
  claimedBountyPortrait,
  showItemCombinationsTooltip = true,
  showAwakening = true
}: {
  item: Item
  claimedBountyPortrait?: string
  showItemCombinationsTooltip?: boolean
  showAwakening?: boolean
}) {
  const { t } = useTranslation()
  const recipes = useMemo(
    () =>
      ItemComponents.map((c) =>
        entries(ItemRecipe).find(
          ([, recipe]) =>
            recipe != null &&
            ((recipe[0] === item && recipe[1] === c) ||
              (recipe[1] === item && recipe[0] === c))
        )
      ).filter<[Item, Item[]]>((r): r is [Item, Item[]] => r != null),
    [item]
  )

  const formatStat = (stat: Stat, value: number) => {
    let output = value.toString()
    if ([Stat.CRIT_CHANCE, Stat.CRIT_POWER].includes(stat)) {
      output += "%"
    }
    if (value >= 0) {
      output = "+" + output
    }
    return output
  }

  const itemCategoryLabel = useMemo(() => {
    if (claimedBountyPortrait) return t("guild.claimed")
    if (ConsumableItems.includes(item)) return t("consumable_item")
    if (isIn(UnholdableItems, item)) return t("unholdable_item")
    if (isIn(RemovableItems, item)) return t("removable_item")
    if (isIn(ItemComponents, item)) return t("item_component")
    if (isIn(ShinyItems, item)) return t("shiny")
    return null
  }, [item, claimedBountyPortrait, t])

  if (isIn(Object.values(Item), item) === false) return null

  return (
    <div className="game-item-detail">
      <img
        className="game-item-detail-icon"
        src={claimedBountyPortrait ?? `assets/item/${item}.png`}
        alt={t(`item.${item}`)}
      />
      <div className="game-item-detail-name">
        {ItemRecipe[item] && (
          <div className="game-item-recipe">
            {ItemRecipe[item]?.map((item, i) => (
              <React.Fragment key={`component_${i}_${item}`}>
                <img
                  className="game-item-detail-icon"
                  src={`assets/item/${item}.png`}
                  alt={t(`item.${item}`)}
                  key={item}
                />
                {i === 0 && " + "}
              </React.Fragment>
            ))}
          </div>
        )}
        {t(`item.${item}`)}
      </div>
      <div className="game-item-detail-stats">
        {itemCategoryLabel && <i>{itemCategoryLabel}</i>}
        {entries(ItemStats[item] ?? {}).map(([stat, value]) => (
          <div key={stat}>
            <img
              src={`assets/icons/${stat}.png`}
              alt={stat}
              title={t(`stat.${stat}`)}
            />
            <span>{formatStat(stat as Stat, value ?? 0)}</span>
          </div>
        ))}
      </div>
      <p className="game-item-detail-description">
        {isIn(WeatherRocks, item) && (
          <span className="game-item-detail-awakening-label">
            <img
              src={`assets/icons/weather/${WeatherByWeatherRocks.get(item as WeatherRock)!.toLowerCase()}.svg`}
              alt=""
            />
            {t("awakening.weather_rock")}
          </span>
        )}
        {addIconsToDescription(
          claimedBountyPortrait && isIn(OneTimeGuildBounties, item)
            ? t(`guild.claimed_bounty.${item}`)
            : t(`item_description.${item}`)
        )}
      </p>
      {showAwakening && isIn(WeatherRocks, item) && (
        <div className="game-item-detail-awakening">
          <AwakeningPassive rock={item as WeatherRock} />
        </div>
      )}
      {recipes.length > 0 && showItemCombinationsTooltip && (
        <div className="game-item-detail-combinations">
          {recipes.map(([result, recipe]) => {
            const otherComponent = recipe[0] === item ? recipe[1] : recipe[0]
            return (
              <div className="game-item-detail-combination" key={result}>
                <p>+</p>
                <img
                  src={`assets/item/${otherComponent}.png`}
                  alt={t(`item.${otherComponent}`)}
                  data-tooltip-id="item-detail-recipes-tooltip"
                  data-tooltip-content={otherComponent}
                  data-tooltip-place="right"
                />
                <p>=</p>
                <img
                  src={`assets/item/${result}.png`}
                  alt={t(`item.${result}`)}
                  data-tooltip-id="item-detail-recipes-tooltip"
                  data-tooltip-content={result}
                />
              </div>
            )
          })}
        </div>
      )}
      {showItemCombinationsTooltip && (
        <Tooltip
          id="item-detail-recipes-tooltip"
          className="custom-theme-tooltip item-detail-tooltip"
          render={({ content }) => (
            <ItemDetailTooltipContent
              item={content as Item}
              showItemCombinationsTooltip={false}
              showAwakening={showAwakening}
            />
          )}
        />
      )}
    </div>
  )
}

export function ItemDetailTooltip({
  showAwakening = true,
  portalRoot
}: {
  showAwakening?: boolean
  portalRoot?: Element | null
} = {}) {
  return (
    <Tooltip
      id="item-detail-tooltip"
      className="custom-theme-tooltip item-detail-tooltip"
      portalRoot={portalRoot}
      render={({ content }) => (
        <ItemDetailTooltipContent
          item={content as Item}
          showAwakening={showAwakening}
        />
      )}
    />
  )
}

export default class ItemDetail extends GameObjects.DOMElement {
  dom: HTMLDivElement
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    name: Item,
    claimedBountyPortrait?: string
  ) {
    super(scene, x, y)
    this.dom = document.createElement("div")
    this.dom.className = "my-container item-detail-tooltip"
    this.setElement(this.dom)
    const root = ReactDOM.createRoot(this.dom)
    root.render(
      <ItemDetailTooltipContent
        item={name}
        claimedBountyPortrait={claimedBountyPortrait}
      />
    )
  }
}
