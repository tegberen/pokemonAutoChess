import { getPokemonData } from "../models/precomputed/precomputed-pokemon-data"
import { Ability } from "../types/enum/Ability"
import {
  Blessing,
  EL_LUCHADOR_MAX_VICTORY_DANCE_STARS,
  EL_LUCHADOR_QUEST_VICTORY_DANCE_STARS
} from "../types/enum/Blessing"
import { Rarity } from "../types/enum/Game"
import { Passive } from "../types/enum/Passive"
import { Synergy } from "../types/enum/Synergy"
import { WandererBehavior, WandererType } from "../types/enum/Wanderer"
import { danceToVictory } from "./abilities/victory-dance"
import type { PokemonEntity } from "./pokemon-entity"

const WRESTLING_FAN_RARITY_BY_DANCE_STARS = [
  Rarity.COMMON,
  Rarity.UNCOMMON,
  Rarity.RARE,
  Rarity.EPIC
]

export function castElLuchadorVictoryDance(
  hawlucha: PokemonEntity,
  defeatedEnemy: PokemonEntity
) {
  if (hawlucha.simulation.redPlayerId === "pve") return
  const stars = Math.min(
    defeatedEnemy.stars,
    EL_LUCHADOR_MAX_VICTORY_DANCE_STARS
  )
  hawlucha.broadcastAbility({ skill: Ability.VICTORY_DANCE })
  danceToVictory(hawlucha, false, stars)
  if (hawlucha.isGhostOpponent) return
  if (stars >= EL_LUCHADOR_QUEST_VICTORY_DANCE_STARS) {
    hawlucha.player?.advanceMegaQuest(Blessing.EL_LUCHADOR)
  }
  if (hawlucha.passive === Passive.MEGA_HAWLUCHA) {
    attractWrestlingFan(hawlucha, stars)
  }
}

function attractWrestlingFan(hawlucha: PokemonEntity, danceStars: number) {
  const player = hawlucha.player
  const state = hawlucha.simulation.room?.state
  if (!player || !state) return
  const rarity = WRESTLING_FAN_RARITY_BY_DANCE_STARS[danceStars - 1]
  const fan = state.shop.getRandomPokemonFromPool(
    rarity,
    player,
    player.getFinalizedLines(),
    [Synergy.FIGHTING]
  )
  const fanData = getPokemonData(fan)
  if (fanData.rarity !== rarity || !fanData.types.includes(Synergy.FIGHTING)) {
    state.shop.releasePokemon(fan, player, state)
    return
  }
  player.spawnWanderingPokemon({
    pkm: fan,
    behavior: WandererBehavior.SPECTATE,
    type: WandererType.CATCHABLE
  })
}
