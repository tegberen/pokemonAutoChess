import Phaser from "phaser"
import {
  BASE_PROJECTILE_SPEED,
  getRegionTint,
  RegionDetails
} from "../../../../config"
import {
  HYPER_BEAM_CHARGE_MS,
  THUNDER_MAX_STRIKES,
  THUNDER_STORM_GATHER_MS,
  THUNDER_STRIKE_STAGGER_MS
} from "../../../../config/game/abilities"
import type { DesignTiled } from "../../../../core/design"
import PokemonFactory from "../../../../models/pokemon-factory"
import { AnimationType } from "../../../../types/Animation"
import delays from "../../../../types/delays.json"
import { Ability } from "../../../../types/enum/Ability"
import type { DungeonPMDO } from "../../../../types/enum/Dungeon"
import { Orientation, Stat } from "../../../../types/enum/Game"
import type { Item } from "../../../../types/enum/Item"
import { Pkm, PkmByIndex } from "../../../../types/enum/Pokemon"
import { Status } from "../../../../types/enum/Status"
import type { Synergy } from "../../../../types/enum/Synergy"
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
import { Surfboard } from "../components/surfboard"
import {
  gatherThunderStorm,
  strikeFromThunderStorm
} from "../components/thunder-storm"
import { addTideGuardianSpot } from "../components/tide-guardian-spot"
import {
  DEFAULT_POKEMON_ANIMATION_CONFIG,
  PokemonAnimations
} from "../components/pokemon-animations"
import WeatherManager from "../components/weather-manager"
import { DEPTH } from "../depths"

const MEGA_EVOLUTION_LEAD_IN_MS = 800
const MEGA_EVOLUTION_REPLAY_MS = 6500
const HYPER_BEAM_REPLAY_MS = 2600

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
  surfboard: Surfboard | undefined
  tideGuardianSpot: Phaser.GameObjects.Image[] = []
  casterCell = { x: 3, y: 3 }
  // an animation that is no Pokemon's own ability, like a Unison follow-up
  effectOverride = ""
  waveProperties: Synergy[] = []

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

    this.load.on("progress", (value: number) => {
      this.onProgress(value)
    })
    this.load.once("complete", () => {
      this.animationManager = new AnimationManager(this)
      this.abilitiesVfxGroup = this.add.group()
      this.onComplete()
    })
  }

  create() {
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
    this.surfboard?.destroy()
    this.surfboard = undefined
    if (this.pokemonSprite) {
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
      animationName =
        this.effectOverride === "TERMINATING_TAIL"
          ? AnimationType.Idle
          : anims.ability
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
      if (surf && this.pokemonSprite) {
        this.surfboard = new Surfboard(this, this.pokemonSprite)
      }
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

  // the server sends each bolt on its own, so the viewer plays them in turn
  showThunderStorm() {
    const [targetX, targetY] = [
      this.pokemonSprite!.targetX ?? 0,
      this.pokemonSprite!.targetY ?? 0
    ]
    gatherThunderStorm(this)
    for (let strike = 0; strike < THUNDER_MAX_STRIKES; strike++) {
      this.time.delayedCall(
        THUNDER_STORM_GATHER_MS + strike * THUNDER_STRIKE_STAGGER_MS,
        () =>
          strikeFromThunderStorm(
            this,
            transformEntityCoordinates(targetX, targetY, false),
            strike
          )
      )
    }
  }

  addAbilityAnim() {
    const showAbilityAnim = (part?: string) => {
      const ability =
        part ?? (this.effectOverride || this.pokemonSprite!.pokemon.skill)
      if (this.pokemonSprite!.pokemon.name === Pkm.MEGA_AMPHAROS) {
        return this.showThunderStorm()
      }
      if (ability === "TERMINATING_TAIL") {
        this.animationManager?.play(this.pokemonSprite!, AnimationType.Shoot, {
          lock: true,
          repeat: 0
        })
      }
      // a level-3 wave rising toward the dummy, with the picked properties
      const isTidalWave = ability === "TIDAL_WAVE"
      displayAbility({
        scene: this,
        pokemonsOnBoard: [this.target!, this.pokemonSprite!],
        casterId: this.pokemonSprite!.id,
        ability,
        orientation: isTidalWave
          ? Orientation.UP
          : this.pokemonSprite!.orientation,
        positionX: this.pokemonSprite!.positionX,
        positionY: this.pokemonSprite!.positionY,
        targetX: this.pokemonSprite!.targetX ?? -1,
        targetY: isTidalWave ? 2 : (this.pokemonSprite!.targetY ?? -1),
        flip: this.pokemonSprite!.flip,
        ap: 0,
        waveSynergies: isTidalWave ? this.waveProperties : undefined
      })
    }
    // the server sends the charge on its own, before the shot
    const isHyperBeam =
      (this.effectOverride || this.pokemonSprite!.pokemon.skill) ===
      Ability.HYPER_BEAM
    const showCast = () => {
      if (!isHyperBeam) return showAbilityAnim()
      showAbilityAnim("HYPER_BEAM_CHARGE")
      this.time.delayedCall(HYPER_BEAM_CHARGE_MS, () => {
        if (this.pokemonSprite?.active) showAbilityAnim()
      })
    }
    showCast()
    this.attackAnimInterval = setInterval(
      showCast,
      (isHyperBeam ? HYPER_BEAM_REPLAY_MS : 2000) / this.replayTimeScale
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
