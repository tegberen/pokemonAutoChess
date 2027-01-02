import Phaser from "phaser"
import { PROJECTILE_TIMINGS } from "../../../../config/game/abilities"
import { CELL_HEIGHT, CELL_WIDTH } from "../../../../config/game/board"
import type {
  AbilityAnimation,
  AbilityAnimationArgs
} from "../../../../types/Animation"
import type { Orientation } from "../../../../types/enum/Game"
import { PkmByIndex } from "../../../../types/enum/Pokemon"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import { DEPTH } from "../depths"
import { readFramePixels } from "./abilities-animations"
import { hyperBeamStreaks, prepareHyperBeam } from "./hyper-beam"
import type PokemonSprite from "./pokemon"
import {
  DEFAULT_POKEMON_ANIMATION_CONFIG,
  PokemonAnimations
} from "./pokemon-animations"

type Point = [number, number]

const PIXEL = 2
const STEP_MS = 40
const HOLD_MS = 110
// frames of the Shoot sprite: reared back, then flipped forward to fire
const REARED_BACK_FRAME = 1
const FLIPPED_FORWARD_FRAME = 2
const FIRING_POSE_HELD_FROM_MS = 100
const FIRING_POSE_RELEASED_BEFORE_END_MS = 150
// past any screen edge: the beam has no visible end
const BEAM_LENGTH = 2600
const CHARGE_VIBRATION_FROM_MS = 550
const CHARGE_VIBRATION_PIXELS = 0.5
const CHARGE_VIBRATION_BEAT_MS = 80
const STRUCK_TINT = 0xf06a9a

const REDUCED_MOTION =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

// ImageData words are little endian: alpha, blue, green, red
const rgba = (hex: number, alpha = 255) =>
  ((alpha << 24) |
    ((hex & 0xff) << 16) |
    (hex & 0xff00) |
    ((hex >> 16) & 0xff)) >>>
  0

const INK = rgba(0x1a020a)
const EDGE = rgba(0x580824)
const CRIMSON = rgba(0xa61649)
const PINK = rgba(0xe24e82)
const LIGHT = rgba(0xf798ba)
const WHITE = rgba(0xffe8f0)
const DEEP = rgba(0x680629)
const WINE = rgba(0xa41447)
const ROSE = rgba(0xe0467c)
const PALE = rgba(0xfab0ca)
// the beam's core, an orchid pink, and the lilac thunder wrapped round it
const ORCHID = rgba(0xe896d6)
const FROST = rgba(0xfae4f8)
const SPARK_EDGE = rgba(0xba96ec)
const SPARK_BACK = rgba(0xd0befa)
const SPARK_BODY = rgba(0xf0e8ff)
const SPARK_CORE = rgba(0xffffff)

// where the mouth is in each facing, from the sprite's centre
const MOUTH: Point[] = [
  [0, -14],
  [50, -16],
  [68, -28],
  [48, -74],
  [0, -92],
  [-48, -76],
  [-68, -28],
  [-46, -14]
]

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3
const snapOut = (value: number) =>
  value >= 1 ? 1 : 1 - 2 ** (-9 * clamp(value))
const backIn = (value: number) => {
  const t = clamp(value)
  return t * t * (2.70158 * t - 1.70158)
}
const backOut = (value: number) => {
  const p = clamp(value) - 1
  return 1 + p * p * (2.9 * p + 1.9)
}

function seeded(seed: number) {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    between: (from: number, to: number) => from + (to - from) * next(),
    sign: () => (next() < 0.5 ? -1 : 1)
  }
}

// hard edged drawing on a half resolution canvas, addressed in world pixels
class PixelLayer {
  private texture: Phaser.Textures.CanvasTexture
  private data: ImageData
  private words: Uint32Array
  readonly image: Phaser.GameObjects.Image

  constructor(
    private scene: AbilityAnimationArgs["scene"],
    private key: string,
    private left: number,
    private top: number,
    private width: number,
    private height: number,
    depth: number
  ) {
    this.texture = scene.textures.createCanvas(key, width, height)!
    this.texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
    this.data = this.texture.getContext().createImageData(width, height)
    this.words = new Uint32Array(this.data.data.buffer)
    this.image = scene.add
      .image(left, top, key)
      .setOrigin(0)
      .setScale(PIXEL)
      .setDepth(depth)
  }

  clear() {
    this.words.fill(0)
  }

  flush() {
    this.texture.getContext().putImageData(this.data, 0, 0)
    this.texture.refresh()
  }

  destroy(alreadyDestroying?: Phaser.GameObjects.GameObject) {
    if (this.image !== alreadyDestroying) this.image.destroy()
    if (this.scene.textures.exists(this.key)) {
      this.scene.textures.remove(this.key)
    }
  }

  cell(x: number, y: number, color: number) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
      this.words[y * this.width + x] = color
    }
  }

  column(x: number) {
    return Math.round((x - this.left) / PIXEL)
  }

  row(y: number) {
    return Math.round((y - this.top) / PIXEL)
  }

  polygon(points: Point[], color: number) {
    const local = points.map(
      ([x, y]) =>
        [(x - this.left) / PIXEL, (y - this.top) / PIXEL] as [number, number]
    )
    const ys = local.map(([, y]) => y)
    const from = Math.max(0, Math.floor(Math.min(...ys)))
    const to = Math.min(this.height - 1, Math.ceil(Math.max(...ys)))
    for (let row = from; row <= to; row++) {
      const scan = row + 0.5
      const crossings: number[] = []
      local.forEach(([x0, y0], i) => {
        const [x1, y1] = local[(i + 1) % local.length]!
        if (y0 <= scan !== y1 <= scan) {
          crossings.push(x0 + ((scan - y0) / (y1 - y0)) * (x1 - x0))
        }
      })
      crossings.sort((a, b) => a - b)
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const start = Math.max(0, Math.round(crossings[i]!))
        const end = Math.min(this.width, Math.round(crossings[i + 1]!))
        if (end > start) {
          this.words.fill(
            color,
            row * this.width + start,
            row * this.width + end
          )
        }
      }
    }
  }

  disc(x: number, y: number, radius: number, color: number) {
    if (radius < 1) return
    const centerX = (x - this.left) / PIXEL
    const centerY = (y - this.top) / PIXEL
    const r = radius / PIXEL
    for (let row = Math.floor(centerY - r); row <= centerY + r; row++) {
      const half = Math.sqrt(Math.max(0, r ** 2 - (row - centerY) ** 2))
      for (let col = Math.round(centerX - half); col <= centerX + half; col++) {
        this.cell(col, row, color)
      }
    }
  }

  stroke(points: Point[], from: number, to: number, color: number) {
    const segments = points.length - 1
    for (let i = 0; i < segments; i++) {
      const [x0, y0] = points[i]!
      const [x1, y1] = points[i + 1]!
      const size = Math.max(
        1,
        Math.round((from + ((to - from) * i) / segments) / PIXEL)
      )
      const steps =
        Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / PIXEL) + 1
      for (let k = 0; k <= steps; k++) {
        const col = this.column(x0 + ((x1 - x0) * k) / steps)
        const row = this.row(y0 + ((y1 - y0) * k) / steps)
        const back = Math.floor(size / 2)
        for (let dx = 0; dx < size; dx++) {
          for (let dy = 0; dy < size; dy++) {
            this.cell(col - back + dx, row - back + dy, color)
          }
        }
      }
    }
  }
}

function fractal(
  from: Point,
  to: Point,
  random: ReturnType<typeof seeded>,
  roughness: number
) {
  let points: Point[] = [from, to]
  let offset = Math.hypot(to[0] - from[0], to[1] - from[1]) * roughness
  for (let level = 0; level < 5; level++) {
    const next: Point[] = [points[0]!]
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i]!
      const [x1, y1] = points[i + 1]!
      const length = Math.hypot(x1 - x0, y1 - y0) || 1
      const along = random.between(0.35, 0.65)
      const aside = random.between(-offset, offset)
      next.push(
        [
          x0 + (x1 - x0) * along - ((y1 - y0) / length) * aside,
          y0 + (y1 - y0) * along + ((x1 - x0) / length) * aside
        ],
        [x1, y1]
      )
    }
    points = next
    offset *= 0.52
  }
  return points
}

type BeamFrame = (along: number, aside: number) => Point

function beamFrame([x, y]: Point, angle: number): BeamFrame {
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  return (along, aside) => [
    x + ux * along - uy * aside,
    y + uy * along + ux * aside
  ]
}

// two loose strands wrapped round the beam, each at its own uneven pace
function drawSpiral(
  layer: PixelLayer,
  at: BeamFrame,
  length: number,
  time: number,
  front: boolean
) {
  const runs: [Point, Point][] = []
  for (let strand = 0; strand < 2; strand++) {
    const random = seeded(Math.floor(time / 80) * 7 + strand + 1)
    const twist = strand * Math.PI + random.between(-0.5, 0.5)
    const pace = random.between(0.75, 1.3)
    const stride = () => [8, 12, 20, 26][Math.floor(random.next() * 4)]!
    let previous: Point | undefined
    for (let s = 0; s <= length; s += stride()) {
      const phase =
        (s / 520) * Math.PI * 2 * pace +
        Math.sin(s / 61 + strand * 2.1) * 0.7 -
        time * 0.012 +
        twist
      const reach = (8 + 34 * easeOut(s / 120)) * random.between(0.7, 1.28)
      const kink = s === 0 ? 0 : random.sign() * random.between(3, 13)
      const point = at(
        s + random.between(-6, 6),
        Math.sin(phase) * reach + kink
      )
      if (previous && Math.cos(phase) > 0 === front) {
        runs.push([previous, point])
      }
      previous = point
    }
  }
  const coats: [number, number][] = front
    ? [
        [7, SPARK_EDGE],
        [4, SPARK_BODY],
        [2, SPARK_CORE]
      ]
    : [
        [5, SPARK_EDGE],
        [4, SPARK_BACK]
      ]
  // every edge first, so a joint never cuts the next segment
  for (const [width, color] of coats) {
    for (const run of runs) layer.stroke(run, width, width, color)
  }
}

// a flat bar with Hyper Beam's hand drawn streaks running down it
function drawBar(
  layer: PixelLayer,
  at: BeamFrame,
  length: number,
  half: number,
  age: number
) {
  const bands: [number, number][] = [
    [-4, INK],
    [-2, EDGE],
    [2, CRIMSON],
    [7, PINK],
    [13, ORCHID]
  ]
  for (const [inset, color] of bands) {
    const width = half - inset
    if (width <= 1) continue
    // a stepped round nose at the mouth, straight edges after it
    const outline: Point[] = [
      [-inset, width * 0.45],
      [8, width * 0.45],
      [8, width * 0.72],
      [16, width * 0.72],
      [16, width * 0.9],
      [24, width * 0.9],
      [24, width],
      [length, width]
    ]
    layer.polygon(
      [
        ...outline.map(([s, o]) => at(s, o)),
        ...outline.map(([s, o]) => at(s, -o)).reverse()
      ],
      color
    )
  }
  layer.disc(...at(4, 0), half * 0.7, ORCHID)
  layer.disc(...at(4, 0), half * 0.42, FROST)

  const { frames, width, frameMs } = hyperBeamStreaks()
  const streak = frames[Math.floor(age / frameMs) % frames.length]
  if (!streak) return
  const rows = streak.length / width
  const span = width * PIXEL
  const thickness = Math.max(2, Math.floor(half * 0.8) * 2)
  const shift = (Math.floor((age * 0.9) / 2) * 2) % span
  // finer than a cell, so a diagonal beam leaves no holes
  for (let s = 16; s < length; s += 1.4) {
    const along = (((s - 16 - shift) % span) + span) % span
    const column = width - 1 - Math.floor(along / PIXEL)
    for (let o = -thickness / 2; o < thickness / 2; o += 1.4) {
      if (Math.abs(o) > half ) continue
      const row = Math.floor(((o + thickness / 2) / thickness) * rows)
      if (streak[row * width + column]) {
        const [x, y] = at(s, o)
        layer.cell(layer.column(x), layer.row(y), FROST)
      }
    }
  }
}

function drawBeam(
  layer: PixelLayer,
  muzzle: Point,
  angle: number,
  length: number,
  age: number,
  sparkTime: number
) {
  const { duration } = PROJECTILE_TIMINGS.OBLIVION_WING
  const closing = 1 - backIn((age - (duration - 220)) / 220)
  const beat = REDUCED_MOTION ? 0 : Math.floor(age / 80) % 2
  const half = (age < 170 && !REDUCED_MOTION ? 26 : 20 + 2 * beat) * closing
  if (half < 2) return

  const at = beamFrame(muzzle, angle)
  const crackling = duration - age >= 120
  const time = REDUCED_MOTION ? 0 : sparkTime
  if (crackling) drawSpiral(layer, at, length, time, false)
  drawBar(layer, at, length, half, age)
  if (crackling) drawSpiral(layer, at, length, time, true)
}

function drawMote(layer: PixelLayer, x: number, y: number, radius: number) {
  if (radius < 5) return
  layer.disc(x, y, radius + 2, DEEP)
  layer.disc(x, y, radius, ROSE)
  layer.disc(x, y, radius * 0.62, PALE)
  layer.disc(x, y, radius * 0.3, WHITE)
}

function drawArc(
  layer: PixelLayer,
  from: Point,
  to: Point,
  seed: number,
  width: number
) {
  const points = fractal(from, to, seeded(seed), 0.17)
  layer.stroke(points, width + 6, 3, DEEP)
  layer.stroke(points, width + 2, 2, WINE)
  layer.stroke(points, width, 1, PALE)
}

// a banded ball with two pairs of curved arms spinning opposite ways
function drawSwirlingBall(
  layer: PixelLayer,
  [x, y]: Point,
  fullRadius: number,
  time: number
) {
  const radius = fullRadius * (Math.floor(time / 80) % 2 ? 1 : 0.93)
  const bands: [number, number, number, number][] = [
    [1, 6, 0, INK],
    [1, 3, 0, EDGE],
    [1, 0, 0, CRIMSON],
    [0.8, 0, 0.1, PINK],
    [0.52, 0, 0.2, LIGHT],
    [0.26, 0, 0.28, WHITE]
  ]
  for (const [scale, extra, offset, color] of bands) {
    layer.disc(
      x - radius * offset,
      y - radius * offset,
      radius * scale + extra,
      color
    )
  }
  if (radius < 9) return

  const turn = Math.floor(time / 80) * 0.55
  const rings: [number, number, number][] = [
    [1.34, LIGHT, turn],
    [1.62, PINK, 2.4 - turn]
  ]
  for (const [reach, color, start] of rings) {
    for (const arm of [0, Math.PI]) {
      const edge = (i: number, inset: number): Point => {
        const a = start + arm + i * 0.17
        const r = radius * reach - inset
        return [x + Math.cos(a) * r, y + Math.sin(a) * r]
      }
      const steps = Array.from({ length: 10 }, (_, i) => i)
      layer.polygon(
        [
          ...steps.map((i) => edge(i, 0)),
          ...steps
            .map((i) => edge(i, 6 * Math.sin((Math.PI * i) / 9) + 1))
            .reverse()
        ],
        color
      )
    }
  }
}

function drawCharge(layer: PixelLayer, muzzle: Point, time: number) {
  const { windup } = PROJECTILE_TIMINGS.OBLIVION_WING
  const [x, y] = muzzle
  const progress = clamp(time / (windup - 120))
  const step = Math.floor(time / 70)

  // thunder sparks crackling all round, jumping inwards as the ball builds
  for (let k = 0; k < 4 + Math.floor(6 * progress); k++) {
    const random = seeded(step * 53 + k)
    const angle = random.between(0, 6.28)
    const radius = random.between(34, 92) * (1 - 0.35 * progress)
    const length = random.between(14, 30)
    const heading = angle + Math.PI + random.between(-1.1, 1.1)
    const from: Point = [
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius * 0.85
    ]
    drawArc(
      layer,
      from,
      [
        from[0] + Math.cos(heading) * length,
        from[1] + Math.sin(heading) * length
      ],
      step * 61 + k,
      3
    )
  }

  const reach = 46 + 34 * easeOut(progress)
  for (const side of [-1, 1]) {
    const random = seeded(step * 7 + side)
    drawArc(
      layer,
      [x + side * 6, y],
      [x + side * reach, y + random.between(-12, 12) + (step % 2 ? 6 : -6)],
      step * 17 + side,
      3 + Math.floor(3 * progress)
    )
  }

  let radius = 4 + 15 * easeOut(progress)
  if (time >= windup - 110) {
    radius *= 1 - 0.3 * easeOut((time - (windup - 110)) / 110)
  }
  if (time >= windup) radius *= 1.35

  drawSwirlingBall(layer, muzzle, radius, time)
}

function drawEnergyGained(
  layer: PixelLayer,
  [x, y]: Point,
  sinceHealStarts: number
) {
  const from: Point[] = [
    [-62, -40],
    [54, -54],
    [-36, -88],
    [34, -82],
    [-4, -106]
  ]
  from.forEach(([dx, dy], k) => {
    const age = sinceHealStarts - k * 75
    if (age <= 0 || age >= 330) return
    const u = (age / 330) ** 1.8
    drawMote(
      layer,
      x + dx * (1 - u),
      y + dy * (1 - u),
      u < 0.75 ? 7 : 28 * (1 - u)
    )
  })
}

const silhouettes = new Map<string, boolean[][]>()

// two pixels hugging the caster, the outer one breathing
function drawRim(
  scene: AbilityAnimationArgs["scene"],
  layer: PixelLayer,
  caster: PokemonSprite,
  time: number,
  power: number
) {
  const { sprite } = caster
  const { texture, frame } = sprite
  const key = `${texture.key}:${frame.name}`
  let mask = silhouettes.get(key)
  if (!mask) {
    const pixels = readFramePixels(scene, texture.key, frame.name)
    if (!pixels) return
    mask = Array.from({ length: pixels.height }, (_, y) =>
      Array.from(
        { length: pixels.width },
        (_, x) => pixels.data[(y * pixels.width + x) * 4 + 3]! > 60
      )
    )
    silhouettes.set(key, mask)
  }
  const scale = sprite.scaleX * caster.scaleX
  const left = layer.column(
    caster.x + sprite.x * caster.scaleX - sprite.originX * frame.realWidth * scale
  )
  const top = layer.row(
    caster.y +
      sprite.y * caster.scaleY -
      sprite.originY * frame.realHeight * scale
  )
  const cells = Math.max(1, Math.round(scale / PIXEL))
  const solid = (x: number, y: number) => mask![y]?.[x] === true
  const near = (x: number, y: number, reach: number) => {
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        if (solid(x + dx, y + dy)) return true
      }
    }
    return false
  }
  const beat = 0.5 + 0.5 * Math.sin(time / 110)
  const inner = rgba(0xfab0ca, Math.round((170 + 60 * beat) * power))
  const outer = rgba(0xe0467c, Math.round((60 + 110 * beat) * power))
  for (let y = -2; y < mask.length + 2; y++) {
    for (let x = -2; x < mask[0]!.length + 2; x++) {
      if (solid(x, y) || !near(x, y, 2)) continue
      const color = near(x, y, 1) ? inner : outer
      for (let dx = 0; dx < cells; dx++) {
        for (let dy = 0; dy < cells; dy++) {
          layer.cell(left + x * cells + dx, top + y * cells + dy, color)
        }
      }
    }
  }
}

type Struck = {
  target: PokemonSprite
  x: number
  y: number
  scaleX: number
  scaleY: number
  tint: number
}

function struckPose(time: number) {
  const { windup, impact, duration } = PROJECTILE_TIMINGS.OBLIVION_WING
  const hit = windup + impact
  const stop = windup + duration
  const after = time - hit - HOLD_MS
  if (time < hit) return { push: 0, squash: 0, shake: 0, flushed: false }
  if (after < 0) return { push: 6, squash: 1, shake: 0, flushed: true }
  return {
    push:
      time >= stop - 180
        ? 24 * (1 - backOut((time - (stop - 180)) / 320))
        : 6 + 18 * backOut(after / 180),
    squash: 1 - backOut(after / 260),
    shake: time < stop - 180 ? (Math.floor(time / 40) % 2 ? 3 : -3) : 0,
    flushed: after < 200
  }
}

// only swaps between the sprite's own tint and ours, never over another effect's
function flush(sprite: Phaser.GameObjects.Sprite, tint: number, on: boolean) {
  const from = on ? tint : STRUCK_TINT
  if (sprite.tintTopLeft === from) sprite.setTint(on ? STRUCK_TINT : tint)
}

function release(struck: Struck) {
  const { target, x, y, scaleX, scaleY, tint } = struck
  if (!target.sprite?.active) return
  target.sprite.setPosition(x, y).setScale(scaleX, scaleY)
  flush(target.sprite, tint, false)
}

let casts = 0

export const oblivionWingAnimation: AbilityAnimation = (args) => {
  const { scene, flip, casterId, pokemonsOnBoard } = args
  const caster =
    pokemonsOnBoard.find((sprite) => sprite.id === casterId) ??
    pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.positionX &&
        sprite.positionY === args.positionY
    )
  if (!caster) return

  const { windup, impact, duration, heal } = PROJECTILE_TIMINGS.OBLIVION_WING
  const stop = windup + duration
  const healStarts = windup + impact + heal - 400
  const total = windup + 1100

  const [fromX, fromY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [toX, toY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const angle = Math.atan2(toY - fromY, toX - fromX)
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  // the server only tells diagonal from straight: face along the beam itself
  const facing = (Math.round(2 - angle / (Math.PI / 4)) + 8) % 8
  const animations = {
    ...DEFAULT_POKEMON_ANIMATION_CONFIG,
    ...PokemonAnimations[PkmByIndex[caster.pokemon.index]]
  }
  const showShootFrame = (index: number) => {
    const { anims } = caster.sprite
    const frame = anims.currentAnim?.frames[index]
    if (!frame) return
    anims.setCurrentFrame(frame)
    anims.accumulator = 0
    anims.nextTick = frame.duration || anims.msPerFrame
  }
  const rearBack = () => {
    caster.orientation = String(facing) as Orientation
    caster.animationLocked = false
    scene.animationManager?.play(caster, animations.ability, {
      flip: false,
      lock: true,
      repeat: 0
    })
    // an attack animation leaves its speed on the sprite
    caster.sprite.anims.timeScale = 1
    caster.sprite.anims.pause()
    showShootFrame(REARED_BACK_FRAME)
  }

  const corners = [
    transformEntityCoordinates(0, 0, flip),
    transformEntityCoordinates(7, 5, flip)
  ]
  const left = Math.min(...corners.map(([x]) => x)) - CELL_WIDTH
  const top = Math.min(...corners.map(([, y]) => y)) - CELL_HEIGHT
  const right = Math.max(...corners.map(([x]) => x)) + CELL_WIDTH
  const bottom = Math.max(...corners.map(([, y]) => y)) + CELL_HEIGHT
  const width = Math.ceil((right - left) / PIXEL)
  const height = Math.ceil((bottom - top) / PIXEL)

  prepareHyperBeam(scene)
  casts++
  // the beam leaves the board, so its layer covers all the camera shows
  const view = scene.cameras.main.worldView
  const viewLeft = Math.floor(Math.min(left, view.x))
  const viewTop = Math.floor(Math.min(top, view.y))
  const under = new PixelLayer(
    scene,
    `oblivion-wing-under-${casts}`,
    viewLeft,
    viewTop,
    Math.ceil((Math.max(right, view.right) - viewLeft) / PIXEL),
    Math.ceil((Math.max(bottom, view.bottom) - viewTop) / PIXEL),
    DEPTH.ABILITY_BELOW_POKEMON
  )
  const over = new PixelLayer(
    scene,
    `oblivion-wing-over-${casts}`,
    left,
    top,
    width,
    height,
    DEPTH.ABILITY
  )

  let struck: Struck[] | undefined
  let fired = false
  let ended = false

  // the image whose destroy event brought us here must not be destroyed again
  const end = (alreadyDestroying?: Phaser.GameObjects.GameObject) => {
    if (ended) return
    ended = true
    timer.remove()
    if (caster.sprite) caster.sprite.x = restingSpriteX
    caster.sprite?.anims?.resume()
    if (!fired) caster.animationLocked = false
    struck?.forEach(release)
    under.destroy(alreadyDestroying)
    over.destroy(alreadyDestroying)
  }

  const strikeTargets = () => {
    const casterTeam = "team" in caster.pokemon && caster.pokemon.team
    return pokemonsOnBoard
      .filter((target) => {
        if (!target.sprite?.active || !("team" in target.pokemon)) return false
        const dx = target.x - fromX
        const dy = target.y - fromY
        return (
          target.pokemon.team !== casterTeam &&
          dx * ux + dy * uy > CELL_WIDTH / 2 &&
          Math.abs(dy * ux - dx * uy) < CELL_WIDTH * 0.6
        )
      })
      .map((target) => ({
        target,
        x: target.sprite.x,
        y: target.sprite.y,
        scaleX: target.sprite.scaleX,
        scaleY: target.sprite.scaleY,
        tint: target.sprite.tintTopLeft
      }))
  }

  const draw = (time: number) => {
    // a hitstop: only the drawn effect freezes
    const hit = windup + impact
    const frozen = time >= hit && time < hit + HOLD_MS ? hit : time
    under.clear()
    over.clear()

    const centerX = caster.x + caster.sprite.x * caster.scaleX
    const centerY = caster.y + caster.sprite.y * caster.scaleY

    const [mouthX, mouthY] = MOUTH[facing]!
    const muzzle: Point = [
      centerX + mouthX - ux * 10,
      centerY + mouthY - uy * 10
    ]

    if (time >= windup && time < stop) {
      const length = BEAM_LENGTH * snapOut((time - windup) / impact)
      drawBeam(under, muzzle, angle, length, time - windup, frozen)
    }

    // gone with the beam: it does not return while the heal flies in
    if (time < stop + 260) {
      const rimPower = easeOut(time / 420) * (1 - clamp((time - stop) / 260))
      drawRim(scene, over, caster, time, rimPower)
    }

    if (time < windup + 60) drawCharge(over, muzzle, time)
    drawEnergyGained(over, [centerX + 6, centerY - 20], time - healStarts)

    if (time >= hit && !REDUCED_MOTION) {
      struck ??= strikeTargets()
      const pose = struckPose(time)
      struck.forEach(({ target, x, y, scaleX, scaleY, tint }) => {
        if (!target.sprite?.active) return
        target.sprite.setPosition(
          x + ux * pose.push - uy * pose.shake,
          y + uy * pose.push + ux * pose.shake
        )
        target.sprite.setScale(
          scaleX * (1 - 0.3 * pose.squash),
          scaleY * (1 + 0.22 * pose.squash)
        )
        flush(target.sprite, tint, pose.flushed)
      })
    }

    under.flush()
    over.flush()
  }

  const restingSpriteX = caster.sprite.x
  const vibrate = (time: number) => {
    const charging =
      !REDUCED_MOTION && time >= CHARGE_VIBRATION_FROM_MS && time < windup
    const side = Math.floor(time / CHARGE_VIBRATION_BEAT_MS) % 2 ? 1 : -1
    caster.sprite.x =
      restingSpriteX + (charging ? side * CHARGE_VIBRATION_PIXELS : 0)
  }

  let elapsed = 0
  const timer = scene.time.addEvent({
    delay: STEP_MS,
    loop: true,
    callback: () => {
      elapsed += STEP_MS
      const koBeforeFiring =
        elapsed < windup &&
        "hp" in caster.pokemon &&
        (caster.pokemon.hp as number) <= 0
      if (elapsed >= total || !caster.active || koBeforeFiring) return end()
      if (!fired && elapsed >= windup) {
        fired = true
        showShootFrame(FLIPPED_FORWARD_FRAME)
      }
      if (
        !fired ||
        (elapsed >= windup + FIRING_POSE_HELD_FROM_MS &&
          elapsed < stop - FIRING_POSE_RELEASED_BEFORE_END_MS)
      ) {
        caster.sprite.anims?.pause()
      } else {
        caster.sprite.anims?.resume()
      }
      vibrate(elapsed)
      draw(elapsed)
    }
  })
  for (const { image } of [under, over]) {
    image.once(Phaser.GameObjects.Events.DESTROY, () => end(image))
  }
  scene.abilitiesVfxGroup?.add(under.image)
  scene.abilitiesVfxGroup?.add(over.image)
  rearBack()
  draw(0)
}
