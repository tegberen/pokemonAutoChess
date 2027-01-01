import type Phaser from "phaser"
import { GameObjects } from "phaser"
import { useMemo } from "react"
import ReactDOM from "react-dom/client"
import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import { ItemStats, RarityColor } from "../../../../../config"
import { InimitableAbilities } from "../../../../../config/game/abilities"
import { DishByPkm } from "../../../../../config/game/dishes"
import PokemonFactory from "../../../../../models/pokemon-factory"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import type { Emotion, IPokemon, IPokemonEntity } from "../../../../../types"
import { Ability } from "../../../../../types/enum/Ability"
import { Awakening } from "../../../../../types/enum/Awakening"
import {
  ALL_MEGA_FORMS,
  getOwnedMegaForms,
  MEGA_TEAM_SLOTS
} from "../../../../../types/enum/Blessing"
import { Stat } from "../../../../../types/enum/Game"
import {
  AbilityPerTM,
  Item,
  TMsBronze,
  TMsGold
} from "../../../../../types/enum/Item"
import { Passive } from "../../../../../types/enum/Passive"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { isMegaEvolutionLocked } from "../../../../../types/enum/SpecialGameRule"
import { Status } from "../../../../../types/enum/Status"
import { Synergy } from "../../../../../types/enum/Synergy"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { roundToNDigits } from "../../../../../utils/number"
import { schemaValues } from "../../../../../utils/schemas"
import { getGameScene } from "../../game"
import { getAwakeningFrameStyle } from "../../utils/awakening-frame"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { AbilityTooltip } from "../ability/ability-tooltip"
import SynergyIcon from "../icons/synergy-icon"
import PokemonPortrait from "../pokemon-portrait"
import { GameTooltipBar } from "./game-tooltip-bar"
import "./game-pokemon-detail.css"

const FIELD_STATUSES = [
  { field: "grassField", status: Status.GRASS_FIELD },
  { field: "electricField", status: Status.ELECTRIC_FIELD },
  { field: "psychicField", status: Status.PSYCHIC_FIELD },
  { field: "fairyField", status: Status.FAIRY_FIELD }
] as const

interface StatInfo {
  stat: Stat
  value: number
  baseValue: number
  formatter?: (value: number) => string
}

// read from the scene, not the store: the tooltip over the board renders
// outside of the store's provider
function getMegaMarkers(
  pokemon: IPokemon | IPokemonEntity,
  isInMatch: boolean
): { canMegaEvolve: boolean; teamSlots?: number } {
  const scene = isInMatch ? getGameScene() : undefined
  const blessings = scene?.room?.state.blessingsByPlayerId.get(
    scene?.board?.player.id ?? ""
  )?.blessings
  const canMegaEvolve = getOwnedMegaForms(blessings).some(
    ({ base }) => base === pokemon.name
  )
  const takesMegaSlots = ALL_MEGA_FORMS.some(
    ({ mega }) => mega === pokemon.name
  )
  if (!takesMegaSlots) return { canMegaEvolve }
  return {
    canMegaEvolve,
    teamSlots: pokemon.items.has(Item.GOLD_BOW)
      ? MEGA_TEAM_SLOTS - 1
      : MEGA_TEAM_SLOTS
  }
}

export function GamePokemonDetail(props: {
  pokemon: Pkm | IPokemon | IPokemonEntity | null | undefined
  origin:
    | "shop"
    | "proposition"
    | "team"
    | "planner"
    | "battle"
    | "wiki"
    | "patchnotes"
    | "after"
  shiny?: boolean
  emotion?: Emotion
  seasonPortraitId?: string
  isAlly?: boolean
}) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const pokemon = useMemo<IPokemon | IPokemonEntity | null>(() => {
    if (!props.pokemon) {
      return null
    }
    if (typeof props.pokemon === "string") {
      const pokemon = PokemonFactory.createPokemonFromName(props.pokemon)
      pokemon.pp = pokemon.maxPP
      return pokemon
    }
    return props.pokemon
  }, [props.pokemon])

  const pokemonStats = useMemo(() => {
    if (!pokemon) {
      return []
    }

    const baseStats = PokemonFactory.createPokemonFromName(pokemon.name)
    const stats: StatInfo[] = [
      { stat: Stat.DEF, value: pokemon.def, baseValue: baseStats.def },
      { stat: Stat.ATK, value: pokemon.atk, baseValue: baseStats.atk },
      {
        stat: Stat.CRIT_CHANCE,
        value: pokemon.critChance,
        baseValue: baseStats.critChance,
        formatter: (value: number) => `${value}%`
      },
      { stat: Stat.AP, value: pokemon.ap, baseValue: baseStats.ap },
      { stat: Stat.RANGE, value: pokemon.range, baseValue: baseStats.range },
      {
        stat: Stat.SPE_DEF,
        value: pokemon.speDef,
        baseValue: baseStats.speDef
      },
      { stat: Stat.SPEED, value: pokemon.speed, baseValue: baseStats.speed },
      {
        stat: Stat.CRIT_POWER,
        value: pokemon.critPower,
        baseValue: baseStats.critPower,
        formatter: (value: number) => `x${roundToNDigits(value, 1)}`
      },
      { stat: Stat.LUCK, value: pokemon.luck, baseValue: baseStats.luck }
    ]
    return stats.map((s) => {
      if (props.origin === "team") {
        // count item stats as well
        s.value = schemaValues(pokemon.items).reduce((acc, item) => {
          let itemStatBonus = ItemStats[item]?.[s.stat] ?? 0
          if (
            pokemon.items.has(Item.BIG_EATER_BELT) &&
            itemStatBonus > 0 &&
            s.stat !== Stat.PP
          ) {
            itemStatBonus = Math.floor(itemStatBonus * 1.25)
          }
          if (s.stat === Stat.CRIT_POWER && itemStatBonus > 0) {
            itemStatBonus = itemStatBonus / 100
          }
          return acc + itemStatBonus
        }, s.value)
      }
      if (s.stat === Stat.SPEED) {
        s.value = Math.min(s.value, 300)
      }
      return s
    })
  }, [
    pokemon?.name,
    pokemon?.items,
    pokemon?.def,
    pokemon?.atk,
    pokemon?.critChance,
    pokemon?.ap,
    pokemon?.range,
    pokemon?.speDef,
    pokemon?.speed,
    pokemon?.critPower,
    pokemon?.luck,
    props.origin
  ])

  const isEntity = (
    obj: IPokemonEntity | IPokemon | Pkm | null | undefined
  ): obj is IPokemonEntity =>
    // "status" is a serialized schema field only present on battle entities;
    // "simulation" is server-only and never exists on client-side entities
    obj != null && typeof obj === "object" && "status" in obj
  const isInFight = isEntity(props.pokemon)
  const fightStatus = isEntity(props.pokemon) ? props.pokemon.status : undefined
  const activeFields = FIELD_STATUSES.filter(
    ({ field }) => fightStatus?.[field]
  )

  const getStatWithItemBonus = (stat: Stat): number | undefined => {
    return pokemonStats.find((s) => s.stat === stat)?.value
  }

  let dish = pokemon ? DishByPkm[pokemon.name] : undefined
  if (pokemon && !dish && pokemon.types.has(Synergy.GOURMET)) {
    if (pokemon.items.has(Item.COOKING_POT)) {
      dish = Item.HEARTY_STEW
    } else if (dish !== null) {
      dish = Item.SANDWICH
    }
  }

  const hp = useMemo(() => {
    if (!pokemon) return undefined
    if (props.origin === "battle") return pokemon.hp
    if (props.origin === "team") {
      return schemaValues(pokemon.items).reduce(
        (acc, item) => acc + (ItemStats[item]?.[Stat.HP] ?? 0),
        pokemon.hp
      )
    }

    return undefined // only show max HP in shop/planner/wiki
  }, [pokemon?.hp, pokemon?.items, props.origin])

  const pp = useMemo(() => {
    if (!pokemon) return undefined
    if (props.origin === "battle") return pokemon.pp
    if (props.origin === "team") {
      return schemaValues(pokemon.items).reduce(
        (acc, item) => acc + (ItemStats[item]?.[Stat.PP] ?? 0),
        pokemon.pp
      )
    }
    return undefined // only show max PP in shop/planner/wiki
  }, [pokemon?.pp, pokemon?.items, props.origin])

  const shield = useMemo(() => {
    if (!pokemon) return undefined
    if (props.origin === "battle") return pokemon.shield
    if (props.origin === "team") {
      return schemaValues(pokemon.items).reduce(
        (acc, item) => acc + (ItemStats[item]?.[Stat.SHIELD] ?? 0),
        0
      )
    }
    return undefined
  }, [pokemon?.items, props.origin, pokemon?.shield])

  let name = pokemon ? t(`pkm.${pokemon.name}`) : ""
  if (
    pokemon &&
    pokemon.index === PkmIndex[Pkm.SUBSTITUTE] &&
    "evolution" in pokemon &&
    pokemon.evolution != null &&
    pokemon.evolution != Pkm.DEFAULT
  ) {
    name += ` (${t(`pkm.${pokemon.evolution}`)})` // indicate the original pokemon for Dojo substitute
  }

  const tmIcon = useMemo(() => {
    if (!pokemon || pokemon.tm === Ability.DEFAULT) return null
    let icon = "assets/item/TM.png"
    if (
      pokemon.tm === Ability.SKILL_SWAP &&
      pokemon.skill !== Ability.SKILL_SWAP
    ) {
      icon = "assets/ui/SKILL_SWAP.png"
    } else if (TMsBronze.some((x) => AbilityPerTM[x] === pokemon.tm)) {
      icon = "assets/item/TM_BRONZE.png"
    } else if (TMsGold.some((x) => AbilityPerTM[x] === pokemon.tm)) {
      icon = "assets/item/TM_GOLD.png"
    }
    return (
      <img
        src={icon}
        className="game-pokemon-detail-ability-icon"
        alt={t("tm")}
      />
    )
  }, [pokemon?.tm, pokemon?.skill])

  const inimitableIcon = useMemo(() => {
    if (!pokemon) return null
    const skill = pokemon.tm !== Ability.DEFAULT ? pokemon.tm : pokemon.skill
    return InimitableAbilities.includes(skill) ? (
      <img
        src="assets/ui/inimitable.svg"
        className="game-pokemon-detail-ability-icon"
        alt={t("inimitable")}
        title={t("technical_terms_definitions.INIMITABLE")}
      />
    ) : null
  }, [pokemon?.tm, pokemon?.skill])

  if (!pokemon) {
    return null
  }

  const stars =
    pokemon.stars + (pokemon.items.has(Item.STAR_PIECE) && !isInFight ? 1 : 0)
  const pokemonData = getPokemonData(pokemon.name)
  const stages = isMegaEvolutionLocked(pokemon.name)
    ? pokemonData.stages
    : pokemonData.stagesWithoutLockedMegas
  const megaMarkers = getMegaMarkers(
    pokemon,
    ["shop", "proposition", "team", "battle"].includes(props.origin)
  )

  const isPassiveShown = (passive: Passive) => passive !== Passive.NONE
  const describePassive = (passive: Passive) =>
    addIconsToDescription(
      t(`passive_description.${passive}`, { stacks: pokemon.stacks }),
      {
        ap: pokemon.ap,
        luck: pokemon.luck,
        stars,
        stages,
        showAbilityTiers: props.origin === "wiki"
      }
    )
  const isFieldedMega =
    pokemon.name.startsWith("MEGA_") &&
    (props.origin === "team" || props.origin === "battle")
  const megaFramePassives = isFieldedMega
    ? [pokemon.passive, pokemon.passive2].filter(isPassiveShown)
    : []

  return (
    <div className="game-pokemon-detail">
      <PokemonPortrait
        className="game-pokemon-detail-portrait"
        style={{ borderColor: RarityColor[pokemon.rarity] }}
        portrait={{
          index: pokemon.index,
          shiny: props.shiny ?? pokemon.shiny,
          emotion: props.emotion ?? pokemon.emotion,
          seasonPortraitId: props.seasonPortraitId
        }}
      />
      {pokemon.name.startsWith("MEGA_") ? (
        <img
          className="game-pokemon-detail-mega-icon"
          src="assets/ui/mega.png"
          alt=""
        />
      ) : (
        pokemonData.regional && (
          <img
            className="game-pokemon-detail-regional-icon"
            src="assets/ui/pinpoint.svg"
            width={25}
            height={25}
            alt=""
          />
        )
      )}
      {pokemon.index === PkmIndex[Pkm.EGG] &&
        "evolution" in pokemon &&
        pokemon.evolution != null && (
          <img
            className="game-pokemon-detail-portrait-hint"
            src={getPortraitSrc(
              PkmIndex[
                pokemon.evolution === Pkm.DEFAULT
                  ? Pkm.SCORBUNNY
                  : pokemon.evolution
              ]
            )}
          />
        )}
      <div className="game-pokemon-detail-entry">
        <p className="game-pokemon-detail-entry-name">{name}</p>
        <p
          className="game-pokemon-detail-entry-rarity"
          style={{ color: RarityColor[pokemon.rarity] }}
        >
          {t(`rarity.${pokemon.rarity}`)}
        </p>
        <p className="game-pokemon-detail-entry-tier">
          {Array.from({ length: stars }, (_, index) => (
            <img key={index} src="assets/ui/star.svg" height="16"></img>
          ))}
          {Array.from(
            { length: Math.max(0, stages - stars) },
            (_, index) => (
              <img key={index} src="assets/ui/star_empty.svg" height="16"></img>
            )
          )}
          {megaMarkers.canMegaEvolve && (
            <img src="assets/ui/mega-star.png" alt="" width="16" height="16" />
          )}
        </p>
      </div>
      <div className="game-pokemon-detail-types">
        {Array.from(pokemon.types.values()).map((type) => (
          <SynergyIcon type={type} key={type} />
        ))}
        {activeFields.length > 0 && (
          <div className="game-pokemon-detail-fields">
            {activeFields.map(({ status }) => (
              <img
                key={status}
                src={`assets/icons/${status}.svg`}
                alt={t(`status.${status}`)}
                title={t(`status.${status}`)}
                width="22"
                height="22"
              />
            ))}
          </div>
        )}
      </div>
      <div className="game-pokemon-detail-bars">
        <GameTooltipBar
          type={props.isAlly === false ? "HP_ENEMY" : "HP_ALLY"}
          value={hp}
          extraValue={shield}
          maxValue={props.origin === "team" ? hp! : pokemon.maxHP}
          graduationStep={10}
        />
        {pokemon.maxPP > 0 && (
          <GameTooltipBar type="PP" value={pp} maxValue={pokemon.maxPP} />
        )}
      </div>
      <div
        className={cc("game-pokemon-detail-stats", {
          "with-team-slots": megaMarkers.teamSlots !== undefined
        })}
      >
        {pokemonStats.map(({ stat, value, baseValue, formatter }) => (
          <div
            key={stat}
            className={"game-pokemon-detail-stat-" + stat.toLowerCase()}
          >
            <img
              src={`assets/icons/${stat}.png`}
              alt={stat}
              title={`${t(`stat.${stat}`)}${value !== baseValue ? ` (${baseValue} ${value > baseValue ? "+" : "-"} ${value - baseValue})` : ""}`}
            />
            <span
              className={cc({
                buffed: value > baseValue,
                nerfed: value < baseValue
              })}
            >
              {formatter ? formatter(value) : value}
            </span>
          </div>
        ))}
        {megaMarkers.teamSlots !== undefined && (
          <div className="game-pokemon-detail-team-slots">
            <img
              src="assets/ui/pokeball.svg"
              alt={t("mega.team_slots")}
              title={t("mega.team_slots")}
            />
            <span>{megaMarkers.teamSlots}</span>
          </div>
        )}
      </div>
      <div className="game-pokemon-detail-abilities">
      {dish && (
        <div className="game-pokemon-detail-dish">
          <div className="game-pokemon-detail-dish-name">
            <img src="assets/ui/dish.svg" className="dish-icon" />
            <i>{t("signature_dish")}:</i> {t(`item.${dish}`)}
          </div>
          <img
            src={`assets/item/${dish}.png`}
            className="game-pokemon-detail-dish-icon"
            alt={dish}
            title={t(`item.${dish}`)}
          />
          <p>{addIconsToDescription(t(`item_description.${dish}`))}</p>
        </div>
      )}
      {megaFramePassives.length > 0 && (
        <div className="game-pokemon-detail-mega-passive">
          <div className="game-pokemon-detail-mega-passive-text">
            {megaFramePassives.map((passive) => (
              <p key={passive}>{describePassive(passive)}</p>
            ))}
          </div>
        </div>
      )}

      {!isFieldedMega && isPassiveShown(pokemon.passive) && (
        <div className="game-pokemon-detail-passive">
          <p>{describePassive(pokemon.passive)}</p>
          {pokemon.stacksRequired > 0 && (
            <div className="game-pokemon-detail-passive-bar">
              <GameTooltipBar
                type="XP"
                value={pokemon.stacks}
                maxValue={pokemon.stacksRequired!}
                graduationStep={1}
              />
            </div>
          )}
        </div>
      )}

      {/* Secondary passive (e.g. a weather-support passive) */}
      {!isFieldedMega && isPassiveShown(pokemon.passive2) && (
        <div className="game-pokemon-detail-passive">
          <p>{describePassive(pokemon.passive2)}</p>
        </div>
      )}

      {megaMarkers.canMegaEvolve && (
        <div className="game-pokemon-detail-passive">
          <p>{addIconsToDescription(t(`mega.how_to.${pokemon.name}`))}</p>
        </div>
      )}

      {/* Awakened effect — shown both on the prep board and during the fight
          (the entity carries `awakening` too). */}
      {pokemon.awakening !== Awakening.NONE && (
        <div
          className="awakening-frame game-pokemon-detail-awakened"
          style={getAwakeningFrameStyle(pokemon.awakening)}
        >
          <div className="awakening-frame-text">
            <img
              src={`assets/item/${pokemon.awakening}.png`}
              alt={t(`item.${pokemon.awakening}`)}
              title={t(`item.${pokemon.awakening}`)}
              width="40"
              height="40"
            />
            <p>
              {addIconsToDescription(
                t(`effect_description.CRYSTALLISE_${pokemon.awakening}`),
                { ap: pokemon.ap, luck: pokemon.luck, stars: pokemon.stars }
              )}
            </p>
          </div>
        </div>
      )}

      {/* Crystallization in progress — prep board only */}
      {!isEntity(pokemon) && pokemon.awakeningRock !== "" && (
        <div className="game-pokemon-detail-passive">
          <p>
            {t("awakening.charging", {
              rock: t(`item.${pokemon.awakeningRock}`),
              defaultValue: "Crystallizing with {{rock}}…"
            })}
          </p>
          <div className="game-pokemon-detail-passive-bar">
            <GameTooltipBar
              type="AWAKENING"
              value={pokemon.awakeningCharge}
              maxValue={3}
              graduationStep={1}
            />
          </div>
        </div>
      )}

      {pokemon.skill !== Ability.DEFAULT && (
        <div className="game-pokemon-detail-ult">
          <div className="ability-name">
            <span>{t(`ability.${pokemon.skill}`)}</span>
            {tmIcon}
            {inimitableIcon}
          </div>
          <div>
            <AbilityTooltip
              ability={pokemon.skill}
              stats={{
                ap: getStatWithItemBonus(Stat.AP) ?? pokemon.ap,
                luck: getStatWithItemBonus(Stat.LUCK) ?? pokemon.luck,
                stars,
                stages,
                showAbilityTiers: props.origin === "wiki"
              }}
              key={pokemon.id}
            />
          </div>
        </div>
      )}
      </div>
    </div>
  )
}

export class GamePokemonDetailDOMWrapper extends GameObjects.DOMElement {
  dom: HTMLDivElement
  private root: ReactDOM.Root
  private pokemon: Pkm | IPokemon | IPokemonEntity
  private shiny?: boolean
  private emotion?: Emotion
  private seasonPortraitId?: string
  private origin: "shop" | "team" | "planner" | "battle" | "wiki"
  isAlly: boolean

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    pokemon: Pkm | IPokemon | IPokemonEntity,
    origin: "shop" | "team" | "planner" | "battle" | "wiki",
    isAlly: boolean = true,
    shiny?: boolean,
    emotion?: Emotion,
    seasonPortraitId?: string
  ) {
    super(scene, x, y)
    this.dom = document.createElement("div")
    this.dom.className = "my-container game-pokemon-detail-tooltip"
    this.setElement(this.dom)
    this.root = ReactDOM.createRoot(this.dom)
    this.pokemon = pokemon
    this.shiny = shiny
    this.emotion = emotion
    this.seasonPortraitId = seasonPortraitId
    this.origin = origin
    this.isAlly = isAlly
    this.render()
  }

  private render() {
    this.root.render(
      <GamePokemonDetail
        pokemon={this.pokemon}
        shiny={this.shiny}
        emotion={this.emotion}
        seasonPortraitId={this.seasonPortraitId}
        origin={this.origin}
        isAlly={this.isAlly}
      />
    )
  }

  public updatePokemon(
    pokemon: Pkm | IPokemon | IPokemonEntity,
    shiny?: boolean,
    emotion?: Emotion
  ) {
    this.pokemon = pokemon
    if (shiny !== undefined) this.shiny = shiny
    if (emotion !== undefined) this.emotion = emotion
    this.render()
  }

  public destroy() {
    this.root.unmount()
    super.destroy()
  }
}

export function GamePokemonDetailTooltip(props: {
  origin: "wiki" | "patchnotes" | "after" | "planner"
  isOpen?: boolean
  portalRoot?: Element | null
}) {
  return (
    <Tooltip
      id="game-pokemon-detail-tooltip"
      className="custom-theme-tooltip game-pokemon-detail-tooltip"
      portalRoot={props.portalRoot}
      render={({ content }) => (
        <GamePokemonDetail pokemon={content as Pkm} origin={props.origin} />
      )}
      float
      isOpen={props.isOpen}
    />
  )
}
