import { GuildBountyItems, Item } from "../../types/enum/Item"
import { Pkm } from "../../types/enum/Pokemon"
import {
  isFeetOnMapRect,
  type MapPoint,
  type MapRect,
  type WalkRoomLayout
} from "./walk-room"

// the Guild opens after the stage 14 fight
export const GUILD_VISIT_STAGE = 15
export const GUILD_STAGE = 19
export const GUILD_DURATION = 40000
export const GUILD_BOT_MIN_WAIT = 2000
export const GUILD_BOT_MAX_WAIT = 15000

export type GuildBounty = (typeof GuildBountyItems)[number]

export const GuildBoards = ["training", "champion", "team", "treasure"] as const
export type GuildBoard = (typeof GuildBoards)[number]

export const GuildBountyDetails: Record<
  GuildBounty,
  { board: GuildBoard; pkm: Pkm }
> = {
  [Item.UXIE_BOUNTY]: { board: "training", pkm: Pkm.UXIE },
  [Item.ARCEUS_BOUNTY]: { board: "training", pkm: Pkm.ARCEUS },
  [Item.XERNEAS_BOUNTY]: { board: "training", pkm: Pkm.XERNEAS },
  [Item.REGIGIGAS_BOUNTY]: { board: "champion", pkm: Pkm.REGIGIGAS },
  [Item.MEWTWO_BOUNTY]: { board: "champion", pkm: Pkm.MEWTWO },
  [Item.URSHIFU_BOUNTY]: { board: "champion", pkm: Pkm.URSHIFU_SINGLE },
  [Item.DIALGA_BOUNTY]: { board: "team", pkm: Pkm.DIALGA },
  [Item.SILVALLY_BOUNTY]: { board: "team", pkm: Pkm.SILVALLY },
  [Item.HOOPA_BOUNTY]: { board: "team", pkm: Pkm.HOOPA },
  [Item.DIANCIE_BOUNTY]: { board: "treasure", pkm: Pkm.DIANCIE },
  [Item.JIRACHI_BOUNTY]: { board: "treasure", pkm: Pkm.JIRACHI },
  [Item.YVELTAL_BOUNTY]: { board: "treasure", pkm: Pkm.YVELTAL }
}

export function getGuildBountiesOfBoard(board: GuildBoard): GuildBounty[] {
  return GuildBountyItems.filter(
    (bounty) => GuildBountyDetails[bounty].board === board
  )
}

export function isGuildBounty(item: Item | string): item is GuildBounty {
  return (GuildBountyItems as readonly string[]).includes(item)
}

// their whole reward comes with the claim, the others last in every fight
export const OneTimeGuildBounties = [
  Item.UXIE_BOUNTY,
  Item.ARCEUS_BOUNTY,
  Item.XERNEAS_BOUNTY,
  Item.DIANCIE_BOUNTY,
  Item.JIRACHI_BOUNTY
] as const

// bot boards are fixed, so they only take what works in a fight or heals
export const GuildBotBounties: GuildBounty[] = [
  Item.REGIGIGAS_BOUNTY,
  Item.MEWTWO_BOUNTY,
  Item.URSHIFU_BOUNTY,
  Item.DIALGA_BOUNTY,
  Item.SILVALLY_BOUNTY,
  Item.HOOPA_BOUNTY,
  Item.YVELTAL_BOUNTY
]

export const UXIE_MAX_LEVEL = 10
export const UXIE_EXPERIENCE = 50
export const REGIGIGAS_HP = 150
export const REGIGIGAS_BASE_ATK_RATIO = 0.5
export const MEWTWO_AP = 150
export const MEWTWO_MAX_PP_REDUCTION = 0.25
export const URSHIFU_CRIT_CHANCE = 50
export const URSHIFU_CRIT_POWER = 100
export const DIALGA_SPEED = 10
export const DIALGA_SPEED_PER_SECOND = 2
export const SILVALLY_SHIELD_PER_ACTIVE_SYNERGY = 10
export const SILVALLY_DEFENSES_PER_ACTIVE_SYNERGY = 1
export const HOOPA_SUMMONS = 3
export const DIANCIE_GEMS = 3
export const YVELTAL_HEAL_RATIO = 1

// a guardian is the Legendary as a regular PvE unit, with this much HP
export const GUILD_GUARDIAN_HP_MULTIPLIER = 3
// a Double Up team fights both partners' guardians side by side
export const GUILD_GUARDIAN_POSITION_Y = 2
export const GUILD_GUARDIAN_POSITIONS_X = [3, 2, 5] as const

// Every position below is in pixels of guild.png
export const GUILD_MAP_SCALE = 2
// the cliff ends above the bench row, so benched units stay out of the room
export const GUILD_MAP_ORIGIN_Y = 60

const GuildCarpets: Record<GuildBoard, MapRect> = {
  training: [374, 182, 422, 214],
  champion: [565, 182, 613, 214],
  team: [301, 237, 349, 269],
  treasure: [637, 237, 685, 269]
}
// a board also opens for someone standing next to its carpet
const CARPET_MARGIN_X = 16
const CARPET_MARGIN_Y = 12

export const GuildBotSpots: Record<GuildBoard, MapPoint[]> = {
  training: [
    [388, 186],
    [408, 186],
    [389, 196],
    [407, 196]
  ],
  champion: [
    [579, 186],
    [599, 186],
    [580, 196],
    [598, 196]
  ],
  team: [
    [315, 241],
    [335, 241],
    [316, 251],
    [334, 251]
  ],
  treasure: [
    [651, 241],
    [671, 241],
    [652, 251],
    [670, 251]
  ]
}

export const GuildHostPositions: [Pkm, MapPoint][] = [
  [Pkm.WIGGLYTUFF, [485, 198]],
  [Pkm.CHATOT, [513, 202]]
]

const GUILD_FLOOR: MapPoint[] = [
  [361, 182],
  [451, 182],
  [456, 173],
  [532, 173],
  [537, 182],
  [625, 182],
  [671, 212],
  [699, 222],
  [713, 246],
  [691, 268],
  [631, 280],
  [601, 296],
  [586, 314],
  [529, 322],
  [405, 322],
  [389, 300],
  [361, 282],
  [289, 270],
  [263, 253],
  [273, 234],
  [297, 218],
  [341, 190]
]

const GuildSolids: MapRect[] = [
  // the Team and Treasure boards
  [299, 217, 351, 236],
  [635, 214, 688, 239],
  // the ladder and the two counters
  [491, 150, 531, 175],
  [425, 188, 449, 199],
  [537, 188, 561, 199],
  // flower bushes
  [411, 294, 433, 312],
  [563, 294, 585, 312],
  // Wigglytuff and Chatot
  [480, 202, 490, 207],
  [508, 206, 518, 211]
]

export const GUILD_LAYOUT: WalkRoomLayout = {
  mapScale: GUILD_MAP_SCALE,
  mapOrigin: { x: 0, y: GUILD_MAP_ORIGIN_Y },
  floor: GUILD_FLOOR,
  solids: GuildSolids,
  spawnRowCenter: [492, 278],
  spawnSpacing: 22
}

export function getGuildBoardAt(x: number, y: number): GuildBoard | null {
  return (
    GuildBoards.find((board) =>
      isFeetOnMapRect(
        GUILD_LAYOUT,
        x,
        y,
        GuildCarpets[board],
        CARPET_MARGIN_X,
        CARPET_MARGIN_Y
      )
    ) ?? null
  )
}
