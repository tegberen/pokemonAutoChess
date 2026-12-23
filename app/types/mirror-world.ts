import type { Emotion } from "./enum/Emotion"
import type { Item } from "./enum/Item"
import type { Pkm } from "./enum/Pokemon"

// what the client draws of a reflection before the fight
export type MirrorUnit = {
  name: Pkm
  x: number
  y: number
  hp: number
  shiny?: boolean
  emotion?: Emotion
  items: Item[]
}
