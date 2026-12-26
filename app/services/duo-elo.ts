import { STARTING_ELO } from "../config/game/elo"
import UserMetadata from "../models/mongo-models/user-metadata"

// one atomic update: updatePlayerAfterGame saves the same account meanwhile
export async function applyDuoEloChange(
  uid: string,
  eloChange: number
): Promise<{ elo: number; change: number } | null> {
  const userBefore = await UserMetadata.findOneAndUpdate(
    { uid },
    [
      {
        $set: {
          duoElo: {
            $max: [
              0,
              { $add: [{ $ifNull: ["$duoElo", STARTING_ELO] }, eloChange] }
            ]
          }
        }
      },
      {
        $set: {
          highestDuoElo: {
            $max: [{ $ifNull: ["$highestDuoElo", STARTING_ELO] }, "$duoElo"]
          }
        }
      }
    ],
    { updatePipeline: true, returnDocument: "before", projection: "duoElo" }
  ).lean()
  if (!userBefore) return null
  const eloBefore = userBefore.duoElo ?? STARTING_ELO
  const elo = Math.max(0, eloBefore + eloChange)
  return { elo, change: elo - eloBefore }
}
