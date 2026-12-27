import {
  RAINBOW_HOURS_TICKETS_PER_GAME,
  RAINBOW_HOURS_TICKETS_PER_WIN
} from "../config/game/rainbow-hours"
import UserMetadata from "../models/mongo-models/user-metadata"

// games played side by side in several tabs pay once: a game only pays if it
// started after the last paid game ended
function getNotOverlappingFilter(uid: string, gameStartedAt: number) {
  return {
    uid,
    $or: [
      { rainbowHoursRewardedUntil: { $exists: false } },
      { rainbowHoursRewardedUntil: { $lte: gameStartedAt } }
    ]
  }
}

export async function grantRainbowHoursRewards(
  uid: string,
  result: { rank: number; gameStartedAt: number },
  now = Date.now()
) {
  const seasonTickets =
    RAINBOW_HOURS_TICKETS_PER_GAME +
    (result.rank === 1 ? RAINBOW_HOURS_TICKETS_PER_WIN : 0)
  await UserMetadata.updateOne(
    getNotOverlappingFilter(uid, result.gameStartedAt),
    { $inc: { seasonTickets }, $set: { rainbowHoursRewardedUntil: now } }
  )
}
