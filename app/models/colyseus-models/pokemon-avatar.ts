import { Schema, type } from "@colyseus/schema"
import type { Constraint } from "matter-js"
import type { IPokemonAvatar } from "../../types"
import { Orientation, PokemonActionState } from "../../types/enum/Game"
import type { Pkm } from "../../types/enum/Pokemon"
import type { AvatarCosmeticId } from "../../types/enum/AvatarCosmetic"
import { getPokemonCustomFromAvatar } from "../../utils/avatar"

export class PokemonAvatarModel extends Schema implements IPokemonAvatar {
  @type("string") id: string
  @type("string") name: Pkm
  @type("boolean") shiny: boolean
  @type("string") cosmetic: AvatarCosmeticId = "none"
  @type("number") x: number
  @type("number") y: number
  @type("number") targetX: number
  @type("number") targetY: number
  @type("string") action: PokemonActionState = PokemonActionState.IDLE
  @type("string") orientation: Orientation = Orientation.DOWNLEFT
  @type("number") timer: number
  walkSpeedPxPerMs = 0
  walkPath: { x: number; y: number }[] = []
  walkDestination: { x: number; y: number } | null = null
  /* bumped whenever the server places this avatar rather than walking it,
     so a client can tell a deliberate reposition from ordinary movement */
  @type("uint8") anchorCount: number = 0
  @type("string") itemId: string = ""
  @type("string") portalId: string = ""
  constraint: Constraint | undefined

  constructor(id: string, avatar: string, x: number, y: number, timer: number) {
    super()
    this.id = id
    this.x = x
    this.y = y
    this.targetX = x
    this.targetY = y
    this.timer = timer
    const { name, shiny } = getPokemonCustomFromAvatar(avatar)
    this.name = name
    this.shiny = shiny ?? false
  }
}
