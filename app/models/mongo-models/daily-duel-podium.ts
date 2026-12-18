import { model, Schema } from "mongoose"

export interface IDailyDuelPodium {
  uids: string[]
  lastFinishedAt?: Date
}

const dailyDuelPodiumSchema = new Schema<IDailyDuelPodium>({
  uids: [String],
  lastFinishedAt: Date
})

export const DailyDuelPodium = model<IDailyDuelPodium>(
  "DailyDuelPodium",
  dailyDuelPodiumSchema,
  "daily-duel-podium"
)

export default DailyDuelPodium

export async function getDailyDuelPodiumUids(): Promise<string[]> {
  const doc = await DailyDuelPodium.findOne().lean()
  return doc?.uids ?? []
}

export async function setDailyDuelPodiumUids(uids: string[]) {
  await DailyDuelPodium.updateOne({}, { uids }, { upsert: true })
}

export async function getDailyDuelLastFinishedAt(): Promise<Date | null> {
  const doc = await DailyDuelPodium.findOne().lean()
  return doc?.lastFinishedAt ?? null
}

export async function setDailyDuelLastFinishedAt(finishedAt: Date) {
  await DailyDuelPodium.updateOne(
    {},
    { lastFinishedAt: finishedAt },
    { upsert: true }
  )
}
