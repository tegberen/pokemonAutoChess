import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { IAfterGamePlayer } from "../../../types"
import type { Blessing } from "../../../types/enum/Blessing"
import { GameMode } from "../../../types/enum/Game"
import type { Synergy } from "../../../types/enum/Synergy"

export interface IUserAfterState {
  players: IAfterGamePlayer[]
  eligibleToXP: boolean
  gameMode: GameMode
  guideSynergy: Synergy | null
  victoryRoadPoints: number
  victoryRoadPointsChange: number
  newWishes: Blessing[]
  duoElo: number
  duoEloChange: number
}

const initialState: IUserAfterState = {
  players: new Array<IAfterGamePlayer>(),
  eligibleToXP: false,
  gameMode: GameMode.CUSTOM_LOBBY,
  guideSynergy: null,
  victoryRoadPoints: -1,
  victoryRoadPointsChange: 0,
  newWishes: [],
  duoElo: -1,
  duoEloChange: 0
}

const afterSlice = createSlice({
  name: "after",
  initialState: initialState,
  reducers: {
    addPlayer: (state, action: PayloadAction<IAfterGamePlayer>) => {
      state.players.push(action.payload)
    },
    leaveAfter: () => initialState,
    setElligibilityToXP: (state, action: PayloadAction<boolean>) => {
      state.eligibleToXP = action.payload
    },
    setGameMode: (state, action: PayloadAction<GameMode>) => {
      state.gameMode = action.payload
    },
    setGuideSynergy: (state, action: PayloadAction<Synergy | null>) => {
      state.guideSynergy = action.payload
    },
    setVictoryRoadPoints: (state, action: PayloadAction<number>) => {
      state.victoryRoadPoints = action.payload
    },
    setVictoryRoadPointsChange: (state, action: PayloadAction<number>) => {
      state.victoryRoadPointsChange = action.payload
    },
    setDuoElo: (state, action: PayloadAction<number>) => {
      state.duoElo = action.payload
    },
    setDuoEloChange: (state, action: PayloadAction<number>) => {
      state.duoEloChange = action.payload
    },
    addNewWish: (state, action: PayloadAction<Blessing>) => {
      state.newWishes.push(action.payload)
    }
  }
})

export const {
  addNewWish,
  addPlayer,
  leaveAfter,
  setDuoElo,
  setDuoEloChange,
  setElligibilityToXP,
  setGameMode,
  setGuideSynergy,
  setVictoryRoadPoints,
  setVictoryRoadPointsChange
} = afterSlice.actions

export default afterSlice.reducer
