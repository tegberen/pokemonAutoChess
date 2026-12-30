import { t } from "i18next"
import type Phaser from "phaser"
import type { GameObjects } from "phaser"
import pkg from "../../../../../package.json"
import { RegionDetails } from "../../../../config"
import { getMusicAlt } from "../../../../config/game/music"
import type Player from "../../../../models/colyseus-models/player"
import { getPkmWithCustom } from "../../../../models/colyseus-models/pokemon-customs"
import { DungeonMusic, type DungeonPMDO } from "../../../../types/enum/Dungeon"
import { GameMode } from "../../../../types/enum/Game"
import { PkmIndex } from "../../../../types/enum/Pokemon"
import { getCustomPortraitSrc } from "../../../../utils/avatar"
import { schemaValues } from "../../../../utils/schemas"
import atlas from "../../assets/atlas.json"
import { preloadMusic } from "../../pages/utils/audio"
import { SYNTHETIC_DPS_DISPLAY } from "../../pages/component/game/synthetic-dps"
import GameScene from "../scenes/game-scene"
import { loadCompressedAtlas } from "./pokemon"
import { PORTRAIT_PACK_URL } from "./portrait-pack-url"
import {
  SURFBOARD_FRAME_HEIGHT,
  SURFBOARD_FRAME_WIDTH,
  SURFBOARD_TEXTURE
} from "./surfboard"

export default class LoadingManager {
  scene: Phaser.Scene
  loadingBar: GameObjects.Container | null = null
  statusMessage: string
  areAllFilesQueued = false

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.statusMessage = t("loading")

    this.scene.load.on("fileprogress", (file, percentComplete) => {
      this.statusMessage = t("loading_asset") + " " + file.key
    })

    this.scene.load.on("complete", () => {
      this.statusMessage = t("loading_complete")
    })

    this.preload()
  }

  async preload() {
    const scene = this.scene
    scene.load.xhr.timeout = 5000 // help avoiding failed loading of assets when server is overloaded
    scene.load.image("town_tileset", "/assets/tilesets/Town/tileset.png")
    scene.load.image("secret_bazaar", "/assets/environment/secret_bazaar.png")
    scene.load.image("guild", "/assets/environment/guild.png")
    scene.load.tilemapTiledJSON("town", "/assets/tilesets/Town/town.json")
    preloadMusic(scene, getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_0))
    preloadMusic(scene, getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_10))
    preloadMusic(scene, getMusicAlt(DungeonMusic.TREASURE_TOWN_STAGE_20))
    preloadMusic(scene, DungeonMusic.CARNIVAL_LUDICOLO)
    preloadMusic(scene, DungeonMusic.SPINDA_CAFE)
    preloadMusic(scene, DungeonMusic.WIGGLYTUFFS_GUILD)

    scene.load.image("rain", "/assets/environment/rain.png")
    scene.load.image("sand", "/assets/environment/sand.png")
    scene.load.image("wind", "/assets/environment/wind.png")
    scene.load.image("smog", "/assets/environment/smog.png")
    scene.load.image("fog", "/assets/environment/fog.png")
    scene.load.image("sun", "/assets/environment/sun.png")
    scene.load.image("clouds", "/assets/environment/clouds.png")
    scene.load.image("distort", "/assets/environment/noise.png")
    ;["lifeguard_chair", "beach_sign", "beach_tuft"].forEach((texture) =>
      scene.load.image(texture, `/assets/environment/${texture}.png`)
    )
    scene.load.spritesheet(
      SURFBOARD_TEXTURE,
      `/assets/environment/${SURFBOARD_TEXTURE}.png`,
      { frameWidth: SURFBOARD_FRAME_WIDTH, frameHeight: SURFBOARD_FRAME_HEIGHT }
    )
    scene.load.multiatlas(
      "snowflakes",
      "/assets/environment/snowflakes.json",
      "/assets/environment/"
    )

    /* money.svg sizes itself in percentages, so as an <img> it reports a
       natural size of 0 and the WebGL upload is rejected. load.svg rasterises
       it at an explicit size instead */
    scene.load.svg("money", "/assets/icons/money.svg", {
      width: 64,
      height: 64
    })
    scene.load.svg("season-tickets", "/assets/icons/season_poke.svg", {
      width: 64,
      height: 64
    })
    scene.load.image("arrowDown", "/assets/ui/arrowDown.png")
    // marker above the unit a hero blessing has chosen for this combat
    scene.load.svg("blessed-hero", "/assets/ui/strongest.svg", {
      width: 64,
      height: 64
    })
    scene.load.svg("chosen-one", "/assets/blessings/bat_mask.svg", {
      width: 64,
      height: 64
    })
    scene.load.svg(
      "critical-path-mark",
      "/assets/blessings/critical_path.svg",
      { width: 64, height: 64 }
    )
    scene.load.svg("reveille-mark", "/assets/blessings/reveille.svg", {
      width: 64,
      height: 64
    })
    scene.load.svg(
      "ignition-cooldown",
      "/assets/icons/fire_first_streak.svg",
      { width: 64, height: 64 }
    )
    scene.load.svg(
      "shiny-safeguard-mark",
      "/assets/blessings/shiny_shield.svg",
      { width: 64, height: 64 }
    )

    // icons shown on floating damage numbers dealt by board effects (no
    // attacker). Use load.svg (not load.image) so the transparent background is
    // preserved — otherwise the tint fills an opaque box instead of the shape.
    for (const [id, { icon }] of Object.entries(SYNTHETIC_DPS_DISPLAY)) {
      scene.load.svg(`effect-icon-${id}`, `/${icon}`, { width: 64, height: 64 })
    }

    // JUGGERNAUT: stat icons shown above champion feed-copies
    scene.load.image("stat-HP", "/assets/icons/HP.png")
    scene.load.image("stat-ATK", "/assets/icons/ATK.png")
    scene.load.image("stat-DEF", "/assets/icons/DEF.png")
    scene.load.image("stat-SPE_DEF", "/assets/icons/SPE_DEF.png")
    scene.load.image("stat-SPEED", "/assets/icons/SPEED.png")
    scene.load.image("stat-AP", "/assets/icons/AP.png")
    scene.load.image("stat-CRIT_CHANCE", "/assets/icons/CRIT_CHANCE.png")
    scene.load.image("stat-CRIT_POWER", "/assets/icons/CRIT_POWER.png")

    // MANIFESTATION: padlock shown above units locked to the bench
    scene.load.svg("manifestation-locked", "/assets/icons/LOCKED.svg", {
      width: 64,
      height: 64
    })
    // WILD_CARD: star tattooed under the leader
    scene.load.svg("wild-card-leader", "/assets/ui/star.svg", {
      width: 64,
      height: 64
    })

    scene.load.spritesheet({
      key: "cell",
      url: "/assets/ui/cell.png",
      frameConfig: {
        frameWidth: 64,
        frameHeight: 64,
        startFrame: 0,
        endFrame: 23
      }
    })

    scene.load.spritesheet({
      key: "board_cell",
      url: "/assets/ui/board_cell.png",
      frameConfig: {
        frameWidth: 32,
        frameHeight: 32,
        startFrame: 0,
        endFrame: 1
      }
    })

    for (const pack in atlas.packs) {
      scene.load.multiatlas(
        atlas.packs[pack].name,
        `/assets/${pack}/${atlas.packs[pack].name}.json?v=${pkg.assetsVersion}`,
        `/assets/${pack}/`
      )
    }

    loadEnvironmentMultiAtlas(this.scene)

    if (scene instanceof GameScene) {
      const players = schemaValues(scene.room?.state.players!)
      const player = players.find((p) => p.id === scene.uid) ?? players[0]
      await scene.preloadMaps(
        players
          .map((p) => p.map)
          .filter<DungeonPMDO>((map): map is DungeonPMDO => map !== "town")
      )
      preloadMusic(scene, RegionDetails[player.map].music)
      // loading it only at the win raced the rest of the loader and stayed silent
      if (scene.room?.state.gameMode === GameMode.DOUBLE_UP) {
        preloadMusic(scene, DungeonMusic.AT_THE_END_OF_THE_DAY)
      }
      preloadPortraits(this.scene, player)
    }

    // load missingno as default pokemon texture if not found
    loadCompressedAtlas(scene, "0000")
    this.areAllFilesQueued = true
  }
}

export function loadEnvironmentMultiAtlas(scene: Phaser.Scene) {
  scene.load.multiatlas(
    "portal",
    "/assets/environment/portal.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "chest",
    "/assets/environment/chest.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "shine",
    "/assets/environment/shine.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "berry_trees",
    "/assets/environment/berry_trees.json?tempcacheburst=68", //TEMP
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "flower_pots",
    "/assets/environment/flower_pots.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "ground_holes",
    "/assets/environment/ground_holes.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "loading_pokeball",
    "/assets/environment/loading_pokeball.json",
    "/assets/environment/"
  )
  scene.load.multiatlas(
    "training_bag",
    "/assets/environment/training_bag.json",
    "/assets/environment/"
  )
  scene.load.image(
    "training_bag_blue",
    "/assets/environment/training_bag/bag_blue.png"
  )
  scene.load.image(
    "training_rack_blue",
    "/assets/environment/training_bag/rack_blue.png"
  )
}

const PORTRAIT_PACK_KEY = "portrait-pack"
const PORTRAIT_PACK_TIMEOUT_MS = 30_000

// one file holds every default portrait, only the looks this player picked are
// downloaded on their own
export function preloadPortraits(scene: Phaser.Scene, player: Player) {
  const loadPortraits = (packedPortraits: Record<string, string>) => {
    Object.values(PkmIndex).forEach((index) => {
      const src = getCustomPortraitSrc(
        index,
        getPkmWithCustom(index, player.pokemonCustoms)
      )
      const packedPortrait = packedPortraits[src]
      scene.load.image(
        `portrait-${index}`,
        packedPortrait ? `data:image/png;base64,${packedPortrait}` : src
      )
    })
  }

  if (!PORTRAIT_PACK_URL) return loadPortraits({})

  const onPackLoaded = (_key: string, _type: string, pack: any) => {
    scene.load.off("loaderror", onPackError)
    scene.cache.json.remove(PORTRAIT_PACK_KEY)
    loadPortraits(pack)
  }
  const onPackError = (file: Phaser.Loader.File) => {
    if (file.key !== PORTRAIT_PACK_KEY) return
    scene.load.off("loaderror", onPackError)
    scene.load.off(`filecomplete-json-${PORTRAIT_PACK_KEY}`, onPackLoaded)
    loadPortraits({})
  }
  scene.load.once(`filecomplete-json-${PORTRAIT_PACK_KEY}`, onPackLoaded)
  scene.load.on("loaderror", onPackError)
  scene.load.json(PORTRAIT_PACK_KEY, PORTRAIT_PACK_URL, undefined, {
    responseType: "text",
    timeout: PORTRAIT_PACK_TIMEOUT_MS
  })
}
