import {
  AVATAR_SPAWN_WORLD_X,
  AVATAR_WALL_GAP_HALF_WIDTH,
  MAP_TILE_SIZE,
  type Mask,
  TerrainType,
  TIDE_GUARDIAN_ISLAND_RECT
} from "../config"
import type { DungeonPMDO } from "../types/enum/Dungeon"
import { logger } from "../utils/logger"
import Masker from "./masker"
import Terrain from "./terrain"
import Tileset, { type TilesetTiled } from "./tileset"

export type LayerTiled = {
  data: number[]
  height: number
  id: number
  name: string
  opacity: number
  type: string
  visible: boolean
  width: number
  x: number
  y: number
}

export type DesignTiled = {
  compressionlevel: number
  height: number
  infinite: boolean
  layers: LayerTiled[]
  nextlayerid: number
  nextobjectid: number
  orientation: string
  renderorder: string
  tiledversion: string
  tileheight: number
  tilesets: TilesetTiled[]
  tilewidth: number
  type: string
  version: string
  width: number
}

export type TileMapping = {
  id: number
  layerId: string
}

export default class Design {
  id: DungeonPMDO
  terrain: TerrainType[][] = []
  bitmask: Mask[][] = []
  layers: TileMapping[][] = []
  width = 50
  height = 32
  frequency: number
  persistance: number
  tileset: Tileset
  /* x2 reaches one tile past the board so the bench has ground under a ninth
     slot on its right, which the PARK_BENCH blessing unlocks */
  arenaRect: [x1: number, y1: number, x2: number, y2: number] = [13, 2, 30, 18]
  /* starts at 13 rather than 14 so the row is centred on the board: tiles
     13..28 span world 624..1392, whose middle is 1008, the same middle the
     board and the avatars use. Starting at 14 put the centre half a tile right,
     which left the two halves either side of the avatar gap uneven. */
  wallRect: [x1: number, y1: number, x2: number, y2: number] = [13, 15, 28, 15]

  constructor(
    id: DungeonPMDO,
    frequency: number,
    persistance: number,
    width?: number,
    height?: number,
    arenaRect?: [x1: number, y1: number, x2: number, y2: number],
    wallRect?: [x1: number, y1: number, x2: number, y2: number]
  ) {
    this.id = id
    this.frequency = frequency
    this.persistance = persistance
    this.width = width ?? this.width
    this.height = height ?? this.height
    this.arenaRect = arenaRect ?? this.arenaRect
    this.wallRect = wallRect ?? this.wallRect
    this.tileset = new Tileset(this.id)
    this.create()
  }

  create() {
    this.generateTerrain()
    this.generateMask()
    this.generateLayers()
  }

  generateTerrain() {
    const t = new Terrain(
      this.width,
      this.height,
      this.frequency,
      this.persistance
    )
    const generation = t.terrain

    for (let i = 0; i < this.height; i++) {
      const row: number[] = []
      for (let j = 0; j < this.width; j++) {
        const v = generation[i][j]
        if (v > 0.66) {
          row.push(TerrainType.WALL)
        } else if (v > 0.33) {
          row.push(TerrainType.GROUND)
        } else {
          row.push(TerrainType.WATER)
        }
      }
      this.terrain.push(row)
    }

    for (let i = this.arenaRect[0]; i <= this.arenaRect[2]; i++) {
      for (let j = this.arenaRect[1]; j <= this.arenaRect[3]; j++) {
        if (j in this.terrain && i in this.terrain[j]) {
          this.terrain[j][i] = TerrainType.GROUND
        } else {
          logger.error(`Arena rect is out of terrain`, {
            arenaRect: this.arenaRect,
            width: this.width,
            height: this.height
          })
        }
      }
    }

    for (let i = this.wallRect[0]; i <= this.wallRect[2]; i++) {
      /* leave a gap where the players' avatars stand, so they are not spawned
         on top of the wall */
      const inAvatarGap =
        i * MAP_TILE_SIZE <
          AVATAR_SPAWN_WORLD_X + AVATAR_WALL_GAP_HALF_WIDTH &&
        (i + 1) * MAP_TILE_SIZE >
          AVATAR_SPAWN_WORLD_X - AVATAR_WALL_GAP_HALF_WIDTH
      for (let j = this.wallRect[1]; j <= this.wallRect[3]; j++) {
        if (j in this.terrain && i in this.terrain[j]) {
          if (
            !inAvatarGap &&
            (i === this.wallRect[0] ||
              j === this.wallRect[1] ||
              i === this.wallRect[2] ||
              j === this.wallRect[3])
          ) {
            this.terrain[j][i] = TerrainType.WALL
          }
        } else {
          logger.error(`Wall rect is out of terrain`, {
            wallRect: this.wallRect,
            width: this.width,
            height: this.height
          })
        }
      }
    }

    /* scouting avatars slot: the column of players watching this board. The two
       3x3 corners that used to stand the player and their opponent are gone,
       since both now walk the arena from the gap in the wall */
    for (let y = 4; y < 12; y++) this.terrain[y][31] = TerrainType.GROUND

    // berry tree slots
    this.terrain[14][8] = TerrainType.GROUND
    this.terrain[14][7] = TerrainType.GROUND
    this.terrain[14][6] = TerrainType.GROUND

    // flower pots slots: two rows of pots spanning tiles x 4-10, y 8-12 once the
    // flower sprite above each pot and its item column to the right are counted,
    // carried down to y 13 so the garden joins the berry tree row below it
    this.drawGroundRect(4, 8, 7, 6, false)

    // training bag slot
    this.drawGroundRect(11, 16, 2, 2, false)

    // smeargle slot
    this.terrain[8][31] = TerrainType.GROUND

    this.drawTideGuardianIsland()
  }

  drawTideGuardianIsland() {
    const [x, y, width, height] = TIDE_GUARDIAN_ISLAND_RECT
    for (let i = x - 1; i <= x + width; i++) {
      for (let j = y - 1; j <= y + height; j++) {
        if (!(j in this.terrain && i in this.terrain[j])) continue
        const isShore =
          i === x - 1 || i === x + width || j === y - 1 || j === y + height
        this.terrain[j][i] = isShore ? TerrainType.WATER : TerrainType.GROUND
      }
    }
  }

  drawGroundRect(
    x: number,
    y: number,
    width: number,
    height: number,
    addWalls = true
  ) {
    for (let i = x; i < x + width; i++) {
      for (let j = y; j < y + height; j++) {
        if (j in this.terrain && i in this.terrain[j]) {
          this.terrain[j][i] =
            addWalls &&
            (i === x || i === x + width - 1 || j === y || j === y + height - 1)
              ? TerrainType.WALL
              : TerrainType.GROUND
        }
      }
    }
  }

  generateMask() {
    const masker = new Masker()
    for (let i = 0; i < this.height; i++) {
      const row = new Array<Mask>()
      for (let j = 0; j < this.width; j++) {
        row.push(masker.mask8bits(this.terrain, i, j))
      }
      this.bitmask.push(row)
    }
  }

  // generateLayers() {
  //   this.meta
  //   this.layers.push()
  // }

  generateLayers() {
    for (let i = 0; i < this.height; i++) {
      for (let j = 0; j < this.width; j++) {
        const tileMapping = this.tileset.getTilemapId(
          this.terrain[i][j],
          this.bitmask[i][j]
        )
        this.layers.push(tileMapping)
      }
    }
  }

  exportLayerToTiled() {
    const layerNames = this.getLayerNames()
    return layerNames.map((name, index) => ({
      data: this.getDataLayer(name),
      height: this.height,
      id: index + 1,
      name: name,
      opacity: 1,
      type: "tilelayer",
      visible: true,
      width: this.width,
      x: 0,
      y: 0
    }))
  }

  getDataLayer(layerId: string) {
    return this.layers.map((tileMapping) =>
      tileMapping.find((v) => v.layerId === layerId)
        ? tileMapping.find((v) => v.layerId === layerId)!.id
        : 0
    )
  }

  getLayerNames() {
    const names = new Array<string>()
    this.layers.forEach((layer) =>
      layer.forEach((tileMapping) => {
        if (!names.includes(tileMapping.layerId)) {
          names.push(tileMapping.layerId)
        }
      })
    )
    return names
  }

  exportToTiled() {
    return {
      compressionlevel: -1,
      height: this.height,
      infinite: false,
      layers: this.exportLayerToTiled(),
      nextlayerid: 2,
      nextobjectid: 1,
      orientation: "orthogonal",
      renderorder: "right-down",
      tiledversion: "1.7.2",
      tileheight: 24,
      tilesets: this.tileset.exportToTiled(),
      tilewidth: 24,
      type: "map",
      version: "1.10",
      width: this.width
    } as DesignTiled
  }
}

export function initTilemap(mapName: DungeonPMDO): DesignTiled {
  if (!mapName) {
    logger.error("Invalid map name provided to initTilemap", { mapName })
    throw new Error("Invalid map name provided to initTilemap")
  }
  const design = new Design(mapName, 5, 0.1)
  design.create()
  const tilemap = design.exportToTiled()
  return tilemap
}
