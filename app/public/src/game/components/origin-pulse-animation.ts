import Phaser from "phaser"
import { PROJECTILE_TIMINGS } from "../../../../config/game/abilities"
import type {
  AbilityAnimation,
  AbilityAnimationArgs
} from "../../../../types/Animation"
import { Ability } from "../../../../types/enum/Ability"
import { Pkm } from "../../../../types/enum/Pokemon"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import { DEPTH } from "../depths"
import { readFramePixels } from "./abilities-animations"
import type PokemonSprite from "./pokemon"

type Rgb = [number, number, number]

type WavePalette = {
  edge: Rgb
  deep: Rgb
  body: Rgb
  light: Rgb
  pale: Rgb
  foam: Rgb
}

type CastPalette = {
  core: number
  ice: number
  glow: number
  shade: number
}

const WATER_WAVE: WavePalette = {
  edge: [16, 62, 140],
  deep: [30, 130, 225],
  body: [48, 172, 238],
  light: [80, 224, 248],
  pale: [170, 240, 250],
  foam: [255, 255, 255]
}

const PRIMAL_WAVE: WavePalette = {
  edge: [25, 20, 80],
  deep: [40, 37, 106],
  body: [59, 56, 134],
  light: [90, 81, 153],
  pale: [119, 182, 225],
  foam: [255, 222, 80]
}

const WATER_CAST: CastPalette = {
  core: 0xffffff,
  ice: 0xd0f8fa,
  glow: 0x50e0f8,
  shade: 0x1e82e1
}

const PRIMAL_CAST: CastPalette = {
  core: 0xffffff,
  ice: 0xfff3ad,
  glow: 0xffde28,
  shade: 0xdea014
}

const WAVE_FRAMES = 4
const WAVE_FRAME_MS = 1000 / 24
const CURRENTS = [
  { x: 4, y: 11, length: 46, wave: 3.2, phase: 0 },
  { x: 38, y: 21, length: 58, wave: 2.4, phase: 2.1 },
  { x: 77, y: 14, length: 40, wave: 3.8, phase: 4 },
  { x: 100, y: 24, length: 30, wave: 1.8, phase: 1 },
  { x: 60, y: 8, length: 24, wave: 1.5, phase: 3 }
]
const SPARKS_BY_FRAME: [number, number][][] = [
  [
    [24, 9],
    [88, 22]
  ],
  [[56, 20]],
  [
    [40, 17],
    [94, 17]
  ],
  [[72, 11]]
]
const SPARK_STEPS = [
  [4, -3],
  [3, 4],
  [6, -3]
] as const

const CAST_PIXEL = 2
const CAST_STEP_MS = 60
const CAST_BURST_MS = 360

const REDUCED_MOTION =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

const markingsCache = new Map<string, [number, number][]>()

function waveTextureKey(primal: boolean, frame: number) {
  return `origin-pulse-${primal ? "primal" : "water"}-${frame}`
}

function paintWave(
  source: ImageData,
  frame: number,
  palette: WavePalette,
  sparks: boolean
) {
  const { width, height, data } = source
  const wave = new ImageData(width, height)
  const opaque = (x: number, y: number) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < height &&
    data[(y * width + x) * 4 + 3] === 255
  const onEdge = (x: number, y: number) =>
    !opaque(x - 1, y) ||
    !opaque(x + 1, y) ||
    !opaque(x, y - 1) ||
    !opaque(x, y + 1)
  const put = (x: number, y: number, [r, g, b]: Rgb) => {
    wave.data.set([r, g, b, 255], (y * width + x) * 4)
  }
  const paintInside = (x: number, y: number, color: Rgb) => {
    const wrapped = ((x % width) + width) % width
    if (opaque(wrapped, y) && !onEdge(wrapped, y)) put(wrapped, y, color)
  }

  const brightness = new Map<string, number>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255) continue
    const tone = `${data[i]},${data[i + 1]},${data[i + 2]}`
    brightness.set(tone, (brightness.get(tone) ?? 0) + 1)
  }
  const sourceTones = [...brightness]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tone]) => tone.split(",").map(Number) as Rgb)
    .sort((a, b) => b[0] + b[1] + b[2] - (a[0] + a[1] + a[2]))
  const replacements = [palette.body, palette.deep, palette.light, palette.pale]

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!opaque(x, y)) continue
      const i = (y * width + x) * 4
      const distances = sourceTones.map(
        ([r, g, b]) =>
          (r - data[i]!) ** 2 +
          (g - data[i + 1]!) ** 2 +
          (b - data[i + 2]!) ** 2
      )
      const nearest = distances.indexOf(Math.min(...distances))
      put(x, y, onEdge(x, y) ? palette.edge : replacements[nearest]!)
    }
  }

  CURRENTS.forEach((current) => {
    for (let k = 0; k < current.length; k++) {
      const progress = k / current.length
      const x = current.x + k + frame * 8
      const y = Math.round(
        current.y + current.wave * Math.sin(progress * 5.2 + current.phase)
      )
      const thickness = Math.round(
        2.6 * Math.sin(Math.PI * progress ** 1.5)
      )
      for (let t = 0; t <= thickness; t++) {
        const crest = t === 0 && progress > 0.45
        paintInside(x, y + t, crest ? palette.foam : palette.pale)
      }
      if (thickness > 1) paintInside(x, y + thickness + 1, palette.deep)
    }
  })

  for (let x = 0; x < width; x++) {
    let top = 0
    while (top < height && !opaque(x, top)) top++
    const lip = (((x - frame * 8) % 29) + 29) % 29
    if (top === height || lip >= 15) continue
    const depth = 1 + (lip > 7 ? 1 : 0) + (lip > 11 ? 1 : 0)
    for (let t = 1; t <= depth; t++) paintInside(x, top + t, palette.foam)
  }

  if (sparks) {
    const yellow: Rgb = [255, 240, 40]
    const inset = (x: number, y: number) =>
      [-2, 0, 2].every((dx) => [-2, 0, 2].every((dy) => opaque(x + dx, y + dy)))
    SPARKS_BY_FRAME[frame]!.forEach(([startX, startY]) => {
      let x = startX
      let y = startY
      SPARK_STEPS.forEach(([dx, dy], step) => {
        const length = Math.max(Math.abs(dx), Math.abs(dy))
        for (let k = 0; k <= length; k++) {
          const px = x + Math.round((dx * k) / length)
          const py = y + Math.round((dy * k) / length)
          const corner = k === length && step < 2
          if (inset(px, py)) {
            put(px, py, corner ? [255, 255, 255] : yellow)
          }
        }
        x += dx
        y += dy
      })
    })
  }

  return wave
}

export function prepareOriginPulse(scene: AbilityAnimationArgs["scene"]) {
  if (scene.textures.exists(waveTextureKey(true, WAVE_FRAMES - 1))) return true
  for (let frame = 0; frame < WAVE_FRAMES; frame++) {
    const source = readFramePixels(
      scene,
      "abilities",
      `${Ability.ORIGIN_PULSE}/00${frame}.png`
    )
    if (!source) return false
    for (const primal of [false, true]) {
      const key = waveTextureKey(primal, frame)
      if (scene.textures.exists(key)) continue
      const texture = scene.textures.createCanvas(
        key,
        source.width,
        source.height
      )
      if (!texture) return false
      const palette = primal ? PRIMAL_WAVE : WATER_WAVE
      texture
        .getContext()
        .putImageData(paintWave(source, frame, palette, primal), 0, 0)
      texture.refresh()
      texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
    }
  }
  return true
}

function markingPixels(
  scene: AbilityAnimationArgs["scene"],
  { texture, frame }: Phaser.GameObjects.Sprite,
  primal: boolean
) {
  const key = `${texture.key}:${frame.name}`
  let pixels = markingsCache.get(key)
  if (pixels) return pixels
  const image = readFramePixels(scene, texture.key, frame.name)
  pixels = []
  for (let i = 0; image && i < image.data.length; i += 4) {
    const [r, g, b, a] = image.data.subarray(i, i + 4) as unknown as number[]
    const isMarking = primal
      ? (r === 255 && g === 243 && b === 173) ||
        (r === 245 && g === 194 && b === 107)
      : r! > 140 && g! < 110 && b! < 110
    if (a && isMarking) {
      pixels.push([(i / 4) % image.width, Math.floor(i / 4 / image.width)])
    }
  }
  markingsCache.set(key, pixels)
  return pixels
}

function lightMarkings(
  scene: AbilityAnimationArgs["scene"],
  graphics: Phaser.GameObjects.Graphics,
  caster: PokemonSprite,
  palette: CastPalette,
  primal: boolean,
  elapsedMs: number
) {
  const sprite = caster.sprite
  const scale = sprite.scaleX * caster.scaleX
  const left = caster.x + sprite.x * caster.scaleX
  const top = caster.y + sprite.y * caster.scaleY
  const originX = sprite.originX * sprite.frame.realWidth
  const originY = sprite.originY * sprite.frame.realHeight
  const charge = Math.min(1, elapsedMs / 480)
  markingPixels(scene, sprite, primal).forEach(([x, y]) => {
    if (x / sprite.frame.realWidth >= charge * 1.2) return
    const wave = ((((x + y) * 2 - elapsedMs / 6) % 40) + 40) % 40
    graphics.fillStyle(
      wave < 10 ? palette.core : wave < 20 ? palette.ice : palette.glow
    )
    graphics.fillRect(
      left + (x - originX) * scale,
      top + (y - originY) * scale,
      scale,
      scale
    )
  })
}

function strokeNeedle(
  graphics: Phaser.GameObjects.Graphics,
  halo: Phaser.GameObjects.Graphics,
  from: { x: number; y: number },
  to: { x: number; y: number },
  core: number,
  edge: number,
  width = 1
) {
  const steps =
    Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / CAST_PIXEL) + 1
  const layers = [
    { color: edge, thickness: 1.3 + width, trim: 0 },
    { color: core, thickness: 0.4 + width * 0.6, trim: 0.15 }
  ]
  layers.forEach(({ color, thickness, trim }) => {
    graphics.fillStyle(color)
    halo.fillStyle(color)
    for (let i = 0; i <= steps; i++) {
      const k = i / steps
      if (k < trim || k > 1 - trim) continue
      const radius = Math.round(thickness * Math.sin(Math.PI * k ** 0.6))
      const x = Math.round((from.x + (to.x - from.x) * k) / CAST_PIXEL)
      const y = Math.round((from.y + (to.y - from.y) * k) / CAST_PIXEL)
      for (let row = -radius; row <= radius; row++) {
        const half = Math.round(Math.sqrt(radius ** 2 - row ** 2))
        const rect = [
          (x - half) * CAST_PIXEL,
          (y + row) * CAST_PIXEL,
          (half * 2 + 1) * CAST_PIXEL,
          CAST_PIXEL
        ] as const
        graphics.fillRect(...rect)
        halo.fillRect(
          rect[0] - CAST_PIXEL * 2,
          rect[1],
          rect[2] + CAST_PIXEL * 4,
          rect[3]
        )
      }
    }
  })
}

function drawGlint(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  arms: number,
  palette: CastPalette
) {
  const bar = (length: number, color: number) => {
    graphics.fillStyle(color)
    graphics.fillRect(
      x - length * CAST_PIXEL,
      y,
      (length * 2 + 1) * CAST_PIXEL,
      CAST_PIXEL
    )
    graphics.fillRect(
      x,
      y - length * CAST_PIXEL,
      CAST_PIXEL,
      (length * 2 + 1) * CAST_PIXEL
    )
  }
  bar(arms, palette.glow)
  bar(Math.floor(arms / 2), palette.core)
}

function playOriginPulseCast(
  scene: AbilityAnimationArgs["scene"],
  addToFight: (object: Phaser.GameObjects.Graphics) => void,
  caster: PokemonSprite,
  primal: boolean
) {
  const windup = PROJECTILE_TIMINGS.ORIGIN_PULSE.windup
  const palette = primal ? PRIMAL_CAST : WATER_CAST
  const isKyogre =
    caster.pokemon.name === Pkm.KYOGRE ||
    caster.pokemon.name === Pkm.PRIMAL_KYOGRE
  const restingY = caster.sprite.y
  const halo = scene.add
    .graphics()
    .setDepth(DEPTH.ABILITY)
    .setAlpha(0.22)
    .setBlendMode(Phaser.BlendModes.ADD)
  const graphics = scene.add.graphics().setDepth(DEPTH.ABILITY)
  addToFight(halo)
  addToFight(graphics)

  const rushes = Array.from({ length: 14 }, () => ({
    angle: Math.random() * Math.PI * 2,
    start: Math.random() * 300
  }))

  const end = () => {
    graphics.destroy()
    halo.destroy()
    if (caster.sprite?.active) caster.sprite.y = restingY
  }

  let lastStep = -1
  scene.tweens.addCounter({
    from: 0,
    to: windup + CAST_BURST_MS,
    duration: windup + CAST_BURST_MS,
    onUpdate: (tween) => {
      if (!graphics.active || !caster.active) return
      const time = (tween.getValue() ?? 0) as number
      const sinceRelease = time - windup

      if (isKyogre && !REDUCED_MOTION) {
        let lift = 0
        if (sinceRelease < 0) {
          lift = -24 * Math.sin(Math.min(1, time / 520) * (Math.PI / 2))
        } else if (sinceRelease < 80) {
          lift = -24 + (36 * sinceRelease) / 80
        } else if (sinceRelease < 240) {
          lift = 12 * (1 - (sinceRelease - 80) / 160)
        }
        caster.sprite.y = restingY + lift
      }

      const step = Math.floor(time / CAST_STEP_MS)
      if (step === lastStep) return
      lastStep = step
      const elapsed = step * CAST_STEP_MS
      const u = elapsed - windup
      graphics.clear()
      halo.clear()
      const centerX = caster.x
      const centerY = caster.y
      const around = (angle: number, radius: number, squash: number) => ({
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius * squash
      })

      if (isKyogre && u < 300) {
        lightMarkings(scene, graphics, caster, palette, primal, elapsed)
      }

      if (u < 0) {
        rushes.forEach(({ angle, start }, n) => {
          const progress = (elapsed - start) / 260
          if (progress < 0 || progress >= 1) return
          const inner = 190 * (1 - progress) ** 1.6 + 26
          strokeNeedle(
            graphics,
            halo,
            around(angle, inner, 0.75),
            around(angle, inner + 20 + 40 * progress, 0.75),
            n % 4 === 0 ? palette.core : palette.ice,
            n % 3 ? palette.glow : palette.shade
          )
        })
        const size = Math.floor(1 + 11 * (elapsed / windup) ** 2)
        drawGlint(
          graphics,
          centerX + 30,
          centerY - 14,
          size + (step % 2) * 2,
          palette
        )
      } else if (u < CAST_BURST_MS) {
        const progress = u / CAST_BURST_MS
        for (let n = 0; n < 10; n++) {
          const angle = (n / 10) * Math.PI * 2 + 0.07
          const inner = 30 + 200 * progress ** 0.6
          const length = (n % 2 ? 70 : 38) * (1 - progress)
          strokeNeedle(
            graphics,
            halo,
            around(angle, inner, 0.7),
            around(angle, inner + length, 0.7),
            progress < 0.4 ? palette.core : palette.ice,
            progress < 0.6 ? palette.glow : palette.shade,
            n % 2 ? 2 : 1
          )
        }
        if (u < 180) {
          drawGlint(
            graphics,
            centerX + 30,
            centerY - 14,
            18 - Math.floor(u / 20),
            palette
          )
        }
      }
    },
    onComplete: end
  })
}

export const originPulseAnimation: AbilityAnimation = (args) => {
  const { scene, targetY, flip, casterId, pokemonsOnBoard } = args
  if (!prepareOriginPulse(scene)) return
  const caster =
    pokemonsOnBoard.find((sprite) => sprite.id === casterId) ??
    pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.positionX &&
        sprite.positionY === args.positionY
    )
  const primal = caster?.pokemon.name === Pkm.PRIMAL_KYOGRE
  const addToFight = (object: Phaser.GameObjects.GameObject) => {
    scene.abilitiesVfxGroup?.add(object)
  }
  if (caster) playOriginPulseCast(scene, addToFight, caster, primal)

  const { windup, duration } = PROJECTILE_TIMINGS.ORIGIN_PULSE
  scene.time.delayedCall(windup, () => {
    if (!scene.abilitiesVfxGroup) return
    const [startX, startY] = transformEntityCoordinates(0, targetY, flip)
    const [endX] = transformEntityCoordinates(8, targetY, flip)
    const wave = scene.add
      .image(startX, startY, waveTextureKey(primal, 0))
      .setScale(3)
      .setDepth(DEPTH.ABILITY)
    addToFight(wave)
    scene.tweens.add({
      targets: wave,
      x: endX,
      duration,
      onUpdate: (tween) => {
        const frame =
          Math.floor(tween.elapsed / WAVE_FRAME_MS) % WAVE_FRAMES
        wave.setTexture(waveTextureKey(primal, frame))
      },
      onComplete: () => wave.destroy()
    })
  })
}
