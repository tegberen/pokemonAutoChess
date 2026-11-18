import type { Emotion, PkmWithCustom } from ".."
import type { Item } from "../enum/Item"
import type { Pkm } from "../enum/Pokemon"

export interface IDetailledPokemon extends PkmWithCustom {
  name: Pkm
  x: number
  y: number
  items: Item[]
  emotion?: Emotion
  shiny?: boolean
}

export interface IStep {
  board: IDetailledPokemon[]
  roundsRequired: number
}

export interface IBot {
  avatar: string
  author: string
  elo: number
  eloOverride?: number  
  steps: IStep[]
  name: Pkm
  id: string
  approved: boolean
  testing?: boolean
}

export type IBotLight = Omit<IBot, "steps"> & { valid: boolean }
