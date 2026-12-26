import { Dispatcher } from "@colyseus/command"
import {
  anchorPlayerAvatar,
  setPlayerAvatarTarget,
  spawnPlayerAvatar
} from "../core/player-avatars"
import type { MapSchema } from "@colyseus/schema"
import { type Client, CloseCode, type Delayed, Room } from "colyseus"
import admin from "firebase-admin"
import {
  AdditionalPicksStages,
  ALLOWED_GAME_RECONNECTION_TIME,
  BOARD_SIDE_HEIGHT,
  BOARD_WIDTH,
  countScholarFinishes,
  EVOLUTION_LAB_REWARD_EXP,
  EVOLUTION_LAB_REWARD_GOLD,
  EVOLUTION_LAB_REWARD_REROLLS,
  ExpPlace,
  getCurrentGameEvent,
  getMaxedScholarSynergies,
  getScholarMaxRank,
  getVictoryRoadPointsAfterGame,
  hasCompletedScholar,
  MAX_LOADING_TIME,
  MAX_PLAYERS_PER_GAME,
  MAX_SIMULATION_DELTA_TIME,
  MinStageForGameToCount,
  PARTNER_CHAT_HISTORY_SIZE,
  PARTNER_CHAT_LEVEL_REQUIRED,
  PARTNER_MESSAGE_COOLDOWN_MS,
  PARTNER_MESSAGE_MAX_LENGTH,
  SCHOLAR_FINISHES_PER_SYNERGY,
  SCHOLAR_HUMANS_REQUIRED,
  STARTING_ELO,
  THEME_BY_TITLE,
  TITLES_UNLOCKING_THEMES
} from "../config"
import {
  Blessing,
  BLESSINGS_WITH_PICK_SONG,
  PRISMATIC_ULTRA_HEROES,
  getTeamSlots,
  isWishMega,
  GOLDEN_FLIP_LANDED_PAUSE_MS,
  GOLDEN_FLIP_TOSS_MS,
  STARTER_CHOICE_EXTRA_ROUNDS,
  SupplyItems
} from "../types/enum/Blessing"
import { GADGETS } from "../config/game/gadgets"
import { isRainbowHours } from "../config/game/rainbow-hours"
import { WILD_CARD_REVEAL_DURATION } from "../config/game/wild-card"
import {
  addWishesPlayed,
  DIFFERENT_WISHES_FOR_BLESSED_TITLE,
  type WishesPlayed
} from "../config/game/wish-collection"
import { SEASON_MIN_STAGE_FOR_CHALLENGES } from "../config/game/season"
import {
  getScribbleShapeCellsAt,
  type ScribbleShapeType
} from "../config/game/scribble-shapes"
import { EvolutionManager } from "../core/evolution-logic/evolution-manager"
import type { ChampionRunSource } from "../config/game/bots"
import ChampionRunRecorder from "../core/champion-run-recorder"
import { DuoEloMatch } from "../core/duo-elo"
import { inviteGuildRewardVisitor } from "../core/guild"
import { MiniGame } from "../core/mini-game"
import {
  applyJuggernautStats,
  applyScribbleStarterStats,
  createSmearglePackPropositions,
  getScribbleStarterPowerScore
} from "../core/scribbles"
import { TestLab } from "../core/test-lab/test-lab"
import { makeWildCardLeader, pickWildCardCandidates } from "../core/wild-card"
import {
  clearPendingGame,
  clearPendingGamesOnRoomDispose,
  getPendingGame,
  givePlayerTimeout,
  setPendingGame
} from "../core/pending-game-manager"
import { DuoEloResult } from "../models/colyseus-models/duo-elo-result"
import type { IGameUser } from "../models/colyseus-models/game-user"
import Player from "../models/colyseus-models/player"
import { PlayerBlessings } from "../models/colyseus-models/player-blessings"
import { PlayerChoice } from "../models/colyseus-models/player-choice"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { ScribbleShape } from "../models/colyseus-models/scribble-shape"
import { updatePlayerExpeditionsAfterGame } from "../models/expeditions"
import { saveChampionRun } from "../models/mongo-models/champion-run"
import Tournament from "../models/mongo-models/tournament"
import {
  setDailyDuelLastFinishedAt,
  setDailyDuelPodiumUids
} from "../models/mongo-models/daily-duel-podium"
import DetailledStatistic from "../models/mongo-models/detailled-statistic-v2"
import UserMetadata, {
  giveUserExp,
  toLeanUserMetadata
} from "../models/mongo-models/user-metadata"
import PokemonFactory from "../models/pokemon-factory"
import {
  getAdditionalsTier1,
  getPokemonData,
  PRECOMPUTED_REGIONAL_MONS
} from "../models/precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_RARITY } from "../models/precomputed/precomputed-rarity"
import { getSellPrice } from "../models/shop"
import { updatePlayerTitlesAfterGame } from "../models/titles"
import { applyDuoEloChange } from "../services/duo-elo"
import {
  fetchEloLeaderboard,
  fetchEventLeaderboard
} from "../services/leaderboard"
import { syncLevelRewards } from "../services/level-rewards"
import { grantRainbowHoursRewards } from "../services/rainbow-hours"
import { notificationsService } from "../services/notifications"
import { recordSeasonGame } from "../services/season"
import { recordSpindaGuestGame } from "../services/spinda-cafe"
import { recordCommunityGoalGame } from "../services/community-goal"
import {
  getScribbleQuizValues,
  grantRandomScribbleShape,
  isScribbleQuizAnswerCorrect,
  SCRIBBLE_QUIZ_FEEDBACK_DURATION
} from "../services/scribble-quiz"
import {
  Emotion,
  type IChatV2,
  type IDragDropCombineMessage,
  type IDragDropItemMessage,
  type IDragDropMessage,
  type IGameHistoryPokemonRecord,
  type IGameHistorySimplePlayer,
  type IGameMetadata,
  type IPokemon,
  type IPokemonEntity,
  Role,
  Title,
  Transfer
} from "../types"
import { EvolutionRuleType } from "../types/EvolutionRules"
import { CloseCodes } from "../types/enum/CloseCodes"
import {
  AVATAR_COSMETIC_BLESSINGS,
  AVATAR_COSMETIC_IDS,
  getUnlockedAvatarCosmetics,
  isAvatarCosmeticId,
  type AvatarCosmeticId
} from "../types/enum/AvatarCosmetic"
import {
  GameMode,
  GamePhaseState,
  getGameModification,
  PokemonActionState,
  Rarity,
  Stat
} from "../types/enum/Game"
import {
  Item,
  ItemComponentsNoFossilOrScarf,
  ItemComponentsNoScarf,
  Seeds,
  SynergyGems,
  SynergyGivenByGem,
  Wands
} from "../types/enum/Item"
import { Passive } from "../types/enum/Passive"
import {
  Pkm,
  PkmDuos,
  PkmFamily,
  PkmIndex,
  PkmRegionalVariants
} from "../types/enum/Pokemon"
import {
  RulesWithAllPokemonsAvailable,
  SpecialGameRule
} from "../types/enum/SpecialGameRule"
import {
  acknowledgeGuideStep,
  getActiveGuideStep,
  isGuideAwaitingConfirm,
  isGuideHoldingPlayerStill
} from "../core/guide/guide-progress"
import {
  getGuideForcedPickItem,
  getGuideForcedProposition,
  getGuideLesson
} from "../core/guide/guide-stage"
import { type Synergy, SynergyArray } from "../types/enum/Synergy"
import { GameEvent } from "../types/events"
import type { IPokemonCollectionItemMongo } from "../types/interfaces/UserMetadata"
import type { IDetailledPokemon } from "../types/models/bot-v2"
import { TEST_LAB_OPPONENT_ID, type TestLabMessage } from "../types/test-lab"
import { isIn, removeInArray } from "../utils/array"
import { getAvatarString } from "../utils/avatar"
import {
  getFirstAvailablePositionInBench,
  getFirstAvailablePositionOnBoard,
  getFreeSpaceOnBench,
  getBenchSize
} from "../utils/board"
import { isValidDate } from "../utils/date"
import { logger } from "../utils/logger"
import { cleanProfanity } from "../utils/profanity-filter"
import chatV2 from "../models/mongo-models/chat-v2"
import { pickNRandomIn, pickRandomIn, shuffleArray } from "../utils/random"
import { getCurrentSeason } from "../utils/season"
import { schemaValues } from "../utils/schemas"
import {
  OnBuyPokemonCommand,
  OnDevCommand,
  OnGuideRewindCommand,
  OnDragDropCombineCommand,
  OnDragDropItemCommand,
  OnDragDropPokemonCommand,
  OnJoinCommand,
  OnLevelUpCommand,
  OnLockCommand,
  OnOverwriteBoardCommand,
  OnPickBerryCommand,
  OnChopBerryTreeCommand,
  OnRemoveFlowerPotItemsCommand,
  OnPokemonCatchCommand,
  OnRemoveFromShopCommand,
  OnSellPokemonCommand,
  OnShopRerollCommand,
  OnSpectateCommand,
  OnSwitchBenchAndBoardCommand,
  OnUpdateCommand,
  OnCancelTradeOfferCommand,
  OnFinaleDeclineCommand,
  OnFinaleRequestCommand
} from "./commands/game-commands"
import GameState from "./states/game-state"
import { ArmoryOptionsPrice } from "../types/enum/ArmoryOptions"
import { armoryGiftService } from "../services/armory-options"
import {
  blessingEffectService,
  payOffSynergyFamilyWishGold,
  rememberBlessingToLearn,
  claimPrismaticQuest,
  giftStarterChoiceCopy,
  grantGambleReward,
  grantRandomBlessingOfTier,
  rollGoldenFlipTier
} from "../services/blessings"
import {
  discoverGalarFossil,
  initFossilUnlocks,
  restoreGalarFossilPokemon
} from "../services/fossil-unlocks"
import type { GalarFossil } from "../types/enum/FossilUnlock"
import { PrismaticQuest } from "../types/enum/PrismaticQuest"

function getPartnerChatKey(player: Player) {
  return [player.id, player.doubleUpPartnerId].sort().join("|")
}

export default class GameRoom extends Room<{ state: GameState }> {
  dispatcher: Dispatcher<this>
  additionalUncommonPool: Array<Pkm>
  additionalRarePool: Array<Pkm>
  additionalEpicPool: Array<Pkm>
  miniGame: MiniGame
  private unlockedAvatarCosmetics = new Map<string, Set<AvatarCosmeticId>>()
  private accountLevels = new Map<string, number>()
  private partnerChatHistory = new Map<string, IChatV2[]>()
  private lastPartnerMessageAt = new Map<string, number>()
  dailyDuel = false
  // a Wishes tournament final records its champions' runs
  tournamentFinal = false
  rainbowFinale = false
  // games started in the window pay their Rainbow Hours Tickets even if they
  // end after midnight
  startedInRainbowHours = false
  private dailyDuelPodiumUids: string[] = []
  private dailyDuelPodiumSave: Promise<void> = Promise.resolve()
  championRunRecorder = new ChampionRunRecorder()
  private matchAvatarCosmetics = new Map<string, AvatarCosmeticId>()
  private gameEndDisposal: Delayed | null = null
  finaleRequesterIds = new Set<string>()
  finalePlayed = false
  finaleLifeByPlayerId = new Map<string, number>()
  finaleRevivedIds = new Set<string>()
  testLab: TestLab | null = null
  // null when the match does not count for Elo
  private duoEloMatch: DuoEloMatch | null = null
  constructor() {
    super()
    this.dispatcher = new Dispatcher(this)
    this.additionalUncommonPool = new Array<Pkm>()
    this.additionalRarePool = new Array<Pkm>()
    this.additionalEpicPool = new Array<Pkm>()
    this.miniGame = new MiniGame(this)
  }

  // When room is initialized
  async onCreate({
    users,
    preparationId,
    name,
    ownerName,
    gameMode,
    specialGameRule,
    scribbleExtended,
    blessingsEnabled,
    blessingsUnderTest,
    whimsy,
    tournamentId,
    bracketId,
    guideSynergy,
    dailyDuel,
    rainbowFinale,
    tournamentFinal,
    isTestLab
  }: {
    users: Record<string, IGameUser>
    preparationId: string
    name: string
    ownerName: string
    gameMode: GameMode
    specialGameRule: SpecialGameRule | null
    scribbleExtended?: boolean
    blessingsEnabled?: boolean
    blessingsUnderTest?: Blessing[]
    whimsy?: boolean
    tournamentId: string | null
    bracketId: string | null
    guideSynergy?: Synergy | null
    dailyDuel?: boolean
    rainbowFinale?: boolean
    tournamentFinal?: boolean
    isTestLab?: boolean
  }) {
    logger.info("Create Game ", this.roomId)
    this.dailyDuel = dailyDuel ?? false
    this.tournamentFinal = tournamentFinal ?? false
    this.rainbowFinale = rainbowFinale ?? false
    this.startedInRainbowHours = isRainbowHours()

    this.onRoomDeleted = this.onRoomDeleted.bind(this)
    this.presence.subscribe("room-deleted", this.onRoomDeleted)

    if (
      gameMode === GameMode.RANKED ||
      gameMode === GameMode.TOURNAMENT ||
      tournamentId
    ) {
      this.autoDispose = false // prevent a tournament game to be removed before registering the brackets results
    }

    this.setMetadata(<IGameMetadata>{
      name,
      ownerName,
      gameMode,
      whimsy: whimsy ?? false,
      dailyDuel: this.dailyDuel,
      rainbowFinale: this.rainbowFinale,
      playerIds: Object.keys(users).filter((id) => users[id].isBot === false),
      playersInfo: Object.keys(users).map((u) => users[u].name),
      stageLevel: 0,
      type: "game",
      tournamentId,
      bracketId
    })

    this.state = new GameState(
      preparationId,
      name,
      gameMode,
      specialGameRule,
      scribbleExtended ?? false,
      whimsy ?? false,
      blessingsEnabled ?? false,
      blessingsUnderTest ?? [],
      guideSynergy ?? null
    )
    // the rule is only known once the state has rolled it
    this.setMetadata(<IGameMetadata>{
      blessingsEnabled: this.state.blessingsEnabled,
      specialGameRule: this.state.specialGameRule
    })
    this.miniGame.create(
      this.state.avatars,
      this.state.floatingItems,
      this.state.portals,
      this.state.symbols
    )

    this.additionalUncommonPool = getAdditionalsTier1(
      PRECOMPUTED_POKEMONS_PER_RARITY.UNCOMMON
    )
    this.additionalRarePool = getAdditionalsTier1(
      PRECOMPUTED_POKEMONS_PER_RARITY.RARE
    )
    this.additionalEpicPool = getAdditionalsTier1(
      PRECOMPUTED_POKEMONS_PER_RARITY.EPIC
    )

    if (
      !this.state.specialGameRule ||
      !RulesWithAllPokemonsAvailable.includes(this.state.specialGameRule)
    ) {
      /* based on the season, we remove the Deerling seasonal forms to only keep the current season's form */
      const season = getCurrentSeason()

      // Remove all Deerling forms except the current season's
      this.additionalRarePool = this.additionalRarePool.filter((p) => {
        if (
          (p === Pkm.DEERLING_SPRING && season !== "spring") ||
          (p === Pkm.DEERLING_SUMMER && season !== "summer") ||
          (p === Pkm.DEERLING_AUTUMN && season !== "autumn") ||
          (p === Pkm.DEERLING_WINTER && season !== "winter")
        ) {
          return false
        }
        return true
      })
    }

    shuffleArray(this.additionalUncommonPool)
    shuffleArray(this.additionalRarePool)
    shuffleArray(this.additionalEpicPool)

    if (
      this.state.specialGameRule &&
      RulesWithAllPokemonsAvailable.includes(this.state.specialGameRule)
    ) {
      this.additionalUncommonPool.forEach((p) =>
        this.state.shop.addAdditionalPokemon(p, this.state)
      )
      this.additionalRarePool.forEach((p) =>
        this.state.shop.addAdditionalPokemon(p, this.state)
      )
      this.additionalEpicPool.forEach((p) =>
        this.state.shop.addAdditionalPokemon(p, this.state)
      )
    }

    const startingEloByPlayerId = new Map<string, number>()
    await Promise.all(
      Object.keys(users).map(async (id) => {
        const user = users[id]
        //logger.debug(`init player`, user)
        if (user.isBot) {
          const player = new Player(
            user.uid,
            user.name,
            user.games + 1, // already counting this new game
            user.avatar,
            true,
            this.state.players.size + 1,
            new Map<string, IPokemonCollectionItemMongo>(),
            user.title ?? "",
            Role.BOT,
            this.state
          )
          this.state.players.set(user.uid, player)
          this.state.botManager.addBot(player, this.state)
          player.doubleUpPartnerId = users[id].doubleUpPartnerId ?? ""
          player.doubleUpTeamId = users[id].doubleUpTeamId ?? ""
        } else {
          const leanUser = await UserMetadata.findOne({ uid: id }).lean()
          const user = leanUser ? toLeanUserMetadata(leanUser) : null
          if (user) {
            // init player
            const player = new Player(
              user.uid,
              user.displayName,
              user.games + 1, // already counting this new game
              user.avatar,
              false,
              this.state.players.size + 1,
              user.pokemonCollection,
              user.title,
              user.role,
              this.state
            )
            player.showIncomePopup = (amount) =>
              this.clients
                .find((client) => client.auth.uid === player.id)
                ?.send(Transfer.PLAYER_INCOME, amount)

            if (gameMode === GameMode.GUIDE) {
              // Player defaults to 999 gold under MODE=dev, which makes every
              // economy lesson meaningless: a guide starts from the real number
              player.money = 5
            }

            this.state.players.set(user.uid, player)
            startingEloByPlayerId.set(player.id, user.duoElo ?? STARTING_ELO)
            initFossilUnlocks(player, this.state)
            this.state.shop.assignShop(player, false, this.state)
            player.doubleUpPartnerId = users[id].doubleUpPartnerId ?? ""
            player.doubleUpTeamId = users[id].doubleUpTeamId ?? ""

            if (
              this.state.specialGameRule &&
              RulesWithAllPokemonsAvailable.includes(
                this.state.specialGameRule
              )
            ) {
              PRECOMPUTED_REGIONAL_MONS.forEach((p) => {
                if (getPokemonData(p).stars === 1) {
                  this.state.shop.addRegionalPokemon(p, player)
                }
              })
            }
          }
        }
      })
    )
    this.state.startedAsVictoryRoadGame =
      this.state.blessingsEnabled &&
      !tournamentId &&
      this.state.specialGameRule == null &&
      this.state.gameMode !== GameMode.SCRIBBLE &&
      this.state.gameMode !== GameMode.GUIDE &&
      schemaValues(this.state.players).filter((player) => !player.isBot)
        .length === MAX_PLAYERS_PER_GAME

    if (
      this.state.startedAsVictoryRoadGame &&
      this.state.gameMode === GameMode.DOUBLE_UP
    ) {
      this.duoEloMatch = DuoEloMatch.create(
        schemaValues(this.state.players),
        startingEloByPlayerId
      )
    }

    if (isTestLab && process.env.MODE === "dev") {
      await this.openTestLab()
    }

    this.clock.setTimeout(() => {
      if (this.state.gameLoaded) return // already started
      this.broadcast(Transfer.LOADING_COMPLETE)
      this.state.players.forEach((player) => {
        clearPendingGame(this.presence, player.id)
      })
      this.startGame()
    }, MAX_LOADING_TIME) // maximum 3 minutes of loading game, game will start no matter what after that

    this.onMessage(Transfer.SHOP, (client, message) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnBuyPokemonCommand(), {
            playerId: client.auth.uid,
            index: message.id
          })
          clearPendingGame(this.presence, client.auth.uid) // tryfix for reconnection leading to eject bug
        } catch (error) {
          logger.error("shop error", message, error)
        }
      }
    })

    this.onMessage(Transfer.REMOVE_FROM_SHOP, (client, index) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnRemoveFromShopCommand(), {
            playerId: client.auth.uid,
            index
          })
        } catch (error) {
          logger.error("remove from shop error", index, error)
        }
      }
    })

    this.onMessage(
      Transfer.CHOICE,
      (client, message: { choiceId: string; choiceIndex: number }) => {
        if (!this.state.gameFinished && client.auth) {
          try {
            this.testLab?.rememberForUndo()
            this.pickChoice(
              client.auth.uid,
              message.choiceId,
              message.choiceIndex
            )
          } catch (error) {
            logger.error(error)
          }
        }
      }
    )

    this.onMessage(
      Transfer.REROLL_CHOICE,
      (client, message: { choiceId: string; slotIndex?: number }) => {
        if (!this.state.gameFinished && client.auth) {
          try {
            this.rerollChoice(
              client.auth.uid,
              message.choiceId,
              message.slotIndex
            )
          } catch (error) {
            logger.error(error)
          }
        }
      }
    )

    this.onMessage(
      Transfer.SELECT_SEED,
      (client, message: { seed?: unknown } | undefined) => {
        if (!this.state.gameFinished && client.auth && message) {
          try {
            this.selectSeed(client.auth.uid, message.seed)
          } catch (error) {
            logger.error(error)
          }
        }
      }
    )

    this.onMessage(
      Transfer.ARMORY_GIFT,
      (client, message: { choiceId: string; choiceIndex: number; partnerId: string }) => {
        if (!this.state.gameFinished && client.auth) {
          try {
            this.pickGift(
              client.auth.uid,
              message.choiceId,
              message.choiceIndex
            )
          } catch (error) {
            logger.error(error)
          }
        }
      }
    )

    this.onMessage(Transfer.GUIDE_ACK, (client) => {
      // only the reading steps need this; a step with a check clears itself
      if (this.state.gameMode !== GameMode.GUIDE) return
      // a guide room holds exactly one player, so any authed client is them
      if (!client.auth || !this.state.players.has(client.auth.uid)) return
      const acked = getActiveGuideStep(this.state)
      const wasAwaiting = isGuideAwaitingConfirm(this.state)
      acknowledgeGuideStep(this.state)
      if (wasAwaiting && acked?.triggersRewind) {
        this.dispatcher.dispatch(new OnGuideRewindCommand())
      }
    })

    this.onMessage(Transfer.DRAG_DROP, (client, message: IDragDropMessage) => {
      if (!this.state.gameFinished) {
        try {
          this.testLab?.rememberForUndo()
          this.dispatcher.dispatch(new OnDragDropPokemonCommand(), {
            client: client,
            detail: message
          })
          clearPendingGame(this.presence, client.auth.uid) // tryfix for reconnection leading to eject bug
        } catch (error) {
          const errorInformation = {
            updateBoard: true,
            updateItems: true
          }
          client.send(Transfer.DRAG_DROP_CANCEL, errorInformation)
          logger.error("drag drop error", error)
        }
      }
    })

    this.onMessage(
      Transfer.DRAG_DROP_ITEM,
      (client, message: IDragDropItemMessage) => {
        if (!this.state.gameFinished) {
          try {
            this.testLab?.rememberForUndo()
            this.dispatcher.dispatch(new OnDragDropItemCommand(), {
              client: client,
              detail: message
            })
          } catch (error) {
            const errorInformation = {
              updateBoard: true,
              updateItems: true
            }
            client.send(Transfer.DRAG_DROP_CANCEL, errorInformation)
            logger.error("drag drop error", error)
          }
        }
      }
    )

    this.onMessage(
      Transfer.DRAG_DROP_COMBINE,
      (client, message: IDragDropCombineMessage) => {
        if (!this.state.gameFinished) {
          try {
            this.testLab?.rememberForUndo()
            this.dispatcher.dispatch(new OnDragDropCombineCommand(), {
              client: client,
              detail: message
            })
          } catch (error) {
            const errorInformation = {
              updateBoard: true,
              updateItems: true
            }
            client.send(Transfer.DRAG_DROP_CANCEL, errorInformation)
            logger.error("drag drop error", error)
          }
        }
      }
    )

    this.onMessage(
      Transfer.VECTOR,
      (client, message: { x: number; y: number }) => {
        try {
          if (client.auth) {
            /* A guide holds the player still until they have read the plan for
               this carousel. Once the step is acknowledged they walk normally. */
            if (isGuideHoldingPlayerStill(this.state)) return
            this.miniGame.applyVector(client.auth.uid, message.x, message.y, this.state.townEncounter)
          }
        } catch (error) {
          logger.error(error)
        }
      }
    )

    this.onMessage(Transfer.GUILD_BOUNTY, (client, bounty: unknown) => {
      try {
        if (client.auth) {
          this.miniGame.chooseGuildBounty(this.state, client.auth.uid, bounty)
        }
      } catch (error) {
        logger.error(error)
      }
    })

    this.onMessage(Transfer.SELL_POKEMON, (client, pokemonId: string) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnSellPokemonCommand(), {
            client,
            pokemonId
          })
        } catch (error) {
          logger.error("sell drop error", pokemonId)
        }
      }
    })

    this.onMessage(Transfer.REFRESH, (client, message) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnShopRerollCommand(), client.auth.uid)
        } catch (error) {
          logger.error("refresh error", message)
        }
      }
    })

    this.onMessage(Transfer.LOCK, (client, message) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnLockCommand(), client.auth.uid)
        } catch (error) {
          logger.error("lock error", message)
        }
      }
    })

    this.onMessage(
      Transfer.SWITCH_BENCH_AND_BOARD,
      (client, pokemonId: string) => {
        if (!this.state.gameFinished && client.auth) {
          try {
            this.dispatcher.dispatch(new OnSwitchBenchAndBoardCommand(), {
              client,
              pokemonId
            })
          } catch (error) {
            logger.error("sell drop error", pokemonId)
          }
        }
      }
    )

    this.onMessage(Transfer.SPECTATE, (client, spectatedPlayerId: string) => {
      if (client.auth) {
        try {
          if (!client.userData) client.userData = {}
          client.userData.spectatedPlayerId = spectatedPlayerId
          this.dispatcher.dispatch(new OnSpectateCommand(), {
            id: client.auth.uid,
            spectatedPlayerId
          })
        } catch (error) {
          logger.error("spectate error", client.auth.uid, spectatedPlayerId)
        }
      }
    })

    this.onMessage(Transfer.LEVEL_UP, (client, message) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnLevelUpCommand(), client.auth.uid)
        } catch (error) {
          logger.error("level up error", message)
        }
      }
    })

    this.onMessage(
      Transfer.MOVE_AVATAR,
      (client: Client, message: { x: number; y: number }) => {
        const uid = client.auth?.uid
        if (!uid) return
        if (typeof message?.x !== "number" || typeof message?.y !== "number")
          return
        /* a player can only ever steer their own, and it is cosmetic, so
           nothing else needs checking */
        setPlayerAvatarTarget(this.state, uid, message.x, message.y)
      }
    )

    this.onMessage(Transfer.RESET_AVATAR, (client: Client) => {
      const uid = client.auth?.uid
      if (uid) anchorPlayerAvatar(this.state, uid)
    })

    this.onMessage(Transfer.EQUIP_AVATAR_COSMETIC, (client: Client, cosmetic) => {
      const uid = client.auth?.uid
      if (!uid || !isAvatarCosmeticId(cosmetic)) return
      const avatar = this.state.playerAvatars.get(uid)
      if (!avatar) return
      let selected = this.matchAvatarCosmetics.get(uid)
      // The first choice is kept for this match, including reconnects.
      if (selected === undefined) {
        selected =
          cosmetic === "none" || this.unlockedAvatarCosmetics.get(uid)?.has(cosmetic)
            ? cosmetic
            : "none"
        this.matchAvatarCosmetics.set(uid, selected)
      }
      avatar.cosmetic = selected
    })

    this.onMessage(Transfer.SHOW_EMOTE, (client: Client, message?: string) => {
      if (client.auth) {
        this.broadcast(Transfer.SHOW_EMOTE, {
          id: client.auth.uid,
          emote: message
        })
      }
    })

    this.onMessage(Transfer.PARTNER_CHAT_AVAILABLE, (client: Client) => {
      const player = client.auth && this.state.players.get(client.auth.uid)
      const available = player ? this.isPartnerChatAvailable(player) : false
      client.send(Transfer.PARTNER_CHAT_AVAILABLE, available)
      if (player && available) {
        try {
          client.send(
            Transfer.PARTNER_CHAT_HISTORY,
            this.partnerChatHistory.get(getPartnerChatKey(player)) ?? []
          )
        } catch (error) {
          logger.error("partner chat history send error", error)
        }
      }
    })

    this.onMessage(Transfer.NEW_MESSAGE, (client: Client, payload: unknown) => {
      if (typeof payload !== "string") return
      const sender = client.auth && this.state.players.get(client.auth.uid)
      const text = cleanProfanity(
        payload.substring(0, PARTNER_MESSAGE_MAX_LENGTH)
      ).trim()
      if (!sender || !this.isPartnerChatAvailable(sender) || text === "") return
      const now = Date.now()
      const lastSentAt = this.lastPartnerMessageAt.get(sender.id) ?? 0
      if (now - lastSentAt < PARTNER_MESSAGE_COOLDOWN_MS) return
      this.lastPartnerMessageAt.set(sender.id, now)
      const message: IChatV2 = {
        id: crypto.randomUUID(),
        payload: text,
        authorId: sender.id,
        author: sender.name,
        avatar: sender.avatar,
        time: now
      }
      // clients stamp their own receive time, and a millisecond timestamp
      // packs as a float64, which crashed the server in msgpack once
      const wireMessage: IChatV2 = { ...message, time: 0 }
      this.clients.forEach((recipient) => {
        const uid = recipient.auth?.uid
        if (uid === sender.id || uid === sender.doubleUpPartnerId) {
          try {
            recipient.send(Transfer.NEW_MESSAGE, wireMessage)
          } catch (error) {
            logger.error("partner chat message send error", error)
          }
        }
      })
      const chatKey = getPartnerChatKey(sender)
      const history = this.partnerChatHistory.get(chatKey) ?? []
      history.push(wireMessage)
      if (history.length > PARTNER_CHAT_HISTORY_SIZE) history.shift()
      this.partnerChatHistory.set(chatKey, history)
      chatV2
        .create({ ...message, payload: `[Double Up] ${text}` })
        .catch((error) => logger.error("Double Up chat log", error))
    })

    this.onMessage(
      Transfer.WANDERER_CLICKED,
      async (client, msg: { id: string }) => {
        if (client.auth) {
          try {
            this.dispatcher.dispatch(new OnPokemonCatchCommand(), {
              client,
              playerId: client.auth.uid,
              id: msg.id
            })
          } catch (e) {
            logger.error("catch wandering error", e)
          }
        }
      }
    )
    this.onMessage(Transfer.CANCEL_TRADE_OFFER, (client) => {
      if (client.auth) {
        try {
          this.dispatcher.dispatch(new OnCancelTradeOfferCommand(), {
            playerId: client.auth.uid
          })
        } catch (e) {
          logger.error("cancel trade offer error", e)
        }
      }
    })
    this.onMessage(Transfer.FINALE_REQUEST, (client) => {
      if (!client.auth) return
      try {
        this.dispatcher.dispatch(new OnFinaleRequestCommand(), {
          playerId: client.auth.uid
        })
      } catch (e) {
        logger.error("finale request error", e)
      }
    })
    this.onMessage(Transfer.FINALE_DECLINE, (client) => {
      if (!client.auth) return
      try {
        this.dispatcher.dispatch(new OnFinaleDeclineCommand(), {
          playerId: client.auth.uid
        })
      } catch (e) {
        logger.error("finale decline error", e)
      }
    })

    this.onMessage(
      Transfer.RESTORE_FOSSIL,
      (client, message: { fossils: [GalarFossil, GalarFossil] }) => {
        if (this.state.gameFinished || !client.auth) return
        const player = this.state.players.get(client.auth.uid)
        if (!player || !player.alive) return
        try {
          const [first, second] = message?.fossils ?? []
          if (!first || !second) return
          if (restoreGalarFossilPokemon(player, first, second)) {
            player.boardSize = this.getTeamSize(player.board, player.blessings)
          }
        } catch (error) {
          logger.error("error restoring fossil", error)
        }
      }
    )

    this.onMessage(
      Transfer.CLAIM_PRISMATIC_QUEST,
      (client, quest: PrismaticQuest) => {
        if (this.state.gameFinished || !client.auth) return
        const player = this.state.players.get(client.auth.uid)
        if (!player || !player.alive) return
        if (!Object.values(PrismaticQuest).includes(quest)) return
        try {
          claimPrismaticQuest(player, quest)
        } catch (error) {
          logger.error("error claiming prismatic quest", error)
        }
      }
    )

    this.onMessage(
      Transfer.WRITE_INCANTATION,
      (client, message: { choiceId: string; selections: string[] }) => {
        if (this.state.gameFinished || !client.auth) return
        const player = this.state.players.get(client.auth.uid)
        if (!player || !player.alive) return
        const choice = player.choices.find(
          (c) => c.id === message?.choiceId && c.type === "incantation"
        )
        if (!choice || !Array.isArray(message.selections)) return
        try {
          player.writeGhostIncantation(choice, message.selections)
        } catch (error) {
          logger.error("error writing incantation", error)
        }
      }
    )

    this.onMessage(Transfer.PICK_BERRY, async (client, index) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnPickBerryCommand(), {
            playerId: client.auth.uid,
            berryIndex: index
          })
        } catch (error) {
          logger.error("error picking berry", error)
        }
      }
    })

    this.onMessage(Transfer.CHOP_BERRY_TREE, async (client, index) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnChopBerryTreeCommand(), {
            playerId: client.auth.uid,
            berryIndex: index
          })
        } catch (error) {
          logger.error("error chopping berry tree", error)
        }
      }
    })

    this.onMessage(Transfer.REMOVE_FLOWER_POT_ITEMS, (client, index) => {
      if (!this.state.gameFinished && client.auth) {
        try {
          this.dispatcher.dispatch(new OnRemoveFlowerPotItemsCommand(), {
            playerId: client.auth.uid,
            potIndex: index
          })
        } catch (error) {
          logger.error("error removing flower pot items", error)
        }
      }
    })

    this.onMessage(Transfer.SWITCH_TRAINING_BAG, (client) => {
      if (this.state.gameFinished || !client.auth) return
      if (this.state.phase !== GamePhaseState.PICK) return
      const playerId = client.auth.uid
      if (!this.state.players.get(playerId)?.alive) return
      const trainsAbilityPower =
        this.state.trainingBagStatByPlayerId.get(playerId) === Stat.AP
      this.state.trainingBagStatByPlayerId.set(
        playerId,
        trainsAbilityPower ? Stat.ATK : Stat.AP
      )
    })

    this.onMessage(
      Transfer.SET_SCRIBBLE_PAINTING,
      (client, painting: { shapeType: ScribbleShapeType; x?: number; y?: number }) => {
        if (this.state.gameFinished || !client.auth) return
        if (this.state.specialGameRule !== SpecialGameRule.LIGHT_SHOW) return
        if (this.state.phase === GamePhaseState.FIGHT) return
        const player = this.state.players.get(client.auth.uid)
        if (!player?.alive) return
        try {
          this.setScribblePainting(player, painting)
        } catch (error) {
          logger.error("error setting scribble painting", error)
        }
      }
    )

    this.onMessage(Transfer.LOADING_PROGRESS, (client, progress: number) => {
      if (client.auth) {
        const player = this.state.players.get(client.auth.uid)
        if (player) {
          player.loadingProgress = progress
        }
      }
    })

    this.onMessage(Transfer.LOADING_COMPLETE, (client) => {
      if (client.auth) {
        const player = this.state.players.get(client.auth.uid)
        if (player) {
          player.loadingProgress = 100
          clearPendingGame(this.presence, client.auth.uid)
        }
        if (this.state.gameLoaded) {
          // already started, presumably a user refreshed page and wants to reconnect to game
          client.send(Transfer.LOADING_COMPLETE)
        } else if (
          schemaValues(this.state.players).every(
            (p) => p.loadingProgress === 100
          )
        ) {
          this.broadcast(Transfer.LOADING_COMPLETE)
          this.startGame()
        }
      }
    })

    this.onMessage(
      Transfer.OVERWRITE_BOARD,
      (client, board: IDetailledPokemon[]) => {
        if (client.auth) {
          const player = this.state.players.get(client.auth.uid)
          if (player?.role !== Role.ADMIN) return

          try {
            this.dispatcher.dispatch(new OnOverwriteBoardCommand(), {
              playerId: client.auth.uid,
              board
            })
          } catch (error) {
            logger.error("overwrite board error", error)
          }
        }
      }
    )

    this.onMessage(Transfer.DEV, (client, message) => {
      if (process.env.MODE === "dev") {
        try {
          this.dispatcher.dispatch(new OnDevCommand(), message)
        } catch (error) {
          logger.error("dev command error", message)
        }
      }
    })
  }

  private async openTestLab() {
    const you = schemaValues(this.state.players)[0]
    if (!you) throw new Error("Test Lab opened without a player")
    await this.setPrivate(true)
    const opponent = new Player(
      TEST_LAB_OPPONENT_ID,
      "Opponent",
      1,
      getAvatarString(PkmIndex[Pkm.SUBSTITUTE], false),
      false,
      2,
      new Map<string, IPokemonCollectionItemMongo>(),
      "",
      Role.BASIC,
      this.state
    )
    opponent.loadingProgress = 100
    this.state.players.set(opponent.id, opponent)
    initFossilUnlocks(opponent, this.state)
    this.state.shop.assignShop(opponent, false, this.state)
    this.testLab = new TestLab(this, you, opponent)
    this.onMessage(Transfer.TEST_LAB, (client, message: TestLabMessage) => {
      if (client.auth?.uid === you.id) this.testLab?.handle(message)
    })
  }

  scheduleGameEndDisposal() {
    this.gameEndDisposal?.clear()
    this.gameEndDisposal = this.clock.setTimeout(() => {
      this.broadcast(Transfer.GAME_END)
      this.disconnect()
    }, 90 * 1000)
  }

  cancelGameEndDisposal() {
    this.gameEndDisposal?.clear()
    this.gameEndDisposal = null
  }

  startGame() {
    if (this.state.gameLoaded) return // already started
    this.state.gameLoaded = true
    this.setSimulationInterval((deltaTime: number) => {
      /* in case of lag spikes, the game should feel slower, 
      but this max simulation dt helps preserving the correctness of simulation result */
      deltaTime = Math.min(MAX_SIMULATION_DELTA_TIME, deltaTime)
      if (this.testLab) {
        try {
          this.testLab.update(deltaTime)
        } catch (error) {
          logger.error("test lab update error", error)
        }
        return
      }
      this.emoteGhostSwadloons()
      if (!this.state.gameFinished && !this.state.simulationPaused) {
        try {
          this.dispatcher.dispatch(new OnUpdateCommand(), { deltaTime })
        } catch (error) {
          logger.error("update error", error)
        }
      }
    })
    if (!this.testLab) {
      this.state.botManager.updateBots()
      this.miniGame.initialize(this.state, this)
    }
    /* one avatar per human player for the whole game: bots have no one driving
       them, and a per-phase lifecycle is what made this feel like two features */
    this.state.players.forEach((player) => {
      if (!player.isBot) spawnPlayerAvatar(this.state, player.id)
    })
  }

  async onAuth(client: Client, options, context) {
    try {
      super.onAuth(client, options, context)
      const token = await admin.auth().verifyIdToken(options.idToken)
      const user = await admin.auth().getUser(token.uid)

      if (!user.displayName) {
        logger.error("No display name for this account", user.uid)
        throw new Error(
          "No display name for this account. Please report this error."
        )
      }

      return user
    } catch (error) {
      logger.error(error)
    }
  }

  isPartnerChatAvailable(player: Player): boolean {
    const partner = this.state.players.get(player.doubleUpPartnerId)
    if (!partner || partner.isBot) return false
    return [player.id, partner.id].every(
      (uid) => (this.accountLevels.get(uid) ?? 0) >= PARTNER_CHAT_LEVEL_REQUIRED
    )
  }

  // the joining client asks for itself once its handlers are registered
  notifyPartnerOfChatAvailability(uid: string) {
    const player = this.state.players.get(uid)
    const partner = player && this.state.players.get(player.doubleUpPartnerId)
    if (!player || !partner) return
    const available = this.isPartnerChatAvailable(player)
    this.clients.forEach((client) => {
      if (client.auth?.uid === partner.id) {
        try {
          client.send(Transfer.PARTNER_CHAT_AVAILABLE, available)
        } catch (error) {
          logger.error("partner chat availability send error", error)
        }
      }
    })
  }

  async onJoin(client: Client) {
    const userProfile = await UserMetadata.findOne({ uid: client.auth.uid })
    if (userProfile?.banned) {
      throw "Account banned"
    }
    this.unlockedAvatarCosmetics.set(
      client.auth.uid,
      getUnlockedAvatarCosmetics(userProfile)
    )
    this.accountLevels.set(client.auth.uid, userProfile?.level ?? 0)
    this.notifyPartnerOfChatAvailability(client.auth.uid)
    this.dispatcher.dispatch(new OnJoinCommand(), { client })
    const pendingGame = await getPendingGame(this.presence, client.auth.uid)
    if (pendingGame?.gameId === this.roomId) {
      // user reconnected without reconnection token (new browser/machine/session)
      clearPendingGame(this.presence, client.auth.uid)
    }
    // else if (pendingGame != null && !pendingGame.isExpired) {
    //   client.leave(CloseCodes.USER_IN_ANOTHER_GAME)
    // }
  }

  async onDrop(client: Client, code: number) {
    if (this.testLab) return // the page opens a new lab with its saved setup
    /*if (client && client.auth && client.auth.displayName) {
      logger.info(`${client.auth.displayName} has been disconnected`)
    }*/
    if (
      client?.auth &&
      this.state.spectators.has(client.auth.uid) &&
      !this.state.players.has(client.auth.uid)
    ) {
      // a spectator disconnected: they have no game to reconnect to, so remove
      // them from the spectators set immediately instead of holding a 5-minute
      // reconnection window (which would keep the spectator count stale)
      this.state.spectators.delete(client.auth.uid)
      return
    }
    try {
      // allow disconnected client to reconnect into this room until 5 minutes
      setPendingGame(this.presence, client.auth.uid, this.roomId)
      await this.allowReconnection(client, ALLOWED_GAME_RECONNECTION_TIME)
    } catch (e) {
      /*if (client && client.auth && client.auth.displayName) {
        logger.info(`${client.auth.displayName} left game room`)
      }*/
    }
  }

  async onReconnect(client: Client) {
    // if the user reconnects, we clear the pending game and recall the OnJoinCommand
    clearPendingGame(this.presence, client.auth.uid)
    this.dispatcher.dispatch(new OnJoinCommand(), { client })
  }

  async onLeave(client: Client, code: number) {
    if (this.testLab) return
    const consented = code === CloseCode.CONSENTED

    if (
      client &&
      client.auth &&
      this.state.spectators.has(client.auth.uid) &&
      !this.state.players.has(client.auth.uid)
    ) {
      // a spectator (not one of the players) left the game
      this.state.spectators.delete(client.auth.uid)
      return
    }

    if (client && client.auth && client.auth.displayName) {
      const pendingGame = await getPendingGame(this.presence, client.auth.uid)
      if (!pendingGame && !consented)
        return // user has reconnected through other ways (new browser/machine/session)
      else if (
        pendingGame &&
        isValidDate(pendingGame.reconnectionDeadline) &&
        pendingGame.reconnectionDeadline.getTime() > Date.now()
      ) {
        // user has reconnected through other ways (new browser/machine/session) but has left or lost connection again
        // so we have a new allowed reconnection time. Ignoring this leave and relying on the onLeave call that followed
        return
      }
      clearPendingGame(this.presence, client.auth.uid)

      //logger.info(`${client.auth.displayName} left game`)
      const player = this.state.players.get(client.auth.uid)
      const hasLeftGameBeforeTheEnd =
        player &&
        player.life > 0 &&
        !this.state.gameFinished &&
        !this.state.finale
      const otherHumans = schemaValues(this.state.players).filter(
        (p) => !p.isBot && p.id !== client.auth.uid
      )
      if (
        hasLeftGameBeforeTheEnd &&
        otherHumans.length >= 1 &&
        player.role !== Role.ADMIN
      ) {
        /* if a user leaves a game before the end, 
        they cannot join another in the next 5 minutes */
        givePlayerTimeout(this.presence, client.auth.uid)
      }

      if (player && this.state.stageLevel <= 5 && !consented) {
        /* 
        if player left game during the loading screen or before stage 6,
        we consider they didn't play the game and presume a technical issue
        we remove it from the players and don't give them any rewards
        */
        this.state.players.delete(client.auth.uid)
        this.setMetadata({
          playerIds: removeInArray(this.metadata.playerIds, client.auth.uid)
        })

        /*logger.info(
          `${client.auth.displayName} has been removed from players list`
        )*/
      } else if (player && !player.hasLeftGame) {
        player.hasLeftGame = true
        player.spectatedPlayerId = player.id

        const hasLeftBeforeEnd =
          player.life > 0 && !this.state.gameFinished && !this.state.finale
        if (hasLeftBeforeEnd) {
          // player left before being eliminated, in that case we consider this a surrender and give them the worst possible rank
          player.life = -99
          this.rankPlayers()
        }

        this.updatePlayerAfterGame(player, hasLeftBeforeEnd)
      }
      this.settleDuoElo()
    }
    if (
      !this.state.gameLoaded &&
      schemaValues(this.state.players).every((p) => p.loadingProgress === 100)
    ) {
      this.broadcast(Transfer.LOADING_COMPLETE)
      this.startGame()
    }
  }

  async onDispose() {
    logger.info("Dispose Game ", this.roomId)
    this.presence.unsubscribe("room-deleted", this.onRoomDeleted)
    const players = schemaValues(this.state.players)
    players.forEach((player) => {
      clearPendingGamesOnRoomDispose(this.presence, player.id, this.roomId)
    })
    if (this.testLab) return
    const playersAlive = players.filter((p) => p.alive)
    const humansAlive = playersAlive.filter((p) => !p.isBot)

    // we skip game history if game is not finished
    // that is at least two players including one human are still alive
    if (
      !this.state.gameFinished &&
      !this.state.finale &&
      playersAlive.length >= 2 &&
      humansAlive.length >= 1
    ) {
      if (humansAlive.length > 1) {
        // this can happen if all players disconnect before the end
        // or if there's another technical issue
        // adding a log just in case
        logger.warn(
          `Game room has been disposed while they were still ${humansAlive.length} players alive.`
        )
      }
      return // game not finished before being disposed, we skip game history
    }

    if (this.dailyDuel) {
      setDailyDuelLastFinishedAt(new Date()).catch((error) =>
        logger.error("Daily Duel finish save", error)
      )
    }

    try {
      this.state.endTime = Date.now()

      const humans: Player[] = []
      this.state.players.forEach((player) => {
        if (!player.isBot) humans.push(player)
      })

      if (this.state.stageLevel >= MinStageForGameToCount) {
        const eligibleToXP = this.state.players.size >= 2
        if (eligibleToXP) {
          for (let i = 0; i < humans.length; i++) {
            const player = humans[i]
            if (!player.hasLeftGame) {
              player.hasLeftGame = true
              this.updatePlayerAfterGame(player, false)
            }
          }
        }
      }

      // tournaments play Double Up or Solo custom games, so the bracket is what
      // marks a game as a tournament one, not the mode
      if (this.metadata?.tournamentId) {
        this.presence.publish("tournament-match-end", {
          tournamentId: this.metadata?.tournamentId,
          bracketId: this.metadata?.bracketId,
          players: humans
        })
      }

      this.dispatcher.stop()
    } catch (error) {
      logger.error(error)
    }
  }

  /* TEMP: remove 4 weeks after deploy, once history holds no pre-feature games.
     Restore the `?? 0` on the increment when removing, or it becomes undefined + 1 */
  async countFirstPlaceStreaksFromHistory(
    playerId: string
  ): Promise<{ current: number; highest: number }> {
    const recentGames = await DetailledStatistic.find(
      // a guide is always a rank 1, so seeding from it would invent a streak
      { playerId, gameMode: { $ne: GameMode.GUIDE } },
      "rank",
      { sort: { time: -1 }, limit: 100 }
    )
    const ranks = recentGames.map((game) => game.rank) // newest first

    let current = 0
    while (current < ranks.length && ranks[current] === 1) current++

    let highest = 0
    let run = 0
    for (const rank of ranks) {
      run = rank === 1 ? run + 1 : 0
      highest = Math.max(highest, run)
    }

    return { current, highest }
  }

  // TEMP: remove 4 weeks after deploy, like the first place streaks above
  async countWishesPlayedFromHistory(playerId: string): Promise<WishesPlayed> {
    const recentGames = await DetailledStatistic.find(
      { playerId, gameMode: { $ne: GameMode.GUIDE } },
      "blessings"
    ).lean()
    return recentGames.reduce<WishesPlayed>(
      (wishesPlayed, game) =>
        addWishesPlayed(wishesPlayed, game.blessings ?? []),
      {}
    )
  }

  async storeChampionRun(player: Player, source: ChampionRunSource) {
    try {
      const tournamentName =
        source === "tournament" && this.metadata?.tournamentId
          ? (
              await Tournament.findById(this.metadata.tournamentId, "name")
                .lean()
            )?.name
          : undefined
      const championRun = this.championRunRecorder.takeRun(
        player,
        source,
        tournamentName
      )
      if (championRun) await saveChampionRun(championRun)
    } catch (error) {
      logger.error("Champion run save", error)
    }
  }

  // when a player leaves the game
  async updatePlayerAfterGame(player: Player, hasLeftBeforeEnd: boolean) {
    // if player left before stage 10, they do not earn experience to prevent xp farming abuse
    const eligibleToXP =
      this.state.players.size >= 2 &&
      this.state.stageLevel >= MinStageForGameToCount

    const humans: Player[] = []
    const bots: Player[] = []

    this.state.players.forEach((player) => {
      if (player.isBot) {
        bots.push(player)
      } else {
        humans.push(player)
      }
    })

    let shouldRefetchEventLeaderboard = false
    // a guide run is a scripted tutorial, so nothing about it counts
    const countsForProgress =
      this.state.gameMode !== GameMode.SCRIBBLE &&
      this.state.gameMode !== GameMode.GUIDE &&
      this.state.specialGameRule == null

    const rank = player.rank
    const exp = ExpPlace[rank - 1]

    const usr = await UserMetadata.findOne({ uid: player.id })
    if (usr) {
      if (eligibleToXP) {
        giveUserExp(usr, exp)
      }

      /* A guide is solo, so its player is always rank 1 - counting it would
         hand out a free win and inflate the games played. */
      const countsAsAGame = this.state.gameMode !== GameMode.GUIDE
      if (countsAsAGame) usr.games += 1
      if (this.dailyDuel && !player.isBot) {
        if (rank <= 3) {
          this.dailyDuelPodiumUids[rank - 1] = player.id
          // players are processed as they leave, in any order, so every podium
          // finish saves, chained so an older snapshot never lands last
          const podiumSnapshot = [0, 1, 2].map(
            (slot) => this.dailyDuelPodiumUids[slot] ?? ""
          )
          this.dailyDuelPodiumSave = this.dailyDuelPodiumSave
            .then(() => setDailyDuelPodiumUids(podiumSnapshot))
            .catch((error) => logger.error("Daily Duel podium save", error))
        }
        if (rank === 1) {
          usr.dailyDuelWins = (usr.dailyDuelWins ?? 0) + 1
          player.titles.add(Title.DUELIST)
          this.storeChampionRun(player, "daily-duel")
        }
      }
      if (this.tournamentFinal && !player.isBot && rank === 1) {
        this.storeChampionRun(player, "tournament")
      }
      if (rank === 1 && countsAsAGame) {
        usr.wins += 1
        if (!hasLeftBeforeEnd) {
          const unlocked = new Set(usr.unlockedAvatarCosmetics ?? [])
          for (const cosmetic of AVATAR_COSMETIC_IDS) {
            if (
              cosmetic === "none" ||
              cosmetic === "rainbow-trail" ||
              cosmetic === "rainbow-veil"
            )
              continue
            const blessing = AVATAR_COSMETIC_BLESSINGS[cosmetic]
            if (this.state.hasBlessing(player.id, blessing)) {
              unlocked.add(cosmetic)
            }
          }
          usr.unlockedAvatarCosmetics = [...unlocked]
        }
        // a Double Up pair wins together, so one carrying it earns it for both
        if (
          this.state.hasBlessing(player.id, Blessing.SHOW_OFF) ||
          this.state.hasBlessing(player.doubleUpPartnerId, Blessing.SHOW_OFF)
        ) {
          player.titles.add(Title.SHOW_OFF)
        }
        const ultraHeroesWon = new Set(usr.ultraHeroesWon ?? [])
        for (const hero of PRISMATIC_ULTRA_HEROES) {
          if (this.state.hasBlessing(player.id, hero)) ultraHeroesWon.add(hero)
        }
        usr.ultraHeroesWon = [...ultraHeroesWon]
        if (PRISMATIC_ULTRA_HEROES.every((hero) => ultraHeroesWon.has(hero))) {
          player.titles.add(Title.ULTRA)
        }
        if (this.state.hasBlessing(player.id, Blessing.HIGH_BREACHING)) {
          player.titles.add(Title.WHALE)
        }
        // a Duo Scribble game, whose rule is always rolled; both members of a
        // Double Up team share rank 1
        if (this.state.whimsy && this.state.gameMode === GameMode.DOUBLE_UP) {
          player.titles.add(Title.WHIMSY)
        }
        if (
          this.state.blessingsEnabled &&
          schemaValues(player.board).some((pokemon) => pokemon.name === Pkm.JIRACHI)
        ) {
          player.titles.add(Title.STARRY)
        }
        if (
          schemaValues(player.board).some(
            (pokemon) =>
              pokemon.name === Pkm.BEEDRILL &&
              pokemon.items.has(Item.WATER_STONE)
          )
        ) {
          player.titles.add(Title.DERPY)
        }
        if (
          schemaValues(player.board).some(
            (pokemon) =>
              pokemon.items.has(Item.MUSCLE_BAND) &&
              pokemon.items.has(Item.SOUL_DEW) &&
              pokemon.items.has(Item.SHELL_BELL)
          )
        ) {
          player.titles.add(Title.META)
        }
        if (this.state.gameMode === GameMode.RANKED) {
          player.titles.add(Title.VANQUISHER)
        }
      }

      if (usr.level >= 10) {
        player.titles.add(Title.ROOKIE)
      }
      if (usr.level >= 20) {
        player.titles.add(Title.AMATEUR)
      }
      if (usr.level >= 30) {
        player.titles.add(Title.VETERAN)
      }
      if (usr.level >= 50) {
        player.titles.add(Title.PRO)
      }
      if (usr.level >= 100) {
        player.titles.add(Title.EXPERT)
      }
      if (usr.level >= 150) {
        player.titles.add(Title.ELITE)
      }
      if (usr.level >= 200) {
        player.titles.add(Title.MASTER)
      }
      if (usr.level >= 300) {
        player.titles.add(Title.GRAND_MASTER)
      }

      const synergiesMap = new Map<Synergy, number>()
      player.synergies.forEach((v, k) => {
        v > 0 && synergiesMap.set(k, v)
      })

      if (countsForProgress) {
        if (
          getCurrentGameEvent() === GameEvent.VICTORY_ROAD &&
          this.state.startedAsVictoryRoadGame
        ) {
          try {
            if (this.state.gameMode === GameMode.DOUBLE_UP) {
              usr.duoEventPoints = getVictoryRoadPointsAfterGame(
                usr.duoEventPoints ?? 0,
                rank,
                true
              )
            } else {
              usr.eventPoints = getVictoryRoadPointsAfterGame(
                usr.eventPoints,
                rank,
                false
              )
              usr.maxEventPoints = Math.max(
                usr.maxEventPoints,
                usr.eventPoints
              )
            }

            if (
              usr.maxEventPoints >= 100 ||
              (usr.duoEventPoints ?? 0) >= 100
            ) {
              player.titles.add(Title.RUNNER)
            }
          } catch (error) {
            logger.error("Error updating event points", error)
          }
        }
      }
      if (this.state.stageLevel >= MinStageForGameToCount) {
        /* A guide is a scripted solo run against a teacher, so its rank 1 is
           not an achievement: it counts for no streak and no active week. The
           record itself is still written, because the player's own profile is
           a fair place to see the lessons they have finished - the Gazette and
           the streak seeding filter it out on the way back in. */
        const isGuide = this.state.gameMode === GameMode.GUIDE

        if (!isGuide) {
          if (usr.currentFirstPlaceStreak === undefined) {
            // TEMP: history does not include the game that just ended
            const seeded = await this.countFirstPlaceStreaksFromHistory(
              player.id
            )
            usr.currentFirstPlaceStreak = seeded.current
            usr.highestFirstPlaceStreak = seeded.highest
          }

          if (rank === 1) {
            usr.currentFirstPlaceStreak = usr.currentFirstPlaceStreak + 1
            usr.highestFirstPlaceStreak = Math.max(
              usr.highestFirstPlaceStreak ?? 0,
              usr.currentFirstPlaceStreak
            )
          } else if (!hasLeftBeforeEnd) {
            usr.currentFirstPlaceStreak = 0
          }

          const now = new Date()
          const daysSinceMonday = (now.getUTCDay() + 6) % 7
          const monday = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
          )
          monday.setUTCDate(monday.getUTCDate() - daysSinceMonday)
          const activeWeek = monday.toISOString().slice(0, 10)

          if (usr.lastActiveWeek !== activeWeek) {
            usr.lastActiveWeek = activeWeek
            usr.activeWeeks = (usr.activeWeeks ?? 0) + 1
          }

          // TEMP: history does not include the game that just ended
          usr.wishesPlayed = addWishesPlayed(
            usr.wishesPlayed ??
              (await this.countWishesPlayedFromHistory(player.id)),
            player.blessings ?? []
          )
          if (
            Object.keys(usr.wishesPlayed).length >=
            DIFFERENT_WISHES_FOR_BLESSED_TITLE
          ) {
            player.titles.add(Title.BLESSED)
          }
        }

        const dbrecord = this.transformToSimplePlayer(player)
        DetailledStatistic.create({
          time: Date.now(),
          gameId: this.roomId,
          name: dbrecord.name,
          pokemons: dbrecord.pokemons.map((p) => ({
            ...p,
            items: Array.from(p.items ?? []).map(
              (item) => item.toString() as Item
            )
          })),
          rank: dbrecord.rank,
          nbplayers: humans.length + bots.length,
          avatar: dbrecord.avatar,
          playerId: dbrecord.id,
          synergies: synergiesMap,
          gameMode: this.state.gameMode,
          whimsy: this.state.whimsy,
          specialGameRule: this.state.specialGameRule,
          dailyDuel: this.dailyDuel,
          tournament: !!this.metadata?.tournamentId,
          rainbowFinale: this.rainbowFinale,
          regions: player.regions,
          blessings: player.blessings ?? [],
          ...(this.state.gameMode === GameMode.DOUBLE_UP && {
            doubleUpGiftsSent: [...player.doubleUpGifts],
            doubleUpGiftsReceived: [
              ...(this.state.players.get(player.doubleUpPartnerId)
                ?.doubleUpGifts ?? [])
            ],
            doubleUpGiftsOffered: player.doubleUpGiftsOffered
          })
        })
      }

      // update all pokemons played count
      player.pokemonsPlayed.forEach((pkm) => {
        const index = PkmIndex[pkm]
        const pokemonCollectionItem = usr.pokemonCollection.get(index)
        if (pokemonCollectionItem) {
          pokemonCollectionItem.played = pokemonCollectionItem.played + 1
          usr.markModified(`pokemonCollection.${index}.played`)
        } else {
          const newConfig: IPokemonCollectionItemMongo = {
            dust: 0,
            id: index,
            unlocked: Buffer.alloc(5, 0),
            selectedEmotion: null,
            selectedShiny: false,
            played: 1
          }
          usr.pokemonCollection.set(index, newConfig)
        }
      })

      if (
        getCurrentGameEvent() === GameEvent.EXPEDITIONS &&
        eligibleToXP &&
        this.state.gameMode !== GameMode.CUSTOM_LOBBY &&
        this.state.gameMode !== GameMode.GUIDE
      ) {
        const hasCompletedExpeditions = updatePlayerExpeditionsAfterGame(
          player,
          usr
        )
        if (hasCompletedExpeditions) shouldRefetchEventLeaderboard = true
      }

      /* A finished lesson pays a title, added to player.titles so it rides the
         same persistence and notification path as every other one.

         gameFinished as well as the stage: the counter reaches the last stage
         when its picking phase opens, so the stage check alone would pay out
         to someone who quit before playing any of it. Only checkEndGameGuide
         sets the flag, and only once that final fight has resolved. */
      const lesson = getGuideLesson(this.state)
      if (
        lesson &&
        this.state.gameFinished &&
        this.state.stageLevel >= lesson.lastStage
      ) {
        if (lesson.title) player.titles.add(lesson.title)
        const taught = new Set(usr.guideLessonsCompleted ?? [])
        taught.add(lesson.synergy)
        usr.guideLessonsCompleted = [...taught]
      }

      const isFullHumanLobby =
        humans.length === SCHOLAR_HUMANS_REQUIRED && bots.length === 0
      if (
        countsForProgress &&
        isFullHumanLobby &&
        !hasLeftBeforeEnd &&
        rank <= getScholarMaxRank(this.state.gameMode)
      ) {
        const scholarFinishes = [...(usr.scholarFinishes ?? [])]
        for (const synergy of getMaxedScholarSynergies(player.synergies)) {
          const finishesMissing = Math.max(
            0,
            SCHOLAR_FINISHES_PER_SYNERGY -
              countScholarFinishes(scholarFinishes, synergy)
          )
          // a win with it maxed out completes that synergy at once
          const finishesEarned =
            rank === 1 ? finishesMissing : Math.min(1, finishesMissing)
          for (let i = 0; i < finishesEarned; i++) {
            scholarFinishes.push(synergy)
          }
        }
        usr.scholarFinishes = scholarFinishes
        if (hasCompletedScholar(scholarFinishes)) {
          player.titles.add(Title.SCHOLAR)
        }
      }

      if (
        rank === 1 &&
        this.state.players.size >= 2 &&
        this.state.specialGameRule === SpecialGameRule.WILD_CARD
      ) {
        player.titles.add(Title.WILD)
      }

      const tideWavePropertiesSent = new Set([
        ...(usr.tideWavePropertiesSent ?? []),
        ...player.tideWavePropertiesSent
      ])
      usr.tideWavePropertiesSent = [...tideWavePropertiesSent]
      const hasSentEveryProperty = SynergyArray.every((synergy) =>
        tideWavePropertiesSent.has(synergy)
      )
      if (hasSentEveryProperty) player.titles.add(Title.BEACH_BUM)

      updatePlayerTitlesAfterGame(player, usr, rank)

      if (usr.titles === undefined) {
        usr.titles = []
      }

      const newTitlesEarned: Title[] = []
      player.titles.forEach((t) => {
        if (!usr.titles.includes(t)) {
          //logger.info("title added ", t)
          usr.titles.push(t)
          newTitlesEarned.push(t)
        }
      })

      // Add notification for new titles
      if (newTitlesEarned.length > 0) {
        newTitlesEarned.forEach((title) => {
          notificationsService.addNotification(player.id, "new_title", title)
          if (
            isIn(TITLES_UNLOCKING_THEMES, title) &&
            usr.level >= GADGETS.palette.levelRequired
          ) {
            notificationsService.addNotification(
              player.id,
              "new_theme",
              THEME_BY_TITLE[title]!
            )
          }
        })
      }

      //logger.debug(usr);
      //usr.markModified('metadata');
      await usr.save()

      await syncLevelRewards(player.id).catch((error) =>
        logger.error("Error syncing level rewards", error)
      )

      // after the save: a document write could overwrite a reward $inc
      const stageReached = Math.min(
        this.state.stageLevel,
        player.doubleUpEliminationRound
      )
      if (countsAsAGame && this.state.players.size >= 2) {
        const partner = this.state.players.get(player.doubleUpPartnerId)
        await recordSeasonGame(player.id, {
          modification: getGameModification(this.state),
          isDoubleUp: this.state.gameMode === GameMode.DOUBLE_UP,
          rank,
          stageReached,
          threeStarEvolutions: player.seasonThreeStarEvolutions,
          maxedSynergies: getMaxedScholarSynergies(player.synergies),
          finalItems: [
            ...player.items,
            ...schemaValues(player.board).flatMap((pokemon) =>
              schemaValues(pokemon.items)
            )
          ],
          gymLeadersTeam: partner
            ? {
                partnerId: partner.id,
                gameStartedAt: this.state.startTime,
                synergies: player.synergies,
                partnerSynergies: partner.synergies
              }
            : null
        }).catch((error) => logger.error("Error recording season game", error))
        await recordSpindaGuestGame(player.id, {
          stageReached,
          gameStartedAt: this.state.startTime,
          finalPokemon: schemaValues(player.board).map(
            (pokemon) => pokemon.name
          )
        }).catch((error) =>
          logger.error("Error recording Spinda guest game", error)
        )
        if (stageReached >= SEASON_MIN_STAGE_FOR_CHALLENGES) {
          await recordCommunityGoalGame(
            player.id,
            this.state.startTime
          ).catch((error) =>
            logger.error("Error recording community goal game", error)
          )
        }
      }
      if (
        countsAsAGame &&
        this.state.players.size >= 2 &&
        stageReached >= SEASON_MIN_STAGE_FOR_CHALLENGES &&
        (this.startedInRainbowHours || this.rainbowFinale)
      ) {
        await grantRainbowHoursRewards(player.id, {
          rank,
          isFinale: this.rainbowFinale,
          gameStartedAt: this.state.startTime
        }).catch((error) =>
          logger.error("Error granting Rainbow Hours rewards", error)
        )
      }
      if (shouldRefetchEventLeaderboard) {
        await fetchEventLeaderboard()
        //client.send(Transfer.USER_PROFILE, toUserMetadataJSON(usr))
      }
    }
  }

  transformToSimplePlayer(player: Player): IGameHistorySimplePlayer {
    const simplePlayer: IGameHistorySimplePlayer = {
      name: player.name,
      id: player.id,
      rank: player.rank,
      avatar: player.avatar,
      pokemons: new Array<{
        name: Pkm
        avatar: string
        items: Item[]
        inventory: Item[]
      }>(),
      games: player.games,
      synergies: [],
      title: player.title,
      role: player.role
    }

    player.synergies.forEach((v, k) => {
      simplePlayer.synergies.push({ name: k as Synergy, value: v })
    })

    player.board.forEach((pokemon: IPokemon) => {
      if (
        pokemon.positionY != 0 &&
        pokemon.passive !== Passive.INANIMATE &&
        !pokemon.truffleCottagePet
      ) {
        const avatar = getAvatarString(
          pokemon.index,
          pokemon.shiny,
          pokemon.emotion
        )
        const s: IGameHistoryPokemonRecord = {
          name: pokemon.name,
          avatar: avatar,
          items: new Array<Item>(),
          inventory: new Array<Item>()
        }
        pokemon.items.forEach((i) => {
          s.items.push(i)
          s.inventory.push(i)
        })
        simplePlayer.pokemons.push(s)
      }
    })
    return simplePlayer
  }

  spawnOnBench(
    player: Player,
    pkm: Pkm,
    anim: "fishing" | "nest" | "spawn" = "spawn"
  ) {
    const pokemon = PokemonFactory.createPokemonFromName(pkm, player)
    const x = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
    if (x !== null) {
      pokemon.positionX = x
      pokemon.positionY = 0
      if (anim === "fishing") {
        pokemon.action = PokemonActionState.FISH
      } else if (anim === "nest") {
        pokemon.action = PokemonActionState.NEST
      }

      player.board.set(pokemon.id, pokemon)
      this.clock.setTimeout(() => {
        pokemon.action = PokemonActionState.IDLE
        this.checkEvolutionsAfterPokemonAcquired(player.id)
      }, 1000)
    }
  }

  checkEvolutionsAfterPokemonAcquired(playerId: string): boolean {
    const player = this.state.players.get(playerId)
    if (!player) return false
    let hasEvolved = false

    player.board.forEach((pokemon) => {
      if (
        pokemon.hasEvolution &&
        pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
        pokemon.action !== PokemonActionState.EXPLORING
      ) {
        const pokemonEvolved = EvolutionManager.tryEvolve(pokemon, player)
        if (pokemonEvolved) {
          hasEvolved = true
        }
      }
    })

    player.boardSize = this.getTeamSize(player.board, player.blessings)
    return hasEvolved
  }

  emoteGhostSwadloons() {
    this.state.players.forEach((player) => {
      if (player.ghostSwadloonIdsToEmote.length === 0) return
      for (const pokemonId of player.ghostSwadloonIdsToEmote) {
        const pokemon = player.board.get(pokemonId)
        if (!pokemon) continue
        this.broadcast(Transfer.SHOW_EMOTE, {
          id: pokemon.id,
          emote: getAvatarString(pokemon.index, true, Emotion.NORMAL)
        })
      }
      player.ghostSwadloonIdsToEmote = []
    })
  }

  checkEvolutionsAfterItemAcquired(
    playerId: string,
    pokemon: Pokemon,
    itemAcquired: Item
  ): Pokemon | void {
    const player = this.state.players.get(playerId)
    if (!player) return

    if (
      pokemon.evolutionRule &&
      pokemon.evolutionRule.type === EvolutionRuleType.ITEM
    ) {
      const pokemonEvolved = EvolutionManager.tryEvolve(
        pokemon,
        player,
        itemAcquired
      )
      return pokemonEvolved
    }
  }

  getNumberOfPlayersAlive(players: MapSchema<Player>) {
    let numberOfPlayersAlive = 0
    players.forEach((player, key) => {
      if (player.alive) {
        numberOfPlayersAlive++
      }
    })
    return numberOfPlayersAlive
  }

  getTeamSize(board: MapSchema<Pokemon>, blessings?: Blessing[]) {
    let size = 0

    board.forEach((pokemon, key) => {
      if (pokemon.positionY != 0) {
        size += getTeamSlots(pokemon, blessings)
      }
    })

    return size
  }

  // only a Mega may push the team over its size: the extra units leave the
  // board when the fight starts
  hasTeamRoomFor(
    player: Player,
    pokemonEntering: Pokemon,
    pokemonLeaving?: Pokemon
  ): boolean {
    if (this.testLab) return true
    if (isWishMega(pokemonEntering.name, player.blessings)) return true
    const teamSize = this.getTeamSize(player.board, player.blessings)
    const newTeamSize =
      teamSize +
      getTeamSlots(pokemonEntering, player.blessings) -
      (pokemonLeaving ? getTeamSlots(pokemonLeaving, player.blessings) : 0)
    return (
      newTeamSize <= teamSize || newTeamSize <= player.experienceManager.level
    )
  }

  pickGift(
    playerId: string,
    choiceId: string,
    choiceIndex: number
  ) {
    const player = this.state.players.get(playerId)
    if (!player) return
    const partner = this.state.players.get(player.doubleUpPartnerId)
    if (!partner) return

    const choice = player.choices.find((c) => c.id === choiceId)
    if (
      !choice ||
      choiceIndex < 0 ||
      choiceIndex >= choice.armoryOptions?.length
    )
      return
    
      
    if (choice.armoryOptions.length > 0) {
      const gift = choice.armoryOptions[choiceIndex]
      if (gift && (player.money < ArmoryOptionsPrice[gift])) {
        // Show warning not enough gold
        return
      }
      const giftEffect = armoryGiftService[gift]

      // Process each gift - each armory option has its corresponding function to trigger
      const res = giftEffect?.(partner, player, this.state);

      if (!res) return
      player.doubleUpGifts.push(gift)
      player.money -= ArmoryOptionsPrice[gift]
      if (
        player.blessings.includes(Blessing.CHARITY) &&
        ArmoryOptionsPrice[gift] > 0
      ) {
        partner.addBlessingGold(ArmoryOptionsPrice[gift])
      }
    }

    removeInArray(player.choices, choice)
  }

  rerollChoice(playerId: string, choiceId: string, slotIndex?: number) {
    const player = this.state.players.get(playerId)
    if (!player) return
    const index = player.choices.findIndex((c) => c.id === choiceId)
    if (index === -1) return
    const choice = player.choices[index]

    if (choice.type === "blessing") {
      this.rerollBlessingSlot(player, index, slotIndex)
      return
    }

    if (choice.type === "addPick") {
      if (typeof slotIndex === "number") {
        this.rerollAdditionalPickSlot(player, index, slotIndex)
      } else {
        this.rerollAdditionalPick(player, index)
      }
      return
    }

    if (choice.type === "legendary") {
      if (!choice.canReroll || !player.hasLegendaryReroll) return
      player.hasLegendaryReroll = false
      this.state.shop.assignUniquePropositions(
        player,
        this.state,
        player.legendaryPortalSynergies,
        index,
        "legendary"
      )
      return
    }

    if (choice.type === "wild_card") {
      if (!choice.canReroll || choice.wonderPickResultIndex !== -1) return
      player.choices[index] = new PlayerChoice({
        type: "wild_card",
        pokemons: pickWildCardCandidates(player, this.state),
        canReroll: false
      })
      return
    }

    if (
      !choice.canReroll ||
      this.state.specialGameRule !== SpecialGameRule.SMEARGLE_PACK
    )
      return

    // replace the choice with a fresh pack (new id) so the client sees the
    // choices array change and re-opens a new booster. One reroll = 2 packs.
    const pack = createSmearglePackPropositions(player)
    player.choices[index] = new PlayerChoice({
      type: "starter",
      pokemons: pack.map((card) => card.name),
      emotions: pack.map((card) => card.emotion),
      canReroll: false
    })
  }

  rerollAdditionalPick(player: Player, choiceIndex: number) {
    const choice = player.choices[choiceIndex]
    if (!choice.canReroll) return
    const pool =
      this.state.stageLevel === AdditionalPicksStages[0]
        ? this.additionalUncommonPool
        : this.state.stageLevel === AdditionalPicksStages[1]
          ? this.additionalRarePool
          : this.additionalEpicPool

    shuffleArray(pool)
    const previousPokemons = [...choice.pokemons] as Pkm[]
    const replacementIndices = pool
      .map((pokemon, index) => ({ pokemon, index }))
      .filter(
        ({ pokemon }) =>
          previousPokemons.includes(pokemon) === false &&
          this.state.additionalPokemons.includes(pokemon) === false
      )
      .slice(0, previousPokemons.length)
      .map(({ index }) => index)
    if (replacementIndices.length < previousPokemons.length) return

    const pokemons: Pkm[] = []
    replacementIndices.reverse().forEach((index) => {
      pokemons.unshift(pool.splice(index, 1)[0])
    })
    previousPokemons.forEach((pokemon) => pool.push(pokemon))
    shuffleArray(pool)

    player.choices[choiceIndex] = new PlayerChoice({
      type: "addPick",
      pokemons,
      items: pickNRandomIn(ItemComponentsNoScarf, pokemons.length),
      items2:
        choice.items2.length > 0
          ? pickNRandomIn(ItemComponentsNoScarf, pokemons.length)
          : undefined,
      canReroll: false
    })
  }

  /* ADDITIONAL_RETHINK_II: slots past the pokemon count address the paired item
     slots, so one reroll message can serve both rows */
  rerollAdditionalPickSlot(
    player: Player,
    choiceIndex: number,
    slotIndex: number
  ) {
    const choice = player.choices[choiceIndex]
    const nbPokemons = choice.pokemons.length
    const pokemons = [...choice.pokemons] as Pkm[]
    const items = [...choice.items]
    const rerollableSlots = [...choice.rerollableSlots]
    const rerollableItemSlots = [...choice.rerollableItemSlots]

    if (slotIndex >= nbPokemons) {
      const itemSlot = slotIndex - nbPokemons
      if (rerollableItemSlots[itemSlot] !== true) return
      const replacement = pickRandomIn(
        ItemComponentsNoScarf.filter(
          (component) => items.includes(component) === false
        )
      )
      if (!replacement) return
      items[itemSlot] = replacement
      rerollableItemSlots[itemSlot] = false
    } else {
      if (rerollableSlots[slotIndex] !== true) return
      const pool =
        this.state.stageLevel === AdditionalPicksStages[0]
          ? this.additionalUncommonPool
          : this.state.stageLevel === AdditionalPicksStages[1]
            ? this.additionalRarePool
            : this.additionalEpicPool

      /* the pool can be drained by the same stage's proposals; returning the
         current pick first keeps the reroll from silently doing nothing, and
         the other proposed slots are excluded so the reroll always visibly
         changes something */
      pool.push(pokemons[slotIndex])
      shuffleArray(pool)
      const drawIndex = pool.findIndex(
        (candidate) =>
          pokemons.includes(candidate) === false &&
          this.state.additionalPokemons.includes(candidate) === false
      )
      if (drawIndex === -1) return
      pokemons[slotIndex] = pool.splice(drawIndex, 1)[0]
      rerollableSlots[slotIndex] = false
    }

    // replacing the choice (new id) is what makes the client re-render, see rerollChoice
    player.choices[choiceIndex] = new PlayerChoice({
      type: "addPick",
      pokemons,
      items,
      items2: [...choice.items2],
      rerollableSlots,
      rerollableItemSlots,
      canReroll: choice.canReroll
    })
  }

  rerollBlessingSlot(player: Player, choiceIndex: number, slotIndex?: number) {
    const choice = player.choices[choiceIndex]
    if (typeof slotIndex !== "number") return
    if (choice.rerollableSlots[slotIndex] !== true) return
    /* the spares are a shared queue rather than one per slot: a short draw used
       to leave every slot but the first dead even with candidates left over */
    const rerollCandidates = [...choice.rerollCandidates]
    const replacement = rerollCandidates.shift()
    if (!replacement) return

    const blessings = [...choice.blessings]
    blessings[slotIndex] = replacement
    player.offeredBlessings.push(replacement)
    const rerollableSlots = choice.rerollableSlots.map(
      (rerollable, slot) =>
        slot !== slotIndex && rerollable && rerollCandidates.length > 0
    )

    // replacing the choice (new id) is what makes the client re-render, see rerollChoice
    const rerolledChoice = new PlayerChoice({
      type: "blessing",
      blessings,
      rerollCandidates,
      rerollableSlots
    })
    const snapshots = player.synergiesWithoutPokemonByWishChoiceId
    const synergiesWithoutPokemon = snapshots.get(choice.id)
    if (synergiesWithoutPokemon) {
      snapshots.delete(choice.id)
      snapshots.set(rerolledChoice.id, synergiesWithoutPokemon)
    }
    player.choices[choiceIndex] = rerolledChoice
  }

  selectSeed(playerId: string, seed: unknown) {
    const player = this.state.players.get(playerId)
    if (!player) return
    if (typeof seed !== "string" || !isIn(Seeds, seed)) return
    if (!player.items.includes(seed)) return
    player.armSeed(seed)
  }

  pickChoice(
    playerId: string,
    choiceId: string,
    choiceIndex: number,
    bypassLackOfSpace = false
  ) {
    const player = this.state.players.get(playerId)
    if (!player) return
    const choice = player.choices.find((c) => c.id === choiceId)
    if (!choice) return

    if (choice.type === "scribble_quiz") {
      if (choiceIndex !== 0 && choiceIndex !== 1) return
      if (choice.quizAnswerIndex !== -1) return
      const values = getScribbleQuizValues(
        [...choice.pokemons] as Pkm[],
        choice.quizStat
      )
      const isCorrect = isScribbleQuizAnswerCorrect(values, choiceIndex)
      choice.quizValues = values
      choice.quizAnswerIndex = choiceIndex
      choice.quizCorrect = isCorrect
      choice.quizUnlockedShape = isCorrect
        ? (grantRandomScribbleShape(player) ?? "")
        : ""
      this.clock.setTimeout(
        () => removeInArray(player.choices, choice),
        SCRIBBLE_QUIZ_FEEDBACK_DURATION
      )
      return
    }

    if (choice.type === "wild_card") {
      if (choice.wonderPickResultIndex !== -1) return
      const resultIndex = Math.floor(Math.random() * choice.pokemons.length)
      this.grantWildCardLeader(player, choice.pokemons[resultIndex] as Pkm)
      choice.wonderPickResultIndex = resultIndex
      this.clock.setTimeout(
        () => removeInArray(player.choices, choice),
        WILD_CARD_REVEAL_DURATION
      )
      return
    }

    /* The client greys the other propositions, but the refusal has to be here:
       picking the wrong unique would leave the lesson's step unreachable with
       no way to choose again. */
    const guidePick = getGuideForcedProposition(this.state)
    if (
      guidePick &&
      choice.pokemons.length > 0 &&
      choice.pokemons[choiceIndex] !== guidePick
    ) {
      return
    }

    // additional picks are chosen for the component they carry, not the unit
    const guidePickItem = getGuideForcedPickItem(this.state)
    if (
      guidePickItem &&
      choice.items.length > 0 &&
      choice.items[choiceIndex] !== guidePickItem
    ) {
      return
    }

    if (choice.type === "blessing") {
      const blessing = choice.blessings[choiceIndex]
      if (!blessing) return
      const synergiesWithoutPokemon =
        player.synergiesWithoutPokemonByWishChoiceId.get(choice.id) ?? []
      if (!this.grantBlessing(player, blessing, synergiesWithoutPokemon)) {
        /* the Wish could not be granted, most often for lack of bench space.
           Without this the card just goes dead and the player is left guessing */
        this.clients
          .find((cli) => cli.auth.uid === player.id)
          ?.send(Transfer.BLESSING_REFUSED, choice.id)
        return
      }
      player.synergiesWithoutPokemonByWishChoiceId.delete(choice.id)
      removeInArray(player.choices, choice)
      rememberBlessingToLearn(player, blessing, this.state)
      return
    }

    if (choice.type === "glorious_battle") {
      const item = choice.items[choiceIndex]
      if (!item) return
      player.items.push(item)
      player.gloriousBattleReward =
        choice.items.find((other) => other !== item) ?? null
      removeInArray(player.choices, choice)
      return
    }

    if (choice.type === "supply") {
      const item = choice.items[choiceIndex]
      if (!item) return
      const supplyBlessing = (Object.keys(SupplyItems) as Blessing[]).find(
        (blessing) => SupplyItems[blessing]?.includes(item)
      )
      if (supplyBlessing) player.supplyItemByBlessing.set(supplyBlessing, item)
      player.items.push(item)
      removeInArray(player.choices, choice)
      return
    }

    /* resolved before the generic validation below, which measures the index
       against pokemons/items/scribbleShapes and would reject every index here */
    if (choice.type === "galar_fossil") {
      const fossil = choice.galarFossils[choiceIndex]
      if (!fossil) return
      discoverGalarFossil(player, fossil)
      removeInArray(player.choices, choice)
      return
    }

    if (choice.type === "starter_choice") {
      const pkm = choice.pokemons[choiceIndex] as Pkm
      if (!pkm) return
      player.starterChoicePokemon = pkm
      player.starterChoiceRoundsLeft = STARTER_CHOICE_EXTRA_ROUNDS
      giftStarterChoiceCopy(player)
      removeInArray(player.choices, choice)
      return
    }

    // resolved here before the generic validation, which assumes homogeneous options
    if (choice.type === "evolution_lab_reward") {
      const reward = choice.rewards[choiceIndex]
      if (reward === "gem") {
        const gem = choice.items[0]
        if (gem && isIn(SynergyGems, gem)) {
          // a gem activates its synergy via bonusSynergies; holding it does nothing
          const type = SynergyGivenByGem[gem]
          player.bonusSynergies.set(
            type,
            (player.bonusSynergies.get(type) ?? 0) + 1
          )
          player.items.push(gem)
          player.updateSynergies()
        }
      } else if (reward === "components") {
        choice.items2.forEach((component) => player.items.push(component))
      } else if (reward === "gold") {
        player.addMoney(EVOLUTION_LAB_REWARD_GOLD, true, null)
      } else if (reward === "rerolls") {
        player.shopFreeRolls += EVOLUTION_LAB_REWARD_REROLLS
      } else if (reward === "exp") {
        player.addExperience(EVOLUTION_LAB_REWARD_EXP)
      } else {
        return
      }
      removeInArray(player.choices, choice)
      return
    }

    if (
      choiceIndex < 0 ||
      choiceIndex >=
        (choice.pokemons?.length || choice.items?.length)
    )
      return

    if (choice.pokemons.length > 0) {
      const pkm = choice.pokemons[choiceIndex]
      let pokemonsObtained: Pokemon[] = (
        pkm in PkmDuos ? PkmDuos[pkm] : [pkm]
      ).map((p) => PokemonFactory.createPokemonFromName(p, player))

      const pokemon = pokemonsObtained[0]
      const isEvolution =
        pokemon.evolutionRule &&
        pokemon.evolutionRule.type === EvolutionRuleType.COUNT &&
        EvolutionManager.canEvolveIfGettingOne(pokemon, player)

      const freeSpace = getFreeSpaceOnBench(player.board, getBenchSize(player.blessings))

      if (
        freeSpace < pokemonsObtained.length &&
        !bypassLackOfSpace &&
        !isEvolution
      )
        return false // prevent picking if not enough space on bench

      if (pkm in PkmDuos) player.pickedDuo = true

      if (
        choice.type === "legendary" &&
        pokemon.rarity === Rarity.EPIC &&
        pokemon.additional
      ) {
        this.state.shop.addAdditionalPokemon(
          PkmFamily[pokemon.name],
          this.state,
          true
        )
      }

      if (choice.type === "addPick") {
        if (pokemonsObtained[0]?.regional) {
          // If player picked their regional variant, we need to add the base pokemon to the shop pool
          const basePkm = (Object.keys(PkmRegionalVariants).find((p) =>
            PkmRegionalVariants[p].includes(pokemonsObtained[0].name)
          ) ?? pokemonsObtained[0].name) as Pkm
          this.state.shop.addAdditionalPokemon(basePkm, this.state)
          player.regionalPokemons.push(pkm as Pkm)
        } else {
          this.state.shop.addAdditionalPokemon(pkm, this.state)
        }

        const isChosenOnesRule =
          this.state.specialGameRule === SpecialGameRule.CHOSEN_ONES
        const isChosenOnesWish = this.state.hasBlessing(
          player.id,
          Blessing.CHOSEN_ONES
        )
        if (isChosenOnesRule || isChosenOnesWish) {
          pokemonsObtained = pokemonsObtained.map((pkm) => {
            const evolution = pkm.hasEvolution
              ? EvolutionManager.getEvolution(
                  pkm,
                  player,
                  this.state.stageLevel
                )
              : pkm.name
            const rank = [Rarity.UNCOMMON, Rarity.RARE, Rarity.EPIC].indexOf(
              pkm.rarity
            )
            const replacement = PokemonFactory.createPokemonFromName(
              evolution,
              player
            )
            if (isChosenOnesRule) {
              replacement.addMaxHP([50, 100, 150][rank] ?? 50)
              replacement.addAttack([5, 10, 15][rank] ?? 5)
              replacement.addAbilityPower([15, 30, 45][rank] ?? 15)
            }
            if (isChosenOnesWish) replacement.chosenOne = true
            return replacement
          })
        }

        // update regional pokemons in case some regional variants of add picks are now available
        this.state.players.forEach((p) =>
          p.updateRegionalPool(this.state, false)
        )
      }

      if (choice.type === "starter") {
        player.firstPartner = pokemonsObtained[0].name

        if (this.state.specialGameRule === SpecialGameRule.EVOLUTION_LAB) {
          pokemonsObtained = pokemonsObtained.map((p) =>
            p.hasEvolution && p.name !== Pkm.EEVEE
              ? PokemonFactory.createPokemonFromName(
                  EvolutionManager.getEvolution(
                    p,
                    player,
                    this.state.stageLevel
                  ),
                  player
                )
              : p
          )
        }
        if (this.state.specialGameRule === SpecialGameRule.SMEARGLE_PACK) {
          const starter = pokemonsObtained[0]
          // never shiny in this Scribble, even with a shiny portrait selected
          // in the collection, and with the emotion the player saw on the card
          starter.shiny = false
          const emotion = choice.emotions[choiceIndex]
          if (emotion) starter.emotion = emotion
          // apply the DIAY balancing (nerf/buff by power score) to the picked unit
          applyScribbleStarterStats(
            starter,
            player,
            getScribbleStarterPowerScore(starter.name)
          )
          // the component a normal starter pick comes with
          player.items.push(pickRandomIn(ItemComponentsNoFossilOrScarf))
        }
      }

      pokemonsObtained.forEach((pokemon) => {
        const freeCellX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings))
        if (isEvolution) {
          pokemon.positionX = freeCellX ?? -1 // temporary position off the board just to handle evolution
          pokemon.positionY = 0
          player.board.set(pokemon.id, pokemon)
          pokemon.onAcquired(player)
          this.checkEvolutionsAfterPokemonAcquired(playerId)
        } else if (freeCellX !== null) {
          pokemon.positionX = freeCellX
          pokemon.positionY = 0
          player.addWishSynergies([pokemon])
          player.board.set(pokemon.id, pokemon)
          pokemon.onAcquired(player)
        } else {
          // sell picked pokemon if no more space on bench and bypassLackOfSpace is true
          const sellPrice = getSellPrice(
            pokemon,
            this.state.specialGameRule,
            false,
            player.blessings,
            player.board
          )
          player.addMoney(sellPrice, true, null)
        }
      })

      if (
        choice.type === "starter" &&
        this.state.specialGameRule === SpecialGameRule.JUGGERNAUT
      ) {
        applyJuggernautStats(pokemonsObtained[0], this.state)
      }
    }

    if (choice.items.length > 0) {
      if (choice.isPveReward) {
        player.forgottenPveItems = choice.items
          .filter((_, index) => index !== choiceIndex)
          .slice(0, 2)
      }
      const grantItem = (it: Item) => {
        if (isIn(Wands, it)) {
          player.fairyWands.push(it)
          player.updateFairyWands()
        } else {
          player.items.push(it)
        }
      }
      const pickedItem = choice.items[choiceIndex]
      if (pickedItem) grantItem(pickedItem)
      // SIX_PACK: pokemon picks and item choices carry a paired second item
      const secondItem = choice.items2[choiceIndex]
      if (
        this.state.specialGameRule === SpecialGameRule.SIX_PACK &&
        secondItem
      ) {
        grantItem(secondItem)
      }
    }

    removeInArray(player.choices, choice)
    if (choice.type === "legendary") {
      inviteGuildRewardVisitor(player, this.state)
    }
  }

  grantWildCardLeader(player: Player, pkm: Pkm) {
    const leader = PokemonFactory.createPokemonFromName(pkm, player)
    makeWildCardLeader(leader)
    const position = getFirstAvailablePositionOnBoard(
      player.board,
      leader.range
    )
    if (!position) return
    if (
      getPokemonData(pkm).additional &&
      !this.state.additionalPokemons.includes(pkm)
    ) {
      this.state.shop.addAdditionalPokemon(pkm, this.state)
      this.state.wonderPickAdditionalPokemons.push(pkm)
    }
    leader.positionX = position[0]
    leader.positionY = position[1]
    player.board.set(leader.id, leader)
    leader.onAcquired(player)
    // the component a normal starter pick comes with
    player.items.push(pickRandomIn(ItemComponentsNoFossilOrScarf))
    player.firstPartner = leader.name
    player.updateSynergies()
    player.boardSize = this.getTeamSize(player.board, player.blessings)
  }

  // without a position the shape is erased
  setScribblePainting(
    player: Player,
    painting: { shapeType: ScribbleShapeType; x?: number; y?: number }
  ) {
    const { shapeType, x, y } = painting
    if (!player.scribbleShapesCollected.includes(shapeType)) return
    let cells: number[] | null = null
    if (x !== undefined || y !== undefined) {
      if (!Number.isInteger(x) || !Number.isInteger(y)) return
      cells = getScribbleShapeCellsAt(shapeType, x!, y!)
      if (cells === null) return
      const otherCells = new Set(
        player.scribbleShapes
          .filter((shape) => shape.shapeType !== shapeType)
          .flatMap((shape) => [...shape.cells])
      )
      if (cells.some((cell) => otherCells.has(cell))) return
    }
    const currentIndex = player.scribbleShapes.findIndex(
      (shape) => shape.shapeType === shapeType
    )
    if (currentIndex !== -1) player.scribbleShapes.splice(currentIndex, 1)
    if (cells !== null) {
      player.scribbleShapes.push(new ScribbleShape(shapeType, cells))
    }

    const paintedCells = new Set(
      [...player.scribbleShapes].flatMap((shape) => [...shape.cells])
    )
    if (paintedCells.size === BOARD_WIDTH * (BOARD_SIDE_HEIGHT - 1)) {
      this.grantArtistTitle(player)
    }
  }

  // saved immediately, the end-of-game save skips short games
  async grantArtistTitle(player: Player) {
    if (player.isBot || player.titles.has(Title.ARTIST)) return
    player.titles.add(Title.ARTIST)
    try {
      const usr = await UserMetadata.findOne({ uid: player.id })
      if (!usr || usr.titles?.includes(Title.ARTIST)) return
      usr.titles = [...(usr.titles ?? []), Title.ARTIST]
      notificationsService.addNotification(player.id, "new_title", Title.ARTIST)
      if (usr.level >= GADGETS.palette.levelRequired) {
        notificationsService.addNotification(
          player.id,
          "new_theme",
          THEME_BY_TITLE[Title.ARTIST]!
        )
      }
      await usr.save()
    } catch (error) {
      logger.error("error granting the artist title", error)
    }
  }

  // the coin face is sent at once, the Wish only once the coin has landed
  // false when the Wish could not be granted, most often for lack of bench space
  grantBlessing(
    player: Player,
    blessing: Blessing,
    synergiesWithoutPokemon: Synergy[]
  ): boolean {
    // the blessing state is attached before the effect runs, so an effect can
    // write to it right away, as WATER_FOUNTAIN does with its ponds
    const owned =
      this.state.blessingsByPlayerId.get(player.id) ?? new PlayerBlessings()
    this.state.blessingsByPlayerId.set(player.id, owned)
    player.blessingsRef = owned

    const applyEffect = blessingEffectService[blessing]
    const moneyBeforeBlessing = player.money
    if (applyEffect && applyEffect(player, this.state, this) === false) {
      return false
    }
    payOffSynergyFamilyWishGold(player, blessing, synergiesWithoutPokemon)
    owned.blessings.push(blessing)
    player.blessings.push(blessing)
    // the effect ran before the push, so a Wish granting a synergy to its
    // gift would only show it after the next board change
    player.updateSynergies()
    grantGambleReward(player, this.state, this, blessing)
    if (blessing === Blessing.GOLDEN_FLIP) this.tossGoldenFlip(player)
    const client = this.clients.find((cli) => cli.auth.uid === player.id)
    const moneyGained = player.money - moneyBeforeBlessing
    if (moneyGained > 0) client?.send(Transfer.PLAYER_INCOME, moneyGained)
    if (isIn(BLESSINGS_WITH_PICK_SONG, blessing)) {
      client?.send(Transfer.BLESSING_SONG, blessing)
    }
    return true
  }

  tossGoldenFlip(player: Player) {
    const client = () =>
      this.clients.find((connected) => connected.auth.uid === player.id)
    const tier = rollGoldenFlipTier()
    client()?.send(Transfer.GOLDEN_FLIP_TOSS, tier)
    this.clock.setTimeout(() => {
      const reward = grantRandomBlessingOfTier(player, this.state, this, tier)
      client()?.send(Transfer.GOLDEN_FLIP_RESULT, reward ?? null)
    }, GOLDEN_FLIP_TOSS_MS + GOLDEN_FLIP_LANDED_PAUSE_MS)
  }

  computeRoundDamage(
    opponentTeam: MapSchema<IPokemonEntity>,
    stageLevel: number
  ) {
    let survivors = 0
    opponentTeam.forEach((pokemon) => {
      if (!pokemon.isSpawn && pokemon.passive !== Passive.INANIMATE) {
        survivors += 1
      }
    })
    return Math.ceil(stageLevel / 2) + survivors
  }

  rankPlayers() {
    if (this.state.gameMode === GameMode.DOUBLE_UP) {
      return this.rankPlayersDoubleUp()
    }
    const rankArray = new Array<{ id: string; life: number; level: number }>()
    this.state.players.forEach((player) => {
      if (!player.alive) {
        return
      }

      rankArray.push({
        id: player.id,
        life: player.life,
        level: player.experienceManager.level
      })
    })

    const sortPlayers = (
      a: { id: string; life: number; level: number },
      b: { id: string; life: number; level: number }
    ) => {
      let diff = b.life - a.life
      if (diff == 0) {
        diff = b.level - a.level
      }
      return diff
    }

    rankArray.sort(sortPlayers)

    rankArray.forEach((rankPlayer, index) => {
      const player = this.state.players.get(rankPlayer.id)
      if (player) {
        player.rank = index + 1
      }
    })
  }

  settleDuoElo() {
    const settledTeams = this.duoEloMatch?.settleTeams(this.state.players) ?? []
    if (settledTeams.length === 0) return
    const saves = settledTeams.flatMap(({ playerIds, eloChange }) =>
      playerIds.map(async (playerId) => {
        const result = await applyDuoEloChange(playerId, eloChange)
        if (!result) return
        this.state.duoEloResultByPlayerId.set(
          playerId,
          new DuoEloResult(result.elo, result.change)
        )
      })
    )
    Promise.allSettled(saves)
      .then((results) => {
        results.forEach((result) => {
          if (result.status === "rejected") {
            logger.error("Error saving Elo", result.reason)
          }
        })
        return fetchEloLeaderboard()
      })
      .catch((error) => logger.error("Error refreshing Elo ladder", error))
  }

  rankPlayersDoubleUp() {
    const teamMap = new Map<string, { life: number; level: number; ids: string[]; alive: boolean; eliminationRound: number }>() 
    this.state.players.forEach((player) => {
      if (!teamMap.has(player.doubleUpTeamId)) {
        teamMap.set(player.doubleUpTeamId, { life: Infinity, level: 0, ids: [], alive: false, eliminationRound: 999 })
      }
      const entry = teamMap.get(player.doubleUpTeamId)!
      entry.eliminationRound = Math.min(entry.eliminationRound, player.doubleUpEliminationRound)
      entry.life = Math.min(entry.life === 0 && entry.ids.length === 0 ? Infinity : entry.life, player.life)
      entry.level += player.experienceManager.level
      entry.ids.push(player.id)
      entry.alive = entry.alive || player.alive
    })
    const teamArray = [...teamMap.values()]
    teamArray.sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1
      if (!a.alive && !b.alive) {
        if (a.eliminationRound !== b.eliminationRound) {
          return b.eliminationRound - a.eliminationRound // later death = better rank?
        }
      }
      return b.life - a.life || b.level - a.level
    })

    teamArray.forEach((team, i) => {
      team.ids.forEach((id) => {
        const player = this.state.players.get(id)
        if (player) player.rank = i + 1
      })
    })
  }


  onRoomDeleted(roomId) {
    if (this.roomId === roomId) {
      this.disconnect(CloseCodes.ROOM_DELETED)
    }
  }
}
