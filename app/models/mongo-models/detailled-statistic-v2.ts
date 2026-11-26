import { model, Schema } from "mongoose"
import {
  type ArmoryOptions,
  FreeOptions,
  PaidOptions
} from "../../types/enum/ArmoryOptions"
import { Blessing } from "../../types/enum/Blessing"
import { DungeonPMDO } from "../../types/enum/Dungeon"
import type { GameMode } from "../../types/enum/Game"
import type { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { Item } from "../../types/enum/Item"
import { Pkm } from "../../types/enum/Pokemon"
import type { Synergy } from "../../types/enum/Synergy"

export interface Pokemon {
  name: string
  avatar: string
  items: Item[]
}

export interface IDetailledStatistic {
  playerId: string
  // room id of the game this record comes from, so the several winners of a
  // Double Up game can be recognized as one match. Absent on pre-2026-08 records
  gameId?: string
  time: number
  name: string
  rank: number
  nbplayers: number
  avatar: string
  pokemons: Pokemon[]
  synergies: Map<Synergy, number>
  regions: DungeonPMDO[]
  gameMode: GameMode
  whimsy?: boolean
  specialGameRule?: SpecialGameRule | null
  dailyDuel?: boolean
  tournament?: boolean
  rainbowFinale?: boolean
  unholdableItems: Item[]
  blessings: Blessing[]
  doubleUpGiftsSent?: ArmoryOptions[]
  doubleUpGiftsReceived?: ArmoryOptions[]
  doubleUpGiftsOffered?: ArmoryOptions[]
}

const pokemon = new Schema({
  name: {
    type: String,
    enum: Object.values(Pkm)
  },
  avatar: {
    type: String
  },
  items: [
    {
      type: String,
      enum: Item
    }
  ]
})

// default undefined keeps the fields off non-Double Up records, which would
// otherwise each store three empty arrays
const doubleUpGiftList = () => ({
  type: [
    {
      type: String,
      enum: [...Object.values(FreeOptions), ...Object.values(PaidOptions)]
    }
  ],
  default: undefined
})

const statisticSchema = new Schema({
  playerId: {
    type: String
  },
  gameId: {
    type: String
  },
  time: {
    type: Number
  },
  name: {
    type: String
  },
  rank: {
    type: Number
  },
  nbplayers: {
    type: Number
  },
  avatar: {
    type: String
  },
  pokemons: [pokemon],
  synergies: {
    type: Map,
    of: Number
  },
  regions: [
    {
      type: String,
      enum: DungeonPMDO
    }
  ],
  gameMode: {
    type: String
  },
  whimsy: {
    type: Boolean
  },
  specialGameRule: {
    type: String
  },
  dailyDuel: {
    type: Boolean
  },
  tournament: {
    type: Boolean
  },
  rainbowFinale: {
    type: Boolean
  },
  unholdableItems: [
    {
      type: String,
      enum: Item
    }
  ],
  blessings: [
    {
      type: String,
      enum: Blessing
    }
  ],
  doubleUpGiftsSent: doubleUpGiftList(),
  doubleUpGiftsReceived: doubleUpGiftList(),
  doubleUpGiftsOffered: doubleUpGiftList()
})

statisticSchema.index({ playerId: 1, time: -1 })
// serves the lobby newspaper query for the most recent first places
statisticSchema.index({ rank: 1, time: -1 })

export default model<IDetailledStatistic>(
  "DetailledStatisticV2",
  statisticSchema
)
