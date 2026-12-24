import { t } from "i18next"
import { GameObjects } from "phaser"
import type { Item } from "../../../../types/enum/Item"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import "./berry-tree-menu.css"

type BerryTreeMenuOption = {
  label: string
  icon: string
  color: "red" | "green"
  onClick: () => void
}

function createOptionButton({
  label,
  icon,
  color,
  onClick
}: BerryTreeMenuOption) {
  const button = document.createElement("button")
  button.className = `bubbly ${color}`
  const image = document.createElement("img")
  image.src = icon
  image.alt = ""
  image.width = 24
  image.height = 24
  button.append(image, label)
  button.addEventListener("click", onClick)
  return button
}

export default class BerryTreeMenu extends GameObjects.DOMElement {
  constructor({
    scene,
    x,
    y,
    berry,
    onChop,
    onHarvest
  }: {
    scene: GameScene
    x: number
    y: number
    berry: Item
    onChop: () => void
    onHarvest: () => void
  }) {
    super(scene, x, y)
    const menu = document.createElement("div")
    menu.className = "my-container berry-tree-menu"
    // Phaser listens on the window and would also click what lies behind
    for (const press of ["mousedown", "touchstart"]) {
      menu.addEventListener(press, (event) => event.stopPropagation())
    }
    menu.append(
      createOptionButton({
        label: t("chop"),
        icon: "/assets/icons/CRIT_POWER.png",
        color: "red",
        onClick: onChop
      }),
      createOptionButton({
        label: t("harvest"),
        icon: `/assets/item/${berry}.png`,
        color: "green",
        onClick: onHarvest
      })
    )
    // Phaser sets its own display on the element it is given
    const dom = document.createElement("div")
    dom.append(menu)
    this.setElement(dom)
    this.setOrigin(0.5, 1)
    this.setDepth(DEPTH.TOOLTIP)
    scene.add.existing(this)
  }
}
