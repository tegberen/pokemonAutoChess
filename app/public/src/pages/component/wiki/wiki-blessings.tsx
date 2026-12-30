import { memo, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  type BlessingFamily,
  Blessings,
  getBlessingSynergy
} from "../../../../../config/game/blessings"
import {
  BLESSING_SELECTION_STAGES,
  Blessing,
  BlessingTier,
  HERO_BLESSING_FAMILY
} from "../../../../../types/enum/Blessing"
import { addIconsToDescription } from "../../utils/descriptions"
import { BlessingDescription } from "../synergy/blessing-description"
import { cc } from "../../utils/jsx"
import SynergyIcon from "../icons/synergy-icon"
import { SearchInput } from "../search-input/search-input"
import { compareBlessingsBySynergy } from "../tier-list/blessing-short-label"
import { DrawNearScreen } from "./draw-near-screen"
import "./wiki-blessings.css"

const TIER_ORDER = [
  BlessingTier.SILVER,
  BlessingTier.GOLD,
  BlessingTier.PRISMATIC
]

// memoised: typing in the search box re-renders the page, and every card
// would otherwise re-parse its description on each keystroke
export const WikiBlessingCard = memo(function WikiBlessingCard(props: {
  blessing: Blessing
}) {
  const { t } = useTranslation()
  const definition = Blessings[props.blessing]
  const synergy = getBlessingSynergy(props.blessing)
  return (
    <li className="my-box">
      <div className="wiki-blessing-body">
        <div className="wiki-blessing-icon-wrap">
          <img src={`/assets/blessings/${definition.icon}.svg`} alt="" />
          {definition.synergies ? (
            <span className="wiki-blessing-synergy-pair">
              {definition.synergies.map((pairedSynergy) => (
                <SynergyIcon
                  key={pairedSynergy}
                  type={pairedSynergy}
                  size="12px"
                />
              ))}
            </span>
          ) : synergy ? (
            <SynergyIcon
              type={synergy}
              size="20px"
              className="wiki-blessing-synergy"
            />
          ) : null}
        </div>
        <div>
          <h3>
            <span>
              {addIconsToDescription(t(`blessing.${props.blessing}.name`))}
            </span>
          </h3>
          <BlessingDescription blessing={props.blessing} />
          <p className="wiki-blessings-stages-label">
            {definition.availableAtStages
              .map((stage) => `${t("stage")} ${stage}`)
              .join(" · ")}
          </p>
        </div>
      </div>
    </li>
  )
})

/* grouped like a family, but only in the wiki: a real family would also cap
   how many of them a player is offered at once */
const WIKI_ONLY_GROUPS = {
  SONG: [
    Blessing.HEATRANS_SONG,
    Blessing.RAYQUAZAS_SONG,
    Blessing.MEWS_SONG,
    Blessing.GROUDONS_SONG,
    Blessing.ARTICUNOS_SONG,
    Blessing.GIRATINAS_SONG,
    Blessing.KYOGRES_SONG
  ],
  MISSION: [
    Blessing.QUEST_EVOLVE,
    Blessing.QUEST_DESTROY,
    Blessing.QUEST_LEVEL_UP,
    Blessing.QUEST_DIVERSIFY,
    Blessing.QUEST_PROSPER
  ],
  PYRAMID: [
    Blessing.SILVER_PYRAMID_II,
    Blessing.SILVER_PYRAMID_III,
    Blessing.SILVER_PYRAMID_IV,
    Blessing.SILVER_PYRAMID_V,
    Blessing.SILVER_PYRAMID_VI,
    Blessing.SILVER_PYRAMID_VII
  ]
} as const
type WikiOnlyGroup = keyof typeof WIKI_ONLY_GROUPS

function getWikiOnlyGroup(blessing: Blessing): WikiOnlyGroup | undefined {
  return (Object.keys(WIKI_ONLY_GROUPS) as WikiOnlyGroup[]).find((group) =>
    (WIKI_ONLY_GROUPS[group] as readonly Blessing[]).includes(blessing)
  )
}

// a closed family renders none of its cards, there are dozens per family
function BlessingFamilyCard(props: {
  family: BlessingFamily | WikiOnlyGroup
  members: Blessing[]
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <li className="my-box wiki-blessings-family">
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>
          <div className="wiki-blessing-body">
            <img
              src={`/assets/blessings/${Blessings[props.members[0]].icon}.svg`}
              alt=""
            />
            <div>
              <h3>
                {t(`wiki.blessings.family_${props.family}_name`)}
                <span className="wiki-blessings-chevron" />
              </h3>
              <p>
                {addIconsToDescription(
                  t(`wiki.blessings.family_${props.family}_hint`)
                )}
              </p>
            </div>
          </div>
        </summary>
        {open && (
          <ul className="wiki-blessings-list wiki-blessings-family-list">
            {props.members.map((blessing) => (
              <WikiBlessingCard key={blessing} blessing={blessing} />
            ))}
          </ul>
        )}
      </details>
    </li>
  )
}

type BlessingCategory =
  | "synergy"
  | "combo"
  | "hero"
  | "planning"
  | "combat"
  | "items"
  | "duo"

const HATCH_BLESSINGS = new Set<Blessing>([
  Blessing.POCKET_DAYCARE,
  Blessing.BABY_OPENER,
  Blessing.NEST_EGGS,
  Blessing.ADOPTION,
  Blessing.COLONY
])

const ECONOMY_BLESSINGS = new Set<Blessing>([
  Blessing.BOOSTER_PACK_I,
  Blessing.BOOSTER_PACK_II,
  Blessing.BOOSTER_PACK_III,
  Blessing.SIX_SEVEN,
  Blessing.LECHONK_BANK,
  Blessing.ALL_ABOARD,
  Blessing.LUMINOUS_SPRING,
  Blessing.EPIC_COMMITMENT,
  Blessing.SPINDA_CASINO,
  Blessing.QUICK_STREAK,
  Blessing.INSTANT_TREASURE_BOX,
  Blessing.CROAGUNKS_AID,
  Blessing.WOBBUFFETS_SILVER_PRIZE,
  Blessing.WOBBUFFETS_GOLD_PRIZE,
  Blessing.TREASURE_HUNT_I,
  Blessing.TREASURE_HUNT_II,
  Blessing.GIMMIGHOULS_TREASURE,
  Blessing.INSTANT_HYPER_ROLL,
  Blessing.DEEP_INVESTMENTS,
  Blessing.TAXES,
  Blessing.RAINBOW_HOUR,
  Blessing.PRISMATIC_REROLL,
  Blessing.LUNCH_MONEY,
  Blessing.CALCULATED_LOSS,
  Blessing.GREEDY_WISH,
  Blessing.GAMBLE_I,
  Blessing.GAMBLE_II,
  Blessing.GAMBLE_III,
  Blessing.GOLDEN_FLIP,
  Blessing.CALLED_SHOT,
  Blessing.WISE_SPENDING,
  Blessing.MORE_EQUAL_THAN_OTHERS,
  Blessing.FREE_COUPON,
  Blessing.HYPER_HYPER_ROLL,
  Blessing.SHADY_PRICE,
  Blessing.RANK_UP,
  Blessing.BABY_OPENER,
  Blessing.SAFARI_ENCOUNTER,
  Blessing.POCKET_DAYCARE,
  Blessing.TRANSFORM,
  Blessing.ADVENTURE_BAG_I,
  Blessing.ADVENTURE_BAG_II,
  Blessing.LOAN_SHARK,
  Blessing.FAST_LEARNER,
  Blessing.DIVIDENDS,
  Blessing.CATCH_OF_THE_DAY,
  Blessing.TIDY_UP,
  Blessing.CONQUEST,
  Blessing.WINDOW_SHOPPING,
  Blessing.ON_WATCH,
  Blessing.GOLD_PYRAMID,
  Blessing.SILVER_PYRAMID_II,
  Blessing.SILVER_PYRAMID_III,
  Blessing.SILVER_PYRAMID_IV,
  Blessing.SILVER_PYRAMID_V,
  Blessing.SILVER_PYRAMID_VI,
  Blessing.SILVER_PYRAMID_VII,
  Blessing.WONDER_MAIL_I,
  Blessing.WONDER_MAIL_II,
  Blessing.WONDER_MAIL_III
])

const TEAM_BUILDING_BLESSINGS = new Set<Blessing>([
  Blessing.ADDITIONAL_RETHINK_I,
  Blessing.ADDITIONAL_RETHINK_II,
  Blessing.CHOSEN_ONES,
  Blessing.SAFARI_ENCOUNTER,
  Blessing.SCHOOL_BUS,
  Blessing.A_NEW_FRIEND,
  Blessing.REPLICATOR,
  Blessing.TRANSFORM,
  Blessing.REGIONAL_TREASURES,
  Blessing.REGIONAL_TREASURES_II,
  Blessing.GYM_LEADER,
  Blessing.GOTTA_CATCH_EM_ALL,
  Blessing.REGIONAL_SPECIALTIES,
  Blessing.STAR_SHOWER,
  Blessing.RECRUIT,
  Blessing.STEADY_COURSE
])

// blessings that hand out loot, as opposed to the Item Blessings category
const LOOT_BLESSINGS = new Set<Blessing>([
  Blessing.TRUFFLE_COTTAGE,
  Blessing.CINCCINOS_GIFTS_I,
  Blessing.CINCCINOS_GIFTS_II,
  Blessing.CINCCINOS_GIFTS_III,
  Blessing.ITEMFINDER_I,
  Blessing.ITEMFINDER_II,
  Blessing.ITEMFINDER_III,
  Blessing.RELIC_FRAGMENT,
  Blessing.BERRY_POUCH,
  Blessing.BAG_OF_SWEETS,
  Blessing.BANANA_BUSINESS,
  Blessing.SWEET_SUBSCRIPTION,
  Blessing.MUNCHLAX_DELIVERY,
  Blessing.FIND_A_LOST_WAND,
  Blessing.TRASH_TO_TREASURE,
  Blessing.SWEET_TREATS,
  Blessing.BIRTHDAY_PRESENT,
  Blessing.DROP_RATES,
  Blessing.GLORIOUS_BATTLE,
  Blessing.SWORD_SUPPLY,
  Blessing.SHIELD_SUPPLY,
  Blessing.SPELL_SUPPLY
])

const PREPARATION_BLESSINGS = new Set<Blessing>([
  Blessing.RAINBOW_KEY,
  Blessing.TREASURE_TRAIL,
  Blessing.COLOUR_CHANGE,
  Blessing.AZURE_FLUTE,
  Blessing.POTION,
  Blessing.QUICK_CLAW,
  Blessing.BP_REWARDS,
  Blessing.SYNARCH,
  Blessing.THINK_FAST,
  Blessing.ROBIN_GEMS,
  Blessing.TRAINING_MONTAGE,
  Blessing.QUEST_EVOLVE,
  Blessing.QUEST_DESTROY,
  Blessing.QUEST_LEVEL_UP,
  Blessing.QUEST_DIVERSIFY,
  Blessing.QUEST_PROSPER,
  Blessing.PRISMATIC_QUEST,
  Blessing.BEING_OF_KNOWLEDGE,
  Blessing.CLIMBING_THE_LADDER,
  Blessing.UP_IS_UP,
  Blessing.HARD_COMMIT
])

const ADDITIONAL_HERO_BLESSINGS = new Set<Blessing>([
  Blessing.HONEY_EXPLORATION,
  Blessing.ALL_FOR_ONE,
  Blessing.ALL_FOURS,
  Blessing.BABY_OPENER,
  Blessing.SAFARI_ENCOUNTER,
  Blessing.POCKET_DAYCARE,
  Blessing.NEST_EGGS,
  Blessing.TRANSFORM,
  Blessing.SINNOHS_COOLEST,
  Blessing.SCHOOL_BUS,
  Blessing.TRASH_TO_TREASURE,
  Blessing.STAR_CROSSED_SEAS,
  Blessing.HEATRANS_SONG,
  Blessing.RAYQUAZAS_SONG,
  Blessing.MEWS_SONG,
  Blessing.GROUDONS_SONG,
  Blessing.ARTICUNOS_SONG,
  Blessing.GIRATINAS_SONG,
  Blessing.KYOGRES_SONG,
  Blessing.BEAUTY_CONTEST,
  Blessing.CURSE_OF_CORAL,
  Blessing.TEMPLE_OF_LANGUAGE,
  Blessing.GYARODOS_TRES_QUATRO,
  Blessing.NOT_THE_BEES,
  Blessing.WEATHER_INSTITUTE,
  Blessing.BEEKEEPING,
  Blessing.SUPPORTIVE_SOUL,
  Blessing.YOU_FORGOT_SOMETHING,
  Blessing.MIX_AND_MATCH_I,
  Blessing.MIX_AND_MATCH_II,
  Blessing.STARTER_CHOICE,
  Blessing.A_NEW_FRIEND,
  Blessing.CHOSEN_ONES,
  Blessing.INSTANT_HYPER_ROLL,
  Blessing.BEING_OF_KNOWLEDGE,
  Blessing.HYPER_HYPER_ROLL,
  Blessing.BIRTHDAY_PRESENT,
  Blessing.LEGENDARY_GAMBIT,
  Blessing.SEA_CRYSTAL
])

const DEFENSIVE_COMBAT_BLESSINGS = new Set<Blessing>([
  Blessing.BASTION,
  Blessing.GEAR_SHIELD_I,
  Blessing.GEAR_SHIELD_II,
  Blessing.MAGIC_SHIELD_I,
  Blessing.MAGIC_SHIELD_II,
  Blessing.BRUTE_SHIELD_I,
  Blessing.BRUTE_SHIELD_II,
  Blessing.HEART_SHIELD_I,
  Blessing.HEART_SHIELD_II,
  Blessing.LAYERED_ARMOR,
  Blessing.STAR_GUARD,
  Blessing.VAMPIRIC,
  Blessing.PROTECT_THE_WEAK,
  Blessing.STURDY,
  Blessing.PANIC_BUTTON,
  Blessing.GUARD_FORMATION,
  Blessing.TOUGH_FORMATION,
  Blessing.PULSE_SHIELD_I,
  Blessing.PULSE_SHIELD_II,
  Blessing.LONE_WOLF,
  Blessing.PARTING_GIFT,
  Blessing.REQUIEM,
  Blessing.REVEILLE,
  Blessing.FROZEN_CHRYSALIS,
  Blessing.SHARK_BAIT,
  Blessing.HEAL_PULSE_I,
  Blessing.HEAL_PULSE_II,
  Blessing.SAFE_HARBOR,
  Blessing.GOLDEN_CANOPY,
  Blessing.ODD_REMEDY
])

const OFFENSIVE_COMBAT_BLESSINGS = new Set<Blessing>([
  Blessing.KINGDOM,
  Blessing.PALACE,
  Blessing.BURNING_FORCE,
  Blessing.DRILL_I,
  Blessing.DRILL_II,
  Blessing.SHATTER_I,
  Blessing.SHATTER_II,
  Blessing.SURGE_I,
  Blessing.SURGE_II,
  Blessing.EMPOWER_I,
  Blessing.EMPOWER_II,
  Blessing.MORPH_BALL,
  Blessing.ORB_WAND,
  Blessing.CALCULATED_OFFENCE,
  Blessing.NEUROFORCE,
  Blessing.IMPENDING_DOOM,
  Blessing.BRAVE_FORMATION,
  Blessing.EXPLOIT,
  Blessing.RIPPLING_EFFECTS,
  Blessing.LASTING_EFFECTS,
  Blessing.MINIMALIST_I,
  Blessing.MINIMALIST_II,
  Blessing.CRITICAL_RUSH_I,
  Blessing.CRITICAL_RUSH_II,
  Blessing.CRITICAL_PATH_I,
  Blessing.CRITICAL_PATH_II,
  Blessing.RUNE_SWORD,
  Blessing.RUNE_STONE,
  Blessing.VIKING_HELMET,
  Blessing.UNITY_CORE,
  Blessing.CORE_REACTOR,
  Blessing.MOXIE,
  Blessing.VICTORIOUS,
  Blessing.FURTHER_BEYOND,
  Blessing.DEEP_FOCUS_I,
  Blessing.DEEP_FOCUS_II,
  Blessing.TIME_PRESSURE,
  Blessing.MOMENTUM,
  Blessing.FULL_STEAM,
  Blessing.STATIC_CHARGE_I,
  Blessing.STATIC_CHARGE_II,
  Blessing.EPIC_REVENGE
])

function compareCombatBlessings(a: Blessing, b: Blessing): number {
  const group = (blessing: Blessing) =>
    OFFENSIVE_COMBAT_BLESSINGS.has(blessing)
      ? 0
      : DEFENSIVE_COMBAT_BLESSINGS.has(blessing)
        ? 1
        : 2
  return group(a) - group(b)
}

// "combo" is missing on purpose: it renders nested inside the synergy section
const CATEGORY_ORDER: BlessingCategory[] = [
  "synergy",
  "hero",
  "planning",
  "combat",
  "items",
  "duo"
]

function getBlessingCategory(blessing: Blessing): BlessingCategory {
  if (Blessings[blessing].isDuoBlessing) return "duo"
  if (Blessings[blessing].isItemBlessing) return "items"
  if (Blessings[blessing].synergies) return "combo"
  if (getBlessingSynergy(blessing)) return "synergy"
  if (HERO_BLESSING_FAMILY[blessing] || ADDITIONAL_HERO_BLESSINGS.has(blessing))
    return "hero"
  if (
    HATCH_BLESSINGS.has(blessing) ||
    ECONOMY_BLESSINGS.has(blessing) ||
    TEAM_BUILDING_BLESSINGS.has(blessing) ||
    LOOT_BLESSINGS.has(blessing) ||
    PREPARATION_BLESSINGS.has(blessing)
  )
    return "planning"
  return "combat"
}

export default function WikiBlessings() {
  const { t } = useTranslation()
  /* exclusive narrows the stage to blessings offered at that stage only, rather
     than every blessing the stage can roll */
  const [stageFilter, setStageFilter] = useState<{
    stage: number
    exclusive: boolean
  } | null>(null)
  const [query, setQuery] = useState("")
  const setStageFilterAtTop = (filter: typeof stageFilter) => {
    const scrollPanel = document.querySelector<HTMLElement>(
      "#wiki-page > .react-tabs > .react-tabs__tab-panel--selected"
    )
    if (scrollPanel) scrollPanel.scrollTop = 0
    setStageFilter(filter)
  }

  const scrollToTier = (tier: BlessingTier) => {
    const heading = document.getElementById(
      `wiki-blessing-tier-${tier.toLowerCase()}`
    )
    // no smooth scroll: cards drawn on the way change the distance and the
    // scroll would stop beside the tier
    heading?.scrollIntoView({ block: "start" })
    setTimeout(() => heading?.scrollIntoView({ block: "start" }), 100)
  }

  const blessingsByTier = useMemo(() => {
    const search = query.trim().toLowerCase()
    const grouped = new Map<BlessingTier, Blessing[]>(
      TIER_ORDER.map((tier) => [tier, []])
    )
    ;(Object.keys(Blessings) as Blessing[]).forEach((blessing) => {
      const definition = Blessings[blessing]
      if (stageFilter !== null) {
        const stages = definition.availableAtStages
        const matchesStage = stageFilter.exclusive
          ? stages.length === 1 && stages[0] === stageFilter.stage
          : stages.includes(stageFilter.stage)
        if (!matchesStage) return
      }
      if (
        search &&
        !t(`blessing.${blessing}.name`).toLowerCase().includes(search) &&
        !t(`blessing.${blessing}.description`).toLowerCase().includes(search)
      )
        return
      grouped.get(definition.tier)?.push(blessing)
    })
    return grouped
  }, [stageFilter, query, t])

  return (
    <div className="wiki-blessings">
      <p className="wiki-blessings-intro">{t("wiki.blessings.intro")}</p>

      <p className="wiki-blessings-wish-quote">
        <img src="assets/ui/game_modes/wishes_icon.svg" alt="" />
        <span>{t("wiki.blessings.wish_quote")}</span>
      </p>

      <div className="wiki-blessings-filters">
        <div className="wiki-blessings-stages">
          <button
            className={cc("bubbly", stageFilter === null ? "blue" : "")}
            onClick={() => setStageFilterAtTop(null)}
          >
            {t("wiki.blessings.all_stages")}
          </button>
          {BLESSING_SELECTION_STAGES.map((stage) => (
            <button
              key={stage}
              className={cc(
                "bubbly",
                stageFilter?.stage === stage ? "blue" : ""
              )}
              onClick={() => setStageFilterAtTop({ stage, exclusive: false })}
            >
              {t("stage")} {stage}
            </button>
          ))}
        </div>

        {/* scope belongs to the chosen stage, so it only exists once one is
            chosen and is indented under the row that opened it */}
        {stageFilter !== null && (
          <div className="wiki-blessings-stage-scope">
            <button
              className={cc("bubbly", stageFilter.exclusive ? "" : "blue")}
              onClick={() =>
                setStageFilter({ stage: stageFilter.stage, exclusive: false })
              }
            >
              {t("wiki.blessings.stage_scope_all", {
                stage: stageFilter.stage
              })}
            </button>
            <button
              className={cc("bubbly", stageFilter.exclusive ? "blue" : "")}
              title={t("wiki.blessings.stage_exclusive_hint")}
              onClick={() =>
                setStageFilter({ stage: stageFilter.stage, exclusive: true })
              }
            >
              {t("wiki.blessings.stage_scope_exclusive", {
                stage: stageFilter.stage
              })}
            </button>
          </div>
        )}
        <div className="wiki-blessings-tier-shortcuts">
          {[BlessingTier.SILVER, BlessingTier.GOLD, BlessingTier.PRISMATIC].map(
            (tier) => (
              <button
                key={tier}
                className={cc(
                  "bubbly wiki-blessings-tier-shortcut",
                  tier.toLowerCase()
                )}
                onClick={() => scrollToTier(tier)}
              >
                {t(`blessing_tier.${tier}`)}
              </button>
            )
          )}
        </div>
        <SearchInput value={query} onChange={setQuery} />
      </div>

      {TIER_ORDER.map((tier) => {
        const blessings = blessingsByTier.get(tier) ?? []
        if (blessings.length === 0) return null
        const families = [
          ...new Set(
            blessings
              .map((blessing) => Blessings[blessing].family)
              .filter(
                (family): family is BlessingFamily => family !== undefined
              )
          )
        ]
        return (
          <section
            key={tier}
            id={`wiki-blessing-tier-${tier.toLowerCase()}`}
            className={`blessing-tier-${tier.toLowerCase()}`}
          >
            <h2>
              {t(`blessing_tier.${tier}`)}
              <span className="wiki-blessings-count">{blessings.length}</span>
            </h2>

            {CATEGORY_ORDER.map((category) => {
              const isFirstCategory =
                tier === TIER_ORDER[0] && category === CATEGORY_ORDER[0]
              const members = blessings
                .filter(
                  (blessing) =>
                    Blessings[blessing].family === undefined &&
                    getWikiOnlyGroup(blessing) === undefined &&
                    getBlessingCategory(blessing) === category
                )
                .sort(
                  category === "combat"
                    ? compareCombatBlessings
                    : compareBlessingsBySynergy
                )
              const combos =
                category === "synergy"
                  ? blessings.filter(
                      (blessing) =>
                        Blessings[blessing].family === undefined &&
                        getBlessingCategory(blessing) === "combo"
                    )
                  : []
              const wikiGroups = [
                ...new Set(
                  blessings
                    .filter(
                      (blessing) => getBlessingCategory(blessing) === category
                    )
                    .map(getWikiOnlyGroup)
                    .filter(
                      (group): group is WikiOnlyGroup => group !== undefined
                    )
                )
              ]
              if (
                members.length === 0 &&
                wikiGroups.length === 0 &&
                category !== "synergy"
              ) {
                return null
              }
              return (
                <section key={category} className="wiki-blessings-category">
                  <h3>
                    {category === "planning"
                      ? "Planning & Resources"
                      : category === "hero"
                        ? "Heroes & Pokémon"
                        : category === "items"
                          ? "Items"
                          : category}
                  </h3>
                  {category === "synergy" && (
                    <p>{t("wiki.blessings.synergy_hint")}</p>
                  )}
                  {category === "hero" && (
                    <p>{t("wiki.blessings.hero_hint")}</p>
                  )}
                  {category === "duo" && <p>{t("wiki.blessings.duo_hint")}</p>}
                  <ul className="wiki-blessings-list">
                    {category === "synergy" &&
                      families.map((family) => (
                        <BlessingFamilyCard
                          key={family}
                          family={family}
                          members={blessings.filter(
                            (blessing) => Blessings[blessing].family === family
                          )}
                        />
                      ))}
                    {wikiGroups.map((group) => (
                      <BlessingFamilyCard
                        key={group}
                        family={group}
                        members={blessings.filter(
                          (blessing) => getWikiOnlyGroup(blessing) === group
                        )}
                      />
                    ))}
                    {members.map((blessing) => (
                      <DrawNearScreen
                        key={blessing}
                        isDrawnAtOnce={isFirstCategory}
                      >
                        <WikiBlessingCard blessing={blessing} />
                      </DrawNearScreen>
                    ))}
                  </ul>
                  {combos.length > 0 && (
                    <section className="wiki-blessings-subcategory">
                      <h4>Combos</h4>
                      <p>{t("wiki.blessings.combos_hint")}</p>
                      <ul className="wiki-blessings-list">
                        {combos.map((blessing) => (
                          <DrawNearScreen key={blessing}>
                            <WikiBlessingCard blessing={blessing} />
                          </DrawNearScreen>
                        ))}
                      </ul>
                    </section>
                  )}
                </section>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
