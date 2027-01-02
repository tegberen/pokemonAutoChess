import type { Client } from "colyseus"
import {
  BENCH_MAX_WIDTH,
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH
} from "../../config"
import type Player from "../../models/colyseus-models/player"
import { PlayerBlessings } from "../../models/colyseus-models/player-blessings"
import { PlayerChoice } from "../../models/colyseus-models/player-choice"
import type { Pokemon } from "../../models/colyseus-models/pokemon"
import type { IChampionRunStage } from "../../models/mongo-models/champion-run"
import PokemonFactory from "../../models/pokemon-factory"
import {
  OnDragDropCombineCommand,
  OnDragDropItemCommand,
  OnDragDropPokemonCommand,
  OnUpdatePhaseCommand,
  onPokemonChangePosition
} from "../../rooms/commands/game-commands"
import type GameRoom from "../../rooms/game-room"
import type GameState from "../../rooms/states/game-state"
import { grantSynergyAwareItem } from "../../services/blessings"
import { Transfer } from "../../types"
import type { Blessing } from "../../types/enum/Blessing"
import type { DungeonPMDO } from "../../types/enum/Dungeon"
import { GamePhaseState } from "../../types/enum/Game"
import type { Item } from "../../types/enum/Item"
import { Pkm, PkmFamily } from "../../types/enum/Pokemon"
import type { IDetailledPokemon } from "../../types/models/bot-v2"
import {
  TEST_LAB_GOLD,
  TEST_LAB_MAX_LEVEL,
  TEST_LAB_STAGE,
  type TestLabMessage,
  type TestLabPlannedUnit,
  type TestLabRefusal,
  type TestLabSetup,
  type TestLabSettings,
  type TestLabSide,
  type TestLabSpeed,
  TestLabSpeeds,
  type TestLabUpdate
} from "../../types/test-lab"
import {
  getBenchSize,
  getFirstAvailablePositionInBench,
  getFirstAvailablePositionOnBoard,
  isPositionEmpty
} from "../../utils/board"
import { removeInArray } from "../../utils/array"
import { logger } from "../../utils/logger"
import { clamp } from "../../utils/number"
import { schemaValues } from "../../utils/schemas"
import {
  restoreChampionStage,
  snapshotChampionStage
} from "../champion-snapshot"
import { updatePlayerAvatars } from "../player-avatars"
import { copyState, type StateCopy, writeState } from "./state-copy"

const TIME_SHOWING_THE_WINNER_MS = 1200
const SETUP_SAVE_INTERVAL_MS = 1000
const MAX_STACKS = 255
const MAX_UNDO_STEPS = 50
const MAX_CHOICES_PICKED_FOR_OPPONENT = 20
const REVIEW_CASTER_COLUMN = 1
const REVIEW_CASTER_ROW = 2
const REVIEW_PILLAR_COLUMNS = [5, 6, 7]
const REVIEW_PILLAR_ROWS = [1, 2, 3]

// what a fight or a round can change outside of the players
const STATE_FIELDS = [
  "stageLevel",
  "additionalPokemons",
  "wishAdditionalPokemons",
  "wonderPickAdditionalPokemons",
  "trainingBagStatByPlayerId",
  "guildBountyByPlayerId",
  "guildBountyClaimedByPlayerId",
  "shownReflectionByPlayerId",
  "reflectionByPlayerId",
  "currentPveVariantIndex",
  "shinyEncounter",
  "lightX",
  "lightY"
] as const satisfies (keyof GameState)[]

// about the connection, not the match
const PLAYER_FIELDS_LEFT_ALONE = [
  "loadingProgress",
  "spectatedPlayerId",
  "simulationId",
  "pokemonCustoms"
]

const copyPlayer = (player: Player) =>
  copyState(
    player,
    Object.keys(player).filter(
      (field) => !PLAYER_FIELDS_LEFT_ALONE.includes(field)
    )
  )

type WantedCell = { x?: number; y?: number }
type LabCopy = { players: StateCopy[]; state: StateCopy }
type UndoStep = { lab: LabCopy; settings: TestLabSettings; setup: string }

export class TestLab {
  settings: TestLabSettings = { weather: null }
  speed: TestLabSpeed = 1
  private freshPlayers: Record<TestLabSide, StateCopy>
  private beforeFight: LabCopy | null = null
  private undoSteps: UndoStep[] = []
  private timeSinceFightEnd = 0
  private timeSinceSetupCheck = 0
  private lastSetupSent = ""

  constructor(
    private room: GameRoom,
    private you: Player,
    private opponent: Player
  ) {
    for (const player of [you, opponent]) {
      const blessings = new PlayerBlessings()
      this.state.blessingsByPlayerId.set(player.id, blessings)
      player.blessingsRef = blessings
      player.money = TEST_LAB_GOLD
      player.experienceManager.level = 9
    }
    this.freshPlayers = {
      you: copyPlayer(you),
      opponent: copyPlayer(opponent)
    }
    this.state.phase = GamePhaseState.PICK
    this.state.time = 0
    this.applyStage()
  }

  private get state(): GameState {
    return this.room.state
  }

  get matchup() {
    return [{ bluePlayer: this.you, redPlayer: this.opponent, ghost: false }]
  }

  update(deltaTime: number) {
    if (this.state.phase !== GamePhaseState.FIGHT) {
      updatePlayerAvatars(this.state, deltaTime)
      this.sendSetupWhenChanged(deltaTime)
      return
    }
    // several normal steps rather than a longer one, so a fast fight plays
    // out exactly like a normal one. A slow one takes shorter steps, skipping
    // ticks made it stutter
    const stepMs = deltaTime * Math.min(1, this.speed)
    for (let step = 0; step < this.speed; step++) {
      this.updateFight(stepMs)
      if (this.state.phase !== GamePhaseState.FIGHT) return
    }
  }

  private updateFight(deltaTime: number) {
    const { state } = this
    updatePlayerAvatars(state, deltaTime)
    state.time -= deltaTime
    const roundTime = Math.max(0, Math.round(state.time / 1000))
    if (state.roundTime !== roundTime) state.roundTime = roundTime

    let isFinished = true
    state.simulations.forEach((simulation) => {
      if (simulation.finished) return
      simulation.update(deltaTime)
      isFinished = false
    })
    if (isFinished) this.timeSinceFightEnd += deltaTime
    if (
      state.time < 0 ||
      this.timeSinceFightEnd >= TIME_SHOWING_THE_WINNER_MS
    ) {
      this.endRound()
    }
  }

  handle(message: TestLabMessage) {
    try {
      this.execute(message)
      this.pickOpponentChoices()
    } catch (error) {
      logger.error("test lab error", message.action, error)
      this.refuse("error")
    }
    this.sendStatus()
  }

  private execute(message: TestLabMessage) {
    switch (message.action) {
      case "hello":
        this.lastSetupSent = ""
        this.undoSteps = []
        return
      case "speed":
        if (TestLabSpeeds.includes(message.speed)) this.speed = message.speed
        return
      case "reset":
        return this.reset()
      case "fight":
        return this.fight()
    }
    // boards are locked during a fight: a change there would be lost by reset
    if (this.state.phase !== GamePhaseState.PICK) return
    if (message.action === "undo") return this.undo()
    this.rememberForUndo()
    switch (message.action) {
      case "settings":
        return this.changeSettings(message.settings)
      case "loadSetup":
        this.changeSettings(message.setup)
        this.loadSide("you", message.setup.you)
        this.loadSide("opponent", message.setup.opponent)
        this.beforeFight = null
        return
      case "review":
        return this.setUpReview(message.name)
      case "loadSide":
        this.loadSide(message.side, message.saved)
        return
      case "clear":
        return this.clear(message.side)
    }

    const player = this.playerOf(message.side)
    switch (message.action) {
      case "level":
        return this.changeLevel(player, message.level)
      case "region":
        return this.changeRegion(player, message.map)
      case "addUnit":
        return this.addUnit(message)
      case "importBoard":
        return this.importBoard(player, message.board)
      case "editBoard":
        return this.editBoard(player, message.board)
      case "moveUnit":
        this.room.dispatcher.dispatch(new OnDragDropPokemonCommand(), {
          client: this.clientOf(player),
          detail: { id: message.unitId, x: message.x, y: message.y }
        })
        return
      case "addItem":
        return this.addItem(player, message.item, message.unitId, message.from)
      case "combineItems":
        this.room.dispatcher.dispatch(new OnDragDropCombineCommand(), {
          client: this.clientOf(player),
          detail: { itemA: message.itemA, itemB: message.itemB }
        })
        return
      case "removeItem":
        return this.removeItem(player, message.item, message.unitId)
      case "addWish":
        return this.addWish(player, message.wish)
      case "removeWish":
        return this.removeWish(player, message.wish)
    }

    const unit = player.board.get(message.unitId)
    if (!unit) return
    switch (message.action) {
      case "removeUnit":
        player.board.delete(unit.id)
        return this.refreshBoard(player)
      case "changeForm": {
        const changed = player.transformPokemon(unit, message.name)
        this.refreshBoard(player)
        return this.send({
          type: "added",
          side: message.side,
          unitId: changed.id
        })
      }
      case "stacks":
        unit.stacks = clamp(Math.floor(message.stacks), 0, MAX_STACKS)
        return
    }
  }

  private playerOf(side: TestLabSide): Player {
    return side === "you" ? this.you : this.opponent
  }

  // commands read who acts from the client, and answer it with refusals
  private clientOf(player: Player) {
    return {
      auth: { uid: player.id },
      send: (type: Transfer, message: unknown) =>
        this.room.clients.forEach((client) => client.send(type, message))
    } as unknown as Client
  }

  private get phases(): OnUpdatePhaseCommand {
    const command = new OnUpdatePhaseCommand()
    command.room = this.room
    command.state = this.state
    command.clock = this.room.clock
    return command
  }

  private fight() {
    if (this.state.phase !== GamePhaseState.PICK) return
    const isFielded = (pokemon: Pokemon) => pokemon.positionY !== 0
    if (!schemaValues(this.you.board).some(isFielded)) {
      return this.refuse("empty_board")
    }
    // gold is not shown, what a fight pays must not add up over many fights
    this.you.money = TEST_LAB_GOLD
    this.opponent.money = TEST_LAB_GOLD
    this.rememberForUndo()
    this.beforeFight = this.copyLab()
    this.timeSinceFightEnd = 0
    if (this.speed === 0) this.speed = 1
    this.phases.stopPickingPhase()
    this.phases.initializeFightingPhase()
  }

  // the real end of a round, so stacks and quests carry on; the stage stays
  private endRound() {
    for (const player of [this.you, this.opponent]) {
      if (player.life <= 0) player.life = player.maxLife
    }
    this.phases.stopFightingPhase()
    this.phases.initializePickingPhase()
    this.applyStage()
    this.state.time = 0
    this.state.roundTime = 0
    this.pickOpponentChoices()
    this.sendStatus()
  }

  private reset() {
    if (!this.beforeFight) return
    // a reward still on its way would land on the restored boards
    this.room.clock.clear()
    this.stopFight()
    this.restoreLab(this.beforeFight)
  }

  private restoreLab(lab: LabCopy) {
    lab.players.forEach(writeState)
    writeState(lab.state)
  }

  // the room calls it too, for what the normal game commands change
  rememberForUndo() {
    if (this.state.phase !== GamePhaseState.PICK) return
    const setup = this.describeSetup()
    if (this.undoSteps.at(-1)?.setup === setup) return
    this.undoSteps.push({
      lab: this.copyLab(),
      settings: { ...this.settings },
      setup
    })
    if (this.undoSteps.length > MAX_UNDO_STEPS) this.undoSteps.shift()
  }

  private undo() {
    const setup = this.describeSetup()
    let step = this.undoSteps.pop()
    // a refused change left nothing to undo
    while (step?.setup === setup) step = this.undoSteps.pop()
    if (!step) return this.refuse("nothing_to_undo")
    this.room.clock.clear()
    this.restoreLab(step.lab)
    this.settings = { ...step.settings }
  }

  private stopFight() {
    this.state.simulations.forEach((simulation) => {
      if (this.state.phase === GamePhaseState.FIGHT) simulation.stop()
    })
    this.state.phase = GamePhaseState.PICK
    this.state.time = 0
    this.state.roundTime = 0
  }

  private copyLab(): LabCopy {
    return {
      players: [copyPlayer(this.you), copyPlayer(this.opponent)],
      state: copyState(this.state, [...STATE_FIELDS])
    }
  }

  private changeSettings({ weather }: Partial<TestLabSettings>) {
    if (weather !== undefined) this.settings.weather = weather
  }

  private applyStage() {
    this.state.stageLevel = TEST_LAB_STAGE
    this.state.shinyEncounter = false
  }

  private changeLevel(player: Player, level: number) {
    if (!Number.isFinite(level)) return
    player.experienceManager.level = clamp(
      Math.floor(level),
      1,
      TEST_LAB_MAX_LEVEL
    )
  }

  private changeRegion(player: Player, map: DungeonPMDO | "town") {
    const previousMap = player.map
    if (map === previousMap) return
    player.map = map
    if (map !== "town") {
      player.regions.push(map)
      this.room.broadcast(Transfer.PRELOAD_MAPS, [map])
    }
    player.updateRegionalPool(this.state, true, previousMap)
  }

  private addUnit(message: Extract<TestLabMessage, { action: "addUnit" }>) {
    const { side } = message
    const player = this.playerOf(side)
    const pokemon = PokemonFactory.createPokemonFromName(message.name, player)
    const replaced = player.board.get(message.replacedId ?? "")
    if (replaced) player.board.delete(replaced.id)
    const cell = this.findCell(player, pokemon, message)
    if (!cell) {
      if (replaced) player.board.set(replaced.id, replaced)
      return this.refuse("no_room")
    }
    this.place(player, pokemon, cell[0], cell[1])
    if (replaced) pokemon.addItems(schemaValues(replaced.items), player)
    this.refreshBoard(player)
    if (message.keepsSelection) return
    this.send({ type: "added", side, unitId: pokemon.id })
  }

  private findCell(
    player: Player,
    pokemon: Pokemon,
    { x, y }: WantedCell
  ): number[] | null {
    const isWantedCellFree =
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x! >= 0 &&
      x! < BOARD_WIDTH &&
      y! >= 0 &&
      y! < BOARD_SIDE_HEIGHT &&
      (y === 0 || pokemon.canBePlaced) &&
      isPositionEmpty(x!, y!, player.board)
    if (isWantedCellFree) return [x!, y!]
    const boardCell = pokemon.canBePlaced
      ? getFirstAvailablePositionOnBoard(player.board, pokemon.range)
      : undefined
    const benchX = getFirstAvailablePositionInBench(
      player.board,
      getBenchSize(player.blessings)
    )
    return boardCell ?? (benchX === null ? null : [benchX, 0])
  }

  private place(player: Player, pokemon: Pokemon, x: number, y: number) {
    pokemon.positionX = x
    pokemon.positionY = y
    player.board.set(pokemon.id, pokemon)
    pokemon.onAcquired(player)
  }

  // units and items only: Wishes and level stay
  private importBoard(player: Player, board: IDetailledPokemon[]) {
    const ids = schemaValues(player.board).map((pokemon) => pokemon.id)
    ids.forEach((id) => player.board.delete(id))
    board.forEach((unit) => this.placeDetailed(player, unit))
    this.refreshBoard(player)
  }

  // the planner has no bench, so benched units stay as they are
  private editBoard(player: Player, board: TestLabPlannedUnit[]) {
    const unmatched = schemaValues(player.board).filter(
      ({ positionY }) => positionY > 0
    )
    const unitOf = new Map<TestLabPlannedUnit, Pokemon>()
    const isSameCell = (planned: TestLabPlannedUnit, unit: Pokemon) =>
      planned.x === unit.positionX && planned.y === unit.positionY
    const isSameName = (planned: TestLabPlannedUnit, unit: Pokemon) =>
      planned.name === unit.name
    // the surest sign first, the last one is an evolution on the same cell
    const signs: (typeof isSameName)[] = [
      (planned, unit) =>
        planned.unitId === unit.id && isSameName(planned, unit),
      (planned, unit) => isSameName(planned, unit) && isSameCell(planned, unit),
      isSameName,
      (planned, unit) =>
        PkmFamily[planned.name] === PkmFamily[unit.name] &&
        isSameCell(planned, unit)
    ]
    for (const isSame of signs) {
      for (const planned of board) {
        if (unitOf.has(planned)) continue
        const unit = unmatched.find((unit) => isSame(planned, unit))
        if (!unit) continue
        unitOf.set(planned, unit)
        removeInArray(unmatched, unit)
      }
    }

    unmatched.forEach((unit) => player.board.delete(unit.id))
    const moves = [...unitOf]
      .filter(([planned, unit]) => !isSameCell(planned, unit))
      .map(([{ x, y }, unit]) => {
        const move = { oldX: unit.positionX, oldY: unit.positionY }
        unit.positionX = x
        unit.positionY = y
        return { pokemon: unit, newX: x, newY: y, ...move }
      })
    unitOf.forEach((unit, planned) => this.editUnit(player, unit, planned))
    board.forEach((planned) => {
      if (!unitOf.has(planned)) this.placeDetailed(player, planned)
    })
    const { room, state } = this
    moves.forEach((move) => {
      const pokemon = this.unitAt(player, move.newX, move.newY)
      if (!pokemon) return
      onPokemonChangePosition({ ...move, pokemon, player, room, state })
    })
    this.refreshBoard(player)
  }

  private editUnit(player: Player, unit: Pokemon, planned: TestLabPlannedUnit) {
    let edited = unit
    if (unit.name !== planned.name) {
      edited = player.transformPokemon(unit, planned.name)
      edited.stacks = unit.stacks
    }
    edited.shiny = planned.shiny ?? false
    edited.emotion = planned.emotion ?? edited.emotion
    const removed = schemaValues(edited.items).filter(
      (item) => !planned.items.includes(item)
    )
    if (removed.length > 0) edited.removeItems(removed, player)
    // losing an item can turn the unit into another one
    edited = this.unitAt(player, planned.x, planned.y) ?? edited
    const added = planned.items.filter((item) => !edited.items.has(item))
    if (added.length > 0) edited.addItems(added, player)
  }

  private unitAt(player: Player, x: number, y: number) {
    return schemaValues(player.board).find(
      ({ positionX, positionY }) => positionX === x && positionY === y
    )
  }

  private placeDetailed(player: Player, unit: IDetailledPokemon) {
    const pokemon = PokemonFactory.createPokemonFromName(unit.name, unit)
    this.place(player, pokemon, unit.x, unit.y)
    pokemon.addItems(unit.items, player)
  }

  private refreshBoard(player: Player) {
    player.updateSynergies()
    player.boardSize = this.room.getTeamSize(player.board, player.blessings)
  }

  private addItem(
    player: Player,
    item: Item,
    unitId?: string,
    from?: TestLabSide
  ) {
    const unit = unitId ? player.board.get(unitId) : undefined
    const owner = from ? this.playerOf(from) : undefined
    if (owner && !(unit && owner.items.includes(item))) return
    if (!unit) return grantSynergyAwareItem(player, item)
    if (owner !== player) {
      if (owner) removeInArray<Item>(owner.items, item)
      player.items.push(item)
    }
    const count = () => player.items.filter((held) => held === item).length
    const countBefore = count()
    this.room.dispatcher.dispatch(new OnDragDropItemCommand(), {
      client: this.clientOf(player),
      detail: {
        zone: "board-zone",
        index: unit.positionY * BENCH_MAX_WIDTH + unit.positionX,
        id: item
      }
    })
    if (count() < countBefore) return
    this.refuse("item_refused")
    if (owner === player) return
    removeInArray<Item>(player.items, item)
    owner?.items.push(item)
  }

  private removeItem(player: Player, item: Item, unitId?: string) {
    const unit = unitId ? player.board.get(unitId) : undefined
    if (unit) unit.removeItem(item, player)
    else removeInArray<Item>(player.items, item)
    this.refreshBoard(player)
  }

  private addWish(player: Player, wish: Blessing) {
    if (player.blessings.includes(wish)) return
    const choice = new PlayerChoice({ type: "blessing", blessings: [wish] })
    player.choices.push(choice)
    this.room.pickChoice(player.id, choice.id, 0)
    if (!player.blessings.includes(wish)) {
      const pending = player.choices.find(({ id }) => id === choice.id)
      if (pending) removeInArray(player.choices, pending)
      this.refuse("wish_refused")
    }
    this.refreshBoard(player)
  }

  // what the Wish already gave stays
  private removeWish(player: Player, wish: Blessing) {
    if (!player.blessings.includes(wish)) return
    removeInArray(player.blessings, wish)
    if (player.blessingsRef) {
      removeInArray<Blessing>(player.blessingsRef.blessings, wish)
      player.blessingsRef.questProgress.delete(wish)
    }
    this.refreshBoard(player)
  }

  // back to a fresh player, who keeps their level and region
  private clear(side: TestLabSide) {
    const player = this.playerOf(side)
    const { level } = player.experienceManager
    const { map } = player
    writeState(this.freshPlayers[side])
    this.changeLevel(player, level)
    this.changeRegion(player, map)
  }

  private setUpReview(name: Pkm) {
    this.clear("you")
    this.clear("opponent")
    const caster = PokemonFactory.createPokemonFromName(name, this.you)
    this.place(this.you, caster, REVIEW_CASTER_COLUMN, REVIEW_CASTER_ROW)
    caster.pp = caster.maxPP
    for (const x of REVIEW_PILLAR_COLUMNS) {
      for (const y of REVIEW_PILLAR_ROWS) {
        const pillar = PokemonFactory.createPokemonFromName(
          Pkm.PILLAR_CONCRETE,
          this.opponent
        )
        this.place(this.opponent, pillar, x, y)
      }
    }
    this.refreshBoard(this.you)
    this.refreshBoard(this.opponent)
    this.beforeFight = null
  }

  private loadSide(side: TestLabSide, saved: IChampionRunStage) {
    const player = this.playerOf(side)
    writeState(this.freshPlayers[side])
    restoreChampionStage(player, this.state, saved)
    if (player.map !== "town") {
      this.room.broadcast(Transfer.PRELOAD_MAPS, [player.map])
    }
    player.boardSize = this.room.getTeamSize(player.board, player.blessings)
  }

  // nobody is there to choose for the opponent: the first option is taken
  private pickOpponentChoices() {
    const { choices, id } = this.opponent
    for (let i = 0; i < MAX_CHOICES_PICKED_FOR_OPPONENT; i++) {
      const choice = choices[0]
      if (!choice) return
      this.room.pickChoice(id, choice.id, 0, true)
      if (choices[0] === choice) removeInArray(choices, choice)
    }
  }

  private getSetup(): TestLabSetup {
    return {
      ...this.settings,
      you: snapshotChampionStage(this.you, TEST_LAB_STAGE),
      opponent: snapshotChampionStage(this.opponent, TEST_LAB_STAGE)
    }
  }

  // a restored unit comes back last on its board, which is no change to undo
  private describeSetup(): string {
    const setup = this.getSetup()
    for (const { board } of [setup.you, setup.opponent]) {
      board.sort((a, b) => a.y - b.y || a.x - b.x)
    }
    return JSON.stringify(setup)
  }

  private sendSetupWhenChanged(deltaTime: number) {
    this.timeSinceSetupCheck += deltaTime
    if (this.timeSinceSetupCheck < SETUP_SAVE_INTERVAL_MS) return
    this.timeSinceSetupCheck = 0
    const setup = this.getSetup()
    const serialized = JSON.stringify(setup)
    if (serialized === this.lastSetupSent) return
    this.lastSetupSent = serialized
    this.send({ type: "setup", setup })
  }

  private refuse(reason: TestLabRefusal) {
    this.send({ type: "refused", reason })
  }

  private sendStatus() {
    this.send({
      type: "status",
      settings: this.settings,
      speedPercent: this.speed * 100,
      canReset: this.beforeFight !== null
    })
  }

  private send(update: TestLabUpdate) {
    this.room.broadcast(Transfer.TEST_LAB, update)
  }
}
