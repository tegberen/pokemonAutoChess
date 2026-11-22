import Phaser from "phaser"
import { TIDE_GUARDIAN_SLOT_X } from "../../../../config"
import { transformBoardCoordinates } from "../../pages/utils/utils"
import { DEPTH } from "../depths"

// the clickable piece that opens the Tidal Wave popup
export const TIDE_GUARDIAN_INFO_TEXTURE = "beach_sign"

// offsets from the guardian's seat to each piece's origin. The chair stands
// right of the umbrella pole, so its image sits left of the guardian, whose
// feet rest on the chair
const TIDE_GUARDIAN_SPOT_PIECES: {
  texture: string
  offsetX: number
  offsetY: number
  originX: number
  originY: number
  scale: number
  depth: number
}[] = [
  {
    texture: "lifeguard_chair",
    offsetX: -23,
    offsetY: 3,
    originX: 0.5,
    originY: 0.5,
    scale: 2,
    depth: DEPTH.INANIMATE_OBJECTS
  },
  // planted in the sand in the island's bottom left corner, rocks on its base
  {
    texture: TIDE_GUARDIAN_INFO_TEXTURE,
    offsetX: -86,
    offsetY: 113,
    originX: 0.5,
    originY: 1,
    scale: 2,
    depth: DEPTH.INANIMATE_OBJECTS + 0.1
  },
  ...[
    [51, -92],
    [-104, -24],
    [-4, 111]
  ].map(([offsetX, offsetY]) => ({
    texture: "beach_tuft",
    offsetX,
    offsetY,
    originX: 0.5,
    originY: 0.5,
    scale: 2,
    depth: DEPTH.GROUND_DECORATION
  }))
]

export function addTideGuardianSpot(
  scene: Phaser.Scene,
  isLocked: boolean,
  regionTint: number
): Phaser.GameObjects.Image[] {
  const [seatX, seatY] = transformBoardCoordinates(TIDE_GUARDIAN_SLOT_X, 0)
  const drawnPieces = TIDE_GUARDIAN_SPOT_PIECES.filter((piece) =>
    scene.textures.exists(piece.texture)
  )
  return drawnPieces.map((piece) => {
    const image = scene.add
      .image(seatX + piece.offsetX, seatY + piece.offsetY, piece.texture)
      .setOrigin(piece.originX, piece.originY)
      .setScale(piece.scale)
      .setDepth(piece.depth)
      .setTint(regionTint)
    if (isLocked) {
      image.setAlpha(0.6)
      if (scene.game.renderer.type === Phaser.WEBGL) {
        image
          .enableFilters()
          .filters?.internal.addColorMatrix()
          .colorMatrix.grayscale(1)
      }
    }
    return image
  })
}
