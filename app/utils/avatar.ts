import { getSeasonPortrait, type SeasonPortrait } from "../config/game/season"
import { Emotion, type PkmWithCustom } from "../types"
import { Pkm, PkmByIndex, PkmIndex } from "../types/enum/Pokemon"

const PORTRAITS_FALLBACKS = {
  "0669-0001": "0669",
  "0669-0002": "0669",
  "0669-0003": "0669",
  "0669-0004": "0669",
  "0670-0001": "0670",
  "0670-0002": "0670",
  "0670-0003": "0670",
  "0670-0004": "0670"
}

export function getPortraitSrc(
  index: string,
  shiny?: boolean,
  emotion?: Emotion
) {
  if (index in PORTRAITS_FALLBACKS) index = PORTRAITS_FALLBACKS[index]
  return getAvatarSrc(getAvatarString(index, shiny, emotion))
}

// the portrait a player's collection pick shows: a season portrait replaces
// the emotion
export function getCustomPortraitSrc(
  index: string,
  custom: { shiny?: boolean; emotion?: Emotion; seasonPortraitId?: string }
) {
  return custom.seasonPortraitId
    ? getAvatarSrc(getSeasonPortraitAvatar(custom.seasonPortraitId))
    : getPortraitSrc(index, custom.shiny, custom.emotion)
}

export const SEASON_EMOTE_PREFIX = "season:"

export function getSeasonEmoteMessage(portraitId: string) {
  return `${SEASON_EMOTE_PREFIX}${portraitId}`
}

export function getSeasonEmotePortrait(message: string) {
  if (!message.startsWith(SEASON_EMOTE_PREFIX)) return undefined
  return getSeasonPortrait(message.slice(SEASON_EMOTE_PREFIX.length))
}

// like the regular emotes, a season emote shows the avatar's own Pokemon
export function isSeasonEmoteAllowed(
  portrait: SeasonPortrait,
  ownedPortraitIds: string[] | undefined,
  avatar: string
) {
  return (
    (ownedPortraitIds ?? []).includes(portrait.id) &&
    getPokemonCustomFromAvatar(avatar).name === portrait.pokemon
  )
}

export function getPkmFromPortraitSrc(src: string): PkmWithCustom | null {
  const regex = /\/assets\/portraits\/([\w\/]+)\.png$/
  const match = src.match(regex)
  if (!match) return null
  return getPokemonCustomFromAvatar(match[1])
}

const SEASON_PORTRAIT_AVATAR_PREFIX = "season/"

export function getSeasonPortraitAvatar(portraitId: string) {
  return `${SEASON_PORTRAIT_AVATAR_PREFIX}${portraitId}`
}

function getSeasonPortraitFromAvatar(avatar: string) {
  if (!avatar.startsWith(SEASON_PORTRAIT_AVATAR_PREFIX)) return undefined
  return getSeasonPortrait(avatar.slice(SEASON_PORTRAIT_AVATAR_PREFIX.length))
}

export function getAvatarSrc(avatar: string) {
  const seasonPortrait = getSeasonPortraitFromAvatar(avatar)
  if (seasonPortrait) return `/${seasonPortrait.src}`
  return `/assets/portraits/${avatar.replace(/(\d+)\-/g, "$1/")}.png`
}

export function getAvatarString(
  index?: string,
  shiny?: boolean,
  emotion?: Emotion
): string {
  const defaultIndex = index ?? PkmIndex[Pkm.MAGIKARP]
  const shinyPad = shiny
    ? defaultIndex.length === 4
      ? "/0000/0001"
      : "/0001"
    : ""
  return `${defaultIndex.replace("-", "/")}${shinyPad}/${
    emotion || Emotion.NORMAL
  }`
}

export function getPokemonCustomFromAvatar(avatar: string): PkmWithCustom {
  const seasonPortrait = getSeasonPortraitFromAvatar(avatar)
  if (seasonPortrait) {
    return {
      emotion: Emotion.NORMAL,
      shiny: false,
      name: seasonPortrait.pokemon
    }
  }
  let emotion = Emotion.NORMAL
  let shiny = false
  let index = "0019"

  let noEmotion = avatar
  Object.values(Emotion).forEach((e_) => {
    const e = e_ as Emotion
    if (avatar.includes(e)) {
      noEmotion = avatar.replace(e, "")
      emotion = e
    }
  })
  if (noEmotion.endsWith("/")) {
    noEmotion = noEmotion.slice(0, noEmotion.length - 1)
  }
  if (noEmotion.endsWith("/")) {
    noEmotion = noEmotion.slice(0, noEmotion.length - 1)
  }
  const split = noEmotion.split("/")

  if (noEmotion.includes("/0000/0001")) {
    index = split[0]
    shiny = true
  } else if (split.length === 1) {
    index = split[0]
    shiny = false
  } else {
    if (split.length === 2) {
      index = noEmotion.replace("/", "-")
      shiny = false
    }
    if (split.length === 3) {
      index = `${split[0]}-${split[1]}`
      shiny = split[2] === "0001"
    }
    if (split.length === 4) {
      // ex: Meowstic Female, index 0678/0000/0000/0002
      index = `${split[0]}-${split[1]}-0000-${split[3]}`
      shiny = split[2] === "0001"
    }
  }
  return {
    emotion: emotion,
    shiny: shiny,
    name: PkmByIndex[index]
  }
}
