import Phaser from "phaser"
import {
  BASE_PROJECTILE_SPEED,
  getRegionTint,
  RegionDetails
} from "../../../../config"
import type { DesignTiled } from "../../../../core/design"
import PokemonFactory from "../../../../models/pokemon-factory"
import { AnimationType } from "../../../../types/Animation"
import delays from "../../../../types/delays.json"
import type { DungeonPMDO } from "../../../../types/enum/Dungeon"
import { Orientation, Stat } from "../../../../types/enum/Game"
import type { Item } from "../../../../types/enum/Item"
import { Pkm, PkmByIndex } from "../../../../types/enum/Pokemon"
import { Status } from "../../../../types/enum/Status"
import { Weather } from "../../../../types/enum/Weather"
import { logger } from "../../../../utils/logger"
import { max } from "../../../../utils/number"
import { OrientationVector } from "../../../../utils/orientation"
import { playMusic, preloadMusic } from "../../pages/utils/audio"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import { preference } from "../../preferences"
import AnimationManager from "../animation-manager"
import {
  clearAbilityAnimations,
  displayAbility,
  displayHit
} from "../components/abilities-animations"
import LoadingManager from "../components/loading-manager"
import {
  getFormBeforeMegaEvolution,
  lookOf
} from "../components/mega-evolution-animation"
import PokemonSprite, { resetSpriteCounts } from "../components/pokemon"
import { addTideGuardianSpot } from "../components/tide-guardian-spot"
import {
  DEFAULT_POKEMON_ANIMATION_CONFIG,
  PokemonAnimations
} from "../components/pokemon-animations"
import WeatherManager from "../components/weather-manager"
import { DEPTH } from "../depths"

const MEGA_EVOLUTION_LEAD_IN_MS = 800
const MEGA_EVOLUTION_REPLAY_MS = 6500
const SURFBOARD_DECK_WIDTH_IN_PIXELS = 50
const SURFBOARD_DECK_TO_BODY_WIDTH = 1.6
const FEET_SHARE_OF_BODY_HEIGHT = 0.2
const SURFBOARD_EXTRA_TILT_RADIANS = 0.2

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

type Boost =
  | "BOOST/ATK"
  | "BOOST/AP"
  | "BOOST/DEF"
  | "BOOST/SPE_DEF"
  | "BOOST/SHIELD"
  | "BOOST/SPEED"

export class DebugScene extends Phaser.Scene {
  height: number
  width: number
  animationManager: AnimationManager | null = null
  loadingManager: LoadingManager | null = null
  weatherManager: WeatherManager | undefined
  onProgress: (value: number) => void
  onComplete: () => void
  pokemonSprite?: PokemonSprite
  target?: PokemonSprite
  uid = "debug"
  mapName: DungeonPMDO | "town" = "town"
  tilemap: DesignTiled | undefined
  map: Phaser.Tilemaps.Tilemap | undefined
  colorFilter: Phaser.GameObjects.Rectangle | null = null
  music: Phaser.Sound.WebAudioSound | null = null
  attackAnimInterval: ReturnType<typeof setInterval> | undefined
  abilitiesVfxGroup: Phaser.GameObjects.Group | undefined
  landscape: Phaser.GameObjects.Sprite[] = []
  megaEvolutionLoop: Phaser.Time.TimerEvent | undefined
  replayTimeScale = 1
  surfboardFoamLoop: Phaser.Time.TimerEvent | undefined
  tideGuardianSpot: Phaser.GameObjects.Image[] = []
  casterCell = { x: 3, y: 3 }
  // an animation that is no Pokemon's own ability, like a Unison follow-up
  effectOverride = ""

  constructor(
    height: number,
    width: number,
    onProgress: (value: number) => void,
    onComplete: () => void
  ) {
    super()
    this.height = height
    this.width = width
    this.onProgress = onProgress
    this.onComplete = onComplete
  }

  preload() {
    resetSpriteCounts()
    this.loadingManager = new LoadingManager(this)
    this.load.spritesheet("surfboard", "/assets/environment/surfboard.png", {
      frameWidth: 62,
      frameHeight: 30
    })

    this.load.on("progress", (value: number) => {
      this.onProgress(value)
    })
    this.load.once("complete", () => {
      this.animationManager = new AnimationManager(this)
      this.onComplete()
    })
  }

  create() {
    this.abilitiesVfxGroup = this.add.group()
    this.weatherManager = new WeatherManager(this)
  }

  // the town map without its music, so effects show on the real 6x8 board
  showTownBoard(visible: boolean) {
    // from the bottom left corner a cast crosses the whole board in view
    this.casterCell = visible ? { x: 0, y: 0 } : { x: 3, y: 3 }
    if (!this.map && visible) {
      this.map = this.add.tilemap("town")
      const tileset = this.map.addTilesetImage("town_tileset", "town_tileset")!
      ;["layer0", "layer1", "layer2"].forEach((layer) =>
        this.map
          ?.createLayer(layer, tileset, 0, 0)
          ?.setScale(2, 2)
          .setDepth(DEPTH.GROUND)
      )
    }
    this.map?.layers.forEach((layer) =>
      layer.tilemapLayer?.setVisible(visible)
    )
  }

  setReplayTimeScale(timeScale: number) {
    this.replayTimeScale = timeScale
    this.tweens.timeScale = timeScale
    this.time.timeScale = timeScale
    this.anims.globalTimeScale = timeScale
  }

  updateSprite(
    pkm: Pkm,
    orientation: Orientation,
    animationType: string,
    status: Status | "",
    shiny: boolean,
    awakening: Item | "" = "",
    surf = false
  ) {
    this.surfboardFoamLoop?.remove()
    if (this.pokemonSprite) {
      this.tweens.killTweensOf(this.pokemonSprite.list)
      this.pokemonSprite.destroy()
    }
    clearAbilityAnimations(this)
    if (this.target) {
      this.target.destroy()
      clearInterval(this.attackAnimInterval)
    }
    this.megaEvolutionLoop?.remove()
    if (animationType === "MegaEvolution") {
      this.pokemonSprite = undefined
      this.playMegaEvolutionLoop(pkm, orientation, shiny)
      return
    }
    const [px, py] = transformEntityCoordinates(
      this.casterCell.x,
      this.casterCell.y,
      false
    )
    this.pokemonSprite = new PokemonSprite(
      this,
      px,
      py,
      PokemonFactory.createPokemonFromName(pkm, { shiny }),
      "debug",
      false,
      false
    )
    this.pokemonSprite.orientation = orientation
    this.pokemonSprite.pokemon.positionX = this.casterCell.x
    this.pokemonSprite.pokemon.positionY = this.casterCell.y
    this.pokemonSprite.setDepth(DEPTH.POKEMON)

    this.pokemonSprite.sprite.setTint(
      getRegionTint(this.mapName, preference("colorblindMode"))
    )

    let animationName = AnimationType[animationType]
    const anims = {
      ...DEFAULT_POKEMON_ANIMATION_CONFIG,
      ...(PokemonAnimations[pkm] ?? {})
    }
    if (animationType === "Attack") {
      animationName = anims.attack
      this.showTarget()
      this.addAttackAnim()
    }
    if (animationType === "Ability") {
      animationName = anims.ability
      this.showTarget()
      this.addAbilityAnim()
    }
    if (animationType === "Emote") {
      animationName = anims.emote
    }
    if (animationType === "Hop") {
      animationName = anims.hop
    }
    if (animationType === "Hurt") {
      animationName = anims.hurt
    }
    if (animationType === "Sleep") {
      animationName = anims.sleep
    }
    if (animationType === "Eat") {
      animationName = anims.eat
    }

    this.pokemonSprite.once("loaded", () => {
      try {
        this.animationManager?.play(this.pokemonSprite!, animationName, {
          repeat: -1
        })
      } catch (err) {
        logger.error(
          `Error playing animation ${this.pokemonSprite!.name} ${animationType}: ${animationName}`,
          err
        )
      }
      this.applyStatusAnimation(status)
      if (awakening !== "") {
        this.pokemonSprite?.setAwakening(3, "", awakening)
      }
      if (surf) this.rideSurfboard(orientation)
    })
  }

  rideSurfboard(orientation: Orientation) {
    const pokemonSprite = this.pokemonSprite
    if (!pokemonSprite) return
    const facesLeft = [
      Orientation.LEFT,
      Orientation.UPLEFT,
      Orientation.DOWNLEFT,
      Orientation.DOWN
    ].includes(orientation)
    const ridesUp = [
      Orientation.UP,
      Orientation.UPLEFT,
      Orientation.UPRIGHT
    ].includes(orientation)
    const ridesDown = [
      Orientation.DOWN,
      Orientation.DOWNLEFT,
      Orientation.DOWNRIGHT
    ].includes(orientation)
    const foamFrames = ridesUp ? [5, 6] : ridesDown ? [2, 4] : [0, 1]
    const body = measureVisibleBody(pokemonSprite.sprite)
    const surfboardScale = Math.max(
      2,
      (body.width * SURFBOARD_DECK_TO_BODY_WIDTH) /
        SURFBOARD_DECK_WIDTH_IN_PIXELS
    )
    const surfboard = this.add
      .sprite(body.centerX, body.bottomY, "surfboard", foamFrames[0])
      .setScale(surfboardScale)
      .setFlipX(facesLeft)
    // the sheet has no nose-on view, so straight up or down rides a steeper
    // diagonal
    if (orientation === Orientation.DOWN || orientation === Orientation.UP) {
      surfboard.setRotation(-SURFBOARD_EXTRA_TILT_RADIANS)
    }
    pokemonSprite.shadow?.setAlpha(0)
    const riderIndex = pokemonSprite.getIndex(pokemonSprite.sprite)
    pokemonSprite.addAt(surfboard, riderIndex)
    // the chop jolts board and rider back by one board pixel on every foam
    // frame, and the bob moves in whole board pixels, never smoothly
    const boardPixel = Math.round(surfboardScale)
    const joltBackward = facesLeft ? boardPixel : -boardPixel
    let foamFrameIndex = 0
    this.surfboardFoamLoop = this.time.addEvent({
      delay: 200,
      loop: true,
      callback: () => {
        foamFrameIndex = (foamFrameIndex + 1) % foamFrames.length
        surfboard.setFrame(foamFrames[foamFrameIndex])
        const joltX = foamFrameIndex === 0 ? 0 : joltBackward
        surfboard.x = body.centerX + joltX
        pokemonSprite.sprite.x = joltX
      }
    })
    this.tweens.add({
      targets: [pokemonSprite.sprite, surfboard],
      y: `-=${2 * boardPixel}`,
      yoyo: true,
      repeat: -1,
      duration: 400,
      ease: "Stepped",
      easeParams: [2]
    })
  }

  // the form before the Mega idles briefly, then evolves, over and over
  playMegaEvolutionLoop(pkm: Pkm, orientation: Orientation, shiny: boolean) {
    const evolve = () => {
      this.pokemonSprite?.destroy()
      const before = this.addIdleSprite(
        getFormBeforeMegaEvolution(pkm) ?? pkm,
        orientation,
        shiny
      )
      this.time.delayedCall(MEGA_EVOLUTION_LEAD_IN_MS, () => {
        if (this.pokemonSprite !== before) return
        const look = lookOf(before.sprite)
        before.destroy()
        this.addIdleSprite(pkm, orientation, shiny).megaEvolutionAnimation(look)
      })
    }
    evolve()
    this.megaEvolutionLoop = this.time.addEvent({
      delay: MEGA_EVOLUTION_REPLAY_MS,
      loop: true,
      callback: evolve
    })
  }

  addIdleSprite(pkm: Pkm, orientation: Orientation, shiny: boolean) {
    const [px, py] = transformEntityCoordinates(3, 3, false)
    const pokemonSprite = new PokemonSprite(
      this,
      px,
      py,
      PokemonFactory.createPokemonFromName(pkm, { shiny }),
      "debug",
      false,
      false
    )
    pokemonSprite.orientation = orientation
    pokemonSprite.setDepth(DEPTH.POKEMON)
    pokemonSprite.once("loaded", () => {
      this.animationManager?.play(pokemonSprite, AnimationType.Idle, {
        repeat: -1
      })
    })
    this.pokemonSprite = pokemonSprite
    return pokemonSprite
  }

  updateMap(mapName: DungeonPMDO | "town"): Promise<void> {
    if (this.map) this.map.destroy()
    this.tideGuardianSpot.forEach((piece) => piece.destroy())

    this.mapName = mapName
    if (mapName === "town") {
      return new Promise((resolve) => {
        this.map = this.add.tilemap("town")
        const tileset = this.map.addTilesetImage(
          "town_tileset",
          "town_tileset"
        )!
        this.map.createLayer("layer0", tileset, 0, 0)?.setScale(2, 2).setDepth(DEPTH.GROUND)
        this.map.createLayer("layer1", tileset, 0, 0)?.setScale(2, 2).setDepth(DEPTH.GROUND)
        this.map.createLayer("layer2", tileset, 0, 0)?.setScale(2, 2).setDepth(DEPTH.GROUND)
        playMusic(this as any, RegionDetails[mapName].music)
        resolve()
      })
    }

    return fetch(`/tilemap/${mapName}`)
      .then((res) => res.json())
      .then((tilemap: DesignTiled) => {
        this.tilemap = tilemap
        return new Promise((resolve) => {
          this.load.reset()
          tilemap.tilesets.forEach((t) => {
            //logger.debug(`loading tileset ${t.image}`)
            this.load.image(
              mapName + "/" + t.name,
              "/assets/tilesets/" + mapName + "/" + t.image
            )
          })
          this.load.tilemapTiledJSON(mapName, tilemap)
          preloadMusic(this, RegionDetails[mapName].music)
          this.load.once("complete", resolve)
          this.load.start()
        })
      })
      .then(() => {
        const map = this.make.tilemap({ key: mapName })
        this.map = map
        this.tilemap!.layers.forEach((layer) => {
          const tileset = map.addTilesetImage(
            layer.name,
            mapName + "/" + layer.name
          )!
          map
            .createLayer(layer.name, tileset, 0, 0)
            ?.setScale(2, 2)
            .setDepth(DEPTH.GROUND)
        })
        playMusic(this as any, RegionDetails[mapName].music)
        this.tideGuardianSpot = addTideGuardianSpot(
          this,
          false,
          getRegionTint(this.mapName, preference("colorblindMode"))
        )
      })
      .then(() => {
        this.updateSprite(Pkm.SMEARGLE, Orientation.DOWNLEFT, "Idle", "", false)
        this.updateLandscape()
      })
  }

  updateColorFilter({
    red,
    green,
    blue,
    alpha
  }: {
    red: number
    green: number
    blue: number
    alpha: number
  }) {
    this.colorFilter?.destroy()
    this.colorFilter = this.add.existing(
      new Phaser.GameObjects.Rectangle(
        this,
        1500,
        1000,
        3000,
        2000,
        new Phaser.Display.Color(red, green, blue).color,
        alpha / 100
      ).setDepth(DEPTH.WEATHER_FX)
    )
  }

  updateLandscape() {
    if (!this.map) return
    const tint = getRegionTint(this.mapName, preference("colorblindMode"))
    this.landscape.forEach((sprite) => sprite.destroy())
    this.landscape = [
      this.scene.scene.add.sprite(850, 600, "ground_holes", `trench3.png`),
      this.scene.scene.add.sprite(1200, 600, "ground_holes", `hole5.png`),
      this.scene.scene.add.sprite(
        420,
        660,
        "berry_trees",
        "ASPEAR_BERRY_4.png"
      ),
      this.scene.scene.add.sprite(
        360,
        660,
        "berry_trees",
        "BABIRI_BERRY_6.png"
      ),
      this.scene.scene.add.sprite(
        300,
        660,
        "berry_trees",
        "LIECHI_BERRY_3.png"
      ),
      this.scene.scene.add.sprite(320, 580, "flower_pots", "BLUE.png"),
      this.scene.scene.add.sprite(420, 580, "flower_pots", "PINK.png")
    ]
    this.landscape.forEach((sprite) =>
      sprite.setScale(2).setTint(tint).setDepth(DEPTH.GROUND_DECORATION)
    )
  }

  applyStatusAnimation(
    status: Status | Boost | "BALM_MUSHROOM" | "POISONNED_BADLY" | ""
  ) {
    if (this.pokemonSprite) {
      this.pokemonSprite.sprite.setTint(
        getRegionTint(this.mapName, preference("colorblindMode"))
      )
      this.pokemonSprite.removePoison()
      this.pokemonSprite.removeSleep()
      this.pokemonSprite.removeBurn()
      this.pokemonSprite.removeSilence()
      this.pokemonSprite.removeFatigue()
      this.pokemonSprite.removeConfusion()
      this.pokemonSprite.removeFreeze()
      this.pokemonSprite.removeProtect()
      this.pokemonSprite.removeWound()
      this.pokemonSprite.removeResurrection()
      this.pokemonSprite.removeParalysis()
      this.pokemonSprite.removePokerus()
      this.pokemonSprite.removeLocked()
      this.pokemonSprite.removeBlinded()
      this.pokemonSprite.removeArmorReduction()
      this.pokemonSprite.removeCharm()
      this.pokemonSprite.removeRuneProtect()
      this.pokemonSprite.removePossessed()
      this.pokemonSprite.removeReflectShieldAnim()
      this.pokemonSprite.removeFlinch()
      this.pokemonSprite.removeCurse()
      this.pokemonSprite.removeElectricField()
      this.pokemonSprite.removePsychicField()
      this.pokemonSprite.removeGrassField()
      this.pokemonSprite.removeFairyField()

      if (status === Status.POISONNED) {
        this.pokemonSprite.addPoison(1)
      }
      if (status === "POISONNED_BADLY") {
        this.pokemonSprite.addPoison(3)
      }
      if (status === Status.SLEEP) {
        this.pokemonSprite.addSleep()
      }
      if (status === Status.BURN) {
        this.pokemonSprite.addBurn()
      }
      if (status == Status.SILENCE) {
        this.pokemonSprite.addSilence()
      }
      if (status == Status.FATIGUE) {
        this.pokemonSprite.addFatigue()
      }
      if (status == Status.CONFUSION) {
        this.pokemonSprite.addConfusion()
      }
      if (status == Status.FREEZE) {
        this.pokemonSprite.addFreeze()
      }
      if (status == Status.PROTECT) {
        this.pokemonSprite.addProtect()
      }
      if (status == Status.WOUND) {
        this.pokemonSprite.addWound()
      }
      if (status == Status.RESURRECTION) {
        this.pokemonSprite.addResurrection()
      }
      if (status == Status.RESURRECTING) {
        this.pokemonSprite.resurrectAnimation()
      }
      if (status == Status.PARALYSIS) {
        this.pokemonSprite.addParalysis()
      }
      if (status == Status.POKERUS) {
        this.pokemonSprite.addPokerus()
      }
      if (status == Status.ARMOR_BREAK) {
        this.pokemonSprite.addArmorReduction()
      }
      if (status == Status.CHARM) {
        this.pokemonSprite.addCharm()
      }
      if (status === Status.FLINCH) {
        this.pokemonSprite.addFlinch()
      }
      if (status === Status.CURSE) {
        this.pokemonSprite.addCurse()
      }
      if (status == Status.RUNE_PROTECT) {
        this.pokemonSprite.addRuneProtect()
      }
      if (status == Status.RAGE) {
        this.pokemonSprite.addRageEffect()
      }
      if (status == Status.LOCKED) {
        this.pokemonSprite.addLocked()
      }
      if (status == Status.POSSESSED) {
        this.pokemonSprite.addPossessed()
      }
      if (status == Status.BLINDED) {
        this.pokemonSprite.addBlinded()
      }
      if (status == Status.SPIKY_SHIELD) {
        this.pokemonSprite.addReflectShieldAnim()
      }
      if (status == Status.MAGIC_BOUNCE) {
        this.pokemonSprite.addReflectShieldAnim(0xffa0ff)
      }
      if (status == Status.REFLECT) {
        this.pokemonSprite.addReflectShieldAnim(0xff3030)
      }
      if (status == Status.ELECTRIC_FIELD) {
        this.pokemonSprite.addElectricField()
      }
      if (status == Status.PSYCHIC_FIELD) {
        this.pokemonSprite.addPsychicField()
      }
      if (status == Status.GRASS_FIELD) {
        this.pokemonSprite.addGrassField()
      }
      if (status == Status.FAIRY_FIELD) {
        this.pokemonSprite.addFairyField()
      }
      if (status === "BALM_MUSHROOM") {
        this.pokemonSprite.addBalmMushroomEffect()
      }
      if (status === "BOOST/ATK") {
        this.pokemonSprite.displayBoost(Stat.ATK, true)
      }
      if (status === "BOOST/AP") {
        this.pokemonSprite.displayBoost(Stat.AP, true)
      }
      if (status === "BOOST/DEF") {
        this.pokemonSprite.displayBoost(Stat.DEF, true)
      }
      if (status === "BOOST/SPE_DEF") {
        this.pokemonSprite.displayBoost(Stat.SPE_DEF, true)
      }
      if (status === "BOOST/SHIELD") {
        this.pokemonSprite.displayBoost(Stat.SHIELD, true)
      }
      if (status === "BOOST/SPEED") {
        this.pokemonSprite.displayBoost(Stat.SPEED, true)
      }
    }
  }

  showTarget() {
    const or = this.pokemonSprite!.orientation
    const range = max(2)(this.pokemonSprite!.pokemon.range)
    const tx = this.pokemonSprite!.positionX + OrientationVector[or][0] * range
    const ty = this.pokemonSprite!.positionY + OrientationVector[or][1] * range
    this.pokemonSprite!.targetX = tx
    this.pokemonSprite!.targetY = ty
    const [rtx, rty] = transformEntityCoordinates(tx, ty, false)
    this.target = new PokemonSprite(
      this,
      rtx,
      rty,
      PokemonFactory.createPokemonFromName(Pkm.SUBSTITUTE),
      "debug",
      false,
      false
    )
    this.target.pokemon.positionX = tx
    this.target.pokemon.positionY = ty
    this.animationManager?.play(this.target, AnimationType.Idle, { repeat: -1 })
  }

  addAttackAnim() {
    const attack = () => {
      if (!this.pokemonSprite) return
      const speed = this.pokemonSprite.pokemon.speed
      const attackDuration = 1000 / (0.4 + speed * 0.007)
      const d = delays[this.pokemonSprite.pokemon.index]?.d || 18 // number of frames before hit
      const t = delays[this.pokemonSprite.pokemon.index]?.t || 36 // total number of frames in the animation

      const delayBeforeShoot = max(attackDuration / 2)((attackDuration * d) / t)
      const distance = this.pokemonSprite.pokemon.range
      const travelTime =
        (distance * 1000) / (BASE_PROJECTILE_SPEED * (1 + speed / 100))

      this.pokemonSprite.attackAnimation(
        this.pokemonSprite.targetX || 0,
        this.pokemonSprite.targetY || 0,
        delayBeforeShoot,
        travelTime,
        () => {
          if (!this.pokemonSprite) return
          const [x, y] = transformEntityCoordinates(
            this.pokemonSprite.targetX || 0,
            this.pokemonSprite.targetY || 0,
            false
          )
          displayHit(
            this,
            PokemonAnimations[PkmByIndex[this.pokemonSprite.pokemon.index]]
              ?.hitSprite ?? DEFAULT_POKEMON_ANIMATION_CONFIG.hitSprite,
            x,
            y,
            false
          )
        }
      )
    }
    attack()
    this.attackAnimInterval = setInterval(
      attack,
      2000 / this.replayTimeScale
    )
  }

  addAbilityAnim() {
    const showAbilityAnim = () => {
      displayAbility({
        scene: this,
        pokemonsOnBoard: [this.target!, this.pokemonSprite!],
        casterId: this.pokemonSprite!.id,
        ability: this.effectOverride || this.pokemonSprite!.pokemon.skill,
        orientation: this.pokemonSprite!.orientation,
        positionX: this.pokemonSprite!.positionX,
        positionY: this.pokemonSprite!.positionY,
        targetX: this.pokemonSprite!.targetX ?? -1,
        targetY: this.pokemonSprite!.targetY ?? -1,
        flip: this.pokemonSprite!.flip,
        ap: 0
      })
    }
    showAbilityAnim()
    this.attackAnimInterval = setInterval(
      showAbilityAnim,
      2000 / this.replayTimeScale
    )
  }

  shakeCamera(options?: { intensity?: number; duration?: number }) {
    this.cameras.main.shake(
      options?.duration ?? 250,
      options?.intensity ?? 0.01
    )
  }

  setWeather(weather: Weather | "dawn" | "sunset" | "nighttime") {
    if (!this.weatherManager) return
    this.weatherManager.clearWeather()
    if (weather === Weather.RAIN) {
      this.weatherManager.addRain()
    } else if (weather === Weather.ZENITH) {
      this.weatherManager.addSun()
    } else if (weather === Weather.DROUGHT) {
      this.weatherManager.addDrought()
    } else if (weather === Weather.SANDSTORM) {
      this.weatherManager.addSandstorm()
    } else if (weather === Weather.SNOW) {
      this.weatherManager.addSnow()
    } else if (weather === Weather.NIGHT) {
      this.weatherManager.addNight()
    } else if (weather === Weather.BLOODMOON) {
      this.weatherManager.addBloodMoon()
    } else if (weather === Weather.WINDY) {
      this.weatherManager.addWind()
    } else if (weather === Weather.STORM) {
      this.weatherManager.addStorm()
    } else if (weather === Weather.MISTY) {
      this.weatherManager.addMist()
    } else if (weather === Weather.SMOG) {
      this.weatherManager.addSmog()
    } else if (weather === Weather.MURKY) {
      this.weatherManager.addMurky()
    } else if (weather === Weather.MAGNET_STORM) {
      this.weatherManager.addAurora()
    } else if (weather === Weather.PLAGUE) {
      this.weatherManager.addPlague()
    } else if (weather === Weather.ECLIPSE) {
      this.weatherManager.addEclipse()
    } else if (weather === Weather.FLOOD) {
      this.weatherManager.addFlood()
    } else if (weather === Weather.ELDER_STORM) {
      this.weatherManager.addElderStorm()
    } else if (weather === Weather.DISTORTION) {
      this.weatherManager.addDistortion()
    } else if (weather === Weather.METEOR_SHOWER) {
      this.weatherManager.addMeteorShower()
    } else if (weather === Weather.CLOUDY) {
      this.weatherManager.addCloudy()
    } else if (weather === Weather.TERRAIN) {
      this.weatherManager.addHardTerrain()
    } else if (weather === Weather.BLOSSOM) {
      this.weatherManager.addBlossom()
    } else if (weather === Weather.ZEN_ZONE) {
      this.weatherManager.addZenZone()
    } else if (weather === "dawn") {
      this.weatherManager.setTownDaytime(0)
    } else if (weather === "sunset") {
      this.weatherManager.setTownDaytime(20)
    } else if (weather === "nighttime") {
      this.weatherManager.setTownDaytime(30)
    }
  }
}
