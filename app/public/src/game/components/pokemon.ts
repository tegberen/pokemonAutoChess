import { SetSchema } from "@colyseus/schema"
import Phaser, { GameObjects, Geom } from "phaser"
import type MoveTo from "phaser4-rex-plugins/plugins/moveto"
import type MoveToPlugin from "phaser4-rex-plugins/plugins/moveto-plugin"
import pkg from "../../../../../package.json"
import {
  CELL_HEIGHT,
  CELL_VISUAL_HEIGHT,
  CELL_VISUAL_WIDTH,
  FIGHTING_BLOCKS_PER_THROW,
  TIDE_GUARDIAN_SLOT_X,
  getRegionTint,
  ItemStats
} from "../../../../config"
import { TERMINATING_TAIL_CAST_EVERY } from "../../../../config/game/abilities"
import type { GuildBounty } from "../../../../config/game/guild"
import {
  FLOWER_POTS_POSITIONS_BLUE,
  FLOWER_POTS_POSITIONS_RED,
  FlowerMonByPot
} from "../../../../core/flower-pots"
import { getPkmWithCustom } from "../../../../models/colyseus-models/pokemon-customs"
import { getPokemonData } from "../../../../models/precomputed/precomputed-pokemon-data"
import {
  FlowerPots,
  type IPokemon,
  type IPokemonEntity
} from "../../../../types"
import {
  type AbilityAnimationArgs,
  AnimationType,
  AttackSprite,
  AttackSpriteScale
} from "../../../../types/Animation"
import { Ability } from "../../../../types/enum/Ability"
import { Awakening } from "../../../../types/enum/Awakening"
import {
  Orientation,
  OrientationFlip,
  PokemonActionState,
  PokemonTint,
  SpriteType,
  Stat,
  Team
} from "../../../../types/enum/Game"
import { Item } from "../../../../types/enum/Item"
import { Passive } from "../../../../types/enum/Passive"
import { Pkm, PkmByIndex } from "../../../../types/enum/Pokemon"
import { min } from "../../../../utils/number"
import {
  OrientationArray,
  OrientationVector
} from "../../../../utils/orientation"
import { randomBetween } from "../../../../utils/random"
import { schemaValues } from "../../../../utils/schemas"
import { GamePokemonDetailDOMWrapper } from "../../pages/component/game/game-pokemon-detail"
import {
  transformBoardCoordinates,
  transformEntityCoordinates
} from "../../pages/utils/utils"
import { AWAKENING_FRAME_TONES } from "../../pages/utils/awakening-frame"
import { preference } from "../../preferences"
import { getSpriteTint } from "../animation-manager"
import { DEPTH } from "../depths"
import { Blessing } from "../../../../types/enum/Blessing"
import type { DebugScene } from "../scenes/debug-scene"
import type GameScene from "../scenes/game-scene"
import {
  addAbilitySprite,
  displayAbility,
  displayBoost,
  displayCrystallisation
} from "./abilities-animations"
import DraggableObject from "./draggable-object"
import { EmoteBubble } from "./emote-bubble"
import type { GameDialog } from "./game-dialog"
import { HYPER_BEAM_POSES } from "./hyper-beam"
import ItemsContainer from "./items-container"
import Lifebar from "./life-bar"
import {
  type OriginalLook,
  playMegaEvolutionAnimation
} from "./mega-evolution-animation"
import {
  DEFAULT_POKEMON_ANIMATION_CONFIG,
  PokemonAnimations
} from "./pokemon-animations"
import { TerrainField } from "./terrain-field"

const spriteCountPerPokemon = new Map<string, number>()

export function resetSpriteCounts() {
  spriteCountPerPokemon.clear()
  for (const index in lazyLoadingRequests) delete lazyLoadingRequests[index]
}

const isGameScene = (scene: Phaser.Scene): scene is GameScene =>
  "lastPokemonDetail" in scene

// indexed by cast count % 3: Incinerate, Steam Engine, Tar Shot
const COAL_ENGINE_BODY_ANIMATIONS = [
  AnimationType.Charge,
  AnimationType.Rotate,
  AnimationType.Shoot
]
const SWAP_FLIGHT_DISTANCE = 140
const SWAP_FLIGHT_OUT_MS = 900
const SWAP_FLIGHT_IN_MS = 1300
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

// a bird's Walk is a ground step, its wings beat in Hover; the loop is built
// on the sprite from its texture's frames, so it plays even after the shared
// animations of that Pokemon were unloaded
function playFlightLoop(
  sprite: GameObjects.Sprite,
  textureKey: string,
  tintPrefix: string,
  direction: Orientation
) {
  const frameNames = sprite.scene.textures.get(textureKey).getFrameNames()
  const framesOf = (animation: AnimationType) =>
    frameNames
      .filter((frameName) =>
        frameName.startsWith(
          `${tintPrefix}${animation}/${SpriteType.ANIM}/${direction}/`
        )
      )
      .sort()
  const hoverFrames = framesOf(AnimationType.Hover)
  const flightFrames =
    hoverFrames.length > 0 ? hoverFrames : framesOf(AnimationType.Walk)
  if (flightFrames.length === 0) return
  const key = `flight-${textureKey}-${direction}`
  sprite.anims.remove(key)
  sprite.anims.create({
    key,
    frames: flightFrames.map((frame) => ({ key: textureKey, frame })),
    frameRate: 12,
    repeat: -1
  })
  sprite.play(key)
}

const BLESSED_HERO_MARK_SCALE = 1.34
const IGNITION_COOLDOWN_ICON_SCALE = 0.42
const IGNITION_COOLDOWN_BADGE_X = 0
const IGNITION_COOLDOWN_BADGE_GAP = 6
const IGNITION_COOLDOWN_ICON_TEXT_GAP = 2
const IGNITE_FLAME_SIZE = 5
const IGNITE_FLAME_GROUND_Y = 10 + IGNITE_FLAME_SIZE * 8
const IGNITE_FLAME_X_OFFSET = 3
const IGNITE_SPARKS_SCALE = 2.2
type IgnitionAnimations = { flame: string; sparks: string; burst: string }
const DEFAULT_IGNITION_ANIMATIONS: IgnitionAnimations = {
  flame: "EMBER",
  sparks: "IGNITION_SPARKS",
  burst: Ability.SEARING_SHOT
}
const IGNITION_ANIMATIONS_BY_SHARD: { [shard in Item]?: IgnitionAnimations } = {
  [Item.FIRE_SHARD_X]: {
    flame: "BLUE_EMBER",
    sparks: "BLUE_IGNITION_SPARKS",
    burst: "BLUE_IGNITION_BURST"
  },
  [Item.FIRE_SHARD_Y]: {
    flame: "PURPLE_EMBER",
    sparks: "PURPLE_IGNITION_SPARKS",
    burst: "PURPLE_IGNITION_BURST"
  }
}
type IgniteFlameLayer = {
  x: number
  w: number
  h: number
  delay: number
  alpha: number
  add?: boolean
}
// the first charge is a plain rim round the body, the flames come after.
// crownHeight is the one tall tongue over the middle of the body
const KI_AURA_CLOAK_PHASES = [
  { from: 0.1, reach: 1.5, tipHeight: 0, crownHeight: 0 },
  { from: 0.4, reach: 3, tipHeight: 4, crownHeight: 7 },
  { from: 0.7, reach: 3.6, tipHeight: 9, crownHeight: 15 }
]
type KiAuraCloakPhase = (typeof KI_AURA_CLOAK_PHASES)[number]
const KI_AURA_PALETTES = {
  FIGHTING: {
    glow: 0x5ae1a5,
    edge: 0x96e8be,
    main: 0xbef6d8,
    light: 0xe0ffee,
    core: 0xfffff0
  },
  [Item.REGIGIGAS_BOUNTY]: {
    glow: 0xf2603c,
    edge: 0xff8c68,
    main: 0xff9a78,
    light: 0xffd0b8,
    core: 0xfff6ee
  },
  [Item.MEWTWO_BOUNTY]: {
    glow: 0xb56ad6,
    edge: 0xcb8ce8,
    main: 0xd6a4ee,
    light: 0xf0d2ff,
    core: 0xfdf4ff
  },
  [Item.URSHIFU_BOUNTY]: {
    glow: 0x3d9cf0,
    edge: 0x6ab8f8,
    main: 0x8fcbff,
    light: 0xc8ecff,
    core: 0xf4fbff
  }
}
type KiAuraPaletteName = keyof typeof KI_AURA_PALETTES
const GUILD_BOUNTY_AURA_PHASE = 2
const FEAR_TINT = 0xb070ff
const ROYAL_AURA_COLOR = 0xffd35a
const ROYAL_AURA_STRENGTH = 10
const STONE_SADDLE_RIDER_HEIGHT = 18
const STONE_SADDLE_RIDER_SCALE = 1.8
const STONE_SADDLE_RIDER_ANIMATION_ROLES = [
  "walk",
  "attack",
  "ability",
  "emote",
  "hop",
  "hurt",
  "sleep",
  "eat"
] as const
const KI_AURA_SHOW_DURATION = 300
const KI_AURA_RELEASE_DURATION = 300
const KI_AURA_RELEASE_STRETCH = 1.5
const KI_AURA_CLOAK_CORE_RIM = 1
const KI_AURA_CLOAK_LIGHT_RIM = 2.3
const KI_AURA_CLOAK_CROWN_HALF_WIDTH = 8
const KI_AURA_CLOAK_LOOSE_PIXELS = 3
const KI_AURA_CLOAK_GLOW_ALPHA = 150
const KI_AURA_CLOAK_SIDE_PADDING = 6
const KI_AURA_CLOAK_TOP_PADDING = 22
const KI_AURA_CLOAK_TIP_SPACING = 3
const KI_AURA_CLOAK_TEXTURE_LIMIT = 1024
const KI_AURA_FLAMES_FRAMES = 6
const KI_AURA_FLAMES_FRAME_DURATION = 110
// the quicker flicker is the cue that the throw is next
const KI_AURA_CHARGED_FRAME_DURATION = 65
const KI_AURA_FLAMES_GROUND_Y = IGNITE_FLAME_GROUND_Y - 14
const IGNITE_SPARKS_X_OFFSET = -3
const IGNITE_SPARKS_Y_OFFSET = 18
const IGNITE_SPARKS_FRAME_RATE = 24
const IGNITE_SPARKS_FRAMES = 57
const IGNITE_SPARKS_LOOP_DURATION =
  (IGNITE_SPARKS_FRAMES / IGNITE_SPARKS_FRAME_RATE) * 1000
const IGNITE_SPARKS_FADE = 450
const IGNITE_SPARKS_ALPHA = 0.9
/* the animation is a one shot burst, so frame 56 cuts hard back to 0. Each copy
   fades out before that cut and back in after it, and a second copy runs half a
   loop behind so sparks are always rising while the other one resets */
const IGNITE_SPARKS_PHASES = [0, IGNITE_SPARKS_LOOP_DURATION / 2]

/* GEM_HARVEST completes crystallisation a round early, so the bar it fills has
   to be a segment shorter or the Pokémon awakens on a partly filled bar */
export function getAwakeningSegments(
  scene: GameScene | DebugScene,
  playerId: string
): number {
  if (!isGameScene(scene)) return 3 // the debug scene has no room to read
  const blessings = scene.room?.state.blessingsByPlayerId?.get(playerId)
    ?.blessings
  return blessings?.includes(Blessing.GEM_HARVEST) ? 2 : 3
}

export default class PokemonSprite extends DraggableObject {
  scene: GameScene | DebugScene
  evolution: Pkm
  pokemon: IPokemon | IPokemonEntity
  stages: number
  id: string
  targetX: number | null
  targetY: number | null
  attackSprite: AttackSprite
  itemsContainer: ItemsContainer
  orientation: Orientation
  action: PokemonActionState
  moveManager: MoveTo
  lifebar: Lifebar | undefined
  detail: GamePokemonDetailDOMWrapper | GameDialog | null = null
  sprite: GameObjects.Sprite
  shadow?: GameObjects.Sprite
  wound: GameObjects.Sprite | undefined
  burn: GameObjects.Sprite | undefined
  sleep: GameObjects.Sprite | undefined
  silence: GameObjects.Sprite | undefined
  fatigue: GameObjects.Sprite | undefined
  freeze: GameObjects.Sprite | undefined
  confusion: GameObjects.Sprite | undefined
  paralysis: GameObjects.Sprite | undefined
  pokerus: GameObjects.Sprite | undefined
  possessed: GameObjects.Sprite | undefined
  locked: GameObjects.Sprite | undefined
  blinded: GameObjects.Sprite | undefined
  armorReduction: GameObjects.Sprite | undefined
  charm: GameObjects.Sprite | undefined
  fear: GameObjects.Sprite | undefined
  flinch: GameObjects.Sprite | undefined
  curse: GameObjects.Sprite | undefined
  poison: GameObjects.Sprite | undefined
  protect: GameObjects.Sprite | undefined
  resurrection: GameObjects.Sprite | undefined
  runeProtect: GameObjects.Sprite | undefined
  reflectShield: GameObjects.Sprite | undefined
  electricField: TerrainField | undefined
  igniteFlames: GameObjects.Sprite[] = []
  kiAuraFlames: GameObjects.Container | undefined
  kiAuraCloak: GameObjects.Image | undefined
  kiAuraCloakWobble = 0
  kiAuraFlickerTimer: Phaser.Time.TimerEvent | undefined
  kiAuraPhase = 0
  kiAuraDrawnPhase = 1
  kiAuraCharge = 0
  kiAuraPaletteName: KiAuraPaletteName = "FIGHTING"
  hasBalmMushroomEffect = false
  psychicField: TerrainField | undefined
  grassField: TerrainField | undefined
  fairyField: TerrainField | undefined
  hexMarks: (GameObjects.Sprite | undefined)[] = []
  plagueMark: GameObjects.Sprite | undefined
  curseFate: GameObjects.Sprite | undefined
  light: GameObjects.Sprite | undefined
  centerStageSpotlight: GameObjects.Sprite | undefined
  blessedHeroMark: GameObjects.Image | undefined
  shinySafeguardMark: GameObjects.Image | undefined
  criticalPathMark: GameObjects.Image | undefined
  stoneSaddleRider: GameObjects.Sprite | undefined
  ignitionCooldownBadge: GameObjects.Container | undefined
  awakeningGlow: Phaser.Filters.Glow | undefined
  awakeningGlowTween: Phaser.Tweens.Tween | undefined
  awakenedCrystalCrown: GameObjects.Image | undefined
  awakenedCrystalCrownGlow: Phaser.Filters.Glow | undefined
  awakenedCrownBobPixels = 0
  awakenedCrownBobTimer: Phaser.Time.TimerEvent | undefined
  awakenedCrystalBodyTint: Phaser.Filters.ColorMatrix | undefined
  awakenedCrystalStars: GameObjects.Particles.ParticleEmitter | undefined
  awakenedCrystalShimmerTone = 0xffffff
  awakenedCrystalShimmerTint: { top: number; bottom: number } | undefined
  awakenedCrystalShellRock: Item | undefined
  awakeningCrystal: GameObjects.Sprite | undefined
  awakeningSurgeTimer: Phaser.Time.TimerEvent | undefined
  awakeningBar: GameObjects.Graphics | undefined
  isMegaEvolving = false
  playerId: string
  shouldShowTooltip: boolean
  flip: boolean
  /** Will prevent another anim to play before current one is completed. */
  animationLocked: boolean = false
  skydiving: boolean = false
  dishes: Item[] = []
  dishesSprites: GameObjects.Sprite[] = []
  inBattle: boolean = false
  floatingTween?: Phaser.Tweens.Tween
  troopers?: PokemonSprite[]
  isTeleporting: boolean = false
  // an ability animation is moving the unit, so it does not walk to its cell
  isDashing: boolean = false
  emoteBubble: EmoteBubble | null

  constructor(
    scene: GameScene | DebugScene,
    x: number,
    y: number,
    pokemon: IPokemonEntity | IPokemon,
    playerId: string,
    inBattle: boolean,
    flip: boolean
  ) {
    super(
      scene,
      x,
      y,
      CELL_VISUAL_WIDTH,
      CELL_VISUAL_HEIGHT,
      playerId !== scene.uid
    )
    this.scene = scene
    this.flip = flip
    this.playerId = playerId
    this.shouldShowTooltip = true
    this.pokemon = pokemon
    this.stages = getPokemonData(pokemon.name).stages
    this.evolution = inBattle ? Pkm.DEFAULT : (pokemon as IPokemon).evolution
    this.width = CELL_VISUAL_WIDTH
    this.height = CELL_VISUAL_HEIGHT
    this.name = pokemon.name
    this.id = pokemon.id
    this.targetX = null
    this.targetY = null
    this.emoteBubble = null
    this.attackSprite =
      PokemonAnimations[pokemon.name]?.attackSprite ??
      DEFAULT_POKEMON_ANIMATION_CONFIG.attackSprite
    this.inBattle = inBattle
    const m = <MoveToPlugin>scene.plugins.get("rexMoveTo")
    this.moveManager = m.add(this, {
      speed: 300,
      rotateToTarget: false
    })

    if (isEntity(pokemon)) {
      this.orientation = pokemon.orientation
      this.action = pokemon.action
    } else {
      this.orientation = Orientation.DOWNLEFT
      this.action = PokemonActionState.IDLE
    }

    const textureIndex = scene.textures.exists(this.pokemon.index)
      ? this.pokemon.index
      : "0000"
    this.sprite = new GameObjects.Sprite(scene, 0, 0, "loading_pokeball")
    this.sprite.anims.play("loading_pokeball")
    const baseHP = getPokemonData(pokemon.name).hp
    const maxHP = inBattle
      ? pokemon.maxHP
      : schemaValues(pokemon.items).reduce(
          (acc, item) => acc + (ItemStats[item]?.[Stat.HP] ?? 0),
          pokemon.maxHP
        )
    const scale = 2 * Math.sqrt(1 + (maxHP - baseHP) / baseHP)
    this.sprite
      .setScale(scale)
      .setDepth(DEPTH.POKEMON)
      .setTint(getRegionTint(scene.mapName, preference("colorblindMode")))

    this.itemsContainer = new ItemsContainer(
      scene as GameScene,
      pokemon.items ?? new SetSchema(),
      this.sprite.width / 2 + 25,
      -35,
      this.id,
      playerId
    )

    const hasShadow = PokemonAnimations[pokemon.name]?.noShadow !== true
    if (hasShadow) {
      this.shadow = new GameObjects.Sprite(scene, 0, 5, textureIndex)
      this.shadow
        .setVisible(false)
        .setScale(2, 2)
        .setDepth(DEPTH.POKEMON_SHADOW)
      if (
        preference("colorblindMode") &&
        isEntity(pokemon) &&
        playerId !== scene.uid &&
        isGameScene(scene) &&
        scene.spectate === false
      ) {
        this.shadow.setTint(0xff0000).setTintMode(Phaser.TintModes.FILL)
      }
      this.add(this.shadow)
    }
    this.add(this.sprite)

    if (isEntity(pokemon)) {
      this.addStatusEffectsSprites(pokemon)
    } else {
      if (pokemon.items.has(Item.SHINY_STONE)) {
        this.addLight()
      }
    }
    if (pokemon.items.has(Item.BERSERK_GENE)) {
      this.addBerserkEffect()
    }
    if (pokemon.items.has(Item.AIR_BALLOON)) {
      this.addFloatingAnimation()
    }
    this.add(this.itemsContainer)

    if (!isEntity(pokemon) && pokemon.juggernautStat) {
      // JUGGERNAUT: show which stat this champion feed-copy grants
      this.addJuggernautStatIcon(scene, pokemon.juggernautStat)
    }

    if (!isEntity(pokemon) && pokemon.manifestationLocked) {
      this.addManifestationLockIcon(scene)
    }

    if (!isEntity(pokemon) && pokemon.wildCardLeader) {
      this.addBlessedHeroMark("wild-card-leader")
    }

    if (isEntity(pokemon)) {
      this.setLifeBar(pokemon, scene)
    } else {
      if (pokemon.dishes.size > 0) {
        this.updateDishes(schemaValues(pokemon.dishes))
      }
    }

    this.draggable =
      playerId === scene.uid &&
      !inBattle &&
      isGameScene(scene) &&
      scene.spectate === false
    this.setDepth(DEPTH.POKEMON)

    // prevents persisting details between game transitions
    if (isGameScene(this.scene) && this.scene.lastPokemonDetail) {
      this.scene.lastPokemonDetail.closeDetail()
      this.scene.lastPokemonDetail = null
    }

    this.lazyLoadAnimations(scene).then(() => {
      if (!this.sprite.scene) return
      this.sprite.setTexture(
        scene.textures.exists(this.pokemon.index) ? this.pokemon.index : "0000"
      )

      this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        this.animationLocked = false
        // go back to idle anim if no more animation in queue
        scene.animationManager?.animatePokemon(this, pokemon.action, this.flip)
      })

      scene.animationManager?.animatePokemon(this, pokemon.action, this.flip)
      this.shadow?.setVisible(true)
      if (!isEntity(pokemon) && pokemon.supercharged) {
        this.superchargeAnimation(scene, true, false)
      }
      if (!isEntity(pokemon) && pokemon.aura) {
        this.auraAnimation(scene, true, false)
      }
      if (pokemon.ignited) {
        this.igniteAnimation(scene, true, isEntity(pokemon))
      }
      if (!isEntity(pokemon) && pokemon.ignitionCooldown > 0) {
        this.setIgnitionCooldown(pokemon.ignitionCooldown)
      }
      if (
        !isEntity(pokemon) &&
        (pokemon.awakeningRock !== "" || pokemon.awakening !== Awakening.NONE)
      ) {
        this.setAwakening(
          pokemon.awakeningCharge,
          pokemon.awakeningRock,
          pokemon.awakening,
          getAwakeningSegments(scene, this.playerId)
        )
      }
      this.emit("loaded")
    })
  }

  get positionX(): number {
    return this.pokemon.positionX
  }

  get positionY(): number {
    return this.pokemon.positionY
  }

  get supportiveSoul(): boolean {
    return !isEntity(this.pokemon) && this.pokemon.supportiveSoul
  }

  get truffleCottagePet(): boolean {
    return !isEntity(this.pokemon) && this.pokemon.truffleCottagePet
  }

  get wildCardLeader(): boolean {
    return !isEntity(this.pokemon) && this.pokemon.wildCardLeader
  }

  get chosenOne(): boolean {
    return !isEntity(this.pokemon) && this.pokemon.chosenOne
  }

  lazyLoadAnimations(scene: GameScene | DebugScene): Promise<void> {
    return new Promise((resolve) => {
      const tint = getSpriteTint(this.pokemon.index, this.pokemon.shiny)
      const pokemonSpriteKey = `${this.pokemon.index}/${tint}`
      const loadAnimations = () => {
        scene.animationManager?.createPokemonAnimations(
          this.pokemon.index,
          tint
        )
        resolve()
      }

      let spriteCount = spriteCountPerPokemon.get(pokemonSpriteKey) ?? 0
      if (
        scene?.animationManager &&
        scene.textures.exists(this.pokemon.index) === false
      ) {
        loadCompressedAtlas(scene, this.pokemon.index).then(loadAnimations)
      } else if (spriteCount === 0 && scene?.animationManager) {
        loadAnimations()
      } else {
        if (scene?.load.isLoading()) {
          scene.load.once("complete", loadAnimations)
        } else {
          loadAnimations()
        }
      }
      spriteCount++

      spriteCountPerPokemon.set(pokemonSpriteKey, spriteCount)
    })
  }

  unloadAnimations(
    scene: GameScene | DebugScene | undefined,
    indexToUnload: string,
    tintToUnload: PokemonTint
  ) {
    const pokemonSpriteKey = `${indexToUnload}/${tintToUnload}`
    let spriteCount = spriteCountPerPokemon.get(pokemonSpriteKey) ?? 0
    spriteCount = min(0)(spriteCount - 1)
    if (spriteCount === 0 && scene?.animationManager) {
      scene.animationManager?.unloadPokemonAnimations(
        indexToUnload,
        tintToUnload
      )
    }
    spriteCountPerPokemon.set(pokemonSpriteKey, spriteCount)
  }

  updateTooltipPosition() {
    if (this.detail) {
      const pkmCenter = this.sprite.getCenter(undefined, true)
      const boundsScene = this.scene.cameras.main.worldView

      let x = +60
      let y = -175
      const tooltipWidth = this.detail.dom.clientWidth
      const tooltipHeight = this.detail.dom.clientHeight
      const showDetailsOnHover = preference("showDetailsOnHover")

      if (this.input && showDetailsOnHover) {
        x += this.input.localX
        y += this.input.localY
      }
      if (pkmCenter.x + x + tooltipWidth > boundsScene.right) {
        // show to the left instead
        x = -80 - tooltipWidth
        if (this.input && showDetailsOnHover) {
          x += this.input.localX
        }
      }

      const tooltipBottom = pkmCenter.y + y + tooltipHeight

      if (pkmCenter.y + y < boundsScene.top) {
        // exceeds the top edge of the camera, adjusts
        y = boundsScene.top - pkmCenter.y + 10
      } else if (tooltipBottom > boundsScene.bottom) {
        // exceeds the bottom edge of the camera, adjusts
        y -= tooltipBottom - boundsScene.bottom + 10
      }
      this.detail.setPosition(x, y)
    }
  }

  destroy(fromScene?: boolean | undefined): void {
    const g = <GameScene>this.scene
    this.awakeningGlowTween?.remove()
    this.awakeningGlowTween = undefined
    this.awakeningSurgeTimer?.remove()
    this.awakeningSurgeTimer = undefined
    this.removeAwakenedCrystalShell()
    this.kiAuraFlickerTimer?.remove()
    super.destroy(fromScene)
    this.closeDetail()
    this.unloadAnimations(
      g,
      this.pokemon.index,
      getSpriteTint(this.pokemon.index, this.pokemon.shiny)
    )
  }

  closeDetail() {
    if (this.detail) {
      this.detail.dom.remove()
      this.remove(this.detail, true)
      this.detail = null
    }
  }

  openDetail() {
    if (!isGameScene(this.scene)) return
    this.scene.closeTooltips()
    if (this.scene.lastPokemonDetail && this.scene.lastPokemonDetail !== this) {
      this.scene.lastPokemonDetail = null
    }

    const owner = this.scene.room?.state.players.get(this.playerId)
    const seasonPortraitId = this.pokemon.shiny
      ? undefined
      : getPkmWithCustom(this.pokemon.index, owner?.pokemonCustoms)
          .seasonPortraitId
    this.detail = new GamePokemonDetailDOMWrapper(
      this.scene,
      0,
      0,
      this.pokemon,
      this.inBattle ? "battle" : "team",
      this.playerId === this.scene.uid,
      undefined,
      undefined,
      seasonPortraitId
    )
    this.detail.setDepth(DEPTH.TOOLTIP).setOrigin(0, 0)
    this.updateTooltipPosition()
    this.detail.removeInteractive()
    this.add(this.detail)
    this.scene.lastPokemonDetail = this
  }

  onPointerDown(
    pointer: Phaser.Input.Pointer,
    event: Phaser.Types.Input.EventData
  ) {
    super.onPointerDown(pointer, event)
    if (
      this.shouldShowTooltip &&
      !preference("showDetailsOnHover") &&
      pointer.rightButtonDown() &&
      this.scene &&
      !this.detail
    ) {
      this.openDetail()
    } else {
      this.closeDetail()
    }
    if (pointer.leftButtonDown() && !this.inBattle) {
      this.emoteAnimation()
    }
  }

  onPointerUp(): void {
    super.onPointerUp()
    if (
      this.shouldShowTooltip &&
      preference("showDetailsOnHover") &&
      !this.detail
    ) {
      this.openDetail()
    }
  }

  onPointerOut(): void {
    super.onPointerOut()
    if (this.shouldShowTooltip && preference("showDetailsOnHover")) {
      this.closeDetail()
    }
  }

  onPointerOver(pointer: Phaser.Input.Pointer) {
    super.onPointerOver(pointer)

    if (
      preference("showDetailsOnHover") &&
      this.shouldShowTooltip &&
      this.detail == null &&
      !pointer.leftButtonDown() // we're dragging another pokemon
    ) {
      this.openDetail()
    }
  }

  // Yveltal turns into a ranged attacker once it has leaped
  get isRangedYveltal() {
    return (
      this.pokemon.name === Pkm.YVELTAL &&
      "range" in this.pokemon &&
      this.pokemon.range > 1
    )
  }

  attackAnimation(
    targetX: number,
    targetY: number,
    delayBeforeShoot: number,
    travelTime: number,
    onComplete?: () => void
  ) {
    let attackSprite = this.isRangedYveltal
      ? AttackSprite.DARK_RANGE
      : this.attackSprite
    const isRange = attackSprite.endsWith("/range")
    const startX = isRange ? this.positionX : targetX
    const startY = isRange ? this.positionY : targetY
    const LATENCY_COMPENSATION = 20
    let tint = 0xffffff

    if (startX != null && startY != null) {
      const coordinates = transformEntityCoordinates(startX, startY, this.flip)
      let scale = AttackSpriteScale[attackSprite]

      if (attackSprite === AttackSprite.DRAGON_GREEN_RANGE) {
        attackSprite = AttackSprite.DRAGON_RANGE
        scale = [1.5, 1.5]
        tint = 0x80ff60
      }

      const projectile = this.scene.add.sprite(
        coordinates[0],
        coordinates[1] - 10,
        "attacks",
        `${attackSprite}/000.png`
      )

      projectile
        .setScale(scale[0], scale[1])
        .setTint(tint)
        .setDepth(DEPTH.PROJECTILE)
        .setVisible(false)

      if (!isRange) {
        projectile.anims.play({
          key: attackSprite,
          showOnStart: true,
          delay: delayBeforeShoot - LATENCY_COMPENSATION
        })
        projectile.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
          projectile.destroy()
        )
        onComplete?.()
      } else {
        projectile.anims.play({ key: attackSprite })
        const coordinatesTarget = transformEntityCoordinates(
          targetX,
          targetY,
          this.flip
        )

        /*logger.debug(
          `Shooting a projectile to (${this.targetX},${this.targetY}) travel time ${travelTime}ms delay ${delayBeforeShoot}ms`
        )*/
        this.scene.tweens.add({
          targets: projectile,
          x: coordinatesTarget[0] + randomBetween(-5, 5),
          y: coordinatesTarget[1] + randomBetween(-5, 5),
          ease: "Linear",
          duration: min(250)(travelTime),
          delay: delayBeforeShoot - LATENCY_COMPENSATION,
          onComplete: () => {
            projectile.destroy()
            onComplete?.()
          },
          onStop: () => projectile.destroy(),
          onStart: () => projectile.setVisible(true)
        })
      }
    }
  }

  deathAnimation() {
    if (this.lifebar) {
      this.lifebar.setHp(0)
    }

    this.scene.add.tween({
      targets: [this],
      ease: "Linear",
      duration: 1500,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      onComplete: () => {
        this.destroy()
      }
    })

    if (this.troopers) {
      this.troopers.forEach((trooper, i) => {
        // all troopers run away when leader dies
        trooper.addFlinch()
        trooper.orientation = OrientationArray[(i + 6) % 8]
        const [dx, dy] = OrientationVector[(i + 5) % 8]
        const endX = trooper.x + 1000 * dx
        const endY = trooper.y + 1000 * dy

        this.scene.tweens.add({
          targets: trooper,
          x: endX,
          y: endY,
          ease: "Linear",
          duration: 5000,
          delay: 500,
          onStart: () => {
            trooper.animationLocked = false
            this.scene.animationManager?.animatePokemon(
              trooper,
              PokemonActionState.WALK,
              false
            )
          },
          onComplete: () => {
            trooper.destroy()
          }
        })
      })
    }
  }

  resurrectAnimation() {
    if (this.lifebar) {
      this.lifebar.setHp(0)
    }

    const resurrectAnim = this.scene.add.sprite(0, -10, "RESURRECT", "000")
    resurrectAnim.setDepth(DEPTH.BOOST_FRONT)
    resurrectAnim.setScale(2, 2)
    resurrectAnim.anims.play("RESURRECT")
    resurrectAnim.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      resurrectAnim.destroy()
    })

    this.add(resurrectAnim)
  }

  displayAnimation(anim: string, args: Partial<AbilityAnimationArgs> = {}) {
    const scene = this.scene as GameScene | undefined
    if (!scene?.textures) return null
    const isOnTideGuardianChair =
      !this.inBattle &&
      this.positionY === 0 &&
      this.positionX === TIDE_GUARDIAN_SLOT_X

    return displayAbility({
      scene,
      pokemonsOnBoard: [],
      ability: anim,
      orientation: this.orientation,
      positionX: this.positionX,
      positionY: !this.inBattle
        ? this.positionY - 1
        : "team" in this.pokemon && this.pokemon.team === Team.RED_TEAM
          ? 4 - this.positionY
          : this.positionY,
      targetX: this.targetX ?? -1,
      targetY: this.targetY ?? -1,
      flip: this.flip,
      ap: this.pokemon.ap,
      // a bench effect sits half a cell above the unit, as on any bench slot
      casterWorldPosition: isOnTideGuardianChair
        ? [this.x, this.y - CELL_HEIGHT / 2]
        : undefined,
      ...args
    })
  }

  fishingAnimation() {
    this.displayAnimation("FISHING")
    const g = <GameScene>this.scene
    g.animationManager?.animatePokemon(this, PokemonActionState.HOP, this.flip)
    this.sprite.once(Phaser.Animations.Events.ANIMATION_REPEAT, () => {
      const g = <GameScene>this.scene
      g.animationManager?.animatePokemon(
        this,
        PokemonActionState.IDLE,
        this.flip
      )
    })
  }

  blossomAnimation() {
    const scene = <GameScene>this.scene
    const flowerPot = FlowerPots.find((pot) =>
      FlowerMonByPot[pot].includes(PkmByIndex[this.pokemon.index])
    )
    if (flowerPot) {
      scene.board?.flowerPokemonsInPots
        .find((p) => p.pokemon.index === this.pokemon.index)
        ?.destroy()
      const positions =
        "team" in this.pokemon && this.pokemon.team === Team.RED_TEAM
          ? this.flip
            ? FLOWER_POTS_POSITIONS_BLUE
            : FLOWER_POTS_POSITIONS_RED
          : this.flip
            ? FLOWER_POTS_POSITIONS_RED
            : FLOWER_POTS_POSITIONS_BLUE
      const [startX, startY] = positions[FlowerPots.indexOf(flowerPot)]
      addAbilitySprite(scene, Ability.PETAL_BLIZZARD, 0, [startX, startY - 24])
      this.moveManager.setEnable(false)
      this.setPosition(startX, startY)
      const [x, y] = transformEntityCoordinates(
        this.positionX,
        this.positionY,
        this.flip
      )

      scene.animationManager?.animatePokemon(
        this,
        PokemonActionState.HOP,
        this.flip,
        false
      )
      scene.tweens.add({
        targets: this,
        x,
        y,
        duration: 1000,
        onComplete: () => {
          this.moveManager.setEnable(true)
        }
      })
    }
  }

  nestAnimation(inBattle: boolean) {
    const scene = <GameScene>this.scene
    let nest: PokemonSprite | undefined
    if (scene.battle && inBattle) {
      nest = [...scene.battle.pokemonSprites.values()].find(
        (p) => p.name === Pkm.BUG_NEST
      )
    } else if (scene.board && !inBattle) {
      nest = [...scene.board.pokemons.values()].find(
        (p) => p.name === Pkm.BUG_NEST
      )
    }
    if (nest) {
      this.moveManager.setEnable(false)

      const [x, y] = inBattle
        ? transformEntityCoordinates(this.positionX, this.positionY, this.flip)
        : transformBoardCoordinates(this.positionX, this.positionY)

      this.setScale(0.2)
      this.setPosition(nest.x, nest.y)

      scene.animationManager?.animatePokemon(
        this,
        PokemonActionState.HOP,
        this.flip,
        false
      )
      scene.tweens.add({
        targets: this,
        x,
        y,
        duration: 1000,
        scale: 1,
        onComplete: () => {
          this.moveManager.setEnable(true)
        }
      })
    }
  }

  emoteAnimation() {
    const g = this.scene as GameScene | undefined
    if (!g?.animationManager) return
    g.animationManager.animatePokemon(
      this,
      PokemonActionState.EMOTE,
      this.flip,
      false
    )
  }

  evolutionAnimation() {
    this.displayAnimation("EVOLUTION")
    this.emoteAnimation()
  }

  megaEvolutionAnimation(originalLook?: OriginalLook | null) {
    playMegaEvolutionAnimation(this, originalLook)
  }

  spawnAnimation() {
    this.displayAnimation("SPAWN")
    this.emoteAnimation()
  }

  // the outgoing form flies home to the top right and this one comes back
  // from there, landing on the cell
  swapInByFlightAnimation(outgoingLook: OriginalLook | null) {
    const animationManager = (this.scene as GameScene).animationManager
    if (REDUCED_MOTION || !animationManager) {
      this.spawnAnimation()
      return
    }
    if (outgoingLook) this.flyAwayLook(outgoingLook)
    const cellX = this.x
    const cellY = this.y
    this.draggable = false
    this.setPosition(cellX + SWAP_FLIGHT_DISTANCE, cellY - SWAP_FLIGHT_DISTANCE)
    this.alpha = 0
    this.orientation = Orientation.DOWNLEFT
    const flap = () => {
      if (this.sprite.texture.key === "loading_pokeball") return
      const tint = getSpriteTint(this.pokemon.index, this.pokemon.shiny)
      playFlightLoop(
        this.sprite,
        this.pokemon.index,
        `${tint}/`,
        Orientation.DOWNLEFT
      )
    }
    flap()
    // a fresh sprite loads its frames a moment later and then plays its idle
    this.once("loaded", flap)
    // no start delay: the board's reconciliation pass snaps any sprite that
    // is not tweening back onto its cell 250 ms after it is added
    this.scene.tweens.add({
      targets: this,
      x: cellX,
      y: cellY,
      alpha: 1,
      ease: "Sine.easeOut",
      duration: SWAP_FLIGHT_IN_MS,
      onComplete: () => {
        if (!this.scene) return
        this.off("loaded", flap)
        this.draggable = true
        this.orientation = Orientation.DOWNLEFT
        animationManager.animatePokemon(this, PokemonActionState.IDLE, false)
      }
    })
  }

  flyAwayLook(look: OriginalLook) {
    if (!this.scene.textures.exists(look.textureKey)) return
    const outgoing = this.scene.add
      .sprite(this.x, this.y, look.textureKey, look.frameName)
      .setScale(look.scaleX, look.scaleY)
      .setFlipX(false)
      .setDepth(DEPTH.POKEMON)
    // its shared animations are unloaded with its sprite, so the flight is
    // rebuilt from the frames its texture still holds
    const [tint] = String(look.frameName).split("/")
    playFlightLoop(outgoing, look.textureKey, `${tint}/`, Orientation.UPRIGHT)
    this.scene.tweens.add({
      targets: outgoing,
      x: this.x + SWAP_FLIGHT_DISTANCE,
      y: this.y - SWAP_FLIGHT_DISTANCE,
      alpha: 0,
      ease: "Sine.easeIn",
      duration: SWAP_FLIGHT_OUT_MS,
      onComplete: () => outgoing.destroy()
    })
  }

  hatchAnimation() {
    this.displayAnimation("HATCH")
    const g = this.scene as GameScene | undefined
    g?.animationManager?.animatePokemon(
      this,
      PokemonActionState.EMOTE,
      this.flip,
      false
    )
  }

  cookAnimation(dishes: Item[]) {
    this.emoteAnimation()
    dishes.forEach((item, i) => {
      const shinyEffect = this.scene.add.sprite(this.x, this.y, "shine")
      shinyEffect.setScale(2).setDepth(DEPTH.ITEM_FOUND)
      shinyEffect.play("shine")
      const itemSprite = this.scene.add.sprite(
        this.x,
        this.y,
        "item",
        item + ".png"
      )
      itemSprite.setScale(0.5).setDepth(DEPTH.ITEM_FOUND)
      this.scene.tweens.add({
        targets: [itemSprite, shinyEffect],
        ease: Phaser.Math.Easing.Quadratic.Out,
        duration: 1000,
        y: this.y - 70,
        x: this.x + (i - (dishes.length - 1) / 2) * 70,
        onComplete: () => {
          setTimeout(() => {
            itemSprite.destroy()
            shinyEffect.destroy()
          }, 1000)
        }
      })
    })
  }

  // parts are children of this container, so they travel with a unit on the move
  mountainEggFeastAnimation(dishes: Item[]) {
    const eggY = -60
    const egg = this.scene.add
      .sprite(0, -20, "item", Item.NUTRITIOUS_EGG + ".png")
      .setScale(0.3)
      .setAlpha(0)
    this.add(egg)
    this.scene.tweens.add({
      targets: egg,
      y: eggY,
      scale: 0.55,
      alpha: 1,
      duration: 600,
      ease: "Sine.easeOut",
      onComplete: () => this.shakeMountainEgg(egg, eggY, dishes)
    })
  }

  // one continuous wobble that swells and settles, so it never snaps back to 0
  shakeMountainEgg(egg: GameObjects.Sprite, eggY: number, dishes: Item[]) {
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 800,
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        egg.angle =
          Math.sin(progress * Math.PI * 4) * 10 * Math.sin(progress * Math.PI)
      },
      onComplete: () => {
        if (!this.active) return egg.destroy()
        this.scene.tweens.add({
          targets: egg,
          scale: 0.75,
          alpha: 0,
          duration: 250,
          ease: "Sine.easeOut",
          onComplete: () => egg.destroy()
        })
        const burst = this.scene.add.sprite(0, eggY, "shine").setScale(1.8)
        this.add(burst)
        burst.play({ key: "shine", repeat: 0 })
        burst.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
          burst.destroy()
        )
        dishes.forEach((dish, i) =>
          this.serveMountainEggDish(dish, i, dishes.length, eggY)
        )
      }
    })
  }

  serveMountainEggDish(dish: Item, index: number, count: number, fromY: number) {
    const spread = (index - (count - 1) / 2) * 50
    const hoverY = fromY - 20 + Math.abs(spread) * 0.3
    const dishSprite = this.scene.add
      .sprite(0, fromY, "item", dish + ".png")
      .setScale(0.25)
      .setAlpha(0)
    this.add(dishSprite)
    this.scene.tweens.chain({
      targets: dishSprite,
      tweens: [
        {
          x: spread,
          y: hoverY,
          scale: 0.4,
          alpha: 1,
          duration: 500,
          delay: index * 120,
          ease: "Sine.easeOut"
        },
        {
          x: 0,
          y: 0,
          scale: 0.1,
          alpha: 0,
          duration: 400,
          delay: 500,
          ease: "Sine.easeIn"
        }
      ],
      onComplete: () => {
        dishSprite.destroy()
        if (index === count - 1 && this.active) this.emoteAnimation()
      }
    })
  }

  motherYarnWovenAnimation(component: Item, wovenItem: Item) {
    const knitY = -60
    const knittingSprites = [
      { item: component, side: -1 },
      { item: Item.SILK_SCARF, side: 1 }
    ].map(({ item, side }) => {
      const sprite = this.scene.add
        .sprite(side * 40, knitY, "item", item + ".png")
        .setScale(0.35)
        .setAlpha(0)
      this.add(sprite)
      this.scene.tweens.chain({
        targets: sprite,
        tweens: [
          { alpha: 1, duration: 300, ease: "Sine.easeOut" },
          { x: 0, duration: 450, ease: "Sine.easeInOut" }
        ]
      })
      return sprite
    })

    this.scene.time.delayedCall(750, () => {
      knittingSprites.forEach((sprite) => sprite.destroy())
      if (!this.active) return
      const burst = this.scene.add.sprite(0, knitY, "shine").setScale(1.5)
      this.add(burst)
      burst.play({ key: "shine", repeat: 0 })
      burst.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
        burst.destroy()
      )
      const woven = this.scene.add
        .sprite(0, knitY, "item", wovenItem + ".png")
        .setScale(0.35)
      this.add(woven)
      this.scene.tweens.chain({
        targets: woven,
        tweens: [
          { scale: 0.5, duration: 350, ease: "Sine.easeOut" },
          {
            y: 0,
            scale: 0.1,
            alpha: 0,
            duration: 400,
            delay: 500,
            ease: "Sine.easeIn"
          }
        ],
        onComplete: () => {
          woven.destroy()
          if (this.active) this.emoteAnimation()
        }
      })
    })
  }

  digAnimation(buriedItem: Item | null) {
    this.orientation = Orientation.UP
    const g = <GameScene>this.scene
    g.animationManager?.animatePokemon(
      this,
      PokemonActionState.WALK,
      false,
      true
    )
    this.displayAnimation("DIG")
    setTimeout(() => {
      this.orientation = Orientation.DOWNLEFT
      this.animationLocked = false
      g.animationManager?.animatePokemon(this, PokemonActionState.IDLE, false)
      if (buriedItem) {
        this.emoteAnimation()
        const shinyEffect = this.scene.add.sprite(this.x, this.y, "shine")
        shinyEffect.setScale(2).setDepth(DEPTH.ITEM_FOUND)
        shinyEffect.play("shine")
        const itemSprite = this.scene.add.sprite(
          this.x,
          this.y,
          "item",
          buriedItem + ".png"
        )
        itemSprite.setScale(0.5).setDepth(DEPTH.ITEM_FOUND)

        this.scene.tweens.add({
          targets: [itemSprite, shinyEffect],
          ease: Phaser.Math.Easing.Quadratic.Out,
          duration: 1000,
          y: this.y - 70,
          x: this.x,
          onComplete: () => {
            setTimeout(() => {
              itemSprite.destroy()
              shinyEffect.destroy()
              if (buriedItem === Item.COIN) {
                g.displayMoneyGain(this.x, this.y - 70, 1)
              } else if (buriedItem === Item.NUGGET) {
                g.displayMoneyGain(this.x, this.y - 70, 3)
              } else if (buriedItem === Item.BIG_NUGGET) {
                g.displayMoneyGain(this.x, this.y - 70, 10)
              }
            }, 1000)
          }
        })
      }
    }, 1000)
  }

  superchargeAnimation(
    scene: GameScene | DebugScene,
    alreadyActive: boolean,
    onEntity: boolean
  ) {
    this.addElectricField()
    this.sprite.enableFilters()
    this.sprite.filters?.internal.addGlow(0xffff00, 4, 0, 0.1)
    this.emoteAnimation()
    if (!alreadyActive) {
      if (!preference("disableCameraShake")) scene.cameras.main.flash(250)
      this.displayAnimation(Ability.THUNDER_SHOCK, {
        targetX: this.positionX,
        targetY: onEntity ? this.positionY : this.positionY - 1
      })
    }
  }

  // swells in, beats slowly, fades out, then the glow is removed so it never lingers
  royalAuraAnimation(duration: number) {
    this.sprite.enableFilters()
    const glow = this.sprite.filters?.internal.addGlow(ROYAL_AURA_COLOR, 0, 0, 0.2)
    if (!glow) return
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0
        const envelope = Math.sin(progress * Math.PI)
        const heartbeat = 1 + 0.35 * Math.sin(progress * Math.PI * 6)
        glow.outerStrength = ROYAL_AURA_STRENGTH * envelope * heartbeat
      },
      onComplete: () => this.sprite.filters?.internal.remove(glow)
    })
  }

  auraAnimation(
    scene: GameScene | DebugScene,
    alreadyActive: boolean,
    onEntity: boolean
  ) {
    this.sprite.enableFilters()
    this.sprite.filters?.internal.addGlow(0x00bfff, 12, 0, 0.2)
    this.emoteAnimation()
  }

  igniteAnimation(
    scene: GameScene | DebugScene,
    alreadyActive: boolean,
    onEntity: boolean
  ) {
    this.addIgniteFlame()
    if (!alreadyActive) {
      this.displayAnimation(this.ignitionAnimations().burst, {
        targetX: this.positionX,
        targetY: onEntity ? this.positionY : this.positionY - 1
      })
      this.emoteAnimation()
    }
  }

  /* a soul catching fire: a column wide enough to engulf the pokemon from both
     sides, with a couple of faint flames drawn in front so it stands inside it */
  addIgniteFlame() {
    if (this.igniteFlames.length > 0) return
    const { flame: flameAnimation } = this.ignitionAnimations()
    const size = IGNITE_FLAME_SIZE
    const layers: IgniteFlameLayer[] = [
      { x: 0, w: 0.8, h: 2.1, delay: 0, alpha: 0.9 },
      { x: -3.2, w: 0.45, h: 1.5, delay: 210, alpha: 0.9 },
      { x: 3.1, w: 0.42, h: 1.65, delay: 390, alpha: 0.9 },
      { x: 0, w: 0.3, h: 1.35, delay: 120, alpha: 0.6, add: true }
    ]
    const addFlame = ({ x, w, h, delay, alpha, add }: IgniteFlameLayer) => {
      const flame = this.scene.add
        .sprite(
          x * size + IGNITE_FLAME_X_OFFSET,
          IGNITE_FLAME_GROUND_Y,
          "abilities",
          `${flameAnimation}/000.png`
        )
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        .setScale(w * size, h * size)
        .setAlpha(alpha)
      if (add) flame.setBlendMode(Phaser.BlendModes.ADD)
      flame.anims.play({
        key: flameAnimation,
        repeat: -1,
        delay,
        frameRate: randomBetween(11, 18)
      })
      this.add(flame)
      this.igniteFlames.push(flame)
    }
    layers.forEach(addFlame)
    this.bringToTop(this.sprite)
    this.addIgniteSparks()
  }

  ignitionAnimations(): IgnitionAnimations {
    const { ignitionShard } = this.pokemon
    return (
      (ignitionShard && IGNITION_ANIMATIONS_BY_SHARD[ignitionShard]) ||
      DEFAULT_IGNITION_ANIMATIONS
    )
  }

  addIgniteSparks() {
    const { sparks: sparksAnimation } = this.ignitionAnimations()
    IGNITE_SPARKS_PHASES.forEach((delay) => {
      const sparks = this.scene.add
        .sprite(
          IGNITE_FLAME_X_OFFSET + IGNITE_SPARKS_X_OFFSET,
          IGNITE_FLAME_GROUND_Y - IGNITE_SPARKS_Y_OFFSET,
          "abilities",
          `${sparksAnimation}/000.png`
        )
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        .setScale(IGNITE_SPARKS_SCALE)
        .setAlpha(0)
      sparks.anims.play({
        key: sparksAnimation,
        repeat: -1,
        delay,
        frameRate: IGNITE_SPARKS_FRAME_RATE
      })
      this.scene.tweens.add({
        targets: sparks,
        alpha: { from: 0, to: IGNITE_SPARKS_ALPHA },
        duration: IGNITE_SPARKS_FADE,
        hold: IGNITE_SPARKS_LOOP_DURATION - IGNITE_SPARKS_FADE * 2,
        yoyo: true,
        repeat: -1,
        delay
      })
      this.add(sparks)
      this.igniteFlames.push(sparks)
    })
  }

  removeIgniteFlame() {
    this.igniteFlames.forEach((flame) => {
      this.scene.tweens.killTweensOf(flame)
      this.remove(flame, true)
    })
    this.igniteFlames = []
  }

  get hasGuildBountyAura(): boolean {
    return this.kiAuraPaletteName !== "FIGHTING"
  }

  // the same cloak as the FIGHTING aura, which it recolors for the whole fight
  setGuildBountyAura(bounty: GuildBounty | "") {
    this.kiAuraPaletteName =
      bounty in KI_AURA_PALETTES ? (bounty as KiAuraPaletteName) : "FIGHTING"
    this.updateKiAura(this.kiAuraCharge)
    this.syncKiAuraCloak()
  }

  updateKiAura(throwCharge: number) {
    const hasThrown = throwCharge < this.kiAuraCharge
    this.kiAuraCharge = throwCharge
    if (hasThrown && !this.hasGuildBountyAura) {
      this.releaseKiAura()
      return
    }
    const progress = throwCharge / FIGHTING_BLOCKS_PER_THROW
    const chargePhase = KI_AURA_CLOAK_PHASES.filter(
      (p) => progress >= p.from
    ).length
    const phase = this.hasGuildBountyAura
      ? Math.max(GUILD_BOUNTY_AURA_PHASE, chargePhase)
      : chargePhase
    if (phase === this.kiAuraPhase) return
    const wasShown = this.kiAuraPhase > 0
    this.kiAuraPhase = phase
    if (phase > 0) this.kiAuraDrawnPhase = phase
    if (wasShown && phase > 0) this.syncKiAuraCloak()
    else this.showKiAuraFlames(phase > 0)
  }

  releaseKiAura() {
    if (this.kiAuraPhase === 0) return
    this.kiAuraPhase = 0
    this.releaseKiAuraFlames()
  }

  // the cloak grows up from the ground and sinks back into it, never fades
  showKiAuraFlames(visible: boolean) {
    if (visible && !this.kiAuraFlames) this.createKiAuraFlames()
    const flames = this.kiAuraFlames
    if (!flames) return
    this.scene.tweens.killTweensOf(flames)
    flames.setScale(1, visible ? 0 : flames.scaleY).setVisible(true)
    this.syncKiAuraCloak()
    this.scene.tweens.add({
      targets: flames,
      scaleY: visible ? 1 : 0,
      duration: KI_AURA_SHOW_DURATION,
      ease: "sine.out",
      onComplete: () => flames.setVisible(visible)
    })
  }

  createKiAuraFlames() {
    this.kiAuraCloak = this.scene.add.image(0, 0, "__DEFAULT")
    this.kiAuraFlames = this.scene.add.container(0, KI_AURA_FLAMES_GROUND_Y, [
      this.kiAuraCloak
    ])
    this.addAt(this.kiAuraFlames, 0)
    this.kiAuraFlickerTimer = this.scene.time.addEvent({
      delay: KI_AURA_FLAMES_FRAME_DURATION,
      loop: true,
      callback: () => {
        this.kiAuraFlickerTimer!.timeScale =
          this.kiAuraDrawnPhase === KI_AURA_CLOAK_PHASES.length
            ? KI_AURA_FLAMES_FRAME_DURATION / KI_AURA_CHARGED_FRAME_DURATION
            : 1
        if (!REDUCED_MOTION) {
          this.kiAuraCloakWobble =
            (this.kiAuraCloakWobble + 1) % KI_AURA_FLAMES_FRAMES
        }
        this.syncKiAuraCloak()
      }
    })
    this.sprite.on(
      Phaser.Animations.Events.ANIMATION_UPDATE,
      this.syncKiAuraCloak
    )
    this.sprite.on(
      Phaser.Animations.Events.ANIMATION_START,
      this.syncKiAuraCloak
    )
  }

  // the cloak is grown from the frame the unit shows, so it wraps its body
  syncKiAuraCloak = () => {
    const cloak = this.kiAuraCloak
    if (!cloak || !this.kiAuraFlames?.visible) return
    const frame = this.sprite.frame
    const texture = getKiAuraCloakTexture(
      this.scene,
      frame,
      this.kiAuraCloakWobble,
      this.kiAuraDrawnPhase,
      this.kiAuraPaletteName
    )
    if (!texture) {
      cloak.setVisible(false)
      return
    }
    cloak
      .setTexture(texture)
      .setVisible(this.sprite.visible && this.sprite.alpha > 0)
      .setDisplayOrigin(
        KI_AURA_CLOAK_SIDE_PADDING + this.sprite.originX * frame.realWidth,
        KI_AURA_CLOAK_TOP_PADDING + this.sprite.originY * frame.realHeight
      )
      .setPosition(this.sprite.x, this.sprite.y - KI_AURA_FLAMES_GROUND_Y)
      .setScale(this.sprite.scaleX, this.sprite.scaleY)
      .setFlipX(this.sprite.flipX)
  }

  // the ki bursts out: the cloak shoots up into a thin column and vanishes
  releaseKiAuraFlames() {
    const flames = this.kiAuraFlames
    if (!flames) return
    this.scene.tweens.killTweensOf(flames)
    this.scene.tweens.add({
      targets: flames,
      scaleX: 0,
      scaleY: KI_AURA_RELEASE_STRETCH,
      duration: KI_AURA_RELEASE_DURATION,
      ease: "quad.in",
      onComplete: () => flames.setScale(1).setVisible(false)
    })
  }

  displayCrystal(
    baseKey: "CRYSTALLISE" | "CRYSTALLISE_SHATTER",
    stone: string | undefined
  ) {
    const scene = this.scene as GameScene | undefined
    if (!scene?.textures || !stone) return
    displayCrystallisation(scene, this, baseKey, stone)
  }

  crystalliseAnimation(withEmote = false) {
    this.displayCrystal(
      "CRYSTALLISE",
      "awakeningRock" in this.pokemon ? this.pokemon.awakeningRock : undefined
    )
    if (withEmote) this.emoteIfIdle()
  }

  crystalliseShatterAnimation() {
    this.displayCrystal(
      "CRYSTALLISE_SHATTER",
      "awakening" in this.pokemon ? this.pokemon.awakening : undefined
    )
    this.emoteIfIdle()  
  }
  emoteIfIdle() {
    if (
      this.action === PokemonActionState.IDLE && 
      !this.animationLocked
    ){ 
      this.emoteAnimation()
    }
  }

  static readonly CRYSTALLISE_COLOR = 0xd694de

  // GEM_HARVEST shortens crystallisation, so the bar has one segment less
  setAwakening(
    charge: number,
    rock: string,
    awakening: string,
    segments = 3
  ) {
    // a Crystal Guardian Onix charges a new rock while already awakened, and
    // the charging bar takes priority over the awakened look until it completes
    const awakened = awakening !== Awakening.NONE && rock === ""
    if (awakened) {
      this.removeAwakeningCharge()
      this.applyAwakenedCrystalShell(awakening as Item)
      this.showAwakeningGlow(0xffffff, 2, 0.4)
      return
    }
    if (rock === "") {
      this.awakeningGlowTween?.remove()
      this.awakeningGlowTween = undefined
      if (this.awakeningGlow) this.awakeningGlow.outerStrength = 0
      this.removeAwakeningCharge()
      this.removeAwakenedCrystalShell()
      return
    }
    this.removeAwakenedCrystalShell()
    const level = Math.max(0, Math.min(segments, charge))
    const tones =
      AWAKENING_FRAME_TONES[rock as keyof typeof AWAKENING_FRAME_TONES]
    const [, , glowTone, brightTone] = tones ?? []
    const color = glowTone
      ? parseInt(glowTone.slice(1), 16)
      : PokemonSprite.CRYSTALLISE_COLOR
    // a near black fill is invisible on the bar's dark background
    const barColor =
      rock === Item.BLACK_AUGURITE && brightTone
        ? parseInt(brightTone.slice(1), 16)
        : color

    /* glow scaled by progress rather than raw charge, so a shorter
       crystallisation still peaks just as bright */
    const outerStrength = 1 + (level / segments) * 4 // 1 → 5
    const scale = 0.15
    this.showAwakeningGlow(color, outerStrength, scale)

    // Weather rock to the left of the charge bar, below the Pokémon
    const rockX = -46
    const rockY = 37
    const rockScale = 0.32
    if (!this.awakeningCrystal) {
      this.awakeningCrystal = this.scene.add
        .sprite(rockX, rockY, "item", `${rock}.png`)
        .setScale(rockScale)
      this.add(this.awakeningCrystal)
      this.bringToTop(this.awakeningCrystal)
      this.startAwakeningRockAnim(rockScale)
    }
    this.drawAwakeningBar(level, barColor, segments)
  }

  showAwakeningGlow(color: number, outerStrength: number, scale: number) {
    this.sprite.enableFilters()
    if (!this.awakeningGlow) {
      this.awakeningGlow =
        this.sprite.filters?.internal.addGlow(color, outerStrength, 0, scale) ??
        undefined
    } else {
      this.awakeningGlow.color = color
      this.awakeningGlow.outerStrength = outerStrength
      this.awakeningGlow.scale = scale
    }
    const crownGlow = this.awakenedCrystalCrownGlow
    if (crownGlow) {
      crownGlow.color = color
      crownGlow.outerStrength = outerStrength
      crownGlow.scale = scale
    }

    // Dynamic aura: pulse + shimmer of Pokémon and its crown
    this.awakeningGlowTween?.remove()
    if (this.awakeningGlow) {
      const glows = crownGlow
        ? [this.awakeningGlow, crownGlow]
        : [this.awakeningGlow]
      const base = Phaser.Display.Color.IntegerToColor(color)
      const light = Phaser.Display.Color.IntegerToColor(
        Phaser.Display.Color.GetColor(
          Math.round(base.red + (255 - base.red) * 0.2),
          Math.round(base.green + (255 - base.green) * 0.2),
          Math.round(base.blue + (255 - base.blue) * 0.2)
        )
      )
      this.awakeningGlowTween = this.scene.tweens.addCounter({
        from: 0,
        to: 100,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
        onUpdate: (tween) => {
          const t = tween.getValue(0) ?? 0
          const f = t / 100
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(
            base,
            light,
            100,
            t
          )
          glows.forEach((glow) => {
            // the crystal's body glow would wash out the bounty's aura
            const isHiddenByAura =
              this.hasGuildBountyAura && glow === this.awakeningGlow
            glow.color = Phaser.Display.Color.GetColor(c.r, c.g, c.b)
            glow.outerStrength = isHiddenByAura ? 0 : outerStrength + f * 2
            glow.scale = scale + f * 0.06
          })
        }
      })
    }
  }

  // drawn from userweak666's normal type Terastal sprite, lit from top left:
  // k outline, W white, y g o metal, w b s d gem tones recolored per rock
  static readonly AWAKENED_CROWN_PIXELS = [
    ".....ssssssssssss.....",
    "....ssWWwwkkwwwwss....",
    "..kkswWwwkWgkwwwwskk..",
    ".kWgkWwbskygksdbbkgok.",
    "kyggkwbbskygksdddkggok",
    "kygkwbbsbkygkbsdddkgok",
    "kygkwbsbbkygkbbsddkgok",
    "kyggkwsbbkygkbbsdkggok",
    ".kygkwsbbkygkbbsdkgok.",
    "..kygkwsbkygkbsdkgok..",
    "...kygkbskygksdkgok...",
    "...kygkbskygksdkgok...",
    "....kygkskygkskgok....",
    "....kyggkkygkkggok....",
    ".....kkwbkygkddkk.....",
    ".....kyggggggggok.....",
    "......kkooooookk......",
    "........kkkkkk........"
  ]

  static readonly AWAKENED_CROWN_FIXED_COLORS: Record<string, number> = {
    k: 0x181010,
    W: 0xffffff
  }

  static readonly AWAKENED_CROWN_GOLD = {
    y: 0xf8c848,
    g: 0xc5a620,
    o: 0x956900
  }
  static readonly AWAKENED_CROWN_SILVER = {
    y: 0xe0e9e6,
    g: 0xb1bfc4,
    o: 0x698084
  }

  // warm gems sit in a gold frame, cool gems in a silver one
  static awakenedCrownMetal(gemColor: number) {
    const { red, blue } = Phaser.Display.Color.IntegerToColor(gemColor)
    return red > blue
      ? PokemonSprite.AWAKENED_CROWN_GOLD
      : PokemonSprite.AWAKENED_CROWN_SILVER
  }

  // the crown floats this many sprite pixels above the unit, like a Terastal
  // jewel, so horns and ears never decide whether it sits or hovers
  static readonly AWAKENED_CROWN_HOVER_PIXELS = 2

  // how much of the crystal recolor replaces the unit's own colors: eyes and
  // markings still show through, as on a Terastallized Pokemon
  static readonly AWAKENED_CRYSTAL_BODY_MIX = 0.4

  // lifts mid tones to the gem color itself: grey rock bodies would
  // otherwise come out as a muddy dark shade of it
  static readonly AWAKENED_CRYSTAL_BODY_GAIN = 1.6

  static readonly AWAKENED_CRYSTAL_STAR_DELAY_MS = 300
  static readonly AWAKENED_CRYSTAL_STAR_MAX_ALIVE = 6
  static readonly AWAKENED_CRYSTAL_SHIMMER_PERIOD_MS = 3000

  // a twinkle shrinking from a sparkle to a dot as it rises: W white core,
  // L light tone, D the dark gem edge
  static readonly AWAKENED_CRYSTAL_SPARKLE_FRAMES = [
    [
      "...D...",
      "..DLD..",
      ".DDWDD.",
      "DLWWWLD",
      ".DDWDD.",
      "..DLD..",
      "...D..."
    ],
    [
      ".......",
      "...D...",
      "..DLD..",
      ".DLWLD.",
      "..DLD..",
      "...D...",
      "......."
    ],
    [
      ".......",
      ".......",
      "...D...",
      "..DWD..",
      "...D...",
      ".......",
      "......."
    ]
  ]
  static readonly AWAKENED_CRYSTAL_SPARKLE_FRAME_MS = [600, 300, 300]

  static readonly AWAKENED_CROWN_BOB_DELAY_MS = 1400

  // the glow filter draws only inside its object's bounds, so the crown
  // texture keeps a transparent margin for its aura
  static readonly AWAKENED_CROWN_GLOW_MARGIN = 8

  static awakenedCrystalTones(awakening: Item) {
    const stoneTone =
      AWAKENING_FRAME_TONES[
        awakening as string as keyof typeof AWAKENING_FRAME_TONES
      ]?.[2]
    // its own near black would turn the whole body into a silhouette
    const gem = Phaser.Display.Color.IntegerToColor(
      awakening === Item.BLACK_AUGURITE
        ? 0x55525c
        : parseInt(stoneTone?.slice(1) ?? "8ef6ff", 16)
    )
    const mixToward = (target: number, amount: number) =>
      Phaser.Display.Color.GetColor(
        Math.round(gem.red + (target - gem.red) * amount),
        Math.round(gem.green + (target - gem.green) * amount),
        Math.round(gem.blue + (target - gem.blue) * amount)
      )
    return {
      w: mixToward(255, 0.55),
      b: gem.color,
      s: mixToward(0, 0.4),
      d: mixToward(0, 0.55)
    }
  }

  // each pixel keeps its brightness in the gem color, so outlines stay dark
  // and faces stay readable
  static crystalBodyColorMatrix(gemColor: number): number[] {
    const { red, green, blue } = Phaser.Display.Color.IntegerToColor(gemColor)
    const luminanceRow = (channel: number) =>
      [0.3, 0.59, 0.11].map(
        (weight) =>
          (weight * channel * PokemonSprite.AWAKENED_CRYSTAL_BODY_GAIN) / 255
      )
    return [
      ...luminanceRow(red),
      0,
      0,
      ...luminanceRow(green),
      0,
      0,
      ...luminanceRow(blue),
      0,
      0,
      0,
      0,
      0,
      1,
      0
    ]
  }

  static mixColors(from: number, to: number, amount: number): number {
    const a = Phaser.Display.Color.IntegerToColor(from)
    const b = Phaser.Display.Color.IntegerToColor(to)
    return Phaser.Display.Color.GetColor(
      Math.round(a.red + (b.red - a.red) * amount),
      Math.round(a.green + (b.green - a.green) * amount),
      Math.round(a.blue + (b.blue - a.blue) * amount)
    )
  }

  awakenedCrystalSparkleAnimationKey(awakening: Item): string {
    const tones = PokemonSprite.awakenedCrystalTones(awakening)
    const key = `awakened-sparkle-${tones.b.toString(16)}`
    if (this.scene.anims.exists(key)) return key
    const frames = PokemonSprite.AWAKENED_CRYSTAL_SPARKLE_FRAMES
    const size = frames[0].length
    const texture = this.scene.textures.exists(key)
      ? undefined
      : this.scene.textures.createCanvas(key, size * frames.length, size)
    const context = texture?.getContext()
    if (texture && context) {
      const colorOfPixel: Record<string, number> = {
        W: 0xffffff,
        L: tones.w,
        D: tones.d
      }
      frames.forEach((rows, frameIndex) => {
        rows.forEach((row, y) =>
          [...row].forEach((pixel, x) => {
            if (pixel === ".") return
            const hex = colorOfPixel[pixel].toString(16).padStart(6, "0")
            context.fillStyle = `#${hex}`
            context.fillRect(frameIndex * size + x, y, 1, 1)
          })
        )
        texture.add(String(frameIndex), 0, frameIndex * size, 0, size, size)
      })
      texture.refresh()
    }
    this.scene.anims.create({
      key,
      frames: PokemonSprite.AWAKENED_CRYSTAL_SPARKLE_FRAME_MS.map(
        (duration, frameIndex) => ({
          key,
          frame: String(frameIndex),
          duration
        })
      ),
      frameRate: 1000,
      repeat: 0
    })
    return key
  }

  awakenedCrownTextureKey(awakening: Item): string {
    const tones = PokemonSprite.awakenedCrystalTones(awakening)
    const key = `awakened-crown-${tones.b.toString(16)}`
    if (this.scene.textures.exists(key)) return key
    const rows = PokemonSprite.AWAKENED_CROWN_PIXELS
    const margin = PokemonSprite.AWAKENED_CROWN_GLOW_MARGIN
    const texture = this.scene.textures.createCanvas(
      key,
      rows[0].length + margin * 2,
      rows.length + margin * 2
    )
    const context = texture?.getContext()
    if (!texture || !context) return key
    const colorOfPixel: Record<string, number> = {
      ...PokemonSprite.AWAKENED_CROWN_FIXED_COLORS,
      ...PokemonSprite.awakenedCrownMetal(tones.b),
      ...tones
    }
    rows.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel === ".") return
        const hex = colorOfPixel[pixel].toString(16).padStart(6, "0")
        context.fillStyle = `#${hex}`
        context.fillRect(x + margin, y + margin, 1, 1)
      })
    )
    texture.refresh()
    return key
  }

  // a Terastal look: the unit itself turns to gem, a crown hovers over it and
  // small stars rise off its facets
  applyAwakenedCrystalShell(awakening: Item) {
    if (
      this.awakenedCrystalCrown &&
      this.awakenedCrystalShellRock === awakening
    ) {
      return
    }
    this.removeAwakenedCrystalShell()
    const tones = PokemonSprite.awakenedCrystalTones(awakening)
    this.sprite.enableFilters()
    const bodyTint = this.sprite.filters?.internal.addColorMatrix()
    if (bodyTint) {
      bodyTint.colorMatrix.set(PokemonSprite.crystalBodyColorMatrix(tones.b))
      bodyTint.colorMatrix.alpha = PokemonSprite.AWAKENED_CRYSTAL_BODY_MIX
    }
    this.awakenedCrystalBodyTint = bodyTint ?? undefined
    const crownRows = PokemonSprite.AWAKENED_CROWN_PIXELS
    const margin = PokemonSprite.AWAKENED_CROWN_GLOW_MARGIN
    const crown = new GameObjects.Image(
      this.scene,
      0,
      0,
      this.awakenedCrownTextureKey(awakening)
    ).setOrigin(
      0.5,
      (crownRows.length + margin) / (crownRows.length + margin * 2)
    )
    crown.enableFilters()
    this.awakenedCrystalCrownGlow =
      crown.filters?.internal.addGlow(0xffffff, 0, 0, 0) ?? undefined
    this.awakenedCrystalCrown = crown
    this.addAt(crown, this.getIndex(this.sprite) + 1)
    this.awakenedCrystalShimmerTone = tones.w
    this.awakenedCrystalShellRock = awakening
    this.syncAwakenedCrystalShell()
    this.scene.events.on(
      Phaser.Scenes.Events.POST_UPDATE,
      this.syncAwakenedCrystalShell
    )
    if (!REDUCED_MOTION) {
      const sparkleKey = this.awakenedCrystalSparkleAnimationKey(awakening)
      const stars = this.scene.add.particles(0, 0, sparkleKey, {
        emitZone: {
          type: "random",
          source: {
            getRandomPoint: (point: Phaser.Types.Math.Vector2Like) => {
              const bodyPixel = this.randomAwakenedUpperBodyPixel()
              point.x = bodyPixel?.x ?? this.sprite.x
              point.y = bodyPixel?.y ?? this.sprite.y
              return point
            }
          }
        },
        anim: sparkleKey,
        speedX: { min: -4, max: 4 },
        speedY: { min: -25, max: -15 },
        lifespan: PokemonSprite.AWAKENED_CRYSTAL_SPARKLE_FRAME_MS.reduce(
          (total, duration) => total + duration
        ),
        scale: { onEmit: () => this.sprite.scaleX },
        frequency: PokemonSprite.AWAKENED_CRYSTAL_STAR_DELAY_MS,
        maxAliveParticles: PokemonSprite.AWAKENED_CRYSTAL_STAR_MAX_ALIVE
      })
      this.addAt(stars, this.getIndex(crown) + 1)
      this.awakenedCrystalStars = stars
      this.awakenedCrownBobTimer = this.scene.time.addEvent({
        delay: PokemonSprite.AWAKENED_CROWN_BOB_DELAY_MS,
        loop: true,
        callback: () => {
          this.awakenedCrownBobPixels = 1 - this.awakenedCrownBobPixels
        }
      })
    }
  }

  // frames are trimmed atlas entries whose body sits off-center in a padded
  // frame, so the crown is centred on the body box instead of the frame
  syncAwakenedCrystalShell = () => {
    const crown = this.awakenedCrystalCrown
    if (!crown) return
    const frame = this.sprite.frame
    const bodyCenterX = frame.x + frame.width / 2
    const facingBodyCenterX = this.sprite.flipX
      ? frame.realWidth - bodyCenterX
      : bodyCenterX
    const bodyOffsetX =
      (facingBodyCenterX - this.sprite.originX * frame.realWidth) *
      this.sprite.scaleX
    const crownLift =
      PokemonSprite.AWAKENED_CROWN_HOVER_PIXELS + this.awakenedCrownBobPixels
    const bodyTopY = this.firstOpaqueRowOfFrame(frame)
    const crownBottomY =
      (bodyTopY - this.sprite.originY * frame.realHeight - crownLift) *
      this.sprite.scaleY
    // a dig hides only the body, so the crown must not hover over the hole
    const bodyShown = this.sprite.visible && this.sprite.alpha > 0
    crown
      .setVisible(bodyShown)
      .setScale(this.sprite.scaleX, this.sprite.scaleY)
      .setPosition(this.sprite.x + bodyOffsetX, this.sprite.y + crownBottomY)
    this.awakenedCrystalStars?.setVisible(bodyShown)
    const shimmer = REDUCED_MOTION
      ? 0
      : (Math.sin(
          (this.scene.time.now /
            PokemonSprite.AWAKENED_CRYSTAL_SHIMMER_PERIOD_MS) *
            Math.PI *
            2
        ) +
          1) /
        2
    const light = this.awakenedCrystalShimmerTone
    this.setAwakenedCrystalShimmerTint(
      PokemonSprite.mixColors(light, 0xffffff, shimmer),
      PokemonSprite.mixColors(0xffffff, light, shimmer)
    )
  }

  // rage, Trick Room, the Tera Orb and other effects tint the sprite too: the
  // shimmer steps aside while one of them holds the tint
  spriteTintedByAnotherEffect(): boolean {
    const ownTint = this.awakenedCrystalShimmerTint
    const isOwnTint =
      ownTint !== undefined &&
      this.sprite.tintMode === Phaser.TintModes.MULTIPLY &&
      this.sprite.tintTopLeft === ownTint.top &&
      this.sprite.tintBottomLeft === ownTint.bottom
    return this.sprite.isTinted && !isOwnTint
  }

  setAwakenedCrystalShimmerTint(top: number, bottom: number) {
    if (this.spriteTintedByAnotherEffect()) return
    this.sprite.setTint(top, top, bottom, bottom)
    this.awakenedCrystalShimmerTint = { top, bottom }
  }

  // atlas frames are trimmed to the whole animation, not to each frame, so
  // the body can start rows below the trimmed top. getPixelAlpha reads
  // untrimmed coordinates, so rows and columns are offset by the trim
  static readonly FIRST_OPAQUE_ROW_BY_FRAME = new Map<string, number>()

  firstOpaqueRowOfFrame(frame: Phaser.Textures.Frame): number {
    const cacheKey = `${frame.texture.key}/${frame.name}`
    const cached = PokemonSprite.FIRST_OPAQUE_ROW_BY_FRAME.get(cacheKey)
    if (cached !== undefined) return cached
    const rowIsOpaque = (y: number) =>
      Array.from({ length: frame.cutWidth }, (_, x) => frame.x + x).some(
        (x) =>
          this.scene.textures.getPixelAlpha(
            x,
            y,
            frame.texture.key,
            frame.name
          )
      )
    let firstOpaqueRow = frame.y
    while (
      firstOpaqueRow < frame.y + frame.cutHeight - 1 &&
      !rowIsOpaque(firstOpaqueRow)
    ) {
      firstOpaqueRow++
    }
    PokemonSprite.FIRST_OPAQUE_ROW_BY_FRAME.set(cacheKey, firstOpaqueRow)
    return firstOpaqueRow
  }

  randomAwakenedUpperBodyPixel(): { x: number; y: number } | undefined {
    let bodyPixel = this.randomAwakenedBodyPixel()
    for (let attempt = 0; attempt < 4; attempt++) {
      if (bodyPixel && bodyPixel.y <= this.sprite.y) return bodyPixel
      bodyPixel = this.randomAwakenedBodyPixel()
    }
    return bodyPixel
  }

  randomAwakenedBodyPixel(): { x: number; y: number } | undefined {
    const frame = this.sprite.frame
    for (let attempt = 0; attempt < 12; attempt++) {
      const pixelX = frame.x + Math.floor(Math.random() * frame.cutWidth)
      const pixelY = frame.y + Math.floor(Math.random() * frame.cutHeight)
      const alpha = this.scene.textures.getPixelAlpha(
        pixelX,
        pixelY,
        this.sprite.texture.key,
        frame.name
      )
      if (!alpha) continue
      const facingPixelX = this.sprite.flipX
        ? frame.realWidth - 1 - pixelX
        : pixelX
      return {
        x: Math.round(
          this.sprite.x +
            (facingPixelX - this.sprite.originX * frame.realWidth) *
              this.sprite.scaleX
        ),
        y: Math.round(
          this.sprite.y +
            (pixelY - this.sprite.originY * frame.realHeight) *
              this.sprite.scaleY
        )
      }
    }
    return undefined
  }

  removeAwakenedCrystalShell() {
    if (!this.awakenedCrystalCrown) return
    this.scene?.events.off(
      Phaser.Scenes.Events.POST_UPDATE,
      this.syncAwakenedCrystalShell
    )
    if (!this.spriteTintedByAnotherEffect()) this.sprite.clearTint()
    this.awakenedCrystalShimmerTint = undefined
    this.awakenedCrownBobTimer?.remove()
    this.awakenedCrownBobTimer = undefined
    this.awakenedCrownBobPixels = 0
    if (this.awakenedCrystalBodyTint) {
      this.sprite.filters?.internal.remove(this.awakenedCrystalBodyTint)
    }
    this.awakenedCrystalBodyTint = undefined
    this.awakenedCrystalCrown.destroy()
    this.awakenedCrystalCrown = undefined
    this.awakenedCrystalCrownGlow = undefined
    this.awakenedCrystalStars?.destroy()
    this.awakenedCrystalStars = undefined
    this.awakenedCrystalShellRock = undefined
  }

  // Periodic throb of the weather rock
  startAwakeningRockAnim(rockScale: number) {
    this.awakeningSurgeTimer = this.scene.time.addEvent({
      delay: 1800,
      startAt: 1200,
      loop: true,
      callback: () => {
        const c = this.awakeningCrystal
        if (!c) return
        this.scene.tweens.add({
          targets: c,
          scale: rockScale * 1.18,
          duration: 300,
          yoyo: true,
          ease: "Sine.easeInOut"
        })
      }
    })
  }

  drawAwakeningBar(charge: number, color: number, segments: number) {
    const barWidth = 52
    const innerBarWidth = barWidth - 2
    const barBgColor = 0x303030
    const y = 34 // below the Pokémon so it doesn't cut across the sprite

    if (!this.awakeningBar) {
      this.awakeningBar = this.scene.add.graphics()
      this.add(this.awakeningBar)
      this.bringToTop(this.awakeningBar)
    }
    const g = this.awakeningBar
    g.clear()
    g.translateCanvas(-barWidth / 2, y)

    g.fillStyle(0x000000)
    g.fillRoundedRect(0, 0, barWidth, 8, 2)

    g.save()
    g.translateCanvas(1, 1)
    g.fillStyle(barBgColor, 1)
    g.fillRect(0, 0, innerBarWidth, 6)

    const overshoot = charge > 0 && charge < segments ? 1.5 : 0 // small over flow 
    g.fillStyle(color, 1)
    g.fillRect(0, 0, (charge / segments) * innerBarWidth + overshoot, 6)

    const segmentSize = innerBarWidth / segments
    g.lineStyle(1, barBgColor)
    g.beginPath()
    for (let i = 1; i < segments; i++) {
      g.moveTo(i * segmentSize, 0)
      g.lineTo(i * segmentSize, 4)
    }
    g.closePath()
    g.strokePath()
    g.restore()
  }

  // Remove the charging-only visuals (rock + its animation + bar); keeps glow.
  removeAwakeningCharge() {
    this.awakeningSurgeTimer?.remove()
    this.awakeningSurgeTimer = undefined
    if (this.awakeningCrystal) {
      this.remove(this.awakeningCrystal, true)
      this.awakeningCrystal = undefined
    }
    if (this.awakeningBar) {
      this.remove(this.awakeningBar, true)
      this.awakeningBar = undefined
    }
  }

  updateDishes(dishes: Item[]) {
    this.dishes = dishes
    this.dishesSprites.forEach((sprite) => sprite.destroy())
    if (dishes.length > 0) {
      dishes.forEach((dish, i) => {
        const dishSprite = this.scene.add
          .sprite((i - (dishes.length - 1) / 2) * 20, 20, "item", dish + ".png")
          .setScale(0.25)
        this.add(dishSprite)
        this.dishesSprites.push(dishSprite)
      })
    }
  }

  specialAttackAnimation(pokemon: IPokemonEntity) {
    // their poses are played by their ability animations
    if (
      [
        Ability.NUZZLE,
        Ability.AGILITY,
        Ability.TERRAIN_PULSE,
        Ability.OBLIVION_WING
      ].includes(pokemon.skill) ||
      (pokemon.skill === Ability.HYPER_BEAM &&
        HYPER_BEAM_POSES[pokemon.index])
    ) {
      return
    }
    let anim =
      PokemonAnimations[PkmByIndex[pokemon.index]].ability ??
      DEFAULT_POKEMON_ANIMATION_CONFIG.ability
    if (pokemon.skill === Ability.LASER_BLADE && pokemon.count.ult % 2 === 0) {
      anim =
        PokemonAnimations[PkmByIndex[pokemon.index]].emote ??
        DEFAULT_POKEMON_ANIMATION_CONFIG.emote
    }
    if (pokemon.skill === Ability.COAL_ENGINE) {
      anim = COAL_ENGINE_BODY_ANIMATIONS[pokemon.count.ult % 3]
    }
    if (
      pokemon.skill === Ability.LEAF_BLADE &&
      pokemon.passive === Passive.MEGA_SCEPTILE &&
      pokemon.count.ult % TERMINATING_TAIL_CAST_EVERY === 0
    ) {
      anim = AnimationType.Shoot
      this.orientation = pokemon.orientation
      this.animationLocked = false
    }
    if (pokemon.skill === Ability.GROWTH) {
      this.sprite.setScale(2 + 0.5 * pokemon.count.ult)
    }

    this.scene.animationManager?.play(this, anim, {
      flip: this.flip,
      lock: true,
      repeat: 0
    })
  }

  setLifeBar(pokemon: IPokemonEntity, scene: GameScene | DebugScene) {
    if (pokemon.hp !== undefined) {
      this.lifebar = new Lifebar(
        scene,
        0,
        25,
        pokemon.maxHP,
        pokemon.hp,
        pokemon.shield,
        pokemon.team as Team,
        this.flip
      )
      this.lifebar.setShield(pokemon.shield)
      this.add(this.lifebar)

      if (pokemon.pp !== undefined && pokemon.maxPP > 0)
        this.lifebar.setMaxPP(pokemon.maxPP)
    }
  }

  addStatusEffectsSprites(pokemon: IPokemonEntity) {
    if (pokemon.isOnCriticalPath) {
      this.addCriticalPathMark()
    }
    if (pokemon.stoneSaddleRiderIndex) {
      this.addStoneSaddleRider(pokemon.stoneSaddleRiderIndex)
    }
    if (pokemon.isBlessedHero) {
      this.addBlessedHeroMark()
    } else if (pokemon.isChosenOne) {
      this.addBlessedHeroMark("chosen-one")
    } else if (pokemon.isWildCardLeader) {
      this.addBlessedHeroMark("wild-card-leader")
    }
    if (pokemon.status.light) {
      this.addLight(pokemon.status.lightTint)
    }
    if (pokemon.centerStageSpotlight) {
      this.addCenterStageSpotlight()
    }
    if (pokemon.status.wound) {
      this.addWound()
    }
    if (pokemon.status.burn) {
      this.addBurn()
    }
    if (pokemon.status.sleep) {
      this.addSleep()
    }
    if (pokemon.status.silence) {
      this.addSilence()
    }
    if (pokemon.status.fatigue) {
      this.addFatigue()
    }
    if (pokemon.status.freeze) {
      this.addFreeze()
    }
    if (pokemon.status.confusion) {
      this.addConfusion()
    }
    if (pokemon.status.paralysis) {
      this.addParalysis()
    }
    if (pokemon.status.pokerus) {
      this.addPokerus()
    }
    if (pokemon.status.possessed) {
      this.addPossessed()
    }
    if (pokemon.status.locked) {
      this.addLocked()
    }
    if (pokemon.status.blinded) {
      this.addBlinded()
    }
    if (pokemon.status.armorReduction) {
      this.addArmorReduction()
    }
    if (pokemon.status.charm) {
      this.addCharm()
    }
    if (pokemon.status.fear) {
      this.addFear()
    }
    if (pokemon.status.flinch) {
      this.addFlinch()
    }
    if (pokemon.status.curse) {
      this.addCurse()
    }
    if (pokemon.status.poisonStacks > 0) {
      this.addPoison(pokemon.status.poisonStacks)
    }
    if (pokemon.status.protect) {
      this.addProtect()
    }
    if (pokemon.status.resurrection) {
      this.addResurrection()
    }
    if (pokemon.status.runeProtect && pokemon.passive !== Passive.INANIMATE) {
      this.addRuneProtect()
    }
    if (pokemon.status.spikeArmor) {
      this.addReflectShieldAnim()
    }
    if (pokemon.status.magicBounce) {
      this.addReflectShieldAnim(0xffa0ff)
    }
    if (pokemon.status.reflect) {
      this.addReflectShieldAnim(0xff3030)
    }
    if (pokemon.status.electricField) {
      this.addElectricField()
    }
    if (pokemon.status.psychicField) {
      this.addPsychicField()
    }
    if (pokemon.status.grassField) {
      this.addGrassField()
    }
    if (pokemon.status.fairyField) {
      this.addFairyField()
    }
    if (pokemon.status.hexFirst) this.addHexMark(0)
    if (pokemon.status.hexSecond) this.addHexMark(1)
    if (pokemon.status.hexPlagued) this.addPlagueMark()
    if (pokemon.status.curseFate) {
      this.addCurseFate()
    }
  }

  addWound() {
    if (!this.wound) {
      this.wound = this.scene.add
        .sprite(0, -30, "status", "WOUND/000.png")
        .setScale(2)
      this.wound.anims.play("WOUND")
      this.add(this.wound)
    }
  }

  removeWound() {
    if (this.wound) {
      this.remove(this.wound, true)
      this.wound = undefined
    }
  }

  addBurn() {
    if (!this.burn) {
      this.burn = this.scene.add
        .sprite(0, -30, "status", "BURN/000.png")
        .setScale(2)
      this.burn.anims.play("BURN")
      this.add(this.burn)
    }
  }

  removeBurn() {
    if (this.burn) {
      this.remove(this.burn, true)
      this.burn = undefined
    }
  }

  addSleep() {
    if (!this.sleep) {
      this.sleep = this.scene.add
        .sprite(0, -30, "status", "SLEEP/000.png")
        .setScale(2)
      this.sleep.anims.play("SLEEP")
      this.add(this.sleep)
    }
  }

  removeSleep() {
    if (this.sleep) {
      this.remove(this.sleep, true)
      this.sleep = undefined
    }
  }

  addSilence() {
    if (!this.silence) {
      this.silence = this.scene.add
        .sprite(0, -30, "status", "SILENCE/000.png")
        .setScale(2)
      this.silence.anims.play("SILENCE")
      this.add(this.silence)
    }
  }

  removeSilence() {
    if (this.silence) {
      this.remove(this.silence, true)
      this.silence = undefined
    }
  }

  addFatigue() {
    if (!this.fatigue) {
      this.fatigue = this.scene.add
        .sprite(0, -10, "status", "FATIGUE/000.png")
        .setScale(2)
      this.fatigue.anims.play("FATIGUE")
      this.add(this.fatigue)
    }
  }

  removeFatigue() {
    if (this.fatigue) {
      this.remove(this.fatigue, true)
      this.fatigue = undefined
    }
  }

  addFreeze() {
    if (!this.freeze) {
      this.freeze = this.scene.add
        .sprite(0, 0, "status", "FREEZE/000.png")
        .setScale(2)
      this.freeze.anims.play("FREEZE")
      this.add(this.freeze)
    }
  }

  removeFreeze() {
    if (this.freeze) {
      this.remove(this.freeze, true)
      this.freeze = undefined
    }
  }

  addConfusion() {
    if (!this.confusion) {
      this.confusion = this.scene.add
        .sprite(0, -30, "status", "CONFUSION/000.png")
        .setScale(2)
      this.confusion.anims.play("CONFUSION")
      this.add(this.confusion)
    }
  }

  removeConfusion() {
    if (this.confusion) {
      this.remove(this.confusion, true)
      this.confusion = undefined
    }
  }

  addParalysis() {
    if (!this.paralysis) {
      this.paralysis = this.scene.add
        .sprite(0, -30, "status", "PARALYSIS/000.png")
        .setScale(2)
      this.paralysis.anims.play("PARALYSIS")
      this.add(this.paralysis)
    }
  }

  removeParalysis() {
    if (this.paralysis) {
      this.remove(this.paralysis, true)
      this.paralysis = undefined
    }
  }

  addPokerus() {
    if (!this.pokerus) {
      this.pokerus = this.scene.add
        .sprite(0, -50, "status", "POKERUS/000.png")
        .setScale(2)
      this.pokerus.anims.play("POKERUS")
      this.add(this.pokerus)
    }
  }

  removePokerus() {
    if (this.pokerus) {
      this.remove(this.pokerus, true)
      this.pokerus = undefined
    }
  }

  addPossessed() {
    if (!this.possessed) {
      this.possessed = this.scene.add
        .sprite(-16, -24, "status", "POSSESSED/000.png")
        .setScale(2)
      this.possessed.anims.play("POSSESSED")
      this.sprite.setTint(0xff50ff)
      this.add(this.possessed)
      //this.bringToTop(this.sprite)
    }
  }

  removePossessed() {
    if (this.possessed) {
      this.sprite.clearTint()
      this.remove(this.possessed, true)
      this.possessed = undefined
    }
  }

  addLocked() {
    if (!this.locked) {
      this.locked = this.scene.add
        .sprite(0, -30, "status", "LOCKED/000.png")
        .setScale(2)
      this.locked.anims.play("LOCKED")
      this.add(this.locked)
    }
  }

  removeLocked() {
    if (this.locked) {
      this.remove(this.locked, true)
      this.locked = undefined
    }
  }

  addBlinded() {
    if (!this.blinded) {
      this.blinded = this.scene.add
        .sprite(0, -30, "status", "BLINDED/000.png")
        .setScale(3)
      this.blinded.anims.play("BLINDED")
      this.add(this.blinded)
    }
  }

  removeBlinded() {
    if (this.blinded) {
      this.remove(this.blinded, true)
      this.blinded = undefined
    }
  }

  addArmorReduction() {
    if (!this.armorReduction) {
      this.armorReduction = this.scene.add
        .sprite(0, -40, "status", "ARMOR_BREAK/000.png")
        .setScale(2)
      this.armorReduction.anims.play("ARMOR_BREAK")
      this.add(this.armorReduction)
    }
  }

  removeArmorReduction() {
    if (this.armorReduction) {
      this.remove(this.armorReduction, true)
      this.armorReduction = undefined
    }
  }

  addCharm() {
    if (!this.charm) {
      this.charm = this.scene.add
        .sprite(0, -40, "status", "CHARM/000.png")
        .setScale(2)
      this.charm.anims.play("CHARM")
      this.add(this.charm)
    }
  }

  removeCharm() {
    if (this.charm) {
      this.remove(this.charm, true)
      this.charm = undefined
    }
  }

  // FEAR has no sprite of its own yet, so it borrows FLINCH in purple
  addFear() {
    if (!this.fear) {
      this.fear = this.scene.add
        .sprite(0, -40, "status", "FLINCH/000.png")
        .setScale(2)
        .setTint(FEAR_TINT)
      this.fear.anims.play("FLINCH")
      this.add(this.fear)
    }
  }

  removeFear() {
    if (this.fear) {
      this.remove(this.fear, true)
      this.fear = undefined
    }
  }

  addFlinch() {
    if (!this.flinch) {
      this.flinch = this.scene.add
        .sprite(0, -40, "status", "FLINCH/000.png")
        .setScale(2)
      this.flinch.anims.play("FLINCH")
      this.add(this.flinch)
    }
  }

  removeFlinch() {
    if (this.flinch) {
      this.remove(this.flinch, true)
      this.flinch = undefined
    }
  }

  addCurse() {
    if (!this.curse) {
      this.curse = this.scene.add
        .sprite(0, -65, "status", "CURSE/000.png")
        .setScale(1.5)
      this.curse.anims.play("CURSE")
      this.add(this.curse)
    }
  }

  removeCurse() {
    if (this.curse) {
      this.remove(this.curse, true)
      this.curse = undefined
    }
  }

  addHexMark(slot: number) {
    if (this.hexMarks[slot]) return
    this.hexMarks[slot] = this.addFootMark("CURSE_OF_VULNERABILITY")
    this.layoutFootMarks()
  }

  addPlagueMark() {
    if (this.plagueMark) return
    this.plagueMark = this.addFootMark("CURSE_OF_TORMENT")
    this.layoutFootMarks()
  }

  removePlagueMark() {
    if (!this.plagueMark) return
    this.remove(this.plagueMark, true)
    this.plagueMark = undefined
    this.layoutFootMarks()
  }

  addFootMark(animation: string) {
    const mark = this.scene.add
      .sprite(0, 15, "abilities", `${animation}/000.png`)
      .setScale(1)
    mark.anims.play(animation)
    this.add(mark)
    return mark
  }

  // hex and plague marks share one row at the feet, centred under the unit,
  // hexes first
  layoutFootMarks() {
    const marks = [...this.hexMarks, this.plagueMark].filter(
      (footMark) => footMark !== undefined
    )
    marks.forEach((footMark, index) =>
      footMark.setX((index - (marks.length - 1) / 2) * 28)
    )
  }

  addCurseFate() {
    if (!this.curseFate) {
      this.curseFate = this.scene.add
        .sprite(0, -45, "abilities", "CURSE_OF_FATE/000.png")
        .setScale(1)
      this.curseFate.anims.play("CURSE_OF_FATE")
      this.add(this.curseFate)
    }
  }

  addPoison(stacks: number) {
    const poisonTexture = stacks >= 3 ? "POISON_BADLY" : "POISON"
    if (!this.poison) {
      this.poison = this.scene.add
        .sprite(0, -30, "status", `${poisonTexture}/000.png`)
        .setScale(2)
      this.poison.anims.play(poisonTexture)
      this.add(this.poison)
    } else if (this.poison.anims.currentAnim?.key !== poisonTexture) {
      this.poison.setTexture("status", `${poisonTexture}/000.png`)
      this.poison.anims.play(poisonTexture)
    }
  }

  removePoison() {
    if (this.poison) {
      this.remove(this.poison, true)
      this.poison = undefined
    }
  }

  addProtect() {
    if (!this.protect) {
      this.protect = this.scene.add
        .sprite(0, -30, "status", "PROTECT/000.png")
        .setScale(2)
      this.protect.anims.play("PROTECT")
      this.add(this.protect)
    }
  }

  removeProtect() {
    if (this.protect) {
      this.remove(this.protect, true)
      this.protect = undefined
    }
  }

  skydiveUp() {
    if (!this.skydiving) {
      // animation where pokemon is flying up out of the screen for a screen dive animation. Should take <= 500 milliseconds
      this.skydiving = true
      this.moveManager.setSpeed(1000)
      this.moveManager.moveTo(this.x, -100)
    }
  }

  skydiveDown() {
    if (this.skydiving) {
      // animation after a skydiving attack where pokemon moves from its target cell to its final reserved adjacent cell
      const landingCoordinates = transformEntityCoordinates(
        this.targetX ?? this.positionX,
        this.targetY ?? this.positionY,
        this.flip
      )
      const finalCoordinates = transformEntityCoordinates(
        this.positionX,
        this.positionY,
        this.flip
      )

      this.x = landingCoordinates[0]
      this.y = landingCoordinates[1]
      this.moveManager.setSpeed(1000)
      this.moveManager.moveTo(finalCoordinates[0], finalCoordinates[1])
      this.skydiving = false
    }
  }

  vanish() {
    this.x = -1000
    this.y = -1000
  }
  unvanish() {
    const coords = transformEntityCoordinates(
      this.positionX,
      this.positionY,
      this.flip
    )
    this.x = coords[0]
    this.y = coords[1]
  }

  addResurrection() {
    if (!this.resurrection) {
      this.resurrection = this.scene.add
        .sprite(0, -45, "status", "RESURRECTION/000.png")
        .setScale(2)
      this.resurrection.anims.play("RESURRECTION")
      this.add(this.resurrection)
    }
  }

  removeResurrection() {
    if (this.resurrection) {
      this.remove(this.resurrection, true)
      this.resurrection = undefined
    }
  }

  addRuneProtect() {
    if (!this.runeProtect) {
      this.runeProtect = this.scene.add
        .sprite(0, -40, "status", "RUNE_PROTECT/000.png")
        .setScale(2)
      this.runeProtect.anims.play("RUNE_PROTECT")
      this.add(this.runeProtect)
    }
  }

  removeRuneProtect() {
    if (this.runeProtect) {
      this.remove(this.runeProtect, true)
      this.runeProtect = undefined
    }
  }

  addReflectShieldAnim(colorVariation = 0xffffff) {
    if (!this.reflectShield) {
      this.reflectShield = this.scene.add
        .sprite(0, -5, "abilities", `${Ability.REFLECT}/000.png`)
        .setScale(2)
        .setTint(colorVariation)
      this.reflectShield.anims.play(Ability.REFLECT)
      this.add(this.reflectShield)
    }
  }

  removeReflectShieldAnim() {
    if (this.reflectShield) {
      this.remove(this.reflectShield, true)
      this.reflectShield = undefined
    }
  }

  addLight(tint = 0) {
    if (this.light) return
    this.light = this.scene.add
      .sprite(0, 0, "abilities", "LIGHT_CELL/000.png")
      .setScale(1.5, 1.5)
      .setDepth(DEPTH.LIGHT_CELL)
    this.light.anims.play("LIGHT_CELL")
    if (tint) this.light.setTint(tint)
    this.add(this.light)
    this.sendToBack(this.light)
  }

  removeLight() {
    if (this.light) {
      this.remove(this.light, true)
      this.light = undefined
    }
  }

  addCenterStageSpotlight() {
    if (this.centerStageSpotlight) return
    this.centerStageSpotlight = this.scene.add
      .sprite(0, 0, "abilities", "LIGHT_CELL/000.png")
      .setScale(1.5, 1.5)
      .setDepth(DEPTH.LIGHT_CELL)
      .setTint(0xff69b4)
    this.centerStageSpotlight.anims.play("LIGHT_CELL")
    this.add(this.centerStageSpotlight)
    this.sendToBack(this.centerStageSpotlight)
  }

  removeCenterStageSpotlight() {
    if (this.centerStageSpotlight) {
      this.remove(this.centerStageSpotlight, true)
      this.centerStageSpotlight = undefined
    }
  }

  addElectricField() {
    this.electricField ??= new TerrainField(this, "electric")
  }

  removeElectricField() {
    this.electricField?.destroy()
    this.electricField = undefined
  }

  addGrassField() {
    this.grassField ??= new TerrainField(this, "grass")
  }

  removeGrassField() {
    this.grassField?.destroy()
    this.grassField = undefined
  }

  addFairyField() {
    this.fairyField ??= new TerrainField(this, "fairy")
  }

  removeFairyField() {
    this.fairyField?.destroy()
    this.fairyField = undefined
  }

  addPsychicField() {
    this.psychicField ??= new TerrainField(this, "psychic")
  }

  removePsychicField() {
    this.psychicField?.destroy()
    this.psychicField = undefined
  }

  addRageEffect() {
    this.sprite.setTint(0xff0000)
  }

  // called on every effect change while the unit holds the mushroom
  addBalmMushroomEffect() {
    if (this.hasBalmMushroomEffect) return
    this.hasBalmMushroomEffect = true
    let i = 0
    const hsv = Phaser.Display.Color.HSVColorWheel(0.7, 1)
    const updateBalmMushroomEffect = () => {
      const top = hsv[i].color
      const bottom = hsv[359 - i].color
      this.sprite.setTint(top, top, bottom, bottom)
      i = (i + 1) % 360
    }
    this.scene.events.on("update", updateBalmMushroomEffect)
    this.sprite.once("destroy", () => {
      this.scene.events.off("update", updateBalmMushroomEffect)
    })
  }

  removeRageEffect(hasBerserkGene: boolean = false) {
    if (hasBerserkGene) {
      this.addBerserkEffect()
    } else {
      this.sprite.clearTint()
    }
  }

  addBerserkEffect() {
    this.sprite.setTint(0x00ff00)
  }

  removeBerserkEffect() {
    this.sprite.clearTint()
  }

  addFloatingAnimation() {
    this.floatingTween = this.scene.tweens.add({
      targets: this.sprite,
      y: { from: this.sprite.y - 10, to: this.sprite.y - 20 },
      duration: 500,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1
    })
  }

  removeFloatingAnimation() {
    if (this.floatingTween) {
      this.floatingTween.stop()
      this.floatingTween = undefined
    }
  }

  // JUGGERNAUT: floating stat icon above a feed-copy, showing which stat it grants
  addJuggernautStatIcon(scene: GameScene | DebugScene, stat: string) {
    const icon = new GameObjects.Image(scene, 0, -52, `stat-${stat}`)
      .setScale(1)
      .setDepth(DEPTH.POKEMON + 1)
    this.add(icon)
  }

  // MANIFESTATION: padlock above a unit that is locked to the bench
  addManifestationLockIcon(scene: GameScene | DebugScene) {
    const icon = new GameObjects.Image(scene, 0, -52, "manifestation-locked")
      .setScale(0.5)
      .setDepth(DEPTH.POKEMON + 1)
    this.add(icon)
  }

  // CHOSEN_ONES and the WILD_CARD leader reuse the hero spot with their icon
  addBlessedHeroMark(
    texture: "blessed-hero" | "chosen-one" | "wild-card-leader" = "blessed-hero"
  ) {
    if (this.blessedHeroMark) return
    this.blessedHeroMark = new GameObjects.Image(this.scene, 0, -14, texture)
      .setScale(BLESSED_HERO_MARK_SCALE)
      .setAlpha(0.38)
      .setTint(0x000000)
      .setTintMode(Phaser.TintModes.FILL)
      .setDepth(DEPTH.POKEMON_SHADOW)
    // behind the sprite, like the unit's own shadow
    this.addAt(this.blessedHeroMark, 0)
  }

  /* rounds left before this Pokemon can be ignited again, shown while it waits
     so the player can tell it apart from one that never burned */
  setIgnitionCooldown(roundsLeft: number) {
    this.removeIgnitionCooldownBadge()
    if (roundsLeft <= 0) return
    this.ignitionCooldownBadge = this.createCooldownBadge(
      new GameObjects.Image(this.scene, 0, 0, "ignition-cooldown").setScale(
        IGNITION_COOLDOWN_ICON_SCALE
      ),
      roundsLeft
    )
  }

  removeIgnitionCooldownBadge() {
    if (this.ignitionCooldownBadge) {
      this.remove(this.ignitionCooldownBadge, true)
      this.ignitionCooldownBadge = undefined
    }
  }

  createCooldownBadge(icon: GameObjects.Image, count: number) {
    // both are white, so the counter sits beside the icon and never over it
    const counter = new GameObjects.Text(
      this.scene,
      0,
      0,
      count.toString(),
      {
        fontSize: "16px",
        fontFamily: "Jost",
        color: "#FFFFFF",
        align: "center",
        strokeThickness: 2,
        stroke: "#000000"
      }
    ).setOrigin(0.5)
    // the icon is far wider than the digit, so both are laid out from the
    // measured widths to keep the pair centered above the unit
    const badgeWidth =
      icon.displayWidth + IGNITION_COOLDOWN_ICON_TEXT_GAP + counter.width
    icon.x = -badgeWidth / 2 + icon.displayWidth / 2
    counter.x = badgeWidth / 2 - counter.width / 2
    const badge = new GameObjects.Container(
      this.scene,
      IGNITION_COOLDOWN_BADGE_X,
      -this.sprite.displayHeight / 2 - IGNITION_COOLDOWN_BADGE_GAP,
      [icon, counter]
    ).setDepth(DEPTH.POKEMON + 1)
    this.add(badge)
    return badge
  }

  removeBlessedHeroMark() {
    if (this.blessedHeroMark) {
      this.remove(this.blessedHeroMark, true)
      this.blessedHeroMark = undefined
    }
  }

  addCriticalPathMark() {
    if (this.criticalPathMark) return
    this.criticalPathMark = new GameObjects.Image(
      this.scene,
      0,
      -4,
      "critical-path-mark"
    )
      .setScale(BLESSED_HERO_MARK_SCALE)
      .setAlpha(0.38)
      .setTint(0x000000)
      .setTintMode(Phaser.TintModes.FILL)
      .setDepth(DEPTH.POKEMON_SHADOW)
    this.addAt(this.criticalPathMark, 0)
  }

  // the rider copies its mount's action through its own species' animation for that role
  animateStoneSaddleRider(
    mountAnimation: AnimationType,
    orientation: Orientation,
    repeat = -1,
    timeScale = 1
  ) {
    const rider = this.stoneSaddleRider
    if (!rider) return
    const riderIndex = rider.texture.key
    const mountConfig = {
      ...DEFAULT_POKEMON_ANIMATION_CONFIG,
      ...PokemonAnimations[PkmByIndex[this.pokemon.index]]
    }
    const riderConfig = {
      ...DEFAULT_POKEMON_ANIMATION_CONFIG,
      ...PokemonAnimations[PkmByIndex[riderIndex]]
    }
    const role = STONE_SADDLE_RIDER_ANIMATION_ROLES.find(
      (role) => mountConfig[role] === mountAnimation
    )
    const riderAnimation = role ? riderConfig[role] : mountAnimation
    const riderAnimationKey = (animation: AnimationType, facing: Orientation) =>
      `${riderIndex}/${PokemonTint.NORMAL}/${animation}/${SpriteType.ANIM}/${facing}`
    const key = [
      riderAnimationKey(riderAnimation, orientation),
      riderAnimationKey(riderAnimation, Orientation.DOWN),
      riderAnimationKey(AnimationType.Idle, orientation),
      riderAnimationKey(AnimationType.Idle, Orientation.DOWN)
    ].find((candidate) => this.scene.anims.exists(candidate))
    if (!key) return
    const alreadyLooping =
      rider.anims.currentAnim?.key === key &&
      rider.anims.isPlaying &&
      repeat === -1
    if (alreadyLooping) return
    rider.anims.play({ key, repeat, timeScale })
  }

  addStoneSaddleRider(riderIndex: string) {
    const riderIdlePrefix = `${PokemonTint.NORMAL}/${AnimationType.Idle}/${SpriteType.ANIM}/${Orientation.DOWN}`
    const riderTextureLoaded = this.scene.textures.exists(riderIndex)
      ? Promise.resolve()
      : loadCompressedAtlas(this.scene, riderIndex)
    riderTextureLoaded.then(() => {
      if (!this.active || this.stoneSaddleRider) return
      if (!this.scene.textures.exists(riderIndex)) return
      this.scene.animationManager?.createPokemonAnimations(
        riderIndex,
        PokemonTint.NORMAL
      )
      const rider = new GameObjects.Sprite(
        this.scene,
        0,
        -STONE_SADDLE_RIDER_HEIGHT,
        riderIndex,
        `${riderIdlePrefix}/0000`
      ).setScale(STONE_SADDLE_RIDER_SCALE)
      this.stoneSaddleRider = rider
      this.animateStoneSaddleRider(
        AnimationType.Idle,
        this.flip ? OrientationFlip[this.orientation] : this.orientation
      )
      this.addAt(rider, this.getIndex(this.sprite) + 1)
    })
  }

  removeCriticalPathMark() {
    if (this.criticalPathMark) {
      this.remove(this.criticalPathMark, true)
      this.criticalPathMark = undefined
    }
  }

  addShinySafeguardMark() {
    if (this.shinySafeguardMark) return
    this.shinySafeguardMark = new GameObjects.Image(
      this.scene,
      0,
      -4,
      "shiny-safeguard-mark"
    )
      .setScale(BLESSED_HERO_MARK_SCALE)
      .setAlpha(0.38)
      .setTint(0x000000)
      .setTintMode(Phaser.TintModes.FILL)
      .setDepth(DEPTH.POKEMON_SHADOW)
    this.addAt(this.shinySafeguardMark, 0)
  }

  removeShinySafeguardMark() {
    if (this.shinySafeguardMark) {
      this.remove(this.shinySafeguardMark, true)
      this.shinySafeguardMark = undefined
    }
  }

  addFlowerTrick() {
    const flowerTrick = this.scene.add.container()

    for (let i = 0; i < 5; i++) {
      const flowerSprite = this.scene.add
        .sprite(0, 0, "abilities", `${Ability.FLOWER_TRICK}/000.png`)
        .setScale(2)
      flowerSprite.anims.play({
        key: Ability.FLOWER_TRICK,
        frameRate: 7,
        repeat: -1
      })
      flowerTrick.add(flowerSprite)
    }
    const circle = new Geom.Circle(0, 0, 48)
    Phaser.Actions.PlaceOnCircle(flowerTrick.getAll(), circle)

    this.add(flowerTrick)

    this.scene.tweens.add({
      targets: circle,
      radius: 50,
      ease: Phaser.Math.Easing.Quartic.Out,
      duration: 3000,
      onUpdate: function (tween) {
        Phaser.Actions.RotateAroundDistance(
          flowerTrick.getAll(),
          { x: 0, y: 0 },
          0.08,
          circle.radius
        )
      },
      onComplete: function () {
        flowerTrick.destroy(true)
      }
    })
  }

  displayBoost(stat: Stat, debug?: boolean) {
    displayBoost(this, stat, 0, 0, debug)
  }

  drawSpeechBubble(emoteAvatar: string, isOpponent: boolean) {
    this.emoteBubble = new EmoteBubble(this.scene, emoteAvatar, isOpponent)
    this.add(this.emoteBubble)

    const x = isOpponent ? -40 : +40
    const y = isOpponent ? +100 : -120
    this.emoteBubble.setPosition(x, y)

    setTimeout(() => {
      if (this.emoteBubble) {
        this.emoteBubble.destroy()
        this.emoteBubble = null
      }
    }, 3000)
  }
}

export const isEntity = (
  pokemon: IPokemon | IPokemonEntity
): pokemon is IPokemonEntity => {
  return "status" in pokemon
}

const lazyLoadingRequests = {}

export function loadCompressedAtlas(
  scene: Phaser.Scene,
  index: string
): Promise<void> {
  if (index in lazyLoadingRequests) {
    return lazyLoadingRequests[index]
  }
  lazyLoadingRequests[index] = new Promise((resolve) => {
    const onError = (file: Phaser.Loader.File) => {
      if (file.key !== `pokemon-atlas-${index}` && file.key !== index) return
      scene.load.off("loaderror", onError)
      delete lazyLoadingRequests[index]
      resolve(index)
    }
    scene.load.on("loaderror", onError)
    scene.load.once(
      `filecomplete-json-pokemon-atlas-${index}`,
      (key, type, data) => {
        const image = data.i

        function traverse(obj: any, path: string, frames) {
          if (Array.isArray(obj)) {
            const [
              sourceSizew,
              sourceSizeh,
              spriteSourceSizex,
              spriteSourceSizey,
              spriteSourceSizew,
              spriteSourceSizeh,
              framex,
              framey,
              framew,
              frameh
            ] = obj
            frames.push({
              filename: path,
              rotated: false,
              trimmed: true,
              sourceSize: {
                w: sourceSizew,
                h: sourceSizeh
              },
              spriteSourceSize: {
                x: spriteSourceSizex,
                y: spriteSourceSizey,
                w: spriteSourceSizew,
                h: spriteSourceSizeh
              },
              frame: {
                x: framex,
                y: framey,
                w: framew,
                h: frameh
              }
            })
          } else if (obj instanceof Object) {
            for (const key in obj) {
              traverse(obj[key], path ? path + "/" + key : key, frames)
            }
          }
        }
        const frames = []

        traverse(data.a, "", frames)

        const multiatlas = {
          textures: [
            {
              image: `${image}?v=${pkg.assetsVersion}`,
              format: "RGBA8888",
              size: {
                w: data.s[0],
                h: data.s[1]
              },
              scale: data.s[2] ?? 1,
              frames
            }
          ]
        }

        const index = image.replace(".png", "")

        scene.textures.once(`addtexture-${index}`, () => {
          scene.load.off("loaderror", onError)
          delete lazyLoadingRequests[index]
          resolve(index)
        })
        // @ts-ignore: there is an error in phaser types, the second parameter can be an object
        scene.load.multiatlas(index, multiatlas, "/assets/pokemons").start()
      }
    )
    scene.load
      .json(
        `pokemon-atlas-${index}`,
        `/assets/pokemons/${index}.json?v=${pkg.assetsVersion}`
      )
      .start()
  })
  return lazyLoadingRequests[index]
}

// least recently shown first: a shown cloak touches its key every wobble
// tick, so only textures no unit shows any more are evicted
const kiAuraCloakTextureKeys = new Set<string>()

export function removeKiAuraCloakTextures(scene: Phaser.Scene) {
  kiAuraCloakTextureKeys.forEach((key) => scene.textures.remove(key))
  kiAuraCloakTextureKeys.clear()
  kiAuraAtlasAlphas.clear()
}

function rememberKiAuraCloakTexture(scene: Phaser.Scene, key: string) {
  kiAuraCloakTextureKeys.delete(key)
  kiAuraCloakTextureKeys.add(key)
  if (kiAuraCloakTextureKeys.size <= KI_AURA_CLOAK_TEXTURE_LIMIT) return
  const leastRecentlyShownKey = kiAuraCloakTextureKeys.values().next().value
  if (leastRecentlyShownKey === undefined) return
  kiAuraCloakTextureKeys.delete(leastRecentlyShownKey)
  scene.textures.remove(leastRecentlyShownKey)
}

// one texture per sprite frame, charge step and wobble step, at most
// KI_AURA_CLOAK_TEXTURE_LIMIT at once: the body mask is grown by a few
// pixels, with a wavy edge and flame tongues
function getKiAuraCloakTexture(
  scene: Phaser.Scene,
  frame: Phaser.Textures.Frame,
  wobble: number,
  phase: number,
  paletteName: KiAuraPaletteName
): string | undefined {
  const palette = KI_AURA_PALETTES[paletteName]
  const {
    reach,
    tipHeight: maxTipHeight,
    crownHeight
  }: KiAuraCloakPhase = KI_AURA_CLOAK_PHASES[phase - 1]
  const key = [
    "ki-aura-cloak",
    frame.texture.key,
    frame.name,
    phase,
    maxTipHeight === 0 ? 0 : wobble,
    paletteName
  ].join("/")
  if (scene.textures.exists(key)) {
    rememberKiAuraCloakTexture(scene, key)
    return key
  }
  const source = frame.source.image
  const isDrawable =
    source instanceof HTMLImageElement || source instanceof HTMLCanvasElement
  if (!isDrawable || frame.rotated) return undefined
  const width = frame.realWidth + KI_AURA_CLOAK_SIDE_PADDING * 2
  const height =
    frame.realHeight + KI_AURA_CLOAK_TOP_PADDING + KI_AURA_CLOAK_SIDE_PADDING
  const texture = scene.textures.createCanvas(key, width, height)
  if (!texture) return undefined
  rememberKiAuraCloakTexture(scene, key)
  const atlasAlpha = getKiAuraAtlasAlpha(source)
  const atlasWidth = source.width
  const bodyLeft = KI_AURA_CLOAK_SIDE_PADDING + frame.x
  const bodyTop = KI_AURA_CLOAK_TOP_PADDING + frame.y
  const distanceToBody = new Float32Array(width * height).fill(
    Number.POSITIVE_INFINITY
  )
  for (let y = 0; y < frame.cutHeight; y++) {
    const atlasRow = (frame.cutY + y) * atlasWidth + frame.cutX
    const cloakRow = (bodyTop + y) * width + bodyLeft
    for (let x = 0; x < frame.cutWidth; x++) {
      if (atlasAlpha[atlasRow + x] > 127) distanceToBody[cloakRow + x] = 0
    }
  }
  const relax = (pixel: number, from: number, step: number) => {
    const throughNeighbour = distanceToBody[from] + step
    if (throughNeighbour < distanceToBody[pixel]) {
      distanceToBody[pixel] = throughNeighbour
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      if (x > 0) relax(pixel, pixel - 1, 1)
      if (y > 0) relax(pixel, pixel - width, 1)
      if (x > 0 && y > 0) relax(pixel, pixel - width - 1, Math.SQRT2)
      if (x < width - 1 && y > 0) relax(pixel, pixel - width + 1, Math.SQRT2)
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const pixel = y * width + x
      if (x < width - 1) relax(pixel, pixel + 1, 1)
      if (y < height - 1) relax(pixel, pixel + width, 1)
      if (x < width - 1 && y < height - 1) {
        relax(pixel, pixel + width + 1, Math.SQRT2)
      }
      if (x > 0 && y < height - 1) relax(pixel, pixel + width - 1, Math.SQRT2)
    }
  }
  const beat = wobble / KI_AURA_FLAMES_FRAMES
  const isPlainRim = maxTipHeight === 0
  const inCloak = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      // waves climbing the sides, half a beat apart
      const wave = Math.sin(
        y * 0.7 + beat * Math.PI * 2 + (x > width / 2 ? 2 : 0)
      )
      const swell = isPlainRim ? 0 : 1.2 * wave
      if (distanceToBody[pixel] <= reach + swell) inCloak[pixel] = 1
    }
  }
  const tipPeaks = Array.from(
    { length: Math.ceil(width / KI_AURA_CLOAK_TIP_SPACING) },
    (_, tip) => {
      const roll = kiAuraNoise(tip * 53 + 1)
      if (roll <= 0.45 || maxTipHeight === 0) return 0
      const strength = (roll - 0.45) / 0.55
      // each tongue grows, then sinks back, at its own moment
      const growth = (beat + kiAuraNoise(tip * 311)) % 1
      return Math.round(
        (2 + strength * (maxTipHeight - 2)) *
          (0.35 + 1.05 * Math.sin(Math.PI * growth))
      )
    }
  )
  const bodyMiddle = bodyLeft + (frame.cutWidth - 1) / 2
  const crown =
    crownHeight && crownHeight + 1.5 * Math.sin(beat * Math.PI * 2)
  for (let x = 0; x < width; x++) {
    const fromMiddle =
      Math.abs(x - bodyMiddle) / KI_AURA_CLOAK_CROWN_HALF_WIDTH
    let tipHeight =
      fromMiddle < 1 ? Math.round(crown * (1 - fromMiddle) ** 1.25) : 0
    tipPeaks.forEach((peak, tip) => {
      const tipCenterX =
        tip * KI_AURA_CLOAK_TIP_SPACING +
        Math.floor(KI_AURA_CLOAK_TIP_SPACING / 2)
      tipHeight = Math.max(tipHeight, peak - 2 * Math.abs(x - tipCenterX))
    })
    let top = 0
    while (top < height && !inCloak[top * width + x]) top++
    if (top === height) continue
    for (let rise = 1; rise <= tipHeight && top - rise >= 0; rise++) {
      inCloak[(top - rise) * width + x] = 1
    }
  }
  removeLoosePixels(inCloak, distanceToBody, width)
  const isCloakAt = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && inCloak[y * width + x] === 1
  const image = new ImageData(width, height)
  // a solid, still rim at first, then flames that brighten inwards inside a
  // see-through outer pixel
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      const isEdge =
        !isCloakAt(x - 1, y) ||
        !isCloakAt(x + 1, y) ||
        !isCloakAt(x, y - 1) ||
        !isCloakAt(x, y + 1)
      const isGlow =
        !inCloak[pixel] &&
        (isCloakAt(x - 1, y) ||
          isCloakAt(x + 1, y) ||
          isCloakAt(x, y - 1) ||
          isCloakAt(x, y + 1))
      if (!inCloak[pixel] && !isGlow) continue
      const tone = isPlainRim
        ? isGlow
          ? palette.main
          : palette.core
        : isGlow
          ? palette.glow
          : isEdge
            ? palette.edge
            : distanceToBody[pixel] <= KI_AURA_CLOAK_CORE_RIM
              ? palette.core
              : distanceToBody[pixel] <= KI_AURA_CLOAK_LIGHT_RIM
                ? palette.light
                : palette.main
      image.data[pixel * 4] = (tone >> 16) & 0xff
      image.data[pixel * 4 + 1] = (tone >> 8) & 0xff
      image.data[pixel * 4 + 2] = tone & 0xff
      image.data[pixel * 4 + 3] =
        isGlow && !isPlainRim ? KI_AURA_CLOAK_GLOW_ALPHA : 255
    }
  }
  texture.getContext().putImageData(image, 0, 0)
  texture.refresh()
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  return key
}

// no lone pixels, one pixel hairs, notches or specks showing past the body
function removeLoosePixels(
  inCloak: Uint8Array,
  distanceToBody: Float32Array,
  width: number
) {
  const around = [-1, 1, -width, width]
  const neighbours = (pixel: number) =>
    around.reduce((count, step) => count + (inCloak[pixel + step] ?? 0), 0)
  let removed = true
  while (removed) {
    removed = false
    for (let pixel = 0; pixel < inCloak.length; pixel++) {
      if (inCloak[pixel] && neighbours(pixel) <= 1) {
        inCloak[pixel] = 0
        removed = true
      }
    }
  }
  for (let pixel = 0; pixel < inCloak.length; pixel++) {
    if (!inCloak[pixel] && neighbours(pixel) >= 3) inCloak[pixel] = 1
  }
  const isShowing = (pixel: number) =>
    inCloak[pixel] === 1 && distanceToBody[pixel] > 0
  const seen = new Uint8Array(inCloak.length)
  for (let start = 0; start < inCloak.length; start++) {
    if (seen[start] || !isShowing(start)) continue
    const speck = [start]
    seen[start] = 1
    for (let index = 0; index < speck.length; index++) {
      for (const step of around) {
        const next = speck[index]! + step
        if (seen[next] || !isShowing(next)) continue
        seen[next] = 1
        speck.push(next)
      }
    }
    if (speck.length > KI_AURA_CLOAK_LOOSE_PIXELS) continue
    for (const pixel of speck) inCloak[pixel] = 0
  }
}

// reading a frame back from a GPU canvas stalls for milliseconds, so each
// atlas is read once and only its alpha is kept
const kiAuraAtlasAlphas = new Map<CanvasImageSource, Uint8Array>()

function getKiAuraAtlasAlpha(source: HTMLImageElement | HTMLCanvasElement) {
  const cachedAlpha = kiAuraAtlasAlphas.get(source)
  if (cachedAlpha) return cachedAlpha
  const canvas = document.createElement("canvas")
  canvas.width = source.width
  canvas.height = source.height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  const alpha = new Uint8Array(source.width * source.height)
  if (context) {
    context.drawImage(source, 0, 0)
    const pixels = context.getImageData(0, 0, source.width, source.height).data
    for (let pixel = 0; pixel < alpha.length; pixel++) {
      alpha[pixel] = pixels[pixel * 4 + 3]
    }
  }
  kiAuraAtlasAlphas.set(source, alpha)
  return alpha
}

function kiAuraNoise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
