import { MapSchema } from "@colyseus/schema"
import { SEASON_PORTRAITS } from "../../config/game/season"
import { CollectionEmotions, Emotion, type PkmWithCustom } from "../../types"
import { PkmIndex } from "../../types/enum/Pokemon"
import type { IPokemonCollectionItemMongo } from "../../types/interfaces/UserMetadata"

/*
Schema used to expose in a compressed way (binary uint8) the player customizations for each pokemon
*/

// the 7 emotion bits hold a season portrait as this offset plus its place in
// SEASON_PORTRAITS, above the CollectionEmotions indexes
const SEASON_PORTRAIT_CUSTOM_OFFSET = 64

export class PokemonCustoms extends MapSchema<number> {
  constructor(pokemonCollection: Map<string, IPokemonCollectionItemMongo>) {
    super()
    pokemonCollection.forEach((item, index) => {
      const seasonPortraitIndex = SEASON_PORTRAITS.findIndex(
        (portrait) => portrait.id === item.selectedSeasonPortrait
      )
      if (seasonPortraitIndex !== -1) {
        this.set(index, SEASON_PORTRAIT_CUSTOM_OFFSET + seasonPortraitIndex)
        return
      }
      const shiny = item.selectedShiny ? 1 : 0
      let emotionIndex = CollectionEmotions.indexOf(
        item.selectedEmotion ?? Emotion.NORMAL
      )
      if (emotionIndex === -1) emotionIndex = 0
      const custom = (shiny ? 0b10000000 : 0) | emotionIndex
      // most of a collection keeps its default look, which is what a missing
      // entry means: every client would download it for every player
      if (custom !== 0) this.set(index, custom)
    })
  }
}

export function getPkmWithCustom(
  index: string,
  customs?: PokemonCustoms
): PkmWithCustom {
  const custom: number =
    (customs && index in customs
      ? customs[index.toString()]
      : customs && "get" in customs
        ? customs.get(index.toString())
        : 0) ?? 0
  const shiny = custom >= 0b10000000
  const emotionIndex = custom & 0b01111111
  const seasonPortraitId =
    emotionIndex >= SEASON_PORTRAIT_CUSTOM_OFFSET
      ? SEASON_PORTRAITS[emotionIndex - SEASON_PORTRAIT_CUSTOM_OFFSET]?.id
      : undefined
  return {
    name: PkmIndex[index],
    shiny,
    emotion: CollectionEmotions[emotionIndex] ?? Emotion.NORMAL,
    seasonPortraitId
  }
}
