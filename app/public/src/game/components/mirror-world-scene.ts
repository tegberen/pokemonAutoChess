import { t } from "i18next"
import Phaser, { type GameObjects, type Time } from "phaser"
import {
  BOARD_X_START,
  MIRROR_WORLD_ALLY,
  MIRROR_WORLD_FREE_ROLLS_AT,
  MIRROR_WORLD_STAGE
} from "../../../../config"
import type Simulation from "../../../../core/simulation"
import type GameState from "../../../../rooms/states/game-state"
import {
  Orientation,
  PokemonActionState,
  PokemonTint,
  Team
} from "../../../../types/enum/Game"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import MirrorWorldEnergy from "./mirror-world-energy"
import type PokemonSprite from "./pokemon"
import { loadCompressedAtlas } from "./pokemon"
import PokemonSpecial from "./pokemon-special"

const REDUCED_MOTION =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

const GIRATINA_ATLAS = "0487-0001"
const getGiratinaAnim = (orientation: Orientation) =>
  [GIRATINA_ATLAS, PokemonTint.NORMAL, "Idle", "Anim", orientation].join("/")
const GIRATINA_ANIM = getGiratinaAnim(Orientation.DOWNLEFT)
const GIRATINA_LEAVING_ANIM = getGiratinaAnim(Orientation.UPRIGHT)
const SHADOW_SCALE = 12
const SHADOW_FLATTEN = 0.55
const SHADOW_ALPHA = 0.42
const SHADOW_COLOR = 0x080618
const SHADOW_CROSSING_MS = 2200
const SHADOW_ALPHA_STEPS = 5
const SHADOW_PATH = { fromX: 2020, fromY: 40, toX: 60, toY: 900 }

const GIRATINA_SCALE = 6
const GIRATINA_X = 1664
const GIRATINA_Y = 336
const GIRATINA_GLIDE_X = 600
const GIRATINA_GLIDE_Y = -340

const DARKNESS_START_MS = 660
const DARKNESS_MS = 1840
const DARKNESS_STEPS = 12
const DARKNESS_COLOR = [117, 120, 189]
const ENERGY_START_MS = 1660
const SHADOW_START_MS = 1160
const GIRATINA_START_MS = 3320
const GIRATINA_GLIDE_MS = 1840
export const REFLECTIONS_START_MS = 5000
const SHAYMIN_FLIGHT_MS = 1500
const SHAYMIN_START_MS = MIRROR_WORLD_FREE_ROLLS_AT - SHAYMIN_FLIGHT_MS
const SHAYMIN_SPEECH_MS = 4500
const SHAYMIN_FLIGHT_X = 300
const SHAYMIN_FLIGHT_Y = 160

const GIRATINA_RECOIL_MS = 420
const GIRATINA_LEAVE_MS = 1300
const LIGHT_RETURN_MS = 1400

// the board edge beside the player's rows, outside the item column
const SHAYMIN_X = BOARD_X_START - 96
const SHAYMIN_Y = 616

const REFLECTION_TINT = 0xa88feb
// the unit's own colours, darkened towards violet but never washed out
const REFLECTION_COLORS = [
  0.776, -0.097, -0.019, 0, 0,
  -0.042, 0.618, -0.016, 0, 0,
  -0.069, -0.135, 1.124, 0, 0,
  0, 0, 0, 1, 0
]
const REFLECTION_GLOW_COLOR = 0x965aff
const REFLECTION_GLOW_STRENGTH = 3
const REFLECTION_GLOW_SCALE = 0.6
// half the default: looks the same, a full team costs a third as much
const REFLECTION_GLOW_QUALITY = 5
export const REFLECTION_INTERVAL_MS = 250
export const REFLECTION_EMERGE_MS = 1170

// a filter, so rage and every other effect that tints the sprite leaves it on
export function applyReflectionLook({ sprite }: PokemonSprite) {
  if (sprite.scene.game.renderer.type !== Phaser.WEBGL) {
    sprite.setTint(REFLECTION_TINT)
    return
  }
  const filters = sprite.enableFilters().filters?.internal
  filters?.addColorMatrix().colorMatrix.set(REFLECTION_COLORS)
  filters?.addGlow(
    REFLECTION_GLOW_COLOR,
    REFLECTION_GLOW_STRENGTH,
    0,
    REFLECTION_GLOW_SCALE,
    false,
    REFLECTION_GLOW_QUALITY
  )
}

export function isReflectionTeam(
  state: GameState | undefined,
  simulation: Simulation | undefined,
  team: Team
): boolean {
  return (
    state?.hasMirrorWorld === true &&
    state.stageLevel === MIRROR_WORLD_STAGE &&
    team === Team.RED_TEAM &&
    simulation?.redPlayerId === "pve" &&
    state.shownReflectionByPlayerId.has(simulation.bluePlayerId)
  )
}

export default class MirrorWorldScene {
  isArrival = false
  private readonly scene: GameScene
  private objects: GameObjects.GameObject[] = []
  private timers: Time.TimerEvent[] = []
  private shaymin: PokemonSpecial | null = null
  private darkness: GameObjects.Rectangle | null = null
  private energy: MirrorWorldEnergy | null = null
  private giratina: GameObjects.Sprite | null = null
  private hasLeft = false
  private isDestroyed = false

  constructor(scene: GameScene) {
    this.scene = scene
    scene.scale.on("resize", this.fitScreen, this)
  }

  playShadowOnly() {
    if (REDUCED_MOTION) return
    this.withGiratina(() => this.crossShadow())
  }

  arrive() {
    this.isArrival = true
    this.after(SHAYMIN_START_MS, () => this.bringShaymin())
    if (REDUCED_MOTION) {
      this.showArrived()
      return
    }
    this.addDarkness(0)
    this.scene.tweens.addCounter({
      from: 0,
      to: DARKNESS_STEPS,
      delay: DARKNESS_START_MS,
      duration: DARKNESS_MS,
      onUpdate: (tween) =>
        this.setDarkness(Math.round(tween.getValue() ?? 0) / DARKNESS_STEPS)
    })
    this.after(ENERGY_START_MS, () => this.addEnergy(false))
    this.withGiratina(() => {
      this.after(SHADOW_START_MS, () => this.crossShadow())
      this.after(GIRATINA_START_MS, () => this.addGiratina(true))
    })
  }

  showArrived() {
    this.isArrival = true
    this.addDarkness(1)
    this.addEnergy(true)
    this.withGiratina(() => this.addGiratina(false))
  }

  // Shaymin takes its place in the team once the fight starts
  startFight() {
    this.timers.forEach((timer) => timer.remove())
    this.timers = []
    if (this.shaymin) {
      this.scene.tweens.killTweensOf(this.shaymin)
      this.shaymin.destroy()
      this.shaymin = null
    }
  }

  // beaten: Giratina recoils and flies off, and the light comes back
  leave() {
    if (this.hasLeft || !this.isArrival) return
    this.hasLeft = true
    this.energy?.retreat()
    if (REDUCED_MOTION) {
      this.setDarkness(0)
      this.giratina?.destroy()
      return
    }
    this.scene.tweens.addCounter({
      from: DARKNESS_STEPS,
      to: 0,
      delay: GIRATINA_RECOIL_MS,
      duration: LIGHT_RETURN_MS,
      onUpdate: (tween) =>
        this.setDarkness(Math.round(tween.getValue() ?? 0) / DARKNESS_STEPS)
    })
    const giratina = this.giratina
    if (!giratina?.active) return
    this.scene.tweens.killTweensOf(giratina)
    this.scene.tweens.add({
      targets: giratina,
      x: giratina.x + 36,
      y: giratina.y + 28,
      duration: GIRATINA_RECOIL_MS,
      ease: "Cubic.easeOut",
      onComplete: () => {
        if (!giratina.active) return
        if (this.scene.anims.exists(GIRATINA_LEAVING_ANIM)) {
          giratina.play({ key: GIRATINA_LEAVING_ANIM, repeat: -1 })
        }
        this.scene.tweens.add({
          targets: giratina,
          x: GIRATINA_X + GIRATINA_GLIDE_X,
          y: GIRATINA_Y + GIRATINA_GLIDE_Y * 1.6,
          duration: GIRATINA_LEAVE_MS,
          ease: "Cubic.easeIn",
          onComplete: () => giratina.destroy()
        })
      }
    })
  }

  private addEnergy(isSpread: boolean) {
    this.energy = new MirrorWorldEnergy(this.scene, !REDUCED_MOTION, isSpread)
  }

  destroy() {
    this.isDestroyed = true
    this.scene.scale.off("resize", this.fitScreen, this)
    this.startFight()
    this.objects.forEach((object) => {
      this.scene.tweens.killTweensOf(object)
      object.destroy()
    })
    this.objects = []
    this.darkness = null
    this.giratina = null
    this.energy?.destroy()
    this.energy = null
  }

  private fitScreen() {
    const { width, height } = this.scene.scale
    this.darkness?.setSize(width, height)
    this.energy?.fitScreen()
  }

  private after(delay: number, callback: () => void) {
    this.timers.push(
      this.scene.time.delayedCall(delay, () => {
        if (!this.isDestroyed) callback()
      })
    )
  }

  private withGiratina(callback: () => void) {
    if (this.scene.anims.exists(GIRATINA_ANIM)) {
      callback()
      return
    }
    const start = () => {
      if (this.isDestroyed || this.hasLeft) return
      if (!this.scene.sys?.isActive()) return
      this.scene.animationManager?.createPokemonAnimations(
        GIRATINA_ATLAS,
        PokemonTint.NORMAL
      )
      callback()
    }
    if (this.scene.textures.exists(GIRATINA_ATLAS)) start()
    else loadCompressedAtlas(this.scene, GIRATINA_ATLAS).then(start)
  }

  private addGiratinaSprite(x: number, y: number) {
    const sprite = this.scene.add.sprite(x, y, GIRATINA_ATLAS)
    if (this.scene.anims.exists(GIRATINA_ANIM)) {
      sprite.play({ key: GIRATINA_ANIM, repeat: -1 })
    }
    this.objects.push(sprite)
    return sprite
  }

  private crossShadow() {
    const { fromX, fromY, toX, toY } = SHADOW_PATH
    const shadow = this.addGiratinaSprite(fromX, fromY)
      .setScale(SHADOW_SCALE, SHADOW_SCALE * SHADOW_FLATTEN)
      .setTint(SHADOW_COLOR)
      .setTintMode(Phaser.TintModes.FILL)
      .setAlpha(0)
      .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: SHADOW_CROSSING_MS,
      onUpdate: (tween) => {
        if (!shadow.active) return
        const progress = tween.getValue() ?? 0
        shadow.setPosition(
          fromX + (toX - fromX) * progress,
          fromY + (toY - fromY) * progress
        )
        const strength = Math.min(1, progress * 5, (1 - progress) * 5)
        shadow.setAlpha(
          (SHADOW_ALPHA * Math.round(strength * SHADOW_ALPHA_STEPS)) /
            SHADOW_ALPHA_STEPS
        )
      },
      onComplete: () => shadow.destroy()
    })
  }

  private addGiratina(isGliding: boolean) {
    const giratina = this.addGiratinaSprite(
      GIRATINA_X + (isGliding ? GIRATINA_GLIDE_X : 0),
      GIRATINA_Y + (isGliding ? GIRATINA_GLIDE_Y : 0)
    )
      .setScale(GIRATINA_SCALE)
      .setDepth(DEPTH.INANIMATE_OBJECTS)
    this.giratina = giratina
    if (REDUCED_MOTION) {
      giratina.anims.stop()
      return
    }
    const hover = () => {
      if (!giratina.active) return
      this.scene.tweens.add({
        targets: giratina,
        y: GIRATINA_Y + 8,
        duration: 1250,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1
      })
    }
    if (!isGliding) {
      hover()
      return
    }
    this.scene.tweens.add({
      targets: giratina,
      x: GIRATINA_X,
      y: GIRATINA_Y,
      duration: GIRATINA_GLIDE_MS,
      ease: "Cubic.easeOut",
      onComplete: hover
    })
  }

  private addDarkness(level: number) {
    const { width, height } = this.scene.scale
    this.darkness = this.scene.add
      .rectangle(0, 0, width, height, 0xffffff)
      .setOrigin(0, 0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(DEPTH.STORM_SKY)
    this.objects.push(this.darkness)
    this.setDarkness(level)
  }

  private setDarkness(level: number) {
    if (!this.darkness?.active) return
    const [red, green, blue] = DARKNESS_COLOR.map((channel) =>
      Math.round(255 - (255 - channel) * level)
    )
    this.darkness.setFillStyle((red << 16) | (green << 8) | blue)
  }

  private bringShaymin() {
    const shaymin = new PokemonSpecial({
      scene: this.scene,
      x: SHAYMIN_X - (REDUCED_MOTION ? 0 : SHAYMIN_FLIGHT_X) - 24,
      y: SHAYMIN_Y - (REDUCED_MOTION ? 0 : SHAYMIN_FLIGHT_Y) - 24,
      name: MIRROR_WORLD_ALLY,
      orientation: Orientation.RIGHT,
      dialog: t("mirror_world.free_rolls")
    })
    this.shaymin = shaymin
    this.scene.tweens.add({
      targets: shaymin,
      x: SHAYMIN_X,
      y: SHAYMIN_Y,
      duration: SHAYMIN_FLIGHT_MS,
      ease: "Sine.easeOut",
      onComplete: () => {
        if (this.isDestroyed || this.shaymin !== shaymin) return
        shaymin.orientation = Orientation.UPRIGHT
        this.scene.animationManager?.animatePokemon(
          shaymin,
          PokemonActionState.IDLE,
          false
        )
        shaymin.openDetail()
        this.after(SHAYMIN_SPEECH_MS, () => shaymin.closeDetail())
      }
    })
  }
}
