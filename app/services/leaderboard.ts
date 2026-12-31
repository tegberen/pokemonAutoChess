import { getDailyDuelPodiumUids } from "../models/mongo-models/daily-duel-podium"
import { getDoubleUpChampionUids } from "../models/mongo-models/double-up-champions"
import { getSmeargleScribbleChampionUid } from "../models/mongo-models/smeargle-scribble-champion"
import UserMetadata from "../models/mongo-models/user-metadata"
import type {
  ILeaderboardBotInfo,
  ILeaderboardInfo
} from "../types/interfaces/LeaderboardInfo"
import { logger } from "../utils/logger"
import { fetchBotsList } from "./bots"

let levelLeaderboard = new Array<ILeaderboardInfo>()
let eloLeaderboard = new Array<ILeaderboardInfo>()
let botLeaderboard = new Array<ILeaderboardBotInfo>()
let eventLeaderboard = new Array<ILeaderboardInfo>()
let duoEventLeaderboard = new Array<ILeaderboardInfo>()
let doubleUpChampions = new Array<ILeaderboardInfo>()
let smeargleScribbleChampion = new Array<ILeaderboardInfo>()
let dailyDuelPodium = new Array<ILeaderboardInfo>()

export function fetchLeaderboards() {
  logger.info("Refreshing leaderboards...")
  return Promise.all([
    fetchBotsLeaderboard(),
    fetchLevelLeaderboard(),
    fetchEloLeaderboard(),
    fetchEventLeaderboard(),
    fetchDuoEventLeaderboard(),
    fetchDoubleUpChampions(),
    fetchSmeargleScribbleChampion(),
    fetchDailyDuelPodium()
  ])
}

export async function fetchDailyDuelPodium() {
  const uids = await getDailyDuelPodiumUids()
  const users = await UserMetadata.find(
    { uid: { $in: uids.filter((uid) => uid !== "") } },
    "displayName avatar level uid twitchLogin twitchDisplayName"
  ).lean()

  dailyDuelPodium = uids
    .map((uid, i): ILeaderboardInfo | null => {
      const user = users.find((u) => u.uid === uid)
      if (!user) return null
      return {
        name: user.displayName,
        rank: i + 1,
        avatar: user.avatar,
        value: user.level,
        id: user.uid,
        twitchLogin: user.twitchLogin,
        twitchDisplayName: user.twitchDisplayName
      }
    })
    .filter((info): info is ILeaderboardInfo => info != null)

  return dailyDuelPodium
}

export async function fetchLevelLeaderboard() {
  const levelUsers = await UserMetadata.find(
    {},
    "displayName avatar level uid twitchLogin twitchDisplayName",
    { limit: 100, sort: { level: -1 } }
  ).lean()

  if (levelUsers) {
    levelLeaderboard = levelUsers.map((user, i) => ({
      name: user.displayName,
      rank: i + 1,
      avatar: user.avatar,
      value: user.level,
      id: user.uid,
      twitchLogin: user.twitchLogin,
      twitchDisplayName: user.twitchDisplayName
    }))
  }

  return levelLeaderboard
}

export async function fetchEloLeaderboard() {
  const users = await UserMetadata.find(
    { duoElo: { $gte: 0 } },
    "displayName avatar duoElo uid twitchLogin twitchDisplayName",
    { limit: 100, sort: { duoElo: -1 } }
  ).lean()

  const distinctElos = [...new Set(users.map((user) => user.duoElo))]
  eloLeaderboard = users.map((user) => ({
    name: user.displayName,
    // partners and other tied players share a rank, and no rank is skipped so
    // that each top badge has a holder
    rank: distinctElos.indexOf(user.duoElo) + 1,
    avatar: user.avatar,
    value: user.duoElo ?? 0,
    id: user.uid,
    twitchLogin: user.twitchLogin,
    twitchDisplayName: user.twitchDisplayName
  }))

  return eloLeaderboard
}

export function getEloRank(uid: string): number | undefined {
  return eloLeaderboard.find(({ id }) => id === uid)?.rank
}

export async function fetchBotsLeaderboard() {
  botLeaderboard = []
  const bots = await fetchBotsList(true)
  bots
    .sort((a, b) => b.elo - a.elo)
    .forEach((bot, i) => {
      botLeaderboard.push({
        name: bot.name,
        avatar: bot.avatar,
        rank: i + 1,
        value: bot.elo,
        author: bot.author
      })
    })
  return botLeaderboard
}

export async function fetchEventLeaderboard() {
  const users = await UserMetadata.find(
    { eventPoints: { $gt: 0 } },
    "displayName avatar eventPoints uid twitchLogin twitchDisplayName",
    { limit: 100, sort: { eventPoints: -1 } }
  ).lean()

  if (users) {
    eventLeaderboard = users.map((user) => ({
      name: user.displayName,
      // tied players share a rank, as in the waiting room's standing
      rank:
        users.findIndex((other) => other.eventPoints === user.eventPoints) + 1,
      avatar: user.avatar,
      value: user.eventPoints,
      id: user.uid,
      twitchLogin: user.twitchLogin,
      twitchDisplayName: user.twitchDisplayName
    }))
  }
  return eventLeaderboard
}

async function fetchDuoEventLeaderboard() {
  const users = await UserMetadata.find(
    { duoEventPoints: { $gt: 0 } },
    "displayName avatar duoEventPoints uid twitchLogin twitchDisplayName",
    { limit: 100, sort: { duoEventPoints: -1 } }
  ).lean()

  duoEventLeaderboard = users.map((user) => ({
    name: user.displayName,
    // partners and other tied players share a rank
    rank:
      users.findIndex(
        (other) => other.duoEventPoints === user.duoEventPoints
      ) + 1,
    avatar: user.avatar,
    value: user.duoEventPoints ?? 0,
    id: user.uid,
    twitchLogin: user.twitchLogin,
    twitchDisplayName: user.twitchDisplayName
  }))
}

export async function fetchDoubleUpChampions() {
  const uids = (await getDoubleUpChampionUids()).filter((uid) => uid !== "")
  const users = await UserMetadata.find(
    { uid: { $in: uids } },
    "displayName avatar level uid twitchLogin twitchDisplayName"
  ).lean()

  // preserve the admin-chosen slot order (left, right)
  doubleUpChampions = uids
    .map((uid, i): ILeaderboardInfo | null => {
      const user = users.find((u) => u.uid === uid)
      if (!user) return null
      return {
        name: user.displayName,
        rank: i + 1,
        avatar: user.avatar,
        value: user.level,
        id: user.uid,
        twitchLogin: user.twitchLogin,
        twitchDisplayName: user.twitchDisplayName
      }
    })
    .filter((info): info is ILeaderboardInfo => info != null)

  return doubleUpChampions
}

export async function fetchSmeargleScribbleChampion() {
  const uid = await getSmeargleScribbleChampionUid()
  smeargleScribbleChampion = []
  if (uid) {
    const user = await UserMetadata.findOne(
      { uid },
      "displayName avatar level uid twitchLogin twitchDisplayName"
    ).lean()
    if (user) {
      smeargleScribbleChampion = [
        {
          name: user.displayName,
          rank: 1,
          avatar: user.avatar,
          value: user.level,
          id: user.uid,
          twitchLogin: user.twitchLogin,
          twitchDisplayName: user.twitchDisplayName
        }
      ]
    }
  }
  return smeargleScribbleChampion
}

export function getLeaderboard() {
  return {
    botLeaderboard,
    levelLeaderboard,
    eloLeaderboard,
    eventLeaderboard,
    duoEventLeaderboard,
    doubleUpChampions,
    smeargleScribbleChampion,
    dailyDuelPodium
  }
}
