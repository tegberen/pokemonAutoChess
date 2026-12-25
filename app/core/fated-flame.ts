import type Player from "../models/colyseus-models/player"
import {
  Blessing,
  FATED_FLAME_ABILITY_POWER_PER_KO,
  FATED_FLAME_ATTACK_PER_KO
} from "../types/enum/Blessing"
import { Item } from "../types/enum/Item"
import { Pkm } from "../types/enum/Pokemon"
import { count, removeInArray } from "../utils/array"
import { isOnBenchOutsideTideGuardianSlot } from "../utils/board"
import { schemaValues } from "../utils/schemas"
import { OnAttackEffect } from "./effects/effect"
import type { PokemonEntity } from "./pokemon-entity"

const FATED_FLAME_ATTACK_GOAL_INDEX = 0
const FATED_FLAME_ABILITY_POWER_GOAL_INDEX = 1
const FIRE_SHARD_BY_MEGA_CHARIZARD: { [pkm in Pkm]?: Item } = {
  [Pkm.MEGA_CHARIZARD_X]: Item.FIRE_SHARD_X,
  [Pkm.MEGA_CHARIZARD_Y]: Item.FIRE_SHARD_Y
}

export function applyFatedFlame(charizard: PokemonEntity) {
  charizard.effectsSet.add(
    new OnAttackEffect(({ pokemon, target, hasAttackKilled }) => {
      if (!hasAttackKilled || !target || target.isSpawn) return
      pokemon.addAttack(FATED_FLAME_ATTACK_PER_KO, pokemon, 0, false, true)
      advanceCharizardQuest(
        pokemon,
        FATED_FLAME_ATTACK_PER_KO,
        FATED_FLAME_ATTACK_GOAL_INDEX
      )
    })
  )
}

// the abilities of the Charmander line report each enemy they hit
export function gainAbilityPowerOnFatedFlameKO(
  charizard: PokemonEntity,
  target: PokemonEntity,
  { death }: { death: boolean }
) {
  if (
    !death ||
    target.isSpawn ||
    !charizard.heroBlessings.has(Blessing.FATED_FLAME)
  ) {
    return
  }
  charizard.addAbilityPower(
    FATED_FLAME_ABILITY_POWER_PER_KO,
    charizard,
    0,
    false,
    true
  )
  advanceCharizardQuest(
    charizard,
    FATED_FLAME_ABILITY_POWER_PER_KO,
    FATED_FLAME_ABILITY_POWER_GOAL_INDEX
  )
}

function advanceCharizardQuest(
  charizard: PokemonEntity,
  gain: number,
  goalIndex: number
) {
  const { player, isGhostOpponent } = charizard
  if (!player || isGhostOpponent || player.hasMegaCharizardEvolved) return
  player.advanceMegaQuest(Blessing.FATED_FLAME, gain, goalIndex)
}

export function onMegaCharizardEvolved(player: Player, mega: Pkm) {
  if (!(mega in FIRE_SHARD_BY_MEGA_CHARIZARD)) return
  player.hasMegaCharizardEvolved = true
  removeEveryCopy(player, Item.CHARIZARDITE_X)
  removeEveryCopy(player, Item.CHARIZARDITE_Y)
}

export function updateFireShardVersion(player: Player) {
  const versions = schemaValues(player.board)
    .filter((pokemon) => !isOnBenchOutsideTideGuardianSlot(pokemon))
    .flatMap((pokemon) => FIRE_SHARD_BY_MEGA_CHARIZARD[pokemon.name] ?? [])
  if (versions.includes(player.fireShardVersion)) return
  const newVersion = versions[0] ?? Item.FIRE_SHARD
  if (newVersion === player.fireShardVersion) return
  const heldShards = removeEveryCopy(player, player.fireShardVersion)
  player.fireShardVersion = newVersion
  for (let i = 0; i < heldShards; i++) player.items.push(newVersion)
}

// writing player.items[index] in the same tick as a removal leaves a wrong
// item on the client, so shards are removed and pushed instead
function removeEveryCopy(player: Player, item: Item): number {
  const copies = count(player.items, item)
  for (let i = 0; i < copies; i++) removeInArray(player.items, item)
  return copies
}
