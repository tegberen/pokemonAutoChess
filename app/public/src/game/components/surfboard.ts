import type Phaser from "phaser"
import { Orientation, OrientationFlip } from "../../../../types/enum/Game"
import type PokemonSprite from "./pokemon"

export const SURFBOARD_TEXTURE = "surfboard"
export const SURFBOARD_FRAME_WIDTH = 62
export const SURFBOARD_FRAME_HEIGHT = 30
const SURFBOARD_DECK_WIDTH_IN_PIXELS = 50
const SURFBOARD_DECK_TO_BODY_WIDTH = 1.6
const FEET_SHARE_OF_BODY_HEIGHT = 0.2
const SURFBOARD_EXTRA_TILT_RADIANS = 0.2
const SURFBOARD_STEP_MS = 200
const SURFBOARD_BOB_STEPS = [0, -1, -2, -1]
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

const FACING_LEFT = [
  Orientation.LEFT,
  Orientation.UPLEFT,
  Orientation.DOWNLEFT,
  Orientation.DOWN
]
const RIDING_UP = [Orientation.UP, Orientation.UPLEFT, Orientation.UPRIGHT]
const RIDING_DOWN = [
  Orientation.DOWN,
  Orientation.DOWNLEFT,
  Orientation.DOWNRIGHT
]

// PMD frames are much larger than the Pokemon drawn in them, so the board is
// sized and placed from the opaque pixels of the frame on screen
function measureVisibleBody(sprite: Phaser.GameObjects.Sprite) {
  const frame = sprite.frame
  const canvas = document.createElement("canvas")
  canvas.width = frame.cutWidth
  canvas.height = frame.cutHeight
  const context = canvas.getContext("2d", { willReadFrequently: true })
  const fallback = { centerX: 0, bottomY: 14, width: 0 }
  if (!context) return fallback
  context.drawImage(
    frame.source.image as CanvasImageSource,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    0,
    0,
    frame.cutWidth,
    frame.cutHeight
  )
  const alpha = context.getImageData(0, 0, canvas.width, canvas.height).data
  const isOpaque = (x: number, y: number) =>
    alpha[(y * canvas.width + x) * 4 + 3] !== 0
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!isOpaque(x, y)) continue
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }
  if (maxY < 0) return fallback
  // wings and tails skew the whole outline, so centre on the feet
  const feetTopY = maxY - (maxY - minY) * FEET_SHARE_OF_BODY_HEIGHT
  let feetMinX = Infinity
  let feetMaxX = -Infinity
  for (let y = Math.ceil(feetTopY); y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!isOpaque(x, y)) continue
      feetMinX = Math.min(feetMinX, x)
      feetMaxX = Math.max(feetMaxX, x)
    }
  }
  const untrimmedCenterX =
    frame.x + (feetMinX + feetMaxX + 1) / 2 - frame.realWidth / 2
  return {
    centerX: untrimmedCenterX * sprite.scaleX * (sprite.flipX ? -1 : 1),
    bottomY:
      sprite.y + (frame.y + maxY + 1 - frame.realHeight / 2) * sprite.scaleY,
    width: (maxX - minX + 1) * sprite.scaleX
  }
}

// rides under a unit inside its container, so it follows every move, and
// turns with the unit on the next foam step
export class Surfboard {
  rider: PokemonSprite
  board: Phaser.GameObjects.Sprite
  foamLoop: Phaser.Time.TimerEvent
  riderRestX: number
  riderRestY: number
  boardRestX = 0
  boardRestY = 0
  boardPixel = 2
  boardScale: number | null = null
  shownOrientation: Orientation | null = null
  step = 0

  constructor(scene: Phaser.Scene, rider: PokemonSprite) {
    this.rider = rider
    this.riderRestX = rider.sprite.x
    this.riderRestY = rider.sprite.y
    this.board = scene.add.sprite(0, 0, SURFBOARD_TEXTURE, 0)
    rider.addAt(this.board, rider.getIndex(rider.sprite))
    rider.shadow?.setAlpha(0)
    this.fitToRider()
    this.foamLoop = scene.time.addEvent({
      delay: SURFBOARD_STEP_MS,
      loop: true,
      callback: () => this.advance()
    })
    rider.once("destroy", () => this.destroy())
  }

  // the opponent's point of view draws every unit mirrored
  drawnOrientation(): Orientation {
    return this.rider.flip
      ? OrientationFlip[this.rider.orientation]
      : this.rider.orientation
  }

  fitToRider() {
    const orientation = this.drawnOrientation()
    this.shownOrientation = orientation
    this.rider.sprite.setPosition(this.riderRestX, this.riderRestY)
    const body = measureVisibleBody(this.rider.sprite)
    // sized once, from the first pose: each facing and animation frame
    // measures a different width, and the board must not grow and shrink
    this.boardScale ??= Math.max(
      2,
      (body.width * SURFBOARD_DECK_TO_BODY_WIDTH) /
        SURFBOARD_DECK_WIDTH_IN_PIXELS
    )
    const scale = this.boardScale
    this.boardPixel = Math.round(scale)
    this.boardRestX = body.centerX
    this.boardRestY = body.bottomY
    // the sheet has no nose-on view, so straight up or down rides a steeper
    // diagonal
    const isNoseOn =
      orientation === Orientation.DOWN || orientation === Orientation.UP
    this.board
      .setScale(scale)
      .setFlipX(FACING_LEFT.includes(orientation))
      .setRotation(isNoseOn ? -SURFBOARD_EXTRA_TILT_RADIANS : 0)
    this.applyStep()
  }

  foamFrames(): [number, number] {
    const orientation = this.shownOrientation ?? Orientation.DOWNLEFT
    if (RIDING_UP.includes(orientation)) return [5, 6]
    if (RIDING_DOWN.includes(orientation)) return [2, 4]
    return [0, 1]
  }

  advance() {
    if (!this.board.scene) return
    this.step++
    if (this.drawnOrientation() !== this.shownOrientation) this.fitToRider()
    else this.applyStep()
  }

  // the chop jolts board and rider back by one board pixel on every other
  // foam frame, and the bob moves in whole board pixels, never smoothly
  applyStep() {
    const isJoltFrame = this.step % 2 === 1
    this.board.setFrame(this.foamFrames()[this.step % 2])
    if (REDUCED_MOTION) {
      this.board.setPosition(this.boardRestX, this.boardRestY)
      return
    }
    const facesLeft = this.board.flipX
    const joltX = isJoltFrame
      ? facesLeft
        ? this.boardPixel
        : -this.boardPixel
      : 0
    const bobY =
      SURFBOARD_BOB_STEPS[this.step % SURFBOARD_BOB_STEPS.length] *
      this.boardPixel
    this.board.setPosition(this.boardRestX + joltX, this.boardRestY + bobY)
    this.rider.sprite.setPosition(
      this.riderRestX + joltX,
      this.riderRestY + bobY
    )
  }

  destroy() {
    this.foamLoop.remove()
    if (this.rider.sprite?.scene) {
      this.rider.sprite.setPosition(this.riderRestX, this.riderRestY)
    }
    if (this.board.scene) this.board.destroy()
  }
}
