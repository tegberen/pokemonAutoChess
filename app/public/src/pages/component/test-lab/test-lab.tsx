import type { Room } from "@colyseus/sdk"
import { useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import {
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH,
  FIGHTING_PHASE_DURATION,
  RegionDetails
} from "../../../../../config"
import type GameState from "../../../../../rooms/states/game-state"
import { type Emotion, Transfer } from "../../../../../types"
import type { Blessing } from "../../../../../types/enum/Blessing"
import type { DungeonPMDO } from "../../../../../types/enum/Dungeon"
import { GamePhaseState } from "../../../../../types/enum/Game"
import type { Item } from "../../../../../types/enum/Item"
import {
  Pkm,
  PkmFamily,
  PkmIndex
} from "../../../../../types/enum/Pokemon"
import type { Synergy } from "../../../../../types/enum/Synergy"
import { Weather } from "../../../../../types/enum/Weather"
import type {
  IBot,
  IDetailledPokemon
} from "../../../../../types/models/bot-v2"
import {
  TEST_LAB_MAX_LEVEL,
  TEST_LAB_OPPONENT_ID,
  TEST_LAB_STAGE,
  type TestLabRefusal,
  type TestLabSetup,
  type TestLabSide,
  type TestLabSpeed,
  TestLabSpeeds,
  type TestLabUpdate
} from "../../../../../types/test-lab"
import { schemaValues } from "../../../../../utils/schemas"
import { clamp } from "../../../../../utils/number"
import {
  TestLabBoard,
  type TestLabCell,
  type TestLabDropTarget
} from "../../../game/components/test-lab-board"
import { DEPTH } from "../../../game/depths"
import { getGameContainer, getGameScene } from "../../game"
import { cc } from "../../utils/jsx"
import { LocalStoreKeys, localStore, useLocalStore } from "../../utils/store"
import BlessingPicker from "../bot-builder/blessing-picker"
import ItemPicker from "../bot-builder/item-picker"
import PokemonPicker from "../bot-builder/pokemon-picker"
import { DpsMeterTabs } from "../game/game-dps-meter"
import PokemonPortrait from "../pokemon-portrait"
import {
  BlessingIcon,
  BlessingTooltipCard
} from "../synergy/blessing-tooltip-card"
import Synergies from "../synergy/synergies"
import { Tooltip } from "../tooltip/tooltip"
import {
  editInTeamPlanner,
  sendToTestLab,
  setShownSide
} from "./test-lab-connection"
import TestLabKeys from "./test-lab-keys"
import { getPresetUnits, type TestLabPreset } from "./test-lab-presets"
import { TestLabReview } from "./test-lab-review"
import {
  fetchBots,
  getPresetResults,
  getSearchableContent,
  search,
  type TestLabResult
} from "./test-lab-search"
import "./test-lab.css"

const REFUSALS: Record<TestLabRefusal, string> = {
  no_room: "No free cell left on this side",
  wish_refused: "This Wish can't be picked with this setup",
  item_refused: "This unit can't take that item",
  empty_board: "Put a unit on your board first",
  nothing_to_undo: "Nothing to undo",
  error: "That failed, the server log says why"
}

const ARROWS: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  arrowdown: [0, -1],
  arrowup: [0, 1],
  arrowright: [1, 0]
}
const BOARD_ARROWS: Record<string, [number, number]> = {
  ...ARROWS,
  h: [-1, 0],
  j: [0, -1],
  k: [0, 1],
  l: [1, 0]
}
const PICK_UP_KEYS = [" ", "enter", "m"]
const CURSOR_START = { x: 3, y: 3 }
const LONGEST_WAIT_FOR_NEW_UNIT_MS = 1000
const LONGEST_WAIT_FOR_MOVE_MS = 500

const UNITS_TAB = 0
const ITEMS_TAB = 1
const STATS_TAB = 4
const REVIEW_TAB = 5
const SHOWN_TAB_CLASSES = "react-tabs__tab-panel--selected test-lab-tab-shown"

const WISH_TOOLTIP = "test-lab-wish"

const NO_DRAG_IMAGE = new Image()
NO_DRAG_IMAGE.src =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

const LEVELS = Array.from({ length: TEST_LAB_MAX_LEVEL }, (_, i) => i + 1)

type LabUnit = {
  id: string
  name: Pkm
  index: string
  shiny: boolean
  emotion: Emotion
  x: number
  y: number
  stacks: number
  items: Item[]
}

type LabSideView = {
  level: number
  map: DungeonPMDO | "town"
  wishes: Blessing[]
  synergies: [Synergy, number][]
  units: LabUnit[]
}

type LabView = { phase: GamePhaseState } & Record<TestLabSide, LabSideView>

function readSide(state: GameState, playerId: string): LabSideView {
  const player = state.players.get(playerId)!
  const wishes = state.blessingsByPlayerId.get(playerId)?.blessings
  return {
    level: player.experienceManager.level,
    map: player.map,
    wishes: wishes ? [...wishes] : [],
    synergies: [...player.synergies.entries()] as [Synergy, number][],
    units: schemaValues(player.board).map((pokemon) => ({
      id: pokemon.id,
      name: pokemon.name,
      index: pokemon.index,
      shiny: pokemon.shiny,
      emotion: pokemon.emotion,
      x: pokemon.positionX,
      y: pokemon.positionY,
      stacks: pokemon.stacks,
      items: schemaValues(pokemon.items)
    }))
  }
}

function readLab(state: GameState): LabView {
  const you = [...state.players.keys()].find(
    (id) => id !== TEST_LAB_OPPONENT_ID
  )!
  return {
    phase: state.phase,
    you: readSide(state, you),
    opponent: readSide(state, TEST_LAB_OPPONENT_ID)
  }
}

// read again on every patch, drawn again only when something shown changed
function useLabView(room: Room<GameState>): LabView {
  const [view, setView] = useState(() => readLab(room.state))
  useEffect(() => {
    let lastSeen = ""
    const refresh = () => {
      const next = readLab(room.state)
      const serialized = JSON.stringify(next)
      if (serialized === lastSeen) return
      lastSeen = serialized
      setView(next)
    }
    refresh()
    room.onStateChange(refresh)
    return () => room.onStateChange.remove(refresh)
  }, [room])
  return view
}

function NumberField(props: {
  label: string
  value: number
  max: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  const [text, setText] = useState(`${props.value}`)
  useEffect(() => setText(`${props.value}`), [props.value])
  const commit = () => {
    const value = Number.parseInt(text)
    if (Number.isNaN(value)) setText(`${props.value}`)
    else if (value !== props.value) props.onChange(value)
  }
  return (
    <label className="test-lab-field">
      {props.label}
      <input
        type="number"
        min={0}
        max={props.max}
        value={text}
        disabled={props.disabled}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
    </label>
  )
}

function hideBrokenImage(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.style.visibility = "hidden"
}

export default function TestLab({ room }: { room: Room<GameState> }) {
  const { t: translate } = useTranslation()
  const t = translate as (key: string) => string
  const view = useLabView(room)
  const [side, setSide] = useState<TestLabSide>("you")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cursor, setCursor] = useState<TestLabCell | null>(null)
  const [carriedId, setCarriedId] = useState<string | null>(null)
  const [areKeysShown, setAreKeysShown] = useState(false)
  const [tab, setTab] = useState(UNITS_TAB)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [notice, setNotice] = useState("")
  const [presetName, setPresetName] = useState("")
  const [bots, setBots] = useState<TestLabResult[]>([])
  const [presets, setPresets] = useLocalStore<TestLabPreset[]>(
    LocalStoreKeys.TEST_LAB_PRESETS,
    []
  )
  const [plannerBoard] = useLocalStore<IDetailledPokemon[]>(
    LocalStoreKeys.TEAM_PLANNER,
    []
  )
  const [status, setStatus] = useState<
    Extract<TestLabUpdate, { type: "status" }> | undefined
  >()
  const board = useRef<TestLabBoard | null>(null)
  const synergiesBox = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const latestSetup = useRef<TestLabSetup | null>(null)
  const newUnitId = useRef<string | null>(null)
  const answerTimer = useRef(0)
  // the next move starts again where Esc was pressed
  const leftCell = useRef<TestLabCell | null>(null)
  const dropCell = useRef<{ x: number; y: number } | null>(null)
  const waitingKeys = useRef<string[]>([])
  const viewRef = useRef(view)
  viewRef.current = view
  const sideRef = useRef(side)
  sideRef.current = side
  const tabRef = useRef(tab)
  tabRef.current = tab
  const tabBeforeFight = useRef(UNITS_TAB)

  useEffect(() => setShownSide(side), [side])

  const isFighting = view.phase === GamePhaseState.FIGHT
  const current = view[side]
  const selected = current.units.find((unit) => unit.id === selectedId)
  const speed = ((status?.speedPercent ?? 100) / 100) as TestLabSpeed
  const speedBeforePause = useRef<TestLabSpeed>(1)
  if (speed > 0) speedBeforePause.current = speed

  const carried = current.units.find((unit) => unit.id === carriedId)
  // the cursor stands on the selected unit, except while carrying it
  const cell: TestLabCell | null =
    selected && !carried ? { side, x: selected.x, y: selected.y } : cursor

  const leaveStats = () => {
    if (tabRef.current === STATS_TAB) setTab(tabBeforeFight.current)
  }

  const selectUnit = (unitId: string | null, clicked: TestLabCell | null) => {
    setCarriedId(null)
    setSelectedId(unitId)
    setCursor(clicked)
    if (unitId === null) {
      if (clicked) setSide(clicked.side)
      return
    }
    leaveStats()
    const isTheirs = viewRef.current.opponent.units.some(
      (unit) => unit.id === unitId
    )
    setSide(isTheirs ? "opponent" : "you")
  }

  useEffect(() => {
    const stopListening = room.onMessage(
      Transfer.TEST_LAB,
      (update: TestLabUpdate) => {
        switch (update.type) {
          case "status":
            return setStatus(update)
          case "setup":
            latestSetup.current = update.setup
            localStore.set(LocalStoreKeys.TEST_LAB_SETUP, update.setup)
            return
          case "added":
            newUnitId.current = update.unitId
            if (update.side === sideRef.current) setSelectedId(update.unitId)
            else playWaitingKeys()
            return
          case "refused":
            playWaitingKeys()
            return setNotice(REFUSALS[update.reason])
        }
      }
    )
    sendToTestLab({ action: "hello" })
    fetchBots()
      .then(setBots)
      .catch(() => setBots([]))
    return () => stopListening()
  }, [room])

  useEffect(() => {
    const scene = getGameScene()
    if (!scene) return
    const sendFromBoard = (message: Parameters<typeof sendToTestLab>[0]) => {
      setNotice("")
      sendToTestLab(message)
    }
    const labBoard = new TestLabBoard(scene, {
      onSelect: selectUnit,
      onMove: (unitId, x, y) =>
        sendFromBoard({ action: "moveUnit", side: "opponent", unitId, x, y }),
      onRemove: (unitId, unitSide) =>
        sendFromBoard({ action: "removeUnit", side: unitSide, unitId }),
      onItemGiven: (item, from, to, unitId) =>
        sendFromBoard({ action: "addItem", side: to, item, unitId, from }),
      onItemsCombined: (itemA, itemB) =>
        sendFromBoard({
          action: "combineItems",
          side: "opponent",
          itemA,
          itemB
        }),
      onItemRemoved: (item, itemSide) =>
        sendFromBoard({ action: "removeItem", side: itemSide, item })
    })
    board.current = labBoard
    const gameContainer = getGameContainer()
    gameContainer.getLabFrame = (width, height) => {
      const canvasLeft = gameContainer.div.getBoundingClientRect().left
      const synergies = synergiesBox.current!.getBoundingClientRect()
      return labBoard.getFrame(width, height, {
        left: synergies.right - canvasLeft,
        bottom: height - bar.current!.getBoundingClientRect().top
      })
    }
    return () => {
      board.current = null
      gameContainer.getLabFrame = null
      labBoard.destroy()
    }
  }, [])

  useEffect(() => {
    board.current?.render(cell, side, carried?.id ?? null)
  }, [view, side, carried?.id, cell?.side, cell?.x, cell?.y])

  // a saved region can arrive before the scene is ready to load its map
  useEffect(() => {
    const scene = getGameScene()
    const { map } = view.you
    if (!scene || map === "town" || scene.tilemaps.has(map)) return
    scene.preloadMaps([map]).then(() => scene.load.start())
  }, [])

  // the view never moves during a fight
  const synergiesShown = JSON.stringify(view.you.synergies)
  useEffect(() => {
    if (!isFighting) getGameContainer().resize()
  }, [isFighting, synergiesShown])

  useEffect(() => {
    if (!isFighting) return
    closeSearch()
    setCarriedId(null)
    if (tab !== STATS_TAB) tabBeforeFight.current = tab
    // a review is watched fight after fight from its own list
    if (tab !== REVIEW_TAB) setTab(STATS_TAB)
  }, [isFighting])

  useEffect(() => {
    board.current?.setSpeed(isFighting ? speed : 1)
  }, [isFighting, speed])

  const send = (message: Parameters<typeof sendToTestLab>[0]) => {
    setNotice("")
    setCursor(cell)
    setCarriedId(null)
    sendToTestLab(message)
    if (message.action === "reset") setTab(tabBeforeFight.current)
  }
  const toggleFight = () => send({ action: isFighting ? "reset" : "fight" })
  const review = (name: Pkm) => {
    if (isFighting) send({ action: "reset" })
    send({ action: "review", name })
  }

  const goTo = (next: TestLabCell) => {
    setCursor(next)
    if (carried) return
    const unit = view[next.side].units.find(
      ({ x, y }) => x === next.x && y === next.y
    )
    setSide(next.side)
    setSelectedId(unit?.id ?? null)
    if (unit) leaveStats()
  }

  const moveCursor = ([right, up]: [number, number]) => {
    if (!cell) {
      const { x, y } = leftCell.current ?? CURSOR_START
      return goTo({ side, x, y })
    }
    // both boards as one, counted from your bench up to theirs
    const lastRow = 2 * BOARD_SIDE_HEIGHT - 1
    const isTheirs = cell.side === "opponent"
    const row = isTheirs ? lastRow - cell.y : cell.y
    const lowest = carried && isTheirs ? BOARD_SIDE_HEIGHT : 0
    const highest = !carried || isTheirs ? lastRow : BOARD_SIDE_HEIGHT - 1
    const nextRow = clamp(row + up, lowest, highest)
    const x = clamp(cell.x + right, 0, BOARD_WIDTH - 1)
    goTo(
      nextRow < BOARD_SIDE_HEIGHT
        ? { side: "you", x, y: nextRow }
        : { side: "opponent", x, y: lastRow - nextRow }
    )
  }

  const switchSide = () => {
    const other = side === "you" ? "opponent" : "you"
    setCarriedId(null)
    if (cell && !carried) goTo({ ...cell, side: other })
    else {
      setSide(other)
      setSelectedId(null)
      setCursor(null)
    }
  }

  const dropCarried = () => {
    if (!carried || !cursor) return
    const { x, y } = cursor
    if (x === carried.x && y === carried.y) setCarriedId(null)
    else {
      // it stays at the cursor until the server has moved it
      dropCell.current = { x, y }
      window.clearTimeout(answerTimer.current)
      answerTimer.current = window.setTimeout(
        finishDrop,
        LONGEST_WAIT_FOR_MOVE_MS
      )
      sendToTestLab({
        action: "moveUnit",
        side,
        unitId: carried.id,
        x,
        y
      })
    }
  }

  function finishDrop() {
    dropCell.current = null
    setCarriedId(null)
    playWaitingKeys()
  }

  // the planner has no bench
  const editBoard = () => {
    const units = current.units.filter(({ y }) => y > 0)
    if (units.length === 0) return setNotice("No units on this board to edit")
    setCarriedId(null)
    editInTeamPlanner(
      units.map(({ id, name, emotion, shiny, items, x, y }) => ({
        unitId: id,
        name,
        emotion,
        shiny,
        items: [...items],
        x,
        y
      }))
    )
  }

  const openSearch = () => {
    flushSync(() => setIsSearchOpen(true))
    searchField.current?.focus()
  }

  function closeSearch() {
    setIsSearchOpen(false)
    setQuery("")
    setActiveIndex(0)
  }

  const addToSide = (name: Pkm) => {
    if (isFighting) return
    send({ action: "addUnit", side, name, keepsSelection: true })
  }

  const addWish = (wish: Blessing) => {
    if (!isFighting) send({ action: "addWish", side, wish })
  }

  const dropFromPanel = (dragged: string, target: TestLabDropTarget | null) => {
    if (isFighting) return
    const [kind, name] = dragged.split(",")
    if (kind === "pokemon" && target) {
      send({
        action: "addUnit",
        side: target.side,
        name: name as Pkm,
        x: target.x,
        y: target.y,
        replacedId: target.unitId,
        keepsSelection: true
      })
    } else if (kind === "item") {
      send({
        action: "addItem",
        side: target?.side ?? side,
        item: name as Item,
        unitId: target?.unitId
      })
    } else if (kind === "blessing") {
      send({
        action: "addWish",
        side: target?.side ?? side,
        wish: name as Blessing
      })
    }
  }
  const latestFromPanel = useRef({ addToSide, addWish, dropFromPanel })
  latestFromPanel.current = { addToSide, addWish, dropFromPanel }

  // the portrait follows the mouse, and turns into the unit over the board
  const startUnitDrag = (event: React.DragEvent, name: Pkm) => {
    const portrait = event.currentTarget.querySelector("img")
    if (!portrait) return
    event.dataTransfer.setDragImage(NO_DRAG_IMAGE, 0, 0)
    const { width, height } = portrait.getBoundingClientRect()
    const follower = portrait.cloneNode() as HTMLImageElement
    follower.className = "test-lab-dragged-portrait"
    follower.style.width = `${width}px`
    follower.style.height = `${height}px`
    document.body.append(follower)
    board.current?.pickUpNewUnit(name)

    const follow = ({ clientX, clientY, target }: DragEvent) => {
      const isOverGame = getGameContainer().div.contains(target as Node)
      follower.style.visibility = isOverGame ? "hidden" : "visible"
      const x = clientX - width / 2
      const y = clientY - height / 2
      follower.style.translate = `${x}px ${y}px`
    }
    follow(event.nativeEvent)
    document.addEventListener("dragover", follow)
    document.addEventListener(
      "dragend",
      () => {
        document.removeEventListener("dragover", follow)
        follower.remove()
        board.current?.letGoOfNewUnit()
      },
      { once: true }
    )
  }

  useEffect(() => {
    const game = getGameContainer().div
    const showTarget = (event: DragEvent) => {
      event.preventDefault()
      return board.current?.showDropTarget(event, tabRef.current === ITEMS_TAB)
    }
    const onDragOver = (event: DragEvent) => {
      if (viewRef.current.phase === GamePhaseState.PICK) showTarget(event)
    }
    const hideTarget = () => board.current?.hideDropTarget()
    const onDrop = (event: DragEvent) => {
      const dragged = event.dataTransfer?.getData("text/plain") ?? ""
      const target = showTarget(event) ?? null
      latestFromPanel.current.dropFromPanel(dragged, target)
      board.current?.putNewUnitOn(target)
      hideTarget()
    }
    game.addEventListener("dragover", onDragOver)
    game.addEventListener("dragleave", hideTarget)
    game.addEventListener("drop", onDrop)
    return () => {
      game.removeEventListener("dragover", onDragOver)
      game.removeEventListener("dragleave", hideTarget)
      game.removeEventListener("drop", onDrop)
    }
  }, [])

  // hundreds of icons, which no change on the boards has to draw again
  const unitPicker = useMemo(
    () => (
      <PokemonPicker
        addEntity={({ name }) => latestFromPanel.current.addToSide(name)}
        onDragStart={startUnitDrag}
        hideHoverDetail
      />
    ),
    []
  )
  const itemPicker = useMemo(() => <ItemPicker origin="team-planner" />, [])
  const wishPicker = useMemo(
    () => (
      <BlessingPicker
        onClick={(wish) => latestFromPanel.current.addWish(wish)}
      />
    ),
    []
  )

  const pickCard = (index: number) => {
    const cards = document.querySelectorAll<HTMLElement>(
      ".game-choice .clickable"
    )
    const card = cards[index]
    if (card && getComputedStyle(card).visibility === "visible") card.click()
  }

  const pressBoardKey = (key: string): boolean => {
    if (key in BOARD_ARROWS) moveCursor(BOARD_ARROWS[key])
    else if (/^[1-9]$/.test(key)) pickCard(Number(key) - 1)
    else if (key === "tab") switchSide()
    else if (key === "f" || key === "/") openSearch()
    else if (key === "e") editBoard()
    else if (key === "u") send({ action: "undo" })
    else if (key === "escape") {
      if (carried) setCarriedId(null)
      else if (!board.current?.cancelDrag()) {
        leftCell.current = cell
        setSelectedId(null)
        setCursor(null)
      }
    } else if (PICK_UP_KEYS.includes(key)) {
      if (carried) dropCarried()
      else if (selected) {
        setCursor(cell)
        setCarriedId(selected.id)
      }
    } else if (key === "x" || key === "delete") {
      if (selected) send({ action: "removeUnit", side, unitId: selected.id })
    } else return false
    return true
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement
    if (target.closest?.("input:not([type=checkbox]), select, textarea")) {
      const isLeaving = event.key === "Escape" && target !== searchField.current
      if (isLeaving) target.blur()
      return
    }
    if (document.querySelector("dialog[open]")) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (event.repeat && !(key in BOARD_ARROWS)) return
    if (key === "g") toggleFight()
    else if (key === "r") send({ action: "reset" })
    else if (key === "?") setAreKeysShown(true)
    else if (isFighting) return
    else if (answerTimer.current) waitingKeys.current.push(key)
    else if (!pressBoardKey(key)) return
    // the sidebar has its own keys, such as M for the meta report
    event.preventDefault()
    event.stopPropagation()
  }
  const latestOnKeyDown = useRef(onKeyDown)
  latestOnKeyDown.current = onKeyDown
  const latestPressBoardKey = useRef(pressBoardKey)
  latestPressBoardKey.current = pressBoardKey

  // keys typed before the server has answered are meant for what it answers
  function playWaitingKeys() {
    window.clearTimeout(answerTimer.current)
    answerTimer.current = 0
    const keys = waitingKeys.current.splice(0)
    if (keys.length === 0) return
    window.setTimeout(() => {
      for (const key of keys) {
        if (answerTimer.current) waitingKeys.current.push(key)
        else flushSync(() => latestPressBoardKey.current(key))
      }
    })
  }

  useEffect(() => {
    if (selected && selected.id === newUnitId.current) playWaitingKeys()
  }, [selected?.id])

  useEffect(() => {
    const target = dropCell.current
    if (target && carried?.x === target.x && carried.y === target.y) {
      finishDrop()
    }
  }, [carried?.x, carried?.y])

  useEffect(() => {
    const listener = (event: KeyboardEvent) => latestOnKeyDown.current(event)
    window.addEventListener("keydown", listener, true)
    return () => window.removeEventListener("keydown", listener, true)
  }, [])

  const content = useMemo(() => getSearchableContent(), [])
  const allPresets: TestLabPreset[] = useMemo(
    () => [
      ...presets,
      ...(plannerBoard.length > 0
        ? [{ name: "Team Planner", board: plannerBoard }]
        : [])
    ],
    [presets, plannerBoard]
  )
  const results = useMemo(
    () => search([...content, ...getPresetResults(allPresets), ...bots], query),
    [content, bots, allPresets, query]
  )

  const add = async (result: TestLabResult) => {
    if (isFighting) return
    setQuery("")
    setActiveIndex(0)
    searchField.current?.focus()
    switch (result.kind) {
      case "Unit":
        window.clearTimeout(answerTimer.current)
        answerTimer.current = window.setTimeout(
          playWaitingKeys,
          LONGEST_WAIT_FOR_NEW_UNIT_MS
        )
        return send({
          action: "addUnit",
          side,
          name: result.pkm,
          x: cell?.x,
          y: cell?.y
        })
      case "Item":
        return send({
          action: "addItem",
          side,
          item: result.item,
          unitId: selected?.id
        })
      case "Wish":
        return send({ action: "addWish", side, wish: result.wish })
      case "Preset":
        return loadPreset(result.preset)
      case "Bot": {
        const response = await fetch(`/bots/${result.botId}`)
        const bot: IBot = await response.json()
        let roundsLeft = TEST_LAB_STAGE
        const step =
          bot.steps.find(({ roundsRequired }) => {
            roundsLeft -= Math.max(1, roundsRequired)
            return roundsLeft <= 0
          }) ?? bot.steps.at(-1)
        if (step) send({ action: "importBoard", side, board: step.board })
      }
    }
  }

  const loadPreset = (preset: TestLabPreset) => {
    if ("setup" in preset) send({ action: "loadSetup", setup: preset.setup })
    else if ("saved" in preset) {
      send({ action: "loadSide", side, saved: preset.saved })
    } else send({ action: "importBoard", side, board: preset.board })
  }

  const savePreset = (isWholeSetup: boolean) => {
    const setup = latestSetup.current
    if (!setup) return
    const name = presetName.trim() || `Preset ${presets.length + 1}`
    const preset: TestLabPreset = isWholeSetup
      ? { name, setup }
      : { name, saved: setup[side] }
    setPresets([preset, ...presets.filter((other) => other.name !== name)])
    setPresetName("")
  }

  const selectedName = selected?.name
  const forms = useMemo(
    () =>
      selectedName
        ? Object.values(Pkm).filter(
            (pkm) => PkmFamily[pkm] === PkmFamily[selectedName]
          )
        : [],
    [selectedName]
  )

  return (
    <>
      <div className="my-container test-lab-synergies" ref={synergiesBox}>
        <div className="test-lab-wishes">
          {current.wishes.map((wish) => (
            <div
              key={wish}
              onContextMenu={() => {
                if (!isFighting) send({ action: "removeWish", side, wish })
              }}
            >
              <BlessingIcon blessing={wish} tooltipId={WISH_TOOLTIP} />
            </div>
          ))}
        </div>
        <Synergies synergies={current.synergies} tooltipPortal={true} />
      </div>

      <Tooltip
        id={WISH_TOOLTIP}
        className="custom-theme-tooltip blessing-panel-tooltip"
        place="right"
        style={{ zIndex: DEPTH.TOOLTIP }}
        render={({ content: wish }) =>
          wish && <BlessingTooltipCard blessing={wish as Blessing} />
        }
      />

      <aside className="my-container test-lab-panel">
        <div className="test-lab-row test-lab-sides">
          {(["you", "opponent"] as const).map((option) => (
            <button
              key={option}
              className={cc("bubbly", { blue: side === option })}
              onClick={() => {
                setSide(option)
                setSelectedId(null)
                setCursor(null)
                setCarriedId(null)
              }}
            >
              {option === "you" ? "You" : "Opponent"}
            </button>
          ))}
        </div>

        <div className="test-lab-row">
          <label className="test-lab-field">
            Lvl
            <select
              value={current.level}
              disabled={isFighting}
              onChange={(e) => {
                e.currentTarget.blur()
                send({ action: "level", side, level: Number(e.target.value) })
              }}
            >
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <select
            className="test-lab-region"
            title="Region"
            value={current.map}
            disabled={isFighting}
            onChange={(e) => {
              e.currentTarget.blur()
              send({
                action: "region",
                side,
                map: e.target.value as DungeonPMDO | "town"
              })
            }}
          >
            {Object.keys(RegionDetails).map((map) => (
              <option key={map} value={map}>
                {t(`map.${map}`)}
              </option>
            ))}
          </select>
          <button
            className="bubbly red"
            disabled={isFighting}
            onClick={() => send({ action: "clear", side })}
          >
            Clear
          </button>
        </div>

        <p className="test-lab-notice" role="status">
          {carried
            ? `Moving ${t(`pkm.${carried.name}`)}: Space drops it, Esc cancels`
            : notice || (
                <>
                  <kbd>E</kbd> Edit board <kbd>?</kbd> All keys
                </>
              )}
        </p>

        {isSearchOpen && (
          <>
            <input
              ref={searchField}
              type="search"
              placeholder="Add a unit, item, Wish, preset or bot"
              value={query}
              disabled={isFighting}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                const key = e.key.toLowerCase()
                const arrow = ARROWS[key]
                const isDown = key === "arrowdown" || (e.ctrlKey && key === "j")
                const isUp = key === "arrowup" || (e.ctrlKey && key === "k")
                if (e.key === "Tab") {
                  e.preventDefault()
                  switchSide()
                } else if (arrow && !query) {
                  e.preventDefault()
                  moveCursor(arrow)
                } else if (e.key === "Enter" && results[activeIndex]) {
                  add(results[activeIndex])
                } else if (isDown || isUp) {
                  e.preventDefault()
                  const step = isDown ? 1 : -1
                  const last = Math.max(0, results.length - 1)
                  setActiveIndex(clamp(activeIndex + step, 0, last))
                } else if (e.key === "Escape") {
                  closeSearch()
                }
              }}
              onBlur={(e) => {
                const isPickingResult =
                  e.relatedTarget?.closest(".test-lab-list") != null
                if (!isPickingResult) closeSearch()
              }}
            />
            <div className="test-lab-list" tabIndex={-1}>
              {results.map((result, index) => (
                <button
                  key={`${result.kind}-${result.icon}-${result.name}-${index}`}
                  ref={(row) => {
                    if (index === activeIndex) {
                      row?.scrollIntoView({ block: "nearest" })
                    }
                  }}
                  className={cc("my-box test-lab-choice", {
                    active: index === activeIndex
                  })}
                  disabled={isFighting}
                  onClick={() => add(result)}
                >
                  <img
                    src={result.icon}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                    onError={hideBrokenImage}
                  />
                  <span className="test-lab-name">{result.name}</span>
                  <span>{result.kind}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* the lists stay built, rebuilding them freezes the page */}
        <div className="test-lab-tabs-frame" hidden={isSearchOpen}>
          <Tabs
            className="test-lab-tabs"
            forceRenderTabPanel
            selectedTabPanelClassName={SHOWN_TAB_CLASSES}
            selectedIndex={tab}
            onSelect={setTab}
          >
            <TabList>
              <Tab>Units</Tab>
              <Tab>Items</Tab>
              <Tab>Wishes</Tab>
              <Tab>Boards</Tab>
              <Tab>Stats</Tab>
              <Tab>Review</Tab>
            </TabList>
            <TabPanel>{unitPicker}</TabPanel>
            <TabPanel>{itemPicker}</TabPanel>
            <TabPanel>
              <div className="test-lab-list">{wishPicker}</div>
            </TabPanel>
            <TabPanel>
              <div className="test-lab-list">
                <div className="test-lab-row">
                  <input
                    type="text"
                    placeholder="Name"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                  />
                  <button
                    className="bubbly blue"
                    disabled={isFighting}
                    onClick={() => savePreset(false)}
                  >
                    Save Side
                  </button>
                  <button
                    className="bubbly blue"
                    disabled={isFighting}
                    onClick={() => savePreset(true)}
                  >
                    Save Both
                  </button>
                </div>
                {allPresets.map((preset, index) => (
                  <div key={`${preset.name}-${index}`} className="test-lab-row">
                    <button
                      className="my-box test-lab-choice"
                      disabled={isFighting}
                      onClick={() => loadPreset(preset)}
                    >
                      <span className="test-lab-name">{preset.name}</span>
                      {"setup" in preset && <span>Both sides</span>}
                      <span className="test-lab-preset-units">
                        {getPresetUnits(preset)
                          .slice(0, 5)
                          .map((pkm, i) => (
                            <PokemonPortrait key={i} portrait={PkmIndex[pkm]} />
                          ))}
                      </span>
                    </button>
                    {index < presets.length && (
                      <button
                        className="bubbly test-lab-delete"
                        title={`Delete ${preset.name}`}
                        onClick={() =>
                          setPresets(
                            presets.filter((other) => other !== preset)
                          )
                        }
                      >
                        <img src="/assets/ui/trash.svg" alt="Delete" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </TabPanel>
            <TabPanel>
              <div className="game-dps-meter test-lab-stats">
                <DpsMeterTabs />
              </div>
            </TabPanel>
            <TabPanel>
              <TestLabReview onPick={review} />
            </TabPanel>
          </Tabs>
        </div>

        {selected &&
          !isFighting &&
          (isSearchOpen || (tab !== STATS_TAB && tab !== REVIEW_TAB)) && (
          <div className="my-box test-lab-unit">
            <div className="test-lab-row">
              <PokemonPortrait
                portrait={{
                  index: selected.index,
                  shiny: selected.shiny,
                  emotion: selected.emotion
                }}
              />
              <span className="test-lab-name">
                {t(`pkm.${selected.name}`)}
              </span>
              <NumberField
                key={selected.id}
                label="Stacks"
                value={selected.stacks}
                max={255}
                disabled={isFighting}
                onChange={(stacks) =>
                  send({
                    action: "stacks",
                    side,
                    unitId: selected.id,
                    stacks
                  })
                }
              />
              <button
                className="bubbly red"
                disabled={isFighting}
                onClick={() =>
                  send({ action: "removeUnit", side, unitId: selected.id })
                }
              >
                Remove
              </button>
            </div>
            <div className="test-lab-slots">
              {selected.items.map((item) => (
                <button
                  key={item}
                  className="my-box"
                  title={`Remove ${t(`item.${item}`)}`}
                  disabled={isFighting}
                  onClick={() =>
                    send({
                      action: "removeItem",
                      side,
                      item,
                      unitId: selected.id
                    })
                  }
                >
                  <img
                    src={`/assets/item/${item}.png`}
                    alt={t(`item.${item}`)}
                  />
                </button>
              ))}
            </div>
            <div className="test-lab-slots">
              {forms.map((form) => (
                <button
                  key={form}
                  className={cc("my-box", {
                    active: form === selected.name
                  })}
                  title={t(`pkm.${form}`)}
                  disabled={isFighting || form === selected.name}
                  onClick={() =>
                    send({
                      action: "changeForm",
                      side,
                      unitId: selected.id,
                      name: form
                    })
                  }
                >
                  <PokemonPortrait portrait={PkmIndex[form]} />
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      <TestLabKeys show={areKeysShown} close={() => setAreKeysShown(false)} />

      <div className="my-container test-lab-bar" ref={bar}>
        <TimerBar room={room} isFighting={isFighting} />
        <div className="test-lab-row">
          <select
            title="Weather"
            value={status?.settings.weather ?? ""}
            disabled={isFighting}
            onChange={(e) => {
              e.currentTarget.blur()
              send({
                action: "settings",
                settings: { weather: (e.target.value as Weather) || null }
              })
            }}
          >
            <option value="">Automatic Weather</option>
            {Object.values(Weather).map((weather) => (
              <option key={weather} value={weather}>
                {t(`weather.${weather}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="test-lab-row">
          <button
            className={cc("bubbly test-lab-pause", { blue: speed === 0 })}
            onClick={() =>
              send({
                action: "speed",
                speed: speed === 0 ? speedBeforePause.current : 0
              })
            }
          >
            {speed === 0 ? "Play" : "Pause"}
          </button>
          {TestLabSpeeds.filter((option) => option > 0).map((option) => (
            <button
              key={option}
              className={cc("bubbly", { blue: speed === option })}
              onClick={() => send({ action: "speed", speed: option })}
            >
              {option}x
            </button>
          ))}
        </div>
        <div className="test-lab-row">
          <button
            className="bubbly test-lab-main-button"
            title="Put both sides back as before the fight (R)"
            disabled={!status?.canReset}
            onClick={() => send({ action: "reset" })}
          >
            Reset
          </button>
          <button
            className={cc(
              "bubbly test-lab-main-button",
              isFighting ? "red" : "green"
            )}
            title="G"
            onClick={toggleFight}
          >
            {isFighting ? "Stop" : "Fight"}
          </button>
        </div>
      </div>
    </>
  )
}

function TimerBar(props: { room: Room<GameState>; isFighting: boolean }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const refresh = () => setSeconds(props.room.state.roundTime)
    props.room.onStateChange(refresh)
    return () => props.room.onStateChange.remove(refresh)
  }, [props.room])
  const share = props.isFighting
    ? Math.max(0, (seconds * 1000) / FIGHTING_PHASE_DURATION)
    : 0
  return (
    <div className="test-lab-timer">
      <div style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}
