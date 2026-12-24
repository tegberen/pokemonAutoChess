import Phaser from "phaser"
import {
  THUNDER_MAX_STRIKES,
  THUNDER_STORM_GATHER_MS,
  THUNDER_STRIKE_STAGGER_MS
} from "../../../../config/game/abilities"
import { Ability } from "../../../../types/enum/Ability"
import { DEPTH } from "../depths"
import type { DebugScene } from "../scenes/debug-scene"
import type GameScene from "../scenes/game-scene"

type StormScene = GameScene | DebugScene
type CloudShape = "CLOUD_LEFT" | "CLOUD_RIGHT" | "CLOUD_PUFF" | "CLOUD_LOW"
type CloudLight = "DARK" | "LIT" | "UNDERLIT" | "RUMBLE"

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

const STEP_MS = 40
const SKY_SHADES = [0, 0.25, 0.5, 0.72, 0.88]
const SKY_SHADE_STEP_MS = 110
const SKY_TINT = 0x9e9e9e
const SKY_STRIKE_TINT = 0xdddddd
const SKY_AFTERGLOW_TINT = 0xb6b6b6
const SKY_SCALE = 6
// the camera shakes, so the sky reaches past the edges of the screen
const SKY_MARGIN = 40
const SKY_HORIZON_SHARE = 0.64

const CLOUD_SCALE = 6
const CLOUD_TRAVEL = 1400
const CLOUD_SLIDE_MS = 560
const CLOUDS_LEAVE_BEFORE_SKY_MS = 400
const CLOUD_LIGHT_REACH = 660
const STORM_LINGER_MS = 350

// x is measured on a view this wide, then stretched to the real one
const LAYOUT_WIDTH = 1950
const CLOUDS: {
  shape: CloudShape
  x: number
  y: number
  delay: number
  inFront: boolean
}[] = [
  { shape: "CLOUD_LOW", x: 400, y: 80, delay: 0, inFront: false },
  { shape: "CLOUD_LOW", x: 1440, y: 60, delay: 60, inFront: false },
  { shape: "CLOUD_LEFT", x: 140, y: 112, delay: 60, inFront: true },
  { shape: "CLOUD_RIGHT", x: 1800, y: 120, delay: 60, inFront: true },
  { shape: "CLOUD_LEFT", x: 520, y: 44, delay: 120, inFront: true },
  { shape: "CLOUD_RIGHT", x: 1460, y: 48, delay: 120, inFront: true },
  { shape: "CLOUD_LEFT", x: 860, y: 0, delay: 200, inFront: true },
  { shape: "CLOUD_RIGHT", x: 1180, y: 0, delay: 200, inFront: true },
  { shape: "CLOUD_PUFF", x: 120, y: 460, delay: 160, inFront: true },
  { shape: "CLOUD_LOW", x: 1800, y: 500, delay: 160, inFront: true }
]
const FINALE_CORES = [
  { x: 300, y: 140 },
  { x: 1660, y: 152 }
]
const FINALE_CORE_SCALE = 4

const RUMBLE_LEAD_MS = 160
const RUMBLE_UNDERLIT_MS = 80
const STRIKE_LIGHT_MS = 200
const AFTERGLOW_MS = 300
// photosensitivity: the whole sky never lights up more than 2.5 times a second,
// however many storms strike at once
const SKY_LIGHT_INTERVAL_MS = 400

const BOLT_SCALES = [4, 6, 8]
const BOLT_WIDTH = 96
const BOLT_HEIGHT = 160
// the bolt's top rows sit inside the glowing core
const BOLT_USABLE_ROWS = 120
const BOLT_SOURCE_Y = 68
const BOLT_FEET_OFFSET = 12
// the column of the bolt's middle, every 10 rows
const BOLT_CENTERS = [
  76, 66, 47, 53, 45, 45, 45, 42, 43, 41, 46, 44, 45, 49, 50, 48
]
const BOLT_TIP = 47
const BOLT_STAGES: { frame: string; start: number; end: number }[] = [
  { frame: "BOLT_THIN", start: 0, end: 40 },
  { frame: "BOLT_THICK", start: 40, end: 160 },
  { frame: "BOLT_THIN", start: 160, end: 240 }
]
const CORE_FADE_MS = 320
const WEATHER_BOLT_SCALE = 2

const BURST_SCALES = [3, 3, 4]
const BURST_FRAME_STARTS = [0, 120, 190]
const BURST_END = 260
const BURST_ORIGIN: [number, number] = [49 / 96, 43.5 / 80]
const BURST_GLOW = 0.6

const stormFrame = (name: string) => `THUNDER_STORM/${name}.png`

const storms = new WeakMap<StormScene, ThunderStorm>()

function boltCenter(row: number) {
  const index = Math.min(BOLT_CENTERS.length - 1, Math.floor(row / 10))
  const next = Math.min(BOLT_CENTERS.length - 1, index + 1)
  const share = (row % 10) / 10
  return BOLT_CENTERS[index] * (1 - share) + BOLT_CENTERS[next] * share
}

// one storm per fight: a new cast keeps it dark instead of gathering a second
class ThunderStorm {
  private readonly sky: Phaser.GameObjects.Image[]
  private readonly clouds: {
    image: Phaser.GameObjects.Image
    shape: CloudShape
    centerX: number
    restX: number
    side: number
    delay: number
    inFront: boolean
    away: number
    awayFrom: number
  }[]
  private elapsed = 0
  private lastStep = -1
  private shade = 0
  private shadeChangedAt = 0
  private leaving = false
  private slideStartedAt = 0
  private leavesAt = 0
  private rumbles: { at: number; cloud: number }[] = []
  private nextRumblingCloud = 0
  private light: { at: number; x: number; everywhere: boolean } | undefined

  constructor(private readonly scene: StormScene) {
    const { width, height } = scene.scale
    this.sky = this.addSky(width, height)
    this.clouds = CLOUDS.map(({ shape, x, y, delay, inFront }) => {
      const image = this.addImage(`${shape}_DARK`, CLOUD_SCALE).setOrigin(0, 0)
      const centerX = (x * width) / LAYOUT_WIDTH
      image.setPosition(0, Math.round(y - image.displayHeight / 2))
      return {
        image,
        shape,
        centerX,
        restX: Math.round(centerX - image.displayWidth / 2),
        side: x < LAYOUT_WIDTH / 2 ? -1 : 1,
        delay,
        inFront,
        away: 1,
        awayFrom: 1
      }
    })
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    this.draw()
  }

  get isOver() {
    return !this.sky[0].active
  }

  gather() {
    this.stayUntil(
      THUNDER_STORM_GATHER_MS +
        (THUNDER_MAX_STRIKES - 1) * THUNDER_STRIKE_STAGGER_MS
    )
    const rumblingClouds = this.clouds.flatMap(({ shape }, index) =>
      shape === "CLOUD_LEFT" ? [index] : []
    )
    for (let strike = 0; strike < THUNDER_MAX_STRIKES; strike++) {
      this.rumbles.push({
        at:
          this.elapsed +
          THUNDER_STORM_GATHER_MS +
          strike * THUNDER_STRIKE_STAGGER_MS -
          RUMBLE_LEAD_MS,
        cloud: rumblingClouds[this.nextRumblingCloud++ % rumblingClouds.length]
      })
    }
  }

  strike([targetX, targetY]: number[], strength: number) {
    this.stayUntil(0)
    const size = Phaser.Math.Clamp(strength, 0, BOLT_SCALES.length - 1)
    const isFinale = size === BOLT_SCALES.length - 1
    const tipY = targetY + BOLT_FEET_OFFSET
    const length = Math.max(0, tipY - BOLT_SOURCE_Y)
    const scale = Math.max(
      BOLT_SCALES[size],
      Math.ceil(length / BOLT_USABLE_ROWS)
    )
    const rows = Math.ceil(length / scale)
    const left = targetX - BOLT_TIP * scale
    const coreX = left + boltCenter(BOLT_HEIGHT - rows) * scale

    if (
      !this.light ||
      this.elapsed - this.light.at >= SKY_LIGHT_INTERVAL_MS
    ) {
      this.light = { at: this.elapsed, x: coreX, everywhere: isFinale }
      if (isFinale) this.showFinaleCores()
    }

    this.showFor(0, BOLT_STAGES[2].end, () =>
      this.addImage("CORE", scale, DEPTH.ABILITY).setPosition(
        coreX,
        BOLT_SOURCE_Y
      )
    )
    BOLT_STAGES.forEach(({ frame, start, end }) =>
      this.showFor(start, end, () =>
        this.addImage(frame, scale, DEPTH.ABILITY)
          .setOrigin(0, 0)
          .setPosition(left, tipY - BOLT_HEIGHT * scale)
          .setCrop(0, BOLT_HEIGHT - rows, BOLT_WIDTH, rows)
      )
    )
    this.showFor(BOLT_STAGES[2].end, CORE_FADE_MS, () =>
      this.addImage("CORE", scale - 2, DEPTH.ABILITY).setPosition(
        coreX,
        BOLT_SOURCE_Y
      )
    )
    this.showBurst(targetX, tipY, BURST_SCALES[size])
    this.draw()
  }

  private stayUntil(strikesOverInMs: number) {
    this.leavesAt = Math.max(
      this.leavesAt,
      this.elapsed + strikesOverInMs + STORM_LINGER_MS
    )
    if (this.leaving) this.slide(false)
  }

  private slide(leaving: boolean) {
    this.leaving = leaving
    this.slideStartedAt = this.elapsed
    this.clouds.forEach((cloud) => {
      cloud.awayFrom = cloud.away
    })
  }

  private update(_time: number, delta: number) {
    if (this.isOver) return this.destroy()
    this.elapsed += delta * this.scene.time.timeScale
    const step = Math.floor(this.elapsed / STEP_MS)
    if (step === this.lastStep) return
    this.lastStep = step
    if (!this.leaving && this.elapsed >= this.leavesAt) this.slide(true)
    const sinceSlide = this.elapsed - this.slideStartedAt
    if (this.leaving && this.shade === 0 && sinceSlide >= CLOUD_SLIDE_MS) {
      return this.destroy()
    }
    this.stepSky(sinceSlide)
    this.draw()
  }

  private stepSky(sinceSlide: number) {
    const clearing = this.leaving && sinceSlide >= CLOUDS_LEAVE_BEFORE_SKY_MS
    const goal = clearing ? 0 : SKY_SHADES.length - 1
    if (
      this.shade === goal ||
      this.elapsed - this.shadeChangedAt < SKY_SHADE_STEP_MS
    ) {
      return
    }
    this.shade += Math.sign(goal - this.shade)
    this.shadeChangedAt = this.elapsed
  }

  private draw() {
    const sinceLight = this.light ? this.elapsed - this.light.at : Infinity
    const tint =
      sinceLight < STRIKE_LIGHT_MS
        ? SKY_STRIKE_TINT
        : sinceLight < AFTERGLOW_MS
          ? SKY_AFTERGLOW_TINT
          : SKY_TINT
    this.sky.forEach((half) =>
      half.setAlpha(SKY_SHADES[this.shade]).setTint(tint)
    )
    this.rumbles = this.rumbles.filter(
      ({ at }) => this.elapsed < at + RUMBLE_LEAD_MS
    )
    this.clouds.forEach((cloud, index) => {
      cloud.away = this.awayShare(cloud.awayFrom, cloud.delay)
      cloud.image
        .setX(Math.round(cloud.restX + cloud.side * cloud.away * CLOUD_TRAVEL))
        .setVisible(!REDUCED_MOTION || this.shade > 1)
        .setFrame(
          stormFrame(`${cloud.shape}_${this.lightOf(index, sinceLight)}`),
          false,
          false
        )
    })
  }

  private awayShare(awayFrom: number, delay: number) {
    if (REDUCED_MOTION) return 0
    const sinceSlide = this.elapsed - this.slideStartedAt
    if (this.leaving) {
      return Math.min(1, awayFrom + (sinceSlide / CLOUD_SLIDE_MS) ** 2)
    }
    // a cloud that is already in place has nothing to wait for
    const progress = Phaser.Math.Clamp(
      (sinceSlide - delay * awayFrom) / CLOUD_SLIDE_MS,
      0,
      1
    )
    return awayFrom * (1 - Phaser.Math.Easing.Cubic.Out(progress))
  }

  private lightOf(index: number, sinceLight: number): CloudLight {
    const { shape, centerX, inFront } = this.clouds[index]
    if (!inFront || REDUCED_MOTION) return "DARK"
    const canGlowBelow = shape !== "CLOUD_LEFT"
    if (this.light && sinceLight < STRIKE_LIGHT_MS) {
      const isNear = Math.abs(centerX - this.light.x) < CLOUD_LIGHT_REACH
      return isNear || this.light.everywhere || !canGlowBelow
        ? "LIT"
        : "UNDERLIT"
    }
    if (sinceLight < AFTERGLOW_MS) return canGlowBelow ? "UNDERLIT" : "DARK"
    const rumble = this.rumbles.find(
      ({ at, cloud }) => cloud === index && this.elapsed >= at
    )
    if (!rumble) return "DARK"
    return this.elapsed - rumble.at < RUMBLE_UNDERLIT_MS ? "UNDERLIT" : "RUMBLE"
  }

  private showFinaleCores() {
    const stretch = this.scene.scale.width / LAYOUT_WIDTH
    FINALE_CORES.forEach(({ x, y }) =>
      this.showFor(0, STRIKE_LIGHT_MS, () =>
        this.addImage("CORE", FINALE_CORE_SCALE).setPosition(x * stretch, y)
      )
    )
  }

  private showBurst(x: number, y: number, scale: number) {
    BURST_FRAME_STARTS.forEach((start, index) => {
      const end = BURST_FRAME_STARTS[index + 1] ?? BURST_END
      const addBurst = () => {
        const burst = this.scene.add
          .image(x, y, "abilities", `${Ability.SHOCKWAVE}/00${index}.png`)
          .setOrigin(...BURST_ORIGIN)
          .setScale(scale)
          .setDepth(DEPTH.ABILITY)
        this.scene.abilitiesVfxGroup?.add(burst)
        return burst
      }
      this.showFor(start, end, addBurst)
      if (index === 0) {
        this.showFor(start, end, () =>
          addBurst().setBlendMode(Phaser.BlendModes.ADD).setAlpha(BURST_GLOW)
        )
      }
    })
  }

  private showFor(
    start: number,
    end: number,
    addImage: () => Phaser.GameObjects.Image
  ) {
    const show = () => {
      if (this.isOver) return
      const image = addImage()
      this.scene.time.delayedCall(end - start, () => image.destroy())
    }
    if (start === 0) show()
    else this.scene.time.delayedCall(start, show)
  }

  // mirrored halves: the sheet's sky is narrower than the screen
  private addSky(width: number, height: number) {
    const skyFrame = this.scene.textures.getFrame(
      "abilities",
      stormFrame("SKY")
    )
    const scale = Math.max(
      SKY_SCALE,
      Math.ceil((height + SKY_MARGIN * 2) / skyFrame.realHeight),
      Math.ceil((width + SKY_MARGIN * 2) / (skyFrame.realWidth * 2))
    )
    const hiddenHeight = skyFrame.realHeight * scale - height
    const top = -Phaser.Math.Clamp(
      Math.round(hiddenHeight * SKY_HORIZON_SHARE),
      SKY_MARGIN,
      hiddenHeight - SKY_MARGIN
    )
    return [0, 1].map((half) =>
      this.addImage("SKY", scale)
        .setOrigin(0, 0)
        .setPosition(half * skyFrame.realWidth * scale - SKY_MARGIN, top)
        .setFlipX(half === 1)
        .setAlpha(0)
    )
  }

  private addImage(name: string, scale: number, depth = DEPTH.STORM_SKY) {
    const image = this.scene.add
      .image(0, 0, "abilities", stormFrame(name))
      .setScale(scale)
      .setDepth(depth)
    this.scene.abilitiesVfxGroup?.add(image)
    return image
  }

  private destroy() {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
    this.sky.forEach((half) => half.destroy())
    this.clouds.forEach(({ image }) => image.destroy())
    if (storms.get(this.scene) === this) storms.delete(this.scene)
  }
}

function stormOver(scene: StormScene) {
  const current = storms.get(scene)
  if (current && !current.isOver) return current
  const storm = new ThunderStorm(scene)
  storms.set(scene, storm)
  return storm
}

export function gatherThunderStorm(scene: StormScene) {
  stormOver(scene).gather()
}

export function strikeFromThunderStorm(
  scene: StormScene,
  target: number[],
  strength: number
) {
  stormOver(scene).strike(target, strength)
}

// the STORM weather's own lightning: one bolt with its cloud, no dark sky
export function strikeWeatherBolt(scene: StormScene, [x, y]: number[]) {
  const tipY = y + BOLT_FEET_OFFSET
  const showFor = (
    start: number,
    end: number,
    frame: string,
    [originX, originY]: [number, number]
  ) =>
    scene.time.delayedCall(start, () => {
      const image = scene.add
        .image(x, tipY, "abilities", frame)
        .setOrigin(originX, originY)
        .setScale(WEATHER_BOLT_SCALE)
        .setDepth(DEPTH.WEATHER_FX)
      scene.time.delayedCall(end - start, () => image.destroy())
    })
  BOLT_STAGES.forEach(({ frame, start, end }) =>
    showFor(start, end, stormFrame(frame), [BOLT_TIP / BOLT_WIDTH, 1])
  )
  const impactAt = BOLT_STAGES[1].start
  BURST_FRAME_STARTS.forEach((start, index) =>
    showFor(
      impactAt + start,
      impactAt + (BURST_FRAME_STARTS[index + 1] ?? BURST_END),
      `${Ability.SHOCKWAVE}/00${index}.png`,
      BURST_ORIGIN
    )
  )
}
