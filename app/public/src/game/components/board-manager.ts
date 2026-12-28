import { t } from "i18next"
import Phaser, { GameObjects } from "phaser"
import {
  AVATAR_HOME_X,
  AVATAR_HOME_Y,
  BENCH_GROUND_HOLES_OFFSET,
  BERRY_TREE_POSITIONS,
  BOARD_HEIGHT,
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH,
  BOARD_X_START,
  BOARD_Y_START,
  CELL_HEIGHT,
  CELL_WIDTH,
  getRegionTint,
  ItemStats,
  MAP_TILE_SIZE,
  MIRROR_WORLD_STAGE,
  MirrorWorldShadowStages,
  packBoardCell,
  PortalCarouselStages,
  RegionDetails,
  TIDE_GUARDIAN_ISLAND_RECT,
  unpackBoardCell
} from "../../../../config"
import { getMusicAlt } from "../../../../config/game/music"
import {
  getScribbleShapeCellsAt,
  getScribbleShapeSize,
  SCRIBBLE_LABEL_FADE_DURATION,
  SCRIBBLE_PAINTING_EVENT,
  type ScribbleShapeType,
  ScribbleShapeTint
} from "../../../../config/game/scribble-shapes"
import {
  getWaterPondTileFrames,
  getWaterPondTilesetKey,
  getWaterPondValue,
  isWaterPondAnimatedTileset,
  isWaterPondTileset,
  POND_SPLASH_INTERVAL,
  POND_SPLASH_Y_OFFSET,
  WaterPondTint
} from "../../../../config/game/water-ponds"
import {
  FLOWER_POTS_POSITIONS_BLUE,
  FlowerPotMons
} from "../../../../core/flower-pots"
import type Player from "../../../../models/colyseus-models/player"
import { PokemonAvatarModel } from "../../../../models/colyseus-models/pokemon-avatar"
import { getSynergyTier } from "../../../../models/colyseus-models/synergies"
import {
  getGuildGuardianBounties,
  getGuildGuardianStages
} from "../../../../models/guild-guardian-stages"
import PokemonFactory from "../../../../models/pokemon-factory"
import { getPokemonData } from "../../../../models/precomputed/precomputed-pokemon-data"
import {
  applyPveStageStats,
  type PVEStage,
  resolvePveStage
} from "../../../../models/pve-stages"
import { getPveStage } from "../../../../core/guide/guide-stage"
import type GameState from "../../../../rooms/states/game-state"
import {
  FlowerPots,
  Transfer,
  type IPokemon,
  type IPokemonEntity
} from "../../../../types"
import { DungeonMusic } from "../../../../types/enum/Dungeon"
import {
  type GameMode,
  GamePhaseState,
  Orientation,
  PokemonActionState,
  Stat,
  Team
} from "../../../../types/enum/Game"
import { Awakening } from "../../../../types/enum/Awakening"
import { Item } from "../../../../types/enum/Item"
import { Pkm, PkmByIndex } from "../../../../types/enum/Pokemon"
import { SpecialGameRule } from "../../../../types/enum/SpecialGameRule"
import { Synergy } from "../../../../types/enum/Synergy"
import { TownEncounters } from "../../../../types/enum/TownEncounter"
import { Weather } from "../../../../types/enum/Weather"
import { isTestLab } from "../../../../types/test-lab"
import type { MirrorUnit } from "../../../../types/mirror-world"
import type { NonFunctionPropNames } from "../../../../types/HelperTypes"
import {
  getBenchSize,
  isOnBench,
  isOnBenchOutsideTideGuardianSlot,
  isTideGuardianSlot,
  isTideGuardianSlotUnlocked
} from "../../../../utils/board"
import { logger } from "../../../../utils/logger"
import { clamp } from "../../../../utils/number"
import {
  getPaintSplashTexture,
  PAINT_SPLASH_ALPHA,
  PAINT_SPLASH_SCALE
} from "./paint-splash"
import { pickRandomIn, randomBetween } from "../../../../utils/random"
import { schemaValues } from "../../../../utils/schemas"
import { GamePokemonDetailDOMWrapper } from "../../pages/component/game/game-pokemon-detail"
import { getGameContainer } from "../../pages/game"
import { fadeToMusic, playMusic, preloadMusic } from "../../pages/utils/audio"
import {
  transformBoardCoordinates,
  transformEntityCoordinates
} from "../../pages/utils/utils"
import {
  Blessing,
  NOT_THE_BEES_MAX_COMBEES,
  REVEILLE_BENCH_SLOTS,
  TREASURE_TRAIL_HIGHLIGHT_ALPHA,
  TREASURE_TRAIL_HIGHLIGHT_ANIM,
  TREASURE_TRAIL_HIGHLIGHT_SCALE
} from "../../../../types/enum/Blessing"
import { playSound, SOUNDS } from "../../pages/utils/audio"
import { preference } from "../../preferences"
import store from "../../stores"
import { refreshShopUI } from "../../stores/GameStore"
import {
  type default as AnimationManager,
  getSpriteTint
} from "../animation-manager"
import { PokemonAnimations } from "../components/pokemon-animations"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { displayBoost } from "./abilities-animations"
import { BerryTree } from "./berry-tree"
import { GameDialog } from "./game-dialog"
import {
  getFormBeforeMegaEvolution,
  lookOf,
  type OriginalLook
} from "./mega-evolution-animation"
import MirrorWorldScene, {
  applyReflectionLook,
  REFLECTION_EMERGE_MS,
  REFLECTION_INTERVAL_MS,
  REFLECTIONS_START_MS
} from "./mirror-world-scene"
import PokemonSprite, { getAwakeningSegments } from "./pokemon"
import PokemonAvatar from "./pokemon-avatar"
import PokemonSpecial from "./pokemon-special"
import { Portal } from "./portal"
import TideGuardianSignPopup, {
  type TideGuardianCandidate
} from "./tide-guardian-sign-popup"
import {
  addTideGuardianSpot,
  TIDE_GUARDIAN_INFO_TEXTURE
} from "./tide-guardian-spot"

export enum BoardMode {
  PICK = "pick",
  BATTLE = "battle",
  TOWN = "town",
  VICTORY = "victory"
}

export const SPECIAL_NPC_X = 1512
export const SPECIAL_NPC_Y = 396 - 48 * 1.4

const VICTORY_MUSIC_FADE_OUT_MS = 1200
const VICTORY_MUSIC_FADE_IN_MS = 3000
const VICTORY_MUSIC_VOLUME_SCALE = 0.6
const VICTORY_SCENE_FADE_OUT_MS = 700
const VICTORY_SCENE_FADE_IN_MS = 1000

export type VictoryScene = {
  // draws the scene in the town and returns how to remove it
  show: (scene: GameScene) => () => void
  // the Daily Duel brings its new top 3 onto the podium in place of the old
  replacesTownPodium: boolean
}

/* The scene is 1950x1000 and scaled to FIT, so these are world coordinates. The
   readable middle of it: clear of the left sidebar and the item column, of the
   Effects and Battle Stats panels, of the lesson card docked under the stage
   bar, and of the shop along the bottom. */
const GUIDE_MESSAGE_MAX_WIDTH = 520
const LONE_BOSS_STEP_DURATION = 350
const SCRIBBLE_BLOCKED_TINT = 0xff4444
const TIDE_GUARDIAN_SIGN_POPUP_GAP = 12
const TIDE_GUARDIAN_SIGN_POPUP_LIFT_TILES = 3
const TIDE_GUARDIAN_SIGN_POPUP_MIN_TOP = 160
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
const SECRET_BAZAAR_MUSIC_FADE_OUT_MS = 400
const SECRET_BAZAAR_MUSIC_FADE_IN_MS = 900
const GUIDE_MESSAGE_AREA = {
  left: 540,
  right: 1740,
  top: 470,
  bottom: 830
}

type RemovedLook = OriginalLook & { name: Pkm; at: number }

const OUTGOING_FORM_MAX_DISTANCE = 40
const REMOVED_LOOK_MAX_AGE_MS = 500

export default class BoardManager {
  pokemons: Map<string, PokemonSprite>
  uid: string
  scene: GameScene
  state: GameState
  player: Player
  gameMode: GameMode
  mode: BoardMode
  animationManager: AnimationManager
  shatteredIds = new Set<string>()
  // a form change removes the old sprite right before adding the new one, so
  // its look is kept per cell for the Mega animation to fade it out; a duo
  // swaps two cells in the same patch
  removedLooks = new Map<string, RemovedLook>()
  // a re-render later in the same stage, such as a spectate switch, shows the
  // PvE Megas already evolved instead of walking them in again
  pveMegaEvolutionStage = -1
  // waits between the two middle columns until the fight phase
  loneBoss: { id: string; cellWorldX: number } | null = null
  playerAvatar: PokemonAvatar | null
  opponentAvatar: PokemonAvatar | null
  scoutingAvatars: PokemonAvatar[] = []
  pveChestGroup: Phaser.GameObjects.Group | null
  pveChest: Phaser.GameObjects.Sprite | null
  lightX: number
  lightY: number
  lightCell: Phaser.GameObjects.Sprite | null
  treasureTrailCell: Phaser.GameObjects.Sprite | null = null
  scribbleCells: Phaser.GameObjects.Sprite[] = []
  scribblePaintingType: ScribbleShapeType | null = null
  scribblePaintingOrigin: { x: number; y: number } | null = null
  scribblePaintingGhost: Phaser.GameObjects.Sprite[] = []
  pondCells: Phaser.GameObjects.Sprite[] = []
  reveilleSlotMarks: Phaser.GameObjects.Image[] = []
  pondCellIndices: number[] = []
  pondSplashTimer: Phaser.Time.TimerEvent | null = null
  waterTierRendered = -1
  scribbleLabels: GameDialog[] = []
  berryTrees: BerryTree[] = []
  guideMessage: GameObjects.Text | null = null
  flowerPots: Phaser.GameObjects.Sprite[] = []
  flowerPokemonsInPots: PokemonSprite[] = []
  mulchAmountText: Phaser.GameObjects.Text | null = null
  mulchIcon: Phaser.GameObjects.Image | null = null
  flowerPotStarsText: Phaser.GameObjects.Text | null = null
  groundHoles: Phaser.GameObjects.Sprite[]
  trainingBag: Phaser.GameObjects.Sprite | null = null
  trainingRack: Phaser.GameObjects.Sprite | null = null
  isTrainingBagSwinging = false
  trainingBagShown: { playerId: string; stat: Stat } | null = null
  tideGuardianSpot: Phaser.GameObjects.Image[] = []
  tideGuardianSignPopup: TideGuardianSignPopup | null = null
  tideGuardianStateShown: { playerId: string; state: string } | null = null
  lockedTideGuardian: {
    sprite: PokemonSprite
    grayscale: Phaser.Filters.ColorMatrix | undefined
    wasDraggable: boolean
  } | null = null
  portal: Portal | undefined
  removeVictoryScene: (() => void) | null = null
  smeargle: PokemonSprite | null = null
  specialGameRule: SpecialGameRule | null = null
  boardReconciliationTimers: Phaser.Time.TimerEvent[] = []
  mirrorWorldScene: MirrorWorldScene | null = null
  reflectionTimers: Phaser.Time.TimerEvent[] = []
  reflectionsSettleAt = 0

  constructor(
    scene: GameScene,
    player: Player,
    animationManager: AnimationManager,
    uid: string,
    state: GameState
  ) {
    this.pokemons = new Map<string, PokemonSprite>()
    this.uid = uid
    this.scene = scene
    this.state = state
    this.player = player
    this.mode = BoardMode.PICK
    this.animationManager = animationManager
    this.lightX = state.lightX
    this.lightY = state.lightY
    this.gameMode = state.gameMode
    this.specialGameRule = state.specialGameRule
    this.playerAvatar = null
    this.opponentAvatar = null
    this.lightCell = null
    this.pveChest = null
    this.pveChestGroup = null
    this.groundHoles = []
    this.berryTrees = []
    this.flowerPots = []
    this.flowerPokemonsInPots = []

    if (state.phase == GamePhaseState.FIGHT) {
      this.renderBoard(false)
      this.battleMode(false)
    } else if (state.phase === GamePhaseState.TOWN) {
      this.renderBoard(false)
      this.minigameMode()
    } else {
      this.pickMode(false)
    }
  }

  victoryAnimation(winnerId: string) {
    //logger.debug({ winnerId, playerId: this.player.id, opponentId: this.opponentAvatar?.playerId })

    /* an avatar the player walked away would otherwise slide through its
       reaction, and the walk ending would then cancel it. It keeps facing
       wherever it was last sent */
    if (this.playerAvatar) {
      this.scene.tweens.killTweensOf(this.playerAvatar)
      this.playerAvatar.sprite.anims.timeScale = 1
    }

    /* the corner pair is hidden mid fight, so the reaction has to play on the
       avatars actually walking the battle map */
    const opponentId = this.opponentAvatar?.playerId
    const loserId =
      winnerId === this.player.id
        ? opponentId
        : winnerId === opponentId
          ? this.player.id
          : undefined
    if (loserId) {
      this.scene.playerAvatars?.reaction(
        winnerId,
        PokemonActionState.HOP
      )
      this.scene.playerAvatars?.reaction(
        loserId,
        PokemonActionState.HURT
      )
    }

    if (winnerId === this.player.id) {
      this.mirrorWorldScene?.leave()
      if (this.playerAvatar) {
        /* remembered, not just played, so the avatar keeps hopping while the
           player walks it around */
        this.playerAvatar.action = PokemonActionState.HOP
        this.animationManager.animatePokemon(
          this.playerAvatar,
          PokemonActionState.HOP,
          false
        )
      }
      if (this.opponentAvatar) {
        this.animationManager.animatePokemon(
          this.opponentAvatar,
          PokemonActionState.HURT,
          false
        )
      }
      if (this.pveChest && this.pveChestGroup) {
        const rewards = [
          ...schemaValues(this.player.pveRewards),
          ...schemaValues(this.player.pveRewardsPropositions),
          // SIX_PACK: also glitter out the paired components for each proposition
          ...schemaValues(this.player.pveRewardsPropositions2)
        ]
        this.openChest(this.pveChestGroup, this.pveChest, rewards)
      }
    } else if (winnerId === this.opponentAvatar?.playerId) {
      this.animationManager.animatePokemon(
        this.opponentAvatar,
        PokemonActionState.HOP,
        false
      )
      this.playerAvatar &&
        this.animationManager.animatePokemon(
          this.playerAvatar,
          PokemonActionState.HURT,
          false
        )
    } else {
      this.playerAvatar &&
        this.animationManager.animatePokemon(
          this.playerAvatar,
          PokemonActionState.IDLE,
          false
        )
      if (this.opponentAvatar) {
        this.animationManager.animatePokemon(
          this.opponentAvatar,
          PokemonActionState.IDLE,
          false
        )
      }
    }
  }

  addPokemonSprite(pokemon: IPokemon): PokemonSprite {
    if (this.pokemons.has(pokemon.id)) {
      return this.pokemons.get(pokemon.id)!
    }
    const coordinates = transformBoardCoordinates(
      pokemon.positionX,
      pokemon.positionY
    )
    const pokemonUI = new PokemonSprite(
      this.scene,
      coordinates[0],
      coordinates[1],
      pokemon,
      this.player.id,
      false,
      false
    )

    pokemonUI.once("loaded", () => {
      if (pokemonUI.isMegaEvolving) {
        if (pokemon.awakening !== Awakening.NONE) {
          this.shatteredIds.add(pokemon.id)
        }
      } else if (pokemon.awakeningRock !== "") {
        pokemonUI.crystalliseAnimation()
      } else if (
        pokemon.awakening !== Awakening.NONE &&
        !this.shatteredIds.has(pokemon.id)
      ) {
        pokemonUI.crystalliseShatterAnimation()
        this.shatteredIds.add(pokemon.id)
      }
    })

    this.animationManager.animatePokemon(pokemonUI, pokemon.action, false)
    if (pokemon.action === PokemonActionState.EXPLORING) {
      pokemonUI.orientation = Orientation.DOWN
      this.animationManager.animatePokemon(
        pokemonUI,
        PokemonActionState.EXPLORING,
        false,
        true // loop the walk while away
      )
      pokemonUI.setAlpha(
        isTideGuardianSlot(pokemon.positionX, pokemon.positionY) ? 0 : 0.3
      )
      pokemonUI.draggable = false
    }
    if (pokemon.action === PokemonActionState.DIGGING) {
      pokemonUI.setAlpha(0.3)
      pokemonUI.draggable = false
    }
    this.pokemons.get(pokemonUI.id)?.destroy()
    this.pokemons.set(pokemonUI.id, pokemonUI)
    this.refreshShinySafeguardMarks()
    if (isTideGuardianSlot(pokemon.positionX, pokemon.positionY)) {
      this.applyTideGuardianLock()
    }

    return pokemonUI
  }

  refreshShinySafeguardMarks() {
    this.refreshReveilleSlots()
    if (this.mode !== BoardMode.PICK) return
    const hasShinySafeguard = this.state.blessingsByPlayerId
      .get(this.player.id)
      ?.blessings.includes(Blessing.SHINY_SAFEGUARD)
    this.pokemons.forEach((pokemonSprite) => {
      if (hasShinySafeguard && pokemonSprite.positionY === 3) {
        pokemonSprite.addShinySafeguardMark()
      } else {
        pokemonSprite.removeShinySafeguardMark()
      }
    })
  }

  // bench slot tatoo
  refreshReveilleSlots() {
    this.reveilleSlotMarks.forEach((mark) => mark.destroy())
    this.reveilleSlotMarks = []
    const blessings = this.state.blessingsByPlayerId.get(this.player.id)
      ?.blessings
    if (!blessings?.includes(Blessing.REVEILLE)) return
    const benchSize = getBenchSize(blessings)
    for (let x = benchSize - REVEILLE_BENCH_SLOTS; x < benchSize; x++) {
      const [markX, markY] = transformBoardCoordinates(x, 0)
      this.reveilleSlotMarks.push(
        this.scene.add
          .image(markX, markY, "reveille-mark")
          .setScale(1.5)
          .setAlpha(0.4)
          .setTint(0x000000)
          .setTintMode(Phaser.TintModes.FILL)
          .setDepth(DEPTH.LIGHT_CELL)
      )
    }
  }

  removePokemon(pokemonToRemove: IPokemon) {
    const pokemonUI = this.pokemons.get(pokemonToRemove.id)
    if (pokemonUI) {
      const { positionX: x, positionY: y } = pokemonToRemove
      this.removedLooks.set(`${x},${y}`, {
        ...lookOf(pokemonUI.sprite),
        name: pokemonToRemove.name,
        at: this.scene.time.now
      })
      pokemonUI.destroy()
    }
    this.pokemons.delete(pokemonToRemove.id)
  }

  // a form swap can reach the client as "add the new form" before "remove
  // the old one", so the old sprite may still stand where the new one lands.
  // When the removal came first, its look was saved under the cell it held
  // before the bench move, since that move never reached the client
  lookOfOutgoingForm(
    pokemon: IPokemon,
    outgoingNames: Pkm[]
  ): RemovedLook | null {
    for (const [cell, look] of this.removedLooks) {
      const isRecent = this.scene.time.now - look.at <= REMOVED_LOOK_MAX_AGE_MS
      if (isRecent && outgoingNames.includes(look.name)) {
        this.removedLooks.delete(cell)
        return look
      }
    }
    const [cellX, cellY] = transformBoardCoordinates(
      pokemon.positionX,
      pokemon.positionY
    )
    let closest: PokemonSprite | null = null
    let closestDistance = OUTGOING_FORM_MAX_DISTANCE
    this.pokemons.forEach((pokemonSprite) => {
      if (pokemonSprite.id === pokemon.id) return
      if (!outgoingNames.includes(pokemonSprite.name as Pkm)) return
      const distance = Math.hypot(
        pokemonSprite.x - cellX,
        pokemonSprite.y - cellY
      )
      if (distance < closestDistance) {
        closest = pokemonSprite
        closestDistance = distance
      }
    })
    const outgoing = closest as PokemonSprite | null
    if (!outgoing?.sprite) return null
    return {
      ...lookOf(outgoing.sprite),
      name: outgoing.name as Pkm,
      at: this.scene.time.now
    }
  }

  takeRemovedLook(x: number, y: number): RemovedLook | null {
    const look = this.removedLooks.get(`${x},${y}`)
    this.removedLooks.delete(`${x},${y}`)
    if (!look || this.scene.time.now - look.at > REMOVED_LOOK_MAX_AGE_MS) {
      return null
    }
    return look
  }

  clearBoard() {
    this.cancelBoardReconciliation()
    this.reflectionTimers.forEach((timer) => timer.remove())
    this.reflectionTimers = []
    this.reflectionsSettleAt = 0
    this.pokemons.forEach((pokemon) => {
      this.scene.tweens.killTweensOf(pokemon)
      pokemon.destroy()
    })
    this.pokemons.clear()
  }

  cancelBoardReconciliation() {
    this.boardReconciliationTimers.forEach((timer) => timer.remove())
    this.boardReconciliationTimers = []
  }

  /* sprites can come back from a fight detached from the scene or still waiting
     on their atlas, which leaves them invisible for the whole picking phase.
     Two passes on the scene clock, so they die with the scene rather than
     firing into a torn down board. */
  scheduleBoardReconciliation() {
    this.cancelBoardReconciliation()
    this.boardReconciliationTimers = [250, 1500].map((delay) =>
      this.scene.time.delayedCall(delay, () => {
        if (this.mode !== BoardMode.PICK) return
        this.player.board.forEach((pokemon) => {
          const pokemonSprite = this.pokemons.get(pokemon.id)
          // a new sprite would show the Mega before its reveal
          if (pokemonSprite?.scene && pokemonSprite.isMegaEvolving) return
          const textureMissing =
            this.scene.textures.exists(pokemon.index) === false
          if (!pokemonSprite?.scene || textureMissing) {
            if (pokemonSprite) this.removePokemon(pokemon)
            this.addPokemonSprite(pokemon)
            return
          }
          // repositioning the sprite under the cursor would cancel the drag
          const isBeingDragged = this.scene.pokemonDragged === pokemonSprite
          if (!isBeingDragged && !this.scene.tweens.isTweening(pokemonSprite)) {
            const coordinates = transformBoardCoordinates(
              pokemon.positionX,
              pokemon.positionY
            )
            pokemonSprite.setPosition(coordinates[0], coordinates[1])
            if (pokemonSprite.scaleX === 0 || pokemonSprite.scaleY === 0) {
              pokemonSprite.setScale(1)
            }
            if (
              pokemonSprite.alpha === 0 &&
              pokemon.action !== PokemonActionState.EXPLORING &&
              pokemon.action !== PokemonActionState.DIGGING
            ) {
              pokemonSprite.setAlpha(1)
            }
          }
          pokemonSprite.setActive(true).setVisible(true)
          pokemonSprite.sprite.setActive(true).setVisible(true)
          pokemonSprite.shadow?.setActive(true).setVisible(true)
          if (
            ["loading_pokeball", "0000", "__MISSING"].includes(
              pokemonSprite.sprite.texture.key
            )
          ) {
            pokemonSprite.sprite.setTexture(pokemon.index)
          }
        })
      })
    )
  }

  // a knocked out player keeps their board but is in no fight that draws it
  get hasFight() {
    return this.state.simulations.has(this.player.simulationId)
  }

  renderBoard(phaseJustChanged: boolean) {
    this.clearBoard()
    if (this.mode === BoardMode.VICTORY) return

    if (this.mode !== BoardMode.TOWN) {
      this.renderBerryTrees()
      this.renderFlowerPots()
      this.renderGroundHoles()
      this.renderTrainingBag()
      this.renderTideGuardianSpot()
    }

    if (this.mode === BoardMode.PICK) {
      this.showLightCell()
      this.showScribbleShapes()
      this.showTreasureTrailHighlight()
    }

    const isWholeBoardShown =
      this.mode === BoardMode.PICK ||
      (this.mode === BoardMode.BATTLE && !this.hasFight)
    this.player.board.forEach((pokemon) => {
      if (isWholeBoardShown || isOnBench(pokemon)) {
        this.addPokemonSprite(pokemon)
      }
    })

    if (this.specialGameRule != null) {
      if (this.smeargle) {
        this.smeargle.destroy()
        this.smeargle = null
      }
      this.addSmeargle(this.specialGameRule)
    }

    this.syncMirrorWorldScene(phaseJustChanged)
    const reflection = this.getReflection()
    if (reflection.length > 0) {
      if (this.mode === BoardMode.PICK) {
        this.addReflection(reflection, phaseJustChanged)
      }
      return
    }

    const pveStage = getPveStage(this.state, this.state.stageLevel)
    if (pveStage && this.mode === BoardMode.PICK) {
      const resolvedStage = resolvePveStage(
        pveStage,
        this.state.currentPveVariantIndex
      )
      const guardianStages = getGuildGuardianStages(
        resolvedStage,
        getGuildGuardianBounties(
          this.state,
          this.state.stageLevel,
          this.getPveTeamPlayerIds()
        )
      )
      const pveStages =
        guardianStages.length > 0 ? guardianStages : [resolvedStage]
      const isLoneBoss =
        pveStages.length === 1 && pveStages[0].board.length === 1
      this.loneBoss = null
      pveStages.forEach((stage, index) =>
        this.addPvePokemons(stage, phaseJustChanged, isLoneBoss, index)
      )
    }
  }

  syncMirrorWorldScene(phaseJustChanged: boolean) {
    const { hasMirrorWorld, stageLevel } = this.state
    const hasBoard =
      this.mode === BoardMode.PICK || this.mode === BoardMode.BATTLE
    if (hasMirrorWorld && hasBoard && stageLevel === MIRROR_WORLD_STAGE) {
      if (this.mirrorWorldScene?.isArrival) return
      this.mirrorWorldScene?.destroy()
      this.mirrorWorldScene = new MirrorWorldScene(this.scene)
      if (phaseJustChanged) this.mirrorWorldScene.arrive()
      else this.mirrorWorldScene.showArrived()
      return
    }
    this.mirrorWorldScene?.destroy()
    this.mirrorWorldScene = null
    if (
      hasMirrorWorld &&
      phaseJustChanged &&
      this.mode === BoardMode.PICK &&
      MirrorWorldShadowStages.includes(stageLevel)
    ) {
      this.mirrorWorldScene = new MirrorWorldScene(this.scene)
      this.mirrorWorldScene.playShadowOnly()
    }
  }

  getReflection(): MirrorUnit[] {
    const { hasMirrorWorld, stageLevel, shownReflectionByPlayerId } = this.state
    if (!hasMirrorWorld || stageLevel !== MIRROR_WORLD_STAGE) return []
    const reflection = shownReflectionByPlayerId.get(this.player.id)
    return reflection ? JSON.parse(reflection) : []
  }

  addReflection(units: MirrorUnit[], phaseJustChanged: boolean) {
    const isEmerging = phaseJustChanged && !REDUCED_MOTION
    if (isEmerging && units.length > 0) {
      this.reflectionsSettleAt =
        this.scene.time.now +
        REFLECTIONS_START_MS +
        (units.length - 1) * REFLECTION_INTERVAL_MS +
        REFLECTION_EMERGE_MS
    }
    units.forEach((unit, i) => {
      if (!isEmerging) {
        this.addReflectionSprite(unit, i)
        return
      }
      this.reflectionTimers.push(
        this.scene.time.delayedCall(
          REFLECTIONS_START_MS + i * REFLECTION_INTERVAL_MS,
          () => this.pullOutReflection(unit, i)
        )
      )
    })
  }

  // reflections are pulled out of the player's units, who hold still
  areFieldedUnitsHeld(): boolean {
    return this.scene.time.now < this.reflectionsSettleAt
  }

  addReflectionSprite(unit: MirrorUnit, index: number) {
    const [x, y] = transformEntityCoordinates(unit.x, unit.y - 1, true)
    const id = `pve_${this.state.stageLevel}_${index}`
    const pokemon = PokemonFactory.createPokemonFromName(unit.name, {
      shiny: unit.shiny,
      emotion: unit.emotion
    })
    pokemon.maxHP = unit.hp
    unit.items.forEach((item) => pokemon.items.add(item))
    const sprite = new PokemonSprite(
      this.scene,
      x,
      y,
      pokemon,
      id,
      false,
      false
    )
    applyReflectionLook(sprite)
    sprite.setDepth(DEPTH.POKEMON)
    sprite.orientation = Orientation.DOWNLEFT
    this.pokemons.set(id, sprite)
    this.scene.animationManager?.animatePokemon(
      sprite,
      PokemonActionState.IDLE,
      false
    )
    return sprite
  }

  pullOutReflection(unit: MirrorUnit, index: number) {
    const sprite = this.addReflectionSprite(unit, index)
    const { x, y } = sprite
    const [fromX, fromY] = transformBoardCoordinates(unit.x, unit.y)
    sprite.setPosition(fromX, fromY).setAlpha(0.4)
    this.scene.tweens.add({
      targets: sprite,
      x,
      y,
      alpha: 1,
      duration: REFLECTION_EMERGE_MS,
      ease: "Sine.easeInOut"
    })
  }

  // a Double Up team meets both partners' guardians in one fight
  getPveTeamPlayerIds(): string[] {
    const teamId = this.player.doubleUpTeamId
    if (!teamId) return [this.player.id]
    return schemaValues(this.state.players)
      .filter((player) => player.alive && player.doubleUpTeamId === teamId)
      .map((player) => player.id)
  }

  showLightCell() {
    this.hideLightCell()
    const lightTier = getSynergyTier(this.player.synergies, Synergy.LIGHT)
    if (lightTier > 0) {
      const coordinates = transformBoardCoordinates(this.lightX, this.lightY)
      this.lightCell = this.scene.add.sprite(
        coordinates[0],
        coordinates[1],
        "abilities",
        "LIGHT_CELL/000.png"
      )
      this.lightCell.setDepth(DEPTH.LIGHT_CELL)
      this.lightCell.setScale(2, 2)
      this.lightCell.anims.play("LIGHT_CELL")
    }
  }

  hideLightCell() {
    this.lightCell?.destroy()
    this.lightCell = null
  }

  /* TREASURE_TRAIL marks the tile hiding the next buried item, drawn smaller
     and dimmer than a Light cell so the two never read as the same thing */
  showTreasureTrailHighlight() {
    this.hideTreasureTrailHighlight()
    const index = this.scene.room?.state.blessingsByPlayerId.get(this.player.id)
      ?.treasureTrailHighlight
    if (index == null || index < 0) return
    const coordinates = transformBoardCoordinates(
      index % BOARD_WIDTH,
      Math.floor(index / BOARD_WIDTH) + 1
    )
    this.treasureTrailCell = this.scene.add.sprite(
      coordinates[0],
      coordinates[1],
      "abilities",
      `${TREASURE_TRAIL_HIGHLIGHT_ANIM}/000.png`
    )
    this.treasureTrailCell.setDepth(DEPTH.LIGHT_CELL)
    this.treasureTrailCell.setScale(
      TREASURE_TRAIL_HIGHLIGHT_SCALE,
      TREASURE_TRAIL_HIGHLIGHT_SCALE
    )
    this.treasureTrailCell.setAlpha(TREASURE_TRAIL_HIGHLIGHT_ALPHA)
    // only LIGHT_CELL declares repeat in the atlas, so the loop is set here
    this.treasureTrailCell.anims.play({
      key: TREASURE_TRAIL_HIGHLIGHT_ANIM,
      repeat: -1
    })
  }

  hideTreasureTrailHighlight() {
    this.treasureTrailCell?.destroy()
    this.treasureTrailCell = null
  }

  // ponds live on the blessing state, which is also where the client reads them
  getWaterPonds() {
    return [
      ...(this.state.blessingsByPlayerId?.get(this.player.id)?.waterPonds ?? [])
    ]
  }

  showScribbleShapes() {
    this.hideScribbleShapes()
    if (
      this.specialGameRule !== SpecialGameRule.LIGHT_SHOW &&
      this.getWaterPonds().length === 0
    )
      return
    this.pondCellIndices = []
    this.waterTierRendered = getSynergyTier(this.player.synergies, Synergy.WATER)
    const labelAnchors: {
      label: GameDialog
      dialog: string
      x: number
      y: number
    }[] = []

    /* always visible effect label above the cells, so that players don't need to
       open the Smeargle dialog to know what each shape or pond does */
    const addLabel = (
      cellCoordinates: [number, number][],
      dialog: string,
      tint: number
    ) => {
      const xs = cellCoordinates.map(([x]) => x)
      const topY = Math.min(...cellCoordinates.map(([, y]) => y))
      const label = new GameDialog({
        scene: this.scene,
        dialog,
        extraClass: "scribble-shape-label"
      })
      // tint the label border like the cells so they stay associated even when
      // the label had to be pushed away
      label.dom.style.borderColor = `#${tint.toString(16).padStart(6, "0")}`
      label.setAlpha(0)
      this.scene.add.existing(label)
      this.scene.tweens.add({
        targets: label,
        alpha: 1,
        duration: SCRIBBLE_LABEL_FADE_DURATION
      })
      labelAnchors.push({
        label,
        dialog,
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: topY - 72
      })
      this.scribbleLabels.push(label)
    }

    this.player.scribbleShapes.forEach((shape) => {
      const cellCoordinates = [...shape.cells].map((cell) => {
        const { x, y } = unpackBoardCell(cell)
        return transformBoardCoordinates(x, y)
      })
      shape.cells.forEach((cell, index) => {
        const [x, y] = cellCoordinates[index]
        this.scribbleCells.push(
          this.addPaintSplash(x, y, ScribbleShapeTint[shape.shapeType], cell)
        )
      })
      addLabel(
        cellCoordinates,
        t(`scribble_shape_effect.${shape.shapeType}`),
        ScribbleShapeTint[shape.shapeType]
      )
    })

    this.getWaterPonds().forEach((pond) => {
      const cells = [...pond.cells]
      this.pondCellIndices.push(...cells)
      const tileFrames = getWaterPondTileFrames(cells)
      const cellCoordinates = cells.map((cell): [number, number] => {
        const { x, y } = unpackBoardCell(cell)
        const [x1, y1] = transformBoardCoordinates(x, y)
        this.addPondCell(x1, y1, tileFrames.get(cell)!)
        return [x1, y1]
      })
      addLabel(
        cellCoordinates,
        t(`water_pond_effect.${pond.pondType}`, {
          value: getWaterPondValue(pond.pondType, this.waterTierRendered)
        }),
        WaterPondTint[pond.pondType]
      )
    })

    // push labels up while they would overlap another shape's label
    const layoutLabels = (
      getHalfWidth: (anchor: (typeof labelAnchors)[number]) => number
    ) => {
      const placed: { x: number; y: number; halfWidth: number }[] = []
      labelAnchors.forEach((anchor) => {
        const halfWidth = getHalfWidth(anchor)
        let y = anchor.y
        while (
          placed.some(
            (p) =>
              Math.abs(p.x - anchor.x) < p.halfWidth + halfWidth &&
              Math.abs(p.y - y) < 40
          )
        ) {
          y -= 44
        }
        placed.push({ x: anchor.x, y, halfWidth })
        anchor.label.setPosition(anchor.x, y)
      })
    }

    // first layout from an estimate, then refine with the real rendered
    // widths once the label DOM has been painted (stat keywords are replaced
    // with icons, so the estimate can be off)
    this.startPondSplashes()

    layoutLabels(({ dialog }) => dialog.length * 5 + 20)
    this.scene.time.delayedCall(100, () => {
      if (labelAnchors.some(({ label }) => !label.scene)) return // labels were destroyed in the meantime
      layoutLabels(
        ({ label, dialog }) =>
          (label.dom.offsetWidth || dialog.length * 10) / 2 + 8
      )
    })
  }

  /* a pond cell is the region's static water tile with its animated frames
     layered on top, the same composition the tilemap uses for real water */
  addPondCell(x: number, y: number, tileFrame: number) {
    const map = this.player.map
    if (map === "town") return
    const tilemap = this.scene.tilemaps.get(map)
    const animationsPaused = preference("disableAnimatedTilemap")

    tilemap?.tilesets
      .filter((tileset) => isWaterPondTileset(tileset.name))
      .forEach((tileset) => {
        const animation = isWaterPondAnimatedTileset(tileset.name)
          ? tileset.tiles?.find((tile) => tile.id === tileFrame)?.animation
          : undefined
        if (isWaterPondAnimatedTileset(tileset.name) && !animation) return

        const textureKey = getWaterPondTilesetKey(map, tileset.name)
        // a region travelled to mid game can still be loading its tileset
        if (this.scene.textures.exists(textureKey) === false) return

        const sprite = this.scene.add.sprite(x, y, textureKey, tileFrame)
        sprite.setDepth(DEPTH.LIGHT_CELL)
        // pond tiles are 24px and cover a whole 96px board cell
        sprite.setScale(4)
        this.pondCells.push(sprite)

        if (!animation) return
        const animationKey = `pond_${textureKey}_${tileFrame}`
        if (!this.scene.anims.exists(animationKey)) {
          this.scene.anims.create({
            key: animationKey,
            frames: animation.map((frame) => ({
              key: textureKey,
              frame: frame.tileid
            })),
            duration: animation.reduce((sum, f) => sum + f.duration, 0),
            repeat: -1
          })
        }
        sprite.anims.play(animationKey)
        if (animationsPaused) sprite.anims.pause()
      })
  }

  /* a splash every so often under whichever pokemon is wading, picked fresh each
     time so it follows units as they are dragged in and out of the water */
  startPondSplashes() {
    this.pondSplashTimer?.remove()
    this.pondSplashTimer = null
    if (this.pondCellIndices.length === 0) return
    this.pondSplashTimer = this.scene.time.addEvent({
      delay: POND_SPLASH_INTERVAL,
      loop: true,
      callback: () => this.playPondSplash()
    })
  }

  /* the labels show a value scaled by the Water tier, so they go stale whenever
     it changes. Only a tier change redraws, otherwise every unit moved on the
     board would restart the water animation */
  refreshPondsOnWaterTierChange() {
    if (this.mode !== BoardMode.PICK || this.pondCellIndices.length === 0) return
    const waterTier = getSynergyTier(this.player.synergies, Synergy.WATER)
    if (waterTier === this.waterTierRendered) return
    // claimed before the tween so a second synergy change cannot start a second one
    this.waterTierRendered = waterTier
    if (this.scribbleLabels.length === 0) return this.showScribbleShapes()

    this.scene.tweens.add({
      targets: this.scribbleLabels,
      alpha: 0,
      duration: SCRIBBLE_LABEL_FADE_DURATION,
      onComplete: () => this.showScribbleShapes()
    })
  }

  playPondSplash() {
    const wading = schemaValues(this.player.board).filter((pokemon) =>
      this.pondCellIndices.includes(
        packBoardCell(pokemon.positionX, pokemon.positionY)
      )
    )
    if (wading.length === 0) return
    const pokemon = pickRandomIn(wading)
    this.playPondSplashAt(pokemon.positionX, pokemon.positionY)
  }

  // dropping a pokemon in the water splashes straight away, as drop feedback
  playPondSplashAt(boardX: number, boardY: number) {
    if (preference("disableAnimatedTilemap")) return
    if (this.pondCellIndices.includes(packBoardCell(boardX, boardY)) === false)
      return

    const [x, y] = transformBoardCoordinates(boardX, boardY)
    const splash = this.scene.add.sprite(
      x,
      y + POND_SPLASH_Y_OFFSET,
      "abilities",
      "WAVE_SPLASH/000.png"
    )
    splash.setDepth(DEPTH.HIT_FX_BELOW_POKEMON)
    splash.setScale(2)
    splash.anims.play("WAVE_SPLASH")
    splash.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
      splash.destroy()
    )
  }

  setPondAnimationsPaused(paused: boolean) {
    this.pondCells.forEach((sprite) => {
      if (!sprite.anims.currentAnim) return
      paused ? sprite.anims.pause() : sprite.anims.resume()
    })
  }

  hideScribbleShapes() {
    this.scribbleCells.forEach((sprite) => sprite.destroy())
    this.scribbleCells = []
    this.scribbleLabels.forEach((label) => label.destroy())
    this.scribbleLabels = []
    this.pondCells.forEach((sprite) => sprite.destroy())
    this.pondCells = []
    this.pondCellIndices = []
    this.reveilleSlotMarks.forEach((mark) => mark.destroy())
    this.reveilleSlotMarks = []
    this.pondSplashTimer?.remove()
    this.pondSplashTimer = null
  }

  addPaintSplash(x: number, y: number, tint: number, cell: number) {
    return this.scene.add
      .sprite(x, y, getPaintSplashTexture(this.scene, tint, cell))
      .setScale(PAINT_SPLASH_SCALE)
      .setFlip(cell % 2 === 1, cell % 3 === 1)
      .setAlpha(PAINT_SPLASH_ALPHA)
      .setDepth(DEPTH.LIGHT_CELL)
  }

  startScribblePainting(shapeType: ScribbleShapeType) {
    if (this.mode !== BoardMode.PICK) return
    this.stopScribblePainting()
    this.scribblePaintingType = shapeType
    this.scene.dispatchEvent(SCRIBBLE_PAINTING_EVENT, shapeType)
    this.scene.input.on("pointermove", this.moveScribblePainting, this)
    this.scene.input.on("pointerdown", this.confirmScribblePainting, this)
    this.scene.input.keyboard?.on("keydown-ESC", this.stopScribblePainting, this)
    this.moveScribblePainting(this.scene.input.activePointer)
  }

  stopScribblePainting() {
    this.scene.input.off("pointermove", this.moveScribblePainting, this)
    this.scene.input.off("pointerdown", this.confirmScribblePainting, this)
    this.scene.input.keyboard?.off(
      "keydown-ESC",
      this.stopScribblePainting,
      this
    )
    this.scribblePaintingGhost.forEach((sprite) => sprite.destroy())
    this.scribblePaintingGhost = []
    if (this.scribblePaintingType !== null) {
      this.scene.dispatchEvent(SCRIBBLE_PAINTING_EVENT, null)
    }
    this.scribblePaintingType = null
    this.scribblePaintingOrigin = null
  }

  moveScribblePainting(pointer: Phaser.Input.Pointer) {
    const shapeType = this.scribblePaintingType
    if (!shapeType) return
    const { width, height } = getScribbleShapeSize(shapeType)
    const pointerX = (pointer.worldX - BOARD_X_START) / CELL_WIDTH
    const pointerY =
      (BOARD_Y_START + CELL_HEIGHT / 2 - pointer.worldY) / CELL_HEIGHT - 1
    const hoveredX = Math.round(pointerX)
    const hoveredY = Math.round(pointerY)
    this.scribblePaintingGhost.forEach((sprite) => sprite.destroy())
    this.scribblePaintingGhost = []
    this.scribblePaintingOrigin = null
    const isOverBoard =
      hoveredX >= 0 &&
      hoveredX < BOARD_WIDTH &&
      hoveredY >= 1 &&
      hoveredY < BOARD_SIDE_HEIGHT
    if (!isOverBoard) return
    // centered on the cursor, clamped so wide pieces still show at the edges
    const originX = clamp(
      Math.round(pointerX - (width - 1) / 2),
      0,
      BOARD_WIDTH - width
    )
    const originY = clamp(
      Math.round(pointerY - (height - 1) / 2),
      1,
      BOARD_SIDE_HEIGHT - height
    )
    const cells = getScribbleShapeCellsAt(shapeType, originX, originY)
    if (!cells) return

    const takenCells = new Set(
      [...this.player.scribbleShapes]
        .filter((shape) => shape.shapeType !== shapeType)
        .flatMap((shape) => [...shape.cells])
    )
    const fits = cells.every((cell) => !takenCells.has(cell))
    if (fits) this.scribblePaintingOrigin = { x: originX, y: originY }
    cells.forEach((cell) => {
      const { x, y } = unpackBoardCell(cell)
      const [px, py] = transformBoardCoordinates(x, y)
      const sprite = this.addPaintSplash(
        px,
        py,
        fits ? ScribbleShapeTint[shapeType] : SCRIBBLE_BLOCKED_TINT,
        cell
      )
        .setDepth(DEPTH.LIGHT_CELL + 1)
        .setAlpha(0.6)
      this.scribblePaintingGhost.push(sprite)
    })
  }

  confirmScribblePainting(pointer: Phaser.Input.Pointer) {
    if (pointer.rightButtonDown()) {
      this.stopScribblePainting()
      return
    }
    const shapeType = this.scribblePaintingType
    const origin = this.scribblePaintingOrigin
    if (!shapeType || !origin) return
    this.scene.room?.send(Transfer.SET_SCRIBBLE_PAINTING, {
      shapeType,
      ...origin
    })
    this.stopScribblePainting()
  }

  refreshScribbleShapes() {
    if (this.mode !== BoardMode.PICK) return
    this.showScribbleShapes()
    if (this.specialGameRule != null) {
      this.smeargle?.destroy()
      this.smeargle = null
      this.addSmeargle(this.specialGameRule)
    }
  }

  renderBerryTrees() {
    this.berryTrees.forEach((tree) => tree.destroy())
    this.berryTrees = []
    const grassTier = getSynergyTier(this.player.synergies, Synergy.GRASS)
    const nbTreesPerTier = [0, 1, 2, 3, 3]
    const nbTrees = nbTreesPerTier[grassTier] ?? 0

    for (let i = 0; i < nbTrees; i++) {
      const tree = new BerryTree(
        this,
        BERRY_TREE_POSITIONS[i][0],
        BERRY_TREE_POSITIONS[i][1],
        i
      )
      this.berryTrees.push(tree)
    }
  }

  hideBerryTrees() {
    this.berryTrees.forEach((tree) => tree.destroy())
    this.berryTrees = []
  }

  getNbFlowerPots(): number {
    const floraTier = getSynergyTier(this.player.synergies, Synergy.FLORA)
    // tier 1 is Springtide, which grants no pot, so pots only start at tier 2
    const nbPotsPerTier = [0, 0, 1, 2, 3, 4]
    let nbPots = nbPotsPerTier[floraTier] ?? 0
    if (
      floraTier >= 5 &&
      this.player.flowerPots.every((p) => p.evolution === Pkm.DEFAULT)
    ) {
      nbPots = 5
    }
    return nbPots
  }

  renderFlowerPots() {
    this.hideFlowerPots()
    const nbPots = this.getNbFlowerPots()

    for (let i = 0; i < nbPots; i++) {
      const potSprite = this.scene.add.sprite(
        FLOWER_POTS_POSITIONS_BLUE[i][0],
        FLOWER_POTS_POSITIONS_BLUE[i][1],
        "flower_pots",
        FlowerPots[i] + ".png"
      )

      potSprite
        .setDepth(
          i % 2 ? DEPTH.INANIMATE_OBJECTS : DEPTH.INANIMATE_OBJECTS + 0.1
        )
        .setScale(2, 2)
        .setOrigin(0.5, 0.5)
        .setTint(
          getRegionTint(this.scene.mapName, preference("colorblindMode"))
        )
      const potPokemon = this.player.flowerPots[i]

      const simulation = this.scene?.room?.state.simulations.get(
        this.player.simulationId
      )
      const isOnBattle =
        this.mode === BoardMode.BATTLE &&
        simulation?.started &&
        schemaValues(simulation.blueDpsMeter).some(
          (p) => p.id === potPokemon.id
        )

      if (potPokemon && !isOnBattle) {
        const flowerInPot = new PokemonSprite(
          this.scene,
          FLOWER_POTS_POSITIONS_BLUE[i][0],
          FLOWER_POTS_POSITIONS_BLUE[i][1] - 24,
          potPokemon,
          this.player.id,
          false,
          false
        )
        this.animationManager.animatePokemon(
          flowerInPot,
          PokemonActionState.SLEEP,
          false,
          true
        )
        flowerInPot.draggable = false
        if (this.player.id === this.scene.uid) {
          flowerInPot.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
            if (pointer.leftButtonDown() && potPokemon.items.size > 0) {
              this.scene.room?.send(Transfer.REMOVE_FLOWER_POT_ITEMS, i)
            }
          })
        }
        this.flowerPokemonsInPots.push(flowerInPot)
        this.pokemons.set(flowerInPot.id, flowerInPot)
      }

      this.flowerPots.push(potSprite)
    }

    this.updateMulchCount()
  }

  updateMulchCount() {
    const nbPots = this.getNbFlowerPots()
    if (nbPots === 0) {
      this.mulchAmountText?.destroy()
      this.mulchAmountText = null
      this.mulchIcon?.destroy()
      this.mulchIcon = null
      this.flowerPotStarsText?.destroy()
      this.flowerPotStarsText = null
      return
    }

    const hasNotTheBees = this.scene.room?.state.blessingsByPlayerId
      .get(this.player.id)
      ?.blessings.includes(Blessing.NOT_THE_BEES)
    if (hasNotTheBees) {
      if (this.flowerPotStarsText === null) {
        this.flowerPotStarsText = this.displayText(348, 646, "").setOrigin(0, 0)
      }
      const nbStars = this.player.flowerPots
        .slice(0, nbPots)
        .reduce((acc, pot) => acc + pot.stars, 0)
      this.flowerPotStarsText.setText(
        `${Math.min(nbStars, NOT_THE_BEES_MAX_COMBEES)}★`
      )
    } else {
      this.flowerPotStarsText?.destroy()
      this.flowerPotStarsText = null
    }

    if (this.mulchAmountText === null) {
      this.mulchAmountText = this.displayText(348, 622, "").setOrigin(0, 0)
    }
    this.mulchAmountText.setText(`${this.player.mulch}/${this.player.mulchCap}`)
    if (this.mulchIcon === null) {
      const mulchCollected =
        this.player.items.filter((i) => i === Item.RICH_MULCH).length +
        this.player.flowerPots.reduce((acc, pot) => acc + pot.stars, 0) -
        8
      this.mulchIcon = this.scene.add.image(
        332,
        636,
        "item",
        `${mulchCollected >= 8 ? Item.AMAZE_MULCH : Item.RICH_MULCH}.png`
      )
      this.mulchIcon.setScale(0.25).setDepth(DEPTH.TEXT)
    }
  }

  hideFlowerPots() {
    this.flowerPots.forEach((pot) => pot.destroy())
    this.flowerPokemonsInPots.forEach((p) => {
      p.destroy()
      this.pokemons.delete(p.id)
    })
    this.flowerPots = []
    this.flowerPokemonsInPots = []
    if (this.mulchAmountText) {
      this.mulchAmountText.destroy()
      this.mulchAmountText = null
    }
    if (this.mulchIcon) {
      this.mulchIcon?.destroy()
      this.mulchIcon = null
    }
  }

  /* computed rather than read off pondCellIndices because renderBoard draws the
     holes before the ponds */
  getPondCells(): number[] {
    return this.getWaterPonds().flatMap((pond) => [...pond.cells])
  }

  renderGroundHoles() {
    this.groundHoles.forEach((hole) => hole.destroy())
    this.groundHoles = []
    // the holes also redraw whenever they change, which can land after the
    // board has already turned into the victory scene or the town
    if (this.mode === BoardMode.VICTORY || this.mode === BoardMode.TOWN) return
    const pondCells = this.getPondCells()
    for (let row = 0; row < BOARD_HEIGHT / 2; row++) {
      for (let col = 0; col < BOARD_WIDTH; col++) {
        let trenchWidth = 0
        const index = col + row * BOARD_WIDTH
        while (
          col + trenchWidth < BOARD_WIDTH &&
          this.player.groundHoles[index + trenchWidth] === 5 &&
          // a trench stops at the water rather than being drawn across it
          pondCells.includes(packBoardCell(col + trenchWidth, row + 1)) ===
            false
        ) {
          trenchWidth++
        }
        if (trenchWidth >= 2) {
          // trench
          const [x, y] = transformBoardCoordinates(col, row + 1)
          const trench = this.scene.add
            .sprite(x - 44, y + 10, "ground_holes", `trench${trenchWidth}.png`)
            .setOrigin(0, 0.5)
            .setScale(2)
            .setAlpha(0.9)
            .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
            .setTint(
              getRegionTint(this.scene.mapName, preference("colorblindMode"))
            )
          this.groundHoles.push(trench)
          col += trenchWidth - 1
        } else {
          // single hole
          const hole = this.player.groundHoles[index]
          if (
            hole > 0 &&
            pondCells.includes(packBoardCell(col, row + 1)) === false
          ) {
            const [x, y] = transformBoardCoordinates(col, row + 1)
            const groundHole = this.scene.add
              .sprite(x, y + 10, "ground_holes", `hole${hole}.png`)
              .setScale(2)
              .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
              .setTint(
                getRegionTint(this.scene.mapName, preference("colorblindMode"))
              )
            this.groundHoles.push(groundHole)
          }
        }
      }
    }
    for (let col = 0; col < this.getBenchCapacity(); col++) {
      const hole = this.player.groundHoles[BENCH_GROUND_HOLES_OFFSET + col]
      if (hole > 0) {
        const [x, y] = transformBoardCoordinates(col, 0)
        const groundHole = this.scene.add
          .sprite(x, y + 10, "ground_holes", `hole${hole}.png`)
          .setScale(2)
          .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
          .setTint(
            getRegionTint(this.scene.mapName, preference("colorblindMode"))
          )
        this.groundHoles.push(groundHole)
      }
    }
  }

  hideGroundHoles() {
    this.groundHoles.forEach((hole) => hole.destroy())
    this.groundHoles = []
  }

  hideTrainingBag() {
    this.trainingRack?.destroy()
    this.trainingBag?.destroy()
    this.trainingRack = null
    this.trainingBag = null
    this.isTrainingBagSwinging = false
  }

  renderTrainingBag() {
    const wasTraining = this.isTrainingBagSwinging
    this.hideTrainingBag()
    const fightingTier = getSynergyTier(this.player.synergies, Synergy.FIGHTING)
    const hasMuscleBandBlessing = this.state.blessingsByPlayerId
      .get(this.player.id)
      ?.blessings.includes(Blessing.MUSCLE_BAND_BLESSING)
    if (fightingTier >= 4 || hasMuscleBandBlessing) {
      const stat =
        this.state.trainingBagStatByPlayerId.get(this.player.id) ?? Stat.ATK
      const trainsAbilityPower = stat === Stat.AP
      this.trainingRack = (
        trainsAbilityPower
          ? this.scene.add.sprite(605, 775, "training_rack_blue")
          : this.scene.add.sprite(605, 775, "training_bag", "rack.png")
      )
        .setScale(1.5)
        .setDepth(DEPTH.INANIMATE_OBJECTS)
      this.trainingBag = (
        trainsAbilityPower
          ? this.scene.add.sprite(621, 750, "training_bag_blue")
          : this.scene.add.sprite(621, 750, "training_bag", "bag.png")
      )
        .setScale(1.5)
        .setOrigin(35 / 48, 19 / 72)
        .setDepth(DEPTH.INANIMATE_OBJECTS + 0.1)
      if (this.player.id === this.scene.uid) {
        this.trainingBag
          .setInteractive()
          .on("pointerdown", (pointer: Phaser.Input.Pointer) => {
            if (pointer.leftButtonDown() && this.mode === BoardMode.PICK) {
              this.scene.room?.send(Transfer.SWITCH_TRAINING_BAG)
            }
          })
      }
      const shownBefore = this.trainingBagShown
      this.trainingBagShown = { playerId: this.player.id, stat }
      if (wasTraining && this.mode === BoardMode.BATTLE) {
        this.animateTrainingBag()
      } else if (
        shownBefore?.playerId === this.player.id &&
        shownBefore.stat !== stat
      ) {
        this.punchTrainingBag()
        this.popTrainingBagStat(stat)
      }
    }
  }

  hideTideGuardianSpot() {
    this.tideGuardianSpot.forEach((piece) => piece.destroy())
    this.tideGuardianSpot = []
    this.tideGuardianSignPopup?.destroy()
    this.tideGuardianSignPopup = null
  }

  getTideGuardian() {
    return schemaValues(this.player.board).find((pokemon) =>
      isTideGuardianSlot(pokemon.positionX, pokemon.positionY)
    )
  }

  // below Aquatic (8) the server refuses to move or sell the guardian, so it
  // is greyed like the island and ignores the pointer
  applyTideGuardianLock() {
    const guardian = this.getTideGuardian()
    const sprite = guardian ? this.pokemons.get(guardian.id) : undefined
    const shouldLock =
      sprite !== undefined && !isTideGuardianSlotUnlocked(this.player.synergies)
    if (
      this.lockedTideGuardian &&
      (this.lockedTideGuardian.sprite !== sprite || !shouldLock)
    ) {
      const { sprite: lockedSprite, grayscale, wasDraggable } =
        this.lockedTideGuardian
      if (lockedSprite.scene) {
        if (grayscale) lockedSprite.sprite.filters?.internal.remove(grayscale)
        lockedSprite.setAlpha(1)
        lockedSprite.setInteractive()
        lockedSprite.draggable = wasDraggable
      }
      this.lockedTideGuardian = null
    }
    if (!sprite || !shouldLock || this.lockedTideGuardian) return
    // on the inner sprite: a filter renders inside its object's bounds, and the
    // unit's container is smaller than its sprite, which cut the sprite off
    const grayscale =
      this.scene.game.renderer.type === Phaser.WEBGL
        ? sprite.sprite.enableFilters().filters?.internal.addColorMatrix()
        : undefined
    grayscale?.colorMatrix.grayscale(1)
    this.lockedTideGuardian = {
      sprite,
      grayscale,
      wasDraggable: sprite.draggable
    }
    sprite.setAlpha(0.6)
    sprite.draggable = false
    sprite.disableInteractive()
  }

  renderTideGuardianSpot() {
    const wasPopupOpen = this.tideGuardianSignPopup?.visible === true
    this.hideTideGuardianSpot()
    this.applyTideGuardianLock()
    const isUnlocked = isTideGuardianSlotUnlocked(this.player.synergies)
    const reachedBefore = getGameContainer()
      .playersWhoReachedTideGuardian.has(this.player.id)
    // a reload forgets who reached Aquatic (8), but a guardian still sitting
    // in the slot proves it
    const guardian = this.getTideGuardian()
    const shownState = `${isUnlocked}:${guardian?.id ?? ""}`
    const previousState =
      this.tideGuardianStateShown?.playerId === this.player.id
        ? this.tideGuardianStateShown.state
        : null
    this.tideGuardianStateShown = { playerId: this.player.id, state: shownState }
    if (!isUnlocked && !reachedBefore && !guardian) return
    this.tideGuardianSpot = addTideGuardianSpot(
      this.scene,
      !isUnlocked,
      getRegionTint(this.scene.mapName, preference("colorblindMode"))
    )
    const sign = this.tideGuardianSpot.find(
      (piece) => piece.texture.key === TIDE_GUARDIAN_INFO_TEXTURE
    )
    // below Aquatic (8) the whole island is inert
    if (!sign || !isUnlocked) return
    this.setupTideGuardianSign(sign)
    const hasGuardianChanged =
      previousState !== null && previousState !== shownState
    if (hasGuardianChanged) this.swingTideGuardianSign(sign)
    // it opens on its own for a new guardian, never for an emptied chair
    if ((hasGuardianChanged && guardian) || wasPopupOpen) {
      this.openTideGuardianSignPopup(guardian)
    }
  }

  setupTideGuardianSign(sign: Phaser.GameObjects.Image) {
    let hoverBrightness: Phaser.Filters.ColorMatrix | undefined
    sign
      .setInteractive({ useHandCursor: true })
      .on(
        "pointerdown",
        (
          _pointer: Phaser.Input.Pointer,
          _x: number,
          _y: number,
          event: Phaser.Types.Input.EventData
        ) => {
          event.stopPropagation()
          if (this.tideGuardianSignPopup?.visible) {
            this.closeTideGuardianSignPopup()
          } else {
            this.swingTideGuardianSign(sign)
            this.openTideGuardianSignPopup(this.getTideGuardian())
          }
        }
      )
      .on("pointerover", () => {
        if (this.scene.game.renderer.type === Phaser.WEBGL) {
          hoverBrightness = sign
            .enableFilters()
            .filters?.internal.addColorMatrix()
          hoverBrightness?.colorMatrix.brightness(1.25, true)
        }
        if (preference("showDetailsOnHover")) {
          this.openTideGuardianSignPopup(this.getTideGuardian())
        }
      })
      .on("pointerout", () => {
        if (hoverBrightness) sign.filters?.internal.remove(hoverBrightness)
        hoverBrightness = undefined
        if (preference("showDetailsOnHover")) this.closeTideGuardianSignPopup()
      })
  }

  swingTideGuardianSign(sign: Phaser.GameObjects.Image) {
    if (REDUCED_MOTION) return
    this.scene.tweens.killTweensOf(sign)
    sign.setAngle(0)
    this.scene.tweens.chain({
      targets: sign,
      tweens: [10, -8, 5, -2, 0].map((angle, swing) => ({
        angle,
        duration: 140 + swing * 20,
        ease: "Sine.easeInOut"
      }))
    })
  }

  openTideGuardianSignPopup(guardian: TideGuardianCandidate | undefined) {
    const isSpotShown = this.tideGuardianSpot.some(
      (piece) => piece.texture.key === TIDE_GUARDIAN_INFO_TEXTURE
    )
    if (!isSpotShown) return
    if (!this.tideGuardianSignPopup) {
      this.tideGuardianSignPopup = new TideGuardianSignPopup(this.scene, 0, 0)
      this.tideGuardianSignPopup.setDepth(DEPTH.TOOLTIP).setOrigin(1, 0)
      this.scene.add.existing(this.tideGuardianSignPopup)
    }
    this.tideGuardianSignPopup.renderContent(guardian)
    // opens left of the island and above it, so it covers neither the island
    // nor the bench; a tall one (Goodra counts every synergy) rises until its
    // bottom clears the bench, but never above the stage bar
    const [islandTileX, islandTileY] = TIDE_GUARDIAN_ISLAND_RECT
    const popupRight =
      islandTileX * MAP_TILE_SIZE - TIDE_GUARDIAN_SIGN_POPUP_GAP
    const preferredTop =
      (islandTileY - TIDE_GUARDIAN_SIGN_POPUP_LIFT_TILES) * MAP_TILE_SIZE
    const lowestBottom = BOARD_Y_START - CELL_HEIGHT
    const top = Math.max(
      TIDE_GUARDIAN_SIGN_POPUP_MIN_TOP,
      Math.min(preferredTop, lowestBottom - this.tideGuardianSignPopup.height)
    )
    this.tideGuardianSignPopup.setPosition(popupRight, top).setVisible(true)
  }

  closeTideGuardianSignPopup() {
    this.tideGuardianSignPopup?.setVisible(false)
  }

  popTrainingBagStat(stat: Stat) {
    const icon = this.scene.add
      .image(548, 790, `stat-${stat}`)
      .setDepth(DEPTH.TEXT)
    this.scene.tweens.add({
      targets: icon,
      duration: 900,
      alpha: { getStart: () => 1, getEnd: () => 0, ease: "Cubic.easeIn" },
      y: { getStart: () => 790, getEnd: () => 765, ease: "Quad.easeOut" },
      onComplete: () => icon.destroy()
    })
  }

  punchTrainingBag() {
    if (!this.trainingBag) return
    const swings = REDUCED_MOTION ? [-8, 0] : [-28, 16, -8, 3, 0]
    this.scene.tweens.chain({
      targets: this.trainingBag,
      tweens: swings.map((angle, index) => ({
        angle,
        duration: index === 0 ? 110 : 190,
        ease: index === 0 ? "Quad.easeOut" : "Sine.easeInOut"
      }))
    })
  }

  stopTrainingBagSwing() {
    this.isTrainingBagSwinging = false
    if (!this.trainingBag) return
    this.scene.tweens.killTweensOf(this.trainingBag)
    this.trainingBag.setAngle(0)
  }

  animateTrainingBag() {
    if (!this.trainingBag) return
    this.isTrainingBagSwinging = true
    this.scene.tweens.add({
      targets: this.trainingBag,
      angle: {
        getStart: () => -10,
        getEnd: () => 10
      },
      ease: "Sine.easeInOut",
      duration: 200,
      yoyo: true,
      repeat: -1
    })
  }

  /* A guide refusal, floated where the player just acted. Unlike displayText it
     is a whole sentence rather than a number, so it wraps and holds still at
     full opacity long enough to be read before fading - drifting upwards the
     moment it appears is fine for "+5" and useless for an instruction. */
  displayGuideMessage(label: string) {
    /* A refused drop is easy to repeat - the player tries the same thing three
       times before reading - and each attempt used to stack another copy on the
       last. Only ever one on screen: a new refusal replaces the old one and
       restarts its clock. */
    this.guideMessage?.destroy()

    const text = this.scene.add.existing(
      new GameObjects.Text(this.scene, 0, 0, label, {
        fontSize: "26px",
        fontFamily: "Jost",
        color: "#fff",
        align: "center",
        strokeThickness: 4,
        stroke: "#000",
        wordWrap: { width: GUIDE_MESSAGE_MAX_WIDTH, useAdvancedWrap: true }
      }).setOrigin(0.5, 1)
    )
    text.setDepth(DEPTH.TEXT)

    /* Anchored to the pointer so the answer appears where the player acted, but
       pulled back inside the board: dragging from the item column put half the
       sentence off the left edge and the rest under the Effects panel. */
    const pointer = this.scene.input.activePointer
    text.setPosition(
      Phaser.Math.Clamp(
        pointer.x,
        GUIDE_MESSAGE_AREA.left + text.width / 2,
        GUIDE_MESSAGE_AREA.right - text.width / 2
      ),
      Phaser.Math.Clamp(
        pointer.y - 60,
        GUIDE_MESSAGE_AREA.top + text.height,
        GUIDE_MESSAGE_AREA.bottom
      )
    )

    this.guideMessage = text
    this.scene.add.tween({
      targets: [text],
      ease: "linear",
      duration: 700,
      delay: 3200,
      alpha: { getStart: () => 1, getEnd: () => 0 },
      onComplete: () => {
        if (this.guideMessage === text) this.guideMessage = null
        text.destroy()
      }
    })

    return text
  }

  displayText(x: number, y: number, label: string, tweenOut: boolean = false) {
    const textStyle = {
      fontSize: "24px",
      fontFamily: "Jost",
      color: "#fff",
      align: "center",
      strokeThickness: 2,
      stroke: "#000"
    }

    const text = this.scene.add.existing(
      new GameObjects.Text(this.scene, x, y, label, textStyle).setOrigin(
        0.5,
        0.5
      )
    )
    text.setDepth(DEPTH.TEXT)

    if (tweenOut) {
      this.scene.add.tween({
        targets: [text],
        ease: "linear",
        duration: 2000,
        delay: 0,
        alpha: {
          getStart: () => 1,
          getEnd: () => 0,
          ease: "Cubic.easeIn"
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

    return text
  }

  updatePlayerAvatar() {
    /* a win lands while the fight is still on, so the hop is carried over only
       for that fight. Rebuilding into the next round is what ends it */
    const keepCelebrating =
      this.playerAvatar?.action === PokemonActionState.HOP &&
      this.state.phase === GamePhaseState.FIGHT
    if (this.playerAvatar) {
      this.scene.tweens.killTweensOf(this.playerAvatar)
      this.playerAvatar.destroy()
    }
    if (this.player.life <= 0) return // do not display avatar when player is dead
    if (this.state.phase === GamePhaseState.TOWN) return // do not display avatar in town since it is on board
    const playerAvatar = new PokemonAvatarModel(
      this.player.id,
      this.player.avatar,
      0,
      0,
      0
    )
    this.playerAvatar = new PokemonAvatar(
      this.scene,
      AVATAR_HOME_X,
      AVATAR_HOME_Y,
      playerAvatar,
      this.player.id,
      /* hidden and superseded by the walking avatar: it must not claim the
         emote keys or draw a second life bar */
      true
    )
    this.playerAvatar.orientation = Orientation.UPRIGHT
    /* superseded by the walking avatar; kept alive but hidden because the
       portal transition still animates it */
    this.playerAvatar.setVisible(false)
    if (keepCelebrating) this.playerAvatar.action = PokemonActionState.HOP
    this.playerAvatar.updateLife(this.player.life)
    this.animationManager.animatePokemon(
      this.playerAvatar,
      this.playerAvatar.action,
      false
    )
  }

  updateOpponentAvatar(
    opponentId: string | null,
    opponentAvatarString: string | null,
    isGhostBattle: boolean = false
  ) {
    if (this.opponentAvatar) {
      this.opponentAvatar.destroy()
      this.opponentAvatar = null
    }
    if (this.pveChestGroup) {
      this.pveChestGroup.destroy(true, true)
      this.pveChest = null
      this.pveChestGroup = null
    }

    if (this.mode === BoardMode.BATTLE && opponentId === "pve") {
      const { chest, chestGroup } = this.addChest(1512, 122)
      this.pveChest = chest
      this.pveChestGroup = chestGroup
    } else if (
      this.mode === BoardMode.BATTLE &&
      opponentAvatarString &&
      opponentId
    ) {
      let opponentLife = 0
      this.state.players.forEach((p) => {
        if (p.id === opponentId) opponentLife = p.life
      })

      // do not display avatar when player is dead
      if (opponentLife <= 0) return

      const opponentAvatar = new PokemonAvatarModel(
        this.player.opponentId,
        opponentAvatarString,
        0,
        0,
        0
      )
      this.opponentAvatar = new PokemonAvatar(
        this.scene,
        1512,
        122,
        opponentAvatar,
        opponentId
      )

      this.opponentAvatar.orientation = Orientation.DOWNLEFT
      this.opponentAvatar.updateLife(opponentLife)
      /* the opponent walks the battle map during a fight, same as the player */
      this.opponentAvatar.setVisible(
        this.state.phase !== GamePhaseState.FIGHT
      )
      if (isGhostBattle) this.opponentAvatar.sprite.setAlpha(0.5)
      this.animationManager.animatePokemon(
        this.opponentAvatar,
        this.opponentAvatar.action,
        false
      )

      this.updateScoutingAvatars() // will remove opponent from scouting avatars if needed
    }
  }

  updateScoutingAvatars(resetAll = false) {
    const players = this.state.players
    if (!players) return

    const scoutingPlayers = schemaValues(players).filter((p) => {
      const spectatedPlayer = players.get(p.spectatedPlayerId)

      if (
        !spectatedPlayer ||
        spectatedPlayer.id === p.id || // can't scout yourself
        this.mode === BoardMode.TOWN || // no scouting in town
        this.mode === BoardMode.VICTORY ||
        p.id === this.opponentAvatar?.playerId // avatar already in opponent box
      )
        return false

      // will show avatar when scouting your board or your fight
      const isSpectatingBoard = spectatedPlayer.id === this.player.id
      const isSpectatingBattle =
        this.mode === BoardMode.BATTLE &&
        spectatedPlayer.simulationId === this.player.simulationId

      return isSpectatingBoard || isSpectatingBattle
    })

    /*logger.debug(
      values(players)
        .map((p) => `${p.name} (${p.id}) is watching ${p.spectatedPlayerId}`)
        .join("\n")
    )
 
    logger.debug(
      "scouting now",
      scoutingPlayers.map((p) => `${p.name} (${p.id})`).join("\n")
    )*/

    this.scoutingAvatars = this.scoutingAvatars.filter((avatar) => {
      // remove player avatars that stopped scouting
      if (
        resetAll ||
        scoutingPlayers.some((p) => p.id === avatar.playerId) === false
      ) {
        this.scene.tweens.killTweensOf(avatar)
        avatar.destroy()
        return false
      }
      return true
    })

    const newScoutingAvatars = scoutingPlayers.filter(
      (p) => this.scoutingAvatars.some((a) => a.playerId === p.id) === false
    )
    newScoutingAvatars.forEach((player) => {
      const playerIndex = schemaValues(players).findIndex(
        (p) => p.id === player.id
      )
      const scoutAvatarModel = new PokemonAvatarModel(
        player.id,
        player.avatar,
        0,
        0,
        0
      )

      const scoutAvatar = new PokemonAvatar(
        this.scene,
        1512,
        218 + 48 * playerIndex,
        scoutAvatarModel,
        player.id,
        true
      )

      scoutAvatar.orientation = Orientation.DOWNLEFT
      this.animationManager.animatePokemon(
        scoutAvatar,
        scoutAvatar.action,
        false
      )

      this.scoutingAvatars.push(scoutAvatar)
    })
  }

  updateAvatarLife(playerId: string, value: number) {
    if (
      this.playerAvatar &&
      this.playerAvatar.scene &&
      this.player.id === playerId
    ) {
      this.playerAvatar.updateLife(value)
    }

    if (
      this.opponentAvatar &&
      this.opponentAvatar.scene &&
      this.opponentAvatar.playerId === playerId
    ) {
      this.opponentAvatar.updateLife(value)
    }
  }

  battleMode(phaseJustChanged: boolean) {
    // logger.debug('battleMode');
    this.mode = BoardMode.BATTLE
    this.stopScribblePainting()
    this.hideLightCell()
    this.hideTreasureTrailHighlight()
    this.hideScribbleShapes()
    // the bench slots stay marked through the fight, unlike the board shapes
    this.refreshReveilleSlots()
    if (!this.hasFight) {
      // clears the PvE preview, which only a fight takes off the board
      if (phaseJustChanged) this.renderBoard(false)
    } else if (!phaseJustChanged) {
      this.removePokemonsOnBoard() // remove immediately board sprites if arriving in battle mode
    }
    this.stepLoneBossOntoItsCell()
    this.mirrorWorldScene?.startFight()
    this.scene.closeTooltips()
    this.scene.input.setDragState(this.scene.input.activePointer, 0)
    setTimeout(() => {
      if (!this.hasFight) {
        this.updateOpponentAvatar(null, null)
        return
      }
      const gameState = store.getState().game
      const spectatedPlayer = gameState.players.find(
        (p) => p.id === gameState.playerIdSpectated
      )
      const player = spectatedPlayer ?? this.player
      const simulation = this.scene?.room?.state.simulations.get(
        player.simulationId
      )
      if (spectatedPlayer) {
        const isPVERound = spectatedPlayer.opponentId === "pve"
        const isRedPlayer = gameState.teamSpectated === Team.RED_TEAM
        if (!isPVERound && phaseJustChanged && !isTestLab(this.state)) {
          /* the portal animation shrinks the corner avatar away by itself, so
             hiding it here would cancel the very thing that removes it */
          this.portalTransition(isRedPlayer)
        } else {
          this.updateOpponentAvatar(
            spectatedPlayer.opponentId,
            spectatedPlayer.opponentAvatar,
            simulation?.isGhostBattle
          )
        }
      }
    }, 0) // need to wait for next event loop for state to be up to date
  }

  removePokemonsOnBoard() {
    this.pokemons.forEach((pkmSprite) => {
      if (
        !isOnBench(pkmSprite) &&
        !(
          FlowerPotMons.includes(PkmByIndex[pkmSprite.pokemon.index]) &&
          pkmSprite.positionY === -1
        )
      ) {
        pkmSprite.destroy()
        this.pokemons.delete(pkmSprite.id)
      }
    })
  }

  pickMode(phaseJustChanged: boolean) {
    // logger.debug('pickMode');
    this.mode = BoardMode.PICK
    if (this.portal) {
      this.scene.tweens.killTweensOf(this.portal)
      this.portal.destroy()
      this.portal = undefined
    }
    this.scene.setMap(this.player.map)
    if (
      this.scene.cache.audio.has(
        "music_" + RegionDetails[this.player.map].music
      ) &&
      PortalCarouselStages.includes(this.state.stageLevel)
    ) {
      // play back original region music when leaving town
      playMusic(this.scene, RegionDetails[this.player.map].music)
    }
    this.renderBoard(phaseJustChanged)
    this.updatePlayerAvatar()
    this.updateOpponentAvatar(null, null)
    this.updateScoutingAvatars(true)
    this.scheduleBoardReconciliation()
  }

  startVictoryMusic() {
    const key = "music_" + DungeonMusic.AT_THE_END_OF_THE_DAY
    const fadeIn = () =>
      fadeToMusic(
        this.scene,
        DungeonMusic.AT_THE_END_OF_THE_DAY,
        VICTORY_MUSIC_FADE_OUT_MS,
        VICTORY_MUSIC_FADE_IN_MS,
        VICTORY_MUSIC_VOLUME_SCALE
      )
    if (this.scene.cache.audio.has(key)) {
      fadeIn()
      return
    }
    this.scene.load.once(`filecomplete-audio-${key}`, fadeIn)
    preloadMusic(this.scene, DungeonMusic.AT_THE_END_OF_THE_DAY)
    this.scene.load.start()
  }

  transitionToVictory(victoryScene: VictoryScene, onTownShown: () => void) {
    this.startVictoryMusic()
    const camera = this.scene.cameras.main
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.victoryMode(victoryScene)
      onTownShown()
    })
    camera.fadeOut(VICTORY_SCENE_FADE_OUT_MS)
  }

  victoryMode(victoryScene: VictoryScene) {
    this.mode = BoardMode.VICTORY
    this.stopScribblePainting()
    this.scene.setMap("town")
    this.scene.cameras.main.fadeIn(VICTORY_SCENE_FADE_IN_MS)
    this.hideLightCell()
    this.hideTreasureTrailHighlight()
    this.hideScribbleShapes()
    this.hideBerryTrees()
    this.hideFlowerPots()
    this.hideGroundHoles()
    this.hideTrainingBag()
    this.hideTideGuardianSpot()
    this.clearBoard()
    this.scene.closeTooltips()
    this.scene.itemsContainer?.setVisible(false)
    this.scene.wandererManager?.removeCroagunkTrader()
    this.scene.wandererManager?.removeTinkaton()
    this.scene.wandererManager?.removeGuildVisitor()
    this.scene.battle?.clear()
    if (this.portal) {
      this.scene.tweens.killTweensOf(this.portal)
      this.portal.destroy()
      this.portal = undefined
    }
    if (this.playerAvatar) {
      this.scene.tweens.killTweensOf(this.playerAvatar)
      this.playerAvatar.destroy()
      this.playerAvatar = null
    }
    this.updateOpponentAvatar(null, null)
    this.updateScoutingAvatars(true)
    if (this.smeargle) {
      this.smeargle.destroy()
      this.smeargle = null
    }
    this.scene.minigameManager?.addVillagers(
      null,
      victoryScene.replacesTownPodium ? [] : store.getState().game.podium,
      store.getState().game.doubleUpChampions,
      store.getState().game.smeargleScribbleChampion
    )
    this.removeVictoryScene?.()
    this.removeVictoryScene = victoryScene.show(this.scene)
  }

  exitVictoryMode(watchedPlayer: Player) {
    if (this.mode !== BoardMode.VICTORY) return
    // setPlayer is ignored during the victory scene, so catch up here
    this.player = watchedPlayer
    this.removeVictoryScene?.()
    this.removeVictoryScene = null
    this.scene.minigameManager?.dispose()
    this.scene.itemsContainer?.setVisible(true)
    this.pickMode(false)
  }

  startFinale(watchedPlayer: Player) {
    if (this.mode === BoardMode.VICTORY) this.exitVictoryMode(watchedPlayer)
    else this.renderBoard(false)
    const regionMusic = RegionDetails[this.player.map].music
    if (this.scene.cache.audio.has("music_" + regionMusic)) {
      playMusic(this.scene, regionMusic)
    }
  }

  minigameMode() {
    this.mode = BoardMode.TOWN
    this.syncMirrorWorldScene(false)
    this.stopScribblePainting()
    this.scene.setMap("town")
    if (this.state.secretBazaarVisitor) {
      playMusic(this.scene, DungeonMusic.SPINDA_CAFE)
    } else if (this.state.isGuildOpen) {
      playMusic(this.scene, DungeonMusic.WIGGLYTUFFS_GUILD)
    } else if (this.state.townEncounter === TownEncounters.LUDICOLO) {
      playMusic(this.scene, DungeonMusic.CARNIVAL_LUDICOLO)
      this.scene.music?.once("looped", () => {
        playMusic(
          this.scene,
          RegionDetails[this.player.map].music ?? DungeonMusic.TREASURE_TOWN
        )
      })
    } else if (this.state.stageLevel === PortalCarouselStages[0]) {
      playMusic(this.scene, getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_0))
    } else if (this.state.stageLevel === PortalCarouselStages[1]) {
      playMusic(this.scene, getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_10))
    } else if (this.state.stageLevel === PortalCarouselStages[2]) {
      const portalMusic = getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_20)
      if (this.scene.music?.key === "music_" + DungeonMusic.SPINDA_CAFE) {
        fadeToMusic(
          this.scene,
          portalMusic,
          SECRET_BAZAAR_MUSIC_FADE_OUT_MS,
          SECRET_BAZAAR_MUSIC_FADE_IN_MS
        )
      } else {
        playMusic(this.scene, portalMusic)
      }
    }
    this.hideLightCell()
    this.hideTreasureTrailHighlight()
    this.hideScribbleShapes()
    this.hideBerryTrees()
    this.hideFlowerPots()
    this.hideGroundHoles()
    this.hideTrainingBag()
    this.hideTideGuardianSpot()
    this.removePokemonsOnBoard()
    this.scene.board?.pokemons.forEach((p) => {
      if (p.pokemon.action !== PokemonActionState.EXPLORING) {
        p.setAlpha(1)
      }
    })
    this.scene.closeTooltips()
    this.scene.input.setDragState(this.scene.input.activePointer, 0)

    if (this.playerAvatar) {
      this.scene.tweens.killTweensOf(this.playerAvatar)
      this.playerAvatar.destroy()
      this.playerAvatar = null
    }
    this.updateOpponentAvatar(null, null)
    this.updateScoutingAvatars(true)
    if (this.state.secretBazaarVisitor) {
      this.scene.minigameManager?.addSecretBazaar(
        this.state.secretBazaarVisitor
      )
      return
    }
    if (this.state.isGuildOpen) {
      this.scene.minigameManager?.addGuild()
      return
    }
    this.scene.minigameManager?.addVillagers(
      this.scene.room?.state.townEncounter ?? null,
      store.getState().game.podium,
      store.getState().game.doubleUpChampions,
      store.getState().game.smeargleScribbleChampion
    )
  }

  setPlayer(player: Player) {
    if (this.mode === BoardMode.VICTORY) return
    if (player.id != this.player.id) {
      this.player = player
      this.renderBoard(false)
      this.updatePlayerAvatar()
      const simulation = this.scene?.room?.state.simulations.get(
        player.simulationId
      )
      this.updateOpponentAvatar(
        this.hasFight ? this.player.opponentId : null,
        this.hasFight ? this.player.opponentAvatar : null,
        simulation?.isGhostBattle
      )
      this.updateScoutingAvatars(true)
      this.scene.wandererManager?.updateGuildVisitorVisibility()
      this.scene.wandererManager?.updateTinkatonVisibility()
    }
  }

  updatePokemonItems(
    playerId: string,
    pokemon: IPokemon,
    item: Item,
    removed: boolean = false
  ) {
    // logger.debug(change);
    if (this.player.id === playerId) {
      const pkm = this.pokemons.get(pokemon.id)
      if (pkm) {
        pkm.itemsContainer.render(pokemon.items)
      }
      if (item === Item.SHINY_STONE) {
        if (removed) {
          pkm?.removeLight()
        } else {
          pkm?.addLight()
        }
      }
      if (item === Item.BERSERK_GENE) {
        if (removed) {
          pkm?.removeBerserkEffect()
        } else {
          pkm?.addBerserkEffect()
        }
      }
      if (item === Item.AIR_BALLOON) {
        if (removed) {
          pkm?.removeFloatingAnimation()
        } else {
          pkm?.addFloatingAnimation()
        }
      }
    }
  }

  playItemDropAnimation(x: number, y: number) {
    const [px, py] = transformBoardCoordinates(x, y)
    const vfx = this.scene.add.sprite(px, py, "prison_bottle_portal", "000.png")
    vfx.setScale(2).setDepth(DEPTH.ABILITY_MAJOR)
    vfx.play("PRISON_BOTTLE_PORTAL")
    vfx.once("animationcomplete", () => vfx.destroy())
  }

  updatePokemonDishes(playerId: string, pokemon: IPokemon, dishes: Item[]) {
    if (this.player.id === playerId) {
      const pokemonUI = this.pokemons.get(pokemon.id)
      if (pokemonUI) {
        pokemonUI.updateDishes(dishes)
      }
    }
  }

  changePokemon<F extends NonFunctionPropNames<IPokemon>>(
    pokemon: IPokemon,
    field: F,
    value: IPokemon[F],
    previousValue?: IPokemon[F]
  ) {
    const pokemonSprite = this.pokemons.get(pokemon.id)
    let coordinates: number[]
    if (pokemonSprite) {
      switch (field) {
        case "positionX":
          coordinates = transformBoardCoordinates(
            pokemon.positionX,
            pokemon.positionY
          )
          setTimeout(
            () => {
              pokemonSprite.x = coordinates[0]
              pokemonSprite.y = coordinates[1]
            },
            this.scene.spectate ? 3000 : 0 // delay position update for spectators, see https://discord.com/channels/737230355039387749/1489057261593694318
          )
          store.dispatch(refreshShopUI(0))
          this.showSupportItemsVfx(
            schemaValues(pokemon.items),
            pokemonSprite,
            pokemon.positionX,
            pokemon.positionY
          )
          break

        case "positionY": {
          coordinates = transformBoardCoordinates(
            pokemon.positionX,
            pokemon.positionY
          )
          setTimeout(
            () => {
              pokemonSprite.x = coordinates[0]
              pokemonSprite.y = coordinates[1]
            },
            this.scene.spectate ? 3000 : 0 // delay position update for spectators, see https://discord.com/channels/737230355039387749/1489057261593694318
          )
          const simulation = this.scene?.room?.state.simulations.get(
            this.player.simulationId
          )
          if (
            this.mode === BoardMode.BATTLE &&
            !isOnBench(pokemon) &&
            simulation?.started
          ) {
            pokemonSprite.destroy()
            this.pokemons.delete(pokemonSprite.id)
          }
          store.dispatch(refreshShopUI(0))
          if (!isOnBench(pokemon)) {
            this.showSupportItemsVfx(
              schemaValues(pokemon.items),
              pokemonSprite,
              pokemon.positionX,
              pokemon.positionY
            )
          }
          this.refreshShinySafeguardMarks()
          break
        }

        case "action":
          this.animationManager.animatePokemon(
            pokemonSprite,
            value as IPokemon["action"],
            false
          )
          if (
            value === PokemonActionState.TRAINING &&
            pokemon.positionX === 0
          ) {
            this.animateTrainingBag()
          } else if (
            this.isTrainingBagSwinging &&
            pokemon.positionX === 0 &&
            pokemon.positionY === 0
          ) {
            this.stopTrainingBagSwing()
          }
          // the guardian leaves the chair by surfing into the fight
          if (isTideGuardianSlot(pokemon.positionX, pokemon.positionY)) {
            if (value === PokemonActionState.EXPLORING) {
              this.scene.tweens.killTweensOf(pokemonSprite)
              pokemonSprite.setAlpha(0)
              pokemonSprite.draggable = false
            } else if (previousValue === PokemonActionState.EXPLORING) {
              this.scene.tweens.add({
                targets: pokemonSprite,
                alpha: 1,
                duration: REDUCED_MOTION ? 0 : 400,
                onComplete: () => {
                  if (pokemonSprite?.scene) pokemonSprite.draggable = true
                }
              })
            }
            break
          }
          if (value === PokemonActionState.EXPLORING) {
            pokemonSprite.orientation = Orientation.DOWN
            this.animationManager.animatePokemon(
              pokemonSprite,
              PokemonActionState.EXPLORING,
              false,
              true
            )
            const [, baseY] = transformBoardCoordinates(
              pokemon.positionX,
              pokemon.positionY
            )
            this.scene.tweens.add({
              targets: pokemonSprite,
              y: baseY + 100,
              alpha: 0,
              ease: "Sine.easeIn",
              duration: 1000,
              onComplete: () => {
                if (!pokemonSprite?.scene) return
                // snap straight to resting position while still invisible
                pokemonSprite.y = baseY
                // now ghost-fade in, no movement
                this.scene.tweens.add({
                  targets: pokemonSprite,
                  alpha: 0.3,
                  ease: "Sine.easeInOut",
                  duration: 800,
                  onComplete: () => {
                    if (!pokemonSprite?.scene) return
                    pokemonSprite.draggable = false
                  }
                })
              }
            })
          }
          if (value === PokemonActionState.DIGGING) {
            pokemonSprite.draggable = false
            this.scene.tweens.add({
              targets: pokemonSprite,
              alpha: 0.3,
              ease: "Sine.easeInOut",
              duration: 1250
            })
          }
          if (
            previousValue === PokemonActionState.DIGGING &&
            value !== PokemonActionState.DIGGING
          ) {
            this.scene.tweens.add({
              targets: pokemonSprite,
              alpha: 1,
              ease: "Sine.easeInOut",
              duration: 400,
              onComplete: () => {
                if (pokemonSprite?.scene) pokemonSprite.draggable = true
              }
            })
          }
          if (
            previousValue === PokemonActionState.EXPLORING &&
            value !== PokemonActionState.EXPLORING
          ) {
            const [, baseY] = transformBoardCoordinates(
              pokemon.positionX,
              pokemon.positionY
            )
            pokemonSprite.alpha = 0.3
            // step 1: fade out from dimmed (0.3) to fully invisible, no movement
            this.scene.tweens.add({
              targets: pokemonSprite,
              alpha: 0,
              ease: "Sine.easeInOut",
              duration: 800,
              onComplete: () => {
                if (!pokemonSprite?.scene) return
                // step 2: position below, ready to walk up
                pokemonSprite.y = baseY + 100
                pokemonSprite.orientation = Orientation.UP
                this.animationManager.animatePokemon(
                  pokemonSprite,
                  PokemonActionState.EXPLORING,
                  false,
                  true
                )
                // step 3: walk up from below while fading back in to full color
                this.scene.tweens.add({
                  targets: pokemonSprite,
                  y: baseY,
                  alpha: 1,
                  ease: "Sine.easeOut",
                  duration: 1400,
                  onComplete: () => {
                    if (!pokemonSprite?.scene) return
                    pokemonSprite.draggable = true
                    pokemonSprite.orientation = Orientation.DOWNLEFT
                    this.animationManager.animatePokemon(
                      pokemonSprite,
                      PokemonActionState.IDLE,
                      false
                    )
                  }
                })
              }
            })
          }
          break

        case "hp":
        case "maxHP": {
          const baseHP = getPokemonData(pokemon.name).hp
          const hp = schemaValues(pokemon.items).reduce(
            (acc, item) => acc + (ItemStats[item]?.[Stat.HP] ?? 0),
            pokemon.hp
          )
          const scale = 2 * Math.sqrt(1 + (pokemon.maxHP - baseHP) / baseHP)
          pokemonSprite.sprite.setScale(scale)
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.HP)
          break
        }

        case "atk":
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.ATK)
          break

        case "def":
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.DEF)
          break

        case "speed":
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.SPEED)
          break

        case "ap":
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.AP)
          if (pokemonSprite.detail instanceof GamePokemonDetailDOMWrapper) {
            pokemonSprite.detail.updatePokemon(pokemonSprite.pokemon)
          }
          break

        case "luck":
          if (previousValue != null && value && value > previousValue)
            pokemonSprite.displayBoost(Stat.LUCK)
          if (pokemonSprite.detail instanceof GamePokemonDetailDOMWrapper) {
            pokemonSprite.detail.updatePokemon(pokemonSprite.pokemon)
          }
          break

        case "shiny":
          this.animationManager.animatePokemon(
            pokemonSprite,
            pokemonSprite.action,
            false
          )
          break

        case "index":
          if (previousValue != null && value !== previousValue) {
            // transformation or evolution mid-fight
            // unload previous index animations
            pokemonSprite.unloadAnimations(
              this.scene,
              previousValue as IPokemonEntity["index"],
              getSpriteTint(
                previousValue as string,
                pokemonSprite.pokemon.shiny
              ) // previous tint is still used here, this is the one we need to unload
            )
            pokemonSprite.attackSprite =
              PokemonAnimations[PkmByIndex[value as string]]?.attackSprite ??
              pokemonSprite.attackSprite
            // load the new ones
            pokemonSprite.lazyLoadAnimations(this.scene).then(() => {
              pokemonSprite.animationLocked = false
              pokemonSprite.evolutionAnimation()
            })
          }
          break

        case "skill":
          if (previousValue != null && value !== previousValue) {
            pokemonSprite.evolutionAnimation()
          }
          break

        case "supercharged":
          if (value === true && previousValue === false) {
            pokemonSprite.superchargeAnimation(this.scene, false, false)
          }
          break
        case "aura":
          if (value === true && !previousValue) {
            pokemonSprite.auraAnimation(this.scene, false, false)
          }
          break
        case "ignited":
          if (value === true) {
            pokemonSprite.igniteAnimation(this.scene, false, false)
          } else {
            pokemonSprite.removeIgniteFlame()
          }
          break

        case "ignitionCooldown":
          pokemonSprite.setIgnitionCooldown(value as number)
          break

        case "awakeningCharge":
        case "awakeningRock":
        case "awakening":
          pokemonSprite.setAwakening(
            pokemon.awakeningCharge,
            pokemon.awakeningRock,
            pokemon.awakening,
            getAwakeningSegments(this.scene, pokemonSprite.playerId)
          )
          if (
            field === "awakeningRock" &&
            pokemon.awakeningRock !== "" &&
            (previousValue as string | undefined) === ""
          ) {
            pokemonSprite.crystalliseAnimation(true) // first drag: with emote
          }
          if (pokemonSprite.detail instanceof GamePokemonDetailDOMWrapper) {
            pokemonSprite.detail.updatePokemon(pokemonSprite.pokemon)
          }
          break
      }
    }
  }

  closeTooltips() {
    this.pokemons.forEach((pokemon) => {
      if (pokemon.detail) {
        pokemon.closeDetail()
      }
      if (pokemon.itemsContainer) {
        pokemon.itemsContainer.closeTooltips()
      }
    })
    for (const tree of this.berryTrees.values()) {
      tree.closeDetail()
      tree.closeMenu()
    }
    this.flowerPokemonsInPots.forEach((pokemon) => {
      if (pokemon.detail) {
        pokemon.closeDetail()
      }
    })
    this.closeTideGuardianSignPopup()
  }

  getBenchOccupancy(): number {
    let benchSize = 0

    this.pokemons.forEach((pokemon) => {
      if (isOnBenchOutsideTideGuardianSlot(pokemon)) {
        benchSize++
      }
    })

    return benchSize
  }

  getBenchCapacity(): number {
    return getBenchSize(
      this.state.blessingsByPlayerId.get(this.player.id)?.blessings
    )
  }

  showEmote(playerOrPokemonId: string, emote?: string) {
    /* the walking avatar is the one on screen; the corner pair are hidden */
    if (this.scene.playerAvatars?.showEmote(playerOrPokemonId, emote)) return
    const avatars = [
      this.playerAvatar,
      this.opponentAvatar,
      ...this.scoutingAvatars
    ]
    const player = avatars.find((a) => a?.playerId === playerOrPokemonId)
    if (player) {
      this.animationManager.play(player, PokemonAnimations[player.name].emote, {
        repeat: 0
      })

      if (emote) {
        player.drawSpeechBubble(emote, player === this.opponentAvatar)
      }
    } else {
      const pokemonSprite = this.pokemons.get(playerOrPokemonId)
      if (pokemonSprite) {
        this.animationManager.play(
          pokemonSprite,
          PokemonAnimations[pokemonSprite.name].emote,
          { repeat: 0 }
        )

        if (emote) {
          pokemonSprite.drawSpeechBubble(emote, player === this.opponentAvatar)
        }
      }
    }
  }

  clearAvatarEmoteDisplays() {
    this.playerAvatar?.clearEmoteDisplay()
    this.opponentAvatar?.clearEmoteDisplay()
    this.scoutingAvatars.forEach((avatar) => avatar.clearEmoteDisplay())
  }

  clearStaleAvatarEmoteDisplays() {
    this.playerAvatar?.clearStaleEmoteDisplay()
    this.opponentAvatar?.clearStaleEmoteDisplay()
    this.scoutingAvatars.forEach((avatar) =>
      avatar.clearStaleEmoteDisplay()
    )
  }

  addSmeargle(specialGameRule: SpecialGameRule) {
    let dialog = t(`scribble_description.${specialGameRule}`, {
      type: this.state.avatarSynergy ?? "",
      gold: this.state.mysteryBoxGold
    })
    if (specialGameRule === SpecialGameRule.LIGHT_SHOW) {
      this.player.scribbleShapes.forEach((shape) => {
        dialog += `\n• ${t(`scribble_shape.${shape.shapeType}`)}: ${t(`scribble_shape_effect.${shape.shapeType}`)}`
      })
    }
    this.smeargle = new PokemonSpecial({
      scene: this.scene,
      x: SPECIAL_NPC_X,
      y: SPECIAL_NPC_Y,
      name: Pkm.SMEARGLE,
      orientation: Orientation.DOWNLEFT,
      dialog,
      dialogTitle: t(`scribble.${specialGameRule}`)
    })
  }

  addPvePokemons(
    pveStage: PVEStage,
    immediately: boolean,
    isLoneBoss: boolean,
    idOffset = 0
  ) {
    let evolvingThisRender = false
    pveStage.board.forEach(([pkm, boardX, boardY], i) => {
      const [x, y] = transformEntityCoordinates(
        isLoneBoss ? (BOARD_WIDTH - 1) / 2 : boardX,
        boardY - 1,
        true
      )
      const id = `pve_${this.state.stageLevel}_${i + idOffset}`
      if (isLoneBoss) {
        const [cellWorldX] = transformEntityCoordinates(
          boardX,
          boardY - 1,
          true
        )
        this.loneBoss = { id, cellWorldX }
      }

      const createPveSprite = (name: Pkm) => {
        const pokemon = PokemonFactory.createPokemonFromName(name, {
          shiny: this.state.shinyEncounter
        })
        applyPveStageStats(pokemon, pveStage)
        if (
          this.state.townEncounter === TownEncounters.MAROWAK &&
          pveStage.marowakItems &&
          i in pveStage.marowakItems
        ) {
          pveStage.marowakItems[i]!.forEach((item) => pokemon.items.add(item))
        }
        const sprite = new PokemonSprite(
          this.scene,
          x,
          y,
          pokemon,
          id,
          false,
          false
        )
        this.pokemons.set(id, sprite)
        sprite.setDepth(DEPTH.POKEMON)
        return sprite
      }

      // a Mega or Primal walks in as its regular form and evolves in place,
      // once per stage: a re-render later in the stage shows it evolved
      const formBefore =
        this.pveMegaEvolutionStage === this.state.stageLevel
          ? undefined
          : getFormBeforeMegaEvolution(pkm)
      if (formBefore) evolvingThisRender = true
      const pkmSprite = createPveSprite(formBefore ?? pkm)

      if (immediately && !formBefore) {
        pkmSprite.orientation = Orientation.DOWNLEFT
        this.scene.animationManager?.animatePokemon(
          pkmSprite,
          PokemonActionState.IDLE,
          false
        )
      } else {
        pkmSprite.y -= 500
        pkmSprite.orientation = Orientation.DOWN
        pkmSprite.pokemon.action = PokemonActionState.WALK

        this.scene.tweens.add({
          targets: pkmSprite,
          y,
          ease: "Linear",
          duration: 3000,
          onComplete: () => {
            if (this.pokemons.get(id) !== pkmSprite) return
            let arrived = pkmSprite
            if (formBefore) {
              const look = lookOf(pkmSprite.sprite)
              pkmSprite.destroy()
              arrived = createPveSprite(pkm)
              arrived.megaEvolutionAnimation(look)
              playSound(SOUNDS.MEGA_EVOLUTION)
            }
            arrived.orientation = Orientation.DOWNLEFT
            this.scene.animationManager?.animatePokemon(
              arrived,
              PokemonActionState.IDLE,
              false
            )
          }
        })
      }
    })
    if (evolvingThisRender) {
      this.pveMegaEvolutionStage = this.state.stageLevel
    }
  }

  // the fight sprites take over on the real cells once the simulation starts
  stepLoneBossOntoItsCell() {
    if (!this.loneBoss) return
    const { id, cellWorldX } = this.loneBoss
    const boss = this.pokemons.get(id)
    this.loneBoss = null
    if (!boss?.active) return
    if (REDUCED_MOTION) {
      boss.x = cellWorldX
      return
    }
    boss.orientation =
      cellWorldX < boss.x ? Orientation.LEFT : Orientation.RIGHT
    this.scene.animationManager?.animatePokemon(
      boss,
      PokemonActionState.WALK,
      false
    )
    this.scene.tweens.add({
      targets: boss,
      x: cellWorldX,
      duration: LONE_BOSS_STEP_DURATION,
      onComplete: () => {
        if (!boss.active) return
        boss.orientation = Orientation.DOWNLEFT
        this.scene.animationManager?.animatePokemon(
          boss,
          PokemonActionState.IDLE,
          false
        )
      }
    })
  }

  addPortal() {
    if (this.portal) this.portal.destroy()
    const [x, y] = transformBoardCoordinates(3.5, 5)
    this.portal = new Portal(this.scene, "portal", x, y).setScale(0)
    this.scene.tweens.add({
      targets: this.portal,
      scale: 1.5,
      duration: 5000,
      ease: Phaser.Math.Easing.Sine.Out
    })
  }

  portalTransition(isRedPlayer: boolean) {
    /* the whole board sweeps into a portal here, so the walking avatar sits the
       transition out rather than skating across it */
    this.scene.playerAvatars?.setHidden(true)
    setTimeout(() => this.scene.playerAvatars?.setHidden(false), 3000)
    const [portalX, portalY] = transformBoardCoordinates(3.5, 5)
    const opponent = schemaValues(this.state.players).find(
      (p) => p.id === this.player.opponentId
    )
    if (!opponent) {
      logger.error("No opponent found for portal transition")
      return
    }

    if (isRedPlayer) {
      // avatar goes first in the portal
      if (this.playerAvatar != null) {
        this.scene.tweens.add({
          targets: this.playerAvatar,
          ease: Phaser.Math.Easing.Quadratic.In,
          duration: 700,
          scale: 0,
          x: portalX,
          y: portalY
        })
      }

      // move board pokemons into the portal
      const pokemonsToTeleport = [...this.pokemons.values()].filter(
        (p) => FlowerPotMons.includes(PkmByIndex[p.pokemon.index]) === false
      )
      for (const pokemon of pokemonsToTeleport) {
        const delay = randomBetween(0, 300)
        this.scene.tweens.add({
          targets: pokemon,
          ease: Phaser.Math.Easing.Quadratic.In,
          delay,
          duration: 700,
          scale: 0,
          x: portalX,
          y: portalY
        })
      }

      // portal close
      this.scene.tweens.add({
        targets: this.portal,
        ease: Phaser.Math.Easing.Quadratic.In,
        delay: 700,
        duration: 300,
        scale: 0,
        onComplete: () => {
          // switch to opponent map

          this.scene.setMap(opponent.map)

          const simulation = this.scene?.room?.state.simulations.get(
            this.player.simulationId
          )
          if (simulation && simulation.weather === Weather.DROUGHT) {
            // postFX on tilemap layers, needs to be reapplied again if changing map
            getGameContainer().handleWeatherChange(
              simulation,
              simulation.weather
            )
          }

          // move portal to the other side when spawning
          const [x, y] = transformBoardCoordinates(3.5, 2)
          this.portal?.setPosition(x, y).setScale(1)

          // show the opponent pokemons
          opponent.board.forEach((pokemon) => {
            if (isOnBench(pokemon)) return
            const [x, y] = transformEntityCoordinates(
              pokemon.positionX,
              pokemon.positionY - 1,
              true
            )
            const pokemonSprite = new PokemonSprite(
              this.scene,
              x,
              y,
              pokemon,
              this.player.opponentId,
              false,
              false
            )
            this.animationManager.animatePokemon(
              pokemonSprite,
              PokemonActionState.IDLE,
              false
            )
            this.pokemons.get(pokemonSprite.id)?.destroy()
            this.pokemons.set(pokemonSprite.id, pokemonSprite)
          })

          // show the opponent avatar
          const isGhostOpponent = simulation?.isGhostBattle && !isRedPlayer
          this.updateOpponentAvatar(
            opponent.id,
            opponent.avatar,
            isGhostOpponent
          )

          // replace the red pokemon avatar
          if (this.playerAvatar) {
            this.playerAvatar.x = x
            this.playerAvatar.y = y
            this.scene.tweens.add({
              targets: this.playerAvatar,
              ease: Phaser.Math.Easing.Quadratic.Out,
              duration: 1000,
              scale: 1,
              x: 504,
              y: 696,
              onStart: () => {
                if (this.playerAvatar) {
                  this.animationManager.animatePokemon(
                    this.playerAvatar,
                    PokemonActionState.HOP,
                    false,
                    false
                  )
                }
              }
            })
          }

          // replace the red pokemons
          pokemonsToTeleport.forEach((pokemon) => {
            const [originalX, originalY] = transformBoardCoordinates(
              pokemon.positionX,
              pokemon.positionY
            )
            pokemon.x = x
            pokemon.y = y
            const delay = randomBetween(0, 300)
            this.scene.tweens.add({
              targets: pokemon,
              ease: Phaser.Math.Easing.Quadratic.Out,
              delay,
              duration: 700,
              scale: 1,
              x: originalX,
              y: originalY,
              onStart: () => {
                this.animationManager.animatePokemon(
                  pokemon,
                  PokemonActionState.HOP,
                  false,
                  false
                )
              }
            })
          })

          // close the other side portal
          this.scene.tweens.add({
            targets: this.portal,
            ease: Phaser.Math.Easing.Cubic.In,
            delay: 700,
            duration: 300,
            scale: 0,
            onComplete: () => {
              this.portal?.destroy()
              this.portal = undefined
            }
          })
        }
      })
    } else {
      // opponent avatar move out of the portal
      const simulation = this.scene?.room?.state.simulations.get(
        this.player.simulationId
      )
      const isGhostOpponent = simulation?.isGhostBattle && !isRedPlayer
      this.updateOpponentAvatar(opponent.id, opponent.avatar, isGhostOpponent)
      if (this.opponentAvatar) {
        this.opponentAvatar.x = portalX
        this.opponentAvatar.y = portalY
        this.opponentAvatar.setScale(0)
        this.scene.tweens.add({
          targets: this.opponentAvatar,
          ease: Phaser.Math.Easing.Quadratic.Out,
          duration: 1500,
          scale: 1,
          x: 1512,
          y: 122,
          onStart: () => {
            if (this.opponentAvatar) {
              this.animationManager.animatePokemon(
                this.opponentAvatar,
                PokemonActionState.HOP,
                false,
                false
              )
            }
          }
        })
      }

      // opponent pokemons move out of the portal
      setTimeout(() => {
        const opponent = schemaValues(this.state.players).find(
          (p) => p.id === this.player.opponentId
        )
        if (!opponent) return
        opponent.board.forEach((pokemon) => {
          if (isOnBench(pokemon)) return
          const pokemonSprite = new PokemonSprite(
            this.scene,
            portalX,
            portalY,
            pokemon,
            this.player.opponentId,
            false,
            false
          )
          pokemonSprite.setScale(0)
          this.pokemons.get(pokemonSprite.id)?.destroy()
          this.pokemons.set(pokemonSprite.id, pokemonSprite)

          const [originalX, originalY] = transformEntityCoordinates(
            pokemon.positionX,
            pokemon.positionY - 1,
            true
          )
          const delay = randomBetween(0, 300)
          this.scene.tweens.add({
            targets: pokemonSprite,
            ease: Phaser.Math.Easing.Quadratic.Out,
            delay,
            duration: 700,
            scale: 1,
            x: originalX,
            y: originalY,
            onStart: () => {
              this.animationManager.animatePokemon(
                pokemonSprite,
                PokemonActionState.HOP,
                false,
                false
              )
            }
          })
        })
      }, 1000)

      // close portal
      this.scene.tweens.add({
        targets: this.portal,
        ease: Phaser.Math.Easing.Cubic.In,
        delay: 1700,
        duration: 300,
        scale: 0,
        onComplete: () => {
          this.portal?.destroy()
          this.portal = undefined
        }
      })
    }
  }

  addChest(x: number, y: number) {
    const chestGroup = this.scene.add.group()
    const chest = this.scene.add
      .sprite(x, y, "chest", "1.png")
      .setScale(2)
      .setTint(getRegionTint(this.scene.mapName, preference("colorblindMode")))
    chestGroup.add(chest)
    chestGroup.setDepth(DEPTH.INANIMATE_OBJECTS)
    return { chest, chestGroup }
  }

  openChest(
    chestGroup: Phaser.GameObjects.Group,
    chest: Phaser.GameObjects.Sprite,
    rewards: Item[]
  ) {
    chest.anims.play("open_chest")
    rewards.forEach((item, i) => {
      const itemSprite = this.scene.add.sprite(
        chest.x,
        chest.y,
        "item",
        item + ".png"
      )
      itemSprite.setScale(0.5).setDepth(chest.depth + 1)
      const shinyEffect = this.scene.add.sprite(chest.x, chest.y, "shine")
      shinyEffect
        .setScale(2)
        .setDepth(chest.depth + 1)
        .play("shine")
      chestGroup?.addMultiple([itemSprite, shinyEffect])
      this.scene.tweens.add({
        targets: [itemSprite, shinyEffect],
        ease: Phaser.Math.Easing.Quadratic.Out,
        duration: 1000,
        y: chest.y - 48,
        x: chest.x + (i - (rewards.length - 1) / 2) * 70
      })
    })
  }

  showSupportItemsVfx(
    items: Item[],
    pokemonSprite: PokemonSprite,
    positionX: number,
    positionY: number
  ) {
    const adjacentEffectsItems = [
      Item.ABILITY_SHIELD,
      Item.GRACIDEA_FLOWER,
      Item.EFFICIENT_BANDANNA
    ]

    const shouldDisplayLeft = positionX > 0
    const shouldDisplayRight = positionX < BOARD_WIDTH - 1

    adjacentEffectsItems.forEach((item) => {
      if (items.includes(item)) {
        let statBoost: Stat | null = null
        switch (item) {
          case Item.ABILITY_SHIELD:
            statBoost = Stat.SHIELD
            break
          case Item.GRACIDEA_FLOWER:
            statBoost = Stat.SPEED
            break
          case Item.EFFICIENT_BANDANNA:
            statBoost = Stat.PP
            break
        }
        if (statBoost) {
          displayBoost(pokemonSprite, statBoost, 0, 0)
          if (shouldDisplayLeft) displayBoost(pokemonSprite, statBoost, -1, 0)
          if (shouldDisplayRight) displayBoost(pokemonSprite, statBoost, +1, 0)
        }
      }
    })
  }
}
