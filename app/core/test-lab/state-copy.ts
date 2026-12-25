import { ArraySchema, MapSchema, Schema, SetSchema } from "@colyseus/schema"
import { resetArraySchema } from "../../utils/schemas"

// A copy remembers which object it was taken from: writing it back fills that
// same object again, so every reference to it elsewhere stays right.
type Copy =
  | { kind: "value"; value: unknown }
  | { kind: "list"; source: unknown[] | ArraySchema; items: Copy[] }
  | {
      kind: "map"
      source: Map<unknown, unknown> | MapSchema
      entries: [unknown, Copy][]
    }
  | { kind: "set"; source: Set<unknown> | SetSchema; values: unknown[] }
  | { kind: "fields"; source: object; fields: [string, Copy][] }

export type StateCopy = Copy

type FieldHolder = Record<string, unknown>

const isInternalField = (field: string) =>
  field.startsWith("_") || field.startsWith("~") || field.startsWith("$")

function isPlainObject(value: object) {
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function copyValue(value: unknown, seen: Map<object, Copy>): Copy {
  if (typeof value !== "object" || value === null) {
    return { kind: "value", value }
  }
  const known = seen.get(value)
  if (known) return known
  const remember = <C extends Copy>(copy: C): C => {
    seen.set(value, copy)
    return copy
  }
  if (Array.isArray(value) || value instanceof ArraySchema) {
    const list = remember({ kind: "list", source: value, items: [] as Copy[] })
    for (const item of value) list.items.push(copyValue(item, seen))
    return list
  }
  if (value instanceof Map || value instanceof MapSchema) {
    const map = remember({
      kind: "map",
      source: value,
      entries: [] as [unknown, Copy][]
    })
    value.forEach((item: unknown, key: unknown) => {
      map.entries.push([key, copyValue(item, seen)])
    })
    return map
  }
  if (value instanceof Set || value instanceof SetSchema) {
    const values: unknown[] = []
    value.forEach((item: unknown) => {
      values.push(item)
    })
    return remember({ kind: "set", source: value, values })
  }
  if (value instanceof Schema || isPlainObject(value)) {
    return remember(copyFields(value, Object.keys(value), seen))
  }
  return { kind: "value", value }
}

function copyFields(
  source: object,
  fields: string[],
  seen: Map<object, Copy>
): Extract<Copy, { kind: "fields" }> {
  const copy: Extract<Copy, { kind: "fields" }> = {
    kind: "fields",
    source,
    fields: []
  }
  seen.set(source, copy)
  for (const field of fields) {
    if (isInternalField(field)) continue
    copy.fields.push([field, copyValue((source as FieldHolder)[field], seen)])
  }
  return copy
}

export function copyState(source: object, fields = Object.keys(source)) {
  return copyFields(source, fields, new Map())
}

export function writeState(copy: StateCopy) {
  write(copy, new Set())
}

function sourceOf(copy: Copy): unknown {
  return copy.kind === "value" ? copy.value : copy.source
}

// a unit that left the board and comes back is sent as a new one, and its old
// collections would no longer reach the client
function renewCollections(copy: Copy) {
  if (copy.kind !== "fields" || !(copy.source instanceof Schema)) return
  const holder = copy.source as unknown as FieldHolder
  for (const [field, value] of copy.fields) {
    if (value.kind === "set" && value.source instanceof SetSchema) {
      const isPlainSet = value.source.constructor === SetSchema
      if (!isPlainSet) continue
      value.source = new SetSchema(value.values)
      holder[field] = value.source
    }
  }
}

function write(copy: Copy, done: Set<Copy>): unknown {
  if (copy.kind === "value") return copy.value
  if (done.has(copy)) return copy.source
  done.add(copy)
  switch (copy.kind) {
    case "list":
      writeList(copy, done)
      break
    case "map":
      writeMap(copy, done)
      break
    case "set":
      writeSet(copy)
      break
    case "fields":
      for (const [field, value] of copy.fields) {
        const holder = copy.source as FieldHolder
        const current = holder[field]
        // another copy may have renewed it, and only that one is still sent
        if (value.kind === "set" && current instanceof SetSchema) {
          value.source = current
        }
        const written = write(value, done)
        if (holder[field] !== written) holder[field] = written
      }
      break
  }
  return copy.source
}

function writeList(copy: Extract<Copy, { kind: "list" }>, done: Set<Copy>) {
  const { source, items } = copy
  if (!(source instanceof ArraySchema)) {
    source.splice(0, source.length, ...items.map((item) => write(item, done)))
    return
  }
  const current = [...source]
  const hasSameStart = items.every((item, i) => sourceOf(item) === current[i])
  if (!hasSameStart) items.forEach(renewCollections)
  const values = items.map((item) => write(item, done))
  if (!hasSameStart) resetArraySchema(source, values)
  else while (source.length > values.length) source.pop()
}

function writeMap(copy: Extract<Copy, { kind: "map" }>, done: Set<Copy>) {
  const source = copy.source as Map<unknown, unknown>
  const keys = new Set(copy.entries.map(([key]) => key))
  const extraKeys: unknown[] = []
  source.forEach((_, key) => {
    if (!keys.has(key)) extraKeys.push(key)
  })
  extraKeys.forEach((key) => source.delete(key))
  for (const [key, value] of copy.entries) {
    const isBack = source.get(key) !== sourceOf(value)
    if (isBack) renewCollections(value)
    const written = write(value, done)
    if (isBack) source.set(key, written)
  }
}

function writeSet({ source, values }: Extract<Copy, { kind: "set" }>) {
  const kept = new Set(values)
  const extraValues: unknown[] = []
  source.forEach((value: unknown) => {
    if (!kept.has(value)) extraValues.push(value)
  })
  // a synced set only tells the client what left it when it is cleared whole
  if (extraValues.length > 0 && source instanceof SetSchema) source.clear()
  else extraValues.forEach((value) => source.delete(value))
  values.forEach((value) => {
    if (!source.has(value)) source.add(value)
  })
}
