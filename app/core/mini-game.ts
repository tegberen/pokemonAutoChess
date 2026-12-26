import type { MapSchema } from "@colyseus/schema"
import {
  Bodies,
  Body,
  Composite,
  Constraint,
  Engine,
  Events,
  Vector
} from "matter-js"
import {
  CELL_WIDTH,
  clampToWalkRoomFloor,
  GUILD_BOT_MAX_WAIT,
  GUILD_BOT_MIN_WAIT,
  GUILD_LAYOUT,
  GuildBotBounties,
  GuildBotSpots,
  GuildBountyDetails,
  getCarouselPokemonRarities,
  getGuildBoardAt,
  getSecretBazaarStallAt,
  getWalkRoomSpawn,
  getWalkRoomStep,
  isGuildBounty,
  ItemCarouselStages,
  JIRACHI_LIFE_BONUS,
  PortalCarouselStages,
  RegionDetails,
  SECRET_BAZAAR_BOT_MAX_SECOND_WAIT,
  SECRET_BAZAAR_BOT_MAX_WAIT,
  SECRET_BAZAAR_BOT_MIN_WAIT,
  SECRET_BAZAAR_BOT_SECOND_THOUGHT_CHANCE,
  SECRET_BAZAAR_LAYOUT,
  SecretBazaarBotSpots,
  type SecretBazaarStall,
  SecretBazaarStalls,
  SecretBazaarVisitors,
  TownEncounterSellPrice,
  TownEncountersByStage,
  type WalkRoomLayout,
  walkRoomMapToMiniGame
} from "../config"
import {
  canRollMirrorWorld,
  MIRROR_BAZAAR_GIFT_FLIGHT_MS,
  MIRROR_WORLD_CHANCE,
  MIRROR_WORLD_OMEN_STAGE,
  MirrorBazaarGiftTimes,
  MirrorBazaarStallsInOrder
} from "../config/game/mirror-world"
import { FloatingItem } from "../models/colyseus-models/floating-item"
import type Player from "../models/colyseus-models/player"
import { PlayerChoice } from "../models/colyseus-models/player-choice"
import { PokemonAvatarModel } from "../models/colyseus-models/pokemon-avatar"
import { Portal, SynergySymbol } from "../models/colyseus-models/portal"
import { getSynergyTier } from "../models/colyseus-models/synergies"
import PokemonFactory from "../models/pokemon-factory"
import { getPokemonData } from "../models/precomputed/precomputed-pokemon-data"
import { PRECOMPUTED_POKEMONS_PER_RARITY } from "../models/precomputed/precomputed-rarity"
import type GameRoom from "../rooms/game-room"
import type GameState from "../rooms/states/game-state"
import {
  MemoryDiscs,
  SynergyGivenByItem,
  SynergyItems,
  Transfer
} from "../types"
import { EvolutionRuleType } from "../types/EvolutionRules"
import {
  Blessing,
  CAROUSEL_LOCK_RETENTION_DELAY,
  FREE_COUPON_GUARANTEED_SHOP_STAGE,
  isCarouselLockedForStage
} from "../types/enum/Blessing"
import {
  getWaterFountainPortalMap,
  grantRegionalTreasuresOnRegionChange
} from "../services/blessings"
import { DungeonPMDO } from "../types/enum/Dungeon"
import {
  GameMode,
  Orientation,
  PokemonActionState,
  Rarity
} from "../types/enum/Game"
import {
  CraftableItemsNoScarves,
  CraftableNoStonesOrScarves,
  Item,
  ItemComponentsNoFossilOrScarf,
  MissionOrders,
  NonSpecialBerries,
  SynergyGems,
  SynergyGivenByGem,
  SynergyStones,
  Tools,
  SevenTreasures
} from "../types/enum/Item"
import { Pkm, PkmFamily } from "../types/enum/Pokemon"
import {
  CHIMECHO_CAROUSEL_STAGE,
  MISFITS_EXCLUDED_ENCOUNTERS,
  SpecialGameRule
} from "../types/enum/SpecialGameRule"
import {
  isWishOnlySynergy,
  Synergy,
  SynergyArray
} from "../types/enum/Synergy"
import { type TownEncounter, TownEncounters } from "../types/enum/TownEncounter"
import type { NpcDialog } from "../types/strings/NpcDialog"
import { isIn } from "../utils/array"
import {
  getFirstAvailablePositionInBench,
  getFreeSpaceOnBench,
  getBenchSize
} from "../utils/board"
import { clamp, max } from "../utils/number"
import { getOrientation } from "../utils/orientation"
import {
  chance,
  pickNRandomIn,
  pickRandomIn,
  randomBetween,
  randomWeighted,
  shuffleArray
} from "../utils/random"
import { getPokemonCustomFromAvatar } from "../utils/avatar"
import { schemaKeys, schemaValues } from "../utils/schemas"
import { giveRandomEgg } from "./eggs"
import { getBerryTreeStageOnceEmptied } from "./duo-wishes"
import { EvolutionManager } from "./evolution-logic/evolution-manager"
import {
  getGuideCarouselExclusions,
  getGuideCarouselTarget,
  getGuideRegionSynergy
} from "./guide/guide-stage"
import { getPlayerAvatarWalkSpeed } from "./player-avatar-speed"
import { getChosenGuildBounty } from "../models/guild-guardian-stages"
import { pickRandomGuildBounty } from "./guild"
import { grantMirrorBazaarGift } from "./mirror-world"
import { grantSecretBazaarReward } from "./secret-bazaar"
import { findWalkRoomPath } from "./walk-room-path"

const PLAYER_VELOCITY = 2
// smaller than any prop of the bazaar or the Guild, so nobody walks through
// one in a tick
const WALK_ROOM_MAX_STEP = 8
const ITEM_ROTATION_SPEED = 0.0004
const PORTAL_ROTATION_SPEED = 0.0003
const SYMBOL_ROTATION_SPEED = 0.0006
const CAROUSEL_RADIUS_X = 150
const CAROUSEL_RADIUS_Y = 125
const AVATAR_RADIUS = 25
const NB_SYMBOLS_PER_PLAYER = 4

export class MiniGame {
  avatars: MapSchema<PokemonAvatarModel> | undefined
  items: MapSchema<FloatingItem> | undefined
  portals: MapSchema<Portal> | undefined
  symbols: MapSchema<SynergySymbol> | undefined
  symbolsByPortal: Map<string, SynergySymbol[]> = new Map()
  bodies: Map<string, Body>
  alivePlayers: Player[]
  engine: Engine
  centerX: number = 335
  centerY: number = 235
  timeElapsed: number = 0
  rotationDirection: number = 1
  // the Secret Bazaar or the Guild, where everyone walks freely
  walkRoom: WalkRoomLayout | null = null
  // every gift is thrown to the players, so nobody walks
  isMirrorBazaar = false
  mirrorBazaarStallsLeft: SecretBazaarStall[] = []
  mirrorBazaarElapsedMs = 0
  walkRoomBotPlans = new Map<
    string,
    {
      waitMs: number
      destination: { x: number; y: number }
      onDeparture?: () => void
    }[]
  >()

  constructor(room: GameRoom) {
    this.engine = Engine.create({ gravity: { x: 0, y: 0 } })
    this.bodies = new Map<string, Body>()
    this.alivePlayers = []
    Composite.add(
      this.engine.world,
      // bottom wall
      Bodies.rectangle(-50, -70, 2000, 40, {
        isStatic: true,
        restitution: 1
      })
    )
    Composite.add(
      this.engine.world,
      // left wall
      Bodies.rectangle(-70, 0, 40, 2000, {
        isStatic: true,
        restitution: 1
      })
    )
    Composite.add(
      this.engine.world,
      // right wall
      Bodies.rectangle(740, 0, 40, 2000, {
        isStatic: true,
        restitution: 1
      })
    )
    Composite.add(
      this.engine.world,
      // up wall
      Bodies.rectangle(-50, 540, 2000, 40, {
        isStatic: true,
        restitution: 1
      })
    )
    Events.on(this.engine, "beforeUpdate", () => {
      this.items?.forEach((item) => {
        if (item.avatarId === "") {
          const itemBody = this.bodies.get(item.id)
          if (itemBody) {
            const t = this.timeElapsed * ITEM_ROTATION_SPEED
            const x =
              this.centerX +
              Math.cos(t + (Math.PI * 2 * item.index) / this.items!.size) *
                CAROUSEL_RADIUS_X
            const y =
              this.centerY +
              Math.sin(t + (Math.PI * 2 * item.index) / this.items!.size) *
                CAROUSEL_RADIUS_Y
            Body.setPosition(itemBody, { x, y })
          }
        }
      })

      this.portals?.forEach((portal) => {
        if (portal.avatarId === "") {
          const portalBody = this.bodies.get(portal.id)
          if (portalBody) {
            const t = this.timeElapsed * PORTAL_ROTATION_SPEED
            const x =
              this.centerX +
              Math.cos(t + (Math.PI * 2 * portal.index) / this.portals!.size) *
                CAROUSEL_RADIUS_X
            const y =
              this.centerY +
              Math.sin(t + (Math.PI * 2 * portal.index) / this.portals!.size) *
                CAROUSEL_RADIUS_Y
            Body.setPosition(portalBody, { x, y })
          }
        }
      })
    })

    Events.on(this.engine, "collisionStart", (event) => {
      event.pairs.forEach(({ bodyA, bodyB }) => {
        if (
          (this.items?.has(bodyA.label) && this.avatars?.has(bodyB.label)) ||
          (this.avatars?.has(bodyA.label) && this.items?.has(bodyB.label))
        ) {
          // when avatar collides with an item
          const avatarBody = this.avatars?.has(bodyA.label) ? bodyA : bodyB
          const itemBody = this.items?.has(bodyA.label) ? bodyA : bodyB
          const avatar = this.avatars.get(avatarBody.label)
          const item = this.items.get(itemBody.label)
          const encounter = room.state.townEncounter

          /* A scripted carousel hands over one component and nothing else, so
             a misgrab cannot cost the player the item the next step needs. */
          const guideTarget = getGuideCarouselTarget(room.state)
          if (guideTarget && item && item.name !== guideTarget) return

          if (avatar?.itemId === "" && item?.avatarId === "") {
            if (encounter && encounter in TownEncounterSellPrice) {
              const player = room.state.players.get(avatar.id)
              const client = room.clients.find(
                (cli) => cli.auth.uid === avatar.id
              )
              const price =
                room.state.specialGameRule === SpecialGameRule.TOWN_FESTIVAL ||
                player?.blessings?.includes(Blessing.FREE_COUPON)
                  ? 0
                  : TownEncounterSellPrice[encounter]!
              if ((player?.money ?? 0) < price) {
                // too poor to buy one item from kecleon's shop
                client?.send(Transfer.NPC_DIALOG, {
                  npc: encounter,
                  dialog: "tell_price" satisfies NpcDialog,
                  price: price
                })
                return
              } else {
                client?.send(Transfer.NPC_DIALOG, {
                  npc: encounter,
                  dialog: "thank_you" satisfies NpcDialog
                })
                if (player) {
                  player.money -= price
                }
              }
            }

            const constraint = Constraint.create({
              bodyA: avatarBody,
              bodyB: itemBody
            })
            Composite.add(this.engine.world, constraint)
            avatar.itemId = item.id
            item.avatarId = avatar.id

            itemBody.collisionFilter.mask = 0 // item no longer collide
            avatarBody.collisionFilter.mask = 0 // player no longer collide after taking an item

            const player = this.alivePlayers.find((p) => p.id === avatar!.id)
            if (player && player.isBot) {
              // make bots return to outer circle
              const i = this.alivePlayers.indexOf(player)
              avatar.targetX =
                this.centerX +
                Math.cos((2 * Math.PI * i) / this.alivePlayers.length) * 300
              avatar.targetY =
                this.centerY +
                Math.sin((2 * Math.PI * i) / this.alivePlayers.length) * 250
            }
          }
        }

        if (
          (this.portals?.has(bodyA.label) && this.avatars?.has(bodyB.label)) ||
          (this.avatars?.has(bodyA.label) && this.portals?.has(bodyB.label))
        ) {
          // when avatar collides with a portal
          const avatarBody = this.avatars?.has(bodyA.label) ? bodyA : bodyB
          const portalBody = this.portals?.has(bodyA.label) ? bodyA : bodyB
          const avatar = this.avatars.get(avatarBody.label)
          const portal = this.portals.get(portalBody.label)

          if (avatar?.portalId === "" && portal?.avatarId === "") {
            //logger.debug(`${avatar.name} is taking portal ${portal.id}`)
            portal.avatarId = avatar.id
            avatar.portalId = portal.id
            Composite.remove(this.engine.world, avatarBody)
            Composite.remove(this.engine.world, portalBody)
            this.bodies.delete(avatar.id)
            this.bodies.delete(portal.id)
          }
        }
      })
    })
  }

  create(
    avatars: MapSchema<PokemonAvatarModel>,
    items: MapSchema<FloatingItem>,
    portals: MapSchema<Portal>,
    symbols: MapSchema<SynergySymbol>
  ) {
    this.avatars = avatars
    this.items = items
    this.portals = portals
    this.symbols = symbols
  }

  initialize(state: GameState, room: GameRoom) {
    const { players, stageLevel } = state
    this.timeElapsed = 0
    this.rotationDirection = 1

    /* A guide carousel is scripted down to which component is on the floor, and
       an encounter rewrites that wholesale - Chansey swaps the item set for
       eggs, Kecleon charges for picks, Castform moves the weather threshold.
       None of that is anything a lesson can teach around, so guides never
       roll one. */
    if (
      state.gameMode !== GameMode.GUIDE &&
      stageLevel in TownEncountersByStage
    ) {
      const encounterWeights = { ...TownEncountersByStage[stageLevel] }
      if (!state.blessingsEnabled) {
        /* Bidoof has nothing to give outside the Wish Festival. Dropping it
           from the weights rather than nulling the roll afterwards keeps the
           other encounters at their intended odds, and keeps the festival rule
           - which normalises over whatever weights it is handed - from ending
           up with a stage that has no encounter at all. */
        delete encounterWeights[TownEncounters.BIDOOF]
        delete encounterWeights[TownEncounters.JIRACHI]
        delete encounterWeights[TownEncounters.WIGGLYTUFF]
      }
      if (state.specialGameRule === SpecialGameRule.MISFITS) {
        for (const encounter of MISFITS_EXCLUDED_ENCOUNTERS) {
          delete encounterWeights[encounter]
        }
      }
      let encounter = randomWeighted(
        encounterWeights,
        state.specialGameRule === SpecialGameRule.TOWN_FESTIVAL ? undefined : 1
      ) as TownEncounter | null
      if (
        encounter != null &&
        state.townEncounters.has(encounter) &&
        state.specialGameRule !== SpecialGameRule.TOWN_FESTIVAL
      ) {
        encounter = null // prevent getting the same encounter twice in a game
      }
      const isMirrorWorldOmen =
        state.hasMirrorWorld && stageLevel === MIRROR_WORLD_OMEN_STAGE
      if (isMirrorWorldOmen) encounter = TownEncounters.SHAYMIN_SKY
      /* FREE_COUPON promises a shop to buy from: if none has come up by the
         time its last chance arrives, force one */
      if (
        (encounter == null || isMirrorWorldOmen) &&
        stageLevel === FREE_COUPON_GUARANTEED_SHOP_STAGE &&
        [...players.values()].some(
          (p) => p.alive && p.blessings?.includes(Blessing.FREE_COUPON)
        ) &&
        (Object.keys(TownEncounterSellPrice) as TownEncounter[]).every(
          (shop) => !state.townEncounters.has(shop)
        )
      ) {
        encounter = pickRandomIn(
          (Object.keys(TownEncountersByStage[stageLevel]) as TownEncounter[])
            .filter((candidate) => candidate in TownEncounterSellPrice)
        )
      }

      if (
        state.specialGameRule === SpecialGameRule.MISFITS &&
        stageLevel === CHIMECHO_CAROUSEL_STAGE
      ) {
        encounter = TownEncounters.CHIMECHO
      }

      state.townEncounter = encounter ?? null
      if (encounter) {
        state.townEncounters.add(encounter)
        if (encounter === TownEncounters.CASTFORM) {
          state.weatherThreshold = 7
        }
        if (encounter === TownEncounters.CHIMECHO) {
          state.pokemonCarousel = true
        }
        if (encounter === TownEncounters.BIDOOF) {
          state.prismaticWishes = true
        }
        if (encounter === TownEncounters.JIRACHI) {
          state.jirachiWishSelection = true
        }
        if (encounter === TownEncounters.WIGGLYTUFF) {
          state.hasGuild = true
        }
        // add a fixed blocked circle collision body around encounter
        const body = Bodies.circle(this.centerX, this.centerY, 20, {
          isStatic: true,
          collisionFilter: {
            mask: 1
          }
        })
        Composite.add(this.engine.world, body)
        this.bodies.set("encounter", body)
      }
    } else {
      state.townEncounter = null
    }

    this.alivePlayers = new Array<Player>()
    players.forEach((p) => {
      if (p.alive) {
        this.alivePlayers.push(p)
      }
    })
    this.alivePlayers.forEach((player, i) => {
      const x =
        this.centerX +
        Math.cos((2 * Math.PI * i) / this.alivePlayers.length) * 300
      const y =
        this.centerY +
        Math.sin((2 * Math.PI * i) / this.alivePlayers.length) * 250
      let retentionDelay =
        (state.townEncounter ? 10000 : 5000) +
        (this.alivePlayers.length - player.rank) * 2000

      if (stageLevel === 0) {
        retentionDelay = 12000
      } else if (PortalCarouselStages.includes(stageLevel)) {
        retentionDelay = 8000
      } else if (stageLevel < 5) {
        retentionDelay = state.townEncounter ? 10000 : 5000
      }

      if (player.isBot) {
        retentionDelay += randomBetween(1000, 6000)
      }

      /* a carousel lock is bought with a specific stage's movement, so it wins
         over Quick Claw when a player holds both */
      if (
        isCarouselLockedForStage(player.blessings, stageLevel) ||
        (state.hasBlessing(player.id, Blessing.ON_WATCH) &&
          ItemCarouselStages.includes(stageLevel))
      ) {
        retentionDelay = CAROUSEL_LOCK_RETENTION_DELAY
      } else if (state.hasBlessing(player.id, Blessing.QUICK_CLAW)) {
        retentionDelay = 0
      }

      const avatar = new PokemonAvatarModel(
        player.id,
        player.avatar,
        x,
        y,
        retentionDelay
      )

      if (player.isBot) {
        avatar.targetX =
          this.centerX +
          Math.cos((2 * Math.PI * i) / this.alivePlayers.length) *
            CAROUSEL_RADIUS_X
        avatar.targetY =
          this.centerY +
          Math.sin((2 * Math.PI * i) / this.alivePlayers.length) *
            CAROUSEL_RADIUS_Y
      }

      this.avatars!.set(avatar.id, avatar)
      const body = Bodies.circle(x, y, AVATAR_RADIUS)
      body.label = avatar.id
      body.collisionFilter.mask = 0 // disable collision until release time
      this.bodies.set(avatar.id, body)
      Composite.add(this.engine.world, body)
    })

    if (PortalCarouselStages.includes(stageLevel)) {
      this.initializePortalCarousel(stageLevel, room)
      room.broadcast(
        Transfer.PRELOAD_MAPS,
        schemaValues(this.portals!).map((p) => p.map)
      )
    } else if (ItemCarouselStages.includes(stageLevel)) {
      this.initializeItemsCarousel(state)
    }

    if (state.townEncounter === TownEncounters.SPINDA) {
      this.rotationDirection = chance(1 / 2) ? 1.5 : -1.5
      for (let i = 0; i < randomBetween(1, 3); i++) {
        room.clock.setTimeout(
          () => {
            room.broadcast(Transfer.NPC_DIALOG, {
              npc: TownEncounters.SPINDA
            })
            this.rotationDirection *= -1
          },
          randomBetween(5000, 14000)
        )
      }
    } else if (state.townEncounter === TownEncounters.REGIROCK) {
      this.alivePlayers.forEach((player) => {
        player.life += 15
      })
    } else if (state.townEncounter === TownEncounters.JIRACHI) {
      this.alivePlayers.forEach((player) => {
        player.maxLife += JIRACHI_LIFE_BONUS
        player.life += JIRACHI_LIFE_BONUS
      })
    } else if (state.townEncounter === TownEncounters.WOBBUFFET) {
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.RECYCLE_TICKET)
      })
    } else if (state.townEncounter === TownEncounters.CROAGUNK) {
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.EXCHANGE_TICKET)
      })
    } else if (state.townEncounter === TownEncounters.MUNCHLAX) {
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.PICNIC_SET)
      })
    } else if (state.townEncounter === TownEncounters.XATU) {
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.TREASURE_BOX)
      })
    } else if (state.townEncounter === TownEncounters.MAKUHITA) {
      const ticket =
        state.stageLevel >= 15
          ? Item.GOLD_DOJO_TICKET
          : state.stageLevel >= 10
            ? Item.SILVER_DOJO_TICKET
            : Item.BRONZE_DOJO_TICKET
      this.alivePlayers.forEach((player) => {
        player.items.push(ticket)
      })
    } else if (state.townEncounter === TownEncounters.MAGNEZONE) {
      state.outlawStage = randomBetween(5, 15)
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.WANTED_NOTICE)
      })
    } else if (state.townEncounter === TownEncounters.KINGAMBIT) {
      const highestLifePlayer = this.alivePlayers.reduce((prev, current) =>
        prev.life > current.life ? prev : current
      )
      highestLifePlayer.items.push(Item.LEADERS_CREST)
    } else if (state.townEncounter === TownEncounters.LAPRAS) {
      this.alivePlayers.forEach((player) => {
        player.items.push(Item.LAPRAS_PASSPORT)
      })
    }
  }

  initializeSecretBazaar(state: GameState) {
    this.walkRoom = SECRET_BAZAAR_LAYOUT
    state.townEncounter = null
    state.hasMirrorWorld =
      canRollMirrorWorld(state) && chance(MIRROR_WORLD_CHANCE)
    // Meowth only marks the Bazaar as open then, the client leaves it out
    state.secretBazaarVisitor = state.hasMirrorWorld
      ? Pkm.MEOWTH
      : pickRandomIn(SecretBazaarVisitors)
    this.isMirrorBazaar = state.hasMirrorWorld
    this.mirrorBazaarStallsLeft = state.hasMirrorWorld
      ? [...MirrorBazaarStallsInOrder]
      : []
    this.mirrorBazaarElapsedMs = 0
    this.walkRoomBotPlans.clear()
    const botSpots = new Map(
      SecretBazaarStalls.map((stall) => [
        stall,
        shuffleArray([...SecretBazaarBotSpots[stall]])
      ])
    )
    // the next bot at this stall takes another spot
    const takeBotSpot = (stall: SecretBazaarStall) => {
      const spots = botSpots.get(stall)!
      const spot = spots.shift()!
      spots.push(spot)
      return walkRoomMapToMiniGame(SECRET_BAZAAR_LAYOUT, spot)
    }

    this.placeWalkRoomAvatars(state, (player) => {
      if (player.isBot && !state.hasMirrorWorld) {
        const nbStalls = chance(SECRET_BAZAAR_BOT_SECOND_THOUGHT_CHANCE) ? 2 : 1
        this.walkRoomBotPlans.set(
          player.id,
          pickNRandomIn(SecretBazaarStalls, nbStalls).map((stall, visit) => ({
            waitMs: randomBetween(
              SECRET_BAZAAR_BOT_MIN_WAIT,
              visit === 0
                ? SECRET_BAZAAR_BOT_MAX_WAIT
                : SECRET_BAZAAR_BOT_MAX_SECOND_WAIT
            ),
            destination: takeBotSpot(stall)
          }))
        )
      }
    })
  }

  // everyone hops in on one row and walks at their own avatar's speed
  placeWalkRoomAvatars(state: GameState, planBot: (player: Player) => void) {
    const layout = this.walkRoom!
    this.alivePlayers = schemaValues(state.players).filter((p) => p.alive)
    this.alivePlayers.forEach((player, i) => {
      // the two middle spots stay free for Chatot and Wigglytuff to run through
      const nbPlayers = this.alivePlayers.length
      const { x, y } = state.hasMirrorWorld
        ? getWalkRoomSpawn(
            layout,
            i < nbPlayers / 2 ? i : i + 2,
            nbPlayers + 2
          )
        : getWalkRoomSpawn(layout, i, nbPlayers)
      const avatar = new PokemonAvatarModel(player.id, player.avatar, x, y, 0)
      avatar.orientation = Orientation.UP
      const { name } = getPokemonCustomFromAvatar(player.avatar)
      avatar.walkSpeedPxPerMs =
        (getPlayerAvatarWalkSpeed(name) * CELL_WIDTH) / 1000
      planBot(player)
      this.avatars!.set(avatar.id, avatar)
    })
  }

  initializeGuild(state: GameState) {
    this.walkRoom = GUILD_LAYOUT
    state.townEncounter = null
    state.guildBountyByPlayerId.clear()
    state.guildBountyClaimedByPlayerId.clear()
    state.isGuildOpen = true
    this.walkRoomBotPlans.clear()
    this.placeWalkRoomAvatars(state, (player) => {
      if (!player.isBot) return
      const bounty = pickRandomIn(GuildBotBounties)
      const { board } = GuildBountyDetails[bounty]
      this.walkRoomBotPlans.set(player.id, [
        {
          waitMs: randomBetween(GUILD_BOT_MIN_WAIT, GUILD_BOT_MAX_WAIT),
          destination: walkRoomMapToMiniGame(
            GUILD_LAYOUT,
            pickRandomIn(GuildBotSpots[board])
          ),
          onDeparture: () => state.guildBountyByPlayerId.set(player.id, bounty)
        }
      ])
    })
  }

  // only from the board the player stands at, and only while it is open
  chooseGuildBounty(state: GameState, playerId: string, bounty: unknown) {
    if (!state.isGuildOpen || typeof bounty !== "string") return
    if (!isGuildBounty(bounty)) return
    const avatar = this.avatars?.get(playerId)
    if (!avatar || !state.players.get(playerId)?.alive) return
    const board = getGuildBoardAt(avatar.x, avatar.y)
    if (board !== GuildBountyDetails[bounty].board) return
    state.guildBountyByPlayerId.set(playerId, bounty)
  }

  stopGuild(state: GameState) {
    this.avatars!.forEach((avatar) => {
      const player = state.players.get(avatar.id)
      if (player?.alive) {
        const bounty =
          getChosenGuildBounty(state, player.id) ??
          pickRandomGuildBounty(getGuildBoardAt(avatar.x, avatar.y))
        state.guildBountyByPlayerId.set(player.id, bounty)
        player.items.push(bounty)
      }
      this.avatars!.delete(avatar.id)
    })
    state.isGuildOpen = false
    this.walkRoom = null
  }

  // no physics bodies here: everyone walks through each other
  updateWalkRoom(dt: number) {
    this.avatars?.forEach((avatar) => {
      if (avatar.action !== PokemonActionState.WALK) {
        this.followWalkRoomBotPlan(avatar, dt)
      }
      // at most one route per tick, however fast a player clicks
      if (avatar.walkDestination) {
        avatar.walkPath = findWalkRoomPath(
          this.walkRoom!,
          avatar,
          avatar.walkDestination
        )
        avatar.walkDestination = null
        avatar.targetX = avatar.x
        avatar.targetY = avatar.y
      }
      let walkLeft = avatar.walkSpeedPxPerMs * dt
      while (walkLeft > 0) {
        const step = Math.min(walkLeft, WALK_ROOM_MAX_STEP)
        walkLeft -= step
        if (!this.walkInWalkRoom(avatar, step)) {
          avatar.action = PokemonActionState.IDLE
          return
        }
      }
      avatar.action = PokemonActionState.WALK
    })
  }

  followWalkRoomBotPlan(avatar: PokemonAvatarModel, dt: number) {
    const plan = this.walkRoomBotPlans.get(avatar.id)
    const nextVisit = plan?.[0]
    if (!nextVisit) return
    nextVisit.waitMs -= dt
    if (nextVisit.waitMs > 0) return
    plan.shift()
    avatar.walkDestination = nextVisit.destination
    nextVisit.onDeparture?.()
  }

  // false once the avatar has arrived or has nowhere left to go
  walkInWalkRoom(avatar: PokemonAvatarModel, step: number): boolean {
    while (
      avatar.walkPath.length > 0 &&
      Math.hypot(avatar.targetX - avatar.x, avatar.targetY - avatar.y) < 1
    ) {
      const corner = avatar.walkPath.shift()!
      avatar.targetX = corner.x
      avatar.targetY = corner.y
    }
    const distanceX = avatar.targetX - avatar.x
    const distanceY = avatar.targetY - avatar.y
    const distance = Math.hypot(distanceX, distanceY)
    if (distance < 1) return false
    const walked = Math.min(distance, step)
    const next = getWalkRoomStep(
      this.walkRoom!,
      avatar.x + (distanceX / distance) * walked,
      avatar.y + (distanceY / distance) * walked
    )
    const distanceLeft = next
      ? Math.hypot(avatar.targetX - next.x, avatar.targetY - next.y)
      : distance
    if (!next || distance - distanceLeft < walked * 0.05) {
      avatar.walkPath = []
      avatar.targetX = avatar.x
      avatar.targetY = avatar.y
      return false
    }
    avatar.orientation = getOrientation(0, 0, distanceX, -distanceY)
    avatar.x = next.x
    avatar.y = next.y
    return true
  }

  updateMirrorBazaar(state: GameState, dt: number) {
    this.mirrorBazaarElapsedMs += dt
    while (
      this.mirrorBazaarStallsLeft.length > 0 &&
      this.mirrorBazaarElapsedMs >=
        MirrorBazaarGiftTimes[this.mirrorBazaarStallsLeft[0]] +
          MIRROR_BAZAAR_GIFT_FLIGHT_MS
    ) {
      this.grantNextMirrorBazaarGift(state)
    }
  }

  grantNextMirrorBazaarGift(state: GameState) {
    const stall = this.mirrorBazaarStallsLeft.shift()!
    state.players.forEach((player) => {
      if (player.alive) grantMirrorBazaarGift(stall, player, state)
    })
  }

  stopSecretBazaar(state: GameState, room: GameRoom) {
    if (this.isMirrorBazaar) {
      this.isMirrorBazaar = false
      while (this.mirrorBazaarStallsLeft.length > 0) {
        this.grantNextMirrorBazaarGift(state)
      }
      this.avatars!.clear()
      state.secretBazaarVisitor = ""
      this.walkRoom = null
      return
    }
    this.avatars!.forEach((avatar) => {
      const player = state.players.get(avatar.id)
      const stall =
        getSecretBazaarStallAt(avatar.x, avatar.y) ??
        pickRandomIn([...SecretBazaarStalls])
      if (player?.alive) {
        grantSecretBazaarReward(stall, player, state, room)
      }
      this.avatars!.delete(avatar.id)
    })
    state.secretBazaarVisitor = ""
    this.walkRoom = null
  }

  initializeItemsCarousel(state: GameState) {
    const items = this.pickRandomItems(state)
    const pokemons = state.pokemonCarousel
      ? this.drawCarouselPokemons(state, items.length)
      : []

    for (let j = 0; j < items.length; j++) {
      const x = this.centerX + Math.cos((Math.PI * 2 * j) / items.length) * 100
      const y = this.centerY + Math.sin((Math.PI * 2 * j) / items.length) * 90
      const name = items[j]
      const pkm = pokemons[j]
      const floatingItem = new FloatingItem(name, x, y, j)
      if (pkm) floatingItem.pkm = pkm
      this.items?.set(floatingItem.id, floatingItem)
      /* the client centres the pair on the Pokemon and hangs the item off its
         shoulder, so the grab zone is the Pokemon rather than the item disc */
      const body = Bodies.circle(x, y, pkm ? 28 : 20)
      body.label = floatingItem.id
      body.isSensor = true
      this.bodies.set(floatingItem.id, body)
      Composite.add(this.engine.world, body)
    }
  }

  /* Carousel Pokemon are real copies taken out of the lobby pool, so every one
     that nobody grabs has to find its way back in stop(). Regional pools are
     per-player and the carousel is shared, so only the non-regional pool is
     ever touched. */
  drawCarouselPokemons(state: GameState, nbSlots: number): Pkm[] {
    const rarities = getCarouselPokemonRarities(state.stageLevel, nbSlots)
    const drawn: Pkm[] = []
    rarities.forEach((rarity) => {
      drawn.push(
        state.specialGameRule === SpecialGameRule.MISFITS
          ? this.drawMisfitsCarouselPokemon(rarity, drawn)
          : this.drawCarouselPokemon(state, rarity, drawn)
      )
    })
    return drawn
  }

  // Misfits draws 2 STAR units outside the pool, so none go back to it
  drawMisfitsCarouselPokemon(rarity: Rarity, alreadyDrawn: Pkm[]): Pkm {
    const candidates = PRECOMPUTED_POKEMONS_PER_RARITY[rarity].filter(
      (pkm) => getPokemonData(pkm).stars === 2
    )
    const unseen = candidates.filter(
      (pkm) => !alreadyDrawn.some((d) => PkmFamily[d] === PkmFamily[pkm])
    )
    return pickRandomIn(unseen.length > 0 ? unseen : candidates) ?? Pkm.DITTO
  }

  drawCarouselPokemon(
    state: GameState,
    rarity: Rarity,
    alreadyDrawn: Pkm[]
  ): Pkm {
    /* a slot the pool cannot fill still has to carry something, or the item on
       it looks like a bug next to eight Pokemon. Ditto is SPECIAL rarity, so it
       is drawn from no pool and returns to none either */
    const pool = state.shop.getPool(rarity)
    if (!pool || pool.length === 0) return Pkm.DITTO

    // a duplicate species wastes a slot, but an empty slot wastes a pick
    const unseen = pool.filter(
      (pkm) => !alreadyDrawn.some((d) => PkmFamily[d] === PkmFamily[pkm])
    )
    const picked = pickRandomIn(unseen.length > 0 ? unseen : pool)
    pool.splice(pool.indexOf(picked), 1)
    return picked
  }

  returnCarouselPokemonToPool(state: GameState, pkm: Pkm) {
    // Misfits draws its carousel Pokemon outside the pool
    if (state.specialGameRule === SpecialGameRule.MISFITS) return
    state.shop.getPool(getPokemonData(pkm).rarity)?.push(pkm)
  }

  initializePortalCarousel(stageLevel: number, room: GameRoom) {
    const nbPortals = clamp(this.alivePlayers.length + 1, 3, 9)
    for (let i = 0; i < nbPortals; i++) {
      const x = this.centerX + Math.cos((Math.PI * 2 * i) / nbPortals) * 115
      const y = this.centerY + Math.sin((Math.PI * 2 * i) / nbPortals) * 115
      const portal = new Portal(x, y, i)
      this.portals?.set(portal.id, portal)
      const body = Bodies.circle(x, y, 30)
      body.label = portal.id
      body.isSensor = true
      this.bodies.set(portal.id, body)
      Composite.add(this.engine.world, body)
    }

    this.pickRandomSynergySymbols(stageLevel, room)
  }

  update(dt: number) {
    if (this.walkRoom) {
      this.updateWalkRoom(dt)
      return
    }
    this.timeElapsed += dt * this.rotationDirection
    Engine.update(this.engine, dt)
    this.avatars?.forEach((a) => {
      if (a.timer > 0) {
        a.timer = a.timer - dt
      }
    })
    this.bodies.forEach((body, id) => {
      if (
        body.position.x < 0 ||
        body.position.x > 720 ||
        body.position.y < 0 ||
        body.position.y > 590
      ) {
        // prevent going out of bounds in case of lag
        Body.setPosition(body, {
          x: clamp(body.position.x, -50 + AVATAR_RADIUS, 740 - AVATAR_RADIUS),
          y: clamp(body.position.y, -70 + AVATAR_RADIUS, 540 - AVATAR_RADIUS)
        })
      }
      if (this.avatars?.has(id)) {
        const avatar = this.avatars.get(id)!
        avatar.x = body.position.x
        avatar.y = body.position.y
        this.updatePlayerVector(id)
      } else if (this.items?.has(id)) {
        const item = this.items.get(id)!
        item.x = body.position.x
        item.y = body.position.y
      } else if (this.portals?.has(id)) {
        const portal = this.portals.get(id)!
        portal.x = body.position.x
        portal.y = body.position.y
        const symbols = this.symbolsByPortal.get(portal.id) ?? []
        symbols.forEach((symbol) => {
          symbol.x =
            portal.x +
            Math.cos(
              this.timeElapsed * SYMBOL_ROTATION_SPEED +
                (Math.PI * 2 * symbol.index) / symbols.length
            ) *
              25
          symbol.y =
            portal.y +
            Math.sin(
              this.timeElapsed * SYMBOL_ROTATION_SPEED +
                (Math.PI * 2 * symbol.index) / symbols.length
            ) *
              25
        })
      }
    })
  }

  pickRandomItems(state: GameState): Item[] {
    const stageLevel = state.stageLevel
    const encounter = state.townEncounter
    const items: Item[] = []


    let nbItemsToPick = clamp(this.alivePlayers.length + 3, 5, 9)
    let maxCopiesPerItem = 2
    let itemsSet: readonly Item[] = ItemComponentsNoFossilOrScarf

    if (stageLevel >= 20) {
      // Carousels after stage 20 propose full items and no longer components, and have one more proposition
      nbItemsToPick += 1
      maxCopiesPerItem = 1
      itemsSet = CraftableItemsNoScarves
    }

    if (encounter === TownEncounters.LUDICOLO) {
      itemsSet = SevenTreasures
      maxCopiesPerItem = 2
    }

    if (encounter === TownEncounters.KECLEON) {
      const topSynergies = schemaValues(state.players).flatMap((p) =>
        p.synergies.getTopSynergies(3)
      )
      itemsSet = SynergyItems.filter(
        (i) =>
          !isIn(MemoryDiscs, i) &&
          i !== Item.SHINY_STONE &&
          isIn(topSynergies, SynergyGivenByItem[i])
      )
      maxCopiesPerItem = 2
    }

    if (encounter === TownEncounters.KANGASKHAN) {
      itemsSet = CraftableNoStonesOrScarves
      maxCopiesPerItem = 1
    }

    if (encounter === TownEncounters.ELECTIVIRE) {
      itemsSet = Tools
      maxCopiesPerItem = 2
    }

    if (encounter === TownEncounters.CHANSEY) {
      itemsSet = [Item.EGG_FOR_SELL]
      nbItemsToPick = this.alivePlayers.length
      maxCopiesPerItem = 99
    }

    if (encounter === TownEncounters.DUSKULL) {
      items.push(
        Item.GIMMIGHOUL_COIN,
        Item.GIMMIGHOUL_COIN,
        Item.GIMMIGHOUL_COIN,
        Item.GIMMIGHOUL_COIN
      )
    }

    if (encounter === TownEncounters.MEOWTH) {
      items.push(
        Item.AMULET_COIN,
        Item.AMULET_COIN,
        Item.AMULET_COIN,
        Item.AMULET_COIN
      )
    }

    if (encounter === TownEncounters.CINCCINO) {
      items.push(
        Item.SILK_SCARF,
        Item.SILK_SCARF,
        Item.SILK_SCARF,
        Item.SILK_SCARF
      )
    }

    if (encounter === TownEncounters.SABLEYE) {
      items.push(...pickNRandomIn(SynergyGems, 4))
    }

    if (encounter === TownEncounters.CASTFORM) {
      const nbUmbrellas = Math.ceil(this.alivePlayers.length / 2)
      for (let i = 0; i < nbUmbrellas; i++) {
        items.push(Item.UTILITY_UMBRELLA)
      }
    }

    for (let j = 0; j < nbItemsToPick; j++) {
      let item,
        count,
        tries = 0
      do {
        item = pickRandomIn(itemsSet)
        count = items.filter((i) => i === item).length
        tries++
      } while (count >= maxCopiesPerItem && tries < 10)
      items.push(item)
    }

    if (itemsSet === CraftableItemsNoScarves) {
      while (items.filter((i) => isIn(SynergyStones, i)).length > 4) {
        // ensure that there are at most 4 synergy stones in the carousel
        const index = items.findIndex((i) => isIn(SynergyStones, i))
        items[index] = pickRandomIn(CraftableNoStonesOrScarves)
      }
    } else if (itemsSet === ItemComponentsNoFossilOrScarf && chance(0.8)) {
      // max 1 random fossil stone
      items.push(Item.FOSSIL_STONE)
    }

    /* A guide carousel is still rolled, but the component the lesson tells the
       player to take has to actually be on the floor - and the one the replay
       says is gone has to actually be gone. */
    const guideExclusions = getGuideCarouselExclusions(state)
    if (guideExclusions.length > 0) {
      for (let i = 0; i < items.length; i++) {
        if (!isIn(guideExclusions, items[i])) continue
        items[i] = pickRandomIn(
          ItemComponentsNoFossilOrScarf.filter(
            (c) => !isIn(guideExclusions, c)
          )
        )
      }
    }
    const guideTarget = getGuideCarouselTarget(state)
    if (guideTarget && !items.includes(guideTarget)) {
      items[0] = guideTarget
    }

    return shuffleArray(items)
  }

  pickRandomSynergySymbols(stageLevel: number, room: GameRoom) {
    if (stageLevel === 0) {
      const symbols = pickNRandomIn(
        SynergyArray.filter((type) => !isWishOnlySynergy(type)),
        3 * ((this.avatars?.size ?? 8) + 1)
      )
      //logger.debug(`symbols chosen for player ${player.name}`, symbols)
      symbols.forEach((type, i) => {
        const symbol = new SynergySymbol(this.centerX, this.centerY, type, i)
        this.symbols?.set(symbol.id, symbol)
      })
    } else {
      this.avatars?.forEach((avatar) => {
        const player = this.alivePlayers.find((p) => p.id === avatar.id)!
        const synergiesUsable = Object.values(Synergy).filter((type) => {
          if (type === Synergy.BABY && stageLevel === 20) return false // no baby legendaries
          return !isWishOnlySynergy(type)
        })
        const synergiesTiers: [Synergy, number][] = Array.from(
          player.synergies
        )
          .filter(([type, value]) => synergiesUsable.includes(type))
          .map(([type, value]) => {
            let tier = getSynergyTier(player.synergies, type)
            // lowering down low thresholds synergies
            if (type === Synergy.LIGHT) {
              tier = [0, 1, 1, 2, 3][tier]
            }
            if (type === Synergy.FLORA) {
              tier = [0, 1, 2, 3, 3][tier]
            }
            if (stageLevel === 20 && type === Synergy.GOURMET) {
              // not enough legendaries of that type
              tier = max(2)(tier)
            }
            return [type, tier] as [Synergy, number]
          })
          .sort(([typeA, tierA], [typeB, tierB]) => {
            const levelA = player.synergies.get(typeA) ?? 0
            const levelB = player.synergies.get(typeB) ?? 0
            if (tierA !== tierB) {
              return tierB - tierA
            } else if (levelA !== levelB) {
              return levelB - levelA
            } else {
              // favor synergies with the least distribution (should be at the end of the list)
              return SynergyArray.indexOf(typeB) - SynergyArray.indexOf(typeA)
            }
          })

        /*logger.debug(
          "Synergies sorted",
          synergiesTriggerLevels.map(([t, l]) => `${t}:${l}`).join(", ")
        )*/

        let candidatesSymbols: Synergy[] = []
        const MIN_SYMBOLS_POOL_SIZE = 4
        const MAX_SYMBOLS_POOL_SIZE = 7
        const MAX_SYMBOLS_OF_THE_SAME_TYPE = this.alivePlayers.length
        const getNbOfType = (type: Synergy) =>
          candidatesSymbols.filter((t) => t === type).length

        synergiesTiers.forEach(([type, level]) => {
          // add as many symbols as synergy levels reached
          if (getNbOfType(type) >= MAX_SYMBOLS_OF_THE_SAME_TYPE) return
          candidatesSymbols.push(...new Array(level).fill(type))
        })
        //logger.debug("symbols from synergies", candidatesSymbols)
        if (candidatesSymbols.length < MIN_SYMBOLS_POOL_SIZE) {
          // complete with random other incomplete synergies
          const incompleteSynergies = synergiesTiers
            .filter(
              ([type, level]) =>
                level === 0 &&
                player.synergies.get(type)! > 0 &&
                getNbOfType(type) < MAX_SYMBOLS_OF_THE_SAME_TYPE
            )
            .map(([type, _level]) => type)
          candidatesSymbols.push(
            ...pickNRandomIn(
              incompleteSynergies,
              MIN_SYMBOLS_POOL_SIZE - candidatesSymbols.length
            )
          )
          /*logger.debug(
            "completing symbols with incomplete synergies",
            incompleteSynergies
          )*/
        }
        while (candidatesSymbols.length < MIN_SYMBOLS_POOL_SIZE) {
          // if still incomplete, complete with random
          candidatesSymbols.push(
            pickRandomIn(
              synergiesUsable.filter(
                (type) => getNbOfType(type) < MAX_SYMBOLS_OF_THE_SAME_TYPE
              )
            )
          )
          /*logger.debug(
            "completing symbols with random synergies",
            candidatesSymbols
          )*/
        }

        candidatesSymbols = candidatesSymbols.slice(0, MAX_SYMBOLS_POOL_SIZE)
        //logger.debug("final candidates symbols", candidatesSymbols)
        const symbols = pickNRandomIn(candidatesSymbols, NB_SYMBOLS_PER_PLAYER)
        //logger.debug(`symbols chosen for player ${player.name}`, symbols)
        symbols.forEach((type, i) => {
          const symbol = new SynergySymbol(avatar.x, avatar.y, type, i)
          this.symbols?.set(symbol.id, symbol)
        })
      })
    }

    // randomly distribute symbols across portals
    const portalIds = shuffleArray(schemaKeys(this.portals!))
    const symbols = shuffleArray(schemaValues(this.symbols!))
    this.symbolsByPortal = new Map()

    symbols.forEach((symbol, i) => {
      const portalId = portalIds[i % portalIds.length]
      this.symbolsByPortal.set(portalId, [
        ...(this.symbolsByPortal.get(portalId) ?? []),
        symbol
      ])
      room.clock.setTimeout(
        () => {
          symbol.index = Math.floor(i / portalIds.length)
          symbol.portalId = portalId
        },
        1500 * (i / symbols.length)
      )
    })

    // assign a map to each portal
    const maps = new Set(Object.values(DungeonPMDO))

    /* A lesson's whole comp depends on its synergy being available in the
       region, so every portal in a guide leads somewhere that has it. Every
       synergy appears in at least eleven regions, so there is always more than
       enough to go round. */
    const guideSynergy = getGuideRegionSynergy(room.state)
    if (guideSynergy) {
      for (const map of [...maps]) {
        if (!RegionDetails[map].synergies.includes(guideSynergy)) {
          maps.delete(map)
        }
      }
    }
    this.portals?.forEach((portal) => {
      const symbols = this.symbolsByPortal.get(portal.id)
      const portalSynergies = (symbols ?? []).map((s) => s.synergy)
      let nbMaxInCommon = 0,
        candidateMaps: DungeonPMDO[] = []
      maps.forEach((map) => {
        const synergies = RegionDetails[map].synergies
        const inCommon = synergies.filter((s) => portalSynergies.includes(s))

        if (inCommon.length > nbMaxInCommon) {
          nbMaxInCommon = inCommon.length
          candidateMaps = [map]
        } else if (inCommon.length === nbMaxInCommon) {
          candidateMaps.push(map)
        }
      })

      portal.map = pickRandomIn(candidateMaps)
      maps.delete(portal.map) // a map can't be taken twice
    })
  }

  applyVector(id: string, x: number, y: number, encounter?: TownEncounter | null) {
    const avatar = this.avatars?.get(id)
    if (this.isMirrorBazaar) return
    if (this.walkRoom) {
      if (!avatar || !Number.isFinite(x) || !Number.isFinite(y)) return
      avatar.walkDestination = clampToWalkRoomFloor(
        this.walkRoom,
        avatar.x + x,
        avatar.y - y
      )
      return
    }
    if (avatar && avatar.timer <= 0) {
      const isSpinda = encounter === TownEncounters.SPINDA
      avatar.targetX = avatar.x + (isSpinda ? -x : x)
      avatar.targetY = avatar.y - (isSpinda ? -y : y)
      this.updatePlayerVector(id)
    }
  }

  updatePlayerVector(id: string) {
    const avatar = this.avatars?.get(id)
    const body = this.bodies.get(id)
    if (body && avatar && avatar.timer <= 0) {
      if (!avatar.itemId) {
        body.collisionFilter.mask = 1 // activate collision if moving avatar without item
      }

      const distanceToTarget = Math.sqrt(
        (avatar.targetX - avatar.x) ** 2 + (avatar.targetY - avatar.y) ** 2
      )
      if (distanceToTarget > PLAYER_VELOCITY) {
        avatar.action = PokemonActionState.WALK
        let moveVector = Vector.sub(
          Vector.create(avatar.targetX, avatar.targetY),
          Vector.create(avatar.x, avatar.y)
        )
        avatar.orientation = getOrientation(
          0,
          0,
          moveVector.x,
          -1 * moveVector.y
        )
        moveVector = Vector.normalise(moveVector)
        moveVector = Vector.mult(moveVector, PLAYER_VELOCITY)
        Body.setVelocity(body, moveVector)
      } else {
        avatar.action = PokemonActionState.IDLE
        Body.setVelocity(body, Vector.create(0, 0))
      }
    }
  }

  grantCarouselPokemon(player: Player, pkm: Pkm, room: GameRoom): boolean {
    const pokemon = PokemonFactory.createPokemonFromName(pkm, player)
    const hasSpaceOnBench =
      getFreeSpaceOnBench(player.board, getBenchSize(player.blessings)) > 0 ||
      (pokemon.evolutionRule?.type === EvolutionRuleType.COUNT &&
        EvolutionManager.canEvolveIfGettingOne(pokemon, player))
    if (!hasSpaceOnBench) return false

    pokemon.positionX = getFirstAvailablePositionInBench(player.board, getBenchSize(player.blessings)) ?? -1
    pokemon.positionY = 0
    player.board.set(pokemon.id, pokemon)
    pokemon.onAcquired(player)
    room.checkEvolutionsAfterPokemonAcquired(player.id)
    return true
  }

  stop(state: GameState, room: GameRoom) {
    const players: MapSchema<Player> = state.players
    const encounter = state.townEncounter
    // every carousel Pokemon not landing on a real board goes back in the pool
    const grantedPokemonItemIds = new Set<string>()
    this.bodies.forEach((body, key) => {
      Composite.remove(this.engine.world, body)
      this.bodies.delete(key)
    })
    this.avatars!.forEach((avatar) => {
      const player = players.get(avatar.id)
      if (
        avatar.itemId === "" &&
        player &&
        !player.isBot &&
        this.items &&
        !(
          encounter &&
          encounter in TownEncounterSellPrice &&
          state.specialGameRule !== SpecialGameRule.TOWN_FESTIVAL
        )
      ) {
        // give a random item if none was taken
        const remainingItems = [...this.items.entries()].filter(
          ([_itemId, item]) => item.avatarId === ""
        )
        if (remainingItems.length > 0) {
          avatar.itemId = pickRandomIn(remainingItems)[0]
        }
      }

      if (avatar.portalId === "") {
        // random propositions if no portal was taken
        avatar.portalId = "random"
        if (state.stageLevel === 0 && this.portals) {
          // for initial portal, force to pick one of the portals not taken
          avatar.portalId = pickRandomIn(
            schemaValues(this.portals).filter((p) => p.avatarId === "")
          ).id
        }
      }

      if (avatar.itemId) {
        const item = this.items?.get(avatar.itemId)
        if (item && player && !player.isBot) {
          if (item.name === Item.EGG_FOR_SELL) {
            giveRandomEgg(player, false, state)
          } else if (item.name === Item.GIMMIGHOUL_COIN) {
            player.items.push(item.name)
            player.addMoney(5, true, null)
          } else if (isIn(SynergyGems, item.name)) {
            const type = SynergyGivenByGem[item.name]
            player.bonusSynergies.set(
              type,
              (player.bonusSynergies.get(type) ?? 0) + 1
            )
            player.items.push(item.name)
            player.updateSynergies()
          } else {
            player.items.push(item.name)
          }

          if (
            item.pkm !== Pkm.DEFAULT &&
            this.grantCarouselPokemon(player, item.pkm, room)
          ) {
            grantedPokemonItemIds.add(item.id)
          }
        }
      }

      if (player && PortalCarouselStages.includes(state.stageLevel)) {
        if (avatar.portalId && this.portals?.has(avatar.portalId)) {
          const portal = this.portals.get(avatar.portalId)!
          const newMap = getWaterFountainPortalMap(player, portal.map, [
            ...schemaValues(this.portals).map((p) => p.map)
          ])
          if (newMap && newMap !== player.map) {
            const previousMap = player.map
            player.map = newMap
            player.regions.push(newMap)
            player.updateRegionalPool(state, true, previousMap)
            grantRegionalTreasuresOnRegionChange(player)
            const newBerryTreeTypes = pickNRandomIn(NonSpecialBerries, 3)
            for (let i = 0; i < player.berryTreesType.length; i++) {
              player.berryTreesType[i] = newBerryTreeTypes[i]
              player.berryTreesStages[i] = getBerryTreeStageOnceEmptied(player)
            }
          }
        }

        const symbols = this.symbolsByPortal.get(avatar.portalId) ?? []
        const portalSynergies = symbols.map((s) => s.synergy)
        state.shop.assignUniquePropositions(player, state, portalSynergies)
      }

      this.avatars!.delete(avatar.id)
    })

    if (this.items) {
      this.items.forEach((item) => {
        if (item.pkm !== Pkm.DEFAULT && !grantedPokemonItemIds.has(item.id)) {
          this.returnCarouselPokemonToPool(state, item.pkm)
        }
        this.items!.delete(item.id)
      })
    }

    if (this.portals) {
      this.portals.forEach((portal) => {
        this.portals!.delete(portal.id)
      })
    }

    if (this.symbols) {
      this.symbols.forEach((symbol) => {
        this.symbols!.delete(symbol.id)
      })
    }

    if (state.townEncounter === TownEncounters.CHATOT) {
      const candidateMissions = MissionOrders.filter((m) =>
        state.shinyEncounter ? m !== Item.MISSION_ORDER_GOLD : true
      )
      this.alivePlayers.forEach((player) => {
        player.choices.push(
          new PlayerChoice({
            type: "mission_order",
            items: pickNRandomIn(candidateMissions, 3)
          })
        )
      })
    }
  }
}
