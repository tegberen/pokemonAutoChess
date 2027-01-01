import type { RoomAvailable } from "@colyseus/sdk"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { type IPreparationMetadata, Role, Transfer } from "../../../../../types"
import { GameMode, type RoomRequest } from "../../../../../types/enum/Game"
import { block } from "../../../../../utils/function"
import { hasModeratorRights } from "../../../../../utils/roles"
import { joinExistingPreparationRoom } from "../../../game/lobby-logic"
import { useAppDispatch, useAppSelector } from "../../../hooks"
import { rooms } from "../../../network"
import { setErrorAlertMessage } from "../../../stores/NetworkStore"
import { IngameRoomsList } from "./game-rooms-menu"
import RoomItem from "./room-item"
import {
  NextEventCountdown,
  RainbowHoursCountdown
} from "./daily-duel-countdown"
import { EventsSchedule } from "./events-schedule"
import { GuildButton } from "./guild-button"
import { RoomSelectionMenu } from "./room-selection-menu"
import "./room-menu.css"

const LOBBY_CONNECTION_CHECK_INTERVAL_MS = 100
const ROOM_REQUEST_TIMEOUT_MS = 15_000

export default function RoomMenu() {
  const dispatch = useAppDispatch()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const preparationRooms: RoomAvailable[] = useAppSelector(
    (state) => state.lobby.preparationRooms
    // a guide lobby exists for the instant it takes to auto-start, and belongs
    // to one player, so it never belongs in the room list
  ).filter((r) => r.metadata?.gameMode !== GameMode.GUIDE)
  const gameRooms: RoomAvailable[] = useAppSelector(
    (state) => state.lobby.gameRooms
  )
  const ccu = useAppSelector((state) => state.lobby.ccu)
  const user = useAppSelector((state) => state.network.profile)
  const [showRoomSelectionMenu, setShowRoomSelectionMenu] =
    useState<boolean>(false)

  const [requestedRoom, setRequestedRoom] = useState<RoomRequest | null>(null)
  const errorMessage = useAppSelector((state) => state.network.error)

  // the menu shows up before the lobby is connected: a click made by then is
  // kept and sent as soon as it can be
  useEffect(() => {
    if (requestedRoom === null) return
    let isSent = false
    const sendOnceConnected = () => {
      if (isSent || !rooms.lobby?.connection.isOpen) return
      rooms.lobby.send(Transfer.REQUEST_ROOM, requestedRoom)
      isSent = true
    }
    sendOnceConnected()
    const interval = setInterval(
      sendOnceConnected,
      LOBBY_CONNECTION_CHECK_INTERVAL_MS
    )
    const timeout = setTimeout(() => {
      setRequestedRoom(null)
      dispatch(setErrorAlertMessage(t("room_menu.room_creation_failed")))
    }, ROOM_REQUEST_TIMEOUT_MS)
    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [requestedRoom, dispatch, t])

  useEffect(() => {
    if (errorMessage) setRequestedRoom(null)
  }, [errorMessage])

  const requestJoiningExistingRoom = block(async function join(
    selectedRoom: RoomAvailable<IPreparationMetadata>
  ) {
    const passwordProtected = selectedRoom.metadata?.passwordProtected

    if (rooms.lobby) {
      let password: string | undefined
      if (
        passwordProtected &&
        !hasModeratorRights(user?.role)
      ) {
        const inputPassword = prompt(t("room_menu.room_is_private"))
        if (!inputPassword) return
        password = inputPassword
      }

      await joinExistingPreparationRoom(
        selectedRoom.roomId,
        dispatch,
        navigate,
        password
      )
    }
  })

  const onRoomAction = (
    room: RoomAvailable<IPreparationMetadata>,
    action: string
  ) => {
    if (action === "join") {
      requestJoiningExistingRoom(room)
    } else if (action === "delete" && user?.role === Role.ADMIN) {
      confirm("Delete room ?") &&
        rooms.lobby?.send(Transfer.DELETE_ROOM, room.roomId)
    }
  }

  // tournament games are Double Up or Solo custom games, told apart by their
  // tournament
  const hasTournamentLobbies = gameRooms.some((r) => r.metadata.tournamentId)
  const hasDoubleUpLobbies = gameRooms.some(
    (r) =>
      r.metadata.gameMode === GameMode.DOUBLE_UP && !r.metadata.tournamentId
  )
  const hasCustomLobbies = gameRooms.some(
    (r) =>
      r.metadata.gameMode === GameMode.CUSTOM_LOBBY && !r.metadata.tournamentId
  )

  return (
    <Tabs className="my-container room-menu custom-bg hidden-scrollable">
      <h2>{t("rooms")}</h2>
      <p style={{ position: "absolute", right: "10px", top: "10px" }}>
        {t("players", { count: ccu })},{" "}
        {t("rooms", { count: preparationRooms.length })}
      </p>
      <TabList>
        <Tab>{t("available_rooms")}</Tab>
        <Tab>
          <span>{t("in_game")}</span>
        </Tab>

        {hasTournamentLobbies && (
          <Tab>
            <span>{t(`game_modes.${GameMode.TOURNAMENT}`)}</span>
          </Tab>
        )}
        {hasDoubleUpLobbies && (
          <Tab>
            <span>{t("new_game_duo")}</span>
          </Tab>
        )}
        {hasCustomLobbies && (
          <Tab>
            <span>{t("new_game_solo")}</span>
          </Tab>
        )}
      </TabList>
      {!user && <p className="subtitle">{t("loading")}</p>}

      <TabPanel>
        <div className="event-banner-row">
          <RainbowHoursCountdown />
          <NextEventCountdown />
          <EventsSchedule />
        </div>
        <RoomList onRoomAction={onRoomAction} />
      </TabPanel>
      <TabPanel>
        <IngameRoomsList />
      </TabPanel>
      {hasTournamentLobbies && (
        <TabPanel>
          <IngameRoomsList tournament />
        </TabPanel>
      )}
      {hasDoubleUpLobbies && (
        <TabPanel>
          <IngameRoomsList gameMode={GameMode.DOUBLE_UP} tournament={false} />
        </TabPanel>
      )}
      {hasCustomLobbies && (
        <TabPanel>
          <IngameRoomsList gameMode={GameMode.CUSTOM_LOBBY} tournament={false} />
        </TabPanel>
      )}

      <RoomSelectionMenu
        show={showRoomSelectionMenu}
        requestedRoom={requestedRoom}
        onClose={() => {
          setShowRoomSelectionMenu(false)
          setRequestedRoom(null)
        }}
        onSelectMode={setRequestedRoom}
      />
      <div className="lobby-actions">
        <GuildButton />
        <div className="split-shape play-shape">
          <button
            onClick={() => setShowRoomSelectionMenu(true)}
            className="bubbly green play-button"
          >
            {t("new_game")}
          </button>
        </div>
      </div>
    </Tabs>
  )
}

export function RoomList({
  gameMode,
  onRoomAction
}: {
  gameMode?: GameMode
  onRoomAction: (room: RoomAvailable, action: string) => void
}) {
  const preparationRooms: RoomAvailable[] = useAppSelector(
    (state) => state.lobby.preparationRooms
  )
  //preparationRooms.push(...mockRooms)

  return (
    <ul className="room-list hidden-scrollable">
      {preparationRooms
        .filter((r) => !gameMode || r.metadata.gameMode === gameMode)
        .map((r) => (
          <li key={r.roomId}>
            <RoomItem room={r} click={(action) => onRoomAction(r, action)} />
          </li>
        ))}
    </ul>
  )
}
