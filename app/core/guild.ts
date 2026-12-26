import {
  DIALGA_SPEED,
  DIALGA_SPEED_PER_SECOND,
  DIANCIE_GEMS,
  type GuildBoard,
  type GuildBounty,
  GuildBountyDetails,
  getGuildBountiesOfBoard,
  HOOPA_SUMMONS,
  MEWTWO_AP,
  MEWTWO_MAX_PP_REDUCTION,
  REGIGIGAS_BASE_ATK_RATIO,
  REGIGIGAS_HP,
  SILVALLY_DEFENSES_PER_ACTIVE_SYNERGY,
  SILVALLY_SHIELD_PER_ACTIVE_SYNERGY,
  URSHIFU_CRIT_CHANCE,
  URSHIFU_CRIT_POWER,
  UXIE_EXPERIENCE,
  UXIE_MAX_LEVEL,
  YVELTAL_HEAL_RATIO
} from "../config/game/guild"
import { getBlessingsAvailable } from "../config/game/blessings"
import { NB_UNIQUE_PROPOSITIONS } from "../config/game/shop"
import type Player from "../models/colyseus-models/player"
import type { Pokemon } from "../models/colyseus-models/pokemon"
import { Wanderer } from "../models/colyseus-models/wanderer"
import { getChosenGuildBounty } from "../models/guild-guardian-stages"
import PokemonFactory from "../models/pokemon-factory"
import type GameState from "../rooms/states/game-state"
import { offerBlessingChoice } from "../services/blessings"
import {
  Blessing,
  BLESSING_SELECTION_STAGES,
  BlessingTier
} from "../types/enum/Blessing"
import { GamePhaseState, Rarity, Team } from "../types/enum/Game"
import { Item, type SynergyGem, SynergyGems } from "../types/enum/Item"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import { WandererBehavior, WandererType } from "../types/enum/Wanderer"
import { isOnBenchOutsideTideGuardianSlot } from "../utils/board"
import { healPlayerLife } from "../utils/player-life"
import { pickRandomIn } from "../utils/random"
import { schemaValues } from "../utils/schemas"
import { OnRevivedEffect, PeriodicEffect } from "./effects/effect"
import { isJuggernautChampionCopy } from "./evolution-logic/count-evolution-handler"
import { carryOverPermanentStats } from "./evolution-logic/evolution-handler"
import { EvolutionManager } from "./evolution-logic/evolution-manager"
import type { PokemonEntity } from "./pokemon-entity"
import { getGemsOfUnfinishedSynergies, grantSynergyGem } from "./secret-bazaar"
import type Simulation from "./simulation"
import { getStrongestUnit } from "./unit-score"

const XERNEAS_RARITIES = [Rarity.COMMON, Rarity.UNCOMMON, Rarity.RARE]
// Prismatic Wishes that pay off at once or every fight; the synergy Crowns
// are allowed as well
const JIRACHI_BOUNTY_BLESSINGS: Blessing[] = [
  Blessing.SYNARCH,
  Blessing.FLEXIBILITY,
  Blessing.HAIL_TO_THE_KING,
  Blessing.BOOSTER_PACK_III,
  Blessing.CINCCINOS_GIFTS_III,
  Blessing.NEUROFORCE,
  Blessing.FURTHER_BEYOND,
  Blessing.FROZEN_CHRYSALIS,
  Blessing.SYNCHRONICITY,
  Blessing.REVEILLE,
  Blessing.STAR_GUARD,
  Blessing.CALCULATED_OFFENCE,
  Blessing.REGIONAL_SPECIALTIES,
  Blessing.NOT_THE_BEES,
  Blessing.CHEFS_GREED,
  Blessing.BERSERKER_HORDES,
  Blessing.SHARE_THE_SPOTLIGHT,
  Blessing.MONSTER_KING,
  Blessing.LIMIT_BREAKER,
  Blessing.CHAMPIONS_MASK,
  Blessing.AUTO_CRAFTING,
  Blessing.CENTER_STAGE,
  Blessing.FURIOUS_FABRIC,
  Blessing.MAGNETOSPHERE,
  Blessing.MYSTOGAN,
  Blessing.ICY_REFLECTION,
  Blessing.BULL_LEAPING,
  Blessing.OVERLOAD,
  Blessing.TIDAL_GUARDIAN,
  Blessing.GRUDGE,
  Blessing.SOUL_BLAZE,
  Blessing.DEEP_WOUNDS,
  Blessing.FAST_DELIVERY,
  Blessing.MOLECULAR_CORROSION,
  Blessing.UNISON,
  Blessing.ATLANTEAN_MAGIC,
  Blessing.MIDNIGHT_SUN,
  Blessing.STEAM_ENGINE,
  Blessing.CRYSTAL_EXOSKELETON,
  Blessing.BLIGHTED_GARDEN,
  Blessing.MONSTROUS_GLUTTONY,
  Blessing.FROZEN_OCEAN,
  Blessing.MAGICAL_METAL,
  Blessing.FURY_UNLEASHED,
  Blessing.HUMAN_HORROR,
  Blessing.HYDRATED_CELLS,
  Blessing.SYMBIOTIC_SYMPHONY,
  Blessing.EARTHEN_BARRIER,
  Blessing.MIND_RUSH
]
const isJirachiBountyBlessing = (blessing: Blessing) =>
  blessing.endsWith("_CROWN_BLESSING") ||
  JIRACHI_BOUNTY_BLESSINGS.includes(blessing)

export function pickRandomGuildBounty(board: GuildBoard | null): GuildBounty {
  return board
    ? pickRandomIn(getGuildBountiesOfBoard(board))
    : pickRandomIn(Object.keys(GuildBountyDetails) as GuildBounty[])
}

export function settleGuildBounty(
  player: Player,
  hasWon: boolean,
  state: GameState
) {
  const bounty = getChosenGuildBounty(state, player.id)
  if (!bounty) return
  if (!hasWon) {
    const index = player.items.indexOf(bounty)
    if (index !== -1) player.items.splice(index, 1)
    return
  }
  if (player.isBot) activateGuildBounty(player, bounty, state)
  else player.unclaimedGuildBounty = bounty
}

function activateGuildBounty(
  player: Player,
  bounty: GuildBounty,
  state: GameState
) {
  player.unclaimedGuildBounty = null
  player.claimedGuildBounty = bounty
  state.guildBountyClaimedByPlayerId.set(player.id, true)
}

// Wigglytuff waits beside the board during each pick phase until the reward
// is claimed. A second Legendary waits for the portal's own Legendary pick
export function inviteGuildRewardVisitor(player: Player, state: GameState) {
  if (
    !player.unclaimedGuildBounty ||
    !player.alive ||
    state.phase !== GamePhaseState.PICK ||
    getGuildRewardVisitor(player) ||
    (player.unclaimedGuildBounty === Item.ARCEUS_BOUNTY &&
      player.choices.some((choice) => choice.type === "legendary"))
  ) {
    return
  }
  // spawnWanderingPokemon adds its visitor a tick later, which could be after
  // the phase ended and dismissed it
  const visitor = new Wanderer({
    id: crypto.randomUUID(),
    pkm: Pkm.WIGGLYTUFF,
    shiny: false,
    type: WandererType.GUILD_REWARD,
    behavior: WandererBehavior.SPECTATE,
    data: player.unclaimedGuildBounty
  })
  player.wanderers.set(visitor.id, visitor)
}

export function dismissGuildRewardVisitor(player: Player) {
  const visitor = getGuildRewardVisitor(player)
  if (visitor) player.wanderers.delete(visitor.id)
}

function getGuildRewardVisitor(player: Player) {
  return [...player.wanderers.values()].find(
    (wanderer) => wanderer.type === WandererType.GUILD_REWARD
  )
}

export function claimGuildReward(player: Player, state: GameState) {
  const bounty = player.unclaimedGuildBounty
  if (
    !bounty ||
    state.phase !== GamePhaseState.PICK ||
    // the client shows one choice at a time, so a new one would be hidden
    player.choices.length > 0
  ) {
    return
  }
  if (bounty === Item.XERNEAS_BOUNTY && !bloomOncePerFamily(player, state)) {
    return
  }
  activateGuildBounty(player, bounty, state)
  dismissGuildRewardVisitor(player)
  switch (bounty) {
    case Item.UXIE_BOUNTY:
      player.experienceManager.raiseMaxLevel(
        Math.max(player.experienceManager.maxLevel, UXIE_MAX_LEVEL)
      )
      player.addExperience(UXIE_EXPERIENCE)
      break
    case Item.ARCEUS_BOUNTY:
      // the stage 20 portal's synergies, so a board cannot steer a second pick
      state.shop.assignUniquePropositions(
        player,
        state,
        player.legendaryPortalSynergies.length > 0
          ? [...player.legendaryPortalSynergies]
          : player.synergies.getTopSynergies(NB_UNIQUE_PROPOSITIONS),
        -1,
        "legendary"
      )
      break
    case Item.DIANCIE_BOUNTY:
      grantDiancieGems(player)
      break
    case Item.JIRACHI_BOUNTY:
      offerJirachiBountyWish(player, state)
      break
  }
}

// copies of a family fold into the strongest one before it evolves, so a
// pair of 2-star units gives one 3-star, never two. False when nothing evolved
function bloomOncePerFamily(player: Player, state: GameState): boolean {
  let hasEvolved = false
  const copiesByFamily = new Map<Pkm, Pokemon[]>()
  schemaValues(player.board)
    .filter(
      (pokemon) =>
        !isOnBenchOutsideTideGuardianSlot(pokemon) &&
        XERNEAS_RARITIES.includes(pokemon.rarity) &&
        pokemon.hasEvolution &&
        !pokemon.truffleCottagePet &&
        !pokemon.items.has(Item.EVIOLITE) &&
        !isJuggernautChampionCopy(pokemon, player)
    )
    .forEach((pokemon) => {
      const family = PkmFamily[pokemon.name]
      copiesByFamily.set(family, [
        ...(copiesByFamily.get(family) ?? []),
        pokemon
      ])
    })
  copiesByFamily.forEach((copies) => {
    const [strongest, ...others] = copies.sort((a, b) => b.stars - a.stars)
    const evolved = EvolutionManager.evolveOneStep(strongest, player, state)
    if (!evolved) return
    hasEvolved = true
    others.forEach((copy) => {
      copy.items.forEach((item) => player.items.push(item))
      carryOverPermanentStats(evolved, [copy])
      player.board.delete(copy.id)
    })
  })
  if (hasEvolved) player.updateSynergies()
  return hasEvolved
}

// each gem goes to a synergy that is active but not maxed, read again after
// every gem, and to a random synergy when none is left
function grantDiancieGems(player: Player) {
  const gemsGranted: SynergyGem[] = []
  for (let i = 0; i < DIANCIE_GEMS; i++) {
    const isNew = (gem: SynergyGem) => !gemsGranted.includes(gem)
    const usefulGems = getGemsOfUnfinishedSynergies(player).filter(isNew)
    const gem = pickRandomIn(
      usefulGems.length > 0 ? usefulGems : SynergyGems.filter(isNew)
    )
    grantSynergyGem(player, gem)
    gemsGranted.push(gem)
  }
}

function offerJirachiBountyWish(player: Player, state: GameState) {
  const poolStage = BLESSING_SELECTION_STAGES.at(-1)!
  const pool = getBlessingsAvailable(
    BlessingTier.PRISMATIC,
    poolStage,
    player,
    state.getDoubleUpPartner(player)
  ).filter(isJirachiBountyBlessing)
  if (pool.length > 0) offerBlessingChoice(player, pool, poolStage)
}

// a revive rebuilds the unit's stats, so the bonus is granted again after it
function grantStrongestUnitBounty(
  strongest: PokemonEntity,
  bounty: GuildBounty,
  addStats: (entity: PokemonEntity) => void
) {
  strongest.guildBountyAura = bounty
  addStats(strongest)
  strongest.effectsSet.add(
    new OnRevivedEffect(({ pokemon }) => addStats(pokemon), bounty)
  )
}

export function applyGuildBountiesAtCombatStart(
  simulation: Simulation,
  sides: { teamIndex: Team; player: Player | undefined }[]
) {
  for (const { teamIndex, player } of sides) {
    const bounty = player?.claimedGuildBounty
    if (!player || !bounty) continue
    const team =
      teamIndex === Team.BLUE_TEAM ? simulation.blueTeam : simulation.redTeam
    const allies = [...team.values()].filter(
      (entity): entity is PokemonEntity =>
        entity.player === player && entity.hp > 0
    )
    const ownUnits = allies.filter((entity) => !entity.isSpawn)
    if (ownUnits.length === 0) continue
    const strongest = getStrongestUnit(ownUnits)
    switch (bounty) {
      case Item.REGIGIGAS_BOUNTY:
        grantStrongestUnitBounty(strongest, bounty, (entity) => {
          entity.addMaxHP(REGIGIGAS_HP, entity, 0, false)
          entity.addAttack(
            entity.baseAtk * REGIGIGAS_BASE_ATK_RATIO,
            entity,
            0,
            false
          )
        })
        break
      case Item.MEWTWO_BOUNTY:
        grantStrongestUnitBounty(strongest, bounty, (entity) =>
          entity.addAbilityPower(MEWTWO_AP, entity, 0, false)
        )
        // a revive keeps max PP, so this is never applied again
        strongest.maxPP = Math.max(
          1,
          Math.round(strongest.maxPP * (1 - MEWTWO_MAX_PP_REDUCTION))
        )
        break
      case Item.URSHIFU_BOUNTY:
        grantStrongestUnitBounty(strongest, bounty, (entity) => {
          entity.addCritChance(URSHIFU_CRIT_CHANCE, entity, 0, false)
          entity.addCritPower(URSHIFU_CRIT_POWER, entity, 0, false)
        })
        break
      case Item.DIALGA_BOUNTY:
        allies.forEach((ally) => {
          ally.addSpeed(DIALGA_SPEED, ally, 0, false)
          ally.effectsSet.add(
            new PeriodicEffect(
              (entity) =>
                entity.addSpeed(DIALGA_SPEED_PER_SECOND, entity, 0, false),
              Item.DIALGA_BOUNTY,
              1000
            )
          )
        })
        break
      case Item.SILVALLY_BOUNTY: {
        const activeSynergies = player.synergies.countActiveSynergies()
        if (activeSynergies === 0) break
        const shield = SILVALLY_SHIELD_PER_ACTIVE_SYNERGY * activeSynergies
        const defenses = SILVALLY_DEFENSES_PER_ACTIVE_SYNERGY * activeSynergies
        allies.forEach((ally) => {
          ally.addShield(shield, ally, 0, false)
          ally.addDefense(defenses, ally, 0, false)
          ally.addSpecialDefense(defenses, ally, 0, false)
        })
        break
      }
      case Item.HOOPA_BOUNTY:
        simulation
          .pickGoldMaskSpawns(player.synergies.getActiveSynergies())
          .slice(-HOOPA_SUMMONS)
          .forEach((spawn) => {
            const coord =
              simulation.getClosestFreeCellToPokemonEntity(strongest)
            if (!coord) return
            simulation.addPokemon(
              PokemonFactory.createPokemonFromName(spawn.name),
              coord.x,
              coord.y,
              teamIndex,
              true,
              false,
              player
            )
          })
        break
    }
  }
}

// on top of Vampiric: both heal from the same loss
export function healGuildDrain(
  winner: Player,
  playerHpLost: number,
  state: GameState
) {
  if (winner.claimedGuildBounty !== Item.YVELTAL_BOUNTY || playerHpLost <= 0) {
    return
  }
  healPlayerLife(winner, Math.ceil(playerHpLost * YVELTAL_HEAL_RATIO), state)
}
