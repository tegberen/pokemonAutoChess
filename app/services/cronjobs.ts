import { matchMaker } from "colyseus"
import { CronJob } from "cron"
import dayjs from "dayjs"
import admin from "firebase-admin"
import type { UserRecord } from "firebase-admin/lib/auth/user-record"
import {
  CRON_HISTORY_CLEANUP_DELAY,
  getCurrentGameEvent,
  VICTORY_ROAD_TOP_RANKS
} from "../config"
import DetailledStatistic from "../models/mongo-models/detailled-statistic-v2"
import TitleStatistic from "../models/mongo-models/title-statistic"
import UserMetadata from "../models/mongo-models/user-metadata"
import { Title } from "../types"
import { GameEvent } from "../types/events"
import { logger } from "../utils/logger"
import { logPreviousDayBoosterCreationStats } from "./booster-monitor"
import { fetchMetaReports } from "./meta"
import { notificationsService } from "./notifications"
import { refreshSpriteGapData } from "./sprite-gap-scanner"

export function initCronJobs(isMainThread: boolean) {
  logger.debug("init cron jobs")

  if (isMainThread) {
    // These cron jobs should only be trigged once no matter the amount of processes the server runs on,
    // because they update the same database used by all processes

    // CronJob.from({
    //   cronTime: "0 8 * * *", // every day at 8am
    //   timeZone: "Europe/Paris",
    //   onTick: () => deleteOldAnonymousAccounts(),
    //   start: true
    // })
    CronJob.from({
      cronTime: "15 8 * * *", // every day at 8:15am
      timeZone: "Europe/Paris",
      onTick: () => deleteOldHistory(),
      start: true
    })
    CronJob.from({
      cronTime: "45 8 * * *", // every day at 8:45am
      timeZone: "Europe/Paris",
      onTick: () => titleStats(),
      start: true
    })
    CronJob.from({
      cronTime: "50 8 * * *", // every day at 8:50am
      timeZone: "Europe/Paris",
      onTick: () => notificationsService.cleanupOldNotifications(),
      start: true
    })
    CronJob.from({
      cronTime: "10 0 * * *", // every day at 00:10 UTC
      timeZone: "UTC",
      onTick: () => logPreviousDayBoosterCreationStats(),
      start: true
    })
    CronJob.from({
      cronTime: "0 0 1 * *", // at midnight UTC on the first day of each month
      timeZone: "UTC",
      onTick: () => resetEventScores(),
      start: true
    })
  }

  // These cronjobs should run on every single process because they retrieve data in each process memory
  CronJob.from({
    cronTime: "0 9 * * *", // every day at 9:00 AM UTC
    timeZone: "UTC",
    onTick: () => refreshSpriteGapData(),
    start: true
  })

  // see https://github.com/keldaanCommunity/pokemonAutoChessMetaReport/blob/main/.github/workflows/main.yml
  // Meta report generation task is launched at 1:00 AM UTC, so we expect meta report generation to be done by then (< 1 hour)
  CronJob.from({
    cronTime: "0 2 * * *", // every day at 2:00 AM UTC
    timeZone: "UTC",
    onTick: () => {
      fetchMetaReports()
    },
    start: true
  })
}

async function deleteOldAnonymousAccounts() {
  logger.info("[CRON] Deleting old anonymous accounts...")
  const currentDate = dayjs() // Get the current date and time
  const oneMonthLimit = currentDate.subtract(1, "month")
  const anonymousAccounts = new Array<UserRecord>()
  await listAllUsers()

  async function listAllUsers(nextPageToken?: string) {
    // List batch of users, 1000 at a time.
    const listUsersResult = await admin.auth().listUsers(1000, nextPageToken)
    //logger.debug(nextPageToken)
    listUsersResult.users.forEach((userRecord) => {
      const lastSignInDate = dayjs(userRecord.metadata.lastSignInTime)
      if (
        userRecord.email === undefined &&
        userRecord.photoURL === undefined &&
        userRecord.metadata.lastSignInTime &&
        lastSignInDate.isBefore(oneMonthLimit)
      ) {
        anonymousAccounts.push(userRecord)
      }
    })
    if (listUsersResult.pageToken) {
      // List next batch of users.
      await listAllUsers(listUsersResult.pageToken)
    }
  }

  logger.info(
    `deleting ${anonymousAccounts.length} inactive anonymous accounts`
  )

  while (anonymousAccounts.length > 0) {
    const batchDeletion = new Array<string>()
    for (let i = 0; i < 999; i++) {
      const account = anonymousAccounts.pop()
      account && batchDeletion.push(account.uid)
    }
    const firebaseDeletion = await admin.auth().deleteUsers(batchDeletion)
    logger.info("firebase deletion result ", firebaseDeletion)
    const pacDeletion = await UserMetadata.deleteMany({
      uid: { $in: batchDeletion }
    })
    logger.info("pac deletion result ", pacDeletion)
  }
}

async function titleStats() {
  logger.info("[CRON] Recomputing title statistics...")
  const count = await UserMetadata.estimatedDocumentCount()
  logger.info(`${count} users found`)
  for (const title of Object.values(Title)) {
    const titleCount = await UserMetadata.countDocuments({
      titles: title
    })
    await TitleStatistic.deleteMany({ name: title })
    await TitleStatistic.create({ name: title, rarity: titleCount / count })
  }
}

async function deleteOldHistory() {
  logger.info("[CRON] Deleting 4 weeks old games...")
  const deleteResults = await DetailledStatistic.deleteMany({
    time: { $lt: Date.now() - CRON_HISTORY_CLEANUP_DELAY }
  })
  logger.info(`${deleteResults.deletedCount} detailed statistics deleted`)
}

type VictoryRoadRunner = { uid: string; displayName: string; points: number }

// players tied with the last top rank share it, so the list can exceed 10
async function getSoloVictoryRoadTopRanked(): Promise<VictoryRoadRunner[]> {
  const topRunners = await UserMetadata.find(
    { eventPoints: { $gt: 0 } },
    "eventPoints",
    { limit: VICTORY_ROAD_TOP_RANKS, sort: { eventPoints: -1 } }
  ).lean()
  if (topRunners.length === 0) return []
  const topRanked = await UserMetadata.find(
    { eventPoints: { $gte: topRunners[topRunners.length - 1].eventPoints } },
    "uid displayName eventPoints"
  ).lean()
  return topRanked.map(({ uid, displayName, eventPoints }) => ({
    uid,
    displayName,
    points: eventPoints
  }))
}

async function getDuoVictoryRoadTopRanked(): Promise<VictoryRoadRunner[]> {
  const topRunners = await UserMetadata.find(
    { duoEventPoints: { $gt: 0 } },
    "duoEventPoints",
    { limit: VICTORY_ROAD_TOP_RANKS, sort: { duoEventPoints: -1 } }
  ).lean()
  if (topRunners.length === 0) return []
  const topRanked = await UserMetadata.find(
    {
      duoEventPoints: {
        $gte: topRunners[topRunners.length - 1].duoEventPoints
      }
    },
    "uid displayName duoEventPoints"
  ).lean()
  return topRanked.map(({ uid, displayName, duoEventPoints }) => ({
    uid,
    displayName,
    points: duoEventPoints ?? 0
  }))
}

async function awardVictoryRoadRanking(
  topRanked: VictoryRoadRunner[],
  rankingName: string
) {
  if (topRanked.length === 0) return

  const winningPoints = Math.max(...topRanked.map((user) => user.points))
  const winners = topRanked.filter((user) => user.points === winningPoints)

  await UserMetadata.updateMany(
    { uid: { $in: topRanked.map((user) => user.uid) } },
    { $addToSet: { titles: Title.FINISHER } }
  )
  await UserMetadata.updateMany(
    { uid: { $in: winners.map((user) => user.uid) } },
    { $addToSet: { titles: Title.VICTORIOUS } }
  )
  topRanked.forEach((user) =>
    notificationsService.addNotification(user.uid, "new_title", Title.FINISHER)
  )
  winners.forEach((user) =>
    notificationsService.addNotification(
      user.uid,
      "new_title",
      Title.VICTORIOUS
    )
  )
  const winnerNames = winners.map((user) => user.displayName).join(", ")
  matchMaker.presence.publish(
    "announcement",
    `${winnerNames} won ${rankingName} with ${winningPoints} points!`
  )
  logger.info(
    `${rankingName} titles: ${topRanked.length} top ranked, ` +
      `${winners.length} winners`
  )
}

async function resetEventScores() {
  try {
    logger.info("[CRON] Starting event scores reset...")

    // this runs as the new month starts, so the event that ended is yesterday's
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    if (getCurrentGameEvent(yesterday) === GameEvent.VICTORY_ROAD) {
      // a failed award must not keep last month's points alive
      await getSoloVictoryRoadTopRanked()
        .then((topRanked) =>
          awardVictoryRoadRanking(topRanked, "Victory Road")
        )
        .catch((error) =>
          logger.error("Error awarding Victory Road titles:", error)
        )
      await getDuoVictoryRoadTopRanked()
        .then((topRanked) =>
          awardVictoryRoadRanking(topRanked, "Duo Victory Road")
        )
        .catch((error) =>
          logger.error("Error awarding Duo Victory Road titles:", error)
        )
    }

    // Reset event-related fields for all users in a single operation
    const result = await UserMetadata.updateMany(
      {
        $or: [
          { eventPoints: { $gt: 0 } },
          { maxEventPoints: { $gt: 0 } },
          { duoEventPoints: { $gt: 0 } }
        ]
      },
      { $set: { eventPoints: 0, maxEventPoints: 0, duoEventPoints: 0 } }
    )

    logger.info(
      `Event reset completed! Reset event data for ${result.modifiedCount} users`
    )

    setTimeout(() => {
      const newEvent = getCurrentGameEvent()
      switch (newEvent) {
        case GameEvent.VICTORY_ROAD:
          matchMaker.presence.publish(
            "announcement",
            "Victory Road has started! Climb to the top of the ranking!"
          )
          break
        case GameEvent.EXPEDITIONS:
          matchMaker.presence.publish(
            "announcement",
            "Expeditions season has started! Earn bonus experience points by accomplishing various challenges!"
          )
          break
      }
    }, 60 * 1000) // wait 1 minute to ensure the clock has ticked to the next month for all servers
  } catch (e) {
    logger.error("Error during event reset scores:", e)
  }
}
