import { TERRAIN_PULSE_BREATH_OUT_MS } from "../../config/game/abilities"
import { pickRandomIn } from "../../utils/random"
import type { Board } from "../board"
import type { PokemonEntity } from "../pokemon-entity"
import { DelayedCommand } from "../simulation-command"
import { AbilityStrategy } from "./ability-strategy"

const FIELDS = [
  "fairyField",
  "electricField",
  "grassField",
  "psychicField"
] as const
type Field = (typeof FIELDS)[number]

// the mark of an enemy's Forest's Curse is not a field of its own
const getFields = (pokemon: PokemonEntity): Field[] =>
  FIELDS.filter(
    (field) =>
      pokemon.status[field] &&
      !(field === "grassField" && pokemon.forestsCursed)
  )

const giveField = (pokemon: PokemonEntity, field: Field) => {
  switch (field) {
    case "fairyField":
      return pokemon.status.addFairyField(pokemon)
    case "electricField":
      return pokemon.status.addElectricField(pokemon)
    case "grassField":
      return pokemon.status.addGrassField(pokemon)
    case "psychicField":
      return pokemon.status.addPsychicField(pokemon)
  }
}

export class TerrainPulseStrategy extends AbilityStrategy {
  requiresTarget = false
  process(pokemon: PokemonEntity, board: Board, target: null, crit: boolean) {
    super.process(pokemon, board, target, crit)
    // kept by the fight, so a caster KO'd while breathing in still breathes out
    pokemon.simulation.commands.push(
      new DelayedCommand(
        () => this.breatheOut(pokemon, board, crit),
        TERRAIN_PULSE_BREATH_OUT_MS
      )
    )
  }

  breatheOut(caster: PokemonEntity, board: Board, crit: boolean) {
    const fieldsByAlly = new Map<PokemonEntity, Field[]>()
    board.forEach((x, y, ally) => {
      if (!ally || ally.team !== caster.team) return
      const fields = getFields(ally)
      if (fields.length > 0) fieldsByAlly.set(ally, fields)
    })

    const casterFields = getFields(caster)
    if (casterFields.length === 0) casterFields.push("grassField")
    if (caster.hp > 0 && !fieldsByAlly.has(caster)) {
      giveField(caster, "grassField")
      fieldsByAlly.set(caster, casterFields)
    }

    const spreadFieldsByAlly = new Map<PokemonEntity, Set<Field>>()
    const sources = new Map(fieldsByAlly).set(caster, casterFields)
    sources.forEach((fields, source) => {
      board
        .getAdjacentCells(source.positionX, source.positionY)
        .forEach(({ value: ally }) => {
          if (!ally || ally.team !== caster.team || sources.has(ally)) return
          const spreadFields = spreadFieldsByAlly.get(ally) ?? new Set<Field>()
          fields.forEach((field) => spreadFields.add(field))
          spreadFieldsByAlly.set(ally, spreadFields)
        })
    })
    spreadFieldsByAlly.forEach((fields, ally) => {
      const field = pickRandomIn([...fields])
      giveField(ally, field)
      fieldsByAlly.set(ally, [field])
    })

    const percentOfMaxHP = [0.05, 0.07, 0.1, 0.15][caster.stars - 1] ?? 0.15
    const speedOrPP = [10, 12, 15, 20][caster.stars - 1] ?? 20
    fieldsByAlly.forEach((fields, ally) => {
      fields.forEach((field) => {
        switch (field) {
          case "grassField":
            ally.handleHeal(percentOfMaxHP * ally.maxHP, caster, 1, crit)
            break
          case "electricField":
            ally.addSpeed(speedOrPP, caster, 1, crit)
            break
          case "psychicField":
            ally.addPP(speedOrPP, caster, 1, crit)
            break
          case "fairyField":
            ally.addShield(percentOfMaxHP * ally.maxHP, caster, 1, crit)
            break
        }
      })
    })
  }
}
