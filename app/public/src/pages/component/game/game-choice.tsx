import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  EVOLUTION_LAB_REWARD_EXP,
  EVOLUTION_LAB_REWARD_GOLD,
  EVOLUTION_LAB_REWARD_REROLLS
} from "../../../../../config"
import type { ScribbleShapeType } from "../../../../../config/game/scribble-shapes"
import { isChristmasThemeSeason } from "../../../../../config/game/theme"
import type { PlayerChoice } from "../../../../../models/colyseus-models/player-choice"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import {
  Item,
  ShinyItems,
  SynergyGems,
  SynergyGivenByGem
} from "../../../../../types/enum/Item"
import {
  type Pkm,
  PkmDuo,
  PkmDuos,
  PkmFamily,
  PkmIndex
} from "../../../../../types/enum/Pokemon"
import { SpecialGameRule } from "../../../../../types/enum/SpecialGameRule"
import { isIn } from "../../../../../utils/array"
import { ItemDetailTooltipContent } from "../../../game/components/item-detail"
import { DEPTH } from "../../../game/depths"
import { selectConnectedPlayer, useAppSelector } from "../../../hooks"
import { usePreference } from "../../../preferences"
import type { IDetailledPokemon } from "../../../models/bot-v2"
import {
  hasMarkedSynergy,
  useMarkedSynergies
} from "../bot-builder/marked-synergies"
import { pickChoice, pickArmoryGift, rerollChoice } from "../../../network"
import { Blessings } from "../../../../../config/game/blessings"
import { Blessing } from "../../../../../types/enum/Blessing"
import {
  AVATAR_COSMETIC_BLESSINGS,
  type AvatarCosmeticId,
  getUnlockedAvatarCosmetics
} from "../../../../../types/enum/AvatarCosmetic"
import { GuideLessons } from "../../../../../core/guide/lessons"
import { useGuideIsReading } from "../guide/use-guide-action"
import { GameMode, Rarity } from "../../../../../types/enum/Game"
import { getGameScene } from "../../game"
import { playSound, SOUNDS } from "../../utils/audio"
import { addIconsToDescription, iconRegExp } from "../../utils/descriptions"
import { BlessingDescription } from "../synergy/blessing-description"
import { cc } from "../../utils/jsx"
import { Tooltip } from "../tooltip/tooltip"
import { LocalStoreKeys, localStore } from "../../utils/store"
import { GameIncantationChoice } from "./game-incantation-choice"
import GamePokemonDuoPortrait from "./game-pokemon-duo-portrait"
import GamePokemonPortrait, { getCachedPortrait } from "./game-pokemon-portrait"
import GameSmearglePack from "./game-smeargle-pack"
import GameWildCardPick from "./game-wild-card-pick"
import {
  getSunnyShoresWishFrameKind,
  SunnyShoresWishFrame,
  type SunnyShoresWishFrameKind
} from "./sunny-shores-wish-frame"
import "./game-choice.css"
import { ArmoryOptions, ArmoryOptionsPrice } from "../../../../../types/enum/ArmoryOptions"

/* kept in sync with the blessing-pick keyframes in game-choice.css */
const BLESSING_PICK_ANIMATION_MS = 420
const WISH_SELECTION_CLICK_DELAY_MS = 1000

// a reroll replaces exactly one blessing, a new selection replaces them all
function isSingleBlessingReroll(
  previousBlessings: readonly Blessing[],
  blessings: readonly Blessing[]
) {
  return (
    previousBlessings.length === blessings.length &&
    blessings.filter((blessing, index) => previousBlessings[index] !== blessing)
      .length === 1
  )
}

function isPokemonChoice(choice: PlayerChoice): boolean {
  return choice.pokemons.length > 0
}

type WishCardSeason = "halloween" | "christmas"

// the three weeks leading up to Halloween, October 10 to 31
const HALLOWEEN_CARDS_FIRST_DAY = 10

function getWishCardSeason(now = new Date()): WishCardSeason | null {
  const preview = new URLSearchParams(window.location.search).get("wishSeason")
  if (preview === "halloween" || preview === "christmas") return preview
  if (now.getMonth() === 9 && now.getDate() >= HALLOWEEN_CARDS_FIRST_DAY) {
    return "halloween"
  }
  if (isChristmasThemeSeason(now)) return "christmas"
  return null
}

const HALLOWEEN_FENCE_PICKETS = [
  { left: "0%", bottom: 2, height: 20 },
  { left: "9.8%", bottom: 2, height: 19 },
  { left: "19.5%", bottom: 2, height: 21 },
  { left: "29.3%", bottom: 2, height: 19, rotate: -9 },
  { left: "48.8%", bottom: 2, height: 20 },
  { left: "58.5%", bottom: 1, height: 18 },
  { left: "68.3%", bottom: 1, height: 20 },
  { left: "78%", bottom: 0, height: 19, rotate: 5 },
  { left: "90.2%", bottom: 0, height: 20 }
]

function HalloweenWishScene() {
  return (
    <div className="wish-season-scene" aria-hidden>
      <div className="halloween-sky" />
      <div className="wish-season-moon" />
      <div className="wish-season-hill halloween-hill-far" />
      <div className="halloween-gengar" />
      <div className="wish-season-hill halloween-hill-mid" />
      <div className="halloween-fence">
        <span className="halloween-fence-rail" style={{ bottom: 16 }} />
        <span className="halloween-fence-rail" style={{ bottom: 8 }} />
        {HALLOWEEN_FENCE_PICKETS.map((picket) => (
          <span
            key={picket.left}
            className="halloween-fence-picket"
            style={{
              left: picket.left,
              bottom: picket.bottom,
              height: picket.height,
              transform: picket.rotate
                ? `rotate(${picket.rotate}deg)`
                : undefined
            }}
          />
        ))}
      </div>
      <div className="wish-season-hill halloween-hill-front" />
      <div className="halloween-tree" />
      <div className="halloween-bat halloween-bat-near" />
      <div className="halloween-bat halloween-bat-far" />
      <div className="halloween-pumpkin halloween-pumpkin-big" />
      <div className="halloween-pumpkin halloween-pumpkin-small" />
      <div className="halloween-firefly" style={{ left: "50%", bottom: 64 }} />
      <div
        className="halloween-firefly halloween-firefly-dim"
        style={{ left: "58%", bottom: 90 }}
      />
      <div className="halloween-firefly" style={{ left: "18%", bottom: 96 }} />
    </div>
  )
}

const CHRISTMAS_FAR_PINES = [
  { left: "38%", bottom: 63, width: 12, height: 20 },
  { left: "43%", bottom: 62, width: 9, height: 14 },
  { left: "60%", bottom: 58, width: 10, height: 17 },
  { left: "86%", bottom: 64, width: 13, height: 22 },
  { left: "91%", bottom: 64, width: 9, height: 15 }
]

const CHRISTMAS_CHIMNEY_SMOKE = [
  { left: 30, bottom: 42, size: 7, opacity: 0.6 },
  { left: 35, bottom: 50, size: 9, opacity: 0.4 },
  { left: 43, bottom: 59, size: 11, opacity: 0.22 }
]

const CHRISTMAS_FENCE_POSTS = [
  { left: "0%", bottom: 6 },
  { left: "31.8%", bottom: 5 },
  { left: "63.6%", bottom: 3 },
  { left: "95.5%", bottom: 0 }
]

const CHRISTMAS_FENCE_BULBS = [
  { left: "13.6%", bottom: 14, color: "#e5354d" },
  { left: "47.7%", bottom: 13, color: "#f3c74a" },
  { left: "79.5%", bottom: 11, color: "#4fb06a" }
]

const CHRISTMAS_PINE_SNOW = [
  { right: 8, bottom: 46, width: 20, height: 4 },
  { right: 4, bottom: 31, width: 28, height: 5 },
  { right: 1, bottom: 14, width: 34, height: 5 }
]

const CHRISTMAS_ORNAMENTS = [
  { right: 14, bottom: 51, color: "#e5354d" },
  { right: 25, bottom: 36, color: "#5aa0e6" },
  { right: 7, bottom: 22, color: "#f3c74a" },
  { right: 28, bottom: 19, color: "#e5354d" }
]

function ChristmasWishScene() {
  return (
    <div className="wish-season-scene" aria-hidden>
      <div className="christmas-sky" />
      <div className="christmas-crescent-moon" />
      <div className="wish-season-hill christmas-mountains" />
      <div className="wish-season-hill christmas-mountains-shade" />
      <div className="wish-season-hill christmas-mountains-snow" />
      <div className="wish-season-hill christmas-mist" />
      <div className="christmas-village-lights" />
      {CHRISTMAS_FAR_PINES.map((pine) => (
        <div key={pine.left} className="christmas-far-pine" style={pine} />
      ))}
      <div className="wish-season-hill christmas-hill-mid" />
      <div className="wish-season-hill christmas-hill-mid-lit" />
      <div className="christmas-cabin">
        {CHRISTMAS_CHIMNEY_SMOKE.map((puff) => (
          <span
            key={puff.left}
            className="christmas-smoke"
            style={{
              left: puff.left,
              bottom: puff.bottom,
              width: puff.size,
              height: puff.size,
              opacity: puff.opacity
            }}
          />
        ))}
        <span className="christmas-cabin-chimney" />
        <span className="christmas-cabin-eaves" />
        <span className="christmas-cabin-roof" />
        <span className="christmas-cabin-window" />
        <span className="christmas-cabin-door" />
      </div>
      <div className="christmas-fence">
        <span className="christmas-fence-rail" style={{ bottom: 16 }} />
        <span className="christmas-fence-rail" style={{ bottom: 10 }} />
        {CHRISTMAS_FENCE_POSTS.map((post) => (
          <span
            key={post.left}
            className="christmas-fence-post"
            style={post}
          />
        ))}
        {CHRISTMAS_FENCE_BULBS.map((bulb) => (
          <span
            key={bulb.left}
            className="christmas-fence-bulb"
            style={{
              left: bulb.left,
              bottom: bulb.bottom,
              background: bulb.color
            }}
          />
        ))}
      </div>
      <div className="wish-season-hill christmas-hill-front" />
      <div className="wish-season-hill christmas-hill-front-shade" />
      <div className="christmas-pine">
        <span className="christmas-pine-tree" />
        {CHRISTMAS_PINE_SNOW.map((snow) => (
          <span
            key={snow.bottom}
            className="christmas-pine-snow"
            style={snow}
          />
        ))}
        <span className="christmas-pine-star" />
        {CHRISTMAS_ORNAMENTS.map((ornament) => (
          <span
            key={ornament.bottom}
            className="christmas-ornament"
            style={{
              right: ornament.right,
              bottom: ornament.bottom,
              background: ornament.color
            }}
          />
        ))}
      </div>
      <div className="christmas-snowfall" />
    </div>
  )
}

export default function GameChoice() {
  const wishCardSeason = getWishCardSeason()
  const { t } = useTranslation()
  const connectedPlayer = useAppSelector(selectConnectedPlayer)
  const profile = useAppSelector((state) => state.network.profile)
  const unlockedAvatarCosmetics = getUnlockedAvatarCosmetics(profile)
  const lockedCosmeticBlessings = new Set<Blessing>(
    Object.entries(AVATAR_COSMETIC_BLESSINGS)
      .filter(
        ([cosmetic]) =>
          !unlockedAvatarCosmetics.has(cosmetic as AvatarCosmeticId)
      )
      .map(([, blessing]) => blessing)
  )
  const specialGameRule = useAppSelector((state) => state.game.specialGameRule)
  const gameMode = useAppSelector((state) => state.game.gameMode)
  const guideSynergy = useAppSelector((state) => state.game.guideSynergy)
  const stageLevel = useAppSelector((state) => state.game.stageLevel)

  const guideIsReading = useGuideIsReading()

  const life = connectedPlayer?.life ?? 0
  const choices = connectedPlayer?.choices ?? []

  const board = getGameScene()?.board
  const hasPokemonChoice = choices.some(isPokemonChoice)
  const containsDuo = choices.some((choice) =>
    choice.pokemons.some((pokemon) => pokemon in PkmDuo)
  )
  const isBenchFull =
    board &&
    hasPokemonChoice &&
    board.getBenchOccupancy() >=
      board.getBenchCapacity() - (containsDuo ? 1 : 0)

  const [teamPlanner, setTeamPlanner] = useState<IDetailledPokemon[]>(
    localStore.get(LocalStoreKeys.TEAM_PLANNER)
  )
  const { markedSynergies } = useMarkedSynergies()

  useEffect(() => {
    const updateTeamPlanner = (event: StorageEvent) => {
      if (event.key === LocalStoreKeys.TEAM_PLANNER) {
        setTeamPlanner(localStore.get(LocalStoreKeys.TEAM_PLANNER))
      }
    }

    window.addEventListener("storage", updateTeamPlanner)

    return () => {
      window.removeEventListener("storage", updateTeamPlanner)
    }
  }, [])

  const [visible, setVisible] = useState(true)
  // a reroll of every card sends them under a new choice id
  const rerollOfAllCards = useRef<{
    choiceId: string
    rerolledChoiceId: string | null
  } | null>(null)
  const [showBlessingGlow] = usePreference("showBlessingGlow")
  const previousBlessings = useRef<Blessing[]>([])
  const sunnyShoresFrame = useRef<{
    choiceId: string
    kind: SunnyShoresWishFrameKind | null
  } | null>(null)
  /* the pick is held back for one animation beat, so the burst is seen before
     the server answers and unmounts the panel */
  const [pickedBlessingIndex, setPickedBlessingIndex] = useState<number | null>(
    null
  )
  const blessingPickTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // where on the card the click landed, so the light comes out of that point
  const [pickOrigin, setPickOrigin] = useState({ x: "50%", y: "45%" })

  useEffect(
    () => () => {
      if (blessingPickTimer.current) clearTimeout(blessingPickTimer.current)
    },
    []
  )

  /* the pick state must not outlive its selection: left set, it renders the next
     selection's cards already dimmed and refuses every click. A refused Wish
     keeps the same choice, so the refusal releases the card too */
  const currentChoiceId = choices[0]?.id
  const blessingRefusedCount = useAppSelector(
    (state) => state.game.blessingRefusedCount
  )
  const blessingRefusedChoiceId = useAppSelector(
    (state) => state.game.blessingRefusedChoiceId
  )
  useEffect(() => {
    setPickedBlessingIndex(null)
    if (blessingPickTimer.current) {
      clearTimeout(blessingPickTimer.current)
      blessingPickTimer.current = null
    }
  }, [currentChoiceId, blessingRefusedCount])

  // carousel emote spam used to land on the Wish cards the moment they opened
  const wishCardsClickableAt = useRef(0)
  useEffect(() => {
    const blessings = choices[0]?.blessings ?? []
    if (!isSingleBlessingReroll(previousBlessings.current, blessings)) {
      wishCardsClickableAt.current =
        Date.now() + WISH_SELECTION_CLICK_DELAY_MS
    }
  }, [currentChoiceId])

  useEffect(() => {
    previousBlessings.current = [...(choices[0]?.blessings ?? [])]
  })

  // item icons inside blessing descriptions load later than the text, so warm
  // them for every blessing before any of them can be shown
  useEffect(() => {
    const itemNames = new Set(Object.keys(Item))
    const itemsInDescriptions = new Set<string>()
    ;(Object.keys(Blessings) as Blessing[]).forEach((blessing) => {
      const description = t(`blessing.${blessing}.description`)
      for (const token of description.match(iconRegExp) ?? []) {
        if (itemNames.has(token)) itemsInDescriptions.add(token)
      }
    })
    itemsInDescriptions.forEach((item) => {
      const preloaded = new Image()
      preloaded.src = `assets/item/${item}.png`
      // decoding up front, otherwise the icon still paints a frame after the text
      preloaded.decode().catch(() => undefined)
    })
  }, [t])

  // the proposition waits until Slowking has finished the point he is making
  if (choices.length === 0 || life <= 0 || guideIsReading) {
    return null
  }

  const choice = choices[0] // only display one choice at a time, the others will be displayed after the first one is picked

  /* Guide mode teaches one unique. Derived from the lesson rather than synced,
     so forcing a pick costs no schema field. */
  const guidePickItem =
    gameMode === GameMode.GUIDE && guideSynergy
      ? (GuideLessons[guideSynergy]?.forcedPickItems?.[stageLevel] ?? null)
      : null

  const guidePick =
    gameMode === GameMode.GUIDE && guideSynergy
      ? (GuideLessons[guideSynergy]?.forcedPropositions?.[stageLevel] ?? null)
      : null

  const isSingleSlotChange = isSingleBlessingReroll(
    previousBlessings.current,
    choice.blessings
  )

  // a reroll sends the selection under a new id, and it keeps its frame
  if (sunnyShoresFrame.current?.choiceId !== choice.id) {
    sunnyShoresFrame.current = {
      choiceId: choice.id,
      kind:
        isSingleSlotChange && sunnyShoresFrame.current
          ? sunnyShoresFrame.current.kind
          : choice.type === "blessing"
            ? getSunnyShoresWishFrameKind(choice.id)
            : null
    }
  }
  const sunnyShoresFrameKind =
    wishCardSeason === "christmas" ? null : sunnyShoresFrame.current.kind
  const wishCardScene = sunnyShoresFrameKind ? null : wishCardSeason

  if (
    choice.type === "starter" &&
    choice.pokemons.length > 0 &&
    specialGameRule === SpecialGameRule.SMEARGLE_PACK
  ) {
    return (
      <GameSmearglePack
        key={choice.id}
        choice={choice}
        disabled={isBenchFull}
      />
    )
  }

  // keyed by type, not id: a reroll replaces the choice and must not remount
  // the cards mid-flip
  if (choice.type === "wild_card") {
    return <GameWildCardPick key="wild-card" choice={choice} />
  }

  const canRerollAllCards =
    (choice.type === "addPick" || choice.type === "legendary") &&
    choice.canReroll &&
    choice.rerollableSlots.length === 0
  if (
    rerollOfAllCards.current?.rerolledChoiceId === null &&
    rerollOfAllCards.current.choiceId !== choice.id
  ) {
    rerollOfAllCards.current.rerolledChoiceId = choice.id
  }
  const wereAllCardsRerolled =
    rerollOfAllCards.current?.rerolledChoiceId === choice.id

  const offersTwoStarEpics =
    choice.type === "legendary" &&
    choice.pokemons.some(
      (pkm) => getPokemonData(pkm as Pkm).rarity === Rarity.EPIC
    )

  let message: string | null = null
  if (choice.type === "addPick") {
    message = t("player_choices.choose_add_pick")
  } else if (choice.type === "starter") {
    message = t("player_choices.choose_starter")
  } else if (choice.type === "mission_order") {
    message = t("player_choices.choose_mission_order")
  } else if (choice.type === "unique") {
    message = t("player_choices.choose_unique")
  } else if (choice.type === "legendary") {
    message = offersTwoStarEpics
      ? t("player_choices.choose_epic")
      : t("player_choices.choose_legendary")
  } else if (
    choice.type === "item" ||
    choice.type === "glorious_battle" ||
    choice.type === "supply"
  ) {
    message = t("player_choices.choose_item")
  } else if (choice.type === "wand") {
    message = t("player_choices.choose_wand")
  } else if (choice.type === "armory_assist") {
    message = t("player_choices.choose_armory")
  } else if (choice.type === "scribble_quiz") {
    message = t("player_choices.scribble_quiz_title")
  } else if (choice.type === "evolution_lab_reward") {
    message = t("player_choices.choose_evolution_lab_reward")
  } else if (choice.type === "blessing") {
    message = t("player_choices.choose_blessing")
  } else if (choice.type === "starter_choice") {
    message = t("player_choices.choose_starter_choice")
  } else if (choice.type === "galar_fossil") {
    message = t("player_choices.choose_galar_fossil")
  }

  return (
    <div
      className={cc("game-choice", {
        "game-choice-incantation": choice.type === "incantation"
      })}
      style={{ zIndex: DEPTH.MODAL }}
    >
      <div
        className={cc("my-container", {
          "draggable-window": choice.type === "incantation"
        })}
        style={{ visibility: visible ? "visible" : "hidden" }}
      >
        {message && <h2>{addIconsToDescription(message)}</h2>}
        {choices.length > 1 && choice.type !== "incantation" && (
          <p style={{ textAlign: "center", opacity: 0.7, fontSize: "0.9em" }}>
            {t("player_choices.more_choices", { count: choices.length - 1 })}
          </p>
        )}

        {choice.type === "blessing" ? (
          <div
            className={cc(
              "game-choice-items-list game-choice-blessings-list",
              {
                [`wish-season-${wishCardScene}`]: wishCardScene !== null,
                [`sunny-shores-frame-${sunnyShoresFrameKind}`]:
                  sunnyShoresFrameKind !== null
              }
            )}
          >
            {choice.blessings.map((blessing, index) => {
              const blessingDefinition = Blessings[blessing]
              const wasRerolled =
                isSingleSlotChange &&
                previousBlessings.current[index] !== blessing
              const blockedByFullBench =
                blessingDefinition.grantsPokemonImmediately &&
                (board?.getBenchCapacity() ?? 0) -
                  (board?.getBenchOccupancy() ?? 0) <
                  (blessingDefinition.benchSlotsRequired ?? 1)
              return (
              <div
                key={`blessing-slot-${index}`}
                className={cc("game-choice-blessing-slot", {
                  // dims the reroll button along with its card
                  "blessing-passed-over":
                    pickedBlessingIndex !== null &&
                    pickedBlessingIndex !== index
                })}
              >
              <div
                className={cc(
                  "my-box",
                  `blessing-tier-${blessingDefinition.tier.toLowerCase()}`,
                  {
                    "active clickable": !blockedByFullBench,
                    "blessing-glow": showBlessingGlow,
                    "blessing-picked": pickedBlessingIndex === index
                  }
                )}
                style={
                  pickedBlessingIndex === index
                    ? ({
                        "--burst-x": pickOrigin.x,
                        "--burst-y": pickOrigin.y
                      } as React.CSSProperties)
                    : undefined
                }
                onClick={(event) => {
                  event.stopPropagation()
                  if (
                    blockedByFullBench ||
                    pickedBlessingIndex !== null ||
                    Date.now() < wishCardsClickableAt.current
                  )
                    return
                  // Golden Flip plays it once its Wish is rolled instead
                  if (blessing !== Blessing.GOLDEN_FLIP) {
                    playSound(SOUNDS.BLESSING)
                  }
                  const card = event.currentTarget.getBoundingClientRect()
                  setPickOrigin({
                    x: `${((event.clientX - card.left) / card.width) * 100}%`,
                    y: `${((event.clientY - card.top) / card.height) * 100}%`
                  })
                  setPickedBlessingIndex(index)
                  blessingPickTimer.current = setTimeout(
                    () => pickChoice(choice.id, index),
                    BLESSING_PICK_ANIMATION_MS
                  )
                }}
              >
                {wishCardScene === "halloween" && <HalloweenWishScene />}
                {wishCardScene === "christmas" && <ChristmasWishScene />}
                <div
                  className={cc("blessing-body", {
                    "blessing-body-flip": wasRerolled
                  })}
                  key={blessing}
                >
                  <img
                    className="blessing-icon"
                    src={`/assets/blessings/${blessingDefinition.icon}.svg`}
                    alt=""
                  />
                  <h3>
                    {addIconsToDescription(t(`blessing.${blessing}.name`))}
                  </h3>
                  <BlessingDescription blessing={blessing} />
                </div>
                {lockedCosmeticBlessings.has(blessing) && (
                  <img
                    className="blessing-cosmetic-marker"
                    src="/assets/icons/blessing_stats.svg"
                    alt=""
                    title={
                      blessing === Blessing.RAINBOW_HOUR
                        ? "Earn the Pride title with this Wish to unlock an avatar cosmetic"
                        : blessing === Blessing.FULL_SPECTRUM
                          ? "Earn the Iridescent title with this Wish to unlock an avatar cosmetic"
                          : "Win a game with this Wish to unlock an avatar cosmetic"
                    }
                  />
                )}
              </div>
              {sunnyShoresFrameKind && (
                <SunnyShoresWishFrame
                  kind={sunnyShoresFrameKind}
                  tier={blessingDefinition.tier}
                  icon={blessingDefinition.icon}
                  iconIsFlipping={wasRerolled}
                />
              )}
              <button
                className="bubbly blue blessing-reroll-button"
                disabled={choice.rerollableSlots[index] !== true}
                onClick={(event) => {
                  event.stopPropagation()
                  playSound(SOUNDS.BLESSING_FLIP)
                  rerollChoice(choice.id, index)
                }}
              >
                <img src="/assets/ui/refresh.svg" alt="" />
                {t("player_choices.reroll_blessing")}
              </button>
              </div>
              )
            })}
          </div>
        ) : choice.type === "incantation" ? (
          <GameIncantationChoice
            key={choice.id}
            choice={choice}
            pendingChoices={choices.length - 1}
          />
        ) : choice.type === "evolution_lab_reward" ? (
          <div className="game-choice-items-list game-choice-reward-list">
            {choice.rewards.map((reward, index) => {
              const icon =
                reward === "gem"
                  ? "assets/icons/SYNERGY_GEM.svg"
                  : reward === "components"
                    ? "assets/icons/COMPONENT_BOX.svg"
                    : reward === "gold"
                      ? "assets/icons/GOLD.svg"
                      : reward === "rerolls"
                        ? "/assets/ui/refresh.svg"
                        : "assets/icons/EXP.svg"
              const gem = choice.items[0]
              const synergy =
                gem && isIn(SynergyGems, gem)
                  ? SynergyGivenByGem[gem]
                  : undefined
              const label =
                reward === "gem" ? (
                  synergy ? (
                    addIconsToDescription(
                      t("player_choices.evolution_lab_gem", { synergy })
                    )
                  ) : (
                    t(`item.${gem}`)
                  )
                ) : reward === "components" ? (
                  t("player_choices.evolution_lab_components", {
                    count: choice.items2.length
                  })
                ) : reward === "gold" ? (
                  <span className="evolution-lab-label">
                    +{EVOLUTION_LAB_REWARD_GOLD}
                    <img
                      className="icon-money"
                      src="/assets/icons/money.svg"
                      alt="$"
                      style={{ width: "1.2em", height: "1.2em" }}
                    />
                  </span>
                ) : reward === "rerolls" ? (
                  t("player_choices.evolution_lab_rerolls", {
                    count: EVOLUTION_LAB_REWARD_REROLLS
                  })
                ) : (
                  t("player_choices.evolution_lab_exp", {
                    count: EVOLUTION_LAB_REWARD_EXP
                  })
                )
              return (
                <div
                  key={`${choice.id}-${index}`}
                  className="my-box active clickable"
                  onClick={(event) => {
                    event.stopPropagation()
                    playSound(SOUNDS.BUTTON_CLICK)
                    pickChoice(choice.id, index)
                  }}
                >
                  <img
                    style={{ width: "4rem", height: "4rem" }}
                    src={icon}
                  />
                  <p style={{ margin: "0.25em 0" }}>{label}</p>
                </div>
              )
            })}
          </div>
        ) : choice.type === "scribble_quiz" ? (
          <div className="game-choice-scribble-quiz">
            <p className="game-choice-scribble-quiz-question">
              {addIconsToDescription(
                t("player_choices.scribble_quiz_question", {
                  stat: choice.quizStat
                })
              )}
            </p>
            <div className="game-choice-items-list">
              {choice.pokemons.map((pkm, index) => {
                const isAnswered = choice.quizAnswerIndex !== -1
                const correctIndex = choice.quizCorrect
                  ? choice.quizAnswerIndex
                  : 1 - choice.quizAnswerIndex
                return (
                <div
                  className={cc(
                    "my-box game-choice-scribble-quiz-answer",
                    {
                      "active clickable": !isAnswered,
                      "is-right": isAnswered && index === correctIndex,
                      "is-wrong":
                        isAnswered &&
                        !choice.quizCorrect &&
                        index === choice.quizAnswerIndex
                    }
                  )}
                  key={`${choice.id}-${index}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (isAnswered) return
                    playSound(SOUNDS.BUTTON_CLICK)
                    pickChoice(choice.id, index)
                  }}
                >
                  <img
                    src={getCachedPortrait(
                      PkmIndex[pkm as Pkm],
                      connectedPlayer?.pokemonCustoms
                    )}
                    alt=""
                    draggable="false"
                  />
                  <h3>{t(`pkm.${pkm as Pkm}`)}</h3>
                  {isAnswered && choice.quizValues[index] !== undefined && (
                    <span className="game-choice-scribble-quiz-value">
                      <img
                        src={`assets/icons/${choice.quizStat}.png`}
                        alt=""
                        draggable="false"
                      />
                      {choice.quizValues[index]}
                    </span>
                  )}
                </div>
                )
              })}
            </div>
            {choice.quizAnswerIndex !== -1 && (
              <p className="game-choice-scribble-quiz-result">
                {choice.quizCorrect && choice.quizUnlockedShape
                  ? t("scribble_quiz_correct", {
                      shape: t(
                        `scribble_shape.${choice.quizUnlockedShape as ScribbleShapeType}`
                      )
                    })
                  : t("scribble_quiz_wrong")}
              </p>
            )}
          </div>
        ) : choice.pokemons.length > 0 ? (
          <div className="game-choice-pokemons-list">
            {choice.pokemons.map((proposition, index) => {
              const item = choice.items[index]
              const item2 = choice.items2[index]
              const canRerollPokemonSlot =
                choice.type === "addPick" &&
                choice.rerollableSlots[index] === true
              const canRerollItemSlot =
                choice.type === "addPick" &&
                choice.rerollableItemSlots[index] === true
              // keep both buttons mounted once granted, so spending one does not shift the row
              const hasSlotRerolls =
                choice.type === "addPick" &&
                choice.rerollableSlots.length > 0
              /* a guide teaches one specific pick, so the others are shown but
                 not takeable rather than hidden - the player still sees what
                 they were choosing between */
              const lockedByGuide =
                (guidePick !== null && proposition !== guidePick) ||
                (guidePickItem !== null && item !== guidePickItem)
              return (
                <div
                  key={`${choice.id}-${index}`}
                  className={cc("game-choice-add-pick-slot", {
                    "game-choice-rerolled-card": wereAllCardsRerolled
                  })}
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                <div
                  className={cc("my-box", {
                    active: !lockedByGuide,
                    clickable: !lockedByGuide,
                    "game-choice-locked": lockedByGuide
                  })}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (lockedByGuide) return
                    playSound(SOUNDS.BUTTON_CLICK)
                    pickChoice(choice.id, index)
                  }}
                >
                  {proposition in PkmDuos ? (
                    <GamePokemonDuoPortrait
                      key={`proposition-${choice.id}-${index}`}
                      origin="proposition"
                      index={index}
                      duo={proposition as PkmDuo}
                      inPlanner={
                        (teamPlanner?.some(
                          (pokemon) =>
                            pokemon.name === proposition[0] ||
                            pokemon.name === proposition[1]
                        ) ??
                          false) ||
                        PkmDuos[proposition as PkmDuo].some((pkm) =>
                          hasMarkedSynergy(pkm, markedSynergies)
                        )
                      }
                    />
                  ) : (
                    <GamePokemonPortrait
                      key={`proposition-${choice.id}-${index}`}
                      origin="proposition"
                      index={index}
                      pokemon={proposition as Pkm}
                      inPlanner={
                        (teamPlanner?.some((pokemon) => {
                          if (proposition in PkmDuos) {
                            return PkmDuos[proposition].includes(pokemon.name)
                          }

                          return (
                            PkmFamily[pokemon.name] ===
                            PkmFamily[proposition as Pkm]
                          )
                        }) ??
                          false) ||
                        hasMarkedSynergy(proposition as Pkm, markedSynergies)
                      }
                    />
                  )}

                  {item && isIn(ShinyItems, item) === false && (
                    <div className="choice-additional-item">
                      <span
                        style={{
                          fontSize: "2rem",
                          verticalAlign: "middle"
                        }}
                      >
                        +
                      </span>
                      <img
                        style={{
                          width: "2rem",
                          height: "2rem",
                          verticalAlign: "middle"
                        }}
                        src={"assets/item/" + item + ".png"}
                        data-tooltip-id="epic-item-tooltip"
                        data-tooltip-content={item}
                      />
                      {choice.type !== "addPick" && !offersTwoStarEpics && (
                        <p>
                          {addIconsToDescription(t(`item_description.${item}`))}
                        </p>
                      )}
                      {item2 && isIn(ShinyItems, item2) === false && (
                        <>
                          <hr
                            style={{
                              border: "none",
                              borderTop: "1px solid var(--color-fg-primary)",
                              opacity: 0.25,
                              margin: "0.4em auto",
                              width: "80%"
                            }}
                          />
                          <img
                            style={{
                              width: "2rem",
                              height: "2rem",
                              verticalAlign: "middle"
                            }}
                            src={"assets/item/" + item2 + ".png"}
                          />
                          {choice.type !== "addPick" && (
                            <p>
                              {addIconsToDescription(
                                t(`item_description.${item2}`)
                              )}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
                {hasSlotRerolls && (
                  <div className="add-pick-reroll-row">
                    <button
                      className="bubbly blue active add-pick-reroll-button"
                      disabled={!canRerollPokemonSlot}
                      title={t("player_choices.reroll_add_pick_pokemon")}
                      onClick={(event) => {
                        event.stopPropagation()
                        playSound(SOUNDS.BUTTON_CLICK)
                        rerollChoice(choice.id, index)
                      }}
                    >
                      <img src="/assets/ui/pokeball.svg" alt="" />
                      <img
                        className="add-pick-reroll-badge"
                        src="/assets/ui/refresh.svg"
                        alt=""
                      />
                    </button>
                    <button
                      className="bubbly blue active add-pick-reroll-button"
                      disabled={!canRerollItemSlot || !item}
                      title={t("player_choices.reroll_add_pick_item")}
                      onClick={(event) => {
                        event.stopPropagation()
                        playSound(SOUNDS.BUTTON_CLICK)
                        rerollChoice(choice.id, choice.pokemons.length + index)
                      }}
                    >
                      <img
                        src={
                          item
                            ? `assets/item/${item}.png`
                            : "/assets/ui/refresh.svg"
                        }
                        alt=""
                      />
                      <img
                        className="add-pick-reroll-badge"
                        src="/assets/ui/refresh.svg"
                        alt=""
                      />
                    </button>
                  </div>
                )}
                </div>
              )
            })}
          </div>
        ) : choice.galarFossils.length > 0 ? (
          <div className="game-choice-items-list">
            {choice.galarFossils.map((fossil, index) => (
              <div
                className="my-box active clickable"
                key={`${choice.id}-${index}`}
                onClick={(event) => {
                  event.stopPropagation()
                  playSound(SOUNDS.BUTTON_CLICK)
                  pickChoice(choice.id, index)
                }}
              >
                <img
                  style={{ width: "4rem", height: "4rem" }}
                  src={`assets/item/${fossil}.webp`}
                />
                <h3 style={{ margin: "0.25em 0" }}>
                  {t(`galar_fossil.${fossil}`)}
                </h3>
              </div>
            ))}
          </div>
        ) : choice.items.length > 0 ? (
          <div className="game-choice-items-list">
            {choice.items.map((item: Item, index) => {
              const item2 = choice.items2[index]
              return (
                <div
                  className="my-box active clickable"
                  key={`${choice.id}-${index}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    playSound(SOUNDS.BUTTON_CLICK)
                    pickChoice(choice.id, index)
                  }}
                >
                  <img
                    style={{ width: "4rem", height: "4rem" }}
                    src={"assets/item/" + item + ".png"}
                  />
                  <h3 style={{ margin: "0.25em 0" }}>{t(`item.${item}`)}</h3>
                  <p style={{ marginBottom: "0.5em" }}>
                    {addIconsToDescription(t(`item_description.${item}`))}
                  </p>
                  {item2 && (
                    <>
                      <hr
                        style={{
                          border: "none",
                          borderTop: "1px solid var(--color-fg-primary)",
                          opacity: 0.25,
                          margin: "0.4em auto",
                          width: "80%"
                        }}
                      />
                      <img
                        style={{ width: "4rem", height: "4rem" }}
                        src={"assets/item/" + item2 + ".png"}
                      />
                      <h3 style={{ margin: "0.25em 0" }}>
                        {t(`item.${item2}`)}
                      </h3>
                      <p style={{ marginBottom: "0.5em" }}>
                        {addIconsToDescription(t(`item_description.${item2}`))}
                      </p>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        ) : <div className="game-choice-items-list">
            {choice.armoryOptions.map((option: ArmoryOptions, index) => (
              <div
                className="my-box active clickable"
                key={`${choice.id}-${index}`}
                onClick={(event) => {
                  event.stopPropagation()
                  playSound(SOUNDS.BUTTON_CLICK)
                  pickArmoryGift(choice.id, index)
                }}
              >
                {<img
                  style={{ width: "4rem", height: "4rem" }}
                  src={"assets/item/" + option + ".png"}
                />}
                <h3 style={{ margin: "0.25em 0" }}>{t(`armory.${option}`)}</h3>
                <p style={{ marginBottom: "0.5em" }}>
                  {addIconsToDescription(t(`armory_description.${option}`))}
                </p>
                <p style={{ marginBottom: "0.5em", fontWeight: "bold", fontSize: "1.5rem"}}>
                  {ArmoryOptionsPrice[option]} 
                  <img className="icon-money" src="/assets/icons/money.svg" alt="$" style={{ marginLeft: "0.25em", width: "1.5rem", height: "1.5rem" }}/>
                </p>
              </div>
            ))}
          </div>
        }

        {offersTwoStarEpics && (
          <Tooltip
            id="epic-item-tooltip"
            className="custom-theme-tooltip item-detail-tooltip"
            render={({ content }) =>
              content ? <ItemDetailTooltipContent item={content as Item} /> : null
            }
          />
        )}

        {isBenchFull && choice.pokemons.length > 0 && (
          <p>{t("player_choices.free_slot_hint")}</p>
        )}

        {blessingRefusedChoiceId === currentChoiceId && (
          <p>{t("player_choices.blessing_refused_hint")}</p>
        )}
      </div>

      <div className="show-hide-action">
        {(canRerollAllCards || wereAllCardsRerolled) && (
          // stays in place once spent, so that Hide does not move
          <button
            className="bubbly blue active reroll-all-cards-button"
            disabled={!canRerollAllCards}
            style={{ visibility: visible ? "visible" : "hidden" }}
            onClick={() => {
              playSound(SOUNDS.REFRESH, 0.5)
              rerollOfAllCards.current = {
                choiceId: choice.id,
                rerolledChoiceId: null
              }
              rerollChoice(choice.id)
            }}
          >
            <img src="/assets/ui/refresh.svg" alt="" width={24} height={24} />
            {t("player_choices.reroll_add_pick_all")}
          </button>
        )}
        <button
          className="bubbly orange active"
          onClick={() => {
            setVisible(!visible)
          }}
        >
          {visible ? t("hide") : t("show")}
        </button>
      </div>
    </div>
  )
}
