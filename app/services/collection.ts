import { getSeasonPortrait } from "../config/game/season"
import { CollectionUtils } from "../core/collection"
import UserMetadata from "../models/mongo-models/user-metadata"
import { getAvailableEmotions } from "../models/precomputed/precomputed-emotions"
import { Emotion } from "../types"
import { PkmByIndex, PkmIndex } from "../types/enum/Pokemon"
import type {
  IPokemonCollectionItemMongo,
  IUserMetadataLean,
  IUserMetadataMongo
} from "../types/interfaces/UserMetadata"

export type CollectionMutationResult = {
  userDoc: IUserMetadataMongo
}

const UNLOCK_ALL_COLLECTION = process.env.UNLOCK_ALL_COLLECTION === "true"

/**
 * Returns the user's collection item for an index, creating a fully-unlocked one
 * on demand when UNLOCK_ALL_COLLECTION is enabled and the player has no entry yet.
 * This lets write paths (equip / buy) succeed for Pokemon the player never owned,
 * persisting only the single Pokemon they interact with (no bulk DB migration).
 */
function ensureUnlockedCollectionItem(
  mongoUser: IUserMetadataMongo,
  index: string
): IPokemonCollectionItemMongo | undefined {
  let item = mongoUser.pokemonCollection.get(index)
  if (!item && UNLOCK_ALL_COLLECTION && PkmByIndex.hasOwnProperty(index)) {
    item = {
      id: index,
      unlocked: CollectionUtils.getEmotionMask(
        getAvailableEmotions(index, false),
        getAvailableEmotions(index, true)
      ),
      dust: 0,
      selectedEmotion: Emotion.NORMAL,
      selectedShiny: false,
      played: 0
    }
    mongoUser.pokemonCollection.set(index, item)
  }
  return item
}

export async function loadPokemonPlayCounts(
  uid: string
): Promise<Map<string, number>> {
  const user = await UserMetadata.findOne(
    { uid },
    "pokemonCollection"
  ).lean<IUserMetadataLean>()
  return new Map(
    Object.entries(user?.pokemonCollection ?? {}).map(([index, item]) => [
      index,
      item.played ?? 0
    ])
  )
}

export async function countPokemonsPlayed(
  uid: string,
  indexesPlayed: string[],
  playCountsBefore: Map<string, number>
) {
  const gamesToAdd: Record<string, number> = {}
  const newItems: Record<string, IPokemonCollectionItemMongo> = {}
  indexesPlayed.forEach((index) => {
    const path = `pokemonCollection.${index}`
    if (playCountsBefore.has(index)) {
      gamesToAdd[`${path}.played`] = (gamesToAdd[`${path}.played`] ?? 0) + 1
    } else {
      newItems[path] = {
        dust: 0,
        id: index,
        unlocked: Buffer.alloc(5, 0),
        selectedEmotion: null,
        selectedShiny: false,
        played: (newItems[path]?.played ?? 0) + 1
      }
    }
  })
  await UserMetadata.updateOne({ uid }, { $inc: gamesToAdd, $set: newItems })
}

export async function changeSelectedEmotionForUser(
  uid: string,
  index: string,
  emotion: Emotion | null,
  shiny: boolean
): Promise<CollectionMutationResult | null> {
  const mongoUser = await UserMetadata.findOne({ uid })
  if (!mongoUser) return null

  const mongoItem = ensureUnlockedCollectionItem(mongoUser, index)
  if (!mongoItem) return null

  if (
    emotion === mongoItem.selectedEmotion &&
    shiny === mongoItem.selectedShiny &&
    !mongoItem.selectedSeasonPortrait
  ) {
    return { userDoc: mongoUser }
  }

  if (
    emotion !== null &&
    !CollectionUtils.hasUnlocked(mongoItem.unlocked, emotion, shiny)
  ) {
    return null
  }

  mongoItem.selectedEmotion = emotion
  mongoItem.selectedShiny = shiny
  mongoItem.selectedSeasonPortrait = null
  await mongoUser.save()

  return { userDoc: mongoUser }
}

export async function changeSelectedSeasonPortraitForUser(
  uid: string,
  portraitId: string
): Promise<CollectionMutationResult | null> {
  const portrait = getSeasonPortrait(portraitId)
  if (!portrait) return null
  const mongoUser = await UserMetadata.findOne({ uid })
  if (!mongoUser || !mongoUser.seasonPortraits?.includes(portraitId)) {
    return null
  }

  const index = PkmIndex[portrait.pokemon]
  // a season portrait is owned on its own, so its Pokemon may have no
  // collection entry yet
  let mongoItem = mongoUser.pokemonCollection.get(index)
  if (!mongoItem) {
    mongoItem = {
      id: index,
      unlocked: CollectionUtils.getEmotionMask([], []),
      dust: 0,
      selectedEmotion: null,
      selectedShiny: false,
      played: 0
    }
    mongoUser.pokemonCollection.set(index, mongoItem)
    mongoItem = mongoUser.pokemonCollection.get(index)!
  }
  if (mongoItem.selectedSeasonPortrait === portraitId) {
    return { userDoc: mongoUser }
  }

  mongoItem.selectedEmotion = null
  mongoItem.selectedShiny = false
  mongoItem.selectedSeasonPortrait = portraitId
  await mongoUser.save()

  return { userDoc: mongoUser }
}

export async function resetSelectedEmotionsForUser(
  uid: string
): Promise<CollectionMutationResult | null> {
  const mongoUser = await UserMetadata.findOne({ uid })
  if (!mongoUser) return null
  const resets: Record<string, unknown> = {}
  mongoUser.pokemonCollection.forEach((item, index) => {
    if (
      item.selectedEmotion === null &&
      !item.selectedShiny &&
      !item.selectedSeasonPortrait
    ) {
      return
    }
    resets[`pokemonCollection.${index}.selectedEmotion`] = null
    resets[`pokemonCollection.${index}.selectedShiny`] = false
    resets[`pokemonCollection.${index}.selectedSeasonPortrait`] = null
  })
  if (Object.keys(resets).length === 0) return { userDoc: mongoUser }
  const userDoc = await UserMetadata.findOneAndUpdate(
    { uid },
    { $set: resets },
    { returnDocument: "after" }
  )
  return userDoc ? { userDoc } : null
}
