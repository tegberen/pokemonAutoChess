import { readFile } from "node:fs/promises"
import { monitor } from "@colyseus/monitor"
import {
  defineRoom,
  defineServer,
  matchMaker,
  RedisDriver,
  RedisPresence,
  type ServerOptions
} from "colyseus"
import { WebSocketTransport } from "@colyseus/ws-transport"
import cors from "cors"
import express, { type ErrorRequestHandler } from "express"
import basicAuth from "express-basic-auth"
import admin from "firebase-admin"
import type { UserRecord } from "firebase-admin/auth"
import helmet from "helmet"
import { marked } from "marked"
import { connect } from "mongoose"
import path from "path"
import pkg from "../package.json"
import {
  MAX_CONCURRENT_PLAYERS_ON_SERVER,
  SynergyTiersThresholds,
  USERNAME_REGEXP
} from "./config"
import { initTilemap } from "./core/design"
import { GameRecord } from "./models/colyseus-models/game-record"
import { GameMode } from "./types/enum/Game"
import { fetchChampionBotChoices } from "./models/mongo-models/champion-run"
import chatV2 from "./models/mongo-models/chat-v2"
import DetailledStatistic, {
  type IDetailledStatistic
} from "./models/mongo-models/detailled-statistic-v2"
import TitleStatistic from "./models/mongo-models/title-statistic"
import UserMetadata, {
  toUserMetadataJSON
} from "./models/mongo-models/user-metadata"
import { PRECOMPUTED_POKEMONS_PER_TYPE } from "./models/precomputed/precomputed-types"
import AfterGameRoom from "./rooms/after-game-room"
import CustomLobbyRoom from "./rooms/custom-lobby-room"
import GameRoom from "./rooms/game-room"
import PreparationRoom from "./rooms/preparation-room"
import {
  buyCroagunkTrade,
  getOrCreateCroagunkTrade
} from "./services/croagunk"
import {
  claimSeasonSteps,
  claimSeasonWonderPickGift,
  recordSeasonLogin
} from "./services/season"
import {
  buySeasonOffer,
  claimSpindaGuest,
  getOrCreateCasualPick,
  getOrCreateWonderPickDraw,
  openSeasonBooster,
  pickCasualPick,
  pickWonderPick,
  rerollCasualPick,
  rerollWonderPickDraw,
  sendPartyInvitation
} from "./services/season-shop"
import {
  claimCommunityGoal,
  getCommunityGoalStatus
} from "./services/community-goal"
import { tasteSpindaDish } from "./services/spinda-cafe"
import {
  addBotToDatabase,
  approveBot,
  deleteBotFromDatabase,
  fetchBot,
  fetchBotsList,
  setBotElo,
  setBotTesting
} from "./services/bots"
import {
  changeSelectedEmotionForUser,
  changeSelectedSeasonPortraitForUser,
  resetSelectedEmotionsForUser
} from "./services/collection"
import { getLeaderboard } from "./services/leaderboard"
import {
  computeSynergyAverages,
  getDendrogram,
  getGameActivity,
  getMetadata,
  getMetaItems,
  getMetaPokemons,
  getMetaRegions,
  getMetaV2,
  getPokemonItemsReport,
  getPokemonReport,
  getSynergyReport,
  getWishItemReport,
  getWishReport
} from "./services/meta"
import { getCachedSpriteGapData } from "./services/sprite-gap-scanner"
import {
  addTwitchBlacklistEntry,
  completeTwitchAccountVerification,
  getTwitchStreamsPayload,
  listTwitchBlacklist,
  removeTwitchBlacklistEntry,
  startTwitchAccountVerification,
  unlinkTwitchAccount
} from "./services/twitch"
import { type ISuggestionUser, Role } from "./types"
import { DungeonPMDO } from "./types/enum/Dungeon"
import { Emotion } from "./types/enum/Emotion"
import { Item, UnholdableItemsToSaveForStats } from "./types/enum/Item"
import { Pkm, PkmIndex } from "./types/enum/Pokemon"
import type {
  IRecentVictory,
  IVictoryWinner
} from "./types/interfaces/RecentVictory"
import { logger } from "./utils/logger"
import { hasModeratorRights } from "./utils/roles"

const clientSrc = __dirname.includes("server")
  ? path.join(__dirname, "..", "..", "client")
  : path.join(__dirname, "public", "dist", "client")
const viewsSrc = path.join(clientSrc, "index.html")
const isDevelopment = process.env.MODE === "dev"

// every game mode is eligible: community servers run mostly Double Up and
// custom rooms, and only games past MinStageForGameToCount are recorded at all
const NEWSPAPER_RECORDS_SCANNED = 30
// the number of cards the Gazette shows: the panel renders whatever it is sent
const NEWSPAPER_VICTORIES_RETURNED = 4
const DAILY_DUEL_RESULTS_WINDOW = 2 * 24 * 60 * 60 * 1000
const DAILY_DUEL_RESULTS_RETURNED = 6
// legacy records predate gameId and can only be paired back up by their mode,
// player count and the near-identical time at which they were written
const SAME_MATCH_TIME_WINDOW = 30_000

function isSameMatch(a: IDetailledStatistic, b: IDetailledStatistic): boolean {
  if (a.gameId && b.gameId) return a.gameId === b.gameId
  return (
    a.gameMode === b.gameMode &&
    a.nbplayers === b.nbplayers &&
    Math.abs(a.time - b.time) < SAME_MATCH_TIME_WINDOW
  )
}

function toVictoryWinner(record: IDetailledStatistic): IVictoryWinner {
  return {
    playerId: record.playerId,
    playerName: record.name,
    playerAvatar: record.avatar,
    game: new GameRecord(
      record.time,
      record.rank,
      record.pokemons,
      record.gameMode,
      record.unholdableItems,
      record.whimsy,
      record.blessings,
      record.specialGameRule,
      record.dailyDuel,
      record.tournament,
      record.rainbowFinale
    )
  }
}

const setCacheControl = (res: any, maxAge: number = 86400) => {
  if (!isDevelopment) {
    res.set("Cache-Control", `max-age=${maxAge}`)
  } else {
    res.set("Cache-Control", "no-cache")
  }
}

const legalPageStyle = `
      :root {
        color-scheme: light;
      }
      body {
        margin: 0;
        font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
        background: #f7f7f7;
        color: #1b1b1b;
      }
      main {
        box-sizing: border-box;
        max-width: 900px;
        margin: 0 auto;
        padding: 24px 16px 48px;
        background: #fff;
        min-height: 100vh;
      }
      h1,
      h2,
      h3 {
        line-height: 1.25;
      }
      p,
      li {
        line-height: 1.6;
      }
`

async function renderLegalPage(
  res: express.Response,
  markdownFile: string,
  pageTitle: string,
  unavailableMessage: string
) {
  try {
    const markdown = await readFile(
      path.resolve(process.cwd(), markdownFile),
      "utf8"
    )
    const html = await marked.parse(markdown)

    res.type("html").send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${pageTitle} | Pokemon Auto Chess</title>
    <style>${legalPageStyle}</style>
  </head>
  <body>
    <main>
      ${html}
    </main>
  </body>
</html>`)
  } catch (error) {
    logger.error(`Failed to load ${markdownFile}`, error)
    res.status(500).send(unavailableMessage)
  }
}

/**
 * Import your Room files
 */

let gameOptions: ServerOptions = {}

if (process.env.NODE_APP_INSTANCE) {
  const processNumber = Number(process.env.NODE_APP_INSTANCE || "0")
  const port = (Number(process.env.PORT) || 2569) + processNumber
  gameOptions = {
    presence: new RedisPresence(process.env.REDIS_URI),
    driver: new RedisDriver(process.env.REDIS_URI),
    publicAddress: `${port}.${process.env.SERVER_NAME}`,
    selectProcessIdToCreateRoom: async function (
      roomName: string,
      clientOptions: any
    ) {
      if (roomName === "lobby") {
        const lobbies = await matchMaker.query({ name: "lobby" })
        if (lobbies.length !== 0) {
          throw "Attempt to create one lobby"
        }
      }
      const stats = await matchMaker.stats.fetchAll()
      stats.sort((p1, p2) =>
        p1.roomCount !== p2.roomCount
          ? p1.roomCount - p2.roomCount
          : p1.ccu - p2.ccu
      )
      if (stats.length === 0) {
        throw "No process available"
      } else {
        return stats[0]?.processId
      }
    }
  }
  gameOptions.presence?.setMaxListeners(100) // extend max listeners to avoid memory leak warning
}

/*if (process.env.MODE === "dev") {
  gameOptions.devMode = true
}*/

export const server = defineServer({
  ...gameOptions,

  /* uWebSockets turned out to be unstable in production, so we are using the default transport
  2025-06-29T16:50:08: Error: Invalid access of closed uWS.WebSocket/SSLWebSocket.
  
  initializeTransport: function () {
    return new uWebSocketsTransport({
      compression: uWebSockets.SHARED_COMPRESSOR,
      idleTimeout: 0, // disable idle timeout
    })
  },*/

  /* the default transport wraps `ws`, which ships with perMessageDeflate off,
     so state patches went out uncompressed once the uWebSockets rollback above
     took SHARED_COMPRESSOR with it. This has to be a `transport` instance, not
     the `initializeTransport` hook above: that hook is only read when listen()
     is handed a plain config object, and defineServer() here returns a Server.
     No-context-takeover drops the retained sliding window per connection, which
     is the memory cost that makes `ws` default this off */
  transport: new WebSocketTransport({
    // a saved Test Lab setup is far over the default 4 KB per message
    maxPayload: process.env.MODE === "dev" ? 1024 * 1024 : undefined,
    perMessageDeflate: {
      threshold: 1024,
      concurrencyLimit: 10,
      clientNoContextTakeover: true,
      serverNoContextTakeover: true,
      zlibDeflateOptions: { level: 3, memLevel: 7 }
    }
  }),

  rooms: {
    "after-game": defineRoom(AfterGameRoom),
    lobby: defineRoom(CustomLobbyRoom),
    preparation: defineRoom(PreparationRoom).enableRealtimeListing(),
    game: defineRoom(GameRoom).enableRealtimeListing()
  },

  express: (app) => {
    /**
     * Bind your custom express routes here:
     * Read more: https://expressjs.com/en/starter/basic-routing.html
     */

    app.use(
      helmet({
        crossOriginOpenerPolicy: false, // required for firebase auth
        contentSecurityPolicy: {
          directives: {
            defaultSrc: [
              "'self'",
              "https://*.pokemon-auto-chess.com",
              "wss://*.pokemon-auto-chess.com",
              "https://*.firebaseapp.com",
              "https://apis.google.com",
              "https://*.googleapis.com",
              "https://*.doubleclick.net", // google ads, required for youtube embedded
              "https://*.githubusercontent.com",
              "http://raw.githubusercontent.com",
              "https://api.github.com",
              "https://*.youtube.com",
              "https://pokemon.darkatek7.com",
              "https://eternara.site",
              "https://www.penumbra-autochess.com",
              "https://pokechess.com.br",
              "https://uruwhy.online",
              "https://koala-pac.com",
              "https://pokev9.52kx.net",
              "https://john-auto-chess.com",
              "wss://john-auto-chess.com",
              "https://www.john-auto-chess.com",
              "wss://www.john-auto-chess.com",
              "https://pokemon-auto-spire.com",
              "https://www.pokemon-auto-legacy.com"
            ],
            scriptSrc: [
              "'self'",
              "'unsafe-inline'",
              "'unsafe-eval'",
              "https://apis.google.com",
              "https://*.googleapis.com",
              "https://*.doubleclick.net" // google ads, required for youtube embedded
            ],
            imgSrc: [
              "'self'",
              "data:",
              "blob:",
              "https://www.gstatic.com",
              "http://raw.githubusercontent.com",
              "https://static-cdn.jtvnw.net"
            ]
          }
        }
      })
    )

    app.use(((err, req, res, next) => {
      res.status(err.status).json(err)
    }) as ErrorRequestHandler)

    app.use(cors())
    app.use(express.json())
    app.use(express.static(clientSrc))

    app.get("/", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/auth", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/lobby", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/preparation", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/game", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/after", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/bot-builder", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/bot-admin", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/sprite-viewer", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/map-viewer", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/gameboy", (req, res) => {
      res.sendFile(viewsSrc)
    })

    app.get("/translations", (req, res) => {
      res.sendFile(viewsSrc)
    })

    if (process.env.MODE === "dev") {
      app.get("/test-lab", (req, res) => {
        res.sendFile(viewsSrc)
      })
    }

    app.get("/privacy-policy", async (req, res) => {
      await renderLegalPage(
        res,
        "policy.md",
        "Privacy Policy",
        "Privacy policy is temporarily unavailable"
      )
    })

    app.get("/policy", (req, res) => {
      res.redirect(301, "/privacy-policy")
    })

    app.get("/terms-of-service", async (req, res) => {
      await renderLegalPage(
        res,
        "terms-of-service.md",
        "Terms of Service",
        "Terms of service are temporarily unavailable"
      )
    })

    app.get("/terms", (req, res) => {
      res.redirect(301, "/terms-of-service")
    })

    app.get("/pokemons", (req, res) => {
      res.send(Pkm)
    })

    app.get("/pokemons-index", (req, res) => {
      res.send(PkmIndex)
    })

    app.get("/types", (req, res) => {
      res.send(PRECOMPUTED_POKEMONS_PER_TYPE)
    })

    app.get("/items", (req, res) => {
      res.send(Item)
    })

    app.get("/unholdable-items", (req, res) => {
      res.send(UnholdableItemsToSaveForStats)
    })

    app.get("/types-trigger", (req, res) => {
      res.send(SynergyTiersThresholds)
    })

    app.get("/titles", async (req, res) => {
      res.send(await TitleStatistic.find().sort({ name: 1 }).exec()) // Ensure a consistent order by sorting on a unique field
    })

    app.get("/meta/metadata", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getMetadata())
    })

    app.get("/meta/items", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getMetaItems())
    })

    app.get("/meta/pokemons", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getMetaPokemons())
    })

    app.get("/meta/regions", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getMetaRegions())
    })

    app.get("/meta-v2", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getMetaV2())
    })

    app.get("/meta/game-activity", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getGameActivity())
    })

    app.get("/dendrogram", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getDendrogram())
    })

    app.get("/sprite-gap-scanner", async (req, res) => {
      // Set Cache-Control header for 24 hours (86400 seconds)
      setCacheControl(res, 86400)
      res.send(getCachedSpriteGapData())
    })

    app.get("/meta/types", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const user = await UserMetadata.findOne({ uid: userAuth.uid })
      if (!user || user.role !== Role.ADMIN) {
        res.status(403).send("Unauthorized")
        return
      }

      res.send(computeSynergyAverages())
    })

    app.get("/meta/wishes", async (req, res) => {
      setCacheControl(res, 86400)
      res.send(getWishReport())
    })

    app.get("/meta/synergies", async (req, res) => {
      setCacheControl(res, 86400)
      res.send(getSynergyReport())
    })

    app.get("/meta/wish-pokemons", async (req, res) => {
      setCacheControl(res, 86400)
      res.send(getPokemonReport())
    })

    app.get("/meta/wish-items", async (req, res) => {
      setCacheControl(res, 86400)
      res.send(getWishItemReport())
    })

    app.get("/meta/pokemon-items", async (req, res) => {
      setCacheControl(res, 86400)
      res.send(getPokemonItemsReport())
    })

    app.get("/tilemap/:map", async (req, res) => {
      try {
        if (
          !req.params.map ||
          !Object.values(DungeonPMDO).includes(req.params.map as DungeonPMDO)
        ) {
          return res.status(400).send({ error: "Invalid map parameter" })
        }
        const tilemap = initTilemap(req.params.map as DungeonPMDO)
        res.send(tilemap)
      } catch (error) {
        logger.error("Error generating tilemap", { error, map: req.params.map })
        res.status(500).send({ error: "Error generating tilemap" })
      }
    })

    app.get("/leaderboards", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      res.send(getLeaderboard())
    })

    app.get("/leaderboards/bots", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      res.send(getLeaderboard()?.botLeaderboard)
    })

    app.get("/leaderboards/level", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      res.send(getLeaderboard()?.levelLeaderboard)
    })

    app.get("/leaderboards/event", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      res.send(getLeaderboard()?.eventLeaderboard)
    })

    app.get("/leaderboards/event-duo", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      res.send(getLeaderboard()?.duoEventLeaderboard)
    })

    app.get("/daily-duel-results", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      try {
        const stats = await DetailledStatistic.find(
          {
            dailyDuel: true,
            rank: { $lte: 3 },
            time: { $gte: Date.now() - DAILY_DUEL_RESULTS_WINDOW }
          },
          "playerId gameId name avatar pokemons time rank nbplayers " +
            "gameMode whimsy unholdableItems blessings",
          { limit: DAILY_DUEL_RESULTS_RETURNED, sort: { time: -1 } }
        )
        const results: IRecentVictory[] = stats.map((record) => ({
          winners: [toVictoryWinner(record)]
        }))
        return res.status(200).json(results)
      } catch (error) {
        logger.error("Error fetching daily duel results", error)
        return res
          .status(500)
          .json({ error: "Error fetching daily duel results" })
      }
    })

    app.get("/twitch/streams", async (req, res) => {
      setCacheControl(res, 120)
      res.send(getTwitchStreamsPayload())
    })

    app.post("/twitch/verify/start", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return

      try {
        const payload = await startTwitchAccountVerification(userAuth.uid)
        res.status(200).json(payload)
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error"
        logger.error("Error starting Twitch verification", { error: message })
        if (
          message.includes("not configured") ||
          message.includes("REDIRECT") ||
          message.includes("STATE_SECRET")
        ) {
          res.status(503).json({ error: message })
          return
        }
        res.status(400).json({ error: message })
      }
    })

    app.get("/auth/twitch/callback", async (req, res) => {
      const state = req.query.state?.toString()
      const code = req.query.code?.toString()
      const successRedirect =
        process.env.TWITCH_VERIFY_SUCCESS_REDIRECT || "/auth"
      const errorRedirect = process.env.TWITCH_VERIFY_ERROR_REDIRECT || "/auth"

      if (!state || !code) {
        return res.redirect(`${errorRedirect}?twitchVerify=missing_params`)
      }

      try {
        await completeTwitchAccountVerification(code, state)
        return res.redirect(`${successRedirect}?twitchVerify=success`)
      } catch (error) {
        const message =
          error instanceof Error
            ? encodeURIComponent(error.message)
            : "verification_failed"
        logger.error("Error completing Twitch verification", { error: message })
        return res.redirect(`${errorRedirect}?twitchVerify=${message}`)
      }
    })

    app.post("/twitch/verify/unlink", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return

      try {
        await unlinkTwitchAccount(userAuth.uid)
        res.status(200).send()
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error"
        if (message === "User not found") {
          res.status(404).json({ error: message })
          return
        }
        logger.error("Error unlinking Twitch verification", { error: message })
        res.status(500).json({ error: "Error unlinking Twitch account" })
      }
    })

    app.get("/game-history/:playerUid", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      const { playerUid } = req.params
      const { page = 1, gameMode } = req.query
      const limit = 10
      const skip = (Number(page) - 1) * limit
      const params: any = { playerId: playerUid }
      if (gameMode) {
        params.gameMode = gameMode
      }

      const stats = await DetailledStatistic.find(
        params,
        "pokemons time rank gameMode whimsy specialGameRule dailyDuel " +
          "tournament rainbowFinale unholdableItems blessings " +
          "doubleUpGiftsSent doubleUpGiftsReceived",
        { limit: limit, skip: skip, sort: { time: -1 } }
      )
      if (stats) {
        const records = stats.map(
          (record) =>
            new GameRecord(
              record.time,
              record.rank,
              record.pokemons,
              record.gameMode,
              record.unholdableItems,
              record.whimsy,
              record.blessings,
              record.specialGameRule,
              record.dailyDuel,
              record.tournament,
              record.rainbowFinale,
              record.doubleUpGiftsSent,
              record.doubleUpGiftsReceived
            )
        )

        // Return the records as the response
        return res.status(200).json(records)
      }

      // If no records found, return an empty array
      return res.status(200).json([])
    })

    app.get("/recent-victories", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }

      try {
        const stats = await DetailledStatistic.find(
          /* Every guide run ends at rank 1 by design, so without this the
             Gazette would be nothing but lessons. The record still exists;
             it is the player's own history that wants it, not the front page. */
          { rank: 1, gameMode: { $ne: GameMode.GUIDE } },
          "playerId gameId name avatar pokemons time rank nbplayers " +
            "gameMode whimsy unholdableItems blessings",
          { limit: NEWSPAPER_RECORDS_SCANNED, sort: { time: -1 } }
        )

        // records come newest first, so the winners crowned by one match are
        // adjacent and can be gathered into a single story
        const matches: IDetailledStatistic[][] = []
        for (const record of stats) {
          const currentMatch = matches[matches.length - 1]
          if (currentMatch && isSameMatch(currentMatch[0], record)) {
            currentMatch.push(record)
          } else {
            matches.push([record])
          }
        }

        const victories: IRecentVictory[] = []
        const used = new Set<number>()
        const featuredPlayers = new Set<string>()
        const take = (index: number) => {
          used.add(index)
          matches[index].forEach((r) => featuredPlayers.add(r.playerId))
          victories.push({ winners: matches[index].map(toVictoryWinner) })
        }

        // a different player per story keeps the page varied, but filling it
        // matters more: the second pass tops it up when one player won most of
        // the recent games
        matches.forEach((match, index) => {
          if (victories.length >= NEWSPAPER_VICTORIES_RETURNED) return
          if (match.some((r) => featuredPlayers.has(r.playerId))) return
          take(index)
        })
        matches.forEach((_match, index) => {
          if (victories.length >= NEWSPAPER_VICTORIES_RETURNED) return
          if (used.has(index)) return
          take(index)
        })

        return res.status(200).json(victories)
      } catch (error) {
        logger.error("Error fetching recent victories", error)
        return res
          .status(500)
          .json({ error: "Error fetching recent victories" })
      }
    })

    app.get("/chat-history/:playerUid", async (req, res) => {
      if (!isDevelopment) {
        res.set("Cache-Control", "no-cache")
      }
      const { playerUid } = req.params
      const { page = 1 } = req.query
      const limit = 30
      const skip = (Number(page) - 1) * limit
      const messages = await chatV2.find({ authorId: playerUid }, undefined, {
        limit: limit,
        skip: skip,
        sort: { time: -1 }
      })
      return res.status(200).json(messages ?? [])
    })

    app.get("/players", async (req, res) => {
      try {
        const searchTerm = req.query?.name?.toString().trim() || ""
        // Escape regex special chars to prevent injection/ReDoS
        const escapedTerm = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const user = await UserMetadata.findOne({ uid: userAuth.uid })
        const showBanned =
          hasModeratorRights(user?.role)

        const users = await UserMetadata.find(
          {
            displayName: { $regex: `^${escapedTerm}` }, // ^ makes it a prefix match, enabling index use
            ...(showBanned ? {} : { banned: false })
          },
          `uid displayName level avatar${showBanned ? " banned" : ""}`,
          {
            limit: 100,
            sort: { level: -1 },
            collation: { locale: "en", strength: 2 } // must match the index collation
          }
        )

        if (users) {
          const suggestions: Array<ISuggestionUser> = users.map((u) => {
            return {
              id: u.uid,
              name: u.displayName,
              level: u.level,
              avatar: u.avatar,
              banned: u.banned
            }
          })
          res.status(200).json(suggestions)
        }
      } catch (error) {
        logger.error(error)
        res.status(500).json({ error: "Error fetching players" })
      }
    })

    app.get("/bots", async (req, res) => {
      const approved =
        req.query.approved === "true"
          ? true
          : req.query.approved === "false"
            ? false
            : undefined
      const testing = req.query.testing === "true" ? true : undefined
      const botsData = await fetchBotsList(
        approved,
        req.query.pkm?.toString(),
        testing
      )
      res.send(botsData)
    })

    app.get("/bots/:id", async (req, res) => {
      res.send(await fetchBot(req.params.id))
    })

    app.get("/champion-bots", async (req, res) => {
      res.send(await fetchChampionBotChoices())
    })

    const authUser = async (req, res): Promise<UserRecord | null> => {
      let user
      try {
        //get header Authorization
        const authHeader = req.headers.authorization
        if (!authHeader) throw new Error("Unauthorized")
        const token = authHeader.split(" ")[1]
        if (!token) throw new Error("Unauthorized")
        // get user from firebase
        const decodedToken = await admin.auth().verifyIdToken(token)
        user = await admin.auth().getUser(decodedToken.uid)
        if (!user || !user.displayName) throw new Error("Unauthorized")
        return user
      } catch (error) {
        res.status(401).send(error)
        return null
      }
    }

    app.get("/profile", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const mongoUser = await UserMetadata.findOne({ uid: userAuth.uid })
        if (!mongoUser) return res.status(404).send("User not found")
        if (!isDevelopment) {
          res.set("Cache-Control", "no-cache")
        }
        res.send(toUserMetadataJSON(mongoUser))
      } catch (error) {
        logger.error("Error fetching profile", error)
        res.status(500).send("Error fetching profile")
      }
    })

    app.post("/season/login", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await recordSeasonLogin(userAuth.uid)
        if (!userDoc) {
          res.status(404).json({ error: "User not found" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error recording season login", error)
        res.status(500).json({ error: "Error recording season login" })
      }
    })

    app.post("/season/claim-steps", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const steps = req.body?.steps
        if (
          !Array.isArray(steps) ||
          !steps.every((step) => typeof step === "number")
        ) {
          res.status(400).json({ error: "steps must be an array of numbers" })
          return
        }
        const userDoc = await claimSeasonSteps(userAuth.uid, steps)
        if (!userDoc) {
          res.status(409).json({ error: "No claimable steps" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error claiming season steps", error)
        res.status(500).json({ error: "Error claiming season steps" })
      }
    })

    app.post("/season/buy", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await buySeasonOffer(userAuth.uid, req.body?.offerId)
        if (!userDoc) {
          res.status(409).json({ error: "Offer not available" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error buying season offer", error)
        res.status(500).json({ error: "Error buying season offer" })
      }
    })

    app.post("/season/croagunk/open", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await getOrCreateCroagunkTrade(userAuth.uid)
        if (!userDoc) {
          res.status(404).json({ error: "User not found" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error opening Croagunk trade", error)
        res.status(500).json({ error: "Error opening Croagunk trade" })
      }
    })

    app.post("/season/croagunk/buy", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await buyCroagunkTrade(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "Trade not available" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error buying Croagunk trade", error)
        res.status(500).json({ error: "Error buying Croagunk trade" })
      }
    })

    app.post("/season/spinda/taste", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await tasteSpindaDish(
          userAuth.uid,
          req.body?.reaction
        )
        if (!userDoc) {
          res.status(409).json({ error: "No dish to taste" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error tasting Spinda's dish", error)
        res.status(500).json({ error: "Error tasting Spinda's dish" })
      }
    })

    app.post("/season/spinda/guest/claim", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await claimSpindaGuest(userAuth.uid, req.body?.slot)
        if (!userDoc) {
          res.status(409).json({ error: "Nothing to claim" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error claiming Spinda's guest", error)
        res.status(500).json({ error: "Error claiming Spinda's guest" })
      }
    })

    app.get("/season/community", async (req, res) => {
      try {
        res.status(200).json(await getCommunityGoalStatus())
      } catch (error) {
        logger.error("Error reading the community goal", error)
        res.status(500).json({ error: "Error reading the community goal" })
      }
    })

    app.post("/season/community/claim", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await claimCommunityGoal(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "Nothing to claim" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error claiming the community goal", error)
        res.status(500).json({ error: "Error claiming the community goal" })
      }
    })

    app.post("/season/open-booster", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const result = await openSeasonBooster(userAuth.uid)
        if (!result) {
          res.status(409).json({ error: "No boosters available" })
          return
        }
        res.status(200).json({
          cards: result.cards,
          user: toUserMetadataJSON(result.userDoc)
        })
      } catch (error) {
        logger.error("Error opening season booster", error)
        res.status(500).json({ error: "Error opening season booster" })
      }
    })

    app.post("/season/wonder-pick/draw", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await getOrCreateWonderPickDraw(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "No Wonder Pick candidates left" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error drawing Wonder Pick", error)
        res.status(500).json({ error: "Error drawing Wonder Pick" })
      }
    })

    app.post("/season/wonder-pick/reroll", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await rerollWonderPickDraw(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "No reroll available" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error rerolling Wonder Pick", error)
        res.status(500).json({ error: "Error rerolling Wonder Pick" })
      }
    })

    app.post("/season/wonder-pick/pick", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const result = await pickWonderPick(userAuth.uid)
        if (!result) {
          res.status(409).json({ error: "Wonder Pick not available" })
          return
        }
        res.status(200).json({
          picked: result.picked,
          user: toUserMetadataJSON(result.userDoc)
        })
      } catch (error) {
        logger.error("Error picking Wonder Pick", error)
        res.status(500).json({ error: "Error picking Wonder Pick" })
      }
    })

    app.post("/season/casual-pick/draw", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await getOrCreateCasualPick(userAuth.uid)
        if (!userDoc) {
          res.status(404).json({ error: "User not found" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error drawing casual Wonder Pick", error)
        res.status(500).json({ error: "Error drawing casual Wonder Pick" })
      }
    })

    app.post("/season/casual-pick/reroll", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await rerollCasualPick(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "No reroll available" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error rerolling casual Wonder Pick", error)
        res.status(500).json({ error: "Error rerolling casual Wonder Pick" })
      }
    })

    app.post("/season/casual-pick/pick", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const result = await pickCasualPick(userAuth.uid)
        if (!result) {
          res.status(409).json({ error: "No casual Wonder Pick available" })
          return
        }
        res.status(200).json({
          card: result.card,
          user: toUserMetadataJSON(result.userDoc)
        })
      } catch (error) {
        logger.error("Error picking casual Wonder Pick", error)
        res.status(500).json({ error: "Error picking casual Wonder Pick" })
      }
    })

    app.post("/season/party-invitation", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const result = await sendPartyInvitation(
          userAuth.uid,
          req.body?.guest
        )
        if (!result) {
          res.status(409).json({ error: "Invitation not available" })
          return
        }
        res.status(200).json({
          card: result.card,
          user: toUserMetadataJSON(result.userDoc)
        })
      } catch (error) {
        logger.error("Error sending party invitation", error)
        res.status(500).json({ error: "Error sending party invitation" })
      }
    })

    app.post("/season/claim-wonder-pick-gift", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const userDoc = await claimSeasonWonderPickGift(userAuth.uid)
        if (!userDoc) {
          res.status(409).json({ error: "Wonder Pick gift not claimable" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(userDoc) })
      } catch (error) {
        logger.error("Error claiming Wonder Pick gift", error)
        res.status(500).json({ error: "Error claiming Wonder Pick gift" })
      }
    })

    app.post("/collection/reset-selected-emotions", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const result = await resetSelectedEmotionsForUser(userAuth.uid)
        if (!result) {
          res.status(404).json({ error: "User not found" })
          return
        }
        res.status(200).json({ user: toUserMetadataJSON(result.userDoc) })
      } catch (error) {
        logger.error("Error resetting selected emotions", error)
        res.status(500).json({ error: "Error resetting selected emotions" })
      }
    })

    app.post("/collection/change-selected-emotion", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return

        const index = req.body?.index
        const emotion = req.body?.emotion as Emotion | null
        const shiny = req.body?.shiny

        if (!index || typeof index !== "string") {
          res.status(400).json({ error: "index is required" })
          return
        }
        if (emotion !== null && !Object.values(Emotion).includes(emotion)) {
          res.status(400).json({ error: "emotion is invalid" })
          return
        }
        if (typeof shiny !== "boolean") {
          res.status(400).json({ error: "shiny must be a boolean" })
          return
        }

        const result = await changeSelectedEmotionForUser(
          userAuth.uid,
          index,
          emotion,
          shiny
        )

        if (!result) {
          res.status(409).json({ error: "Emotion is not unlocked" })
          return
        }

        res.status(200).json({ user: toUserMetadataJSON(result.userDoc) })
      } catch (error) {
        logger.error("Error changing selected emotion", error)
        res.status(500).json({ error: "Error changing selected emotion" })
      }
    })

    app.post(
      "/collection/change-selected-season-portrait",
      async (req, res) => {
        try {
          const userAuth = await authUser(req, res)
          if (!userAuth) return

          const portraitId = req.body?.portraitId
          if (!portraitId || typeof portraitId !== "string") {
            res.status(400).json({ error: "portraitId is required" })
            return
          }

          const result = await changeSelectedSeasonPortraitForUser(
            userAuth.uid,
            portraitId
          )
          if (!result) {
            res.status(409).json({ error: "Season portrait is not owned" })
            return
          }

          res.status(200).json({ user: toUserMetadataJSON(result.userDoc) })
        } catch (error) {
          logger.error("Error changing selected season portrait", error)
          res
            .status(500)
            .json({ error: "Error changing selected season portrait" })
        }
      }
    )

    app.post("/bots", async (req, res) => {
      try {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const user = await UserMetadata.findOne({ uid: userAuth.uid })
        if (
          !user ||
          (user.role !== Role.BOT_MANAGER && user.role !== Role.ADMIN)
        ) {
          res.status(403).send("Unauthorized")
          return
        }
        const bot = req.body
        bot.author = user.displayName
        const botAdded = addBotToDatabase(bot)
        res.status(201).send(botAdded)
      } catch (error) {
        logger.error("Error submitting bot", error)
        res.status(500).send("Error submitting bot")
      }
    })

    app.delete("/bots/:id", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const user = await UserMetadata.findOne({ uid: userAuth.uid })
      if (
        !user ||
        (user.role !== Role.BOT_MANAGER && user.role !== Role.ADMIN)
      ) {
        res.status(403).send("Unauthorized")
        return
      }

      try {
        const deleteResult = await deleteBotFromDatabase(req.params.id, user)
        res.status(deleteResult.deletedCount > 0 ? 200 : 404).send()
      } catch (error) {
        logger.error("Error deleting bot", error)
        res.status(500).send("Error deleting bot")
      }
    })

    app.post("/bots/:id/approve", async (req, res) => {
      const userRecord = await authUser(req, res)
      if (!userRecord) return
      const user = await UserMetadata.findOne({ uid: userRecord.uid })
      if (
        !user ||
        (user.role !== Role.BOT_MANAGER && user.role !== Role.ADMIN)
      ) {
        res.status(403).send("Unauthorized")
        return
      }

      try {
        const approved = req.body.approved
        const updateResult = await approveBot(req.params.id, approved, user)
        if (updateResult.modifiedCount === 0) {
          res.status(404).send("Bot not found")
          return
        }
        res.status(200).send()
      } catch (error) {
        logger.error("Error approving bot", error)
        res.status(500).send("Error approving bot")
      }
    })

    app.post("/bots/:id/elo", async (req, res) => {
      const userRecord = await authUser(req, res)
      if (!userRecord) return
      const user = await UserMetadata.findOne({ uid: userRecord.uid })
      if (
        !user ||
        (user.role !== Role.BOT_MANAGER && user.role !== Role.ADMIN)
      ) {
        res.status(403).send("Unauthorized")
        return
      }

      const elo = Number(req.body.elo)
      if (!Number.isInteger(elo) || elo < 0 || elo > 5000) {
        res
          .status(400)
          .send("Strength must be a whole number between 0 and 5000")
        return
      }

      try {
        const updateResult = await setBotElo(req.params.id, elo, user)
        if (updateResult.matchedCount === 0) {
          res.status(404).send("Bot not found")
          return
        }
        res.status(200).send()
      } catch (error) {
        logger.error("Error setting bot elo", error)
        res.status(500).send("Error setting bot strength")
      }
    })

    app.post("/bots/:id/testing", async (req, res) => {
      const userRecord = await authUser(req, res)
      if (!userRecord) return
      const user = await UserMetadata.findOne({ uid: userRecord.uid })
      if (
        !user ||
        (user.role !== Role.BOT_MANAGER && user.role !== Role.ADMIN)
      ) {
        res.status(403).send("Unauthorized")
        return
      }

      try {
        const testing = req.body.testing === true
        const updateResult = await setBotTesting(req.params.id, testing, user)
        if (updateResult.matchedCount === 0) {
          res.status(404).send("Bot not found")
          return
        }
        res.status(200).send()
      } catch (error) {
        logger.error("Error setting bot testing", error)
        res.status(500).send("Error setting bot testing")
      }
    })

    app.get("/moderation/chat-search", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const user = await UserMetadata.findOne({ uid: userAuth.uid })
      if (!user || !hasModeratorRights(user.role)) {
        res.status(403).send("Unauthorized")
        return
      }
      const query = req.query.query?.toString().trim()
      if (!query || query.length < 2) {
        return res
          .status(400)
          .json({ error: "Query must be at least 2 characters" })
      }
      // Escape regex special chars to prevent injection/ReDoS
      const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      try {
        const messages = await chatV2
          .find({ payload: { $regex: escapedQuery } }, undefined, {
            limit: 50,
            sort: { time: -1 }
          })
          .lean()
        res.status(200).json(messages)
      } catch (error) {
        logger.error("Error searching chat messages", error)
        res.status(500).json({ error: "Error searching messages" })
      }
    })

    app.get("/moderation/twitch-blacklist", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const user = await UserMetadata.findOne({ uid: userAuth.uid })
      if (!user || !hasModeratorRights(user.role)) {
        res.status(403).send("Unauthorized")
        return
      }

      try {
        const blacklist = await listTwitchBlacklist()
        res.status(200).json(blacklist)
      } catch (error) {
        logger.error("Error listing twitch blacklist", error)
        res.status(500).json({ error: "Error listing twitch blacklist" })
      }
    })

    app.post("/moderation/twitch-blacklist", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const user = await UserMetadata.findOne({ uid: userAuth.uid })
      if (!user || !hasModeratorRights(user.role)) {
        res.status(403).send("Unauthorized")
        return
      }

      const streamerLogin = req.body?.streamerLogin
      const reason = req.body?.reason

      if (!streamerLogin || typeof streamerLogin !== "string") {
        res.status(400).json({ error: "streamerLogin is required" })
        return
      }

      if (reason !== undefined && typeof reason !== "string") {
        res.status(400).json({ error: "reason must be a string" })
        return
      }

      if (typeof reason === "string" && reason.length > 300) {
        res.status(400).json({ error: "reason is too long" })
        return
      }

      try {
        await addTwitchBlacklistEntry(streamerLogin, user.displayName, reason)
        logger.info(
          `${user.displayName} added twitch blacklist entry for ${streamerLogin}`
        )
        res.status(201).send()
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error"
        if (message === "Streamer is already blacklisted") {
          res.status(409).json({ error: message })
          return
        }
        if (message === "Invalid streamerLogin") {
          res.status(400).json({ error: message })
          return
        }
        logger.error("Error adding twitch blacklist entry", error)
        res.status(500).json({ error: "Error adding twitch blacklist entry" })
      }
    })

    app.delete(
      "/moderation/twitch-blacklist/:streamerLogin",
      async (req, res) => {
        const userAuth = await authUser(req, res)
        if (!userAuth) return
        const user = await UserMetadata.findOne({ uid: userAuth.uid })
        if (
          !user ||
          !hasModeratorRights(user.role)
        ) {
          res.status(403).send("Unauthorized")
          return
        }

        try {
          const wasDeleted = await removeTwitchBlacklistEntry(
            req.params.streamerLogin
          )
          if (!wasDeleted) {
            res.status(404).json({ error: "Streamer is not blacklisted" })
            return
          }
          logger.info(
            `${user.displayName} removed twitch blacklist entry for ${req.params.streamerLogin}`
          )
          res.status(200).send()
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Unknown error"
          if (message === "Invalid streamerLogin") {
            res.status(400).json({ error: message })
            return
          }
          logger.error("Error removing twitch blacklist entry", error)
          res
            .status(500)
            .json({ error: "Error removing twitch blacklist entry" })
        }
      }
    )

    app.post("/moderation/rename-account", async (req, res) => {
      const userAuth = await authUser(req, res)
      if (!userAuth) return
      const caller = await UserMetadata.findOne({ uid: userAuth.uid })
      if (
        !caller ||
        !hasModeratorRights(caller.role)
      ) {
        res.status(403).send("Unauthorized")
        return
      }
      const { uid, newName } = req.body
      if (!uid || typeof uid !== "string") {
        return res.status(400).json({ error: "uid is required" })
      }
      if (!newName || typeof newName !== "string") {
        return res.status(400).json({ error: "newName is required" })
      }
      if (!USERNAME_REGEXP.test(newName)) {
        return res.status(400).json({ error: "Invalid name format" })
      }
      try {
        const target = await UserMetadata.findOne({ uid })
        if (!target) return res.status(404).json({ error: "User not found" })
        target.displayName = newName
        await target.save()
        logger.info(
          `${userAuth.displayName} renamed account ${uid} to ${newName}`
        )
        res.status(200).json({ displayName: newName })
      } catch (error) {
        logger.error("Error renaming account", error)
        res.status(500).json({ error: "Error renaming account" })
      }
    })

    app.get("/status", async (req, res) => {
      const ccu = await matchMaker.stats.getGlobalCCU()
      const version = pkg.version
      res.send({ ccu, maxCcu: MAX_CONCURRENT_PLAYERS_ON_SERVER, version })
    })

    const basicAuthMiddleware = basicAuth({
      // list of users and passwords
      users: {
        admin: process.env.ADMIN_PASSWORD
          ? process.env.ADMIN_PASSWORD
          : "Default Admin Password"
      },
      challenge: true
    })

    app.use("/colyseus", basicAuthMiddleware, monitor())

    /**
     * Use @colyseus/monitor
     * It is recommended to protect this route with a password
     * Read more: https://docs.colyseus.io/tools/monitor/#restrict-access-to-the-panel-using-a-password
     */
    app.use("/colyseus", monitor())
  },

  beforeListen: () => {
    /**
     * Before before gameServer.listen() is called.
     */
    connect(process.env.MONGO_URI!, {
      socketTimeoutMS: 45000
    })
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID!,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
        privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n")
      })
    })
  }
})
