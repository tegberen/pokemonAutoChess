import { Schema, type } from "@colyseus/schema"

export class DuoEloResult extends Schema {
  @type("uint16") elo: number
  @type("int8") change: number

  constructor(elo: number, change: number) {
    super()
    this.elo = elo
    this.change = change
  }
}
