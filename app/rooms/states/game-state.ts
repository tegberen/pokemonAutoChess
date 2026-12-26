import {
  ArraySchema,
  MapSchema,
  Schema,
  SetSchema,
  type
} from "@colyseus/schema"
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  getTreasureBoxReward,
  StageDuration,
  type TreasureBoxReward
} from "../../config"
import { SpiritCoinReward } from "../../config/game/ghost-incantations"
import type { GuildBounty } from "../../config/game/guild"
import type { SecretBazaarVisitor } from "../../config/game/secret-bazaar"
import BotManager from "../../core/bot-manager"
import Simulation from "../../core/simulation"
import { DuoEloResult } from "../../models/colyseus-models/duo-elo-result"
import { FloatingItem } from "../../models/colyseus-models/floating-item"
import Player from "../../models/colyseus-models/player"
import { PlayerBlessings } from "../../models/colyseus-models/player-blessings"
import { PlayerFossilUnlocks } from "../../models/colyseus-models/player-fossil-unlocks"
import { PlayerIncantations } from "../../models/colyseus-models/player-incantations"
import { PokemonAvatarModel } from "../../models/colyseus-models/pokemon-avatar"
import { Portal, SynergySymbol } from "../../models/colyseus-models/portal"
import { MYSTERY_BOXES, type MysteryBox } from "../../models/mystery-box"
import { PVEStages } from "../../models/pve-stages"
import Shop from "../../models/shop"
import type { IChampionRunStage } from "../../models/mongo-models/champion-run"
import type { Blessing, BlessingTier } from "../../types/enum/Blessing"
import { GameMode, GamePhaseState, type Stat } from "../../types/enum/Game"
import type { Item } from "../../types/enum/Item"
import type { Pkm } from "../../types/enum/Pokemon"
import { SpecialGameRule } from "../../types/enum/SpecialGameRule"
import { isWishOnlySynergy, Synergy } from "../../types/enum/Synergy"
import type { TownEncounter } from "../../types/enum/TownEncounter"
import { Weather } from "../../types/enum/Weather"
import { pickRandomIn, randomBetween } from "../../utils/random"

export default class GameState extends Schema {
  @type("string") afterGameId = ""
  @type("uint8") roundTime = StageDuration[0]
  @type("uint8") phase = GamePhaseState.TOWN
  @type({ map: Player }) players = new MapSchema<Player>()
  @type({ map: PokemonAvatarModel }) avatars =
    new MapSchema<PokemonAvatarModel>()
  /* one per living player, alive for the whole game rather than per phase, so
     walking around never restarts or hands over between systems. Separate from
     `avatars` above, which the carousel owns while everyone shares one map. */
  @type({ map: PokemonAvatarModel }) playerAvatars =
    new MapSchema<PokemonAvatarModel>()
  @type({ map: FloatingItem }) floatingItems = new MapSchema<FloatingItem>()
  @type({ map: Portal }) portals = new MapSchema<Portal>()
  @type({ map: SynergySymbol }) symbols = new MapSchema<SynergySymbol>()
  @type(["string"]) additionalPokemons = new ArraySchema<Pkm>()
  // which of the above a Wish seeded, so the shop pool stays one list
  @type(["string"]) wishAdditionalPokemons = new ArraySchema<Pkm>()
  @type("uint8") stageLevel = 0
  @type("string") weather: Weather
  @type("boolean") shinyEncounter = false
  @type("string") gameMode: GameMode = GameMode.CUSTOM_LOBBY
  @type({ set: "string" }) spectators = new SetSchema<string>()
  @type({ map: Simulation }) simulations = new MapSchema<Simulation>()
  @type("uint8") lightX = randomBetween(0, BOARD_WIDTH - 1)
  @type("uint8") lightY = randomBetween(1, BOARD_HEIGHT / 2)
  @type("string") specialGameRule: SpecialGameRule | null = null
  scribbleExtended = false
  // Scribble with a random rule rolled at game start, in any Format; the name
  // is left from the Whimsy Weekend event
  @type("boolean") whimsy = false
  @type("string") avatarSynergy: Synergy | null = null
  @type("string") townEncounter: TownEncounter | null = null
  @type("number") weatherThreshold: number = 8
  @type("number") currentPveVariantIndex: number = 0
  // rolled up front so the stage path can preview the encounter players will
  // actually meet, keyed by stage level
  @type({ map: "uint8" }) pveVariantIndexByStage = new MapSchema<number>()
  @type({ map: PlayerBlessings }) blessingsByPlayerId =
    new MapSchema<PlayerBlessings>()
  @type("boolean") blessingsEnabled = false
  /* Fossil unlocks per player. Declared after blessingsByPlayerId, and any new
     field must keep going last, so existing fields keep their wire index. */
  @type({ map: PlayerFossilUnlocks }) fossilUnlocksByPlayerId =
    new MapSchema<PlayerFossilUnlocks>()
  /** GUIDE mode: which synergy this run teaches, and how far the player has
      read. Both must stay after fossilUnlocksByPlayerId for the same reason. */
  @type("string") guideSynergy: Synergy | null = null
  @type("uint8") guideStep = 0
  // whether the player has pressed "Got it" on the current step
  @type("boolean") guideStepAcked = false
  /* Chimecho turns every later item carousel into a Pokemon carousel, so this
     outlives the encounter that set it. Must stay after guideStepAcked so
     existing fields keep their wire index. */
  @type("boolean") pokemonCarousel = false
  // written GHOST incantations, after the older fields for the same reason
  @type({ map: PlayerIncantations }) ghostIncantationsByPlayerId =
    new MapSchema<PlayerIncantations>()
  // the rolled Mystery Box value shown in the Misfits description
  @type("uint8") mysteryBoxGold = 0
  // rolled once so a SPIRIT_COIN reads the same all game, kept last
  @type("string") spiritCoinReward = pickRandomIn(
    Object.values(SpiritCoinReward)
  )
  // ATK or AP, the stat each player's training bag gives, kept last
  @type({ map: "string" }) trainingBagStatByPlayerId = new MapSchema<Stat>()
  // WILD_CARD: lines a leader added to the pool
  @type(["string"]) wonderPickAdditionalPokemons = new ArraySchema<Pkm>()
  @type("boolean") jirachiWishSelection = false
  // set at creation: a player who quits during loading is removed from the
  // players, which must not cost everyone else their Victory Road points
  @type("boolean") startedAsVictoryRoadGame = false
  // who visits Swalot, only set while the Secret Bazaar is open
  @type("string") secretBazaarVisitor: SecretBazaarVisitor | "" = ""
  // Wigglytuff announced the Guild at stage 4 or 12
  @type("boolean") hasGuild = false
  @type("boolean") isGuildOpen = false
  @type({ map: "string" }) guildBountyByPlayerId = new MapSchema<GuildBounty>()
  @type({ map: "boolean" }) guildBountyClaimedByPlayerId =
    new MapSchema<boolean>()
  @type("boolean") hasMirrorWorld = false
  // MirrorUnit[] as JSON, the reflection each player meets
  @type({ map: "string" }) shownReflectionByPlayerId = new MapSchema<string>()
  // only set once a player's team is out of a match that counts for Elo
  @type({ map: DuoEloResult }) duoEloResultByPlayerId =
    new MapSchema<DuoEloResult>()
  // server-only: the same reflections with every stat, for the fight
  reflectionByPlayerId = new Map<string, IChampionRunStage>()
  // server-only cursor recording which step already handed out its grants
  guideStepEntered = -1
  // server-only: true while a guide stage is being replayed with a different
  // carousel, which is what makes the rewind deal the alternative items
  guideRewinding = false
  /* server-only: reroll count when the current step became active, so a pity
     floor counts that step's own rolls rather than the whole stage's */
  guideStepRerollBase = 0
  // server-only: which step the two values above were last synced to
  guideTrackedStep = -1
  // dev only, undecorated: restricts the pool without costing a schema field
  blessingsUnderTest: Blessing[] = []
  // the lobby's last rolled tier, which the next selection's odds hang off
  previousBlessingTier: BlessingTier | undefined = undefined
  mysteryBox: MysteryBox | null = null
  time = StageDuration[0] * 1000
  updatePhaseNeeded = false
  botManager: BotManager = new BotManager()
  shop: Shop = new Shop()
  simulationPaused = false
  gameFinished = false
  finale = false
  gameLoaded = false
  name: string
  startTime: number
  endTime: number | undefined = undefined
  preparationId: string
  townEncounters: Set<TownEncounter> = new Set<TownEncounter>()
  pveRewards: Item[] = []
  pveRewardsPropositions: Item[] = []
  outlawStage: number | null = null
  /* Bidoof: both wish selections of the festival are forced to Prismatic. Set
     during the stage 4 carousel, which runs before that stage's own selection */
  prismaticWishes = false
  treasureBoxRewardGiven: TreasureBoxReward = getTreasureBoxReward()

  hasBlessing(playerId: string, blessing: Blessing): boolean {
    return (
      this.blessingsByPlayerId.get(playerId)?.blessings.includes(blessing) ===
      true
    )
  }

  getDoubleUpPartner(player: Player): Player | undefined {
    return this.gameMode === GameMode.DOUBLE_UP
      ? this.players.get(player.doubleUpPartnerId)
      : undefined
  }

  constructor(
    preparationId: string,
    name: string,
    gameMode: GameMode,
    specialGameRule: SpecialGameRule | null,
    scribbleExtended = false,
    whimsy = false,
    blessingsEnabled = false,
    blessingsUnderTest: Blessing[] = [],
    guideSynergy: Synergy | null = null
  ) {
    super()
    this.scribbleExtended = scribbleExtended
    this.blessingsEnabled = blessingsEnabled
    this.blessingsUnderTest = blessingsUnderTest
    this.whimsy = whimsy
    this.preparationId = preparationId
    this.startTime = Date.now()
    this.name = name
    this.gameMode = gameMode
    this.guideSynergy = guideSynergy
    this.weather = Weather.NEUTRAL

    // a Scribble room that fixed its rule keeps it; only an open Scribble
    // rolls one
    if ((gameMode === GameMode.SCRIBBLE && !specialGameRule) || whimsy) {
      this.specialGameRule = pickRandomIn(Object.values(SpecialGameRule))
    } else {
      this.specialGameRule = specialGameRule
    }

    if (this.specialGameRule === SpecialGameRule.AVATAR) {
      this.avatarSynergy = pickRandomIn(
        Object.values(Synergy).filter(
          (s) => s !== Synergy.BABY && !isWishOnlySynergy(s)
        )
      )
    }

    if (this.specialGameRule === SpecialGameRule.MISFITS) {
      this.mysteryBox = pickRandomIn(MYSTERY_BOXES)
      this.mysteryBoxGold = this.mysteryBox.gold
    }

    // a guide is authored without variants, so rolling one would hand the
    // client a board the lesson does not expect
    if (gameMode !== GameMode.GUIDE) {
      Object.entries(PVEStages).forEach(([stage, pveStage]) => {
        const variantCount = pveStage.variants?.length ?? 0
        const index =
          pveStage.baseIsShinyOnly && variantCount > 0
            ? 1 + Math.floor(Math.random() * variantCount)
            : Math.floor(Math.random() * (variantCount + 1))
        this.pveVariantIndexByStage.set(stage, index)
      })
    }
  }
}
