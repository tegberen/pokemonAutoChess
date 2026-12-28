import { Client, type Room } from "@colyseus/sdk"
import type { User } from "@firebase/auth-types"
import firebase from "firebase/compat/app"
import type { server } from "../../app.config.ts"
import { FIREBASE_CONFIG } from "../../config"
import type { ICommunityGoalStatus } from "../../config/game/community-goal"
import type { GuildBounty } from "../../config/game/guild"
import type { SpindaGuestSlot } from "../../config/game/spinda-guest"
import type AfterGameState from "../../rooms/states/after-game-state"
import type GameState from "../../rooms/states/game-state"
import type LobbyState from "../../rooms/states/lobby-state"
import type PreparationState from "../../rooms/states/preparation-state"
import { type Emotion, type Role, type Title, Transfer } from "../../types"
import type { SeasonBoosterCard } from "../../types/Booster"
import type { Pkm } from "../../types/enum/Pokemon"
import { CloseCodes } from "../../types/enum/CloseCodes"
import type { Item } from "../../types/enum/Item"
import type { BotDifficulty, GameModification } from "../../types/enum/Game"
import type { MaintenanceOrder } from "../../types/enum/MaintenanceOrder"
import type { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import type { TournamentFormat } from "../../types/interfaces/Tournament"
import type { IUserMetadataJSON } from "../../types/interfaces/UserMetadata"
import { logger } from "../../utils/logger"
import type { IBot } from "./models/bot-v2"
import { LocalStoreKeys, localStore } from "./pages/utils/store.js"
import store from "./stores"
import { logIn, setProfile } from "./stores/NetworkStore"
import type { GalarFossil } from "../../types/enum/FossilUnlock"
import type { PrismaticQuest } from "../../types/enum/PrismaticQuest"

const endpoint = `${window.location.protocol.replace("http", "ws")}//${
  window.location.host
}`
logger.info(`Colyseus endpoint: ${endpoint}`)

export const client = new Client<typeof server>(endpoint)

export function authenticateUser() {
  if (!firebase.apps.length) {
    firebase.initializeApp(FIREBASE_CONFIG)
  }

  return new Promise<User>((resolve, reject) => {
    firebase.auth().onAuthStateChanged(async (user) => {
      if (!user) return reject(CloseCodes.USER_NOT_AUTHENTICATED)
      store.dispatch(logIn(user))
      fetchProfile(true)
      resolve(user)
    })
  })
}

export async function fetchProfile(forceRefresh: boolean = false) {
  const profile = store.getState().network.profile
  const token = await firebase.auth().currentUser?.getIdToken()
  if (!forceRefresh && profile) {
    return Promise.resolve(profile)
  }
  return fetch(`/profile?t=${Date.now()}`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })
    .then((res) => res.json())
    .then((profile: IUserMetadataJSON) => {
      store.dispatch(setProfile(profile))
    })
}

export type TwitchVerificationStartResponse = {
  authorizeUrl: string
  expiresAt: string
}

export async function startTwitchVerification(): Promise<TwitchVerificationStartResponse> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch("/twitch/verify/start", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }

  return res.json()
}

export async function unlinkTwitchVerification(): Promise<void> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch("/twitch/verify/unlink", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }
}

export const rooms: {
  lobby: Room<{ state: LobbyState }> | undefined
  preparation: Room<PreparationState> | undefined
  game: Room<GameState> | undefined
  after: Room<AfterGameState> | undefined
} = {
  lobby: undefined,
  preparation: undefined,
  game: undefined,
  after: undefined
}

export async function leaveRoom(
  roomName: keyof typeof rooms,
  allowReconnect = false
): Promise<number> {
  const room = rooms[roomName]
  if (room) {
    rooms[roomName] = undefined
    if (room.connection.isOpen) {
      return await room.leave(!allowReconnect)
    }
  }
  return Promise.resolve(-1)
}

export async function leaveAllRooms() {
  return await Promise.allSettled([
    leaveRoom("lobby"),
    leaveRoom("preparation"),
    leaveRoom("game"),
    leaveRoom("after")
  ])
}

export function joinLobby(room: Room<{ state: LobbyState }>) {
  leaveAllRooms()
  rooms.lobby = room
}

export function joinPreparation(
  room: Room<PreparationState>,
  reconnectionTokenExpirationTimeInSeconds?: number
) {
  leaveAllRooms()
  rooms.preparation = room
  localStore.set(
    LocalStoreKeys.RECONNECTION_PREPARATION,
    {
      reconnectionToken: room.reconnectionToken,
      roomId: room.roomId
    },
    reconnectionTokenExpirationTimeInSeconds
  )
}

export function joinGame(
  room: Room<GameState>,
  reconnectionTokenExpirationTimeInSeconds?: number
) {
  // without this, reconnecting looks like quitting and the player loses the game
  leaveRoom("game", true)
  leaveAllRooms()
  rooms.game = room
  storeGameReconnectionToken(room, reconnectionTokenExpirationTimeInSeconds)
}

export const IN_GAME_RECONNECTION_TOKEN_EXPIRATION_IN_SECONDS = 60 * 60

export function storeGameReconnectionToken(
  room: Room<GameState>,
  expirationTimeInSeconds?: number
) {
  localStore.set(
    LocalStoreKeys.RECONNECTION_GAME,
    {
      reconnectionToken: room.reconnectionToken,
      roomId: room.roomId
    },
    expirationTimeInSeconds
  )
}

export function joinAfter(room: Room<AfterGameState>) {
  leaveRoom("lobby")
  leaveRoom("preparation")
  leaveRoom("game", true)
  leaveRoom("after")
  rooms.after = room
}

export type ChatRoom = "lobby" | "preparation"

export function sendMessage(message: string, source: ChatRoom) {
  if (source === "lobby" && rooms.lobby) {
    rooms.lobby.send(Transfer.NEW_MESSAGE, message)
  } else if (source === "preparation" && rooms.preparation) {
    rooms.preparation.send(Transfer.NEW_MESSAGE, message)
  }
}

export function removeMessage(message: { id: string }, source: ChatRoom) {
  if (source === "lobby" && rooms.lobby) {
    rooms.lobby.send(Transfer.REMOVE_MESSAGE, message)
  } else if (source === "preparation" && rooms.preparation) {
    rooms.preparation.send(Transfer.REMOVE_MESSAGE, message)
  }
}

export function addBot(bot: BotDifficulty | IBot) {
  rooms.preparation?.send(Transfer.ADD_BOT, bot)
}

export function fillWithBots(difficulty: BotDifficulty, count: number) {
  rooms.preparation?.send(Transfer.ADD_BOT, { difficulty, count })
}

export function removeBot(id: string) {
  rooms.preparation?.send(Transfer.REMOVE_BOT, id)
}

export function toggleReady(ready: boolean) {
  rooms.preparation?.send(Transfer.TOGGLE_READY, ready)
}

export function setScribbleExtended(extended: boolean) {
  rooms.preparation?.send(Transfer.CHANGE_SCRIBBLE_EXTENDED, extended)
}

export function setBlessingsUnderTest(blessings: string[]) {
  rooms.preparation?.send(Transfer.CHANGE_BLESSINGS_UNDER_TEST, blessings)
}

export function setBlessingsEnabled(enabled: boolean) {
  rooms.preparation?.send(Transfer.CHANGE_BLESSINGS_ENABLED, enabled)
}

export function setWhimsy(whimsy: boolean) {
  rooms.preparation?.send(Transfer.CHANGE_WHIMSY, whimsy)
}

export function setGameModification(modification: GameModification) {
  rooms.preparation?.send(Transfer.CHANGE_GAME_MODIFICATION, modification)
}

export function lockShop() {
  rooms.game?.send(Transfer.LOCK)
}

export function restoreFossil(fossils: [GalarFossil, GalarFossil]) {
  rooms.game?.send(Transfer.RESTORE_FOSSIL, { fossils })
}

export function claimPrismaticQuest(quest: PrismaticQuest) {
  rooms.game?.send(Transfer.CLAIM_PRISMATIC_QUEST, quest)
}

export function writeIncantation(choiceId: string, selections: string[]) {
  rooms.game?.send(Transfer.WRITE_INCANTATION, { choiceId, selections })
}

export function skipStage() {
  // dev command, ignored by the server when not running in dev mode
  rooms.game?.send(Transfer.DEV, { action: "skipStage" })
}

export function levelClick() {
  rooms.game?.send(Transfer.LEVEL_UP)
}

export function buyInShop(id: number) {
  rooms.game?.send(Transfer.SHOP, { id })
}

export function pickChoice(choiceId: string, choiceIndex: number) {
  rooms.game?.send(Transfer.CHOICE, { choiceId, choiceIndex })
}

export function chooseGuildBounty(bounty: GuildBounty) {
  rooms.game?.send(Transfer.GUILD_BOUNTY, bounty)
}

export function acknowledgeGuideStep() {
  rooms.game?.send(Transfer.GUIDE_ACK)
}

export function rerollChoice(choiceId: string, slotIndex?: number) {
  rooms.game?.send(Transfer.REROLL_CHOICE, { choiceId, slotIndex })
}

export function selectSeed(seed: Item) {
  rooms.game?.send(Transfer.SELECT_SEED, { seed })
}

export function pickArmoryGift(choiceId: string, choiceIndex: number){
  rooms.game?.send(Transfer.ARMORY_GIFT, { choiceId, choiceIndex })
}

export function gameStartRequest(token: string) {
  rooms.preparation?.send(Transfer.GAME_START_REQUEST, { token })
}

export function changeRoomName(name: string) {
  rooms.preparation?.send(Transfer.CHANGE_ROOM_NAME, name)
}

export function changeRoomPassword(password: string | null) {
  rooms.preparation?.send(Transfer.CHANGE_ROOM_PASSWORD, password)
}


export function setSpecialRule(rule: SpecialGameRule | null) {
  rooms.preparation?.send(Transfer.CHANGE_SPECIAL_RULE, rule)
}

async function postSeasonAction<ExtraPayload extends object = object>(
  path: string,
  body: object = {}
) {
  const token = await firebase.auth().currentUser?.getIdToken()
  if (!token) throw new Error("User not authenticated")

  const res = await fetch(`/season/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}))
    throw new Error(errorBody.error ?? res.statusText)
  }

  const payload = (await res.json()) as {
    user: IUserMetadataJSON
  } & ExtraPayload
  store.dispatch(setProfile(payload.user))
  return payload
}

export function recordSeasonLogin() {
  return postSeasonAction("login")
}

export function claimSeasonSteps(steps: number[]) {
  return postSeasonAction("claim-steps", { steps })
}

export function claimSeasonWonderPickGift() {
  return postSeasonAction("claim-wonder-pick-gift")
}

export function buySeasonOffer(offerId: string) {
  return postSeasonAction("buy", { offerId })
}

export function openCroagunkTrade() {
  return postSeasonAction("croagunk/open")
}

export function buyCroagunkTrade() {
  return postSeasonAction("croagunk/buy")
}

export function tasteSpindaDish(reaction: Emotion) {
  return postSeasonAction("spinda/taste", { reaction })
}

export async function fetchCommunityGoalStatus(): Promise<
  ICommunityGoalStatus
> {
  const response = await fetch("/season/community")
  if (!response.ok) {
    throw new Error(`Failed to fetch the community goal: ${response.status}`)
  }
  return response.json()
}

export function claimCommunityGoal() {
  return postSeasonAction("community/claim")
}

export function claimSpindaGuest(slot: SpindaGuestSlot) {
  return postSeasonAction("spinda/guest/claim", { slot })
}

export function sendPartyInvitation(guest: Pkm) {
  return postSeasonAction("party-invitation", { guest })
}

export function openSeasonBooster() {
  return postSeasonAction<{ cards: SeasonBoosterCard[] }>("open-booster")
}

export function drawWonderPick() {
  return postSeasonAction("wonder-pick/draw")
}

export function rerollWonderPick() {
  return postSeasonAction("wonder-pick/reroll")
}

export function pickWonderPick() {
  return postSeasonAction<{ picked: Pkm }>("wonder-pick/pick")
}

export function drawCasualPick() {
  return postSeasonAction("casual-pick/draw")
}

export function rerollCasualPick() {
  return postSeasonAction("casual-pick/reroll")
}

export function pickCasualPick() {
  return postSeasonAction<{ card: SeasonBoosterCard }>("casual-pick/pick")
}

export async function resetSelectedEmotions() {
  const token = await firebase.auth().currentUser?.getIdToken()
  if (!token) throw new Error("User not authenticated")

  const res = await fetch("/collection/reset-selected-emotions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }

  const payload = (await res.json()) as { user: IUserMetadataJSON }
  store.dispatch(setProfile(payload.user))
  return payload
}

export async function changeSelectedEmotion(params: {
  index: string
  emotion: Emotion | null
  shiny: boolean
}) {
  const token = await firebase.auth().currentUser?.getIdToken()
  if (!token) throw new Error("User not authenticated")

  const res = await fetch("/collection/change-selected-emotion", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(params)
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }

  const payload = (await res.json()) as { user: IUserMetadataJSON }
  store.dispatch(setProfile(payload.user))
  return payload
}

export async function changeSelectedSeasonPortrait(portraitId: string) {
  const token = await firebase.auth().currentUser?.getIdToken()
  if (!token) throw new Error("User not authenticated")

  const res = await fetch("/collection/change-selected-season-portrait", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ portraitId })
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }

  const payload = (await res.json()) as { user: IUserMetadataJSON }
  store.dispatch(setProfile(payload.user))
  return payload
}

export function showEmote(emote?: string) {
  // Use an explicit payload for animation-only emotes.
  rooms.game?.send(Transfer.SHOW_EMOTE, emote ?? "")
}

export function moveAvatar(x: number, y: number) {
  rooms.game?.send(Transfer.MOVE_AVATAR, { x, y })
}

export function equipAvatarCosmetic(cosmetic: string) {
  rooms.game?.send(Transfer.EQUIP_AVATAR_COSMETIC, cosmetic)
}

export function resetAvatar() {
  rooms.game?.send(Transfer.RESET_AVATAR)
}

export function searchById(id: string) {
  rooms.lobby?.send(Transfer.SEARCH_BY_ID, id)
}

export function deleteTournament(params: { id: string }) {
  rooms.lobby?.send(Transfer.DELETE_TOURNAMENT, params)
}

export function remakeTournamentLobby(params: {
  tournamentId: string
  bracketId: string
}) {
  rooms.lobby?.send(Transfer.REMAKE_TOURNAMENT_LOBBY, params)
}

export function addTournamentTestPlayers(params: {
  tournamentId: string
  count: number
}) {
  rooms.lobby?.send(Transfer.ADD_TOURNAMENT_TEST_PLAYERS, params)
}

export function simulateTournamentRound(params: { tournamentId: string }) {
  rooms.lobby?.send(Transfer.SIMULATE_TOURNAMENT_ROUND, params)
}

export function renameTournament(params: {
  tournamentId: string
  name: string
}) {
  rooms.lobby?.send(Transfer.RENAME_TOURNAMENT, params)
}

export function startTournamentLobby(params: { bracketId: string }) {
  rooms.lobby?.send(Transfer.START_TOURNAMENT_LOBBY, params)
}

export function replaceTournamentPlayer(params: {
  tournamentId: string
  teamId: string
  outgoingId: string
  incomingId: string
}) {
  rooms.lobby?.send(Transfer.REPLACE_TOURNAMENT_PLAYER, params)
}

export function tournamentPartner(params: {
  tournamentId: string
  targetId: string
  action: "invite" | "accept" | "decline" | "cancel" | "leave"
}) {
  rooms.lobby?.send(Transfer.TOURNAMENT_PARTNER, params)
}

export function kickTournamentParticipant(params: {
  tournamentId: string
  playerId: string
}) {
  rooms.lobby?.send(Transfer.KICK_TOURNAMENT_PARTICIPANT, params)
}

export function startTournament(params: { tournamentId: string }) {
  rooms.lobby?.send(Transfer.START_TOURNAMENT, params)
}

export function registerTournamentTeams(params: {
  tournamentId: string
  pairs: string[][]
}) {
  rooms.lobby?.send(Transfer.REGISTER_TOURNAMENT_TEAMS, params)
}

export function participateInTournament(params: {
  tournamentId: string
  participate: boolean
}) {
  rooms.lobby?.send(Transfer.PARTICIPATE_TOURNAMENT, params)
}

export function giveBooster(params: { uid: string; numberOfBoosters: number }) {
  rooms.lobby?.send(Transfer.GIVE_BOOSTER, params)
}

export function sendMaintenanceOrder(order: MaintenanceOrder) {
  rooms.lobby?.send(Transfer.MAINTENANCE, order)
}

export function deleteAccount() {
  rooms.lobby?.send(Transfer.DELETE_ACCOUNT)
}

export function giveRole(params: { uid: string; role: Role }) {
  rooms.lobby?.send(Transfer.SET_ROLE, params)
}

export function givePartyInvitation(params: { uid: string }) {
  rooms.lobby?.send(Transfer.GIVE_PARTY_INVITATION, params)
}

export function giveTitle(params: { uid: string; title: Title }) {
  rooms.lobby?.send(Transfer.GIVE_TITLE, params)
}

export function setDoubleUpChampion(params: { uid: string; slot: number }) {
  rooms.lobby?.send(Transfer.SET_DOUBLE_UP_CHAMPION, params)
}

export function setSmeargleScribbleChampion(params: { uid: string }) {
  rooms.lobby?.send(Transfer.SET_SMEARGLE_SCRIBBLE_CHAMPION, params)
}

export function kick(playerId: string) {
  rooms.preparation?.send(Transfer.KICK, playerId)
}

export async function searchMessages(
  query: string
): Promise<import("../../types").IChatV2[]> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch(
    `/moderation/chat-search?query=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function renameAccount(
  uid: string,
  newName: string
): Promise<{ displayName: string }> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch("/moderation/rename-account", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ uid, newName })
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }
  return res.json()
}

export type TwitchBlacklistEntry = {
  streamerLogin: string
  reason?: string
  createdBy: string
  createdAt?: string
  updatedAt?: string
}

export async function getTwitchBlacklist(): Promise<TwitchBlacklistEntry[]> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch("/moderation/twitch-blacklist", {
    headers: { Authorization: `Bearer ${token}` }
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }
  return res.json()
}

export async function addTwitchBlacklist(
  streamerLogin: string,
  reason?: string
): Promise<void> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch("/moderation/twitch-blacklist", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ streamerLogin, reason })
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }
}

export async function removeTwitchBlacklist(
  streamerLogin: string
): Promise<void> {
  const token = await firebase.auth().currentUser?.getIdToken()
  const res = await fetch(
    `/moderation/twitch-blacklist/${encodeURIComponent(streamerLogin)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    }
  )
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? res.statusText)
  }
}

export function ban(params: { uid: string; reason: string }) {
  rooms.lobby?.send(Transfer.BAN, params)
}

export function unban(params: { uid: string; reason: string }) {
  rooms.lobby?.send(Transfer.UNBAN, params)
}

export function createTournament(params: {
  name: string
  startDate: string
  format: TournamentFormat
}) {
  rooms.lobby?.send(Transfer.NEW_TOURNAMENT, params)
}

export function setEventNpc(params: {
  enabled: boolean
  pokemon: string
  title: string
  message: string
  orientation: string
  animation: string
  emotion: string
  tournamentEnabled: boolean
  tournamentTitle: string
  tournamentMessage: string
  tournamentDate: string
  doubleUpEnabled: boolean
  doubleUpTitle: string
  doubleUpMessage: string
  doubleUpDate: string
  newsEnabled: boolean
  newsTitle: string
  newsMessage: string
  newsDate: string
}) {
  rooms.lobby?.send(Transfer.SET_EVENT_NPC, params)
}

export function selectPartner(partnerId: string) {
  rooms.preparation?.send(Transfer.SELECT_PARTNER, partnerId)
}
