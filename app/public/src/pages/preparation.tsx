import { getStateCallbacks, type Room } from "@colyseus/sdk"
import firebase from "firebase/compat/app"
import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router"
import { getCurrentGameEvent, MAX_LOADING_TIME } from "../../../config"
import type { GameUser } from "../../../models/colyseus-models/game-user"
import type GameState from "../../../rooms/states/game-state"
import type PreparationState from "../../../rooms/states/preparation-state"
import { Transfer } from "../../../types"
import { CloseCodes, CloseCodesMessages } from "../../../types/enum/CloseCodes"
import { ConnectionStatus } from "../../../types/enum/ConnectionStatus"
import { GameMode } from "../../../types/enum/Game"
import { GameEvent } from "../../../types/events"
import type { NonFunctionPropNames } from "../../../types/HelperTypes"
import { logger } from "../../../utils/logger"
import { useAppDispatch, useAppSelector } from "../hooks"
import {
  authenticateUser,
  client,
  joinPreparation,
  rooms,
  toggleReady
} from "../network"
import {
  setConnectionStatus,
  setErrorAlertMessage
} from "../stores/NetworkStore"
import {
  addUser,
  changeUser,
  pushMessage,
  removeMessage,
  removeUser,
  resetPreparation,
  setBlackList,
  setGameMode,
  setGameStarted,
  setName,
  setOwnerId,
  setOwnerName,
  setPassword,
  setSpecialGameRule,
  setScribbleExtended,
  setBlessingsEnabled,
  setWhimsy,
  setDailyDuel,
  setRainbowFinale,
  setHourlyWishes,
  setTournamentTeams,
  setUser,
  setWhiteList
} from "../stores/PreparationStore"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import Chat from "./component/chat/chat"
import { MainSidebar } from "./component/main-sidebar/main-sidebar"
import { LobbyVictoryRoad } from "./component/preparation/lobby-victory-road"
import PreparationMenu from "./component/preparation/preparation-menu"
import { HOURLY_WISHES_ICON } from "./component/room-menu/daily-events"
import PreparationSettings from "./component/preparation/preparation-settings"
import { ConnectionStatusNotification } from "./component/system/connection-status-notification"
import { playSound, SOUNDS } from "./utils/audio"
import { LocalStoreKeys, localStore } from "./utils/store"
import "./preparation.css"

export default function Preparation() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const room: Room<PreparationState> | undefined = rooms.preparation
  const user = useAppSelector((state) => state.preparation.user)
  const gameMode = useAppSelector((state) => state.preparation.gameMode)
  const isTournamentLobby = useAppSelector(
    (state) => state.preparation.tournamentTeams.length > 0
  )
  const rainbowFinale = useAppSelector(
    (state) => state.preparation.rainbowFinale
  )
  const hourlyWishes = useAppSelector((state) => state.preparation.hourlyWishes)
  const isVictoryRoadLobby =
    hourlyWishes && getCurrentGameEvent() === GameEvent.VICTORY_ROAD
  const chatTabIndex = isVictoryRoadLobby ? 1 : 0
  const [selectedSideTab, setSelectedSideTab] = useState(0)
  const isChatOpen = selectedSideTab === chatTabIndex
  const messageCount = useAppSelector(
    (state) => state.preparation.messages.length
  )
  const [seenMessageCount, setSeenMessageCount] = useState(0)
  useEffect(() => {
    if (isChatOpen) setSeenMessageCount(messageCount)
  }, [isChatOpen, messageCount])
  const unreadMessageCount = isChatOpen
    ? 0
    : Math.max(0, messageCount - seenMessageCount)
  const initialized = useRef<boolean>(false)
  const connectingToGame = useRef<boolean>(false)

  useEffect(() => {
    const reconnect = async () => {
      authenticateUser()
        .then(async (user) => {
          try {
            if (!initialized.current) {
              initialized.current = true
              let r: Room<PreparationState>

              if (rooms.preparation?.connection.isOpen) {
                r = rooms.preparation
              } else {
                const cachedReconnectionToken = localStore.get(
                  LocalStoreKeys.RECONNECTION_PREPARATION
                )?.reconnectionToken
                if (cachedReconnectionToken) {
                  try {
                    r = await client.reconnect<PreparationState>(
                      cachedReconnectionToken
                    )
                    if (r.name !== "preparation") {
                      throw new Error(
                        `Expected to join a preparation room but joined ${r.name} instead`
                      )
                    }
                    dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
                  } catch (error) {
                    logger.error(error)
                    localStore.delete(LocalStoreKeys.RECONNECTION_PREPARATION)
                    dispatch(resetPreparation())
                    navigate("/lobby")
                    return
                  }
                  joinPreparation(r)
                } else {
                  navigate("/lobby")
                  return
                }
              }

              await initialize(r, user.uid)
            }
          } catch (error) {
            logger.error(error)
            dispatch(setErrorAlertMessage(t("errors.UNKNOWN_ERROR", { error })))
            navigate("/")
          }
        })
        .catch((err) => {
          dispatch(setErrorAlertMessage(t("errors.USER_NOT_AUTHENTICATED")))
          navigate("/")
        })
    }

    const initialize = async (room: Room<PreparationState>, uid: string) => {
      const $ = getStateCallbacks(room)
      const $state = $(room.state)

      $state.listen("gameStartedAt", (value, previousValue) => {
        dispatch(setGameStarted(value))
      })

      $state.listen("ownerId", (value, previousValue) => {
        dispatch(setOwnerId(value))
      })

      $state.listen("ownerName", (value, previousValue) => {
        dispatch(setOwnerName(value))
      })

      $state.listen("name", (value, previousValue) => {
        dispatch(setName(value))
      })

      $state.listen("password", (value, previousValue) => {
        dispatch(setPassword(value))
      })

      $state.listen("whitelist", (value, previousValue) => {
        dispatch(setWhiteList(value))
      })

      $state.listen("blacklist", (value, previousValue) => {
        dispatch(setBlackList(value))
      })

      $state.listen("tournamentTeams", (teams) => {
        dispatch(
          setTournamentTeams(
            [...teams].map((team) => ({
              name: team.name,
              playersId: [...team.playersId],
              playersName: [...team.playersName]
            }))
          )
        )
      })

      $state.listen("gameMode", (value, previousValue) => {
        dispatch(setGameMode(value))
      })

      $state.listen("specialGameRule", (value, previousValue) => {
        dispatch(setSpecialGameRule(value))
      })

      $state.listen("scribbleExtended", (value, previousValue) => {
        dispatch(setScribbleExtended(value))
      })

      $state.listen("blessingsEnabled", (value) => {
        dispatch(setBlessingsEnabled(value))
      })

      $state.listen("whimsy", (value, previousValue) => {
        dispatch(setWhimsy(value))
      })

      $state.listen("dailyDuel", (value) => {
        dispatch(setDailyDuel(value))
      })

      $state.listen("rainbowFinale", (value) => {
        dispatch(setRainbowFinale(value))
      })

      $state.listen("hourlyWishes", (value) => {
        dispatch(setHourlyWishes(value))
      })

      $state.users.onAdd((user) => {
        dispatch(addUser(user))

        if (user.uid === uid) {
          dispatch(setUser(user))
          if (room.state.gameMode !== GameMode.CUSTOM_LOBBY && room.state.gameMode !== GameMode.DOUBLE_UP) {
            toggleReady(true) // automatically set users ready in non-classic game mode
          }
        } else if (!user.isBot) {
          playSound(SOUNDS.JOIN_ROOM)
        }

        const $user = $(user)

        const fields = [
          "anonymous",
          "avatar",
          "elo",
          "uid",
          "isBot",
          "name",
          "role",
          "title",
          "ready",
          "twitchLogin",
          "twitchDisplayName",
          "doubleUpPartnerId",
          "doubleUpTeamId",
          "eventPoints",
          "eventRank"
        ] satisfies NonFunctionPropNames<GameUser>[]

        fields.forEach((field) => {
          $user.listen(field, (value, previousValue) => {
            /* A guide readies the player automatically the moment they join, so
               the ready chime fires with nothing to confirm. */
            if (
              field === "ready" &&
              value &&
              room.state.gameMode !== GameMode.GUIDE
            ) {
              playSound(SOUNDS.SET_READY)
            }
            dispatch(changeUser({ id: user.uid, field: field, value: value }))
          })
        })
      })
      $state.users.onRemove((u) => {
        dispatch(removeUser(u.uid))
        if (!u.isBot && u.uid !== uid && !connectingToGame.current) {
          playSound(SOUNDS.LEAVE_ROOM)
        }
      })

      $state.messages.onAdd((m) => {
        dispatch(pushMessage(m))
      })
      $state.messages.onRemove((m) => {
        dispatch(removeMessage(m))
      })

      room.onDrop((code) => {
        const shouldReconnect =
          code === CloseCodes.ABNORMAL_CLOSURE || code === CloseCodes.TIMEOUT
        if (shouldReconnect) {
          dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_LOST))
          logger.log(
            "Connection closed unexpectedly or timed out. Attempting reconnect."
          )
          // Restart the expiry timer of the reconnection token for reconnect
          localStore.set(
            LocalStoreKeys.RECONNECTION_PREPARATION,
            { reconnectionToken: room.reconnectionToken, roomId: room.roomId },
            30
          )
        }
      })

      room.onReconnect(() => {
        dispatch(setConnectionStatus(ConnectionStatus.CONNECTED))
      })

      room.onLeave((code) => {
        const shouldGoToLobby = [
          CloseCodes.USER_KICKED,
          CloseCodes.ROOM_DELETED,
          CloseCodes.ROOM_FULL,
          CloseCodes.ROOM_EMPTY,
          CloseCodes.USER_BANNED,
          CloseCodes.USER_RANK_TOO_LOW,
          CloseCodes.USER_TIMEOUT,
          CloseCodes.TOURNAMENT_PARTNER_MISSING,
          CloseCodes.TOURNAMENT_LOBBY_FORFEITED,
          CloseCodes.TOURNAMENT_SUBSTITUTED
        ].includes(code)

        logger.info(`left preparation room with code ${code}`)
        localStore.delete(LocalStoreKeys.RECONNECTION_PREPARATION)
        dispatch(resetPreparation())
        if (shouldGoToLobby) {
          const errorMessage =
            CloseCodesMessages[code as CloseCodes] ?? "UNKNOWN_ERROR"
          if (errorMessage) {
            dispatch(setErrorAlertMessage(t(`errors.${errorMessage}`)))
          }
          navigate("/lobby")
          playSound(SOUNDS.LEAVE_ROOM)
        } else {
          dispatch(setConnectionStatus(ConnectionStatus.CONNECTION_FAILED))
        }
      })

      room.onMessage(Transfer.GAME_START, async (roomId) => {
        const token = await firebase.auth().currentUser?.getIdToken()
        if (token && !connectingToGame.current) {
          playSound(SOUNDS.START_GAME)
          connectingToGame.current = true
          const game: Room<GameState> = await client.joinById(roomId, {
            idToken: token
          })
          localStore.set(
            LocalStoreKeys.RECONNECTION_GAME,
            { reconnectionToken: game.reconnectionToken, roomId: game.roomId },
            MAX_LOADING_TIME / 1000
          ) // 3 minutes allowed to start game
          await Promise.allSettled([
            room.connection.isOpen && room.leave(),
            game.connection.isOpen && game.leave(false)
          ])
          dispatch(resetPreparation())
          navigate("/game")
        }
      })
    }

    if (!initialized.current) {
      reconnect()
    }
  }, [initialized])

  const leavePreparationRoom = useCallback(async () => {
    if (room?.connection.isOpen) {
      await room.leave(true)
    }
    localStore.delete(LocalStoreKeys.RECONNECTION_PREPARATION)
    dispatch(resetPreparation())
    navigate("/lobby")
    playSound(SOUNDS.LEAVE_ROOM)
  }, [room])

  // a guide room starts the moment it is joined, so its lobby is never shown
  if (gameMode === GameMode.GUIDE) {
    return (
      <div className="preparation-page">
        <p className="preparation-loading">{t("guide.loading")}</p>
      </div>
    )
  }

  return (
    <div className="preparation-page">
      <MainSidebar
        page="preparation"
        leaveLabel={t("leave_room")}
        leave={leavePreparationRoom}
      />
      <main>
        <PreparationMenu />
        <div className="preparation-side my-container custom-bg">
          <Tabs
            className="preparation-side-tabs"
            forceRenderTabPanel
            selectedIndex={selectedSideTab}
            onSelect={(index) => setSelectedSideTab(index)}
          >
            <TabList>
              {isVictoryRoadLobby && (
                <Tab>
                  <img
                    src={HOURLY_WISHES_ICON}
                    alt=""
                    className="tab-icon"
                  />
                  {t("victory_road.title")}
                </Tab>
              )}
              <Tab>
                <img
                  src="assets/icons/LOBBY_CHAT.svg"
                  alt=""
                  className="tab-icon"
                />
                {t("chat")}
                {unreadMessageCount > 0 && (
                  <span className="tab-unread-count">{unreadMessageCount}</span>
                )}
              </Tab>
              {!isVictoryRoadLobby && (
                <Tab
                  disabled={
                    isTournamentLobby ||
                    rainbowFinale ||
                    hourlyWishes
                  }
                  title={
                    isTournamentLobby
                      ? t("tournament.lobby_settings_locked")
                      : rainbowFinale || hourlyWishes
                        ? t("rainbow_hours.settings_locked")
                        : undefined
                  }
                >
                  <img
                    src="assets/icons/LOBBY_SETTINGS.svg"
                    alt=""
                    className="tab-icon"
                  />
                  {t("lobby_settings")}
                </Tab>
              )}
            </TabList>
            {isVictoryRoadLobby && (
              <TabPanel>
                <LobbyVictoryRoad />
              </TabPanel>
            )}
            <TabPanel>
              <Chat
                source="preparation"
                canWrite={user ? !user.anonymous : false}
              />
            </TabPanel>
            {!isVictoryRoadLobby && (
              <TabPanel>
                <PreparationSettings />
              </TabPanel>
            )}
          </Tabs>
        </div>
      </main>
      <ConnectionStatusNotification />
    </div>
  )
}
