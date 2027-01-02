import type { Room } from "@colyseus/sdk"
import firebase from "firebase/compat/app"
import Phaser, { GameObjects, Scene } from "phaser"
import {
  BERRY_TREE_POSITIONS,
  BENCH_MAX_WIDTH,
  BOARD_WIDTH,
  getRegionTint,
  getRerollCostForBlessings,
  isMirrorBazaarOpen,
  isWalkRoomOpen,
  MAP_TILE_SIZE,
  RegionDetails,
  TIDE_GUARDIAN_ISLAND_RECT,
  TIDE_GUARDIAN_SLOT_X
} from "../../../../config"
import type { DesignTiled } from "../../../../core/design"
import {
  getWaterPondTilesetKey,
  isWaterPondTileset,
  WATER_POND_TILE_SIZE
} from "../../../../config/game/water-ponds"
import {
  FLOWER_POT_ZONE_HEIGHT,
  FLOWER_POT_ZONE_WIDTH,
  FLOWER_POT_ZONE_Y_OFFSET,
  FLOWER_POTS_POSITIONS_BLUE,
  canItemGoOnFlowerPot
} from "../../../../core/flower-pots"
import { canSell } from "../../../../core/pokemon-entity"
import { t } from "i18next"
import { isProtectedFromSelling } from "../../../../core/guide/guide-lesson"
import { GuideLessons } from "../../../../core/guide/lessons"
import { getLevelUpCost } from "../../../../models/colyseus-models/experience-manager"
import type Player from "../../../../models/colyseus-models/player"
import { getPokemonForLookup } from "../../../../models/colyseus-models/pokemon"
import type GameState from "../../../../rooms/states/game-state"
import {
  type IDragDropCombineMessage,
  type IDragDropItemMessage,
  type IDragDropMessage,
  Transfer
} from "../../../../types"
import { Blessing } from "../../../../types/enum/Blessing"
import { DungeonMusic, type DungeonPMDO } from "../../../../types/enum/Dungeon"
import { GameMode, GamePhaseState } from "../../../../types/enum/Game"
import { type Item, ItemRecipe, Mulches } from "../../../../types/enum/Item"
import { type Pkm, PkmFamily } from "../../../../types/enum/Pokemon"
import { SpecialGameRule } from "../../../../types/enum/SpecialGameRule"
import { isTestLab } from "../../../../types/test-lab"
import { isIn } from "../../../../utils/array"
import { throttle } from "../../../../utils/function"
import {
  isTideGuardianSlot,
  isTideGuardianSlotUnlocked
} from "../../../../utils/board"
import { logger } from "../../../../utils/logger"
import { clamp } from "../../../../utils/number"
import { schemaValues } from "../../../../utils/schemas"
import { clearTitleNotificationIcon } from "../../../../utils/window"
import { cyclePlayers, playerClick } from "../../pages/game"
import { playMusic, playSound, SOUNDS } from "../../pages/utils/audio"
import { transformBoardCoordinates } from "../../pages/utils/utils"
import { preference, savePreferences } from "../../preferences"
import AnimationManager from "../animation-manager"
import { prepareOriginPulse } from "../components/origin-pulse-animation"
import {
  clearAbilityAnimations,
  prepareAncientPowerSheet
} from "../components/abilities-animations"
import BattleManager from "../components/battle-manager"
import BoardManager, { BoardMode } from "../components/board-manager"
import ItemContainer from "../components/item-container"
import ItemsContainer from "../components/items-container"
import LoadingManager from "../components/loading-manager"
import MinigameManager from "../components/minigame-manager"
import PokemonSprite, { resetSpriteCounts } from "../components/pokemon"
import { SellZone } from "../components/sell-zone"
import { prepareHyperBeam } from "../components/hyper-beam"
import { prepareTerrainSheet } from "../components/terrain-field"
import WanderersManager from "../components/wanderers-manager"
import WeatherManager from "../components/weather-manager"
import { DEPTH } from "../depths"
import PlayerAvatarsManager from "../components/player-avatars-manager"

const OVER_TEAM_SIZE_CELL_COLOR = 0x9a3a3a

export default class GameScene extends Scene {
  tilemaps: Map<DungeonPMDO, DesignTiled> = new Map<DungeonPMDO, DesignTiled>()
  room: Room<GameState> | undefined
  uid: string | undefined
  mapName: DungeonPMDO | "town" = "town"
  map: Phaser.Tilemaps.Tilemap | undefined
  /* the region whose layers are actually built, which is not always mapName: a
     tilemap that has not finished loading leaves mapName set with nothing drawn,
     and that has to stay retryable */
  renderedMapName: DungeonPMDO | "town" | undefined
  battleGroup: GameObjects.Group | undefined
  abilitiesVfxGroup: GameObjects.Group | undefined
  animationManager: AnimationManager | undefined
  itemsContainer: ItemsContainer | undefined
  board: BoardManager | undefined
  battle: BattleManager | undefined
  weatherManager: WeatherManager | undefined
  wandererManager?: WanderersManager
  music: Phaser.Sound.WebAudioSound | undefined
  pokemonHovered: PokemonSprite | null = null
  pokemonDragged: PokemonSprite | null = null
  isPokemonDragRefused = false
  shopIndexHovered: number | null = null
  itemDragged: ItemContainer | null = null
  dropSpots: Phaser.GameObjects.Image[] = []
  sellZone: SellZone | undefined
  tideGuardianDropArea: Phaser.GameObjects.Rectangle | undefined
  lastDragDropPokemon: PokemonSprite | undefined
  lastPokemonDetail: PokemonSprite | null = null
  minigameManager: MinigameManager | null = null
  loadingManager: LoadingManager | null = null
  loadingProgress = 0
  playerAvatars: PlayerAvatarsManager | null = null
  started: boolean = false
  spectate: boolean = false
  // both only change in the Test Lab
  fightSpeed = 1
  removeLooseItem: ((item: ItemContainer) => void) | null = null

  constructor() {
    super({
      key: "gameScene",
      active: false
    })
  }

  init(data: { room: Room<GameState>; spectate: boolean }) {
    this.tilemaps = new Map()
    this.room = data.room
    this.spectate = data.spectate
    this.uid = firebase.auth().currentUser?.uid
    this.started = false
    this.loadingProgress = 0
    globalThis.devcommand = (action: string, ...params: any[]) =>
      this.room?.send(Transfer.DEV, { action, ...params })
  }

  preload() {
    resetSpriteCounts()
    this.loadingManager = new LoadingManager(this)

    this.load.on("progress", (value: number) => {
      // most files are queued only after the maps: before that the percentage
      // covers a small first batch and would race ahead, then fall back
      if (!this.loadingManager?.areAllFilesQueued) return
      // the loader reports every single file, whole percents are enough
      const percent = Math.floor(value * 100)
      if (percent <= this.loadingProgress) return
      this.loadingProgress = percent
      this.room?.send(Transfer.LOADING_PROGRESS, percent)
    })

    this.load.once("complete", () => {
      logger.debug("Loading complete")
      this.loadingProgress = 100
      if (!this.started) {
        this.room?.send(Transfer.LOADING_COMPLETE)
      }
    })

    /* a region asked for before its tilemap finished downloading - reloading
       mid-game does this - leaves nothing drawn until the next pick phase.
       Retry as soon as the loader catches up */
    this.load.on("complete", () => {
      if (this.started && this.renderedMapName !== this.mapName) {
        this.setMap(this.mapName)
      }
    })

    this.room!.onMessage(Transfer.LOADING_COMPLETE, () => {
      if (!this.started) {
        logger.debug("Game starting")
        this.started = true
        this.startGame()
      }
    })
  }

  startGame() {
    if (this.uid && this.room) {
      this.registerKeys()
      this.setupCamera()
      this.input.dragDistanceThreshold = 1

      const playerUids = schemaValues(this.room.state.players).map((p) => p.id)
      const player = this.room.state.players.get(
        this.spectate ? playerUids[0] : this.uid
      ) as Player

      this.setMap(player.map)
      this.setupMouseEvents()
      this.battleGroup = this.add.group()
      this.abilitiesVfxGroup = this.add.group()
      this.animationManager = new AnimationManager(this)
      prepareAncientPowerSheet(this)
      prepareOriginPulse(this)
      prepareHyperBeam(this)
      prepareTerrainSheet(this)
      this.minigameManager = new MinigameManager(
        this,
        this.animationManager,
        this.uid,
        this.room.state
      )

      this.itemsContainer = new ItemsContainer(
        this,
        player.items,
        22 * 24 + 10,
        5 * 24 + 10,
        null,
        this.uid
      )
      this.board = new BoardManager(
        this,
        player,
        this.animationManager,
        this.uid,
        this.room.state
      )
      this.battle = new BattleManager(
        this,
        this.battleGroup,
        this.room.state.simulations.get(player.simulationId),
        this.animationManager,
        player
      )

      this.weatherManager = new WeatherManager(this)
      if (!isWalkRoomOpen(this.room.state)) {
        this.weatherManager?.setTownDaytime(0)
        if (this.room.state.phase === GamePhaseState.TOWN) {
          this.addAutumnLeaves(this.room.state.stageLevel)
        }
      }

      this.wandererManager = new WanderersManager(this)
      this.playerAvatars = new PlayerAvatarsManager(this)
      this.playerAvatars.buildExisting()
      if (!this.music) {
        playMusic(
          this,
          RegionDetails[player.map].music ?? DungeonMusic.TREASURE_TOWN
        )
      }
      clearTitleNotificationIcon()
    }
  }

  toggleTilesetAnimation(paused: boolean) {
    this.board?.setPondAnimationsPaused(paused)
    if (!this.map) return
    this.map.layers.forEach((layer) => {
      layer.tilemapLayer.setTimerPaused(paused)
    })
  }

  update(time: number, delta: number) {
    super.update(time, delta)
    if (this.lastPokemonDetail) {
      this.lastPokemonDetail.updateTooltipPosition()
    }
    if (
      this.room?.state?.phase === GamePhaseState.TOWN &&
      this.minigameManager
    ) {
      this.minigameManager.update()
    }
    this.playerAvatars?.update(delta)
  }

  setupCamera() {
    this.cameras.main.setBounds(
      0,
      0,
      (this.map?.widthInPixels ?? 1200) * 2,
      (this.map?.heightInPixels ?? 768) * 2
    )
    // the Test Lab keeps one fixed view
    if (this.room && isTestLab(this.room.state)) return

    this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY, deltaZ) => {
      if (preference("cameraLocked")) return
      this.cameras.main.zoom = clamp(
        this.cameras.main.zoom - Math.sign(deltaY) * 0.1,
        1,
        2
      )
      //this.cameras.main.centerOn(pointer.worldX, pointer.worldY)
      if (deltaY < 0) {
        this.cameras.main.pan(pointer.worldX, pointer.worldY, 400, "Power2")
      } else if (this.cameras.main.zoom === 1) {
        this.cameras.main.pan(0, 0, 400, "Power2")
      }
    })

    this.input.on("pointermove", (pointer) => {
      if (!pointer.isDown || this.itemDragged || this.pokemonDragged) return
      const cam = this.cameras.main
      if (cam.zoom === 1 || preference("cameraLocked")) return
      cam.scrollX -= (pointer.x - pointer.prevPosition.x) / cam.zoom
      cam.scrollY -= (pointer.y - pointer.prevPosition.y) / cam.zoom
    })
  }

  registerKeys() {
    const keybindings = preference("keybindings")

    this.input.keyboard!.removeAllListeners()
    // the Test Lab has its own keys
    if (this.room && isTestLab(this.room.state)) return

    // Emotes remain available while visiting or spectating.
    this.input.keyboard!.on(
      "keydown-" + keybindings.emote,
      (event: KeyboardEvent) => {
        if (event.repeat) return
        this.showLocalEmote()
        this.room?.send(Transfer.SHOW_EMOTE, "")
      }
    )
    if (!this.spectate) {
      this.input.keyboard!.on("keydown-CTRL", (event: KeyboardEvent) => {
        if (!event.repeat) this.getOwnEmoteController()?.showEmoteMenu()
      })
      this.input.keyboard!.on("keyup-CTRL", () => {
        this.getOwnEmoteController()?.hideEmoteMenu()
      })

      this.input.keyboard!.on(
        "keydown-" + keybindings.refresh,
        throttle(() => {
          playSound(SOUNDS.REFRESH, 0.5)
          this.refreshShop()
        }, 300)
      )

      this.input.keyboard!.on("keydown-" + keybindings.lock, () => {
        this.room?.send(Transfer.LOCK)
      })

      this.input.keyboard!.on("keydown-" + keybindings.buy_xp, () => {
        this.buyExperience()
      })

      this.input.keyboard!.on("keydown-" + keybindings.sell, (e) => {
        if (this.pokemonDragged != null) return
        if (this.shopIndexHovered !== null) {
          this.removeFromShop(this.shopIndexHovered)
          this.shopIndexHovered = null
        } else if (
          this.pokemonHovered &&
          this.pokemonHovered
            .getBounds()
            .contains(
              this.input.activePointer.worldX,
              this.input.activePointer.worldY
            )
        ) {
          this.sellPokemon(this.pokemonHovered)
          this.pokemonHovered = null
        }
      })

      this.input.keyboard!.on("keydown-" + keybindings.switch, () => {
        if (this.pokemonHovered) {
          this.switchBetweenBenchAndBoard(this.pokemonHovered)
        }
      })

      this.input.keyboard!.on("keydown-" + keybindings.board_return, () => {
        playerClick(this.uid!)
      })
    }

    this.input.keyboard!.on("keydown-" + keybindings.camera_lock, () => {
      savePreferences({ cameraLocked: !preference("cameraLocked") })
    })

    this.input.keyboard!.on("keydown-" + keybindings.prev_player, () => {
      cyclePlayers(-1)
    })

    this.input.keyboard!.on("keydown-" + keybindings.next_player, () => {
      cyclePlayers(1)
    })
  }

  showLocalEmote(emote?: string) {
    if (this.room?.state.phase === GamePhaseState.TOWN) {
      this.minigameManager?.showEmote(this.uid!, emote)
    } else {
      this.board?.showEmote(this.uid!, emote)
    }
  }

  private getOwnEmoteController() {
    if (this.room?.state.phase === GamePhaseState.TOWN) {
      return this.minigameManager?.pokemons.get(this.uid!)
    }
    return (
      this.playerAvatars?.sprites.get(this.uid!) ?? this.board?.playerAvatar
    )
  }

  /* during a fight the click steers the avatar on the shared battle map. Same
     rule as the pick phase: a press on bare ground is a move order, a press on
     anything interactive belongs to that thing */
  onGroundClicked(pointer: Phaser.Input.Pointer) {
    if (!pointer.leftButtonDown() || this.spectate) return
    if (preference("walkingAvatar") !== true) return
    const phase = this.room?.state.phase
    if (phase !== GamePhaseState.PICK && phase !== GamePhaseState.FIGHT) return
    const blocked = this.input
      .hitTestPointer(pointer)
      .some((object) => object instanceof Phaser.GameObjects.Zone === false)
    if (blocked) return
    const camera = this.cameras.main
    this.playerAvatars?.requestMove(
      camera.worldView.left + pointer.x / camera.zoom,
      camera.worldView.top + pointer.y / camera.zoom
    )
  }

  refreshShop() {
    const player = this.room?.state.players.get(this.uid!)
    const thinkFastActive =
      this.room?.state.phase === GamePhaseState.PICK &&
      this.room?.state.blessingsByPlayerId.get(this.uid!)?.thinkFastActive
    const rollCost =
      (player?.shopFreeRolls ?? 0) > 0 || thinkFastActive
        ? 0
        : getRerollCostForBlessings(
            [
              ...(this.room?.state.blessingsByPlayerId.get(this.uid!)
                ?.blessings ?? [])
            ],
            this.room?.state.specialGameRule,
            this.room?.state.stageLevel
          )
    const canRoll = (player?.money ?? 0) >= rollCost
    if (player && player.alive && canRoll && player === this.board?.player) {
      this.room?.send(Transfer.REFRESH)
      playSound(SOUNDS.REFRESH, 0.5)
    }
  }

  buyExperience() {
    const player = this.room?.state.players.get(this.uid!)
    // gated like the Buy XP button, so the hotkey does not play on a refused buy
    const canLevelUp =
      player != null &&
      player.experienceManager.level < player.experienceManager.maxLevel &&
      player.money >= getLevelUpCost(this.room?.state.specialGameRule)
    this.room?.send(Transfer.LEVEL_UP)
    if (canLevelUp) playSound(SOUNDS.GOLD_TO_LEVEL)
  }

  /* A guide protects the units its later steps are built on. Checked here as
     well as on the server so the sell zone never opens, the sell sound never
     plays, and the sprite snaps straight back instead of sticking to the zone. */
  canSellPokemon(pkm: Pkm): boolean {
    if (!canSell(pkm)) return false
    const state = this.room?.state
    // the Test Lab has its own zone, which removes a unit without paying gold
    if (state && isTestLab(state)) return false
    if (!state || state.gameMode !== GameMode.GUIDE || !state.guideSynergy) {
      return true
    }
    const lesson = GuideLessons[state.guideSynergy]
    if (!lesson) return true
    return !isProtectedFromSelling(lesson, pkm, state.stageLevel)
  }

  // both the sell zone and the sell hotkey come through here
  sellPokemon(pokemon: PokemonSprite) {
    if (!pokemon || this.isHeldOnField(pokemon)) return
    if (!this.canSellPokemon(pokemon.name as Pkm)) return
    if (
      this.room?.state.phase === GamePhaseState.FIGHT &&
      isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
    ) {
      const [x, y] = transformBoardCoordinates(
        pokemon.positionX,
        pokemon.positionY
      )
      pokemon.setPosition(x, y)
      this.board?.displayText(x, y, t("preparation_phase_only"), true)
      return
    }
    this.room?.send(Transfer.SELL_POKEMON, pokemon.id)
    playSound(SOUNDS.SELL_UNIT)
  }

  /* The sell hotkey doubles as "discard this shop slot" while hovering the
     shop, which let a guide throw away the unit its step is asking for.
     Refused server side too; caught here so no request leaves at all. */
  removeFromShop(index: number) {
    const state = this.room?.state
    if (state?.gameMode === GameMode.GUIDE && state.guideSynergy) {
      this.board?.displayGuideMessage(t("guide.shop_is_dealt"))
      return
    }
    this.room?.send(Transfer.REMOVE_FROM_SHOP, index)
  }

  switchBetweenBenchAndBoard(pokemon: PokemonSprite) {
    if (!pokemon || this.board?.areFieldedUnitsHeld()) return
    this.room?.send(Transfer.SWITCH_BENCH_AND_BOARD, pokemon.id)
  }

  // leaving destroys the game before the room is left; late patches must not touch it
  isDestroyed() {
    return this.cameras?.main == null
  }

  addAutumnLeaves(stageLevel: number) {
    if (AUTUMN_LEAVES_STAGES.includes(stageLevel) && isAutumn(new Date())) {
      this.weatherManager?.addFallingLeaves()
    }
  }

  updatePhase(newPhase: GamePhaseState, previousPhase: GamePhaseState) {
    if (this.isDestroyed()) return
    this.weatherManager?.clearWeather()
    clearAbilityAnimations(this)
    this.resetDragState()
    this.board?.clearAvatarEmoteDisplays()

    if (previousPhase === GamePhaseState.TOWN) {
      this.minigameManager?.dispose()
    }

    if (this.board?.mode === BoardMode.VICTORY) return

    if (newPhase === GamePhaseState.FIGHT) {
      this.board?.battleMode(true)
    } else if (newPhase === GamePhaseState.TOWN) {
      this.enterTown()
    } else {
      this.board?.pickMode(true)
    }
  }

  enterTown() {
    this.board?.minigameMode()
    if (this.room?.state && isWalkRoomOpen(this.room.state)) return
    this.weatherManager?.setTownDaytime(this.room?.state.stageLevel ?? 0)
    this.addAutumnLeaves(this.room?.state.stageLevel ?? 0)
  }

  // the portal carousel follows the bazaar without any change of phase
  leaveSecretBazaar() {
    if (this.isDestroyed()) return
    this.minigameManager?.fadeInAfterSecretBazaar()
    if (
      this.room?.state.phase !== GamePhaseState.TOWN ||
      this.board?.mode === BoardMode.VICTORY
    ) {
      return
    }
    this.minigameManager?.dispose()
    this.enterTown()
  }

  preloadMaps(mapNames: DungeonPMDO[]) {
    return Promise.all(
      mapNames.map((mapName: DungeonPMDO) =>
        fetch(`/tilemap/${mapName}`)
          .then((res) => res.json())
          .then((tilemap: DesignTiled) => {
            this.tilemaps.set(mapName, tilemap)
            tilemap.tilesets.forEach((t) => {
              //logger.debug(`loading tileset ${mapName + "/" + t.name}`)
              this.load.image(
                mapName + "/" + t.name,
                "/assets/tilesets/" + mapName + "/" + t.image
              )
            })
            this.load.tilemapTiledJSON("map_" + mapName, tilemap)
            /* the tilemap loads these as flat images for its own layers; ponds
               need the same files as spritesheets to address single tiles */
            tilemap.tilesets
              .filter((t) => isWaterPondTileset(t.name))
              .forEach((t) => {
                this.load.spritesheet(
                  getWaterPondTilesetKey(mapName, t.name),
                  `/assets/tilesets/${mapName}/${t.image}`,
                  {
                    frameWidth: WATER_POND_TILE_SIZE,
                    frameHeight: WATER_POND_TILE_SIZE
                  }
                )
              })
          })
      )
    )
  }

  async setMap(mapName: DungeonPMDO | "town") {
    if (this.isDestroyed()) return
    if (this.board?.mode === BoardMode.VICTORY && mapName !== "town") return
    this.board?.hideGroundHoles()
    /* rebuilding tears down and recreates every layer of the tilemap, and
       pickMode calls this on entering every pick phase with a region that only
       changes at portal stages */
    const alreadyRendered = this.map != null && this.renderedMapName === mapName
    this.mapName = mapName
    if (alreadyRendered) return

    if (mapName === "town") {
      if (this.map) this.map.destroy()
      this.map = this.add.tilemap("town")
      this.renderedMapName = mapName
      const tileset = this.map.addTilesetImage("town_tileset", "town_tileset")!
      this.map.createLayer("layer0", tileset, 0, 0)?.setScale(2, 2)
      this.map.createLayer("layer1", tileset, 0, 0)?.setScale(2, 2)
      this.map.createLayer("layer2", tileset, 0, 0)?.setScale(2, 2)
      return
    }

    const tilemap = this.tilemaps.get(mapName)
    if (!tilemap)
      return logger.error(`Tilemap not yet loaded for map ${mapName}`)

    const map = this.make.tilemap({ key: "map_" + mapName })
    if (this.map) this.map.destroy()
    this.map = map
    this.renderedMapName = mapName
    tilemap.layers.forEach((layer) => {
      const tileset = map.addTilesetImage(
        layer.name,
        mapName + "/" + layer.name
      )!
      tileset.image?.setFilter(Phaser.Textures.FilterMode.NEAREST)
      map.createLayer(layer.name, tileset, 0, 0)?.setScale(2, 2)
    })
    this.toggleTilesetAnimation(preference("disableAnimatedTilemap"))

    // update region tint on pokemons
    this.board?.pokemons.forEach((p) => {
      p.sprite.setTint(
        getRegionTint(this.mapName, preference("colorblindMode"))
      )
    })
    this.battle?.pokemonSprites.forEach((p) => {
      p.sprite.setTint(
        getRegionTint(this.mapName, preference("colorblindMode"))
      )
    })
  }

  resetDragState() {
    if (this.pokemonDragged) {
      this.input.emit(
        "dragend",
        this.input.activePointer,
        this.pokemonDragged,
        false
      )
      this.pokemonDragged = null
    } else if (this.itemDragged) {
      this.itemDragged.closeDetail()
      if (this.itemDragged.input) {
        this.itemDragged.x = this.itemDragged.input.dragStartX
        this.itemDragged.y = this.itemDragged.input.dragStartY
      }
      this.input.emit("dragend", this.input.pointer1, this.itemDragged, false)
      this.itemDragged = null
    }
    this.input.setDragState(this.input.pointer1, 0)
  }

  canSeatTideGuardian(pokemonSprite: PokemonSprite): boolean {
    const pkm = pokemonSprite.name as Pkm
    return (
      this.room?.state.phase === GamePhaseState.PICK &&
      pokemonSprite.positionY === 0 &&
      isTideGuardianSlotUnlocked(
        this.room?.state.players.get(this.uid!)?.synergies
      ) &&
      getPokemonForLookup(pkm).canBeBenched &&
      pokemonSprite.supportiveSoul !== true &&
      pokemonSprite.wildCardLeader !== true &&
      pokemonSprite.truffleCottagePet !== true
    )
  }

  isHeldOnField(pokemon: PokemonSprite): boolean {
    return pokemon.positionY > 0 && this.board?.areFieldedUnitsHeld() === true
  }

  isDropSpotUnlocked(spot: Phaser.GameObjects.Image): boolean {
    if (spot.getData("y") > 0 && this.board?.areFieldedUnitsHeld()) return false
    if (spot.getData("x") < BOARD_WIDTH) return true
    return (
      this.room?.state.blessingsByPlayerId
        .get(this.uid!)
        ?.blessings.includes(Blessing.PARK_BENCH) === true
    )
  }

  resetDropSpot(spot: Phaser.GameObjects.Image) {
    const player = this.room?.state.players.get(this.uid!)
    const isOverTeamSize =
      player !== undefined && player.boardSize > player.experienceManager.level
    spot.setFrame(0).clearTint()
    if (isOverTeamSize && spot.getData("y") > 0) {
      spot
        .setTint(OVER_TEAM_SIZE_CELL_COLOR)
        .setTintMode(Phaser.TintModes.FILL)
    }
  }

  setupMouseEvents() {
    this.sellZone = new SellZone(this)
    this.dropSpots = []

    for (let y = 0; y < 4; y++) {
      const rowWidth = y === 0 ? BENCH_MAX_WIDTH : BOARD_WIDTH
      for (let x = 0; x < rowWidth; x++) {
        const coord = transformBoardCoordinates(x, y)
        const zone = this.add.zone(coord[0], coord[1], 96, 96)
        zone.setRectangleDropZone(96, 96)
        zone.setName("board-zone")
        const spotSprite = this.add
          .image(zone.x, zone.y, "board_cell", 0)
          .setVisible(false)
          .setData({ x, y })
          .setDepth(DEPTH.DROP_CELL)
          .setScale(2, 2)
        zone.setData({ x, y, sprite: spotSprite })
        this.dropSpots.push(spotSprite)
      }
    }

    // not a "board-zone": item drops pack a cell as x + y * BENCH_MAX_WIDTH,
    // where x 9 would read as a board cell. The whole island takes the drop
    const [islandTileX, islandTileY, islandTileWidth, islandTileHeight] =
      TIDE_GUARDIAN_ISLAND_RECT
    const islandWidth = islandTileWidth * MAP_TILE_SIZE
    const islandHeight = islandTileHeight * MAP_TILE_SIZE
    const islandCenterX = islandTileX * MAP_TILE_SIZE + islandWidth / 2
    const islandCenterY = islandTileY * MAP_TILE_SIZE + islandHeight / 2
    this.add
      .zone(islandCenterX, islandCenterY, islandWidth, islandHeight)
      .setRectangleDropZone(islandWidth, islandHeight)
      .setName("tide-guardian-zone")
    // no hover state: the unit is dropped as soon as it reaches the island,
    // so a hover colour only shows as a flash
    this.tideGuardianDropArea = this.add
      .rectangle(
        islandCenterX,
        islandCenterY,
        islandWidth,
        islandHeight,
        0x5b6981,
        0.5
      )
      .setStrokeStyle(2, 0x48566d)
      .setDepth(DEPTH.DROP_CELL)
      .setVisible(false)

    for (let i = 0; i < FLOWER_POTS_POSITIONS_BLUE.length; i++) {
      const [x, y] = FLOWER_POTS_POSITIONS_BLUE[i]
      /* the flower sprite is drawn 24px above the pot, so a zone centred on the
         pot itself sits below what the player actually aims at */
      const zoneY = y - FLOWER_POT_ZONE_Y_OFFSET
      const zone = this.add.zone(
        x,
        zoneY,
        FLOWER_POT_ZONE_WIDTH,
        FLOWER_POT_ZONE_HEIGHT
      )
      zone.setRectangleDropZone(FLOWER_POT_ZONE_WIDTH, FLOWER_POT_ZONE_HEIGHT)
      zone.setName("flower-pot-zone")
      zone.setData({ x, y, index: i })
    }

    for (let i = 0; i < BERRY_TREE_POSITIONS.length; i++) {
      const [x, y] = BERRY_TREE_POSITIONS[i]
      const zone = this.add.zone(x, y, 48, 48)
      zone.setRectangleDropZone(48, 48)
      zone.setName("berry-tree-zone")
      zone.setData({ x, y, index: i })
    }

    const [croagunkX, croagunkY] = transformBoardCoordinates(7.5, 0.4)
    const croagunkZone = this.add.zone(croagunkX, croagunkY, 96, 96)
    // ends between Croagunk and Tinkaton, whose drop zone starts right there
    croagunkZone.setRectangleDropZone(96, 130)
    croagunkZone.setName("croagunk-trade-zone")

    this.input.on("pointerdown", (pointer) => {
      this.onGroundClicked(pointer)
      if (
        pointer.leftButtonDown() &&
        this.minigameManager &&
        this.room?.state.phase === GamePhaseState.TOWN &&
        !this.spectate &&
        !isMirrorBazaarOpen(this.room.state)
      ) {
        // compute actual x/y coordinates after taking into account camera scroll and zoom
        const camera = this.cameras.main
        const x = camera.worldView.left + pointer.x / camera.zoom
        const y = camera.worldView.top + pointer.y / camera.zoom
        const [minX, maxY] = transformBoardCoordinates(-1, 0)
        const [maxX, minY] = transformBoardCoordinates(8, 7)
        if (x < minX || x > maxX || y > maxY || y < minY) return
        const vector = this.minigameManager.getVector(x, y)
        this.room?.send(Transfer.VECTOR, vector)

        const clickAnimation = this.add.sprite(
          x,
          y,
          "attacks",
          `WATER/cell/000.png`
        )
        clickAnimation.setDepth(DEPTH.INDICATOR)
        clickAnimation.anims.play("WATER/cell")
        this.tweens.add({
          targets: clickAnimation,
          x,
          y,
          ease: "linear",
          yoyo: true,
          duration: 200,
          onComplete: () => {
            clickAnimation.destroy()
          }
        })
      }
      if (this.board && !pointer.rightButtonDown()) {
        this.board.closeTooltips()
      }
    })

    this.input.on(
      Phaser.Input.Events.GAMEOBJECT_OVER,
      (pointer, gameObject: Phaser.GameObjects.GameObject) => {
        if (gameObject instanceof PokemonSprite && gameObject.draggable) {
          this.setPokemonHovered(gameObject)
        }
      }
    )

    this.input.on(
      Phaser.Input.Events.GAMEOBJECT_OUT,
      (pointer, gameObject: Phaser.GameObjects.GameObject) => {
        if (this.pokemonHovered === gameObject) {
          this.clearHovered(this.pokemonHovered.sprite)
          this.pokemonHovered = null
        }
      }
    )

    this.input.on(
      "dragstart",
      (pointer, gameObject: Phaser.GameObjects.GameObject) => {
        if (gameObject instanceof PokemonSprite) {
          this.isPokemonDragRefused = this.isHeldOnField(gameObject)
          if (this.isPokemonDragRefused) return
          this.pokemonDragged = gameObject
          this.pokemonDragged.setDepth(DEPTH.DRAGGED_POKEMON)
          this.dropSpots.forEach((spot) => {
            if (
              (this.room?.state.phase === GamePhaseState.PICK ||
                spot.getData("y") === 0) &&
              this.isDropSpotUnlocked(spot)
            ) {
              this.resetDropSpot(spot)
              spot.setVisible(true)
            }
          })
          this.tideGuardianDropArea?.setVisible(
            this.canSeatTideGuardian(gameObject)
          )

          if (
            this.sellZone &&
            !gameObject.supportiveSoul &&
            !gameObject.wildCardLeader &&
            !gameObject.truffleCottagePet &&
            !gameObject.chosenOne &&
            this.canSellPokemon(this.pokemonDragged.name as Pkm)
          ) {
            this.sellZone.showForPokemon(this.pokemonDragged)
          }
        } else if (gameObject instanceof ItemContainer) {
          this.itemDragged = gameObject
        }
      }
    )

    this.input.on(
      "drag",
      (
        pointer,
        gameObject: Phaser.GameObjects.GameObject,
        dragX: number,
        dragY: number
      ) => {
        if (gameObject instanceof PokemonSprite && this.isPokemonDragRefused) {
          return
        }
        const g = <Phaser.GameObjects.Container>gameObject
        g.x = dragX
        g.y = dragY
        if (g && this.pokemonDragged != null) {
          const pkm = <Pkm>this.pokemonDragged!.name
          const pokemon = getPokemonForLookup(pkm)

          this.dropSpots.forEach((spot) => {
            const inBench = spot.getData("y") === 0
            let visible = false
            if (!this.isDropSpotUnlocked(spot)) {
              visible = false
            } else if (inBench) {
              visible =
                pokemon.canBeBenched &&
                this.pokemonDragged?.supportiveSoul !== true &&
                this.pokemonDragged?.wildCardLeader !== true &&
                this.pokemonDragged?.truffleCottagePet !== true
            } else if (this.room?.state.phase === GamePhaseState.PICK) {
              visible = true
            }
            spot.setVisible(visible)
          })
          if (
            this.sellZone?.visible === false &&
            this.pokemonDragged?.supportiveSoul !== true &&
            this.pokemonDragged?.wildCardLeader !== true &&
            this.pokemonDragged?.truffleCottagePet !== true &&
            this.pokemonDragged?.chosenOne !== true &&
            this.canSellPokemon(this.pokemonDragged.name as Pkm)
          ) {
            this.sellZone.setVisible(true)
          }
        }
      }
    )

    this.input.on(
      "drop",
      (
        pointer,
        gameObject: Phaser.GameObjects.GameObject,
        dropZone: Phaser.GameObjects.Zone
      ) => {
        if (gameObject instanceof PokemonSprite && this.isPokemonDragRefused) {
          return
        }
        this.dropSpots.forEach((spot) => spot.setVisible(false))
        this.tideGuardianDropArea?.setVisible(false)
        this.sellZone?.hide()

        if (gameObject instanceof PokemonSprite) {
          // POKEMON -> BOARD-ZONE = PLACE POKEMON
          if (dropZone.name == "board-zone") {
            const [x, y] = [dropZone.getData("x"), dropZone.getData("y")]
            const isCellHeld = y > 0 && this.board?.areFieldedUnitsHeld()
            if (isCellHeld) {
              gameObject.setPosition(
                ...transformBoardCoordinates(
                  gameObject.positionX,
                  gameObject.positionY
                )
              )
            } else if (
              gameObject.positionX !== x ||
              gameObject.positionY !== y
            ) {
              this.dispatchEvent<IDragDropMessage>(Transfer.DRAG_DROP, {
                x,
                y,
                id: gameObject.id
              })
              this.lastDragDropPokemon = gameObject
              this.board?.playPondSplashAt(x, y)
            } else {
              // RETURN TO ORIGINAL SPOT
              gameObject.setPosition(...transformBoardCoordinates(x, y))
            }
          }
          // POKEMON -> TIDE GUARDIAN CHAIR = SEAT IT
          else if (
            dropZone.name === "tide-guardian-zone" &&
            gameObject.positionX !== TIDE_GUARDIAN_SLOT_X &&
            this.canSeatTideGuardian(gameObject)
          ) {
            this.dispatchEvent<IDragDropMessage>(Transfer.DRAG_DROP, {
              x: TIDE_GUARDIAN_SLOT_X,
              y: 0,
              id: gameObject.id
            })
            this.lastDragDropPokemon = gameObject
          }
          // the server refuses a board unit and answers "from bench only"
          else if (
            dropZone.name === "tide-guardian-zone" &&
            gameObject.positionY > 0
          ) {
            this.dispatchEvent<IDragDropMessage>(Transfer.DRAG_DROP, {
              x: TIDE_GUARDIAN_SLOT_X,
              y: 0,
              id: gameObject.id
            })
            this.lastDragDropPokemon = gameObject
          }
          // POKEMON -> SELL-ZONE = SELL POKEMON
          else if (dropZone.name == "sell-zone") {
            if (gameObject === this.pokemonDragged) {
              this.sellPokemon(this.pokemonDragged)
            }
          }
          // RETURN TO ORIGINAL SPOT
          else {
            const [x, y] = transformBoardCoordinates(
              gameObject.positionX,
              gameObject.positionY
            )
            gameObject.setPosition(x, y)
          }
          gameObject.setDepth(DEPTH.POKEMON)
          this.pokemonDragged = null
        } else if (
          gameObject instanceof ItemContainer &&
          this.itemDragged != null
        ) {
          // the Test Lab moves the opponent's items itself
          if (gameObject.playerId !== this.uid) return
          // Item -> Item = COMBINE
          if (dropZone instanceof ItemContainer) {
            this.dispatchEvent<IDragDropCombineMessage>(
              Transfer.DRAG_DROP_COMBINE,
              {
                itemA: dropZone.name,
                itemB: gameObject.name
              }
            )
          }
          // Item -> POKEMON(board zone) = EQUIP
          else if (
            dropZone.name === "board-zone" &&
            (this.room?.state.phase == GamePhaseState.PICK ||
              dropZone.getData("y") == 0)
          ) {
            if (gameObject.name === "PRISON_BOTTLE" && this.room?.state.phase === GamePhaseState.PICK && dropZone.getData("y") === 0) {
              this.board?.playItemDropAnimation(dropZone.getData("x"), 0)
            }
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index:
                dropZone.getData("x") +
                dropZone.getData("y") * BENCH_MAX_WIDTH,
              id: gameObject.name
            })
          }
          // Item -> POKEMON(flower pot zone) = EQUIP OR MULCH
          else if (dropZone.name === "flower-pot-zone") {
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index: dropZone.getData("index"),
              id: gameObject.name
            })
          }
          // Item -> TIDE GUARDIAN = EQUIP
          else if (dropZone.name === "tide-guardian-zone") {
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index: 0,
              id: gameObject.name
            })
          }
          // Item -> berry tree zone = MULCH
          else if (dropZone.name === "berry-tree-zone") {
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index: dropZone.getData("index"),
              id: gameObject.name
            })
          }

          // Item -> Tinkaton = SEND A COPY TO PARTNER
          else if (
            dropZone.name === "tinkaton-copy-zone" &&
            this.wandererManager?.canGiveItemToTinkaton(gameObject.name)
          ) {
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index: 0,
              id: gameObject.name
            })
          }

          // Item -> Croagunk = OFFER TRADE
          else if (dropZone.name === "croagunk-trade-zone") {
            this.dispatchEvent<IDragDropItemMessage>(Transfer.DRAG_DROP_ITEM, {
              zone: dropZone.name,
              index: 0,
              id: gameObject.name
            })
          }
          // RETURN TO ORIGINAL SPOT
          else {
            const player = this.room?.state.players.get(this.uid!)
            if (player) this.itemsContainer?.render(player.items)
          }
          if (dropZone.name === "tinkaton-copy-zone") {
            this.wandererManager?.setTinkatonHighlighted(gameObject.name, false)
          }
          this.itemDragged = null
        }
      },
      this
    )

    this.input.on("dragend", (pointer, gameObject, dropped) => {
      this.sellZone?.hide()
      this.dropSpots.forEach((spot) => spot.setVisible(false).setFrame(0))
      this.tideGuardianDropArea?.setVisible(false)
      if (!dropped && gameObject?.input) {
        gameObject.x = gameObject.input.dragStartX
        gameObject.y = gameObject.input.dragStartY
      }
      this.pokemonDragged = null
      this.itemDragged = null
      /* dragleave does not fire when the pointer leaves the target in the same
         gesture as the drop, which would orphan the hover outline until the
         pokemon is hovered again. Hovering re-applies it on the next move */
      if (this.pokemonHovered) {
        this.clearHovered(this.pokemonHovered.sprite)
        this.pokemonHovered = null
      }
    })

    this.input.on(
      "dragenter",
      (pointer, gameObject, dropZone) => {
        if (
          gameObject instanceof ItemContainer &&
          dropZone instanceof ItemContainer
        ) {
          // item dragged above another item: find the resulting item
          for (const [key, value] of Object.entries(ItemRecipe)) {
            if (
              (value[0] == gameObject.name && value[1] == dropZone.name) ||
              (value[0] == dropZone.name && value[1] == gameObject.name)
            ) {
              this.itemsContainer?.sendToBack(dropZone)
              gameObject.showTempDetail(key as Item)
              break
            }
          }
        }

        if (
          dropZone.name === "board-zone" &&
          gameObject instanceof PokemonSprite
        ) {
          // pokemon dragged above board zone: highlight the cell
          dropZone.getData("sprite")?.setFrame(1).clearTint()

          // JUGGERNAUT: highlight the champion when a feed-copy is dragged over it
          const player = this.room?.state.players.get(this.uid!)
          if (
            this.room?.state.specialGameRule === SpecialGameRule.JUGGERNAUT &&
            player?.firstPartner &&
            this.board?.pokemons
          ) {
            const pokemonOnCell = [...this.board.pokemons.values()].find(
              (p) =>
                p.positionX === dropZone.getData("x") &&
                p.positionY === dropZone.getData("y")
            )
            if (
              pokemonOnCell &&
              pokemonOnCell !== gameObject &&
              PkmFamily[gameObject.pokemon.name] ===
                PkmFamily[player.firstPartner] &&
              PkmFamily[pokemonOnCell.pokemon.name] ===
                PkmFamily[player.firstPartner] &&
              gameObject.pokemon.stars < pokemonOnCell.pokemon.stars
            ) {
              this.setPokemonHovered(pokemonOnCell)
            }
          }
        }

        if (
          gameObject instanceof ItemContainer &&
          dropZone.name === "board-zone" &&
          !(
            this.room?.state.phase == GamePhaseState.FIGHT &&
            dropZone.getData("y") != 0
          ) &&
          this.board?.pokemons
        ) {
          const pokemonOnCell = [...this.board.pokemons.values()].find(
            (p) =>
              p.positionX === dropZone.getData("x") &&
              p.positionY === dropZone.getData("y")
          )
          if (pokemonOnCell) {
            // item dragged over a pokemon, highlight the pokemon
            this.setPokemonHovered(pokemonOnCell)
          }
        }

        if (
          gameObject instanceof ItemContainer &&
          dropZone.name === "flower-pot-zone" &&
          this.room?.state.phase !== GamePhaseState.FIGHT &&
          canItemGoOnFlowerPot(gameObject.name)
        ) {
          const flowerMonSprite =
            this.board?.flowerPokemonsInPots[dropZone.getData("index")]
          if (flowerMonSprite) {
            this.setPokemonHovered(flowerMonSprite)
          }
        }

        if (
          gameObject instanceof ItemContainer &&
          dropZone.name === "berry-tree-zone" &&
          isIn(Mulches, gameObject.name)
        ) {
          const berryTree = this.board?.berryTrees[dropZone.getData("index")]
          if (berryTree) {
            this.setHovered(berryTree.sprite)
          }
        }

        if (
          dropZone.name === "tinkaton-copy-zone" &&
          gameObject instanceof ItemContainer
        ) {
          this.wandererManager?.setTinkatonHighlighted(gameObject.name, true)
        }

        if (
          dropZone.name === "sell-zone" &&
          gameObject instanceof PokemonSprite
        ) {
          // pokemon dragged above sell zone: highlight the sell zone
          this.sellZone?.onDragEnter()
        }
      },
      this
    )

    this.input.on(
      "dragleave",
      (pointer, gameObject, dropZone) => {
        if (
          gameObject instanceof ItemContainer &&
          dropZone instanceof ItemContainer
        ) {
          gameObject.closeDetail()
        }

        if (
          dropZone.name === "board-zone" &&
          gameObject instanceof PokemonSprite
        ) {
          this.resetDropSpot(dropZone.getData("sprite"))
          // JUGGERNAUT: clear the champion feed-target highlight on the left cell
          if (
            this.room?.state.specialGameRule === SpecialGameRule.JUGGERNAUT &&
            this.board?.pokemons
          ) {
            const pokemonOnCell = [...this.board.pokemons.values()].find(
              (p) =>
                p.positionX === dropZone.getData("x") &&
                p.positionY === dropZone.getData("y")
            )
            if (pokemonOnCell && this.pokemonHovered === pokemonOnCell) {
              this.clearHovered(pokemonOnCell.sprite)
              this.pokemonHovered = null
            }
          }
        }

        if (
          dropZone.name === "tinkaton-copy-zone" &&
          gameObject instanceof ItemContainer
        ) {
          this.wandererManager?.setTinkatonHighlighted(gameObject.name, false)
        }

        if (
          dropZone.name === "sell-zone" &&
          gameObject instanceof PokemonSprite
        ) {
          this.sellZone?.onDragLeave()
        }

        if (
          dropZone.name === "board-zone" &&
          gameObject instanceof ItemContainer &&
          this.board?.pokemons
        ) {
          const pokemonOnCell = [...this.board.pokemons.values()].find(
            (p) =>
              p.positionX === dropZone.getData("x") &&
              p.positionY === dropZone.getData("y")
          )
          if (pokemonOnCell) {
            this.clearHovered(pokemonOnCell.sprite)
          }
        }

        if (
          dropZone.name === "flower-pot-zone" &&
          gameObject instanceof ItemContainer &&
          canItemGoOnFlowerPot(gameObject.name)
        ) {
          const flowerPot =
            this.board?.flowerPokemonsInPots[dropZone.getData("index")]
          if (flowerPot) {
            this.clearHovered(flowerPot.sprite)
          }
        }

        if (
          dropZone.name === "berry-tree-zone" &&
          gameObject instanceof ItemContainer &&
          isIn(Mulches, gameObject.name)
        ) {
          const berryTree = this.board?.berryTrees[dropZone.getData("index")]
          if (berryTree) {
            this.clearHovered(berryTree.sprite)
          }
        }
      },
      this
    )
  }

  setPokemonHovered(pokemonSprite: PokemonSprite) {
    if (this.pokemonHovered != null) {
      this.clearHovered(this.pokemonHovered.sprite)
    }
    this.pokemonHovered = pokemonSprite
    // border thickness scales off HP (bulk), matching the sprite size
    const thickness = Math.round(1 + Math.log(pokemonSprite.pokemon.maxHP))
    this.setHovered(pokemonSprite.sprite, thickness)
  }

  setHovered(sprite: Phaser.GameObjects.Sprite, thickness = 2) {
    if (this.game.renderer.type !== Phaser.WEBGL) return // outline plugin doesnt work with canvas renderer

    sprite.enableFilters()
    const existingOutline = sprite.getData("rexOutlineController") as
      | Phaser.Filters.Controller
      | undefined
    existingOutline?.destroy()

    // outline is in texture space, so keep a constant on-screen width (base
    // scale is 2) and cap it so big sprites don't get a thick blocky border
    const MAX_SCREEN_THICKNESS = 6
    const scale = Math.max(2, sprite.scaleX)
    const screenThickness = Math.min(thickness * 2, MAX_SCREEN_THICKNESS)
    const adjustedThickness = Math.max(1, Math.round(screenThickness / scale))

    const outline = sprite.filters!.internal.addRexOutline({
      thickness: adjustedThickness,
      outlineColor: 0xffffff
    })
    sprite.setData("rexOutlineController", outline)
  }

  clearHovered(sprite: Phaser.GameObjects.Sprite) {
    const outline = sprite.getData("rexOutlineController") as
      | Phaser.Filters.Controller
      | undefined
    outline?.destroy()
    sprite.setData("rexOutlineController", null)
  }

  closeTooltips() {
    this.board?.closeTooltips()
    this.battle?.closeTooltips()
    this.minigameManager?.closeTooltips()
    this.itemsContainer?.closeTooltips()
  }

  displayMoneyGain(x: number, y: number, gain: number) {
    const textStyle = {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#FFFF00",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }
    const text = this.add.existing(
      new GameObjects.Text(
        this,
        x - 40,
        y - 50,
        `${gain > 0 ? "+ " : ""}${gain} GOLD`,
        textStyle
      )
    )
    text.setDepth(DEPTH.TEXT_MAJOR)
    this.add.tween({
      targets: [text],
      ease: "Linear",
      duration: 1000,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => y - 50,
        getEnd: () => y - 110
      },
      onComplete: () => {
        text.destroy()
      }
    })
  }

  shakeCamera(options?: { intensity?: number; duration?: number }) {
    if (preference("disableCameraShake")) return
    this.cameras.main.shake(
      options?.duration ?? 250,
      options?.intensity ?? 0.01
    )
  }

  dispatchEvent<T>(eventName: string, detail: T) {
    document.getElementById("game")?.dispatchEvent(
      new CustomEvent<T>(eventName, {
        detail
      })
    )
  }
}

const AUTUMN_LEAVES_STAGES = [0, 10, 20]

// northern autumn, from the September equinox to the December solstice
function isAutumn(date: Date) {
  const month = date.getMonth()
  const day = date.getDate()
  return (
    (month === 8 && day >= 22) ||
    month === 9 ||
    month === 10 ||
    (month === 11 && day < 21)
  )
}
