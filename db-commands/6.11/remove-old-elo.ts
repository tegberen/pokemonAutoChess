import dotenv from "dotenv"
import { connect } from "mongoose"
import { logger } from "../../app/utils/logger"

// Dry run unless called with --apply
const APPLY = process.argv.includes("--apply")

// botv2 is left out on purpose: the strength of a bot is saved as its elo
const OLD_ELO_FIELDS: Record<string, string[]> = {
  usermetadatas: ["elo", "maxElo", "doubleElo", "maxDoubleElo"],
  detailledstatisticv2: ["elo"],
  "champion-runs": ["elo"]
}
const OLD_ELO_INDEXES = ["elo_1", "doubleElo_1"]

async function main() {
  dotenv.config()

  try {
    logger.info("Connecting to database...")
    const db = await connect(process.env.MONGO_URI!)
    const { name: databaseName, host } = db.connection
    logger.info(`Database: ${databaseName} on ${host}`)
    logger.info(APPLY ? "APPLY mode: writing changes" : "DRY RUN: no writes")

    for (const [name, fields] of Object.entries(OLD_ELO_FIELDS)) {
      const collection = db.connection.collection(name)
      logger.info(`${name}: ${await collection.countDocuments()} documents`)
      for (const field of fields) {
        const count = await collection.countDocuments({
          [field]: { $exists: true }
        })
        logger.info(`  ${field}: found in ${count}`)
      }
      if (APPLY) {
        const result = await collection.updateMany(
          { $or: fields.map((field) => ({ [field]: { $exists: true } })) },
          { $unset: Object.fromEntries(fields.map((field) => [field, ""])) }
        )
        logger.info(`  documents cleaned: ${result.modifiedCount}`)
      }
    }

    const users = db.connection.collection("usermetadatas")
    const indexNames = (await users.indexes()).map((index) => index.name)
    for (const name of OLD_ELO_INDEXES) {
      const exists = indexNames.includes(name)
      logger.info(`index ${name}: ${exists ? "found" : "not there"}`)
      if (APPLY && exists) {
        await users.dropIndex(name)
        logger.info(`index ${name}: removed`)
      }
    }

    await db.disconnect()
    logger.info("Database connection closed")
  } catch (e) {
    logger.error("Error while removing the old Elo:", e)
    process.exit(1)
  }
}

main()
