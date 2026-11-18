import { logger } from "colyseus"
import type { mongo } from "mongoose"
import { BotV2 } from "../models/mongo-models/bot-v2"
import type { Pkm } from "../types/enum/Pokemon"
import type { IUserMetadataMongo } from "../types/interfaces/UserMetadata"
import type { IBot, IStep } from "../types/models/bot-v2"
import { discordService } from "./discord"

export type IBotListItem = Omit<IBot, "steps">

export async function fetchBotsList(
  approved?: boolean,
  usingPkm?: string,
  testing?: boolean
): Promise<IBotListItem[]> {
  const pageSize = 100
  const maxPages = 20 // Fail-safe: prevent infinite loops (max 2000 bots)
  const allBots: IBotListItem[] = []

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  let page = 0
  let hasMoreData = true

  while (hasMoreData && page < maxPages) {
    try {
      // Build the query filter - apply approved filter at database level, not after
      const queryFilter: any = {}
      if (approved !== undefined) {
        queryFilter.approved = approved
      }
      if (testing !== undefined) {
        queryFilter.testing = testing ? true : { $ne: true }
      } else if (approved === true) {
        // the approved pool feeds real lobbies and the leaderboard
        queryFilter.testing = { $ne: true }
      }
      if (usingPkm) {
        queryFilter["steps.board.name"] = usingPkm
      }

      const botsData = await BotV2.find(
        queryFilter, // Apply filter in the database query
        { steps: 0 }, // Exclude the 'steps' field
        { sort: { elo: -1, id: 1 }, limit: pageSize, skip: page * pageSize } // Add secondary sort by id for stable pagination
      ).lean()

      if (!botsData || botsData.length === 0) {
        hasMoreData = false
        break
      }

      const processedBots = botsData.map((bot) => ({
        name: bot.name,
        avatar: bot.avatar,
        id: bot.id,
        approved: bot.approved,
        testing: bot.testing === true,
        author: bot.author,
        elo: bot.elo
      }))

      // Use push.apply to add elements without creating intermediate arrays
      allBots.push(...processedBots as unknown as IBotListItem[]) 

      if (botsData.length < pageSize) {
        // Last chunk
        hasMoreData = false
      } else {
        // Wait briefly before fetching next page to not block the event loop
        await wait(100)
        page++
      }
    } catch (error) {
      logger.error(`Error fetching bots page ${page}:`, error)
      hasMoreData = false // Stop on error to prevent infinite loop
    }
  }

  if (page >= maxPages) {
    logger.warn(`Reached maximum page limit (${maxPages}) while fetching bots`)
  }

  return allBots
}

export async function fetchBot(id: string): Promise<IBot | null> {
  try {
    const bot: IBot | null = await BotV2.findOne({ id }, {})
    return bot
  } catch (e) {
    logger.error(`Error fetching bot data id ${id}: ${e}`)
    return null
  }
}

export async function addBotToDatabase(bot: {
  name: Pkm
  avatar: string
  elo: number
  author: string
  steps: IStep[]
}): Promise<IBot> {
  logger.info(`Adding bot ${bot.name} created by ${bot.author}`)
  // before creating the bot, check if it already exists and delete the old one
  const resultDelete = await BotV2.deleteMany({
    avatar: bot.avatar,
    author: bot.author
  })
  const resultCreate = await BotV2.create({
    name: bot.name,
    avatar: bot.avatar,
    elo: bot.elo ?? 1200,
    author: bot.author,
    steps: bot.steps,
    id: crypto.randomUUID()
  })

  logger.info(`Bot with id ${resultCreate.id} created`)
  discordService.announceBotCreation(resultCreate as unknown as IBot)
  return resultCreate as unknown as IBot
}

export async function deleteBotFromDatabase(
  botId: string,
  user: IUserMetadataMongo
): Promise<mongo.DeleteResult> {
  const resultDelete = await BotV2.deleteOne({ id: botId })
  if (resultDelete.deletedCount > 0) {
    logger.info(`Bot with id ${botId} has been deleted by ${user.displayName}`)
  } else {
    logger.warn(`Bot with id ${botId} not found`)
  }

  return resultDelete
}

export async function approveBot(
  botId: string,
  approved: boolean,
  user: IUserMetadataMongo
): Promise<mongo.UpdateResult> {
  logger.debug(
    `${user.displayName} is ${approved ? "approving" : "disapproving"} bot ${botId}`
  )
  const result = await BotV2.updateOne({ id: botId }, { $set: { approved } })
  if (result.modifiedCount > 0) {
    logger.info(`Bot with id ${botId} ${approved ? "approved" : "disapproved"}`)
  } else {
    logger.warn(`Bot with id ${botId} not found`)
  }

  return result
}

export async function setBotTesting(
  botId: string,
  testing: boolean,
  user: IUserMetadataMongo
): Promise<mongo.UpdateResult> {
  const action = testing ? "marked" : "unmarked"
  logger.info(`${user.displayName} ${action} bot ${botId} as testing`)
  return BotV2.updateOne({ id: botId }, { $set: { testing } })
}

export async function setBotElo(
  botId: string,
  elo: number,
  user: IUserMetadataMongo
): Promise<mongo.UpdateResult> {
  logger.info(`${user.displayName} set the elo of bot ${botId} to ${elo}`)
  return BotV2.updateOne({ id: botId }, { $set: { elo } })
}
