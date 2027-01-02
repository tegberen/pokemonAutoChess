import Phaser from "phaser"
import { BOARD_HEIGHT, BOARD_WIDTH, CELL_WIDTH } from "../../../../config"
import { HYPER_BEAM_CHARGE_MS } from "../../../../config/game/abilities"
import {
  type AbilityAnimationArgs,
  AnimationType,
  HitSprite
} from "../../../../types/Animation"
import { Pkm, PkmByIndex, PkmIndex } from "../../../../types/enum/Pokemon"
import {
  getCoordinatesOnLine,
  getEndOfLineThrough
} from "../../../../utils/line"
import { logger } from "../../../../utils/logger"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import { DEPTH } from "../depths"
import { addAbilitySprite, readFramePixels } from "./abilities-animations"
import type PokemonSprite from "./pokemon"
import { PokemonAnimations } from "./pokemon-animations"

type Scene = AbilityAnimationArgs["scene"]
type Point = { x: number; y: number }

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

// sizes below are in sprite pixels unless they end in _DISTANCE or _HEIGHT
const BEAM_SCALE = 2
const BEAM_CANVAS_ROWS = 32
const BEAM_CORE = 0xfff8f0
const BEAM_BAND = 0xffc6b4
const BEAM_RIM = 0xfb8a86
const BEAM_EDGE = 0xcc4664
const STREAK_PALE = 0xffe6da
// the far end breaks up into strips of its own, longer in the middle
const TIP_STRIP_ROWS = 3
const TIP_STRIPS = [0.3, 0.8, 0.1, 0.6, 0.9, 0.35, 1, 0.5, 0.15, 0.75, 0.4]
const TIP_LENGTH = 3.5
const TIP_FLICKER = 4
// so a unit on the last tile stands in the beam, not in its loose end
const TIP_OVERSHOOT_DISTANCE = 24
const TIP_SPARK_PER_MS = 0.12
const BEAM_START_LENGTH = 30
const BEAM_LENGTH_PER_MS = 3
const BEAM_FRAME_MS = 1000 / 30

type BeamShape = { half: number; edge: number; rim: number; band: number }
const FULL_BEAM = { half: 16, edge: 2, rim: 2, band: 4 }
const TIGHT_BEAM = { half: 14, edge: 2, rim: 2, band: 4 }
const YOUNG_BEAM = { half: 8, edge: 1, rim: 1, band: 3 }
const THIN_BEAM = { half: 4, edge: 1, rim: 1, band: 1 }
const FADING_BEAM = { half: 2, edge: 1, rim: 0, band: 1 }
const LAST_LINE = { half: 0.5, edge: 0, rim: 0, band: 1 }

const BEAM_OPEN_MS = 90
const BEAM_THIN_MS = 520
const BEAM_LINE_MS = 670
const BEAM_END_MS = 895
const BEAM_LINE_STEPS = 5
// the beam and its ball change together
const SHIMMER_MS = 70

const STREAKS = "HYPER_BEAM_STREAKS"
const STREAK_FRAMES = 8
const STREAK_FRAME_MS = 60
const STREAK_WIDTH = 74
const STREAK_ROWS = 9
const STREAK_SPACING = 94
const STREAK_LEAD = 30
// firstRow: where in the streak frame the lane is cut
type StreakLane = {
  y: number
  speed: number
  offset: number
  firstRow: number
  phase: number
  isOuter: boolean
}
const BEAM_LANES: StreakLane[] = [
  { y: -9, speed: 1.3, offset: 0, firstRow: 0, phase: 0, isOuter: true },
  { y: -3, speed: 1.65, offset: 48, firstRow: 3, phase: 1, isOuter: false },
  { y: 3, speed: 1.45, offset: 15, firstRow: 6, phase: 2, isOuter: false },
  { y: 9, speed: 1.2, offset: 70, firstRow: 9, phase: 3, isOuter: true }
]
// the ball is taller than the beam
const ORB_LANES: StreakLane[] = [
  { y: -15, speed: 1.45, offset: 30, firstRow: 9, phase: 7, isOuter: true },
  ...BEAM_LANES,
  { y: 15, speed: 1.4, offset: 5, firstRow: 0, phase: 4, isOuter: true }
]

const ORB_SHEET = "hyper-beam-orb"
const ORB_SCALE = 3
const ORB_FRAME_SIZE = 80
// the ball sits a little low in its frame
const ORB_CENTRE = { x: 40, y: 43 }
const ORB_BODY = 0xfff4ea
const ORB_TONES: Record<number, number> = {
  0xffffff: 0xffffff,
  0xffffce: ORB_BODY,
  0xffffad: 0xffe6da,
  0xffff9c: 0xffe6da,
  0xffff63: 0xffd6c6,
  0xffff52: 0xffd6c6,
  0xffff31: BEAM_BAND,
  0xfff700: BEAM_BAND,
  0xf7de00: 0xfda99c,
  0xe7c600: BEAM_RIM,
  0xd6a500: BEAM_EDGE
}
const ORB_GROWTH = [5, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27]
const ORB_CALM_FRAME = 25
const ORB_BRIGHT_FRAME = 27
const ORB_SHRINK = [25, 23, 21, 19, 17]
const ORB_SHRINK_FRAME_MS = 40
const ORB_END_MS = BEAM_END_MS + ORB_SHRINK.length * ORB_SHRINK_FRAME_MS
// the shot comes from the server and can arrive a little late
const ORB_WAIT_MS = 400

const MOUTH_DISTANCE = 52
// further out when firing toward the viewer, or the ball hides the face
const MOUTH_DISTANCE_DOWN = 16
const MOUTH_HEIGHT = 26
// on a diagonal the beam runs lower, through the bodies of the units it hits
const BODY_HEIGHT = 10
const HIT_HEIGHT = 18
const HIT_DELAY_MS = 20
const HIT_TINT = 0x8f4757
const HIT_TINT_END_MS = 570

// frames of the animation held while the ball gathers and while it fires
type HyperBeamPose = {
  animation: AnimationType
  charge: number[]
  fire: number[]
}
export const HYPER_BEAM_POSES: Record<string, HyperBeamPose | undefined> = {
  [PkmIndex[Pkm.MEGA_DRAGONITE]]: {
    animation: AnimationType.Shoot,
    charge: [1, 2],
    fire: [3, 4]
  }
}
const POSE_CHARGE_START_MS = 120
const POSE_CHARGE_FRAME_MS = 170
const POSE_FIRE_END_MS = 620

const abgr = (color: number) =>
  ((0xff << 24) |
    ((color & 0xff) << 16) |
    (color & 0xff00) |
    ((color >> 16) & 0xff)) >>>
  0
const rgbAt = (data: Uint8ClampedArray, index: number) =>
  (data[index * 4] << 16) | (data[index * 4 + 1] << 8) | data[index * 4 + 2]

// 0 is empty, 1 a pale streak, 2 one of its flecks
let streakFrames: Uint8Array[] = []
const orbBodyCells = new Map<number, Point[]>()
export const hyperBeamStreaks = () => ({
  frames: streakFrames,
  width: STREAK_WIDTH,
  frameMs: STREAK_FRAME_MS
})

// built while the game loads: the first read of the atlas takes over 100 ms
export function prepareHyperBeam(scene: Scene) {
  if (scene.textures.exists(ORB_SHEET) && streakFrames.length > 0) return true
  const streaks: Uint8Array[] = []
  for (let frame = 0; frame < STREAK_FRAMES; frame++) {
    const pixels = readFramePixels(
      scene,
      "abilities",
      `${STREAKS}/00${frame}.png`
    )
    if (!pixels) {
      logger.warn(`Missing frame ${frame} of "${STREAKS}"`)
      return false
    }
    streaks.push(
      Uint8Array.from({ length: pixels.width * pixels.height }, (_, index) =>
        pixels.data[index * 4 + 3] === 0
          ? 0
          : rgbAt(pixels.data, index) === STREAK_PALE
            ? 1
            : 2
      )
    )
  }

  const sheet = scene.textures.createCanvas(
    ORB_SHEET,
    ORB_FRAME_SIZE * ORB_GROWTH.length,
    ORB_FRAME_SIZE
  )
  if (!sheet) return false
  ORB_GROWTH.forEach((frame, position) => {
    const name = `HYPER_BEAM_CHARGE/${String(frame).padStart(3, "0")}.png`
    const pixels = readFramePixels(scene, "abilities", name)
    if (!pixels) return logger.warn(`Missing frame "${name}" in "abilities"`)
    const tones = new Uint32Array(pixels.data.buffer)
    const bodyCells: Point[] = []
    tones.forEach((_, index) => {
      if (pixels.data[index * 4 + 3] === 0) return
      const color = rgbAt(pixels.data, index)
      const tone = ORB_TONES[color] ?? color
      if (tone === ORB_BODY) {
        bodyCells.push({
          x: (index % pixels.width) - ORB_CENTRE.x,
          y: Math.floor(index / pixels.width) - ORB_CENTRE.y
        })
      }
      tones[index] = abgr(tone)
    })
    orbBodyCells.set(frame, bodyCells)
    const x = position * ORB_FRAME_SIZE
    sheet.getContext().putImageData(pixels, x, 0)
    sheet.add(String(frame), 0, x, 0, ORB_FRAME_SIZE, ORB_FRAME_SIZE)
  })
  sheet.refresh()
  sheet.setFilter(Phaser.Textures.FilterMode.NEAREST)
  streakFrames = streaks
  return true
}

function streakAt(
  lanes: StreakLane[],
  along: number,
  across: number,
  elapsedMs: number
) {
  for (let index = lanes.length - 1; index >= 0; index--) {
    const lane = lanes[index]
    const row = Math.floor(across - lane.y + (STREAK_ROWS - 1) / 2)
    if (row < 0 || row >= STREAK_ROWS) continue
    const flow = (elapsedMs * lane.speed) % STREAK_SPACING
    const distance = Math.floor(along + STREAK_LEAD - lane.offset - flow)
    const streak = Math.floor(distance / STREAK_SPACING)
    const column = distance - streak * STREAK_SPACING
    if (column >= STREAK_WIDTH) continue
    const frame = Phaser.Math.Wrap(
      Math.floor(elapsedMs / STREAK_FRAME_MS) + streak * 3 + lane.phase,
      0,
      STREAK_FRAMES
    )
    const tone =
      streakFrames[frame][(lane.firstRow + row) * STREAK_WIDTH + column]
    if (tone > 0) return { isPale: tone === 1, isOuter: lane.isOuter }
  }
  return null
}

const isBrightBeat = (elapsedMs: number) =>
  REDUCED_MOTION ||
  (elapsedMs >= BEAM_OPEN_MS &&
    Math.floor((elapsedMs - BEAM_OPEN_MS) / SHIMMER_MS) % 2 === 0)

function beamShapeAt(elapsedMs: number): BeamShape {
  if (elapsedMs < 40) return YOUNG_BEAM
  if (elapsedMs < BEAM_THIN_MS) {
    return isBrightBeat(elapsedMs) ? FULL_BEAM : TIGHT_BEAM
  }
  if (elapsedMs < BEAM_LINE_MS) {
    const steps = [YOUNG_BEAM, THIN_BEAM, FADING_BEAM]
    return steps[Math.floor((elapsedMs - BEAM_THIN_MS) / 50)]
  }
  return LAST_LINE
}

function beamLengthAt(elapsedMs: number, fullLength: number) {
  const length = Math.min(
    fullLength,
    BEAM_START_LENGTH + elapsedMs * BEAM_LENGTH_PER_MS
  )
  if (elapsedMs < BEAM_LINE_MS) return length
  const step = Math.floor(
    ((elapsedMs - BEAM_LINE_MS) / (BEAM_END_MS - BEAM_LINE_MS)) *
      BEAM_LINE_STEPS
  )
  return length * (1 - step / (BEAM_LINE_STEPS + 2))
}

// how far one row of the beam reaches, and the loose streak flying off it
function tipOfRow(
  across: number,
  half: number,
  length: number,
  flowMs: number
) {
  const strip = Math.floor((across + BEAM_CANVAS_ROWS / 2) / TIP_STRIP_ROWS)
  const jag = TIP_STRIPS[strip % TIP_STRIPS.length]
  const beat = Math.floor(flowMs / SHIMMER_MS)
  const flicker = ((strip + beat) % 2) * TIP_FLICKER
  const middle = 1 - Math.abs(across) / half
  const end = Math.round(
    length - half * (TIP_LENGTH - middle * 1.5 - jag * 1.5) - flicker
  )
  if (strip % 2 === 1) return { end, sparkStart: end, sparkEnd: end }
  const flown = (flowMs * TIP_SPARK_PER_MS + jag * half) % half
  const sparkStart = Math.round(end + 3 + flown)
  const sparkEnd = Math.round(sparkStart + half * (0.5 + jag * 0.5))
  return { end, sparkStart, sparkEnd: Math.min(length, sparkEnd) }
}

function paintBeam(image: ImageData, elapsedMs: number, flowMs: number) {
  const tones = new Uint32Array(image.data.buffer)
  tones.fill(0)
  const { half, edge, rim, band } = beamShapeAt(elapsedMs)
  const length = beamLengthAt(elapsedMs, image.width)
  const middle = BEAM_CANVAS_ROWS / 2 - (half % 1)
  const hasStreaks = half >= YOUNG_BEAM.half
  const hasOuterStreaks = half >= TIGHT_BEAM.half
  for (let y = 0; y < image.height; y++) {
    const across = y + 0.5 - middle
    const fromSide = half - Math.abs(across)
    if (fromSide <= 0) continue
    const { end, sparkStart, sparkEnd } = tipOfRow(across, half, length, flowMs)
    for (let x = 0; x < length; x++) {
      if (x >= end && (x < sparkStart || x >= sparkEnd)) continue
      let tone = BEAM_CORE
      if (fromSide < edge) tone = BEAM_EDGE
      else if (fromSide < edge + rim) tone = BEAM_RIM
      else {
        if (fromSide < edge + rim + band) tone = BEAM_BAND
        const streak =
          hasStreaks && streakAt(BEAM_LANES, x + 0.5, across, flowMs)
        if (streak && !streak.isOuter) {
          tone = streak.isPale ? STREAK_PALE : BEAM_BAND
        } else if (streak && hasOuterStreaks) tone = BEAM_CORE
      }
      tones[y * image.width + x] = abgr(tone)
    }
  }
}

// from the caster to the edge of the board, along the line of the beam
function distanceToBoardEdge(from: Point, direction: Point, flip: boolean) {
  const [left, oneSide] = transformEntityCoordinates(0, 0, flip)
  const [right, otherSide] = transformEntityCoordinates(
    BOARD_WIDTH - 1,
    BOARD_HEIGHT - 1,
    flip
  )
  const margin = CELL_WIDTH / 2
  const top = Math.min(oneSide, otherSide) - margin
  const bottom = Math.max(oneSide, otherSide) + margin
  const alongAxis = (start: number, step: number, low: number, high: number) =>
    Math.abs(step) < 0.001
      ? Number.POSITIVE_INFINITY
      : ((step > 0 ? high : low) - start) / step
  return Math.min(
    alongAxis(from.x, direction.x, left - margin, right + margin),
    alongAxis(from.y, direction.y, top, bottom)
  )
}

function directionBetween(from: Point, to: Point): Point {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  if (distance === 0) return { x: 0, y: 1 }
  return { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance }
}

const mouthDistance = (direction: Point) =>
  MOUTH_DISTANCE -
  direction.y * MOUTH_HEIGHT +
  Math.max(0, direction.y) * MOUTH_DISTANCE_DOWN

function mouthOf(caster: Point, direction: Point) {
  const distance = mouthDistance(direction)
  const sideways = Phaser.Math.Clamp((Math.abs(direction.x) - 0.7) / 0.3, 0, 1)
  const height = Phaser.Math.Linear(BODY_HEIGHT, MOUTH_HEIGHT, sideways)
  const along = distance + direction.y * height
  return {
    x: Math.round(caster.x + direction.x * along),
    y: Math.round(caster.y + direction.y * along - height)
  }
}

// a caster that fires away from the viewer stands in front of its ball
const orbDepth = (direction: Point) =>
  direction.y < -0.3 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY

function addOrb(scene: Scene, frame: number) {
  const orb = scene.add
    .image(0, 0, ORB_SHEET, String(frame))
    .setOrigin(ORB_CENTRE.x / ORB_FRAME_SIZE, ORB_CENTRE.y / ORB_FRAME_SIZE)
    .setScale(ORB_SCALE)
  scene.abilitiesVfxGroup?.add(orb)
  return orb
}

// the beam's own streaks, on the grid of the ball's pixels
function drawStreaksInOrb(
  graphics: Phaser.GameObjects.Graphics,
  frame: number,
  direction: Point,
  elapsedMs: number
) {
  graphics.clear()
  for (const cell of orbBodyCells.get(frame) ?? []) {
    const x = ((cell.x + 0.5) * ORB_SCALE) / BEAM_SCALE
    const y = ((cell.y + 0.5) * ORB_SCALE) / BEAM_SCALE
    const along = x * direction.x + y * direction.y
    const across = y * direction.x - x * direction.y
    const streak = streakAt(ORB_LANES, along, across, elapsedMs)
    if (!streak) continue
    graphics.fillStyle(streak.isPale ? STREAK_PALE : BEAM_BAND)
    graphics.fillRect(
      cell.x * ORB_SCALE,
      cell.y * ORB_SCALE,
      ORB_SCALE,
      ORB_SCALE
    )
  }
}

function findSpriteAt(sprites: PokemonSprite[], x: number, y: number) {
  return sprites.find(
    (sprite) => sprite.positionX === x && sprite.positionY === y
  )
}

const teamOf = (sprite: PokemonSprite | undefined) =>
  sprite && "team" in sprite.pokemon ? sprite.pokemon.team : undefined

function poseOf(caster: PokemonSprite | undefined) {
  return caster && HYPER_BEAM_POSES[caster.pokemon.index]
}

function isPosing(caster: PokemonSprite, pose: HyperBeamPose) {
  return (
    caster.active &&
    !!caster.sprite?.anims?.currentAnim?.key.includes(`/${pose.animation}/`)
  )
}

function takePose(scene: Scene, caster: PokemonSprite, flip: boolean) {
  const pose = poseOf(caster)
  caster.animationLocked = false
  scene.animationManager?.play(
    caster,
    pose?.animation ??
      PokemonAnimations[PkmByIndex[caster.pokemon.index]]?.ability ??
      AnimationType.Shoot,
    { flip, lock: true, repeat: 0 }
  )
  if (pose && isPosing(caster, pose)) caster.sprite.anims.pause()
}

function holdPoseFrame(
  caster: PokemonSprite | undefined,
  frames: "charge" | "fire",
  beat: number
) {
  const pose = poseOf(caster)
  if (!caster || !pose || !isPosing(caster, pose)) return
  const { anims } = caster.sprite
  const index = beat < 0 ? 0 : pose[frames][beat % pose[frames].length]
  const frame = anims.currentAnim?.frames[index]
  if (frame && anims.currentFrame !== frame) anims.setCurrentFrame(frame)
}

function leavePose(
  scene: Scene,
  caster: PokemonSprite | undefined,
  flip: boolean
) {
  const pose = poseOf(caster)
  if (!caster || !pose || !isPosing(caster, pose)) return
  caster.animationLocked = false
  scene.animationManager?.animatePokemon(caster, caster.pokemon.action, flip)
}

const chargingOrbs = new WeakMap<PokemonSprite, Phaser.GameObjects.Image>()

export function hyperBeamChargeAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, pokemonsOnBoard } = args
  if (!prepareHyperBeam(scene)) return
  const caster = findSpriteAt(pokemonsOnBoard, args.positionX, args.positionY)
  const target = findSpriteAt(pokemonsOnBoard, args.targetX, args.targetY)
  const positionOf = (
    sprite: PokemonSprite | undefined,
    [x, y]: [number, number]
  ) => (sprite?.active ? { x: sprite.x, y: sprite.y } : { x, y })
  const casterCell =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, flip)
  const targetCell = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )

  const orb = addOrb(scene, ORB_GROWTH[0])
  if (caster) {
    chargingOrbs.get(caster)?.destroy()
    chargingOrbs.set(caster, orb)
    if (poseOf(caster)) takePose(scene, caster, flip)
  }
  const charge = scene.tweens.addCounter({
    from: 0,
    to: HYPER_BEAM_CHARGE_MS + ORB_WAIT_MS,
    duration: HYPER_BEAM_CHARGE_MS + ORB_WAIT_MS,
    onUpdate: () => {
      if (!orb.active) {
        // still registered: the board was cleared, not a shot taking over
        if (caster && chargingOrbs.get(caster) === orb) {
          leavePose(scene, caster, flip)
        }
        return charge.stop()
      }
      if (caster && (!caster.active || caster.pokemon.hp <= 0)) {
        orb.destroy()
        return charge.stop()
      }
      const elapsedMs = charge.getValue() ?? 0
      const growth = Math.floor(
        (elapsedMs / HYPER_BEAM_CHARGE_MS) * ORB_GROWTH.length
      )
      const from = positionOf(caster, casterCell)
      const direction = directionBetween(from, positionOf(target, targetCell))
      const mouth = mouthOf(from, direction)
      orb
        .setFrame(String(ORB_GROWTH[Math.min(growth, ORB_GROWTH.length - 1)]))
        .setPosition(mouth.x, mouth.y)
        .setDepth(orbDepth(direction))
      const beat = Math.floor(
        (elapsedMs - POSE_CHARGE_START_MS) / POSE_CHARGE_FRAME_MS
      )
      holdPoseFrame(caster, "charge", REDUCED_MOTION ? 0 : beat)
    },
    onComplete: () => {
      if (!orb.active) return
      orb.destroy()
      leavePose(scene, caster, flip)
    }
  })
}

function hitEnemiesOnLine(
  args: AbilityAnimationArgs,
  caster: PokemonSprite | undefined,
  from: Point,
  direction: Point
) {
  const { scene } = args
  const cell = { x: args.positionX, y: args.positionY }
  const end = getEndOfLineThrough(cell, { x: args.targetX, y: args.targetY })
  const line = getCoordinatesOnLine(cell.x, cell.y, end.x, end.y)
  const casterTeam = teamOf(caster)
  args.pokemonsOnBoard
    .filter(
      (unit) =>
        unit !== caster &&
        unit.active &&
        (casterTeam === undefined || teamOf(unit) !== casterTeam) &&
        line.some(({ x, y }) => unit.positionX === x && unit.positionY === y)
    )
    .forEach((unit) => {
      const distance =
        (unit.x - from.x) * direction.x +
        (unit.y - from.y) * direction.y -
        mouthDistance(direction)
      const hitMs =
        HIT_DELAY_MS +
        Math.max(0, distance) / (BEAM_LENGTH_PER_MS * BEAM_SCALE)
      scene.time.delayedCall(hitMs, () => {
        if (!unit.active) return
        addAbilitySprite(
          scene,
          HitSprite.NORMAL_HIT,
          0,
          [unit.x, unit.y - HIT_HEIGHT],
          {
            textureKey: "attacks",
            scale: 2,
            depth: DEPTH.HIT_FX_ABOVE_POKEMON
          }
        )
        if (!unit.sprite || unit.sprite.isTinted) return
        unit.sprite.setTint(HIT_TINT)
        scene.time.delayedCall(HIT_TINT_END_MS - hitMs, () => {
          if (unit.sprite?.active && unit.sprite.tintTopLeft === HIT_TINT) {
            unit.sprite.clearTint()
          }
        })
      })
    })
}

function addBeam(scene: Scene, mouth: Point, direction: Point, length: number) {
  const key = `hyper-beam-${Phaser.Utils.String.UUID()}`
  const image = new ImageData(length, BEAM_CANVAS_ROWS)
  const texture = scene.textures.createCanvas(key, length, BEAM_CANVAS_ROWS)
  if (!texture) return null
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  const beam = scene.add
    .image(mouth.x, mouth.y, key)
    .setOrigin(0, 0.5)
    .setScale(BEAM_SCALE)
    .setRotation(Math.atan2(direction.y, direction.x))
    .setDepth(DEPTH.ABILITY_BELOW_POKEMON)
  scene.abilitiesVfxGroup?.add(beam)
  beam.once(Phaser.GameObjects.Events.DESTROY, () =>
    scene.textures.remove(key)
  )
  return {
    beam,
    drawAt: (elapsedMs: number, flowMs: number) => {
      paintBeam(image, elapsedMs, flowMs)
      texture.getContext().putImageData(image, 0, 0)
      texture.refresh()
    }
  }
}

export function hyperBeamAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, pokemonsOnBoard } = args
  if (!prepareHyperBeam(scene)) return
  const caster = findSpriteAt(pokemonsOnBoard, args.positionX, args.positionY)
  const [casterX, casterY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, flip)
  const [targetX, targetY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const from = { x: casterX, y: casterY }
  const direction = directionBetween(from, { x: targetX, y: targetY })
  const mouth = mouthOf(from, direction)
  const reach =
    distanceToBoardEdge(from, direction, flip) +
    TIP_OVERSHOOT_DISTANCE -
    mouthDistance(direction)
  const shot = addBeam(
    scene,
    mouth,
    direction,
    Math.max(BEAM_START_LENGTH, Math.ceil(reach / BEAM_SCALE))
  )
  if (!shot) return

  if (caster) {
    chargingOrbs.get(caster)?.destroy()
    chargingOrbs.delete(caster)
    if (caster.pokemon.hp > 0) takePose(scene, caster, flip)
  }
  const depth = orbDepth(direction)
  const orb = addOrb(scene, ORB_CALM_FRAME)
    .setPosition(mouth.x, mouth.y)
    .setDepth(depth)
  const orbStreaks = scene.add
    .graphics()
    .setPosition(mouth.x, mouth.y)
    .setDepth(depth)
  scene.abilitiesVfxGroup?.add(orbStreaks)
  hitEnemiesOnLine(args, caster, from, direction)

  let lastStep = -1
  let isHoldingPose = true
  const fire = scene.tweens.addCounter({
    from: 0,
    to: ORB_END_MS,
    duration: ORB_END_MS,
    onUpdate: () => {
      if (!orb.active) {
        leavePose(scene, caster, flip)
        return fire.stop()
      }
      const elapsedMs = fire.getValue() ?? 0
      const step = Math.floor(elapsedMs / BEAM_FRAME_MS)
      if (step === lastStep) return
      lastStep = step
      const flowMs = REDUCED_MOTION ? 0 : elapsedMs

      if (elapsedMs < BEAM_END_MS) {
        shot.drawAt(elapsedMs, flowMs)
        const frame = isBrightBeat(elapsedMs)
          ? ORB_BRIGHT_FRAME
          : ORB_CALM_FRAME
        orb.setFrame(String(frame))
        drawStreaksInOrb(orbStreaks, frame, direction, flowMs)
      } else {
        shot.beam.destroy()
        orbStreaks.clear()
        const shrink = Math.floor(
          (elapsedMs - BEAM_END_MS) / ORB_SHRINK_FRAME_MS
        )
        orb.setFrame(
          String(ORB_SHRINK[Math.min(shrink, ORB_SHRINK.length - 1)])
        )
      }

      if (elapsedMs < POSE_FIRE_END_MS) {
        const beat = Math.floor(elapsedMs / SHIMMER_MS)
        holdPoseFrame(caster, "fire", REDUCED_MOTION ? 0 : beat)
      } else if (isHoldingPose) {
        isHoldingPose = false
        leavePose(scene, caster, flip)
      }
    },
    onComplete: () => {
      shot.beam.destroy()
      orbStreaks.destroy()
      orb.destroy()
    }
  })
}
