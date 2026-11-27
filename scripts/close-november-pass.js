// One-off: the November pass closes 4 days early with the 27 November patch.
// Players past step 14 get all 20 steps, and every reached step is paid out.
// Dry run by default: node scripts/close-november-pass.js [--apply]
require("dotenv").config()
const mongoose = require("mongoose")

const SEASON_ID = "2026-11"
const COMPLETE_ABOVE_STEP = 14
const STEP_REWARDS = [
  ["seasonTickets", 50],
  ["booster", 1],
  ["seasonTickets", 50],
  ["booster", 1],
  ["booster", 2],
  ["seasonTickets", 75],
  ["booster", 1],
  ["seasonTickets", 75],
  ["booster", 2],
  ["shinyTickets", 2],
  ["seasonTickets", 100],
  ["booster", 1],
  ["seasonTickets", 100],
  ["booster", 2],
  ["shinyTickets", 3],
  ["seasonTickets", 150],
  ["booster", 2],
  ["seasonTickets", 150],
  ["booster", 3],
  ["shinyTickets", 5]
]
const STEP_COUNT = STEP_REWARDS.length

async function closeNovemberPass() {
  const apply = process.argv.includes("--apply")
  await mongoose.connect(process.env.MONGO_URI)
  const users = mongoose.connection.collection("usermetadatas")
  const today = new Date().toISOString().slice(0, 10)
  const totals = {
    players: 0,
    completed: 0,
    booster: 0,
    seasonTickets: 0,
    shinyTickets: 0,
    wonderPicks: 0
  }
  const operations = []

  const cursor = users.find(
    { "season.id": SEASON_ID },
    { projection: { uid: 1, season: 1 } }
  )
  for await (const user of cursor) {
    const season = user.season
    const loginDays = Math.min(season.loginDays ?? 0, STEP_COUNT)
    const stepsReached =
      loginDays > COMPLETE_ABOVE_STEP ? STEP_COUNT : loginDays
    const claimedSteps = season.claimedSteps ?? []
    const stepsToClaim = []
    for (let step = 1; step <= stepsReached; step++) {
      if (!claimedSteps.includes(step)) stepsToClaim.push(step)
    }
    const giveWonderPick =
      stepsReached === STEP_COUNT && !season.wonderPickGiftClaimed
    if (stepsToClaim.length === 0 && !giveWonderPick) continue

    const increments = {}
    for (const step of stepsToClaim) {
      const [field, amount] = STEP_REWARDS[step - 1]
      increments[field] = (increments[field] ?? 0) + amount
      totals[field] += amount
    }
    if (giveWonderPick) {
      increments.wonderPicks = 1
      totals.wonderPicks += 1
    }
    totals.players++
    if (stepsReached === STEP_COUNT && loginDays < STEP_COUNT) {
      totals.completed++
    }

    operations.push({
      updateOne: {
        filter: { _id: user._id, "season.id": SEASON_ID },
        update: {
          $set: {
            "season.loginDays": Math.max(season.loginDays ?? 0, stepsReached),
            "season.lastLoginDay": today,
            "season.wonderPickGiftClaimed":
              season.wonderPickGiftClaimed || stepsReached === STEP_COUNT
          },
          $addToSet: { "season.claimedSteps": { $each: stepsToClaim } },
          $inc: increments
        }
      }
    })
  }

  console.log(apply ? "APPLYING" : "DRY RUN (pass --apply to write)", totals)
  if (apply && operations.length > 0) {
    const result = await users.bulkWrite(operations, { ordered: false })
    console.log("modified", result.modifiedCount, "of", operations.length)
  }
  await mongoose.disconnect()
}

closeNovemberPass().catch((error) => {
  console.error(error)
  process.exit(1)
})
