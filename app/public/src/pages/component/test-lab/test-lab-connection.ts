import firebase from "firebase/compat/app"
import type GameState from "../../../../../rooms/states/game-state"
import { Transfer } from "../../../../../types"
import { GameMode } from "../../../../../types/enum/Game"
import type { IDetailledPokemon } from "../../../../../types/models/bot-v2"
import type {
  TestLabMessage,
  TestLabPlannedUnit,
  TestLabSetup,
  TestLabSide
} from "../../../../../types/test-lab"
import { client, leaveAllRooms, rooms } from "../../../network"
import { LocalStoreKeys, localStore } from "../../utils/store"

const SERVER_CHECK_INTERVAL_MS = 400
const SHORTEST_VISIT_BEFORE_RELOAD_MS = 5000

const EDIT_IN_TEAM_PLANNER = "test-lab-edit-in-team-planner"

let openedAt = 0
let shownSide: TestLabSide = "you"

export function sendToTestLab(message: TestLabMessage) {
  rooms.game?.send(Transfer.TEST_LAB, message)
}

// the side the Team Planner puts its board on when Enter is pressed
export const getShownSide = () => shownSide
export function setShownSide(side: TestLabSide) {
  shownSide = side
}

export function editInTeamPlanner(board: TestLabPlannedUnit[]) {
  window.dispatchEvent(new CustomEvent(EDIT_IN_TEAM_PLANNER, { detail: board }))
}

export function onEditInTeamPlanner(
  listener: (board: IDetailledPokemon[]) => void
) {
  const onEvent = (event: Event) =>
    listener((event as CustomEvent<IDetailledPokemon[]>).detail)
  window.addEventListener(EDIT_IN_TEAM_PLANNER, onEvent)
  return () => window.removeEventListener(EDIT_IN_TEAM_PLANNER, onEvent)
}

export async function openTestLab() {
  const user = firebase.auth().currentUser
  if (!user) throw new Error("Sign in first")
  await leaveAllRooms()
  const room = await client.create<GameState>("game", {
    idToken: await user.getIdToken(),
    isTestLab: true,
    users: { [user.uid]: { uid: user.uid, isBot: false } },
    preparationId: "",
    name: "Test Lab",
    ownerName: "",
    gameMode: GameMode.CUSTOM_LOBBY,
    specialGameRule: null,
    blessingsEnabled: true,
    tournamentId: null,
    bracketId: null
  })
  // a server restart opens a new room, there is nothing to reconnect to
  room.reconnection.enabled = false
  rooms.game = room
  openedAt = Date.now()
  const setup: TestLabSetup | null = localStore.get(
    LocalStoreKeys.TEST_LAB_SETUP
  )
  if (setup) sendToTestLab({ action: "loadSetup", setup })
}

// a room that closes right after opening would reload the page forever
export function canReloadTestLab() {
  return Date.now() - openedAt > SHORTEST_VISIT_BEFORE_RELOAD_MS
}

// saving a server file restarts the server, the setup comes back by itself
export async function reloadOnceServerIsBack() {
  try {
    const response = await fetch(`/test-lab?t=${Date.now()}`, {
      cache: "no-store"
    })
    if (response.ok) return window.location.reload()
  } catch (error) {
    // still restarting
  }
  setTimeout(reloadOnceServerIsBack, SERVER_CHECK_INTERVAL_MS)
}
