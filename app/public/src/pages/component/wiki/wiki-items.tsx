import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { ALL_MEGA_FORMS } from "../../../../../types/enum/Blessing"
import {
  ArtificialItems,
  Berries,
  Dishes,
  FireShards,
  FishingRods,
  Item,
  ItemComponentsNoScarf,
  ItemRecipe,
  MemoryDiscs,
  Mulches,
  Seeds,
  ShinyItems,
  SpecialItems,
  SynergyGems,
  SynergyGemsBuried,
  TMsBronze,
  TMsGold,
  TMsSilver,
  Tools,
  TownItems,
  GuildBountyItems,
  Wands,
  WeatherRocks
} from "../../../../../types/enum/Item"
import { Synergy } from "../../../../../types/enum/Synergy"
import { isIn } from "../../../../../utils/array"
import {
  BundleDetailTooltipContent
} from "../../../game/components/bundle-detail"
import { ItemDetailTooltip } from "../../../game/components/item-detail"
import { addIconsToDescription } from "../../utils/descriptions"
import SynergyIcon from "../icons/synergy-icon"
import { ArmoryAssistStages } from "../../../../../config"
import {
  type ArmoryOptions,
  ArmoryOptionsPrice,
  FreeOptions,
  PaidOptions
} from "../../../../../types/enum/ArmoryOptions"
import { WikiNotes } from "./wiki-ghost-incantations"

const megaStones = ALL_MEGA_FORMS.map(({ stone }) => stone)

export function ItemList(props: { items: readonly Item[]; icon?: string }) {
  return props.items.map((i) => (
    <li key={i} data-tooltip-id="item-detail-tooltip" data-tooltip-content={i}>
      <img
        src={props.icon ?? "assets/item/" + i + ".png"}
        className="item"
      ></img>
    </li>
  ))
}

function BundleList(props: { bundles: ArmoryOptions[] }) {
  const bundles = [...props.bundles].sort(
    (a, b) => ArmoryOptionsPrice[a] - ArmoryOptionsPrice[b]
  )
  return (
    <ul className="wiki-bundles">
      {bundles.map((bundle) => (
        <li key={bundle}>
          <BundleDetailTooltipContent item={bundle} />
        </li>
      ))}
    </ul>
  )
}

export default function WikiItems() {
  const { t } = useTranslation()
  const otherBuriedItems = [
    Item.TRASH,
    Item.LEFTOVERS,
    Item.COIN,
    Item.NUGGET,
    Item.BIG_NUGGET
  ]
  const specialItems = useMemo(() => {
    const specialItemsToExclude: Item[] = [
      ...MemoryDiscs,
      ...TownItems,
      ...GuildBountyItems,
      ...otherBuriedItems,
      ...FishingRods,
      ...Mulches,
      ...megaStones,
      Item.CHEF_HAT,
      ...FireShards,
      Item.CELL_BATTERY
    ]
    return SpecialItems.filter((i) => !specialItemsToExclude.includes(i))
  }, []) // too many memory discs to display

  const components = ItemComponentsNoScarf

  const sections = [
    { id: "wiki-items-recipes", label: t("wiki.items.item_recipes") },
    { id: "wiki-items-shiny", label: t("shiny_items") },
    { id: "wiki-items-town", label: t("wiki.items.town_items") },
    { id: "wiki-items-special", label: t("special_items") },
    { id: "wiki-items-mega-stones", label: t("wiki.items.mega_stones") },
    {
      id: "wiki-items-synergies",
      label: t("wiki.items.items_from_synergies")
    },
    { id: "wiki-items-bundles", label: t("wiki.items.bundles") }
  ]

  return (
    <div id="wiki-items">
      <nav className="wiki-items-shortcuts">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className="bubbly"
            onClick={() =>
              document
                .getElementById(section.id)
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            {section.label}
          </button>
        ))}
      </nav>
      <article className="craftable">
        <h2 id="wiki-items-recipes">{t("wiki.items.item_recipes")}</h2>
        <p>
          {addIconsToDescription(t("wiki.items.craftable_items_description"))}
        </p>
        <table>
          <tbody>
            <tr>
              <td
                style={{
                  fontSize: "300%",
                  verticalAlign: "middle",
                  textAlign: "center",
                  lineHeight: 0
                }}
              >
                +
              </td>
              {components.map((i) => {
                return (
                  <th
                    key={i}
                    data-tooltip-id="item-detail-tooltip"
                    data-tooltip-content={i}
                  >
                    <img
                      src={"assets/item/" + i + ".png"}
                      className="item"
                    ></img>
                  </th>
                )
              })}
            </tr>
            {components.map((i) => {
              return (
                <tr key={"tr-" + i}>
                  <td
                    data-tooltip-id="item-detail-tooltip"
                    data-tooltip-content={i}
                  >
                    <img
                      src={"assets/item/" + i + ".png"}
                      className="item"
                    ></img>
                  </td>
                  {components.map((j) => {
                    let tier2Item
                    Object.keys(ItemRecipe).forEach((recipeName) => {
                      if (
                        (ItemRecipe[recipeName][0] == i &&
                          ItemRecipe[recipeName][1] == j) ||
                        (ItemRecipe[recipeName][0] == j &&
                          ItemRecipe[recipeName][1] == i)
                      ) {
                        tier2Item = recipeName
                      }
                    })
                    return (
                      <td
                        key={"td-" + i + "-" + j}
                        data-tooltip-id="item-detail-tooltip"
                        data-tooltip-content={tier2Item}
                      >
                        <img
                          src={"assets/item/" + tier2Item + ".png"}
                          className="item"
                        ></img>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </article>
      <article>
        <h2 id="wiki-items-shiny">{t("shiny_items")}</h2>
        <p>{addIconsToDescription(t("wiki.items.shiny_items_description"))}</p>
        <ul className="shiny">
          <ItemList items={ShinyItems} />
        </ul>

        <h2 id="wiki-items-town">{t("wiki.items.town_items")}</h2>
        <p>{t("wiki.items.town_items_description")}</p>
        <ul className="town">
          <ItemList items={TownItems} />
        </ul>

        <h2 id="wiki-items-special">{t("special_items")}</h2>
        <p>{t("wiki.items.special_items_description")}</p>
        <ul className="special">
          <ItemList items={specialItems} />
        </ul>

        <h2 id="wiki-items-mega-stones">{t("wiki.items.mega_stones")}</h2>
        <p>{addIconsToDescription(t("wiki.items.mega_stones_description"))}</p>
        <ul>
          <ItemList items={megaStones} />
        </ul>
      </article>

      <article className="synergy-items">
        <h2 id="wiki-items-synergies">
          {t("wiki.items.items_from_synergies")}
        </h2>

        <h3>
          <SynergyIcon type={Synergy.NORMAL} /> {t("scarves")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.scarves_description"))}</p>
        <table>
          <tbody>
            <tr>
              <td
                style={{
                  fontSize: "300%",
                  verticalAlign: "middle",
                  textAlign: "center",
                  lineHeight: 0
                }}
              >
                +
              </td>
              {[...components, Item.SILK_SCARF].map((i) => {
                return (
                  <th
                    key={i}
                    data-tooltip-id="item-detail-tooltip"
                    data-tooltip-content={i}
                  >
                    <img
                      src={"assets/item/" + i + ".png"}
                      className="item"
                    ></img>
                  </th>
                )
              })}
            </tr>
            <tr>
              <td
                data-tooltip-id="item-detail-tooltip"
                data-tooltip-content={Item.SILK_SCARF}
              >
                <img
                  src={"assets/item/" + Item.SILK_SCARF + ".png"}
                  className="item"
                ></img>
              </td>
              {[...components, Item.SILK_SCARF].map((j) => {
                let tier2Item
                Object.keys(ItemRecipe).forEach((recipeName) => {
                  if (
                    (ItemRecipe[recipeName][0] == Item.SILK_SCARF &&
                      ItemRecipe[recipeName][1] == j) ||
                    (ItemRecipe[recipeName][0] == j &&
                      ItemRecipe[recipeName][1] == Item.SILK_SCARF)
                  ) {
                    tier2Item = recipeName
                  }
                })
                return (
                  <td
                    key={"td-" + Item.SILK_SCARF + "-" + j}
                    data-tooltip-id="item-detail-tooltip"
                    data-tooltip-content={tier2Item}
                  >
                    <img
                      src={"assets/item/" + tier2Item + ".png"}
                      className="item"
                    ></img>
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
        <h3>
          <SynergyIcon type={Synergy.FLYING} /> {t("item.LETTER")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.letter_description"))}</p>
        <ul>
          <ItemList items={[Item.LETTER]} />

        </ul>
        <p>{addIconsToDescription(t("wiki.items.seeds_description"))}</p>
        <ul>
          <ItemList items={Seeds} />
        </ul>
        <h3>
          <SynergyIcon type={Synergy.ARTIFICIAL} /> {t("tools")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.tools_description"))}</p>
        <ul>
          <ItemList items={ArtificialItems} />
        </ul>
        <p>{addIconsToDescription(t("wiki.items.other_tools_description"))}</p>
        <ul>
          <ItemList
            items={Tools.filter((i) => isIn(ArtificialItems, i) === false)}
          />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.GROUND} /> {t("wiki.items.gems")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.gems_description"))}</p>
        <ul>
          <ItemList items={SynergyGemsBuried} />
        </ul>
        <p>
          {addIconsToDescription(t("wiki.items.gems_not_buried_description"))}
        </p>
        <ul>
          <ItemList
            items={SynergyGems.filter(
              (gem) => SynergyGemsBuried.includes(gem) === false
            )}
          />
        </ul>
        <p>
          {addIconsToDescription(
            t("wiki.items.you_may_also_find_in_the_ground")
          )}
        </p>
        <ul>
          <ItemList items={otherBuriedItems} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.ROCK} /> {t("wiki.items.weather_rocks")}
        </h3>
        <p>
          {addIconsToDescription(t("wiki.items.weather_rocks_description"))}
        </p>
        <ul>
          <ItemList items={WeatherRocks} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.FAIRY} /> {t("wiki.items.wands")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.wands_description"))}</p>
        <ul>
          <ItemList items={Wands} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.HUMAN} /> {t("tm")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.tm_description"))}</p>
        <ul>
          <ItemList items={TMsBronze} />
          <ItemList items={TMsSilver} />
          <ItemList items={TMsGold} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.GRASS} /> {t("wiki.items.berries")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.berries_description"))}</p>
        <ul>
          {Berries.filter((b) => b !== Item.NANAB_BERRY).map((berry) => (
            <li
              key={berry}
              data-tooltip-id="item-detail-tooltip"
              data-tooltip-content={berry}
            >
              <img src={"assets/item/" + berry + ".png"} className="item"></img>
              <br />
              <img
                src={"assets/environment/berry_trees/" + berry + "_6.png"}
                className="tree"
              ></img>
            </li>
          ))}
        </ul>

        <h3>
          <SynergyIcon type={Synergy.GOURMET} /> {t("wiki.items.dishes")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.dishes_description"))}</p>
        <ul>
          <ItemList
            items={[Item.CHEF_HAT, ...Dishes, Item.NANAB_BERRY] as Item[]}
          />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.WATER} /> {t("wiki.items.fishing_rods")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.fishing_rods_description"))}</p>
        <ul>
          <ItemList items={[...FishingRods].reverse()} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.FLORA} /> {t("wiki.items.mulch")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.mulch_description"))}</p>
        <ul>
          <ItemList items={Mulches} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.ELECTRIC} /> {t("item.CELL_BATTERY")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.cell_battery_description"))}</p>
        <ul>
          <ItemList items={[Item.CELL_BATTERY]} />
        </ul>

        <h3>
          <SynergyIcon type={Synergy.FIRE} /> {t("item.FIRE_SHARD")}
        </h3>
        <p>{addIconsToDescription(t("wiki.items.fire_shard_description"))}</p>
        <ul>
          <ItemList items={[Item.FIRE_SHARD]} />
        </ul>
        <WikiNotes>
          <ul>
            <ItemList items={[Item.FIRE_SHARD_X, Item.FIRE_SHARD_Y]} />
          </ul>
        </WikiNotes>

      </article>

      <article className="bundles">
        <h2 id="wiki-items-bundles">{t("wiki.items.bundles")}</h2>
        <p>
          {addIconsToDescription(
            t("wiki.items.bundles_description", {
              stages: ArmoryAssistStages.join(", ")
            })
          )}
        </p>
        <p>{addIconsToDescription(t("wiki.items.bundles_bench_note"))}</p>
        <h3 className="wiki-bundles-heading">
          {t("wiki.items.bundles_free")}
        </h3>
        <BundleList bundles={Object.values(FreeOptions)} />
        <h3 className="wiki-bundles-heading">
          {t("wiki.items.bundles_paid")}
        </h3>
        <BundleList bundles={Object.values(PaidOptions)} />
      </article>

      <ItemDetailTooltip />
    </div>
  )
}
