import i18next from "i18next"
import { Blessings } from "../../../../../config/game/blessings"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import type { IBotListItem } from "../../../../../services/bots"
import type { Blessing } from "../../../../../types/enum/Blessing"
import { Item } from "../../../../../types/enum/Item"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { getAvatarSrc, getPortraitSrc } from "../../../../../utils/avatar"
import { getPresetUnits, type TestLabPreset } from "./test-lab-presets"

export type TestLabResult = {
  name: string
  searchName: string
  icon: string
} & (
  | { kind: "Unit"; pkm: Pkm; synergies: string[] }
  | { kind: "Item"; item: Item }
  | { kind: "Wish"; wish: Blessing }
  | { kind: "Bot"; botId: string }
  | { kind: "Preset"; preset: TestLabPreset }
)

const MAX_RESULTS = 60
const NO_MATCH = 9

// names hold icon tokens and accents, a search does not
const simplify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

const getName = (name: string) => ({ name, searchName: simplify(name) })

const translate = (key: string) => i18next.t(key as never) as string

export function getSearchableContent(): TestLabResult[] {
  const units = Object.values(Pkm)
    .filter((pkm) => pkm !== Pkm.DEFAULT && i18next.exists(`pkm.${pkm}`))
    .map((pkm): TestLabResult => ({
      kind: "Unit",
      pkm,
      ...getName(translate(`pkm.${pkm}`)),
      icon: getPortraitSrc(PkmIndex[pkm]),
      synergies: [...getPokemonData(pkm).types].map((synergy) =>
        simplify(translate(`synergy.${synergy}`))
      )
    }))
  const items = Object.values(Item)
    .filter((item) => i18next.exists(`item.${item}`))
    .map((item): TestLabResult => ({
      kind: "Item",
      item,
      ...getName(translate(`item.${item}`)),
      icon: `/assets/item/${item}.png`
    }))
  const wishes = (Object.keys(Blessings) as Blessing[]).map(
    (wish): TestLabResult => ({
      kind: "Wish",
      wish,
      ...getName(translate(`blessing.${wish}.name`)),
      icon: `/assets/blessings/${Blessings[wish].icon}.svg`
    })
  )
  return [...units, ...items, ...wishes]
}

export const getPresetResults = (presets: TestLabPreset[]): TestLabResult[] =>
  presets.map((preset) => ({
    kind: "Preset",
    preset,
    ...getName(preset.name),
    icon: getPortraitSrc(PkmIndex[getPresetUnits(preset)[0] ?? Pkm.DEFAULT])
  }))

export async function fetchBots(): Promise<TestLabResult[]> {
  const response = await fetch("/bots")
  const bots: IBotListItem[] = await response.json()
  return bots.map((bot) => ({
    kind: "Bot",
    botId: bot.id,
    ...getName(`${bot.name} by ${bot.author}`),
    icon: getAvatarSrc(bot.avatar)
  }))
}

function rank(result: TestLabResult, query: string): number {
  const name = result.searchName
  if (name === query) return 0
  if (name.startsWith(query)) return 1
  if (name.includes(` ${query}`)) return 2
  if (result.kind === "Unit" && result.synergies.includes(query)) return 3
  return query.length > 2 && name.includes(query) ? 4 : NO_MATCH
}

export function search(content: TestLabResult[], text: string) {
  const query = simplify(text.trim())
  if (!query) return []
  return content
    .map((result) => ({ result, score: rank(result, query) }))
    .filter(({ score }) => score < NO_MATCH)
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_RESULTS)
    .map(({ result }) => result)
}
