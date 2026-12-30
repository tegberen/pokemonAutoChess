import { CloseCode, getStateCallbacks, type Room } from "@colyseus/sdk"
import firebase from "firebase/compat/app"
import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router"
import { toast } from "react-toastify"
import {
  getCurrentGameEvent,
  getVictoryRoadPointsAfterGame,
  MinStageForGameToCount,
  RegionDetails,
  SynergyTiersThresholds
} from "../../../config"
import {
  getCollectionTiles,
  type WishesPlayed
} from "../../../config/game/wish-collection"
import type { IPokemonRecord } from "../../../models/colyseus-models/game-record"
import type Player from "../../../models/colyseus-models/player"
import { sortSynergiesForDisplay } from "../../../models/colyseus-models/synergies"
import type { Wanderer } from "../../../models/colyseus-models/wanderer"
import { isPveStage } from "../../../core/guide/guide-stage"
import type AfterGameState from "../../../rooms/states/after-game-state"
import type GameState from "../../../rooms/states/game-state"
import {
  type IAfterGamePlayer,
  type IBoardEvent,
  type IChatV2,
  type IDps,
  type IDragDropCombineMessage,
  type IDragDropItemMessage,
  type IDragDropMessage,
  type IExperienceManager,
  type IPlayer,
  Transfer
} from "../../../types"
import {
  type Blessing,
  type BlessingTier,
  EPIC_COMMITMENT_GOLD,
  EPIC_COMMITMENT_HEADS_GOLD,
  GOLDEN_FLIP_TOSS_MS,
  type SpindaCasinoSlot
} from "../../../types/enum/Blessing"
import { CloseCodes, CloseCodesMessages } from "../../../types/enum/CloseCodes"
import { ConnectionStatus } from "../../../types/enum/ConnectionStatus"
import { GameMode, GamePhaseState, Team } from "../../../types/enum/Game"
import type { Item } from "../../../types/enum/Item"
import { Passive } from "../../../types/enum/Passive"
import { type Pkm, PkmIndex } from "../../../types/enum/Pokemon"
import type { Synergy } from "../../../types/enum/Synergy"
import { WandererType } from "../../../types/enum/Wanderer"
import { GameEvent } from "../../../types/events"
import type { NonFunctionPropNames } from "../../../types/HelperTypes"
import type { DisplayText } from "../../../types/strings/DisplayText"
import type { ErrorMessage } from "../../../types/strings/ErrorMessage"
import { getAvatarString, getPortraitSrc } from "../../../utils/avatar"
import { logger } from "../../../utils/logger"
import { schemaValues } from "../../../utils/schemas"
import type { VictoryScene } from "../game/components/board-manager"
import {
  type DailyDuelFinisher,
  showDailyDuelVictory
} from "../game/components/daily-duel-victory"
import { showDoubleUpVictory } from "../game/components/double-up-victory"
import GameContainer from "../game/game-container"
import GuideOverlay from "./component/guide/guide-overlay"
import type GameScene from "../game/scenes/game-scene"
import {
  selectSpectatedPlayer,
  useAppDispatch,
  useAppSelector
} from "../hooks"
import {
  authenticateUser,
  client,
  IN_GAME_RECONNECTION_TOKEN_EXPIRATION_IN_SECONDS,
  joinGame,
  rooms,
  storeGameReconnectionToken
} from "../network"
import store from "../stores"
import {
  addDpsMeter,
  addPlayer,
  changeDpsMeter,
  changePlayer,
  changeShop,
  changeShopJuggernautStats,
  setBazaarSlot,
  type IBazaarOffer,
  addPartnerMessage,
  leaveGame,
  setPartnerChatAvailable,
  setPartnerMessages,
  removeDpsMeter,
  removePlayer,
  setAdditionalPokemons,
  setWishAdditionalPokemons,
  setWonderPickAdditionalPokemons,
  setPlayerBlessings,
  setPlayerFossilUnlocks,
  setPlayerGhostIncantations,
  setBlessingsEnabled,
  setJirachiWishSelection,
  setEmotesUnlocked,
  setGameMode,
  setGuideStep,
  setGuideStepAcked,
  setGuideSynergy,
  setInterest,
  setLife,
  setLoadingProgress,
  setMaxInterest,
  setMoney,
  setDoubleUpChampions,
  setFinalistIds,
  setPhase,
  setPodium,
  setSmeargleScribbleChampion,
  setRoundTime,
  setShopFreeRolls,
  setShopLocked,
  setSpecialGameRule,
  setSpectatorCount,
  blessingRefused,
  startGoldenFlip,
  revealGoldenFlip,
  setSpindaCasinoPulls,
  setEpicCommitmentFlip,
  setStageLevel,
  setIsSecretBazaarOpen,
  setHasGuild,
  setHasMirrorWorld,
  setIsGuildOpen,
  setGuildBounty,
  setPveVariantIndexByStage,
  setWeatherThreshold,
  setStreak,
  setSynergies,
  setWeather,
  updateExperienceManager
} from "../stores/GameStore"
import {
  setConnectionStatus,
  setErrorAlertMessage
} from "../stores/NetworkStore"
import GameChoice from "./component/game/game-choice"
import GameGuild from "./component/game/game-guild"
import GameGoldenFlip from "./component/game/game-golden-flip"
import GameSpindaCasino from "./component/game/game-spinda-casino"
import GameEpicCommitmentFlip from "./component/game/game-epic-commitment-flip"
import GameDpsMeter from "./component/game/game-dps-meter"
import GameExpeditions from "./component/game/game-expeditions"
import GameFinalRank from "./component/game/game-final-rank"
import GameLoadingScreen from "./component/game/game-loading-screen"
import GamePlayers from "./component/game/game-players"
import GameShop from "./component/game/game-shop"
import GameSpectatePlayerInfo from "./component/game/game-spectate-player-info"
import GameStageInfo from "./component/game/game-stage-info"
import GameSynergies from "./component/game/game-synergies"
import GameVictoryGazette, {
  type VictoryResult
} from "./component/game/game-victory-gazette"
import GameToasts from "./component/game/game-toasts"
import {
  canReloadTestLab,
  openTestLab,
  reloadOnceServerIsBack
} from "./component/test-lab/test-lab-connection"
import TestLab from "./component/test-lab/test-lab"
import { MainSidebar } from "./component/main-sidebar/main-sidebar"
import { ConnectionStatusNotification } from "./component/system/connection-status-notification"
import { playBlessingSong, playMusic, preloadMusic } from "./utils/audio"
import { setSpiritCoinRewardThisGame } from "./utils/descriptions"
import { LocalStoreKeys, localStore } from "./utils/store"
import {
  transformBoardCoordinates,
  transformEntityCoordinates
} from "./utils/utils"

let gameContainer: GameContainer

export function getGameScene(): GameScene | undefined {
  return gameContainer?.game?.scene?.getScene<GameScene>("gameScene") as
    | GameScene
    | undefined
}

export function getGameContainer(): GameContainer {
  return gameContainer
}

export function cyclePlayers(amt: number) {
  const players = schemaValues(gameContainer.room?.state.players)
  playerClick(
    players[
      (players.findIndex((p) => p === gameContainer.player) +
        amt +
        players.length) %
        players.length
    ].id
  )
}

export function playerClick(id: string) {
  const scene = getGameScene()
  gameContainer?.room?.send(Transfer.SPECTATE, id)
  if (scene?.spectate) {
    if (gameContainer?.room?.state?.players) {
      const spectatedPlayer = gameContainer?.room?.state?.players.get(id)
      if (spectatedPlayer) {
        gameContainer.setPlayer(spectatedPlayer)

        const simulation = gameContainer?.room?.state.simulations.get(
          spectatedPlayer.simulationId
        )
        if (simulation) {
          gameContainer.setSimulation(simulation)
        }
      }

      gameContainer?.gameScene?.board?.updateScoutingAvatars()
    }
  }
}

function showMoneyToast(value: number) {
  toast(
    <div className="toast-player-income">
      <span style={{ verticalAlign: "middle" }}>
        {value > 0 ? `+${value}` : value}
      </span>
      <img className="icon-money" src="/assets/icons/money.svg" alt="$" />
    </div>,
    { containerId: "toast-money" }
  )
}

function getVictoryRoadResult(state: GameState) {
  const { uid, profile } = store.getState().network
  const player = state.players.get(uid)
  if (
    !player ||
    !profile ||
    !state.startedAsVictoryRoadGame ||
    getCurrentGameEvent() !== GameEvent.VICTORY_ROAD
  ) {
    return undefined
  }
  // leaving while still in the game ranks the player last of those alive, but
  // only once the server has handled the leave
  const isDuo = state.gameMode === GameMode.DOUBLE_UP
  const alivePlayers = schemaValues(state.players).filter((p) => p.alive)
  const lastRankAlive = isDuo
    ? new Set(alivePlayers.map((p) => p.doubleUpTeamId)).size
    : alivePlayers.length
  const finalRank = player.life > 0 ? lastRankAlive : player.rank
  const pointsBeforeGame =
    (isDuo ? profile.duoEventPoints : profile.eventPoints) ?? 0
  const victoryRoadPoints = getVictoryRoadPointsAfterGame(
    pointsBeforeGame,
    finalRank,
    isDuo
  )
  return {
    victoryRoadPoints,
    victoryRoadPointsChange: victoryRoadPoints - pointsBeforeGame
  }
}

function getDuoEloResult(state: GameState) {
  const result = state.duoEloResultByPlayerId.get(store.getState().network.uid)
  return result && { duoElo: result.elo, duoEloChange: result.change }
}

function getNewWishes(state: GameState): Blessing[] {
  const { uid, profile } = store.getState().network
  // without counts the older Wishes are not filled in yet: all would look new
  const wishesPlayed: WishesPlayed | undefined =
    profile?.wishesPlayed ?? (profile?.games === 0 ? {} : undefined)
  if (
    !wishesPlayed ||
    state.gameMode === GameMode.GUIDE ||
    state.stageLevel < MinStageForGameToCount
  ) {
    return []
  }
  const wishes = state.blessingsByPlayerId.get(uid)?.blessings ?? []
  return getCollectionTiles(wishes).filter((wish) => !wishesPlayed[wish])
}

const VICTORY_SCENE_DURATION_MS = 10000

export default function Game({ isTestLab = false }: { isTestLab?: boolean }) {
  const dispatch = useAppDispatch()
  const { t: tBase } = useTranslation(); const t = tBase as any
  const navigate = useNavigate()
  const connectionStatus = useAppSelector(
    (state) => state.network.connectionStatus
  )
  const room: Room<GameState> | undefined = rooms.game
  const uid: string = useAppSelector((state) => state.network.uid)
  const spectatedPlayerId: string = useAppSelector(
    (state) => state.game.playerIdSpectated
  )
  /* immer gives the player a new identity on every field change - money, life,
     board, a single dps counter - so selecting the whole object re-rendered this
     root component constantly, and the entire tree under it. Only alive is read */
  const spectatedPlayerAlive = useAppSelector(
    (state) => selectSpectatedPlayer(state)?.alive
  )
  const spectate = spectatedPlayerId !== uid || !spectatedPlayerAlive

  const initialized = useRef<boolean>(false)
  const connecting = useRef<boolean>(false)
  const connected = useRef<boolean>(false)
  const victorySceneShown = useRef<boolean>(false)
  const [isVictoryScene, setVictoryScene] = useState<boolean>(false)
  const [victoryResults, setVictoryResults] = useState<VictoryResult[]>([])
  const [isWinnerWaitingForVictory, setWinnerWaitingForVictory] =
    useState<boolean>(false)
  const playVictoryScene = (
    victoryScene: VictoryScene,
    results: VictoryResult[],
    isWinner: boolean
  ) => {
    setWinnerWaitingForVictory(isWinner)
    getGameScene()?.board?.transitionToVictory(victoryScene, () => {
      // cleared only now so the stage and HP don't flash back during the fade
      dispatch(setFinalistIds([]))
      setVictoryResults(results)
      setVictoryScene(true)
    })
  }
  const showFinalBoard = () => {
    getGameScene()?.board?.exitVictoryMode(gameContainer.player!)
    setVictoryScene(false)
    spectateTillTheEnd()
  }
  const victoryWinnerIds = useRef<string[]>([])
  const [canRequestFinale, setCanRequestFinale] = useState<boolean>(false)
  const [isFinaleRequested, setFinaleRequested] = useState<boolean>(false)
  const [finaleProposerName, setFinaleProposerName] = useState<string | null>(
    null
  )
  const requestFinale = () => {
    room?.send(Transfer.FINALE_REQUEST)
    setFinaleRequested(true)
  }
  const acceptFinale = () => {
    setFinaleProposerName(null)
    requestFinale()
  }
  const declineFinale = () => {
    setFinaleProposerName(null)
    room?.send(Transfer.FINALE_DECLINE)
  }
  const [loaded, setLoaded] = useState<boolean>(false)
  const [connectError, setConnectError] = useState<string>("")
  const [finalRank, setFinalRank] = useState<number>(0)
  enum FinalRankVisibility {
    HIDDEN,
    VISIBLE,
    CLOSED
  }
  const [finalRankVisibility, setFinalRankVisibility] =
    useState<FinalRankVisibility>(FinalRankVisibility.HIDDEN)
  const container = useRef<HTMLDivElement>(null)

  const currentGameEvent = getCurrentGameEvent()

  const MAX_ATTEMPS_RECONNECT = 3

  const connectToGame = useCallback(
    async (attempts = 1) => {
      if (isTestLab) {
        try {
          await openTestLab()
          connected.current = true
          connecting.current = false
          dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
        } catch (error) {
          logger.error("test lab error", error)
          setConnectError(error instanceof Error ? error.message : `${error}`)
          dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_FAILED))
        }
        return
      }
      logger.debug(
        `connectToGame attempt ${attempts} / ${MAX_ATTEMPS_RECONNECT}`
      )
      const cachedReconnectionToken = localStore.get(
        LocalStoreKeys.RECONNECTION_GAME
      )?.reconnectionToken
      if (cachedReconnectionToken) {
        connecting.current = true

        client
          .reconnect<GameState>(cachedReconnectionToken)
          .then((room: Room) => {
            joinGame(room, IN_GAME_RECONNECTION_TOKEN_EXPIRATION_IN_SECONDS)
            connected.current = true
            connecting.current = false
            dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
          })
          .catch((error) => {
            if (attempts < MAX_ATTEMPS_RECONNECT) {
              setTimeout(async () => await connectToGame(attempts + 1), 1000)
            } else {
              let connectError = error.message
              if (error.code === 4212) {
                // room disposed
                connectError = "This game does no longer exists"
              }
              //TODO: handle more known error codes with informative messages
              setConnectError(connectError)
              dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_FAILED))
              logger.error("reconnect error", error)
            }
          })
      } else {
        navigate("/") // no reconnection token, login again
      }
    },
    [client, dispatch]
  )

  const leave = useCallback(async () => {
    if (isTestLab) {
      gameContainer?.game?.destroy(true)
      dispatch(leaveGame(0))
      navigate("/lobby")
      return
    }
    const afterPlayers = new Array<IAfterGamePlayer>()

    const token = await firebase.auth().currentUser?.getIdToken()

    if (gameContainer && gameContainer.game) {
      gameContainer.game.destroy(true)
    }

    const nbPlayers = room?.state.players.size ?? 0

    if (nbPlayers > 0) {
      room?.state.players.forEach((p) => {
        const afterPlayer: IAfterGamePlayer = {
          games: p.games,
          name: p.name,
          id: p.id,
          rank: p.rank,
          avatar: p.avatar,
          title: p.title,
          role: p.role,
          pokemons: new Array<IPokemonRecord>(),
          synergies: new Array<{ name: Synergy; value: number }>(),
          gameStats: p.gameStats,
          wishes: [
            ...(room?.state.blessingsByPlayerId.get(p.id)?.blessings ?? [])
          ],
          bundles: [...p.doubleUpGifts]
        }

        const allSynergies = new Array<{ name: Synergy; value: number }>()
        p.synergies.forEach((v, k) => {
          allSynergies.push({ name: k as Synergy, value: v })
        })

        allSynergies.sort((a, b) => b.value - a.value)
        afterPlayer.synergies = allSynergies.slice(0, 5)

        if (p.board && p.board.size > 0) {
          p.board.forEach((pokemon) => {
            if (
              pokemon.positionY != 0 &&
              pokemon.passive !== Passive.INANIMATE &&
              !pokemon.truffleCottagePet
            ) {
              afterPlayer.pokemons.push({
                avatar: getAvatarString(
                  pokemon.index,
                  pokemon.shiny,
                  pokemon.emotion
                ),
                items: pokemon.items.toArray(),
                name: pokemon.name
              })
            }
          })
        }

        afterPlayers.push(afterPlayer)
      })
    }

    const eligibleToXP =
      nbPlayers >= 2 && (room?.state.stageLevel ?? 0) >= MinStageForGameToCount
    const gameMode = room?.state.gameMode

    const r = await client.create<AfterGameState>("after-game", {
      players: afterPlayers,
      idToken: token,
      eligibleToXP,
      gameMode,
      guideSynergy: room?.state.guideSynergy,
      newWishes: room ? getNewWishes(room.state) : [],
      ...(room && getVictoryRoadResult(room.state)),
      ...(room && getDuoEloResult(room.state))
    })
    localStore.set(
      LocalStoreKeys.RECONNECTION_AFTER_GAME,
      { reconnectionToken: r.reconnectionToken, roomId: r.roomId },
      30
    )
    if (r.connection.isOpen) {
      await r.leave(false)
    }
    dispatch(leaveGame(0))
    setSpiritCoinRewardThisGame(null)
    navigate("/after")
    if (room?.connection.isOpen) {
      room.leave()
    }
  }, [client, dispatch, room])

  const spectateTillTheEnd = () => {
    setFinalRankVisibility(FinalRankVisibility.CLOSED)
    gameContainer.spectate = true
    if (gameContainer.gameScene) {
      gameContainer.gameScene.spectate = true
      // rerender to make items and units not dragable anymore
      gameContainer.gameScene?.board?.renderBoard(false)
      gameContainer.gameScene?.itemsContainer?.render(
        gameContainer.player!.items
      )
    }
  }

  useEffect(() => {
    // create a history entry to prevent back button switching page immediately, and leave game properly instead
    window.history.pushState(null, "", window.location.href)
    const confirmLeave = () => {
      if (confirm("Do you want to leave game ?")) {
        leave()
      } else {
        // push again another entry to prevent back button from switching page, effectively canceling the back action
        window.history.pushState(null, "", window.location.href)
      }
    }
    // when pressing back button, properly leave game
    window.addEventListener("popstate", confirmLeave)

    // pause video background for performance
    const videoBg = document.getElementById(
      "videobg"
    ) as HTMLVideoElement | null
    if (videoBg) {
      videoBg.pause()
      videoBg.style.display = "none"
    }

    const gameElement = container.current

    return () => {
      if (videoBg) {
        // blocked until the user has interacted with the page; a background
        // video that does not resume is not worth an unhandled rejection
        videoBg.play().catch(() => {})
        videoBg.style.display = "block"
      }
      window.removeEventListener("popstate", confirmLeave)
      // a kick or a deleted room leaves this page without destroying the game,
      // which then kept running behind the lobby. StrictMode's remount in dev
      // keeps the element
      if (!gameElement?.isConnected) gameContainer?.game?.destroy(true)
    }
  }, [])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        getGameScene()?.board?.clearBoard()
      } else {
        getGameScene()?.board?.renderBoard(false)
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    try {
      fetch("/leaderboards")
        .then((res) => res.json())
        .then((data) => {
          dispatch(setPodium(data.dailyDuelPodium ?? []))
          dispatch(setDoubleUpChampions(data.doubleUpChampions ?? []))
          dispatch(
            setSmeargleScribbleChampion(data.smeargleScribbleChampion ?? [])
          )
        })
    } catch (e) {
      console.error("error fetching leaderboard", e)
    }
  }, [])

  useEffect(() => {
    const connect = () => {
      logger.debug("connecting to game")
      authenticateUser().then(async (user) => {
        if (user && !connecting.current) {
          connecting.current = true
          await connectToGame()
        }
      })
    }

    if (rooms.game?.connection.isOpen) {
      connected.current = true
      dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
    }

    if (!connected.current) {
      connect()
    } else if (
      !initialized.current &&
      room != undefined &&
      container?.current
    ) {
      logger.debug("initializing game")
      initialized.current = true
      const keepReconnectionToken = () => {
        if (isTestLab) return
        storeGameReconnectionToken(
          room,
          IN_GAME_RECONNECTION_TOKEN_EXPIRATION_IN_SECONDS
        )
      }
      keepReconnectionToken()

      gameContainer = new GameContainer(container.current, uid, room)

      const gameElm = document.getElementById("game")
      gameElm?.addEventListener(Transfer.DRAG_DROP, ((
        event: CustomEvent<IDragDropMessage>
      ) => {
        gameContainer.onDragDrop(event)
      }) as EventListener)
      gameElm?.addEventListener(Transfer.DRAG_DROP_ITEM, ((
        event: CustomEvent<IDragDropItemMessage>
      ) => {
        gameContainer.onDragDropItem(event)
      }) as EventListener)
      gameElm?.addEventListener(Transfer.DRAG_DROP_COMBINE, ((
        event: CustomEvent<IDragDropCombineMessage>
      ) => {
        gameContainer.onDragDropCombine(event)
      }) as EventListener)

      room.onMessage(Transfer.LOADING_COMPLETE, () => {
        setLoaded(true)
      })

      room.onMessage(Transfer.BLESSING_SONG, (blessing: Blessing) =>
        playBlessingSong(blessing, getGameScene() ?? undefined)
      )

      room.onMessage(Transfer.GOLDEN_FLIP_TOSS, (tier: BlessingTier) =>
        dispatch(startGoldenFlip(tier))
      )

      room.onMessage(
        Transfer.GOLDEN_FLIP_RESULT,
        (blessing: Blessing | null) => dispatch(revealGoldenFlip(blessing))
      )

      room.onMessage(
        Transfer.SPINDA_CASINO_PULLS,
        (pulls: SpindaCasinoSlot[]) => dispatch(setSpindaCasinoPulls(pulls))
      )

      room.onMessage(
        Transfer.GALE_WINGS_COLLECT,
        ({
          goldCollected,
          simulationId
        }: {
          goldCollected: number
          simulationId: string
        }) => {
          const showIncome = () => {
            if (goldCollected > 0) showMoneyToast(goldCollected)
          }
          const battle = getGameScene()?.battle
          if (battle?.simulation?.id === simulationId) {
            battle.collectGaleWingsEmbers(showIncome)
          } else {
            showIncome()
          }
        }
      )

      /* Guide refusals answer something the player just did on the board, so
         they float there rather than docking in a corner as a toast. */
      const showGuideMessage = (message: string) => {
        getGameScene()?.board?.displayGuideMessage(message)
      }

      room.onMessage(Transfer.GUIDE_PROTECTED_UNIT, (pkm: Pkm) => {
        showGuideMessage(t("guide.protected_unit", { pkm: t(`pkm.${pkm}`) }))
      })

      room.onMessage(Transfer.GUIDE_WRONG_CRAFT, (items: Item[]) => {
        // an empty list means this step builds nothing at all, not "wrong one"
        showGuideMessage(
          items.length === 0
            ? t("guide.craft_not_yet")
            : t("guide.wrong_craft", {
                items: items.map((item) => t(`item.${item}`)).join(", ")
              })
        )
      })

      room.onMessage(Transfer.GUIDE_WRONG_ITEM, (items: Item[]) => {
        // an empty list means this step equips nothing at all, not "wrong one"
        showGuideMessage(
          items.length === 0
            ? t("guide.equip_not_yet")
            : t("guide.wrong_item", {
                items: items.map((item) => t(`item.${item}`)).join(", ")
              })
        )
      })

      room.onMessage(Transfer.GUIDE_WRONG_TARGET, (pkm: Pkm) => {
        showGuideMessage(t("guide.wrong_target", { pkm: t(`pkm.${pkm}`) }))
      })

      const playDoubleUpVictory = (winnerIds: string[]) => {
        const winners = winnerIds.flatMap((id) => {
          const player = room.state.players.get(id)
          if (!player) return []
          return [
            {
              name: player.name,
              avatar: player.avatar,
              team: schemaValues(player.board).filter((p) => p.positionY > 0)
            }
          ]
        })
        const results = winnerIds.flatMap((id): VictoryResult[] => {
          const player = room.state.players.get(id)
          if (!player) return []
          return [
            {
              id: player.id,
              name: player.name,
              avatar: player.avatar,
              moneyEarned: player.gameStats.totalMoneyEarned,
              damageDealt: player.gameStats.totalPlayerDamageDealt,
              rerolls: player.gameStats.rerollCount,
              pokemons: schemaValues(player.board)
                .filter(
                  (pokemon) =>
                    pokemon.positionY !== 0 &&
                    pokemon.passive !== Passive.INANIMATE &&
                    !pokemon.truffleCottagePet
                )
                .map((pokemon) => ({
                  name: pokemon.name,
                  avatar: getAvatarString(
                    pokemon.index,
                    pokemon.shiny,
                    pokemon.emotion
                  ),
                  items: [...pokemon.items]
                })),
              activeSynergies: sortSynergiesForDisplay(
                Array.from(player.synergies) as [string, number][]
              ).filter(
                ([type, value]) => value >= SynergyTiersThresholds[type][0]
              ),
              blessings:
                store.getState().game.blessingsByPlayerId[player.id] ?? []
            }
          ]
        })
        playVictoryScene(
          {
            show: (scene) => showDoubleUpVictory(scene, winners),
            replacesTownPodium: false
          },
          results,
          winnerIds.includes(store.getState().network.uid)
        )
      }
      const startDoubleUpVictory = (
        winnerIds: string[],
        finaleAvailable: boolean
      ) => {
        if (victorySceneShown.current) return
        victorySceneShown.current = true
        victoryWinnerIds.current = winnerIds
        setCanRequestFinale(
          finaleAvailable &&
            winnerIds.length === 2 &&
            winnerIds.includes(store.getState().network.uid)
        )
        playDoubleUpVictory(winnerIds)
      }
      room.onMessage(
        Transfer.DOUBLE_UP_VICTORY,
        ({
          winnerIds,
          finaleAvailable
        }: {
          winnerIds: string[]
          finaleAvailable: boolean
        }) => startDoubleUpVictory(winnerIds, finaleAvailable)
      )
      const toDailyDuelFinisher = (player: Player): DailyDuelFinisher => ({
        name: player.name,
        avatar: player.avatar,
        team: schemaValues(player.board).filter((p) => p.positionY > 0)
      })
      room.onMessage(
        Transfer.DAILY_DUEL_VICTORY,
        ({ podiumIds }: { podiumIds: string[] }) => {
          if (victorySceneShown.current) return
          victorySceneShown.current = true
          const finishers = podiumIds.flatMap((id) => {
            const player = room.state.players.get(id)
            return player ? [toDailyDuelFinisher(player)] : []
          })
          playVictoryScene(
            {
              show: (scene) => showDailyDuelVictory(scene, finishers),
              replacesTownPodium: true
            },
            [],
            podiumIds[0] === store.getState().network.uid
          )
        }
      )

      room.onMessage(
        Transfer.FINALE_PROPOSAL,
        ({ playerId }: { playerId: string }) => {
          setFinaleProposerName(room.state.players.get(playerId)?.name ?? "")
        }
      )
      room.onMessage(Transfer.FINALE_DECLINED, () => setFinaleRequested(false))
      room.onMessage(
        Transfer.FINALE_START,
        ({ playerIds }: { playerIds: string[] }) => {
          const selfId = store.getState().network.uid
          dispatch(setFinalistIds(playerIds))
          setFinaleProposerName(null)
          setFinaleRequested(false)
          setVictoryScene(false)
          setFinalRankVisibility(FinalRankVisibility.CLOSED)
          setWinnerWaitingForVictory(false)
          if (playerIds.includes(selfId)) {
            gameContainer.spectate = false
            if (gameContainer.gameScene) gameContainer.gameScene.spectate = false
            playerClick(selfId)
          } else {
            // playerClick only changes board for someone who is spectating
            gameContainer.spectate = true
            if (gameContainer.gameScene) gameContainer.gameScene.spectate = true
            if (!playerIds.includes(store.getState().game.playerIdSpectated)) {
              playerClick(playerIds[0])
            }
          }
          getGameScene()?.board?.startFinale(gameContainer.player!)
          if (gameContainer.player) {
            getGameScene()?.itemsContainer?.render(gameContainer.player.items)
          }
        }
      )
      room.onMessage(Transfer.FINALE_END, () => {
        setCanRequestFinale(false)
        playDoubleUpVictory(victoryWinnerIds.current)
        window.setTimeout(
          () => setWinnerWaitingForVictory(false),
          VICTORY_SCENE_DURATION_MS
        )
      })

      room.onMessage(Transfer.FINAL_RANK, (finalRank) => {
        setFinalRank(finalRank)
        if (finalRank === 1 && room.state.gameMode === GameMode.DOUBLE_UP) {
          const self = room.state.players.get(store.getState().network.uid)
          if (self) {
            startDoubleUpVictory(
              schemaValues(room.state.players)
                .filter(
                  (player) =>
                    player.doubleUpTeamId === self.doubleUpTeamId &&
                    (player.alive || player.id === self.id)
                )
                .map((player) => player.id),
              // the victory broadcast always comes first and carries whether
              // a Finale is allowed, so this fallback never offers one
              false
            )
          }
        }
        window.setTimeout(
          () => {
            setFinalRankVisibility(FinalRankVisibility.VISIBLE)
            setWinnerWaitingForVictory(false)
          },
          victorySceneShown.current ? VICTORY_SCENE_DURATION_MS : 0
        )
      })

      room.onMessage(Transfer.PRELOAD_MAPS, async (maps) => {
        logger.info("preloading maps", maps)
        const gameScene = getGameScene()
        if (gameScene) {
          await gameScene.preloadMaps(maps)
          gameScene.load
            .once("complete", () => {
              if (room.state.phase !== GamePhaseState.TOWN) {
                // map loaded after the end of the portal carousel stage, we swap it now. better later than never
                gameContainer &&
                  gameContainer.player &&
                  gameScene.setMap(gameContainer.player.map)
              }
            })
            .start()
        }
      })

      room.onMessage(Transfer.NEW_MESSAGE, (message: IChatV2) => {
        dispatch(addPartnerMessage({ ...message, time: Date.now() }))
      })

      room.onMessage(Transfer.PARTNER_CHAT_AVAILABLE, (available: boolean) => {
        dispatch(setPartnerChatAvailable(available))
      })
      // time 0 so restored lines only show when the input is opened
      room.onMessage(Transfer.PARTNER_CHAT_HISTORY, (history: IChatV2[]) => {
        dispatch(setPartnerMessages(history.map((m) => ({ ...m, time: 0 }))))
      })
      room.send(Transfer.PARTNER_CHAT_AVAILABLE)

      room.onMessage(Transfer.SHOW_EMOTE, (message) => {
        const g = getGameScene()
        // The sender already rendered this locally.
        if (message.id === g?.uid) return
        if (
          room.state.phase === GamePhaseState.TOWN &&
          g?.minigameManager?.pokemons?.size &&
          g.minigameManager.pokemons.size > 0
        ) {
          // early return here to prevent showing animation twice
          return g.minigameManager?.showEmote(message.id, message?.emote)
        }

        if (g && g.board) {
          g.board.showEmote(message.id, message?.emote)
        }
      })

      room.onMessage(
        Transfer.SPEAKER_REQUEST,
        ({ playerId, pokemon }: { playerId: string; pokemon: Pkm }) => {
          const sender = room.state.players.get(playerId)
          if (!sender) return
          toast(
            <div className="toast-speaker-request">
              <div className="toast-speaker-request-portrait">
                <img
                  className="portrait"
                  src={getPortraitSrc(PkmIndex[pokemon])}
                  alt={pokemon}
                />
                <img
                  className="radar-icon"
                  src="assets/item/POKE_RADAR.png"
                  alt=""
                />
              </div>
              <div className="toast-speaker-request-text">
                <span className="player">{sender.name}</span>
                <span>
                  {t("speaker_request")} <b>{t(`pkm.${pokemon}`)}</b>
                </span>
              </div>
            </div>,
            {
              containerId: playerId,
              className: "toast-speaker-request",
              autoClose: 5000
            }
          )
        }
      )

      room.onMessage(
        Transfer.COOK,
        async (message: { pokemonId: string; dishes: Item[] }) => {
          const g = getGameScene()
          if (g && g.board) {
            const pokemon = g.board.pokemons.get(message.pokemonId)
            if (pokemon) {
              pokemon.cookAnimation(message.dishes)
            }
          }
        }
      )

      room.onMessage(
        Transfer.MOUNTAIN_EGG_FEAST,
        (message: { pokemonId: string; dishes: Item[] }) => {
          // sent as the egg is served, so the egg lands before the feast plays
          setTimeout(() => {
            getGameScene()
              ?.board?.pokemons.get(message.pokemonId)
              ?.mountainEggFeastAnimation(message.dishes)
          }, 300)
        }
      )

      room.onMessage(
        Transfer.MOTHER_YARN_WOVEN,
        (message: { pokemonId: string; component: Item; wovenItem: Item }) => {
          getGameScene()
            ?.board?.pokemons.get(message.pokemonId)
            ?.motherYarnWovenAnimation(message.component, message.wovenItem)
        }
      )

      room.onMessage(
        Transfer.DIG,
        async (message: { pokemonId: string; buriedItem: Item | null }) => {
          setTimeout(() => {
            const g = getGameScene()
            if (g && g.board) {
              const pokemon = g.board.pokemons.get(message.pokemonId)
              if (pokemon) {
                pokemon.digAnimation(message.buriedItem)
              }
            }
          }, 500)
        }
      )

      room.onMessage(Transfer.POKEMON_DAMAGE, (message) => {
        gameContainer.handleDisplayDamage(message)
      })

      room.onMessage(Transfer.ABILITY, (message) => {
        gameContainer.handleDisplayAbility(message)
      })

      room.onMessage(Transfer.POKEMON_HEAL, (message) => {
        gameContainer.handleDisplayHeal(message)
      })

      room.onMessage(Transfer.PLAYER_DAMAGE, (value) => {
        toast(
          <div className="toast-player-damage">
            <span style={{ verticalAlign: "middle" }}>-{value}</span>
            <img className="icon-life" src="/assets/ui/heart.png" alt="❤" />
          </div>,
          { containerId: "toast-life" }
        )
      })

      room.onMessage(Transfer.PLAYER_INCOME, (income: number) => {
        // gold is unlimited in a guide, so an income popup is pure noise
        if (room.state.gameMode === GameMode.GUIDE) return
        showMoneyToast(income)
      })

      /* releases the card the pick UI already marked as picked, and lets it
         show the free slot hint under the cards */
      room.onMessage(Transfer.BLESSING_REFUSED, (choiceId: string) =>
        dispatch(blessingRefused(choiceId))
      )

      room.onMessage(
        Transfer.TIDE_WAVE_TREASURE,
        (treasure: {
          simulationId: string
          x: number
          y: number
          item: Item
        }) => {
          const g = getGameScene()
          if (g?.battle?.simulation?.id === treasure.simulationId) {
            g.battle.displayTideWaveTreasure(
              treasure.x,
              treasure.y,
              treasure.item
            )
          }
        }
      )

      room.onMessage(Transfer.BOARD_EVENT, (event: IBoardEvent) => {
        if (gameContainer.game) {
          const g = getGameScene()
          if (g?.battle?.simulation?.id === event.simulationId) {
            g.battle.displayBoardEvent(event)
          }
        }
      })

      room.onMessage(Transfer.CLEAR_BOARD_EVENT, (event: IBoardEvent) => {
        //logger.debug("Received CLEAR_BOARD_EVENT", event)
        if (gameContainer.game) {
          const g = getGameScene()
          if (g?.battle?.simulation?.id === event.simulationId) {
            g.battle.removeBoardEvent(event)
          }
        }
      })

      room.onMessage(
        Transfer.CLEAR_BOARD,
        (event: { simulationId: string }) => {
          if (gameContainer.game) {
            const g = getGameScene()
            if (g?.battle?.simulation?.id === event.simulationId) {
              g.battle.clearBoardEvents()
            }
          }
        }
      )

      room.onMessage(Transfer.SIMULATION_STOP, () => {
        if (gameContainer.game) {
          const g = getGameScene()
          if (g && g.battle) {
            g.battle.clear()
          }
        }
      })

      room.onMessage(Transfer.GAME_END, leave)
      room.onMessage(
        Transfer.DOUBLE_UP_REINFORCEMENT_PORTAL,
        (event: {
          simulationId: string
          team: Team
          phase: "open" | "depart" | "arrive"
          count: number
        }) => getGameScene()?.battle?.openReinforcementPortal(event)
      )
      room.onMessage(
        Transfer.DOUBLE_UP_REINFORCEMENT_SENT,
        ({ partnerPlayerId }: { partnerPlayerId: string }) => {
          const partnerPlayer = room.state.players.get(partnerPlayerId)
          if (!partnerPlayer) return
          const simulation = room.state.simulations.get(partnerPlayer.simulationId)
          if (!simulation) return
          getGameScene()?.battle?.clear()
          gameContainer.setPlayer(partnerPlayer)
          gameContainer.setSimulation(simulation)
          room.send(Transfer.SPECTATE, partnerPlayerId)
        }
      )
      room.onMessage(Transfer.TRADE_OFFER_ACCEPTED, () =>
        getGameScene()?.wandererManager?.showCroagunkSwapSign()
      )
      room.onMessage(Transfer.DRAG_DROP_CANCEL, (message) =>
        gameContainer.handleDragDropCancel(message)
      )

      room.onMessage(
        Transfer.DISPLAY_TEXT,
        (message: { text: DisplayText; id: string; x: number; y: number }) => {
          const g = getGameScene()
          const isInBattle = g?.battle?.simulation?.id === message.id
          if ((isInBattle || message.id === uid) && message.text) {
            const flip = isInBattle && g?.battle?.flip === true
            const coordinates = isInBattle
              ? transformEntityCoordinates(message.x, message.y, flip)
              : transformBoardCoordinates(message.x, message.y)
            gameContainer.gameScene?.board?.displayText(
              coordinates[0],
              coordinates[1],
              t(message.text).toUpperCase(),
              true
            )
          }
        }
      )

      room.onMessage(
        Transfer.UNOWN_DUPLICATE_TICKETS,
        (message: { id: string; tickets: number }) =>
          getGameScene()?.wandererManager?.displayUnownDuplicateTickets(
            message.id,
            message.tickets
          )
      )

      room.onDrop((code) => {
        if (code >= 1001 && code <= 1015) {
          // Between 1001 and 1015 - Abnormal socket shutdown
          if (connectionStatus === ConnectionStatus.CONNECTED) {
            dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_LOST))
          }
        }
      })

      room.onReconnect(() => {
        dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
        // each reconnection hands out a new token, which Colyseus sets on the
        // room only after this callback
        setTimeout(() => {
          keepReconnectionToken()
          // the server forgot which board was watched, and with it whose
          // fight effects to send
          const watchedPlayerId = store.getState().game.playerIdSpectated
          if (watchedPlayerId) room.send(Transfer.SPECTATE, watchedPlayerId)
        }, 0)
      })

      room.onLeave((code) => {
        if (isTestLab) {
          if (code === CloseCode.CONSENTED) return
          if (canReloadTestLab()) reloadOnceServerIsBack()
          else {
            setConnectError(`The lab closed (${code}), see the server log`)
            dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_FAILED))
          }
          return
        }
        const shouldGoToLobby = [
          CloseCodes.ROOM_DELETED,
          CloseCodes.USER_BANNED
        ].includes(code)
        if (shouldGoToLobby) {
          const errorMessage = CloseCodesMessages[code] as
            | ErrorMessage
            | undefined
          if (errorMessage) {
            dispatch(setErrorAlertMessage(t(`errors.${errorMessage}`)))
          }

          const scene = getGameScene()
          if (scene?.music) scene.music.destroy()
          navigate("/lobby")
        } else {
          dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_FAILED))
        }
      })

      const $ = getStateCallbacks(room)
      const $state = $(room.state)

      $state.listen("gameMode", (mode) => {
        dispatch(setGameMode(mode))
      })

      $state.listen("guideSynergy", (synergy) => {
        dispatch(setGuideSynergy(synergy))
      })

      $state.listen("guideStep", (step) => {
        dispatch(setGuideStep(step))
      })

      $state.listen("guideStepAcked", (acked) => {
        dispatch(setGuideStepAcked(acked))
      })

      $state.listen("roundTime", (value) => {
        dispatch(setRoundTime(value))
        const stageLevel = room.state.stageLevel ?? 0
        /* The sweep-into-the-portal transition only plays before a real
           matchup, and a PVE round never sweeps - so spawning one there leaves
           it hanging on screen. Guide rounds are PVE without being in the
           vanilla table, which is why this has to ask the lesson. */
        if (
          room.state.phase === GamePhaseState.PICK &&
          isPveStage(room.state, stageLevel) === false &&
          value < 5 &&
          !isTestLab &&
          gameContainer.gameScene?.board &&
          !gameContainer.gameScene.board.portal
        ) {
          gameContainer.gameScene.board.addPortal()
        }
      })

      $state.listen("phase", (newPhase, previousPhase) => {
        // if we were spectating partner's fight via reinforcements, go back to our own board
        if (
          newPhase === GamePhaseState.PICK &&
          store.getState().game.playerIdSpectated !== gameContainer.uid &&
          room.state.players.get(gameContainer.uid)?.alive
        ) {
          const myPlayer = room.state.players.get(gameContainer.uid)
          if (myPlayer) {
            gameContainer.setPlayer(myPlayer)
            const simulation = room.state.simulations.get(myPlayer.simulationId)
            if (simulation) gameContainer.setSimulation(simulation)
            room.send(Transfer.SPECTATE, gameContainer.uid)
          }
        }
        if (gameContainer.game) {
          const g = getGameScene()
          if (g) {
            g.updatePhase(newPhase, previousPhase)
          }
        }
        dispatch(setPhase(newPhase))
      })

      $state.listen("secretBazaarVisitor", (visitor, previousVisitor) => {
        dispatch(setIsSecretBazaarOpen(Boolean(visitor)))
        if (previousVisitor && !visitor) getGameScene()?.leaveSecretBazaar()
      })

      $state.listen("hasGuild", (hasGuild) => {
        dispatch(setHasGuild(hasGuild))
      })

      $state.listen("hasMirrorWorld", (hasMirrorWorld) => {
        dispatch(setHasMirrorWorld(hasMirrorWorld))
      })

      $state.listen("isGuildOpen", (isGuildOpen) => {
        dispatch(setIsGuildOpen(isGuildOpen))
      })

      // onAdd also replays the bounties already chosen when reconnecting
      $state.guildBountyByPlayerId.onAdd((bounty, playerId) => {
        dispatch(setGuildBounty({ playerId, bounty }))
      })

      $state.guildBountyByPlayerId.onChange((bounty, playerId) => {
        dispatch(setGuildBounty({ playerId, bounty }))
      })

      $state.guildBountyByPlayerId.onRemove((_bounty, playerId) => {
        dispatch(setGuildBounty({ playerId, bounty: null }))
      })

      $state.guildBountyClaimedByPlayerId.onAdd((_claimed, playerId) => {
        const itemsContainer = getGameScene()?.itemsContainer
        const player = room.state.players.get(playerId)
        if (itemsContainer?.playerId === playerId && player) {
          itemsContainer.render(player.items)
        }
      })

      $state.listen("stageLevel", (value) => {
        dispatch(setStageLevel(value))
      })

      $state.pveVariantIndexByStage.onChange((index, stage) => {
        dispatch(setPveVariantIndexByStage({ stage, index }))
      })

      $state.listen("weatherThreshold", (value) => {
        dispatch(setWeatherThreshold(value))
      })

      $state.listen("specialGameRule", (value) => {
        dispatch(setSpecialGameRule(value))
      })

      $state.listen("spiritCoinReward", (value) => {
        setSpiritCoinRewardThisGame(value)
      })

      $state.additionalPokemons.onChange(() => {
        dispatch(
          setAdditionalPokemons(schemaValues(room.state.additionalPokemons))
        )
      })

      $state.wishAdditionalPokemons.onChange(() => {
        dispatch(
          setWishAdditionalPokemons(
            schemaValues(room.state.wishAdditionalPokemons)
          )
        )
      })

      $state.wonderPickAdditionalPokemons.onChange(() => {
        dispatch(
          setWonderPickAdditionalPokemons(
            schemaValues(room.state.wonderPickAdditionalPokemons)
          )
        )
      })

      $state.listen("blessingsEnabled", (value) => {
        dispatch(setBlessingsEnabled(value))
      })

      $state.listen("jirachiWishSelection", (value) => {
        dispatch(setJirachiWishSelection(value))
      })

      $state.trainingBagStatByPlayerId.onChange((_stat, playerId) => {
        if (playerId === store.getState().game.playerIdSpectated) {
          getGameScene()?.board?.renderTrainingBag()
        }
      })

      $state.blessingsByPlayerId.onAdd((playerBlessings, playerId) => {
        let previousBlessingGoldEarned = playerBlessings.goldEarned
        const dispatchBlessings = () =>
          dispatch(
            setPlayerBlessings({
              playerId,
              blessings: schemaValues(playerBlessings.blessings),
              questProgress: Object.fromEntries(
                playerBlessings.questProgress.entries()
              ),
              thinkFastActive: playerBlessings.thinkFastActive,
              mystoganWands: schemaValues(playerBlessings.mystoganWands),
              wonderMail: {
                code: schemaValues(playerBlessings.wonderMailCode),
                progress: playerBlessings.wonderMailProgress
              }
            })
          )
        dispatchBlessings()
        $(playerBlessings).blessings.onChange(() => {
          dispatchBlessings()
          if (playerId === store.getState().game.playerIdSpectated) {
            getGameScene()?.board?.refreshShinySafeguardMarks()
            // MUSCLE_BAND unlocks the training bag without a synergy change
            getGameScene()?.board?.renderTrainingBag()
          }
        })
        // the first call replays the stored result on join, not a new flip
        $(playerBlessings).listen("epicCommitmentFlip", (flip, previous) => {
          if (playerId !== uid || !flip || previous === undefined) return
          dispatch(setEpicCommitmentFlip(flip))
          const gold =
            EPIC_COMMITMENT_GOLD +
            (flip === "HEADS" ? EPIC_COMMITMENT_HEADS_GOLD : 0)
          setTimeout(() => showMoneyToast(gold), GOLDEN_FLIP_TOSS_MS)
        })
        $(playerBlessings).listen("mystoganWands", dispatchBlessings)
        $(playerBlessings).mystoganWands.onChange(dispatchBlessings)
        $(playerBlessings).wonderMailCode.onChange(dispatchBlessings)
        $(playerBlessings).listen("wonderMailProgress", dispatchBlessings)
        $(playerBlessings).waterPonds.onChange(() => {
          if (playerId === store.getState().game.playerIdSpectated) {
            getGameScene()?.board?.refreshScribbleShapes()
          }
        })
        $(playerBlessings).questProgress.onChange(dispatchBlessings)
        $(playerBlessings).listen("thinkFastActive", dispatchBlessings)
        $(playerBlessings).listen("goldEarned", (goldEarned) => {
          const amount = goldEarned - previousBlessingGoldEarned
          previousBlessingGoldEarned = goldEarned
          if (playerId === uid && amount > 0) showMoneyToast(amount)
        })
        // TREASURE_TRAIL moves its marker the moment a dig resolves, mid-round
        $(playerBlessings).listen("treasureTrailHighlight", () => {
          getGameScene()?.board?.showTreasureTrailHighlight()
        })
      })

      $state.fossilUnlocksByPlayerId.onAdd((fossilUnlocks, playerId) => {
        const dispatchFossilUnlocks = () =>
          dispatch(
            setPlayerFossilUnlocks({
              playerId,
              unlocks: {
                revealed: fossilUnlocks.revealed,
                galarFossils: schemaValues(fossilUnlocks.galarFossils),
                restoredPokemon: fossilUnlocks.restoredPokemon,
                unlocked: schemaValues(fossilUnlocks.unlocked),
                progress: Object.fromEntries(fossilUnlocks.progress.entries()),
                pendingGuarantees: schemaValues(fossilUnlocks.pendingGuarantees),
                shopWeight: Object.fromEntries(
                  fossilUnlocks.shopWeight.entries()
                )
              }
            })
          )
        dispatchFossilUnlocks()
        $(fossilUnlocks).listen("revealed", dispatchFossilUnlocks)
        $(fossilUnlocks).listen("restoredPokemon", dispatchFossilUnlocks)
        $(fossilUnlocks).galarFossils.onChange(dispatchFossilUnlocks)
        $(fossilUnlocks).unlocked.onChange(dispatchFossilUnlocks)
        $(fossilUnlocks).progress.onChange(dispatchFossilUnlocks)
        $(fossilUnlocks).pendingGuarantees.onChange(dispatchFossilUnlocks)
        $(fossilUnlocks).shopWeight.onChange(dispatchFossilUnlocks)
      })

      $state.ghostIncantationsByPlayerId.onAdd((incantations, playerId) => {
        const dispatchGhostIncantations = () =>
          dispatch(
            setPlayerGhostIncantations({
              playerId,
              written: schemaValues(incantations.written)
            })
          )
        dispatchGhostIncantations()
        $(incantations).written.onChange(dispatchGhostIncantations)
        let previousIncantationGoldEarned = incantations.goldEarned
        $(incantations).listen("goldEarned", (goldEarned) => {
          const amount = goldEarned - previousIncantationGoldEarned
          previousIncantationGoldEarned = goldEarned
          if (playerId === uid && amount > 0) showMoneyToast(amount)
        })
      })

      $state.simulations.onRemove(() => {
        gameContainer.resetSimulation()
      })

      $state.simulations.onAdd((simulation) => {
        gameContainer.initializeSimulation(simulation)
        const $simulation = $(simulation)

        $simulation.listen("weather", (value) => {
          dispatch(setWeather({ id: simulation.id, value: value }))
        })

        const teams = [Team.BLUE_TEAM, Team.RED_TEAM]
        teams.forEach((team) => {
          const $dpsMeter =
            team === Team.BLUE_TEAM
              ? $simulation.blueDpsMeter
              : $simulation.redDpsMeter
          $dpsMeter.onAdd((dps) => {
            dispatch(addDpsMeter({ value: dps, id: simulation.id, team }))
            const $dps = $(dps)
            const fields = [
              "id",
              "name",
              "physicalDamage",
              "specialDamage",
              "trueDamage",
              "heal",
              "shield",
              "physicalDamageReduced",
              "specialDamageReduced",
              "shieldDamageTaken"
            ] satisfies NonFunctionPropNames<IDps>[]
            fields.forEach((field) => {
              $dps.listen(field, (value) => {
                dispatch(
                  changeDpsMeter({
                    id: dps.id,
                    team,
                    field: field,
                    value: value,
                    simulationId: simulation.id
                  })
                )
              })
            })
          })

          $dpsMeter.onRemove((dps) => {
            dispatch(
              removeDpsMeter({ id: dps.id, team, simulationId: simulation.id })
            )
          })
        })
      })

      $state.players.onAdd((player) => {
        dispatch(addPlayer(player))
        gameContainer.initializePlayer(player)
        const $player = $(player)

        if (player.id == uid) {
          dispatch(setInterest(player.interest))
          dispatch(setMaxInterest(player.maxInterest))
          dispatch(setStreak(player.streak))
          dispatch(setShopLocked(player.shopLocked))
          dispatch(setShopFreeRolls(player.shopFreeRolls))
          dispatch(setEmotesUnlocked(player.emotesUnlocked))

          $player.listen("interest", (value) => {
            dispatch(setInterest(value))
          })
          $player.listen("maxInterest", (value) => {
            dispatch(setMaxInterest(value))
          })
          $player.shop.onChange((pkm: Pkm, index: number) => {
            dispatch(changeShop({ value: pkm, index }))
          })
          $player.shopJuggernautStats.onChange(
            (stat: string, index: number) => {
              dispatch(changeShopJuggernautStats({ value: stat, index }))
            }
          )
          $player.bazaarSlots.onChange((json: string, index: number) => {
            dispatch(
              setBazaarSlot({
                index,
                offer: json ? (JSON.parse(json) as IBazaarOffer) : null
              })
            )
          })
          $player.listen("shopLocked", (value) => {
            dispatch(setShopLocked(value))
          })
          $player.listen("shopFreeRolls", (value) => {
            dispatch(setShopFreeRolls(value))
          })
          $player.listen("money", (value, previousValue) => {
            dispatch(setMoney(value))
            if (value - previousValue >= 30) {
              // show income toast for significant income only
              showMoneyToast(value - previousValue)
            }
          })
          $player.listen("streak", (value) => {
            dispatch(setStreak(value))
          })
          /* a reroll replaces a choice in place; onChange alone does not always
             fire for that, so adds and removes are listened to as well */
          const dispatchChoices = () => {
            dispatch(
              changePlayer({
                id: player.id,
                field: "choices",
                value: schemaValues(player.choices)
              })
            )
          }
          $player.choices.onChange(dispatchChoices)
          $player.choices.onAdd((choice) => {
            dispatchChoices()
            // SCRIBBLE_QUIZ: answering only changes fields inside the choice
            $(choice).listen("quizAnswerIndex", dispatchChoices)
            // WILD_CARD: the draw only changes a field inside the choice
            $(choice).listen("wonderPickResultIndex", dispatchChoices)
          })
          $player.choices.onRemove(dispatchChoices)
        }
        $player.listen("life", (value, previousValue) => {
          dispatch(setLife({ id: player.id, value: value }))
          if (
            value <= 0 &&
            value !== previousValue &&
            player.id === uid &&
            !spectate &&
            finalRankVisibility === FinalRankVisibility.HIDDEN
          ) {
            setFinalRankVisibility(FinalRankVisibility.VISIBLE)
            getGameScene()?.input.keyboard?.removeAllListeners()
          }
        })
        $player.listen("experienceManager", (experienceManager) => {
          const $experienceManager = $(experienceManager)
          if (player.id === uid) {
            dispatch(updateExperienceManager(experienceManager))
            const fields = [
              "experience",
              "expNeeded",
              "level"
            ] satisfies NonFunctionPropNames<IExperienceManager>[]
            fields.forEach((field) => {
              $experienceManager.listen(field, (value) => {
                dispatch(
                  updateExperienceManager({
                    ...experienceManager,
                    [field]: value
                  } as IExperienceManager)
                )
              })
            })
          }
          $experienceManager.listen("level", (value) => {
            getGameScene()?.playerAvatars?.updateLevel(player.id, value)
            if (value > 1) {
              toast(
                <p>
                  {t("level")} {value}
                </p>,
                {
                  containerId: player.id,
                  className: "toast-level-up"
                }
              )
            }
          })
        })
        $player.listen("loadingProgress", (value) => {
          dispatch(setLoadingProgress({ id: player.id, value: value }))
        })
        $player.scribbleShapesCollected.onChange(() => {
          dispatch(
            changePlayer({
              id: player.id,
              field: "scribbleShapesCollected",
              value: schemaValues(player.scribbleShapesCollected)
            })
          )
        })
        $player.scribbleShapes.onChange(() => {
          dispatch(
            changePlayer({
              id: player.id,
              field: "scribbleShapes",
              value: schemaValues(player.scribbleShapes).map((shape) => ({
                shapeType: shape.shapeType
              }))
            })
          )
          if (player.id === store.getState().game.playerIdSpectated) {
            getGameScene()?.board?.refreshScribbleShapes()
          }
        })
        $player.listen("map", (newMap) => {
          if (player.id === store.getState().game.playerIdSpectated) {
            const gameScene = getGameScene()
            if (gameScene) {
              gameScene.setMap(newMap)
              const alreadyLoading = gameScene.load.isLoading()
              if (!alreadyLoading) {
                gameScene.load.reset()
              }
              preloadMusic(gameScene, RegionDetails[newMap].music)
              gameScene.load.once("complete", () => {
                playMusic(gameScene, RegionDetails[newMap].music)
                // ponds are drawn from the region tileset, so they follow the move
                gameScene.board?.showScribbleShapes()
              })
              if (!alreadyLoading) {
                gameScene.load.start()
              }
            }
          }
          dispatch(changePlayer({ id: player.id, field: "map", value: newMap }))
        })

        $player.listen("spectatedPlayerId", (spectatedPlayerId) => {
          if (room?.state?.players) {
            const spectatedPlayer = room?.state?.players.get(spectatedPlayerId)
            if (spectatedPlayer && player.id === uid) {
              gameContainer.setPlayer(spectatedPlayer)

              const simulation = room.state.simulations.get(
                spectatedPlayer.simulationId
              )
              if (simulation) {
                gameContainer.setSimulation(simulation)
              }
            }

            gameContainer.gameScene?.board?.updateScoutingAvatars()
          }
        })

        const fields = [
          "name",
          "avatar",
          "boardSize",
          "experienceManager",
          "money",
          "history",
          "life",
          "opponentId",
          "opponentName",
          "opponentAvatar",
          "opponentTitle",
          "rank",
          "regionalPokemons",
          "streak",
          "firstPartner",
          "title",
          "eggChance",
          "cellBattery",
          "gameStats",
          "scarvesItems",
          "fairyWands"
        ] satisfies NonFunctionPropNames<IPlayer>[]

        fields.forEach((field) => {
          $player.listen(field, (value) => {
            dispatch(
              changePlayer({ id: player.id, field: field, value: value })
            )
          })
        })
        // listen("gameStats") misses changes inside it, like the reroll count
        $player.gameStats.onChange(() => {
          dispatch(
            changePlayer({
              id: player.id,
              field: "gameStats",
              value: player.gameStats
            })
          )
        })

        const updateSynergies = () => {
          dispatch(setSynergies({ id: player.id, value: player.synergies }))
          if (player.id === store.getState().game.playerIdSpectated) {
            // pond labels show a value scaled by the Water tier
            getGameScene()?.board?.refreshPondsOnWaterTierChange()
          }
        }
        $player.synergies.onChange(updateSynergies)
        // onChange does not fire for existing players (e.g. a spectator or a
        // reconnecting client joining an in-progress game), which would leave
        // the store holding the JSON-cloned plain object from addPlayer instead
        // of an iterable Synergies instance. Dispatch once now to guarantee it.
        updateSynergies()

        $player.groundHoles.onChange((value) => {
          if (player.id === store.getState().game.playerIdSpectated) {
            const gameScene = getGameScene()
            if (gameScene?.board && room.state.phase === GamePhaseState.PICK) {
              gameScene.board.renderGroundHoles()
            }
          }
        })

        $player.listen("mulch", (value) => {
          dispatch(changePlayer({ id: player.id, field: "mulch", value }))
          getGameScene()?.board?.updateMulchCount()
        })
        $player.listen("mulchCap", (value) => {
          dispatch(changePlayer({ id: player.id, field: "mulchCap", value }))
          getGameScene()?.board?.updateMulchCount()
        })

        $player.wanderers.onAdd((wanderer: Wanderer) => {
          if (player.id !== store.getState().network.uid) return
          if (gameContainer.game) {
            getGameScene()?.wandererManager?.addWanderer(wanderer)
          }
          if (wanderer.type === WandererType.TINKATON_COPY) {
            $(wanderer).listen("data", (stagesLeft, previousStagesLeft) =>
              getGameScene()?.wandererManager?.updateTinkatonRest(
                stagesLeft,
                previousStagesLeft
              )
            )
          }
        })
        $player.wanderers.onRemove((wanderer: Wanderer) => {
          if (player.id !== store.getState().network.uid) return
          if (wanderer.type === WandererType.GUILD_REWARD) {
            getGameScene()?.wandererManager?.removeGuildVisitor(true)
          } else if (wanderer.type === WandererType.TINKATON_COPY) {
            getGameScene()?.wandererManager?.removeTinkaton(true)
          }
        })
      })

      $state.players.onRemove((player) => {
        dispatch(removePlayer(player))
      })

      $state.spectators.onAdd((uid) => {
        gameContainer.initializeSpectactor(uid)
        dispatch(setSpectatorCount(room.state.spectators.size))
      })

      $state.spectators.onRemove(() => {
        dispatch(setSpectatorCount(room.state.spectators.size))
      })
    }
  }, [
    connected,
    connecting,
    initialized,
    room,
    dispatch,
    client,
    uid,
    spectatedPlayerId,
    connectToGame,
    leave
  ])

  return (
    <main
      id="game-wrapper"
      className={isTestLab ? "test-lab-page" : undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div id="game" ref={container}></div>
      {loaded && isTestLab && room ? (
        <>
          <MainSidebar
            page="game"
            leave={leave}
            leaveLabel={t("leave_game")}
          />
          <GameChoice />
          <GameGoldenFlip />
          <GameSpindaCasino />
          <GameEpicCommitmentFlip />
          <TestLab room={room} />
        </>
      ) : loaded ? (
        <>
          <MainSidebar
            page="game"
            leave={leave}
            leaveLabel={t("leave_game")}
            leaveDisabled={isWinnerWaitingForVictory}
          />
          <GameFinalRank
            rank={finalRank}
            hide={spectateTillTheEnd}
            leave={leave}
            visible={
              !isVictoryScene &&
              finalRankVisibility === FinalRankVisibility.VISIBLE
            }
          />
          {isVictoryScene && !isWinnerWaitingForVictory && (
            <div className="victory-actions">
              <button className="bubbly blue" onClick={showFinalBoard}>
                <img src="assets/ui/team-builder.svg" alt="" />
                {t("double_up_victory_show_board")}
              </button>
              {canRequestFinale && (
                <button
                  className="bubbly green"
                  onClick={requestFinale}
                  disabled={isFinaleRequested}
                >
                  <img src="/assets/icons/FINALE.svg" alt="" />
                  {isFinaleRequested
                    ? t("double_up_finale_waiting")
                    : t("double_up_finale")}
                </button>
              )}
              <button className="bubbly red" onClick={leave}>
                <img src="assets/ui/exit-door.svg" alt="" />
                {t("double_up_victory_leave")}
              </button>
            </div>
          )}
          {!isVictoryScene &&
            (spectate ? <GameSpectatePlayerInfo /> : <GameShop />)}
          {!isVictoryScene && <GameStageInfo />}
          {!isVictoryScene && (
            <GamePlayers click={(id: string) => playerClick(id)} />
          )}
          {!isVictoryScene && <GameSynergies />}
          {isVictoryScene && victoryResults.length > 0 && (
            <GameVictoryGazette results={victoryResults} />
          )}
          {finaleProposerName !== null && (
            <div className="finale-proposal my-box">
              <img src="/assets/icons/FINALE.svg" alt="" />
              <p>
                {t("double_up_finale_proposal", {
                  player: finaleProposerName
                })}
              </p>
              <div className="finale-proposal-actions">
                <button className="bubbly green" onClick={acceptFinale}>
                  {t("double_up_finale_accept")}
                </button>
                <button className="bubbly red" onClick={declineFinale}>
                  {t("double_up_finale_decline")}
                </button>
              </div>
            </div>
          )}
          <GameChoice />
          {!spectate && <GameGuild />}
          <GameGoldenFlip />
          <GameSpindaCasino />
          <GameEpicCommitmentFlip />
          {!isVictoryScene && <GameDpsMeter />}
          <GameToasts />
          <GuideOverlay />
          {currentGameEvent === GameEvent.EXPEDITIONS && !spectate && (
            <GameExpeditions />
          )}
        </>
      ) : (
        <GameLoadingScreen connectError={connectError} />
      )}
      <ConnectionStatusNotification />
    </main>
  )
}
