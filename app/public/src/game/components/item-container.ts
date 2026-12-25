import type Phaser from "phaser"
import { GameObjects } from "phaser"
import {
  type GuildBounty,
  GuildBountyDetails,
  isGuildBounty
} from "../../../../config/game/guild"
import {
  Berries,
  Dishes,
  type Item,
  ShinyItems,
  SpecialItems,
  TMs,
  Tools,
  Wands,
  WeatherRocks
} from "../../../../types/enum/Item"
import { PkmIndex } from "../../../../types/enum/Pokemon"
import { TEST_LAB_OPPONENT_ID } from "../../../../types/test-lab"
import { isIn } from "../../../../utils/array"
import { getGameScene } from "../../pages/game"
import { preference } from "../../preferences"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import DraggableObject from "./draggable-object"
import ItemDetail from "./item-detail"

const CLAIMED_BOUNTY_PORTRAIT_SIZE = 44

export default class ItemContainer extends DraggableObject {
  scene: GameScene
  detail: ItemDetail | undefined
  sprite: GameObjects.Image
  tempDetail: ItemDetail | undefined
  tempSprite: GameObjects.Image | undefined
  countText: GameObjects.Text | undefined
  circle?: GameObjects.Image
  claimedBountyPortraitKey?: string
  name: Item
  pokemonId: string | null
  playerId: string
  mouseoutTimeout: NodeJS.Timeout | null = null

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    item: Item,
    pokemonId: string | null,
    playerId: string
  ) {
    const currentPlayerUid = getGameScene()?.uid
    const isMovable =
      playerId === currentPlayerUid || playerId === TEST_LAB_OPPONENT_ID
    const itemSize = pokemonId === null ? 60 : 25
    super(scene, x, y, itemSize, itemSize, !isMovable)
    this.name = item
    this.scene = scene
    this.pokemonId = pokemonId
    this.playerId = playerId
    this.circle = scene.add.image(0, 0, "cell", this.cellIndex * 3)
    this.draggable =
      this.pokemonId === null &&
      isMovable &&
      (scene as GameScene).spectate === false
    if (pokemonId) {
      this.circle.setFrame(this.cellIndex * 3 + 2).setScale(0.45)
    } else {
      this.circle.setFrame(this.cellIndex * 3 + (this.draggable ? 0 : 2))
    }
    this.add(this.circle)
    this.sprite = new GameObjects.Image(
      scene,
      0,
      0,
      "item",
      item + ".png"
    ).setScale(pokemonId === null ? 0.5 : 0.25)

    this.add(this.sprite)
    if (pokemonId === null && isGuildBounty(item)) {
      this.showLegendaryOfClaimedBounty(item)
    }
    this.setInteractive()
    this.updateDropZone(true)
  }

  showLegendaryOfClaimedBounty(bounty: GuildBounty) {
    const isClaimed =
      this.scene.room?.state.guildBountyClaimedByPlayerId.get(this.playerId) ===
      true
    if (!isClaimed) return
    const index = PkmIndex[GuildBountyDetails[bounty].pkm]
    const roundPortrait = this.getRoundPortraitTexture(index)
    if (!roundPortrait) return
    this.claimedBountyPortraitKey = `portrait-${index}`
    this.sprite
      .setTexture(roundPortrait)
      .setDisplaySize(
        CLAIMED_BOUNTY_PORTRAIT_SIZE,
        CLAIMED_BOUNTY_PORTRAIT_SIZE
      )
  }

  getRoundPortraitTexture(index: string): string | null {
    const { textures } = this.scene
    const roundKey = `round-portrait-${index}`
    if (textures.exists(roundKey)) return roundKey
    if (!textures.exists(`portrait-${index}`)) return null
    const portrait = textures
      .get(`portrait-${index}`)
      .getSourceImage() as HTMLImageElement
    const size = portrait.width
    const texture = textures.createCanvas(roundKey, size, size)
    if (!texture) return null
    const context = texture.getContext()
    context.beginPath()
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    context.clip()
    context.drawImage(portrait, 0, 0)
    texture.refresh()
    return roundKey
  }

  get cellIndex() {
    if (isIn(ShinyItems, this.name)) return 1
    if (isIn(Berries, this.name)) return 2
    if (isIn(Tools, this.name)) return 3
    if (isIn(WeatherRocks, this.name)) return 4
    if (isIn(SpecialItems, this.name)) return 5
    if (isIn(TMs, this.name) || isIn(Wands, this.name)) return 6
    if (isIn(Dishes, this.name)) return 7
    return 0
  }

  updateDropZone(value: boolean) {
    if (this.input) {
      this.input.dropZone = value
    }
  }

  onPointerOver(pointer) {
    super.onPointerOver(pointer)
    if (preference("showDetailsOnHover") && !this.detail?.visible) {
      this.mouseoutTimeout && clearTimeout(this.mouseoutTimeout)
      this.openDetail()
    }
    this.updateDropZone(false)
    if (this.draggable) {
      this.circle?.setFrame(this.cellIndex * 3 + 1)
    }
  }

  onPointerOut() {
    super.onPointerOut()
    if (!this.dragDisabled) {
      this.updateDropZone(true)
    }
    if (this.draggable) {
      this.circle?.setFrame(this.cellIndex * 3)
    }
    if (preference("showDetailsOnHover")) {
      this.mouseoutTimeout = setTimeout(
        () => {
          if (this.detail?.visible) {
            this.closeDetail()
          }
        },
        this.pokemonId === null ? 100 : 0
      )
    }
  }

  onPointerDown(
    pointer: Phaser.Input.Pointer,
    event: Phaser.Types.Input.EventData
  ) {
    super.onPointerDown(pointer, event)
    this.parentContainer.bringToTop(this)
    event.stopPropagation()
    if (
      pointer.rightButtonDown() &&
      this.pokemonId === null &&
      this.scene.removeLooseItem
    ) {
      this.scene.removeLooseItem(this)
    } else if (pointer.rightButtonDown() && !preference("showDetailsOnHover")) {
      if (!this.detail?.visible) {
        this.openDetail()
        this.updateDropZone(false)
      } else {
        this.closeDetail()
        this.updateDropZone(true)
      }
    }
  }

  onPointerUp() {
    super.onPointerUp()
    this.updateDropZone(false)
  }

  openDetail() {
    if (this.parentContainer.visible) {
      this.scene.closeTooltips() // close other open tooltips

      if (this.detail === undefined) {
        this.detail = new ItemDetail(
          this.scene,
          0,
          0,
          this.name,
          this.claimedBountyPortraitKey &&
            this.scene.textures.getBase64(this.claimedBountyPortraitKey)
        )
        this.detail.setDepth(DEPTH.TOOLTIP)
        this.detail.setPosition(
          this.detail.width * 0.5 + 40,
          this.detail.height * 0.5
        )
        this.detail.setVisible(false)
        this.detail.dom.addEventListener("mouseenter", () => {
          this.mouseoutTimeout && clearTimeout(this.mouseoutTimeout)
        })
        this.detail.dom.addEventListener("mouseleave", () => {
          if (preference("showDetailsOnHover")) {
            this.mouseoutTimeout = setTimeout(
              () => {
                if (this.detail?.visible) {
                  this.closeDetail()
                }
              },
              this.pokemonId === null ? 100 : 0
            )
          }
        })

        this.add(this.detail)
      }

      this.detail.setVisible(true)
    }
  }

  closeDetail() {
    if (this.tempDetail || this.tempSprite) {
      this.sprite.setVisible(true)
      if (this.tempDetail) {
        this.tempDetail.destroy()
      }
      if (this.tempSprite) {
        this.tempSprite.destroy()
      }
    }
    this.detail?.setVisible(false)
  }

  showTempDetail(item: Item) {
    this.detail?.setVisible(false)
    this.sprite.setVisible(false)
    this.tempSprite = new GameObjects.Image(
      this.scene,
      0,
      0,
      "item",
      item + ".png"
    ).setScale(this.pokemonId === null ? 0.5 : 0.25)
    this.tempDetail = new ItemDetail(this.scene, 0, 0, item as any)
    this.tempDetail.setDepth(DEPTH.TOOLTIP)
    this.tempDetail.setPosition(
      this.tempDetail.width * 0.5 + 40,
      this.tempDetail.height * 0.5 + 40
    )
    this.add(this.tempSprite)
    this.add(this.tempDetail)
    this.tempDetail.setVisible(true)
  }

  showCooldown(roundsLeft: number) {
    this.draggable = false
    this.circle?.setFrame(this.cellIndex * 3 + 2)
    this.sprite.setTint(0x777777)
    const cooldownText = new GameObjects.Text(
      this.scene,
      0,
      0,
      roundsLeft.toString(),
      {
        fontSize: "22px",
        fontFamily: "Jost",
        fontStyle: "bold",
        color: "#FFFFFF",
        stroke: "#000000",
        strokeThickness: 3
      }
    ).setOrigin(0.5)
    this.add(cooldownText)
  }

  updateCount(value: number, hideWhenZero = false) {
    if (hideWhenZero && value === 0) {
      this.countText?.setVisible(false)
      return
    }
    this.countText?.setVisible(true)
    if (this.countText === undefined) {
      const textStyle = {
        fontSize: "16px",
        fontFamily: "Jost",
        color: "#FFFFFF",
        align: "center",
        strokeThickness: 2,
        stroke: "#000000"
      }
      this.countText = this.scene.add.existing(
        new GameObjects.Text(this.scene, 15, -12, value.toString(), textStyle)
      )
      this.add(this.countText)
      this.countText.setAlign("left")
    } else {
      this.countText.setText(value.toString())
    }
  }

  destroy(fromScene?: boolean | undefined): void {
    super.destroy(fromScene)
    this.closeDetail()
  }
}
