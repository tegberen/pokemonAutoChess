import type { MapSchema } from "@colyseus/schema"
import { t as tBase} from "i18next"
const t = tBase as any
import Phaser from "phaser"
import {
  DAILY_DUEL_ROOM_NAME,
  GUILD_LAYOUT,
  GUILD_MAP_ORIGIN_Y,
  GUILD_MAP_SCALE,
  GuildHostPositions,
  getGuildBoardAt,
  getSecretBazaarHeal,
  getSecretBazaarStallAt,
  isMirrorBazaarOpen,
  isWalkRoomOpen,
  ItemCarouselStages,
  MIRROR_BAZAAR_DURATION,
  MIRROR_BAZAAR_GIFT_FLIGHT_MS,
  MIRROR_WORLD_HEAL,
  MirrorBazaarGiftTimes,
  MirrorBazaarStallsInOrder,
  MirrorBazaarVendorPositions,
  SECRET_BAZAAR_HOST_POSITION,
  SECRET_BAZAAR_MAP_SCALE,
  SECRET_BAZAAR_VISITOR_POSITION,
  type SecretBazaarStall,
  SecretBazaarStalls,
  SecretBazaarVendorPositions,
  type SecretBazaarVisitor,
  TownEncounterSellPrice,
  walkRoomMapToWorld
} from "../../../../config"
import type GameState from "../../../../rooms/states/game-state"
import {
  Emotion,
  type IFloatingItem,
  type IPokemonAvatar,
  type IPortal,
  type ISynergySymbol,
  Transfer
} from "../../../../types"
import { Blessing } from "../../../../types/enum/Blessing"
import { Orientation, PokemonActionState } from "../../../../types/enum/Game"
import { Item } from "../../../../types/enum/Item"
import { Pkm, PkmIndex } from "../../../../types/enum/Pokemon"
import { SpecialGameRule } from "../../../../types/enum/SpecialGameRule"
import {
  type TownEncounter,
  TownEncounters
} from "../../../../types/enum/TownEncounter"
import type { ILeaderboardInfo } from "../../../../types/interfaces/LeaderboardInfo"
import type { NpcDialog } from "../../../../types/strings/NpcDialog"
import { getRankLabel } from "../../../../types/strings/Strings"
import { getPokemonCustomFromAvatar } from "../../../../utils/avatar"
import { SPECIAL_NPC_X, SPECIAL_NPC_Y } from "./board-manager"
import { logger } from "../../../../utils/logger"
import { clamp } from "../../../../utils/number"
import { schemaKeys } from "../../../../utils/schemas"
import { playSound, SOUNDS } from "../../pages/utils/audio"
import {
  transformMiniGameXCoordinate,
  transformMiniGameYCoordinate
} from "../../pages/utils/utils"
import store from "../../stores"
import { setGuildBoardInFront } from "../../stores/GameStore"
import type AnimationManager from "../animation-manager"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { FloatingItemContainer } from "./floating-item-container"
import { GameDialog } from "./game-dialog"
import { syncWalkAnimationRate } from "./player-avatars-manager"
import PokemonAvatar from "./pokemon-avatar"
import PokemonSpecial from "./pokemon-special"
import { Portal, SynergySymbol } from "./portal"

const WALK_ROOM_HOP_IN_INTERVAL = 100
const GUILD_BACKDROP_COLOR = 0x302820
// the countdown shows 0 for the last 500 ms, so the map is black by the switch
const SECRET_BAZAAR_FADE_OUT_MS = 450
const SECRET_BAZAAR_REWARD_SOUND_DELAY_MS = 200
// long enough for the reward sound to ring out in the dark
const SECRET_BAZAAR_BLACK_HOLD_MS = 450
const SECRET_BAZAAR_FADE_IN_MS = 900
const MIRROR_BAZAAR_CATCH_INTERVAL_MS = 125
const MIRROR_BAZAAR_GIFT_SIZE = 36
// its picture leaves more room around the bag than the other gifts do
const MIRROR_BAZAAR_BAG_SIZE = 48
const MirrorBazaarMessengers = [
  {
    name: Pkm.CHATOT,
    from: [504, 372],
    to: [488, 268],
    start: 1500,
    end: 3300
  },
  {
    name: Pkm.WIGGLYTUFF,
    from: [504, 384],
    to: [522, 272],
    start: 2000,
    end: 4000
  }
] as const
const MIRROR_BAZAAR_NEWS_MS = 3400
const MIRROR_BAZAAR_ANSWER_MS = 7000
const MirrorBazaarGiftSprites: Record<SecretBazaarStall, string[]> = {
  [Pkm.MIME_JR]: [Item.ORAN_BERRY, Item.SITRUS_BERRY],
  [Pkm.SHEDINJA]: [Item.LAPRAS_PASSPORT],
  [Pkm.LICKILICKY]: [Item.RECYCLE_TICKET, Item.EXCHANGE_TICKET],
  [Pkm.SWALOT]: ["FORAGE_BAG"]
}
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

export default class MinigameManager {
  pokemons: Map<string, PokemonAvatar>
  items: Map<string, FloatingItemContainer>
  portals: Map<string, Portal>
  symbols: Map<string, SynergySymbol>
  uid: string
  scene: GameScene
  display: boolean
  animationManager: AnimationManager
  villagers: PokemonSpecial[] = []
  eventNpcVillager: PokemonSpecial | null = null
  townDecorations: Phaser.GameObjects.GameObject[] = []
  mirrorBazaarTimers: Phaser.Time.TimerEvent[] = []
  encounterDescription: GameDialog | null = null
  secretBazaarStallShown: SecretBazaarStall | null = null
  secretBazaarThankingStall: SecretBazaarStall | null = null
  isSecretBazaarClosing = false

  constructor(
    scene: GameScene,
    animationManager: AnimationManager,
    uid: string,
    existingState: GameState
  ) {
    this.pokemons = new Map<string, PokemonAvatar>()
    this.items = new Map<string, FloatingItemContainer>()
    this.portals = new Map<string, Portal>()
    this.symbols = new Map<string, SynergySymbol>()
    this.uid = uid
    this.scene = scene
    this.display = false
    this.animationManager = animationManager
    this.buildPokemons(existingState.avatars)
    this.buildItems(existingState.floatingItems)
    this.buildPortals(
      existingState.portals,
      existingState.symbols,
      existingState.avatars
    )

    this.scene.room?.onMessage(
      Transfer.NPC_DIALOG,
      (message: { npc: Pkm; dialog: NpcDialog }) => this.onNpcDialog(message)
    )
  }

  dispose() {
    this.villagers.forEach((villager) => {
      if (villager) {
        villager.destroy()
      }
    })
    this.villagers = []
    this.eventNpcVillager = null
    this.mirrorBazaarTimers.forEach((timer) => timer.remove())
    this.mirrorBazaarTimers = []
    this.townDecorations.forEach((decoration) => decoration?.destroy())
    this.townDecorations = []
    this.encounterDescription?.destroy()
    this.encounterDescription = null
  }

  update() {
    const interpolatePosition =
      (min = 0.2, max = min, acceleration = 100) =>
      (item) => {
        if (!item.data) return
        const { serverX, serverY } = item.data.values
        item.x = Phaser.Math.Linear(
          item.x,
          serverX,
          clamp(acceleration / Math.abs(serverX - item.x), min, max)
        )
        item.y = Phaser.Math.Linear(
          item.y,
          serverY,
          clamp(acceleration / Math.abs(serverY - item.y), 0.05, 0.25)
        )
      }
    this.pokemons.forEach(interpolatePosition(0.2))
    this.items.forEach(interpolatePosition(0.05, 0.25, 100))
    this.portals.forEach(interpolatePosition(0.05, 0.25, 100))
    this.symbols.forEach(interpolatePosition(0.02, 0.25, 50))
    this.updateSecretBazaarDescription()
    this.thankSecretBazaarCustomer()
    this.closeSecretBazaar()
    this.updateGuildBoardInFront()
  }

  updateGuildBoardInFront() {
    const state = this.scene.room?.state
    if (!state?.isGuildOpen) return
    const avatar = state.avatars.get(this.uid)
    const board = avatar ? getGuildBoardAt(avatar.x, avatar.y) : null
    if (board === store.getState().game.guildBoardInFront) return
    store.dispatch(setGuildBoardInFront(board))
  }

  buildPokemons(avatars: MapSchema<IPokemonAvatar, string>) {
    avatars.forEach((pkm) => {
      if (pkm.portalId === "") {
        // we dont show pokemon if it has already taken a portal
        this.addPokemon(pkm, false)
      }
    })
  }

  buildItems(items: MapSchema<IFloatingItem, string>) {
    items.forEach((item) => {
      this.addItem(item)
    })
  }

  buildPortals(
    portals: MapSchema<IPortal, string>,
    symbols: MapSchema<ISynergySymbol, string>,
    avatars: MapSchema<IPokemonAvatar, string>
  ) {
    const portalsTaken = new Set<string>()
    avatars.forEach((avatar) => {
      if (avatar.portalId) {
        portalsTaken.add(avatar.portalId)
      }
    })
    portals.forEach((portal) => {
      if (portalsTaken.has(portal.id) === false) {
        this.addPortal(portal)
      }
    })
    symbols.forEach((symbol) => {
      if (portalsTaken.has(symbol.portalId) === false) {
        this.addSymbol(symbol)
      }
    })
  }

  getVector(x: number, y: number) {
    const avatar = this.pokemons.get(this.uid)
    if (avatar) {
      return {
        x: x - avatar.x,
        y: y - avatar.y
      }
    } else {
      return { x: 0, y: 0 }
    }
  }

  /* Floating Items */

  addItem(item: IFloatingItem) {
    const it = new FloatingItemContainer(
      this,
      item.id,
      transformMiniGameXCoordinate(item.x),
      transformMiniGameYCoordinate(item.y),
      item.name,
      item.pkm
    )
    this.items.set(it.id, it)
  }

  removeItem(itemToRemove: IFloatingItem) {
    const itemUI = this.items.get(itemToRemove.id)
    if (itemUI) {
      itemUI.destroy()
    }
    this.items.delete(itemToRemove.id)
  }

  changeItem(item: IFloatingItem, field: string, value: string | number) {
    const itemUI = this.items.get(item.id)
    const coordinate =
      typeof value === "number" ? value : Number.parseFloat(value)
    if (itemUI) {
      switch (field) {
        case "x":
          itemUI.setData("serverX", transformMiniGameXCoordinate(coordinate))
          break

        case "y":
          itemUI.setData("serverY", transformMiniGameYCoordinate(coordinate))
          break

        case "avatarId":
          itemUI.onGrab(value)
      }
    }
  }

  /* Portals */
  addPortal(portal: IPortal) {
    const p = new Portal(
      this.scene,
      portal.id,
      transformMiniGameXCoordinate(portal.x),
      transformMiniGameYCoordinate(portal.y)
    )
    this.portals.set(p.id, p)
  }

  removePortal(portalToRemove: IPortal) {
    const portalUI = this.portals.get(portalToRemove.id)
    if (portalUI) {
      portalUI.destroy()
    }
    this.portals.delete(portalToRemove.id)
  }

  changePortal(portal: IPortal, field: string, value: string | number) {
    const portalUI = this.portals.get(portal.id)
    const coordinate =
      typeof value === "number" ? value : Number.parseFloat(value)
    if (portalUI) {
      switch (field) {
        case "x":
          portalUI.setData("serverX", transformMiniGameXCoordinate(coordinate))
          break

        case "y":
          portalUI.setData("serverY", transformMiniGameYCoordinate(coordinate))
          break

        case "avatarId":
          if (value != "" && typeof value === "string") {
            const avatar = this.pokemons.get(value)
            this.symbols.forEach((symbol) => {
              if (symbol.portalId === portal.id) {
                this.removeSymbol(symbol)
              }
            })
            this.scene.tweens.add({
              targets: [portalUI, avatar],
              x: portalUI.x,
              y: portalUI.y,
              scale: 0,
              duration: 800,
              ease: Phaser.Math.Easing.Sine.In
            })
          }
      }
    }
  }

  /* Synergy symbols */
  addSymbol(symbol: ISynergySymbol) {
    const s = new SynergySymbol(
      this.scene,
      symbol.id,
      transformMiniGameXCoordinate(symbol.x),
      transformMiniGameYCoordinate(symbol.y),
      symbol.synergy,
      symbol.portalId
    )
    this.symbols.set(s.id, s)
  }

  removeSymbol(symbolToRemove: ISynergySymbol) {
    const symbolUI = this.symbols.get(symbolToRemove.id)
    if (symbolUI) {
      symbolUI.destroy()
    }
    if (this.symbols.has(symbolToRemove.id)) {
      this.symbols.delete(symbolToRemove.id)
    }
  }

  changeSymbol(symbol: ISynergySymbol, field: string, value: string | number) {
    const symbolUI = this.symbols.get(symbol.id)
    const coordinate =
      typeof value === "number" ? value : Number.parseFloat(value)
    if (symbolUI) {
      switch (field) {
        case "x":
          symbolUI.setData("serverX", transformMiniGameXCoordinate(coordinate))
          break

        case "y":
          symbolUI.setData("serverY", transformMiniGameYCoordinate(coordinate))
          break

        case "portalId":
          symbolUI.portalId = value as string
          break
      }
    }
  }

  /* Pokemon avatars */

  addPokemon(pokemon: IPokemonAvatar, isArriving = true) {
    const pokemonUI = new PokemonAvatar(
      this.scene,
      transformMiniGameXCoordinate(pokemon.x),
      transformMiniGameYCoordinate(pokemon.y),
      pokemon,
      pokemon.id
    )

    const state = this.scene.room?.state
    const canWalk = !state || !isMirrorBazaarOpen(state)
    if (pokemonUI.isCurrentPlayerAvatar && canWalk) {
      const arrowIndicator = this.scene.add
        .sprite(pokemonUI.x, pokemonUI.y - 70, "arrowDown")
        .setDepth(DEPTH.INDICATOR)
        .setScale(2)
      this.scene.tweens.add({
        targets: arrowIndicator,
        y: pokemonUI.y - 50,
        duration: 500,
        ease: Phaser.Math.Easing.Sine.InOut,
        loop: 5,
        yoyo: true,
        onComplete() {
          arrowIndicator.destroy()
        }
      })
    }

    const isInWalkRoom = Boolean(state && isWalkRoomOpen(state))
    if (isInWalkRoom && !pokemonUI.isCurrentPlayerAvatar) {
      pokemonUI.setWandering(true)
    }

    this.animationManager.animatePokemon(pokemonUI, pokemon.action, false)
    this.pokemons.set(pokemonUI.playerId, pokemonUI)
    pokemonUI.once("loaded", () => {
      pokemonUI.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
        this.resumeAvatarAnimation(pokemonUI)
      )
    })
    if (isArriving && isInWalkRoom) {
      this.hopIntoWalkRoom(pokemonUI)
    }
  }

  // the player lands first and the others follow one by one
  hopIntoWalkRoom(avatar: PokemonAvatar) {
    const otherIds = schemaKeys(this.scene.room!.state.avatars).filter(
      (id) => id !== this.uid
    )
    const position = avatar.isCurrentPlayerAvatar
      ? 0
      : otherIds.indexOf(avatar.playerId) + 1
    const playHopInSound = () => {
      if (
        avatar.isCurrentPlayerAvatar &&
        this.scene.room?.state.secretBazaarVisitor
      ) {
        playSound(SOUNDS.SECRET_BAZAAR_HOP_IN)
      }
    }
    const delay = position * WALK_ROOM_HOP_IN_INTERVAL
    avatar.hopIntoWalkRoom(delay, playHopInSound, () => {
      this.syncWalkRoomWalkRate(avatar)
      if (!avatar.isCurrentPlayerAvatar) return
      this.playVillagerEmote(
        this.scene.room?.state.isGuildOpen ? Pkm.WIGGLYTUFF : Pkm.KIRLIA
      )
    })
  }

  // the countdown shows 1 from 1.5 s before the end, so the emote can finish
  thankSecretBazaarCustomer() {
    const state = this.scene.room?.state
    const isClosing =
      Boolean(state?.secretBazaarVisitor) && (state?.roundTime ?? 0) <= 1
    const stall = isClosing ? this.secretBazaarStallShown : null
    if (stall && stall !== this.secretBazaarThankingStall) {
      this.playVillagerEmote(stall)
    }
    this.secretBazaarThankingStall = stall
  }

  closeSecretBazaar() {
    const state = this.scene.room?.state
    if (
      this.isSecretBazaarClosing ||
      !state?.secretBazaarVisitor ||
      state.roundTime > 0
    ) {
      return
    }
    this.isSecretBazaarClosing = true
    if (state.players.get(this.uid)?.alive) {
      this.scene.time.delayedCall(SECRET_BAZAAR_REWARD_SOUND_DELAY_MS, () =>
        playSound(SOUNDS.SECRET_BAZAAR_REWARD)
      )
    }
    if (REDUCED_MOTION) return
    this.scene.cameras.main.fadeOut(SECRET_BAZAAR_FADE_OUT_MS)
    this.scene.tweens.add({
      targets: this.encounterDescription,
      alpha: 0,
      duration: SECRET_BAZAAR_FADE_OUT_MS
    })
  }

  fadeInAfterSecretBazaar() {
    if (!this.isSecretBazaarClosing) return
    this.isSecretBazaarClosing = false
    if (REDUCED_MOTION) return
    this.scene.time.delayedCall(SECRET_BAZAAR_BLACK_HOLD_MS, () =>
      this.scene.cameras.main.fadeIn(SECRET_BAZAAR_FADE_IN_MS)
    )
  }

  playVillagerEmote(villager: Pkm) {
    this.villagers.find(({ name }) => name === villager)?.emoteAnimation()
  }

  removePokemon(pokemonToRemove: IPokemonAvatar) {
    const pokemonUI = this.pokemons.get(pokemonToRemove.id)
    if (pokemonUI) {
      pokemonUI.destroy()
    }
    this.pokemons.delete(pokemonToRemove.id)
  }

  // an emote can end while the avatar is already walking
  resumeAvatarAnimation(avatar: PokemonAvatar) {
    this.animationManager.animatePokemon(avatar, avatar.action, false)
    this.syncWalkRoomWalkRate(avatar)
  }

  // a hop keeps its own pace, the walk catches up on landing
  syncWalkRoomWalkRate(avatar: PokemonAvatar) {
    const state = this.scene.room?.state
    if (!state || !isWalkRoomOpen(state)) return
    if (avatar.animationLocked) return
    syncWalkAnimationRate(avatar, avatar.action)
  }

  changePokemon(pokemon: IPokemonAvatar, field: string, value) {
    const pokemonUI = this.pokemons.get(pokemon.id)
    if (pokemonUI) {
      switch (field) {
        case "orientation":
          pokemonUI.orientation = value
          this.animationManager.animatePokemon(
            pokemonUI,
            pokemonUI.action,
            false
          )
          this.syncWalkRoomWalkRate(pokemonUI)
          break

        case "action":
          pokemonUI.action = value
          this.animationManager.animatePokemon(pokemonUI, value, false)
          this.syncWalkRoomWalkRate(pokemonUI)
          break

        case "x":
          pokemonUI.setData("serverX", transformMiniGameXCoordinate(value))
          break

        case "y":
          pokemonUI.setData("serverY", transformMiniGameYCoordinate(value))
          break

        case "timer":
          if (pokemonUI instanceof PokemonAvatar) {
            pokemonUI.updateCircleTimer(value)
          }
          break
      }
    } else {
      logger.warn("cant find pokemon for id", pokemon.id)
    }
  }

  addSecretBazaar(visitor: SecretBazaarVisitor) {
    this.townDecorations.push(
      this.scene.add
        .sprite(0, 0, "secret_bazaar")
        .setOrigin(0, 0)
        .setScale(SECRET_BAZAAR_MAP_SCALE)
        .setDepth(DEPTH.GROUND)
    )
    const addResident = (
      name: Pkm,
      [x, y]: readonly [number, number],
      dialog: string
    ) => {
      const resident = new PokemonSpecial({
        scene: this.scene,
        x: x * SECRET_BAZAAR_MAP_SCALE - 24,
        y: y * SECRET_BAZAAR_MAP_SCALE - 24,
        name,
        dialog
      })
      this.villagers.push(resident)
    }
    const isMirrorBazaar = this.scene.room?.state.hasMirrorWorld === true
    const vendorPositions = isMirrorBazaar
      ? MirrorBazaarVendorPositions
      : SecretBazaarVendorPositions
    SecretBazaarStalls.forEach((stall) =>
      addResident(
        stall,
        vendorPositions[stall],
        this.getSecretBazaarOffer(stall)
      )
    )
    if (!isMirrorBazaar) {
      addResident(
        visitor,
        SECRET_BAZAAR_VISITOR_POSITION,
        this.getSecretBazaarOffer(Pkm.SWALOT)
      )
    }
    addResident(
      Pkm.KIRLIA,
      SECRET_BAZAAR_HOST_POSITION,
      t("secret_bazaar.welcome")
    )
    this.showEncounterDescription(t("secret_bazaar.welcome"))
    this.encounterDescription?.dom.classList.add("secret-bazaar-description")
    this.showSecretBazaarStall(null)
    if (isMirrorBazaar) this.playMirrorBazaar()
  }

  playMirrorBazaar() {
    const elapsed = Math.max(
      0,
      MIRROR_BAZAAR_DURATION - (this.scene.room?.state.roundTime ?? 0) * 1000
    )
    const at = (time: number, callback: () => void) => {
      this.mirrorBazaarTimers.push(
        this.scene.time.delayedCall(Math.max(0, time - elapsed), callback)
      )
    }
    const say = (speaker: Pkm, text: string) =>
      this.encounterDescription?.setDialog(text, { index: PkmIndex[speaker] })

    MirrorBazaarMessengers.forEach(({ name, from, to, start, end }) => {
      const hasArrived = elapsed >= end || REDUCED_MOTION
      at(start, () => {
        const [x, y] = hasArrived ? to : from
        const messenger = new PokemonSpecial({
          scene: this.scene,
          x: x * SECRET_BAZAAR_MAP_SCALE - 24,
          y: y * SECRET_BAZAAR_MAP_SCALE - 24,
          name,
          orientation: Orientation.UP,
          animation: hasArrived
            ? PokemonActionState.IDLE
            : PokemonActionState.WALK,
          dialog: t("mirror_world.news")
        })
        this.villagers.push(messenger)
        if (hasArrived) return
        this.scene.tweens.add({
          targets: messenger,
          x: to[0] * SECRET_BAZAAR_MAP_SCALE,
          y: to[1] * SECRET_BAZAAR_MAP_SCALE,
          duration: end - start,
          onComplete: () => {
            if (!messenger.active) return
            this.animationManager.animatePokemon(
              messenger,
              PokemonActionState.IDLE,
              false
            )
          }
        })
      })
    })
    at(MIRROR_BAZAAR_NEWS_MS, () => {
      say(Pkm.CHATOT, t("mirror_world.news"))
      this.playVillagerEmote(Pkm.CHATOT)
    })
    at(MIRROR_BAZAAR_ANSWER_MS, () => {
      say(Pkm.KIRLIA, t("mirror_world.gifts"))
      this.playVillagerEmote(Pkm.KIRLIA)
    })
    MirrorBazaarStallsInOrder.forEach((stall) => {
      const time = MirrorBazaarGiftTimes[stall]
      if (time < elapsed) return
      at(time, () => this.throwMirrorBazaarGifts(stall))
    })
  }

  throwMirrorBazaarGifts(stall: SecretBazaarStall) {
    this.playVillagerEmote(stall)
    const gifts = MirrorBazaarGiftSprites[stall]
    const [stallX, stallY] = MirrorBazaarVendorPositions[stall]
    const size =
      stall === Pkm.SWALOT ? MIRROR_BAZAAR_BAG_SIZE : MIRROR_BAZAAR_GIFT_SIZE
    const fromX = stallX * SECRET_BAZAAR_MAP_SCALE
    const fromY = stallY * SECRET_BAZAAR_MAP_SCALE - 20
    ;[...this.pokemons.values()].forEach((avatar, i) => {
      const gift = this.scene.add
        .image(fromX, fromY, "item", `${gifts[i % gifts.length]}.png`)
        .setDisplaySize(size, size)
        .setDepth(DEPTH.PROJECTILE)
        .setVisible(false)
      this.townDecorations.push(gift)
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: i * MIRROR_BAZAAR_CATCH_INTERVAL_MS,
        duration: MIRROR_BAZAAR_GIFT_FLIGHT_MS,
        onUpdate: (tween) => {
          if (!gift.active || !avatar.active) return
          const progress = tween.getValue() ?? 0
          const arc = REDUCED_MOTION ? 0 : Math.sin(progress * Math.PI) * 76
          gift
            .setVisible(true)
            .setPosition(
              fromX + (avatar.x - fromX) * progress,
              fromY + (avatar.y - 12 - fromY) * progress - arc
            )
        },
        onComplete: () => {
          if (!gift.active) return
          gift.destroy()
          if (avatar.active) this.catchMirrorBazaarGift(avatar, stall)
        }
      })
    })
  }

  catchMirrorBazaarGift(avatar: PokemonAvatar, stall: SecretBazaarStall) {
    if (!REDUCED_MOTION) {
      this.scene.tweens.add({
        targets: avatar.sprite,
        y: avatar.sprite.y - 18,
        duration: 150,
        ease: "Sine.easeOut",
        yoyo: true
      })
    }
    if (stall !== Pkm.MIME_JR) return
    const healText = this.scene.add
      .text(avatar.x, avatar.y - 54, `+${MIRROR_WORLD_HEAL}`, {
        fontFamily: "Verdana",
        fontSize: "28px",
        fontStyle: "bold",
        color: "#78eb78",
        stroke: "#14321e",
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.TEXT)
    this.townDecorations.push(healText)
    this.scene.tweens.add({
      targets: healText,
      y: healText.y - (REDUCED_MOTION ? 0 : 24),
      duration: 1100,
      ease: "Quad.easeOut",
      onComplete: () => healText.destroy()
    })
  }

  // Wigglytuff and Chatot stand in the middle; the boards open in the game UI
  addGuild() {
    this.townDecorations.push(
      this.scene.add
        .rectangle(-4000, -4000, 12000, 12000, GUILD_BACKDROP_COLOR)
        .setOrigin(0, 0)
        .setDepth(DEPTH.GROUND),
      this.scene.add
        .sprite(0, GUILD_MAP_ORIGIN_Y, "guild")
        .setOrigin(0, 0)
        .setScale(GUILD_MAP_SCALE)
        .setDepth(DEPTH.GROUND)
    )
    GuildHostPositions.forEach(([name, position]) => {
      const { x, y } = walkRoomMapToWorld(GUILD_LAYOUT, position)
      this.villagers.push(
        new PokemonSpecial({
          scene: this.scene,
          x: x - 24,
          y: y - 24,
          name,
          dialog: t("guild.welcome")
        })
      )
    })
  }

  updateSecretBazaarDescription() {
    const state = this.scene.room?.state
    if (!state?.secretBazaarVisitor || !this.encounterDescription) return
    if (state.hasMirrorWorld) return
    const avatar = state.avatars.get(this.uid)
    const stall = avatar ? getSecretBazaarStallAt(avatar.x, avatar.y) : null
    if (stall === this.secretBazaarStallShown) return
    this.showSecretBazaarStall(stall)
  }

  showSecretBazaarStall(stall: SecretBazaarStall | null) {
    this.secretBazaarStallShown = stall
    this.encounterDescription?.setDialog(
      stall ? this.getSecretBazaarOffer(stall) : t("secret_bazaar.welcome"),
      { index: PkmIndex[stall ?? Pkm.KIRLIA] }
    )
  }

  getSecretBazaarOffer(stall: SecretBazaarStall) {
    return t(`secret_bazaar.stall.${stall}`, {
      heal: getSecretBazaarHeal(this.scene.room?.state.gameMode)
    })
  }

  addVillagers(
    encounter: TownEncounter | null,
    podium: ILeaderboardInfo[],
    doubleUpChampions: ILeaderboardInfo[] = [],
    smeargleScribbleChampion: ILeaderboardInfo[] = []
  ) {
    const cx = 980,
      cy = 404

    const totodile = new PokemonSpecial({
      scene: this.scene,
      x: 1 * 48,
      y: 2 * 48,
      name: Pkm.TOTODILE,
      orientation: Orientation.DOWN,
      animation: PokemonActionState.SLEEP,
      dialog: t("thanks_for_playing_jac"),
      dialogTitle: "Tegberen",
      emotion: Emotion.HAPPY
    })
    //add vinper
    const unown_a = new PokemonSpecial({
      scene: this.scene,
      x: 29 * 48,
      y: 22.5 * 48,
      name: Pkm.UNOWN_A,
      orientation: Orientation.DOWN,
      animation: PokemonActionState.SLEEP,
      dialog: t("thanks_for_playing_jac"),
      dialogTitle: "Vinper",
      emotion: Emotion.HAPPY
    })


    const chimecho = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CHIMECHO ? cx : 13.5 * 48,
      y: encounter === TownEncounters.CHIMECHO ? cy : 25 * 48,
      name: Pkm.CHIMECHO
    })  

    const kecleon = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.KECLEON ? cx - 24 : 34 * 48,
      y: encounter === TownEncounters.KECLEON ? cy : 5 * 48 + 4,
      name: Pkm.KECLEON
    })
    const kecleonShiny = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.KECLEON ? cx + 24 : 35 * 48,
      y: encounter === TownEncounters.KECLEON ? cy : 5 * 48 + 4,
      name: Pkm.KECLEON,
      shiny: true
    })

    const electivire = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.ELECTIVIRE ? cx : 6.5 * 48,
      y: encounter === TownEncounters.ELECTIVIRE ? cy : 7.5 * 48,
      name: Pkm.ELECTIVIRE
    })

    const chansey = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CHANSEY ? cx : 2.5 * 48,
      y: encounter === TownEncounters.CHANSEY ? cy : 12 * 48,
      name: Pkm.CHANSEY
    })

    const kangaskhan = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.KANGASKHAN ? cx : 41 * 48,
      y: encounter === TownEncounters.KANGASKHAN ? cy : 6 * 48,
      name: Pkm.KANGASKHAN
    })

    const xatu = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.XATU ? cx : 6 * 48,
      y: encounter === TownEncounters.XATU ? cy : 21 * 48,
      name: Pkm.XATU
    })

    const duskull = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.DUSKULL ? cx : 18 * 48,
      y: encounter === TownEncounters.DUSKULL ? cy : 21.5 * 48,
      name: Pkm.DUSKULL
    })

    const meowth = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.MEOWTH ? cx : 39 * 48,
      y: encounter === TownEncounters.MEOWTH ? cy : 7 * 48,
      name: Pkm.MEOWTH
    })

    const regirock = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.REGIROCK ? cx : 24 * 48,
      y: encounter === TownEncounters.REGIROCK ? cy : 22 * 48,
      name: Pkm.REGIROCK,
      dialog: t("thanks_for_playing"),
      dialogTitle: "Keldaan",
      emotion: Emotion.HAPPY
    })

    const marowak = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.MAROWAK ? cx : 41 * 48,
      y: encounter === TownEncounters.MAROWAK ? cy : 12 * 48,
      name: Pkm.MAROWAK
    })

    const celebi = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CELEBI ? cx : 33 * 48,
      y: encounter === TownEncounters.CELEBI ? cy : 23 * 48,
      name: Pkm.CELEBI,
      shiny: true,
      orientation: Orientation.DOWNLEFT
    })

    const wobbuffet = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.WOBBUFFET ? cx + 24 : 44.5 * 48,
      y: encounter === TownEncounters.WOBBUFFET ? cy : 18 * 48,
      name: Pkm.WOBBUFFET
    })

    const wynaut = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.WOBBUFFET ? cx - 24 : 43.5 * 48,
      y: encounter === TownEncounters.WOBBUFFET ? cy : 18 * 48,
      name: Pkm.WYNAUT
    })

    const spinda = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.SPINDA ? cx : 38 * 48,
      y: encounter === TownEncounters.SPINDA ? cy : 18 * 48,
      name: Pkm.SPINDA
    })

    const sableye = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.SABLEYE ? cx : 37.25 * 48,
      y: encounter === TownEncounters.SABLEYE ? cy : 5 * 48,
      orientation: Orientation.DOWNLEFT,
      name: Pkm.SABLEYE
    })

    const mareep = new PokemonSpecial({
      scene: this.scene,
      x: 46 * 48,
      y: 2.5 * 48,
      name: Pkm.MAREEP,
      orientation: Orientation.DOWNLEFT,
      animation: PokemonActionState.EAT,
      dialog: t("thanks_for_playing"),
      dialogTitle: "Curry",
      emotion: Emotion.HAPPY
    })

    const shaymin =
      encounter === TownEncounters.SHAYMIN_SKY
        ? new PokemonSpecial({
            scene: this.scene,
            x: cx,
            y: cy,
            name: Pkm.SHAYMIN_SKY,
            dialog: t("town_encounter_description.SHAYMIN_SKY")
          })
        : null

    const munchlax = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.MUNCHLAX ? cx : 36 * 48,
      y: encounter === TownEncounters.MUNCHLAX ? cy : 16 * 48,
      name: Pkm.MUNCHLAX,
      orientation: Orientation.DOWNLEFT,
      animation:
        encounter === TownEncounters.MUNCHLAX
          ? PokemonActionState.EAT
          : PokemonActionState.SLEEP
    })

    const makuhita = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.MAKUHITA ? cx : 37.7 * 48,
      y: encounter === TownEncounters.MAKUHITA ? cy : 8.5 * 48,
      name: Pkm.MAKUHITA
    })

    /* during the festival Jirachi leaves its perch and comes down to the spot
       Smeargle uses to address the players, so there is only ever one of it */
    const blessingsEnabled = this.scene.room?.state.blessingsEnabled === true
    const jirachi = new PokemonSpecial({
      scene: this.scene,
      x:
        encounter === TownEncounters.JIRACHI
          ? cx
          : blessingsEnabled
            ? SPECIAL_NPC_X
            : (37.7 - 0.21) * 48,
      y:
        encounter === TownEncounters.JIRACHI
          ? cy
          : blessingsEnabled
            ? SPECIAL_NPC_Y
            : (6.5 + 0.05) * 48,
      name: Pkm.JIRACHI,
      orientation: blessingsEnabled ? Orientation.DOWNLEFT : undefined,
      animation: blessingsEnabled
        ? PokemonActionState.IDLE
        : PokemonActionState.SLEEP,
      dialog: blessingsEnabled ? t("blessing_event_description") : undefined,
      dialogTitle: blessingsEnabled ? t("blessing_event_title") : undefined
    })

    const croagunk = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CROAGUNK ? cx : 11.5 * 48,
      y: encounter === TownEncounters.CROAGUNK ? cy : 21.25 * 48,
      name: Pkm.CROAGUNK
    })

    const wigglytuff = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.WIGGLYTUFF ? cx : 2 * 48,
      y: encounter === TownEncounters.WIGGLYTUFF ? cy : 9 * 48,
      name: Pkm.WIGGLYTUFF
    })

    const chatot = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CHATOT ? cx : 3 * 48,
      y: encounter === TownEncounters.CHATOT ? cy : 9 * 48,
      name: Pkm.CHATOT
    })

    const cincinno = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CINCCINO ? cx : 18 * 48,
      y: encounter === TownEncounters.CINCCINO ? cy : 23 * 48,
      orientation:
        encounter === TownEncounters.CINCCINO
          ? Orientation.DOWN
          : Orientation.UP,
      name: Pkm.CINCCINO
    })

    const magnezone = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.MAGNEZONE ? cx : 41 * 48,
      y: encounter === TownEncounters.MAGNEZONE ? cy : 15 * 48,
      name: Pkm.MAGNEZONE
    })

    const kingambit = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.KINGAMBIT ? cx : 47.5 * 48,
      y: encounter === TownEncounters.KINGAMBIT ? cy : 10.5 * 48,
      name: Pkm.KINGAMBIT,
      orientation:
        encounter === TownEncounters.KINGAMBIT
          ? Orientation.DOWN
          : Orientation.RIGHT,
      animation:
        encounter === TownEncounters.KINGAMBIT
          ? PokemonActionState.IDLE
          : PokemonActionState.ATTACK
    })

    const lapras = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.LAPRAS ? cx : 0 * 48,
      y: encounter === TownEncounters.LAPRAS ? cy : 3.75 * 48,
      name: Pkm.LAPRAS,
      animation:
        encounter === TownEncounters.LAPRAS
          ? PokemonActionState.IDLE
          : PokemonActionState.WALK,
      orientation:
        encounter === TownEncounters.LAPRAS
          ? Orientation.DOWN
          : Orientation.RIGHT
    })

    if (encounter !== TownEncounters.LAPRAS) {
      lapras.moveManager.setSpeed(15)
      lapras.moveManager.moveTo(8 * 48, 4 * 48)
    }

    const castform = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.CASTFORM ? cx : 1 * 48,
      y: encounter === TownEncounters.CASTFORM ? cy : 14.5 * 48,
      name: Pkm.CASTFORM
    })

    const bidoof = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.BIDOOF ? cx : 3.5 * 48,
      y: encounter === TownEncounters.BIDOOF ? cy : 9.5 * 48,
      name: Pkm.BIDOOF
    })

    const ludicolo = new PokemonSpecial({
      scene: this.scene,
      x: encounter === TownEncounters.LUDICOLO ? cx : 15.5 * 48,
      y: encounter === TownEncounters.LUDICOLO ? cy : 25 * 48,
      name: Pkm.LUDICOLO
    })

    const podiumPokemons = podium.map((p) => {
      const rank = p.rank - 1
      const { name, shiny } = getPokemonCustomFromAvatar(p.avatar)
      const champion = new PokemonSpecial({
        scene: this.scene,
        x: 6.5 * 48 + [0, -64, +64][rank],
        y: 12.5 * 48,
        name,
        shiny,
        orientation: Orientation.DOWN,
        animation: PokemonActionState.IDLE,
        dialog: p.name,
        dialogTitle: `${DAILY_DUEL_ROOM_NAME} · ${getRankLabel(rank + 1)}`
      })
      champion.sprite.setDepth(DEPTH.POKEMON + (2 - rank)) //ensure top 1 is on top
      return champion
    })

    // Announcement NPC via Admin panel
    const eventNpc = store.getState().lobby.eventNpc
    const eventNpcVillager =
      eventNpc?.enabled && Object.values(Pkm).includes(eventNpc.pokemon as Pkm)
        ? new PokemonSpecial({
            scene: this.scene,
            // relative to the podium pokemon (podium is at x 6.5*48, y 12.5*48)
            x: (6.5 + 3.5) * 48,
            y: 14 * 48,
            name: eventNpc.pokemon as Pkm,
            orientation:
              (eventNpc.orientation as Orientation) || Orientation.DOWN,
            animation:
              (eventNpc.animation as PokemonActionState) ||
              PokemonActionState.IDLE,
            dialog: eventNpc.message || undefined,
            dialogTitle: eventNpc.title || undefined,
            emotion: (eventNpc.emotion as Emotion) || undefined
          })
        : null
    // it stands on the bridge, so the Daily Duel scene hides it for the walk
    this.eventNpcVillager = eventNpcVillager

    const championsX = 32.8 * 48 // move the pair left/right
    const championsY = 9.1 * 48 // move the pair up/down
    const championsSpacing = 48 * 1.5 // horizontal gap between champion 1 (left) and 2 (right)
    const championVillagers = doubleUpChampions.map((champ, slot) => {
      const { name, shiny } = getPokemonCustomFromAvatar(champ.avatar)
      return new PokemonSpecial({
        scene: this.scene,
        x: championsX + slot * championsSpacing,
        y: championsY,
        name,
        shiny,
        orientation: Orientation.DOWN,
        animation: PokemonActionState.IDLE,
        dialog: champ.name,
        dialogTitle: t("double_up_champion")
      })
    })

    // SmeargleScribblePodium — single-user podium rendered where unown_a stands.
    //   x/y are tile coordinates (1 tile = 48px); larger x = right, larger y = down.
    const smeargleScribbleX = 32.5 * 48
    const smeargleScribbleY = 17 * 48
    const smeargleScribblePodium = smeargleScribbleChampion.map((champ) => {
      const { name, shiny } = getPokemonCustomFromAvatar(champ.avatar)
      const champion = new PokemonSpecial({
        scene: this.scene,
        x: smeargleScribbleX,
        y: smeargleScribbleY,
        name,
        shiny,
        orientation: Orientation.DOWN,
        animation: PokemonActionState.IDLE,
        dialog: champ.name,
        dialogTitle: t("smeargle_scribble_champion")
      })
      champion.sprite.setDepth(DEPTH.POKEMON)
      return champion
    })

    // larger x = right, larger y = down
    // Use "EMBER" or "BURN" 
    const flameTiles: [number, number][] = [
      [31, 11.3],
      [37, 11.3],
      [35, 16.3] // temp position — adjust to place the third flame
    ]
    flameTiles.forEach(([flameTileX, flameTileY]) => {
      const flame = this.scene.add
        .sprite(flameTileX * 48, flameTileY * 48, "abilities", "EMBER/000.png")
        .setScale(1.8)
        .setDepth(DEPTH.POKEMON)
      flame.anims.play("EMBER")
      this.townDecorations.push(flame)
    })

    this.villagers.push(
      unown_a,
      totodile,
      chimecho,
      kecleon,
      kecleonShiny,
      electivire,
      chansey,
      kangaskhan,
      xatu,
      duskull,
      regirock,
      marowak,
      celebi,
      mareep,
      wobbuffet,
      wynaut,
      spinda,
      sableye,
      munchlax,
      meowth,
      makuhita,
      jirachi,
      croagunk,
      wigglytuff,
      chatot,
      cincinno,
      magnezone,
      kingambit,
      lapras,
      castform,
      bidoof,
      ludicolo,
      chimecho,
      ...podiumPokemons,
      ...championVillagers,
      ...smeargleScribblePodium,
      ...(shaymin ? [shaymin] : []),
      ...(eventNpcVillager ? [eventNpcVillager] : [])
    )

    const specialGameRule = this.scene.room?.state?.specialGameRule
    if (encounter) {
      const isShop = encounter in TownEncounterSellPrice
      const hasFreeCoupon =
        this.scene.room?.state.blessingsByPlayerId
          ?.get(this.uid)
          ?.blessings?.includes(Blessing.FREE_COUPON) === true
      const cost =
        specialGameRule === SpecialGameRule.TOWN_FESTIVAL
          ? 0
          : TownEncounterSellPrice[encounter]
      this.showEncounterDescription(
        t(`town_encounter_description.${encounter}`, { cost }) +
          (isShop && hasFreeCoupon
            ? ` — ${t("blessing.FREE_COUPON.name")}: ${t("free_of_charge")}`
            : "")
      )
    } else if (specialGameRule && this.scene.room?.state.stageLevel === 0) {
      const smeargle = new PokemonSpecial({
        scene: this.scene,
        x: cx,
        y: cy,
        name: Pkm.SMEARGLE
      })
      this.villagers.push(smeargle)
      this.showEncounterDescription(
        t(`scribble.${specialGameRule}`) +
          " - " +
          t(`scribble_description.${specialGameRule}`, {
            type: this.scene.room?.state.avatarSynergy ?? "",
            gold: this.scene.room?.state.mysteryBoxGold ?? 0
          })
      )
    }
  }

  showEmote(id: string, emote?: string) {
    const pokemonAvatar = this.pokemons.get(id)
    if (pokemonAvatar) {
      this.animationManager.animatePokemon(
        pokemonAvatar,
        PokemonActionState.EMOTE,
        false,
        false
      )
      if (emote) pokemonAvatar.drawSpeechBubble(emote, false)
    }
  }

  onNpcDialog({ npc, dialog, ...otherArgs }: { npc: Pkm; dialog: NpcDialog }) {
    const villager = this.villagers.find((pkm) => pkm.name === npc)
    if (villager) {
      if (dialog) {
        this.scene.board?.displayText(
          villager.x,
          villager.y - 10,
          t(`npc_dialog.${dialog}`, otherArgs),
          true
        )
      } else {
        villager.emoteAnimation()
      }
    }
  }

  showEncounterDescription(desc: string) {
    this.encounterDescription = new GameDialog({
      scene: this.scene,
      dialog: desc,
      extraClass: "town-encounter-description"
    })
      .setOrigin(0, 0)
      .setPosition(15 * 48, 15 * 48)
      .removeInteractive()
    // add to scene
    this.scene.add.existing(this.encounterDescription)
  }

  closeTooltips() {
    for (const it of this.items.values()) {
      it.closeDetail()
    }
  }
}
