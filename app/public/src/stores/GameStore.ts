import { createSlice, type PayloadAction, type Slice } from "@reduxjs/toolkit"
import {
  type GuildBoard,
  type GuildBounty,
  PARTNER_CHAT_HISTORY_SIZE,
  StageDuration
} from "../../../config"
import type Simulation from "../../../core/simulation"
import ExperienceManager from "../../../models/colyseus-models/experience-manager"
import Synergies from "../../../models/colyseus-models/synergies"
import type {
  Emotion,
  IChatV2,
  IDps,
  IExperienceManager,
  IPlayer,
  ISimulation
} from "../../../types"
import { GameMode, GamePhaseState, Team } from "../../../types/enum/Game"
import type { Item } from "../../../types/enum/Item"
import type {
  Blessing,
  BlessingTier,
  SpindaCasinoSlot,
  WonderMailAction
} from "../../../types/enum/Blessing"
import type { GalarFossil } from "../../../types/enum/FossilUnlock"
import type { Pkm, PkmProposition } from "../../../types/enum/Pokemon"
import type { SpecialGameRule } from "../../../types/enum/SpecialGameRule"
import type { Synergy } from "../../../types/enum/Synergy"
import { Weather } from "../../../types/enum/Weather"
import type { ILeaderboardInfo } from "../../../types/interfaces/LeaderboardInfo"
import { schemaEntries } from "../../../utils/schemas"
import { getGameScene } from "../pages/game"

export interface IBazaarOffer {
  item: string
  price: number
  category: string
}

export interface IFossilUnlocksState {
  revealed: boolean
  galarFossils: GalarFossil[]
  restoredPokemon: Pkm | ""
  unlocked: Pkm[]
  progress: { [pokemon: string]: number }
  pendingGuarantees: Pkm[]
  shopWeight: { [pokemon: string]: number }
}

export interface GameStateStore {
  afterGameId: string
  partnerMessages: IChatV2[]
  partnerChatAvailable: boolean
  partnerChatMuted: boolean
  gameMode: GameMode
  phaseDuration: number
  roundTime: number
  phase: GamePhaseState
  players: IPlayer[]
  simulations: ISimulation[]
  stageLevel: number
  pveVariantIndexByStage: { [stage: string]: number }
  isSecretBazaarOpen: boolean
  hasGuild: boolean
  hasMirrorWorld: boolean
  isGuildOpen: boolean
  guildBountyByPlayerId: { [playerId: string]: GuildBounty }
  guildBoardInFront: GuildBoard | null
  finalistIds: string[]
  specialGameRule: SpecialGameRule | null
  playerIdSpectated: string
  simulationIdSpectated: string
  teamSpectated: Team
  synergiesSpectated: [string, number][]
  money: number
  interest: number
  maxInterest: number
  streak: number
  shopFreeRolls: number
  shopLocked: boolean
  experienceManager: IExperienceManager
  shop: Pkm[]
  shopJuggernautStats: string[]
  bazaarOffers: (IBazaarOffer | null)[]
  itemsProposition: Item[]
  pokemonsProposition: PkmProposition[]
  weather: Weather
  weatherThreshold: number
  blueDpsMeter: IDps[]
  redDpsMeter: IDps[]
  emotesUnlocked: Emotion[]
  additionalPokemons: Pkm[]
  wishAdditionalPokemons: Pkm[]
  wonderPickAdditionalPokemons: Pkm[]
  blessingsByPlayerId: { [playerId: string]: Blessing[] }
  thinkFastActiveByPlayerId: { [playerId: string]: boolean }
  blessingQuestProgressByPlayerId: {
    [playerId: string]: { [blessing: string]: number }
  }
  mystoganWandsByPlayerId: { [playerId: string]: Item[] }
  wonderMailByPlayerId: {
    [playerId: string]: { code: WonderMailAction[]; progress: number }
  }
  blessingsEnabled: boolean
  jirachiWishSelection: boolean
  fossilUnlocksByPlayerId: { [playerId: string]: IFossilUnlocksState }
  ghostIncantationsByPlayerId: { [playerId: string]: string[] }
  podium: ILeaderboardInfo[]
  doubleUpChampions: ILeaderboardInfo[]
  smeargleScribbleChampion: ILeaderboardInfo[]
  spectatorCount: number
  /* bumped every time the server refuses a Wish, so the pick UI knows to release
     the card it optimistically marked as picked, even on a repeated refusal */
  blessingRefusedCount: number
  // which selection was refused, so the hint only shows on that one
  blessingRefusedChoiceId: string | null
  // a Golden Flip in progress: the tier the coin lands on, then its Wish
  goldenFlip: { tier: BlessingTier; result?: Blessing } | null
  spindaCasinoPulls: SpindaCasinoSlot[] | null
  epicCommitmentFlip: "HEADS" | "TAILS" | null
  // GUIDE mode: the synergy being taught and how far the player has read
  guideSynergy: Synergy | null
  guideStep: number
  guideStepAcked: boolean
}

const initialState: GameStateStore = {
  afterGameId: "",
  partnerMessages: [],
  partnerChatAvailable: false,
  partnerChatMuted: false,
  gameMode: GameMode.CUSTOM_LOBBY,
  guideSynergy: null,
  guideStep: 0,
  guideStepAcked: false,
  phaseDuration: StageDuration[1],
  roundTime: StageDuration[1],
  phase: GamePhaseState.PICK,
  players: new Array<IPlayer>(),
  simulations: new Array<ISimulation>(),
  stageLevel: 0,
  pveVariantIndexByStage: {},
  isSecretBazaarOpen: false,
  hasGuild: false,
  hasMirrorWorld: false,
  isGuildOpen: false,
  guildBountyByPlayerId: {},
  guildBoardInFront: null,
  weather: Weather.NEUTRAL,
  weatherThreshold: 8,
  finalistIds: [],
  playerIdSpectated: "",
  simulationIdSpectated: "",
  teamSpectated: Team.BLUE_TEAM,
  synergiesSpectated: new Array<[Synergy, number]>(),
  money: 5,
  interest: 0,
  maxInterest: 5,
  streak: 0,
  shopFreeRolls: 0,
  shopLocked: false,
  experienceManager: new ExperienceManager(),
  shop: new Array<Pkm>(),
  shopJuggernautStats: new Array<string>(),
  bazaarOffers: new Array<IBazaarOffer | null>(),
  itemsProposition: new Array<Item>(),
  pokemonsProposition: new Array<Pkm>(),
  blueDpsMeter: new Array<IDps>(),
  redDpsMeter: new Array<IDps>(),
  emotesUnlocked: [],
  additionalPokemons: new Array<Pkm>(),
  wishAdditionalPokemons: new Array<Pkm>(),
  wonderPickAdditionalPokemons: new Array<Pkm>(),
  blessingsByPlayerId: {},
  thinkFastActiveByPlayerId: {},
  blessingQuestProgressByPlayerId: {},
  mystoganWandsByPlayerId: {},
  wonderMailByPlayerId: {},
  blessingsEnabled: false,
  jirachiWishSelection: false,
  fossilUnlocksByPlayerId: {},
  ghostIncantationsByPlayerId: {},
  specialGameRule: null,
  podium: new Array<ILeaderboardInfo>(),
  doubleUpChampions: new Array<ILeaderboardInfo>(),
  smeargleScribbleChampion: new Array<ILeaderboardInfo>(),
  spectatorCount: 0,
  blessingRefusedCount: 0,
  blessingRefusedChoiceId: null,
  goldenFlip: null,
  spindaCasinoPulls: null,
  epicCommitmentFlip: null
}

export const gameSlice: Slice<GameStateStore> = createSlice({
  name: "game",
  initialState: initialState,
  reducers: {
    setRoundTime: (state, action: PayloadAction<number>) => {
      if (action.payload > state.roundTime) state.phaseDuration = action.payload
      state.roundTime = action.payload
    },
    setAfterGameId: (state, action: PayloadAction<string>) => {
      state.afterGameId = action.payload
    },
    addPartnerMessage: (state, action: PayloadAction<IChatV2>) => {
      state.partnerMessages.push(action.payload)
      if (state.partnerMessages.length > PARTNER_CHAT_HISTORY_SIZE) {
        state.partnerMessages.shift()
      }
    },
    setPartnerMessages: (state, action: PayloadAction<IChatV2[]>) => {
      state.partnerMessages = action.payload
    },
    setPartnerChatAvailable: (state, action: PayloadAction<boolean>) => {
      state.partnerChatAvailable = action.payload
    },
    setPartnerChatMuted: (state, action: PayloadAction<boolean>) => {
      state.partnerChatMuted = action.payload
    },
    setPhase: (state, action: PayloadAction<GamePhaseState>) => {
      state.phase = action.payload
    },
    setStageLevel: (state, action: PayloadAction<number>) => {
      state.stageLevel = action.payload
    },
    setIsSecretBazaarOpen: (state, action: PayloadAction<boolean>) => {
      state.isSecretBazaarOpen = action.payload
    },
    setHasGuild: (state, action: PayloadAction<boolean>) => {
      state.hasGuild = action.payload
    },
    setHasMirrorWorld: (state, action: PayloadAction<boolean>) => {
      state.hasMirrorWorld = action.payload
    },
    setIsGuildOpen: (state, action: PayloadAction<boolean>) => {
      state.isGuildOpen = action.payload
    },
    setGuildBoardInFront: (state, action: PayloadAction<GuildBoard | null>) => {
      state.guildBoardInFront = action.payload
    },
    setGuildBounty: (
      state,
      action: PayloadAction<{ playerId: string; bounty: GuildBounty | null }>
    ) => {
      const { playerId, bounty } = action.payload
      if (bounty) state.guildBountyByPlayerId[playerId] = bounty
      else delete state.guildBountyByPlayerId[playerId]
    },
    setPveVariantIndexByStage: (
      state,
      action: PayloadAction<{ stage: string; index: number }>
    ) => {
      state.pveVariantIndexByStage[action.payload.stage] = action.payload.index
    },
    setFinalistIds: (state, action: PayloadAction<string[]>) => {
      state.finalistIds = action.payload
    },
    setSpecialGameRule: (
      state,
      action: PayloadAction<SpecialGameRule | null>
    ) => {
      state.specialGameRule = action.payload
    },
    addPlayer: (state, action: PayloadAction<IPlayer>) => {
      state.players.push(JSON.parse(JSON.stringify(action.payload)))
    },
    removePlayer: (state, action: PayloadAction<IPlayer>) => {
      state.players = state.players.filter((p) => p.id !== action.payload.id)
    },
    setMoney: (state, action: PayloadAction<number>) => {
      state.money = action.payload
    },
    setInterest: (state, action: PayloadAction<number>) => {
      state.interest = action.payload
    },
    setMaxInterest: (state, action: PayloadAction<number>) => {
      state.maxInterest = action.payload
    },
    setStreak: (state, action: PayloadAction<number>) => {
      state.streak = action.payload
    },
    setShopLocked: (state, action: PayloadAction<boolean>) => {
      state.shopLocked = action.payload
    },
    setShopFreeRolls: (state, action: PayloadAction<number>) => {
      state.shopFreeRolls = action.payload
    },
    updateExperienceManager: (
      state,
      action: PayloadAction<IExperienceManager>
    ) => {
      state.experienceManager = {
        ...state.experienceManager,
        experience: action.payload.experience,
        expNeeded: action.payload.expNeeded,
        level: action.payload.level,
        maxLevel: action.payload.maxLevel
      }
    },
    changePlayer: (
      state,
      action: PayloadAction<{ id: string; field: string; value: any }>
    ) => {
      const index = state.players.findIndex((e) => action.payload.id == e.id)
      if (index >= 0) {
        state.players[index][action.payload.field] = action.payload.value
      } else {
        console.error(
          `changePlayer: Player not found ${action.payload.id} in ${state.players.map((p) => p.id)}`
        )
      }
    },
    changeShop: (
      state,
      action: PayloadAction<{ index: number; value: Pkm }>
    ) => {
      state.shop[action.payload.index] = action.payload.value
    },
    changeShopJuggernautStats: (
      state,
      action: PayloadAction<{ index: number; value: string }>
    ) => {
      state.shopJuggernautStats[action.payload.index] = action.payload.value
    },
    setBazaarSlot: (
      state,
      action: PayloadAction<{ index: number; offer: IBazaarOffer | null }>
    ) => {
      state.bazaarOffers[action.payload.index] = action.payload.offer
      state.bazaarOffers = state.bazaarOffers.slice()
    },
    refreshShopUI: (state) => {
      state.shop = state.shop.slice()
    },
    setItemsProposition: (state, action: PayloadAction<Item[]>) => {
      state.itemsProposition = action.payload
    },
    setPokemonProposition: (state, action: PayloadAction<PkmProposition[]>) => {
      state.pokemonsProposition = action.payload
    },
    setAdditionalPokemons: (state, action: PayloadAction<Pkm[]>) => {
      state.additionalPokemons = action.payload
    },
    setWishAdditionalPokemons: (state, action: PayloadAction<Pkm[]>) => {
      state.wishAdditionalPokemons = action.payload
    },
    setWonderPickAdditionalPokemons: (
      state,
      action: PayloadAction<Pkm[]>
    ) => {
      state.wonderPickAdditionalPokemons = action.payload
    },
    setBlessingsEnabled: (state, action: PayloadAction<boolean>) => {
      state.blessingsEnabled = action.payload
    },
    setJirachiWishSelection: (state, action: PayloadAction<boolean>) => {
      state.jirachiWishSelection = action.payload
    },
    setPlayerBlessings: (
      state,
      action: PayloadAction<{
        playerId: string
        blessings: Blessing[]
        questProgress?: { [blessing: string]: number }
        thinkFastActive?: boolean
        mystoganWands?: Item[]
        wonderMail?: { code: WonderMailAction[]; progress: number }
      }>
    ) => {
      state.blessingsByPlayerId[action.payload.playerId] =
        action.payload.blessings
      state.thinkFastActiveByPlayerId[action.payload.playerId] =
        action.payload.thinkFastActive ?? false
      state.mystoganWandsByPlayerId[action.payload.playerId] =
        action.payload.mystoganWands ?? []
      state.wonderMailByPlayerId[action.payload.playerId] =
        action.payload.wonderMail ?? { code: [], progress: 0 }
      if (action.payload.questProgress) {
        state.blessingQuestProgressByPlayerId[action.payload.playerId] =
          action.payload.questProgress
      }
    },
    setPlayerFossilUnlocks: (
      state,
      action: PayloadAction<{
        playerId: string
        unlocks: IFossilUnlocksState
      }>
    ) => {
      state.fossilUnlocksByPlayerId[action.payload.playerId] =
        action.payload.unlocks
    },
    setPlayerGhostIncantations: (
      state,
      action: PayloadAction<{ playerId: string; written: string[] }>
    ) => {
      state.ghostIncantationsByPlayerId[action.payload.playerId] =
        action.payload.written
    },
    setSynergies: (
      state,
      action: PayloadAction<{ value: Synergies; id: string }>
    ) => {
      if (state.playerIdSpectated === action.payload.id) {
        state.synergiesSpectated = Array.from(action.payload.value)
      }

      const playerToUpdate = state.players.findIndex(
        (player) => player.id === action.payload.id
      )

      if (playerToUpdate !== -1) {
        state.players.at(playerToUpdate)!.synergies = new Synergies(
          new Map(schemaEntries(action.payload.value))
        )
      }
    },
    setLife: (state, action: PayloadAction<{ value: number; id: string }>) => {
      getGameScene()?.board?.updateAvatarLife(
        action.payload.id,
        action.payload.value
      )
      getGameScene()?.playerAvatars?.updateLife(
        action.payload.id,
        action.payload.value
      )
    },
    setLoadingProgress: (
      state,
      action: PayloadAction<{ value: number; id: string }>
    ) => {
      const player = state.players.find((p) => p.id === action.payload.id)
      if (player) {
        player.loadingProgress = action.payload.value
      }
    },
    setGameMode: (state, action: PayloadAction<GameMode>) => {
      state.gameMode = action.payload
    },
    setGuideSynergy: (state, action: PayloadAction<Synergy | null>) => {
      state.guideSynergy = action.payload
    },
    setGuideStep: (state, action: PayloadAction<number>) => {
      state.guideStep = action.payload
    },
    setGuideStepAcked: (state, action: PayloadAction<boolean>) => {
      state.guideStepAcked = action.payload
    },
    setWeather: (
      state,
      action: PayloadAction<{ value: Weather; id: string }>
    ) => {
      if (state.simulationIdSpectated === action.payload.id) {
        state.weather = action.payload.value
      }
    },
    setWeatherThreshold: (state, action: PayloadAction<number>) => {
      state.weatherThreshold = action.payload
    },
    setSimulation: (state, action: PayloadAction<Simulation>) => {
      if (
        state.playerIdSpectated === action.payload.bluePlayerId ||
        state.playerIdSpectated === action.payload.bluePartnerPlayerId ||
        state.playerIdSpectated === action.payload.redPlayerId
      ) {
        state.simulationIdSpectated = action.payload.id
        state.teamSpectated =
          state.playerIdSpectated === action.payload.redPlayerId
            ? Team.RED_TEAM
            : Team.BLUE_TEAM
        state.weather = action.payload.weather
        state.blueDpsMeter = new Array<IDps>()
        state.redDpsMeter = new Array<IDps>()
        action.payload.blueDpsMeter.forEach((dps) => {
          state.blueDpsMeter.push(structuredClone(dps))
        })
        action.payload.redDpsMeter.forEach((dps) => {
          state.redDpsMeter.push(structuredClone(dps))
        })
      }
    },
    setPlayer: (state, action: PayloadAction<IPlayer>) => {
      state.playerIdSpectated = action.payload.id
      state.simulationIdSpectated = action.payload.simulationId
      state.teamSpectated = action.payload.team
      state.synergiesSpectated = Array.from(action.payload.synergies)
    },
    addDpsMeter: (
      state,
      action: PayloadAction<{ value: IDps; team: Team; id: string }>
    ) => {
      const { value, team, id } = action.payload
      const dpsMeter =
        team === Team.BLUE_TEAM ? state.blueDpsMeter : state.redDpsMeter
      if (
        state.simulationIdSpectated === id &&
        dpsMeter.find((d) => d.id == value.id) === undefined
      ) {
        dpsMeter.push(structuredClone(value))
      }
    },

    changeDpsMeter: (
      state,
      action: PayloadAction<{
        id: string
        team: Team
        field: string
        value: string | number
        simulationId: string
      }>
    ) => {
      const { value, field, team, id, simulationId } = action.payload
      const dpsMeter =
        team === Team.BLUE_TEAM ? state.blueDpsMeter : state.redDpsMeter
      if (state.simulationIdSpectated === simulationId) {
        const index = dpsMeter.findIndex((e) => id == e.id)
        if (index >= 0) {
          dpsMeter[index][field] = value
        }
      }
    },

    removeDpsMeter: (
      state,
      action: PayloadAction<{ id: string; team: Team; simulationId: string }>
    ) => {
      const { id, team, simulationId } = action.payload
      if (state.simulationIdSpectated === simulationId) {
        if (team === Team.BLUE_TEAM)
          state.blueDpsMeter = state.blueDpsMeter.filter((dps) => dps.id !== id)
        if (team === Team.RED_TEAM)
          state.redDpsMeter = state.redDpsMeter.filter((dps) => dps.id !== id)
      }
    },

    setEmotesUnlocked: (state, action: PayloadAction<string>) => {
      state.emotesUnlocked = action.payload.split(",") as Emotion[]
    },

    setPodium(state, action: PayloadAction<ILeaderboardInfo[]>) {
      state.podium = action.payload
    },

    setDoubleUpChampions(state, action: PayloadAction<ILeaderboardInfo[]>) {
      state.doubleUpChampions = action.payload
    },

    setSmeargleScribbleChampion(
      state,
      action: PayloadAction<ILeaderboardInfo[]>
    ) {
      state.smeargleScribbleChampion = action.payload
    },

    setSpectatorCount: (state, action: PayloadAction<number>) => {
      state.spectatorCount = action.payload
    },

    blessingRefused: (state, action: PayloadAction<string>) => {
      state.blessingRefusedCount += 1
      state.blessingRefusedChoiceId = action.payload
    },

    startGoldenFlip: (state, action: PayloadAction<BlessingTier>) => {
      state.goldenFlip = { tier: action.payload }
    },

    // null ends the flip: once its Wish is shown, or when none could be granted
    revealGoldenFlip: (state, action: PayloadAction<Blessing | null>) => {
      if (!state.goldenFlip) return
      if (action.payload === null) state.goldenFlip = null
      else state.goldenFlip.result = action.payload
    },

    setSpindaCasinoPulls: (
      state,
      action: PayloadAction<SpindaCasinoSlot[] | null>
    ) => {
      state.spindaCasinoPulls = action.payload
    },

    setEpicCommitmentFlip: (
      state,
      action: PayloadAction<"HEADS" | "TAILS" | null>
    ) => {
      state.epicCommitmentFlip = action.payload
    },

    leaveGame: () => initialState
  }
})

export const {
  setSimulation,
  setAdditionalPokemons,
  setWishAdditionalPokemons,
  setWonderPickAdditionalPokemons,
  setPlayerBlessings,
  setPlayerFossilUnlocks,
  setPlayerGhostIncantations,
  setBlessingsEnabled,
  setJirachiWishSelection,
  setPokemonProposition,
  setEmotesUnlocked,
  leaveGame,
  addPartnerMessage,
  setPartnerChatAvailable,
  setPartnerChatMuted,
  setPartnerMessages,
  removeDpsMeter,
  changeDpsMeter,
  addDpsMeter,
  setLoadingProgress,
  setPlayer,
  setLife,
  setSynergies,
  setGameMode,
  setGuideSynergy,
  setGuideStep,
  setGuideStepAcked,
  setRoundTime,
  setAfterGameId,
  setPhase,
  setStageLevel,
  setPveVariantIndexByStage,
  setIsSecretBazaarOpen,
  setHasGuild,
  setHasMirrorWorld,
  setIsGuildOpen,
  setGuildBounty,
  setGuildBoardInFront,
  setWeather,
  setWeatherThreshold,
  setFinalistIds,
  setSpecialGameRule,
  addPlayer,
  removePlayer,
  updateExperienceManager,
  setStreak,
  setInterest,
  setMaxInterest,
  setMoney,
  setShopFreeRolls,
  setShopLocked,
  changePlayer,
  changeShop,
  changeShopJuggernautStats,
  setBazaarSlot,
  refreshShopUI,
  setItemsProposition,
  setPodium,
  setDoubleUpChampions,
  setSmeargleScribbleChampion,
  setSpectatorCount,
  blessingRefused,
  startGoldenFlip,
  revealGoldenFlip,
  setSpindaCasinoPulls,
  setEpicCommitmentFlip
} = gameSlice.actions

export default gameSlice.reducer
