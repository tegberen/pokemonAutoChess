import { t } from "i18next"
import Phaser, { GameObjects } from "phaser"
import { GOLDEN_BERRY_TREE_TYPES, getRegionTint } from "../../../../config"
import type Player from "../../../../models/colyseus-models/player"
import { getSynergyTier } from "../../../../models/colyseus-models/synergies"
import { Transfer } from "../../../../types"
import {
  Blessing,
  LUMBERJACK_CRIT_POWER_PER_TREE,
  LUMBERJACK_MAX_HP_PER_TREE
} from "../../../../types/enum/Blessing"
import { Pkm, PkmFamily } from "../../../../types/enum/Pokemon"
import { Synergy } from "../../../../types/enum/Synergy"
import { schemaValues } from "../../../../utils/schemas"
import { preference } from "../../preferences"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { addAbilitySprite } from "./abilities-animations"
import BerryTreeMenu from "./berry-tree-menu"
import type BoardManager from "./board-manager"
import ItemDetail from "./item-detail"
import {
  getGuideLesson,
  getGuideRipeBerries
} from "../../../../core/guide/guide-stage"

export class BerryTree extends GameObjects.Container {
  scene: GameScene
  manager: BoardManager
  index: number
  sprite: GameObjects.Sprite
  detail: ItemDetail | undefined
  menu: BerryTreeMenu | undefined
  mouseoutTimeout: NodeJS.Timeout | null = null
  player: Player

  constructor(manager: BoardManager, x: number, y: number, i: number) {
    super(manager.scene, x, y)
    this.scene = manager.scene
    this.manager = manager
    this.index = i
    this.player = manager.player
    const stage = this.player.berryTreesStages[i]
    const grassTier = getSynergyTier(this.player.synergies, Synergy.GRASS)
    const type =
      grassTier === 4
        ? GOLDEN_BERRY_TREE_TYPES[i]
        : this.player.berryTreesType[i]

    this.sprite = new Phaser.GameObjects.Sprite(
      this.scene,
      0,
      0,
      "berry_trees",
      type + "_1.png"
    )
    this.add(this.sprite)
    this.setSize(72, 72)
    this.sprite
      .setDepth(DEPTH.INANIMATE_OBJECTS)
      .setScale(2, 2)
      .setOrigin(0.5, 1)
      .setTint(getRegionTint(this.scene.mapName, preference("colorblindMode")))
    if (stage === 0) {
      this.sprite.anims.play("CROP")
    } else {
      this.sprite.anims.play(`${type}_TREE_STEP_${stage}`)
    }

    this.sprite
      .setInteractive()
      .on("pointerover", (pointer: Phaser.Input.Pointer) => {
        this.onPointerOver(pointer)
      })
      .on("pointerout", () => this.onPointerOut())
      .on(
        "pointerdown",
        (
          pointer: Phaser.Input.Pointer,
          _x: number,
          _y: number,
          event: Phaser.Types.Input.EventData
        ) => {
          this.onPointerDown(pointer, event)
        }
      )

    this.scene.add.existing(this)
  }

  openDetail() {
    this.scene.closeTooltips() // close other open tooltips

    if (this.detail === undefined) {
      const type = this.player.berryTreesType[this.index]
      this.detail = new ItemDetail(this.scene, 0, 0, type)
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
          this.mouseoutTimeout = setTimeout(() => {
            if (this.detail?.visible) {
              this.closeDetail()
            }
          }, 0)
        }
      })

      this.add(this.detail)
    }

    this.detail.setVisible(true)
  }

  closeDetail() {
    this.detail?.setVisible(false)
  }

  get berry() {
    return getSynergyTier(this.player.synergies, Synergy.GRASS) === 4
      ? GOLDEN_BERRY_TREE_TYPES[this.index]
      : this.player.berryTreesType[this.index]
  }

  canBeChopped() {
    // player.blessings only exists on the server
    const blessings = this.scene.room?.state.blessingsByPlayerId.get(
      this.player.id
    )?.blessings
    return (
      !!blessings?.includes(Blessing.LUMBERJACK) &&
      schemaValues(this.player.board).some(
        (pokemon) => PkmFamily[pokemon.name] === Pkm.TREECKO
      )
    )
  }

  openMenu() {
    this.scene.closeTooltips()
    this.menu = new BerryTreeMenu({
      scene: this.scene,
      x: this.x,
      y: this.y - this.sprite.displayHeight,
      berry: this.berry,
      onChop: () => this.chop(),
      onHarvest: () => this.harvest()
    })
  }

  closeMenu() {
    this.menu?.destroy()
    this.menu = undefined
  }

  harvest() {
    this.closeMenu()
    this.scene.room?.send(Transfer.PICK_BERRY, this.index)
    this.manager.displayText(this.x, this.y, t("berry_gained"), true)
    this.sprite.play("CROP")
  }

  chop() {
    this.closeMenu()
    if (!this.canBeChopped()) return
    this.scene.room?.send(Transfer.CHOP_BERRY_TREE, this.index)
    addAbilitySprite(this.scene, "CUT", 0, [
      this.x,
      this.y - this.sprite.displayHeight / 2
    ])
    this.manager.displayText(
      this.x,
      this.y,
      t("tree_chopped", {
        maxHP: LUMBERJACK_MAX_HP_PER_TREE,
        critPower: LUMBERJACK_CRIT_POWER_PER_TREE
      }),
      true
    )
    this.sprite.play("CROP")
  }

  destroy(fromScene?: boolean) {
    this.closeMenu()
    super.destroy(fromScene)
  }

  onPointerOver(pointer: Phaser.Input.Pointer) {
    // the pointer crosses the other trees on its way to an open menu
    if (this.manager.berryTrees.some((tree) => tree.menu)) return
    if (preference("showDetailsOnHover") && !this.detail?.visible) {
      this.mouseoutTimeout && clearTimeout(this.mouseoutTimeout)
      this.openDetail()
    }
  }

  onPointerOut() {
    if (preference("showDetailsOnHover")) {
      this.mouseoutTimeout = setTimeout(() => {
        if (this.detail?.visible) {
          this.closeDetail()
        }
      }, 0)
    }
  }

  onPointerDown(
    pointer: Phaser.Input.Pointer,
    event: Phaser.Types.Input.EventData
  ) {
    //this.parentContainer.bringToTop(this)
    event.stopPropagation()
    if (pointer.rightButtonDown() && !preference("showDetailsOnHover")) {
      if (!this.detail?.visible) {
        this.openDetail()
      } else {
        this.closeDetail()
      }
    } else {
      if (this.player.id !== this.scene.uid) return
      /* Refused server side too; checked here so the crop animation and the
         "berry gained" text never play for a harvest that does not happen. */
      const state = this.scene.room?.state
      if (state && getGuideLesson(state) && getGuideRipeBerries(state) === null) {
        this.manager.displayGuideMessage(t("guide.berries_not_yet"))
        return
      }
      const stage = this.player.berryTreesStages[this.index]
      if (this.scene.room && stage >= 3) {
        if (this.menu) this.closeMenu()
        else if (!getGuideLesson(this.scene.room.state) && this.canBeChopped()) {
          this.openMenu()
        } else this.harvest()
      } else {
        this.manager.displayText(
          pointer.worldX,
          pointer.worldY,
          t("berry_unripe"),
          true
        )
      }
    }
  }
}
