import {
  getCasualPickCharges,
  getCroagunkTradeOffer,
  SEASON_CASUAL_PICK_INTERVAL_MS,
  SEASON_CROAGUNK_OFFERS,
  SEASON_CROAGUNK_TRADE_INTERVAL_MS,
  SEASON_EMOTE_BUNDLE_SIZE,
  type SeasonCroagunkTradeItem
} from "../config/game/season"
import UserMetadata from "../models/mongo-models/user-metadata"
import type {
  ICroagunkTrade,
  IUserMetadataLean
} from "../types/interfaces/UserMetadata"
import { pickNRandomIn, pickRandomIn } from "../utils/random"
import {
  buyCroagunkEmotes,
  getMissingEmotesOfUnlockedPokemons,
  ownsAnyEmote
} from "./season-shop"

const MAX_ATTEMPTS = 3

const PROFILE_FIELD_BY_ITEM: Record<SeasonCroagunkTradeItem, string | null> = {
  "shiny-ticket": "shinyTickets",
  booster: "booster",
  "casual-pick": null,
  "emote-bundle": null
}

function createTrade(
  user: IUserMetadataLean,
  now: number
): ICroagunkTrade {
  const missingEmotes = getMissingEmotesOfUnlockedPokemons(user)
  const canFillBundle = missingEmotes.length >= SEASON_EMOTE_BUNDLE_SIZE
  const offer = pickRandomIn(
    SEASON_CROAGUNK_OFFERS.filter(
      (offer) =>
        offer.id !== user.croagunkTrade?.offerId &&
        (offer.item !== "emote-bundle" || canFillBundle)
    )
  )
  return {
    offerId: offer.id,
    chosenAt: now,
    expiresAt: now + SEASON_CROAGUNK_TRADE_INTERVAL_MS,
    ...(offer.item === "emote-bundle"
      ? { emotes: pickNRandomIn(missingEmotes, SEASON_EMOTE_BUNDLE_SIZE) }
      : {})
  }
}

// an unbought bundle holding an emote the player found since is drawn again
function isBundleOutdated(user: IUserMetadataLean) {
  const trade = user.croagunkTrade
  return (
    trade?.emotes != null &&
    trade.purchasedAt == null &&
    ownsAnyEmote(user, trade.emotes)
  )
}

export async function getOrCreateCroagunkTrade(
  uid: string,
  now = Date.now()
) {
  const user = await UserMetadata.findOne({ uid }).lean<IUserMetadataLean>()
  if (!user) return null
  const trade = user.croagunkTrade
  const currentOffer = getCroagunkTradeOffer(trade?.offerId)
  const isOutdated = isBundleOutdated(user)
  if (trade && currentOffer && trade.expiresAt > now && !isOutdated) {
    return UserMetadata.findOne({ uid })
  }

  const next = createTrade(user, now)
  if (isOutdated) {
    await UserMetadata.updateOne(
      {
        uid,
        "croagunkTrade.chosenAt": trade!.chosenAt,
        "croagunkTrade.purchasedAt": { $exists: false }
      },
      { $set: { croagunkTrade: next } }
    )
    return UserMetadata.findOne({ uid })
  }
  const updatedUser = await UserMetadata.findOneAndUpdate(
    {
      uid,
      $or: [
        { "croagunkTrade.expiresAt": { $lte: now } },
        {
          "croagunkTrade.offerId": {
            $nin: SEASON_CROAGUNK_OFFERS.map((offer) => offer.id)
          }
        }
      ]
    },
    { $set: { croagunkTrade: next } },
    { returnDocument: "after" }
  )
  if (updatedUser) return updatedUser

  // the trade was missing or rotated by a concurrent request
  const fallback = await UserMetadata.findOneAndUpdate(
    { uid, croagunkTrade: null },
    { $set: { croagunkTrade: next } },
    { returnDocument: "after" }
  )
  return fallback ?? UserMetadata.findOne({ uid })
}

export async function buyCroagunkTrade(uid: string, now = Date.now()) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const user = await UserMetadata.findOne({ uid }).lean<IUserMetadataLean>()
    if (!user) return null
    const trade = user.croagunkTrade
    if (!trade || trade.expiresAt <= now) {
      await getOrCreateCroagunkTrade(uid, now)
      continue
    }
    if (trade.purchasedAt !== undefined && trade.purchasedAt !== null) {
      return null
    }

    const offer = getCroagunkTradeOffer(trade.offerId)
    if (!offer) {
      await getOrCreateCroagunkTrade(uid, now)
      continue
    }
    if ((user.seasonTickets ?? 0) < offer.price) return null
    if (offer.item === "emote-bundle") {
      // nothing is charged: the player gets a fresh deal to look at instead
      if (isBundleOutdated(user)) return getOrCreateCroagunkTrade(uid, now)
      return buyCroagunkEmotes(
        uid,
        offer.price,
        now + SEASON_CROAGUNK_TRADE_INTERVAL_MS
      )
    }

    const isCasualPick = offer.item === "casual-pick"
    const profileField = PROFILE_FIELD_BY_ITEM[offer.item]
    const filter: Record<string, unknown> = {
      uid,
      "croagunkTrade.offerId": trade.offerId,
      "croagunkTrade.purchasedAt": { $exists: false },
      "croagunkTrade.expiresAt": { $gt: now },
      seasonTickets: { $gte: offer.price }
    }
    const sets: Record<string, unknown> = {
      "croagunkTrade.purchasedAt": now,
      "croagunkTrade.expiresAt": now + SEASON_CROAGUNK_TRADE_INTERVAL_MS
    }
    if (isCasualPick) {
      filter["casualPick.charges"] = user.casualPick?.charges ?? null
      filter["casualPick.chargeWindow"] = user.casualPick?.chargeWindow ?? null
      sets["casualPick.charges"] =
        getCasualPickCharges(user.casualPick, now) + offer.amount
      sets["casualPick.chargeWindow"] = Math.floor(
        now / SEASON_CASUAL_PICK_INTERVAL_MS
      )
    }

    const updatedUser = await UserMetadata.findOneAndUpdate(
      filter,
      {
        $inc: {
          seasonTickets: -offer.price,
          ...(profileField ? { [profileField]: offer.amount } : {})
        },
        $set: sets
      },
      { returnDocument: "after" }
    )
    if (updatedUser) return updatedUser
  }
  return null
}
