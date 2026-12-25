import type Player from "../../../../models/colyseus-models/player"
import type { Pokemon } from "../../../../models/colyseus-models/pokemon"
import { getSynergyTier } from "../../../../models/colyseus-models/synergies"
import PokemonFactory from "../../../../models/pokemon-factory"
import { BOARD_SIDE_HEIGHT, BOARD_WIDTH } from "../../../../config"
import { GamePhaseState } from "../../../../types/enum/Game"
import type { Item } from "../../../../types/enum/Item"
import type { Pkm } from "../../../../types/enum/Pokemon"
import { Synergy } from "../../../../types/enum/Synergy"
import {
  TEST_LAB_OPPONENT_ID,
  type TestLabSide
} from "../../../../types/test-lab"
import {
  isTideGuardianSlot,
  isTideGuardianSlotUnlocked
} from "../../../../utils/board"
import { schemaValues } from "../../../../utils/schemas"
import {
  transformBoardCoordinates,
  transformEntityCoordinates
} from "../../pages/utils/utils"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import ItemContainer from "./item-container"
import PokemonSprite from "./pokemon"

const CELL = 96
const HALF_CELL = CELL / 2
// the colours of the game's sell zone
const REMOVE_ZONE_COLOR = 0x61738a
const REMOVE_ZONE_HOVERED_COLOR = 0x6b8bb2

// world px the view has to hold: both benches in height, the loose items on
// the left and as much on the right so the board stands in the middle
const VIEW_HEIGHT = 866
const VIEW_LEFT = 490
const VIEW_RIGHT = 1526
const VIEW_LEFT_WITH_POTS_AND_TREES = 190
const VIEW_RIGHT_WITH_POTS_AND_TREES = 1410
const VIEW_RIGHT_WITH_TIDE_GUARDIAN = 1800
const MAP_WIDTH = 2400
const MAP_HEIGHT = 1536

// until the server has added the unit for real
const NEW_UNIT_STAYS_MS = 200

export type TestLabCell = { side: TestLabSide; x: number; y: number }
export type TestLabDropTarget = TestLabCell & { unitId?: string }

type OpponentUnit = { sprite: PokemonSprite; look: string }

type TestLabBoardEvents = {
  onSelect: (unitId: string | null, cell: TestLabCell | null) => void
  onMove: (unitId: string, x: number, y: number) => void
  onRemove: (unitId: string, side: TestLabSide) => void
  onItemGiven: (
    item: Item,
    from: TestLabSide,
    to: TestLabSide,
    unitId: string
  ) => void
  onItemsCombined: (itemA: Item, itemB: Item) => void
  onItemRemoved: (item: Item, side: TestLabSide) => void
}

// where the opponent's units stand in a fight, bench included
const opponentCell = (x: number, y: number) =>
  transformEntityCoordinates(x, y - 1, true)

const toWorld = ({ side, x, y }: TestLabCell) =>
  side === "you" ? transformBoardCoordinates(x, y) : opponentCell(x, y)

function getSpriteUnder(object: Phaser.GameObjects.GameObject) {
  let current: Phaser.GameObjects.GameObject | null = object
  while (current && !(current instanceof PokemonSprite)) {
    current = current.parentContainer
  }
  return current as PokemonSprite | null
}

// The opponent's units on the upper half while preparing, and which unit is
// selected. Fights are drawn by the game itself.
export class TestLabBoard {
  private units = new Map<string, OpponentUnit>()
  private cells: Phaser.GameObjects.Image[] = []
  private ownCells: Phaser.GameObjects.Image[] = []
  private highlightedSide: TestLabSide | null = null
  private carriedUnitId: string | null = null
  private selectionMark: Phaser.GameObjects.Image
  private dragged: PokemonSprite | null = null
  private draggedOwnId: string | null = null
  private newUnit: PokemonSprite | null = null
  private newUnitCell: TestLabCell | null = null
  private unitUnderItem: PokemonSprite | undefined
  private removeZone: Phaser.GameObjects.Rectangle
  private removeText: Phaser.GameObjects.Text

  constructor(
    private scene: GameScene,
    private events: TestLabBoardEvents
  ) {
    for (let y = 0; y < BOARD_SIDE_HEIGHT; y++) {
      for (let x = 0; x < BOARD_WIDTH; x++) {
        this.cells.push(
          this.addCell(...opponentCell(x, y)).setData({ x, y })
        )
        this.ownCells.push(
          this.addCell(...transformBoardCoordinates(x, y)).setData({ x, y })
        )
      }
    }
    this.selectionMark = this.addCell(0, 0).setFrame(1)
    this.removeZone = scene.add
      .rectangle(
        0,
        0,
        BOARD_WIDTH * CELL,
        (BOARD_SIDE_HEIGHT - 1) * CELL,
        REMOVE_ZONE_COLOR
      )
      .setStrokeStyle(2, 0x000000, 1)
      .setDepth(DEPTH.SELL_ZONE)
      .setVisible(false)
    this.removeText = scene.add
      .text(0, 0, "Drop here to remove", {
        font: "600 24px Jost",
        color: "white"
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.SELL_ZONE)
      .setVisible(false)
    scene.input.on("pointerdown", this.onPointerDown, this)
    scene.input.on("pointermove", this.onPointerMove, this)
    scene.input.on("pointerup", this.onPointerUp, this)
    scene.input.on("pointerupoutside", this.onPointerUp, this)
    scene.input.on("dragend", this.onDragEnd, this)
    scene.removeLooseItem = (item) => {
      if (scene.room?.state.phase !== GamePhaseState.PICK) return
      events.onItemRemoved(item.name, this.sideOf(item))
    }
  }

  private addCell(x: number, y: number) {
    return this.scene.add
      .image(x, y, "board_cell", 0)
      .setDepth(DEPTH.DROP_CELL)
      .setScale(2)
      .setVisible(false)
  }

  destroy() {
    this.scene.input?.off("pointerdown", this.onPointerDown, this)
    this.scene.input?.off("pointermove", this.onPointerMove, this)
    this.scene.input?.off("pointerup", this.onPointerUp, this)
    this.scene.input?.off("pointerupoutside", this.onPointerUp, this)
    this.scene.input?.off("dragend", this.onDragEnd, this)
    this.scene.removeLooseItem = null
    this.clearUnits()
    this.dropNewUnit(this.newUnit)
    this.cells.concat(this.ownCells).forEach((cell) => cell.destroy())
    this.selectionMark.destroy()
    this.removeZone.destroy()
    this.removeText.destroy()
  }

  render(
    cursor: TestLabCell | null,
    side: TestLabSide,
    carriedUnitId: string | null
  ) {
    const players = this.scene.room?.state.players
    const opponent = players?.get(TEST_LAB_OPPONENT_ID)
    const isPreparing = this.scene.room?.state.phase === GamePhaseState.PICK
    if (isPreparing && opponent) this.renderUnits(opponent)
    else this.clearUnits()
    this.highlightedSide = isPreparing ? side : null
    this.showCells()
    this.showLooseItems(side)

    this.selectionMark.setVisible(isPreparing && cursor !== null)
    if (cursor) this.selectionMark.setPosition(...toWorld(cursor))
    this.renderCarriedUnit(isPreparing ? carriedUnitId : null, cursor)
  }

  // the column beside the board holds the items of the side being changed
  private showLooseItems(side: TestLabSide) {
    const { itemsContainer, room, uid } = this.scene
    const id = side === "you" ? uid! : TEST_LAB_OPPONENT_ID
    const player = room?.state.players.get(id)
    if (player && itemsContainer && itemsContainer.playerId !== id) {
      itemsContainer.setPlayer(player)
    }
  }

  // a picked up unit follows the cursor, and stands on its cell again after
  private renderCarriedUnit(unitId: string | null, cursor: TestLabCell | null) {
    if (this.carriedUnitId && this.carriedUnitId !== unitId) {
      const id = this.carriedUnitId
      const own = this.scene.room?.state.players
        .get(this.scene.uid!)
        ?.board.get(id)
      const theirs = this.units.get(id)?.sprite
      if (theirs) this.putOnItsCell(theirs)
      else if (own) {
        this.scene.board?.pokemons
          .get(id)
          ?.setPosition(
            ...transformBoardCoordinates(own.positionX, own.positionY)
          )
      }
    }
    // the board would snap a carried unit back onto its old cell
    if (unitId) this.scene.board?.cancelBoardReconciliation()
    else if (this.carriedUnitId) this.scene.board?.scheduleBoardReconciliation()
    this.carriedUnitId = unitId
    if (!unitId || !cursor) return
    const sprite =
      this.units.get(unitId)?.sprite ?? this.scene.board?.pokemons.get(unitId)
    sprite?.setPosition(...toWorld(cursor))
  }

  // the side being changed shows its cells
  private showCells() {
    this.cells.forEach((cell) =>
      cell.setVisible(this.highlightedSide === "opponent").setFrame(0)
    )
    this.ownCells.forEach((cell) =>
      cell.setVisible(this.highlightedSide === "you").setFrame(0)
    )
  }

  // for what is dragged out of the panel: an item needs a unit, a unit a cell
  showDropTarget(event: DragEvent, isItem: boolean): TestLabDropTarget | null {
    const target = this.dropTargetAt(event, isItem)
    const [x, y] = target ? toWorld(target) : [Number.NaN, Number.NaN]
    this.cells.concat(this.ownCells).forEach((cell) => {
      const isTarget = cell.x === x && cell.y === y
      cell.setVisible(!isItem || isTarget).setFrame(isTarget ? 1 : 0)
    })
    return target
  }

  hideDropTarget() {
    this.showCells()
    if (!this.newUnitCell) this.newUnit?.setVisible(false)
  }

  pickUpNewUnit(name: Pkm) {
    this.dropNewUnit(this.newUnit)
    this.newUnitCell = null
    this.newUnit = new PokemonSprite(
      this.scene,
      0,
      0,
      PokemonFactory.createPokemonFromName(name),
      this.scene.uid!,
      false,
      false
    )
    this.newUnit
      .setDepth(DEPTH.DRAGGED_POKEMON)
      .setVisible(false)
      .disableInteractive()
  }

  putNewUnitOn(cell: TestLabCell | null) {
    this.newUnitCell = cell
    if (cell) this.newUnit?.setPosition(...toWorld(cell)).setVisible(true)
  }

  // its scene is gone once it was destroyed, by hand or with the page
  private dropNewUnit(sprite: PokemonSprite | null) {
    if (sprite?.scene) sprite.destroy()
  }

  letGoOfNewUnit() {
    const sprite = this.newUnit
    this.newUnit = null
    window.setTimeout(
      () => this.dropNewUnit(sprite),
      this.newUnitCell ? NEW_UNIT_STAYS_MS : 0
    )
    this.newUnitCell = null
  }

  private dropTargetAt(
    { pageX, pageY }: DragEvent,
    isItem: boolean
  ): TestLabDropTarget | null {
    // the browser sends no mouse moves while it drags something
    const { input, cameras, room, uid } = this.scene
    const pointer = input.activePointer
    input.manager.transformPointer(pointer, pageX, pageY, false)
    pointer.updateWorldPoint(cameras.main)
    this.newUnit
      ?.setPosition(pointer.worldX, pointer.worldY)
      .setVisible(true)
    const sprite = isItem ? this.unitAt(pointer) : undefined
    if (sprite) {
      return {
        side: this.units.has(sprite.id) ? "opponent" : "you",
        x: sprite.positionX,
        y: sprite.positionY,
        unitId: sprite.id
      }
    }
    const cell = this.cellUnder(pointer)
    if (!cell) return null
    const playerId = cell.side === "you" ? uid! : TEST_LAB_OPPONENT_ID
    const unit = schemaValues(room!.state.players.get(playerId)!.board).find(
      ({ positionX, positionY }) => positionX === cell.x && positionY === cell.y
    )
    return isItem && !unit ? null : { ...cell, unitId: unit?.id }
  }

  // the whole board as large as it fits beside the synergies and above the bar
  getFrame(
    width: number,
    height: number,
    covered: { left: number; bottom: number }
  ) {
    const you = this.scene.room?.state.players.get(this.scene.uid!)
    const hasPotsOrTrees =
      you !== undefined &&
      (getSynergyTier(you.synergies, Synergy.FLORA) > 1 ||
        getSynergyTier(you.synergies, Synergy.GRASS) > 0)
    const hasTideGuardian =
      you !== undefined &&
      (isTideGuardianSlotUnlocked(you.synergies) ||
        schemaValues(you.board).some((pokemon) =>
          isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
        ))
    const left = hasPotsOrTrees ? VIEW_LEFT_WITH_POTS_AND_TREES : VIEW_LEFT
    const right = hasTideGuardian
      ? VIEW_RIGHT_WITH_TIDE_GUARDIAN
      : hasPotsOrTrees
        ? VIEW_RIGHT_WITH_POTS_AND_TREES
        : VIEW_RIGHT
    const freeWidth = width - covered.left
    const scale = Math.max(
      Math.min(
        (height - covered.bottom) / VIEW_HEIGHT,
        freeWidth / (right - left)
      ),
      width / MAP_WIDTH,
      height / MAP_HEIGHT
    )
    const middle = (covered.left + freeWidth / 2) / scale
    return { scale, left: Math.max(0, (left + right) / 2 - middle) }
  }

  setSpeed(speed: number) {
    this.scene.fightSpeed = speed
    this.scene.tweens.timeScale = speed
    this.scene.time.timeScale = speed
    this.scene.anims.globalTimeScale = speed
  }

  private renderUnits(opponent: Player) {
    this.units.forEach(({ sprite }, id) => {
      if (opponent.board.has(id)) return
      this.stopDragging(sprite)
      sprite.destroy()
      this.units.delete(id)
    })
    opponent.board.forEach((pokemon) => {
      const look = JSON.stringify([
        pokemon.index,
        pokemon.shiny,
        pokemon.maxHP,
        [...pokemon.items.values()],
        [...pokemon.dishes.values()]
      ])
      const unit = this.units.get(pokemon.id)
      if (unit?.look === look && unit.sprite.pokemon === pokemon) {
        if (unit.sprite !== this.dragged) this.putOnItsCell(unit.sprite)
        return
      }
      if (unit) {
        this.stopDragging(unit.sprite)
        unit.sprite.destroy()
      }
      this.units.set(pokemon.id, { sprite: this.addUnit(pokemon), look })
    })
  }

  private addUnit(pokemon: Pokemon) {
    const [x, y] = opponentCell(pokemon.positionX, pokemon.positionY)
    const sprite = new PokemonSprite(
      this.scene,
      x,
      y,
      pokemon,
      TEST_LAB_OPPONENT_ID,
      false,
      false
    )
    // gives it the hand cursor, the dragging itself is done here
    sprite.dragDisabled = false
    return sprite
  }

  private putOnItsCell(sprite: PokemonSprite) {
    sprite.setPosition(...opponentCell(sprite.positionX, sprite.positionY))
  }

  private clearUnits() {
    if (this.dragged) this.stopDragging(this.dragged)
    this.units.forEach(({ sprite }) => sprite.destroy())
    this.units.clear()
  }

  private stopDragging(sprite: PokemonSprite) {
    if (this.dragged !== sprite) return
    this.dragged = null
    this.hideRemoveZone()
    this.showCells()
  }

  // the avatar is a PokemonSprite too and can stand in front of a unit
  private unitAt(pointer: Phaser.Input.Pointer): PokemonSprite | undefined {
    const { input, room, uid } = this.scene
    const ownBoard = room?.state.players.get(uid!)?.board
    return input
      .sortGameObjects(input.hitTestPointer(pointer), pointer)
      .map(getSpriteUnder)
      .find(
        (sprite): sprite is PokemonSprite =>
          sprite !== null &&
          (this.units.has(sprite.id) || ownBoard?.has(sprite.id) === true)
      )
  }

  // anywhere on its cell counts, small units are hard to hit
  private unitOnCellUnder(
    pointer: Phaser.Input.Pointer
  ): PokemonSprite | undefined {
    const sprite = this.unitAt(pointer)
    if (sprite) return sprite
    const cell = this.cellUnder(pointer)
    if (!cell) return undefined
    const sprites =
      cell.side === "you"
        ? [...(this.scene.board?.pokemons.values() ?? [])]
        : [...this.units.values()].map((unit) => unit.sprite)
    return sprites.find(
      ({ positionX, positionY }) => positionX === cell.x && positionY === cell.y
    )
  }

  private sideOf({ playerId }: ItemContainer): TestLabSide {
    return playerId === TEST_LAB_OPPONENT_ID ? "opponent" : "you"
  }

  private outlineUnitUnderItem(sprite: PokemonSprite | undefined) {
    if (sprite === this.unitUnderItem) return
    const previous = this.unitUnderItem
    this.unitUnderItem = sprite
    if (previous?.scene && this.scene.pokemonHovered === previous) {
      this.scene.clearHovered(previous.sprite)
      this.scene.pokemonHovered = null
    }
    if (sprite) this.scene.setPokemonHovered(sprite)
  }

  // your own items on your own units are left to the game
  private onDragEnd(
    pointer: Phaser.Input.Pointer,
    item: Phaser.GameObjects.GameObject
  ) {
    if (!(item instanceof ItemContainer)) return
    this.outlineUnitUnderItem(undefined)
    const from = this.sideOf(item)
    const unit = this.unitOnCellUnder(pointer)
    const to = unit && this.units.has(unit.id) ? "opponent" : "you"
    if (from === "you" && to === "you") return
    if (item.input) {
      item.setPosition(item.input.dragStartX, item.input.dragStartY)
    }
    if (this.scene.room?.state.phase !== GamePhaseState.PICK) return
    if (unit) {
      this.events.onItemGiven(item.name, from, to, unit.id)
      return
    }
    const other = this.scene.input
      .hitTestPointer(pointer)
      .find(
        (object): object is ItemContainer =>
          object instanceof ItemContainer &&
          object !== item &&
          object.pokemonId === null
      )
    if (other) this.events.onItemsCombined(other.name, item.name)
  }

  private onPointerDown(pointer: Phaser.Input.Pointer) {
    if (this.scene.room?.state.phase !== GamePhaseState.PICK) return
    const sprite = this.unitAt(pointer)
    this.units.forEach((unit) => {
      if (unit.sprite !== sprite) unit.sprite.closeDetail()
    })
    if (!pointer.leftButtonDown()) return
    this.events.onSelect(sprite?.id ?? null, this.cellUnder(pointer))
    if (sprite && this.units.get(sprite.id)?.sprite === sprite) {
      this.dragged = sprite
    }
  }

  // covers the half the unit does not stand on, like the game's sell zone
  private showRemoveZone(side: TestLabSide, pointer: Phaser.Input.Pointer) {
    const middle = { x: (BOARD_WIDTH - 1) / 2, y: BOARD_SIDE_HEIGHT / 2 }
    const [x, y] = toWorld({ side, ...middle })
    this.removeZone.setPosition(x, y).setVisible(true)
    this.removeText.setPosition(x, y).setVisible(true)
    const isHovered = this.isOverRemoveZone(pointer)
    this.removeZone
      .setFillStyle(isHovered ? REMOVE_ZONE_HOVERED_COLOR : REMOVE_ZONE_COLOR)
      .setAlpha(isHovered ? 0.9 : 0.8)
  }

  private hideRemoveZone() {
    this.removeZone.setVisible(false)
    this.removeText.setVisible(false)
  }

  private isOverRemoveZone({ worldX, worldY }: Phaser.Input.Pointer) {
    return (
      this.removeZone.visible &&
      this.removeZone.getBounds().contains(worldX, worldY)
    )
  }

  // puts the unit back while the mouse button is still held
  cancelDrag(): boolean {
    const sprite = this.dragged
    if (this.draggedOwnId) {
      this.draggedOwnId = null
      this.hideRemoveZone()
      this.scene.resetDragState()
      this.scene.input.setDragState(this.scene.input.activePointer, 0)
      return true
    }
    if (!sprite || !this.removeZone.visible) return false
    this.stopDragging(sprite)
    sprite.setDepth(DEPTH.POKEMON)
    this.putOnItsCell(sprite)
    return true
  }

  private onPointerMove(pointer: Phaser.Input.Pointer) {
    if (this.scene.itemDragged) {
      const isPreparing = this.scene.room?.state.phase === GamePhaseState.PICK
      const unit = isPreparing ? this.unitOnCellUnder(pointer) : undefined
      const isTheirItem = this.sideOf(this.scene.itemDragged) === "opponent"
      const isTarget = unit && (isTheirItem || this.units.has(unit.id))
      this.outlineUnitUnderItem(isTarget ? unit : undefined)
      return
    }
    // the game itself drags your own units
    const own = this.scene.pokemonDragged
    if (own && this.scene.room?.state.phase === GamePhaseState.PICK) {
      this.draggedOwnId = own.id
      this.showRemoveZone("opponent", pointer)
      return
    }
    if (!this.dragged || !pointer.isDown) return
    if (pointer.getDistance() < 4) return
    this.dragged
      .setPosition(pointer.worldX, pointer.worldY)
      .setDepth(DEPTH.DRAGGED_POKEMON)
    this.showRemoveZone("you", pointer)
    const target = this.cellAt(pointer)
    this.cells.forEach((cell) =>
      cell.setVisible(true).setFrame(cell === target ? 1 : 0)
    )
  }

  private onPointerUp(pointer: Phaser.Input.Pointer) {
    const isRemoved = this.isOverRemoveZone(pointer)
    const ownId = this.draggedOwnId
    this.draggedOwnId = null
    this.hideRemoveZone()
    if (ownId) {
      if (!isRemoved) return
      // it would jump back to its cell until the server has removed it
      this.scene.board?.pokemons.get(ownId)?.setVisible(false)
      this.events.onRemove(ownId, "you")
      return
    }
    const sprite = this.dragged
    if (!sprite) return
    this.stopDragging(sprite)
    if (isRemoved) {
      this.events.onRemove(sprite.id, "opponent")
      return
    }
    sprite.setDepth(DEPTH.POKEMON)
    const target = this.cellAt(pointer)
    const x = target?.getData("x") ?? sprite.positionX
    const y = target?.getData("y") ?? sprite.positionY
    const isSameCell = x === sprite.positionX && y === sprite.positionY
    if (isSameCell || pointer.getDistance() < 4) {
      this.putOnItsCell(sprite)
      return
    }
    // stays under the pointer until the server moves it
    if (target) sprite.setPosition(target.x, target.y)
    this.events.onMove(sprite.id, x, y)
  }

  private cellUnder(pointer: Phaser.Input.Pointer): TestLabCell | null {
    const own = this.cellAt(pointer, this.ownCells)
    if (own) return { side: "you", x: own.getData("x"), y: own.getData("y") }
    const theirs = this.cellAt(pointer)
    return theirs
      ? { side: "opponent", x: theirs.getData("x"), y: theirs.getData("y") }
      : null
  }

  private cellAt(
    { worldX, worldY }: Phaser.Input.Pointer,
    cells = this.cells
  ) {
    return cells.find(
      (cell) =>
        Math.abs(cell.x - worldX) <= HALF_CELL &&
        Math.abs(cell.y - worldY) <= HALF_CELL
    )
  }
}
