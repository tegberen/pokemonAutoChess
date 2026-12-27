import Phaser, { type GameObjects } from "phaser"
import { TERRAIN_PULSE_BREATH_IN_MS } from "../../../../config/game/abilities"
import type PokemonSprite from "./pokemon"

export type TerrainKind = "grass" | "electric" | "psychic" | "fairy"
type Point = { x: number; y: number }
type Piece = {
  image: GameObjects.Image
  // which of the three sizes of leaves or stars, from big to small
  size: number
  startFrame: number
  drawnFrame: string
  isInFront: boolean
}

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

const PIECES_SHEET = "terrain-pieces"
const PIECES_SHEET_WIDTH = 256
const FEET_OFFSET = 9
const OPENING_MS = 320
const OPENING_FADE_MS = 110
const CLOSED_SCALE = 0.35
const FADE_STEPS = 8
const SWELL = 0.15

const ORBIT_X = 36
const ORBIT_Y = 18
const ORBIT_RADIANS_PER_MS = 0.0013
const ORBIT_PIECES = { grass: 7, fairy: 5 }
const LEAF_FRAMES = 8
const LEAF_FRAME_MS = 90
// how the flat fields lie on the ground
const GROUND_SPRITES = {
  electric: { animation: "ELECTRIC_FIELD", scaleX: 1.45, scaleY: 0.8 },
  psychic: { animation: "PSYCHIC_FIELD", scaleX: 1.3, scaleY: 1.04 }
}
const MAKE_ROOM_MS = 400

const GATHERED_PIECES = 8
const GATHER_STAGGER_MS = 22
const GATHER_MS = TERRAIN_PULSE_BREATH_IN_MS - 170
const GATHER_FRAME_MS = 110
const GATHER_TURN = 0.7
const GATHER_FLATTEN = 0.55
const GATHER_DISC_FRAME = "PSYCHIC_FIELD/003.png"
const SPARKS = 14
// where on the caster each piece melts in, apart so they never meet in a dot
const MELTING_POINTS: Point[] = [
  { x: -14, y: -4 },
  { x: 8, y: -22 },
  { x: 14, y: -6 },
  { x: -6, y: -16 },
  { x: 2, y: 0 },
  { x: -12, y: -26 },
  { x: 12, y: -14 },
  { x: -2, y: -8 }
]

// edge, body, light and core of a star
const SOFT_PINK = [0xb03868, 0xff88b8, 0xffb8d8, 0xfff0f8]
const ROSE = [0x901848, 0xf05088, 0xff80a8, 0xffd0e0]
const STAR_TONE_LIMITS = [75, 135, 185]

const snap = (value: number) => Math.round(value / 2) * 2
const inSteps = (alpha: number) =>
  Math.round(Phaser.Math.Clamp(alpha, 0, 1) * FADE_STEPS) / FADE_STEPS

function readStatusFrame(scene: Phaser.Scene, frameName: string) {
  const texture = scene.textures.get("status")
  if (!texture.has(frameName)) return null
  const frame = texture.get(frameName)
  const image = frame.source.image
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })
  if (!context || !(image instanceof HTMLImageElement)) return null
  context.canvas.width = frame.cutWidth
  context.canvas.height = frame.cutHeight
  context.drawImage(
    image,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    0,
    0,
    frame.cutWidth,
    frame.cutHeight
  )
  return context.getImageData(0, 0, frame.cutWidth, frame.cutHeight)
}

// the loose shapes of a frame, each on its own image, from big to small
function splitIntoPieces({ data, width, height }: ImageData): ImageData[] {
  const isFilled = (index: number) => data[index * 4 + 3] > 90
  const seen = new Set<number>()
  const shapes: number[][] = []
  for (let start = 0; start < width * height; start++) {
    if (seen.has(start) || !isFilled(start)) continue
    seen.add(start)
    const shape = [start]
    // grows while it is walked: neighbours are added at the end
    for (const index of shape) {
      const x = index % width
      const y = Math.floor(index / width)
      for (let nextY = y - 1; nextY <= y + 1; nextY++) {
        for (let nextX = x - 1; nextX <= x + 1; nextX++) {
          const next = nextY * width + nextX
          const isInside =
            nextX >= 0 && nextY >= 0 && nextX < width && nextY < height
          if (!isInside || seen.has(next) || !isFilled(next)) continue
          seen.add(next)
          shape.push(next)
        }
      }
    }
    shapes.push(shape)
  }
  return shapes
    .sort((a, b) => b.length - a.length)
    .map((shape) => {
      const columns = shape.map((index) => index % width)
      const rows = shape.map((index) => Math.floor(index / width))
      const left = Math.min(...columns)
      const top = Math.min(...rows)
      const piece = new ImageData(
        Math.max(...columns) - left + 1,
        Math.max(...rows) - top + 1
      )
      shape.forEach((index, i) => {
        const target = ((rows[i] - top) * piece.width + columns[i] - left) * 4
        piece.data.set(data.subarray(index * 4, index * 4 + 4), target)
      })
      return piece
    })
}

function repaintStar(star: ImageData, tones: number[]) {
  const { data } = star
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    const light = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11
    const step = STAR_TONE_LIMITS.findIndex((limit) => light < limit)
    const tone = tones[step === -1 ? tones.length - 1 : step]
    data.set([tone >> 16, (tone >> 8) & 0xff, tone & 0xff, 255], i)
  }
  return star
}

// single leaves, stars and sparks cut from the field sprites. Built when the
// game starts, so no fight waits for it
export function prepareTerrainSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(PIECES_SHEET)) return true
  const images: [name: string, image: ImageData][] = []
  const frameName = (field: string, frame: number) =>
    `${field}/${frame.toString().padStart(3, "0")}.png`

  for (let frame = 0; frame < LEAF_FRAMES; frame++) {
    const source = readStatusFrame(scene, frameName("GRASSY_FIELD", frame))
    if (!source) return false
    const leaves = splitIntoPieces(source)
    for (let size = 0; size < 3; size++) {
      const leaf = leaves[Math.min(size, leaves.length - 1)]
      images.push([`leaf-${size}-${frame}`, leaf])
    }
  }
  const starSource = readStatusFrame(scene, frameName("FAIRY_FIELD", 0))
  if (!starSource) return false
  const stars = splitIntoPieces(starSource)
  images.push(
    ["star-0", repaintStar(stars[0], SOFT_PINK)],
    ["star-1", repaintStar(stars[stars.length - 1], ROSE)]
  )
  let sparks = 0
  for (let frame = 0; frame < 14 && sparks < SPARKS; frame++) {
    const source = readStatusFrame(scene, frameName("ELECTRIC_FIELD", frame))
    if (!source) return false
    for (const spark of splitIntoPieces(source)) {
      const fits = spark.width > 9 && spark.width < 24 && spark.height > 7
      if (fits && sparks < SPARKS) images.push([`spark-${sparks++}`, spark])
    }
  }

  let x = 0
  let y = 0
  let rowHeight = 0
  const placed = images.map(([name, image]) => {
    if (x + image.width > PIECES_SHEET_WIDTH) {
      x = 0
      y += rowHeight + 1
      rowHeight = 0
    }
    const spot = { name, image, x, y }
    x += image.width + 1
    rowHeight = Math.max(rowHeight, image.height)
    return spot
  })
  const texture = scene.textures.createCanvas(
    PIECES_SHEET,
    PIECES_SHEET_WIDTH,
    y + rowHeight
  )
  if (!texture) return false
  placed.forEach(({ name, image, x, y }) => {
    texture.getContext().putImageData(image, x, y)
    texture.add(name, 0, x, y, image.width, image.height)
  })
  texture.refresh()
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  return true
}

const pieceFrame = (kind: TerrainKind, size: number, step: number) => {
  if (kind === "grass") return `leaf-${size}-${step % LEAF_FRAMES}`
  if (kind === "fairy") return size === 0 ? "star-0" : "star-1"
  return `spark-${step % SPARKS}`
}
const pieceScale = (kind: TerrainKind, size: number) =>
  kind === "electric" || (kind === "fairy" && size === 2) ? 1 : 2

function addPiece(
  owner: PokemonSprite,
  kind: TerrainKind,
  size: number,
  startFrame: number
): Piece {
  const drawnFrame = pieceFrame(kind, size, startFrame)
  const image = owner.scene.add
    .image(0, 0, PIECES_SHEET, drawnFrame)
    .setScale(pieceScale(kind, size))
  owner.addAt(image, owner.getIndex(owner.sprite))
  return { image, size, startFrame, drawnFrame, isInFront: false }
}

function drawPiece(
  owner: PokemonSprite,
  kind: TerrainKind,
  piece: Piece,
  spot: Point & { isInFront: boolean; size: number; step: number }
) {
  const { image } = piece
  image.setPosition(snap(spot.x), snap(spot.y))
  const frame = pieceFrame(kind, spot.size, piece.startFrame + spot.step)
  if (frame !== piece.drawnFrame || spot.size !== piece.size) {
    image.setFrame(frame).setScale(pieceScale(kind, spot.size))
    piece.drawnFrame = frame
    piece.size = spot.size
  }
  if (spot.isInFront === piece.isInFront) return
  piece.isInFront = spot.isInFront
  if (spot.isInFront) owner.moveAbove(image, owner.sprite)
  else owner.moveBelow(image, owner.sprite)
}

// the terrain a unit stands in: leaves and stars circle around it, the electric
// and psychic ones lie flat under it
export class TerrainField {
  private readonly pieces: (Piece & { angle: number; reach: number })[] = []
  private readonly ground: GameObjects.Sprite | undefined
  private readonly scene: Phaser.Scene
  private readonly phase = Math.random() * Math.PI * 2
  // how wide the field lies, and the glide to its latest width
  private width: number
  private widthGlide: { from: number; to: number; startedAt: number }
  private openedAt: number
  private closedAt: number | undefined
  private swelledAt: number | undefined

  constructor(
    private readonly owner: PokemonSprite,
    readonly kind: TerrainKind
  ) {
    const { scene } = owner
    this.scene = scene
    this.openedAt = scene.time.now
    this.width = this.widthBesideOthers()
    this.widthGlide = {
      from: this.width,
      to: this.width,
      startedAt: scene.time.now
    }
    if (kind === "electric" || kind === "psychic") {
      const { animation } = GROUND_SPRITES[kind]
      this.ground = scene.add.sprite(
        0,
        FEET_OFFSET,
        "status",
        `${animation}/000.png`
      )
      this.ground.anims.play(animation)
      const sparks = owner.electricField?.ground
      const below = kind === "psychic" && sparks ? sparks : owner.shadow
      owner.addAt(this.ground, below ? owner.getIndex(below) + 1 : 0)
    } else if (prepareTerrainSheet(scene)) {
      const count = ORBIT_PIECES[kind]
      for (let i = 0; i < count; i++) {
        this.pieces.push({
          ...addPiece(owner, kind, i % 3, Phaser.Math.Between(0, 7)),
          angle:
            this.phase +
            (i / count) * Math.PI * 2 +
            Phaser.Math.FloatBetween(-0.2, 0.2),
          reach: Phaser.Math.FloatBetween(0.86, 1.14)
        })
      }
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.draw, this)
    this.draw()
  }

  close() {
    this.closedAt = this.scene.time.now
  }

  open() {
    this.closedAt = undefined
    this.openedAt = this.scene.time.now
  }

  swell() {
    this.swelledAt = this.scene.time.now
  }

  destroy() {
    this.pieces.forEach(({ image }) => image.destroy())
    this.ground?.destroy()
    this.pieces.length = 0
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.draw, this)
  }

  // every field on a unit gets its own ring: psychic inside the sparks, leaves
  // around them, stars outside
  private widthBesideOthers() {
    const { grassField, fairyField, electricField, psychicField } = this.owner
    switch (this.kind) {
      case "grass":
        if (fairyField) return 0.83
        return electricField || psychicField ? 1.11 : 1
      case "fairy":
        return grassField ? 1.5 : 1
      case "electric":
        return !psychicField && (grassField || fairyField) ? 0.76 : 1
      case "psychic":
        return electricField ? 0.58 : 1
    }
  }

  private glideToWidth(now: number) {
    const to = this.widthBesideOthers()
    if (to !== this.widthGlide.to) {
      this.widthGlide = { from: this.width, to, startedAt: now }
    }
    const { from, startedAt } = this.widthGlide
    const progress = REDUCED_MOTION
      ? 1
      : Math.min(1, (now - startedAt) / MAKE_ROOM_MS)
    this.width = Phaser.Math.Linear(
      from,
      to,
      Phaser.Math.Easing.Sine.InOut(progress)
    )
    return this.width
  }

  private openness(now: number) {
    if (this.closedAt !== undefined) {
      const progress = Math.min(
        1,
        (now - this.closedAt) / TERRAIN_PULSE_BREATH_IN_MS
      )
      const shrunk = Phaser.Math.Easing.Sine.InOut(progress)
      return {
        scale: 1 - (1 - CLOSED_SCALE) * shrunk,
        alpha: (1 - progress) / 0.6
      }
    }
    const elapsed = now - this.openedAt
    if (REDUCED_MOTION || elapsed >= OPENING_MS) {
      const sinceSwell =
        this.swelledAt === undefined ? OPENING_MS : now - this.swelledAt
      const isSwelling = !REDUCED_MOTION && sinceSwell < OPENING_MS
      const swell = isSwelling
        ? Math.sin((sinceSwell / OPENING_MS) * Math.PI) * SWELL
        : 0
      return { scale: 1 + swell, alpha: 1 }
    }
    const opened = Phaser.Math.Easing.Cubic.Out(elapsed / OPENING_MS)
    return {
      scale: CLOSED_SCALE + (1 - CLOSED_SCALE) * opened,
      alpha: elapsed / OPENING_FADE_MS
    }
  }

  private draw() {
    const { owner, kind, ground } = this
    if (!owner.active) return this.destroy()
    const now = this.scene.time.now
    const { scale: openScale, alpha } = this.openness(now)
    const scale = openScale * this.glideToWidth(now)
    if (ground && (kind === "electric" || kind === "psychic")) {
      const { scaleX, scaleY } = GROUND_SPRITES[kind]
      ground.setScale(scaleX * scale, scaleY * scale).setAlpha(inSteps(alpha))
    }
    // stars turn against the leaves, so the two rings stay apart
    const direction = kind === "fairy" ? -1 : 1
    const turned = REDUCED_MOTION ? 0 : now * ORBIT_RADIANS_PER_MS * direction
    const step = REDUCED_MOTION ? 0 : Math.floor(now / LEAF_FRAME_MS)
    for (const piece of this.pieces) {
      const angle = piece.angle + turned
      piece.image.setAlpha(inSteps(alpha))
      drawPiece(owner, kind, piece, {
        x: Math.cos(angle) * ORBIT_X * piece.reach * scale,
        y: FEET_OFFSET + Math.sin(angle) * ORBIT_Y * piece.reach * scale,
        isInFront: Math.sin(angle) > 0,
        size: piece.size,
        step
      })
    }
  }
}

// energy glides into the unit and melts into its body. Returns a function that
// draws it at a given time, and one that clears it
export function gatherTerrainEnergy(owner: PokemonSprite, kind: TerrainKind) {
  if (REDUCED_MOTION || !prepareTerrainSheet(owner.scene)) return null
  if (kind === "psychic") {
    const disc = owner.scene.add.image(
      0,
      FEET_OFFSET,
      "status",
      GATHER_DISC_FRAME
    )
    owner.addAt(disc, owner.getIndex(owner.sprite))
    const drawAt = (elapsed: number) => {
      const progress = Math.min(1, elapsed / TERRAIN_PULSE_BREATH_IN_MS)
      const scale = 2 - 1.35 * Phaser.Math.Easing.Sine.InOut(progress)
      disc
        .setScale(scale, scale * 0.8)
        .setAlpha(inSteps((1 - progress) / 0.55))
    }
    drawAt(0)
    return { drawAt, clear: () => disc.destroy() }
  }

  const pieces = Array.from({ length: GATHERED_PIECES }, (_, i) => ({
    ...addPiece(owner, kind, i % 3, Phaser.Math.Between(0, 13)),
    angle:
      (i / GATHERED_PIECES) * Math.PI * 2 +
      Phaser.Math.FloatBetween(-0.15, 0.15),
    distance: Phaser.Math.FloatBetween(48, 66),
    startsAt: i * GATHER_STAGGER_MS,
    startSize: i % 3,
    end: MELTING_POINTS[i]
  }))
  const drawAt = (elapsed: number) => {
    for (const piece of pieces) {
      const progress = (elapsed - piece.startsAt) / GATHER_MS
      const isGliding = progress >= 0 && progress < 1
      piece.image.setVisible(isGliding)
      if (!isGliding) continue
      const glided = Phaser.Math.Easing.Sine.InOut(progress)
      const angle = piece.angle + glided * GATHER_TURN
      const away = piece.distance * (1 - glided)
      piece.image.setAlpha(
        inSteps(Math.min(progress / 0.15, (1 - progress) / 0.5))
      )
      drawPiece(owner, kind, piece, {
        x: Math.cos(angle) * away + piece.end.x * glided,
        y:
          FEET_OFFSET +
          Math.sin(angle) * away * GATHER_FLATTEN +
          piece.end.y * glided,
        isInFront: Math.sin(angle) > 0,
        size: Math.min(2, piece.startSize + (progress > 0.7 ? 1 : 0)),
        step: Math.floor(elapsed / GATHER_FRAME_MS)
      })
    }
  }
  drawAt(0)
  return {
    drawAt,
    clear: () => pieces.forEach(({ image }) => image.destroy())
  }
}
