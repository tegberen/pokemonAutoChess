import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type {
  GameUser,
  IGameUser
} from "../../../models/colyseus-models/game-user"
import type Message from "../../../models/colyseus-models/message"
import type { IChatV2 } from "../../../types"
import type { EloRank } from "../../../types/enum/EloRank"
import { GameMode } from "../../../types/enum/Game"
import type { SpecialGameRule } from "../../../types/enum/SpecialGameRule"
import type { TournamentLobbyTeamOption } from "../../../rooms/states/preparation-state"

export interface IUserPreparationState {
  users: IGameUser[]
  gameStartedAt: string | null
  ownerId: string
  ownerName: string
  messages: IChatV2[]
  name: string
  password: string | null
  noElo: boolean
  minRank: EloRank | null
  maxRank: EloRank | null
  user: GameUser | undefined
  gameMode: GameMode
  specialGameRule: SpecialGameRule | null
  scribbleExtended: boolean
  blessingsEnabled: boolean
  whimsy: boolean
  dailyDuel: boolean
  rainbowFinale: boolean
  soloWishes: boolean
  whitelist: string[]
  blacklist: string[]
  tournamentTeams: TournamentLobbyTeamOption[]
}

const initialState: IUserPreparationState = {
  users: [],
  gameStartedAt: null,
  ownerId: "",
  ownerName: "",
  messages: [],
  name: "",
  user: undefined,
  password: null,
  noElo: false,
  minRank: null,
  maxRank: null,
  gameMode: GameMode.CUSTOM_LOBBY,
  specialGameRule: null,
  scribbleExtended: false,
  blessingsEnabled: false,
  whimsy: false,
  dailyDuel: false,
  rainbowFinale: false,
  soloWishes: false,
  whitelist: [],
  blacklist: [],
  tournamentTeams: []
}

export const preparationSlice = createSlice({
  name: "preparation",
  initialState: initialState,
  reducers: {
    setUser: (state, action: PayloadAction<GameUser>) => {
      const u: GameUser = structuredClone(action.payload)
      state.user = u
    },
    pushMessage: (state, action: PayloadAction<Message>) => {
      state.messages.push(structuredClone(action.payload))
    },
    removeMessage: (state, action: PayloadAction<Message>) => {
      state.messages = state.messages.filter(
        (m) => m.payload !== action.payload.payload
      )
    },
    addUser: (state, action: PayloadAction<IGameUser>) => {
      if (state.users.find((u) => u.uid == action.payload.uid)) {
        return
      }
      const u: IGameUser = structuredClone(action.payload)
      state.users.push(u)
    },
    changeUser: (
      state,
      action: PayloadAction<{ id: string; field: string; value: any }>
    ) => {
      state.users[state.users.findIndex((u) => u.uid == action.payload.id)][
        action.payload.field
      ] = action.payload.value
    },
    removeUser: (state, action: PayloadAction<string>) => {
      state.users.splice(
        state.users.findIndex((u) => u.uid == action.payload),
        1
      )
    },
    setGameStarted: (state, action: PayloadAction<string | null>) => {
      state.gameStartedAt = action.payload
    },
    setOwnerId: (state, action: PayloadAction<string>) => {
      state.ownerId = action.payload
    },
    setOwnerName: (state, action: PayloadAction<string>) => {
      state.ownerName = action.payload
    },
    setName: (state, action: PayloadAction<string>) => {
      state.name = action.payload
    },
    setPassword: (state, action: PayloadAction<string | null>) => {
      state.password = action.payload
    },
    setNoELO: (state, action: PayloadAction<boolean>) => {
      state.noElo = action.payload
    },
    setSpecialGameRule: (
      state,
      action: PayloadAction<SpecialGameRule | null>
    ) => {
      state.specialGameRule = action.payload
    },
    setScribbleExtended: (state, action: PayloadAction<boolean>) => {
      state.scribbleExtended = action.payload
    },
    setBlessingsEnabled: (state, action: PayloadAction<boolean>) => {
      state.blessingsEnabled = action.payload
    },
    setWhimsy: (state, action: PayloadAction<boolean>) => {
      state.whimsy = action.payload
    },
    setDailyDuel: (state, action: PayloadAction<boolean>) => {
      state.dailyDuel = action.payload
    },
    setRainbowFinale: (state, action: PayloadAction<boolean>) => {
      state.rainbowFinale = action.payload
    },
    setSoloWishes: (state, action: PayloadAction<boolean>) => {
      state.soloWishes = action.payload
    },
    setMinRank: (state, action: PayloadAction<EloRank | null>) => {
      state.minRank = action.payload
    },
    setMaxRank: (state, action: PayloadAction<EloRank | null>) => {
      state.maxRank = action.payload
    },
    setGameMode: (state, action: PayloadAction<GameMode>) => {
      state.gameMode = action.payload
    },
    resetPreparation: () => initialState,
    setWhiteList: (state, action: PayloadAction<string[]>) => {
      state.whitelist = action.payload
    },
    setBlackList: (state, action: PayloadAction<string[]>) => {
      state.blacklist = action.payload
    },
    setTournamentTeams: (
      state,
      action: PayloadAction<TournamentLobbyTeamOption[]>
    ) => {
      state.tournamentTeams = action.payload
    }
  }
})

export const {
  setUser,
  setName,
  pushMessage,
  removeMessage,
  addUser,
  changeUser,
  removeUser,
  setGameStarted,
  setOwnerId,
  setOwnerName,
  setPassword,
  setNoELO,
  setMinRank,
  setMaxRank,
  setWhiteList,
  setBlackList,
  setGameMode,
  setSpecialGameRule,
  setScribbleExtended,
  setBlessingsEnabled,
  setWhimsy,
  setDailyDuel,
  setRainbowFinale,
  setSoloWishes,
  setTournamentTeams,
  resetPreparation
} = preparationSlice.actions

export default preparationSlice.reducer
