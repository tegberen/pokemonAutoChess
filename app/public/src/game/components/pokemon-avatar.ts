import type Phaser from "phaser"
import { GameObjects } from "phaser"
import { isWalkRoomOpen } from "../../../../config/game/walk-room"
import PokemonFactory from "../../../../models/pokemon-factory"
import type { Emotion, IPokemonAvatar } from "../../../../types"
import { GamePhaseState, PokemonActionState } from "../../../../types/enum/Game"
import type { Item } from "../../../../types/enum/Item"
import { getAvatarString } from "../../../../utils/avatar"
import { throttle } from "../../../../utils/function"
import { showEmote } from "../../network"
import { playSound, SOUNDS } from "../../pages/utils/audio"
import { getThemeColor } from "../../pages/utils/utils"
import { subscribeToPreference } from "../../preferences"
import store from "../../stores"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { EmoteBubble } from "./emote-bubble"
import EmoteMenu from "./emote-menu"
import LifeBar from "./life-bar"
import PokemonSprite from "./pokemon"

export const WANDERING_AVATAR_ALPHA = 0.65

// as long as the Hop animation, whose frames hold the arc
const BAZAAR_HOP_IN_MS = 667
const BAZAAR_HOP_DISTANCE = 84
const BAZAAR_MAX_LOADING_MS = 1500
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

const LIFEBAR_Y = 28
const LIFEBAR_HEIGHT = 8
const LIFEBAR_LEFT_EDGE = -35
const LEVEL_BADGE_GAP = 4
const LEVEL_BADGE_HEIGHT = 12
const LEVEL_BADGE_MIN_WIDTH = 20
const LEVEL_BADGE_RADIUS = 6
const LEVEL_BADGE_BORDER = 1
const LEVEL_BADGE_FILL_FALLBACK = 0x61738a
const THEME_REPAINT_DELAY = 100

export default class PokemonAvatar extends PokemonSprite {
  scene: GameScene
  circleHitbox: GameObjects.Ellipse | null = null
  circleTimer: GameObjects.Graphics | null = null
  isCurrentPlayerAvatar: boolean
  emoteBubble: EmoteBubble | null
  emoteMenu: EmoteMenu | null
  levelText: GameObjects.Text | null = null
  levelBadge: GameObjects.Graphics | null = null
  private level = 1
  private unsubscribeTheme: (() => void) | null = null
  private emotePhase: GamePhaseState | undefined
  private emoteStageLevel: number | undefined
  constructor(
    scene: GameScene,
    x: number,
    y: number,
    pokemon: IPokemonAvatar,
    playerId: string,
    scouting?: boolean
  ) {
    super(
      scene,
      x,
      y,
      PokemonFactory.createPokemonFromName(pokemon.name, {
        shiny: pokemon.shiny
      }),
      playerId,
      false,
      false
    )
    this.scene = scene
    this.shouldShowTooltip = false
    this.draggable = false
    this.emoteBubble = null
    this.emoteMenu = null
    this.isCurrentPlayerAvatar = this.playerId === scene.uid
    if (scene.room?.state && isWalkRoomOpen(scene.room.state)) {
      // nobody collides or waits in the Secret Bazaar or the Guild
    } else if (scene.room?.state.phase === GamePhaseState.TOWN) {
      this.drawCircles()
    } else if (!scouting) {
      this.drawLifebar()
    }
    if (!this.isCurrentPlayerAvatar) {
      this.disableInteractive()
    }
    this.setDepth(DEPTH.POKEMON)
    this.sendEmote = throttle(this.sendEmote, 1000).bind(this)
    this.sendItemEmote = this.sendItemEmote.bind(this)
    this.sendTextEmote = this.sendTextEmote.bind(this)
  }

  /* out among the units the avatar looks like just another pokemon, so it is
     faded and kept behind them. Its health bar stays solid */
  setWandering(wandering: boolean) {
    const alpha = wandering ? WANDERING_AVATAR_ALPHA : 1
    this.setDepth(wandering ? DEPTH.INANIMATE_OBJECTS : DEPTH.POKEMON)
    this.sprite.setAlpha(alpha)
    /* the shadow fades with the sprite, or a solid shadow sits under a
       translucent pokemon and the pair stop reading as one thing */
    this.shadow?.setAlpha(alpha)
  }

  // hops over the lower edge of the room. Only the drawing moves: the avatar
  // itself already stands where it lands, so it can be sent walking mid-hop
  hopIntoWalkRoom(delay: number, onHop: () => void, onLand: () => void) {
    if (REDUCED_MOTION) {
      onHop()
      onLand()
      return
    }
    const { scene } = this
    this.setVisible(false)
    let hasStarted = false
    const start = () => {
      if (hasStarted || !this.scene) return
      hasStarted = true
      onHop()
      this.playHopIntoWalkRoom(onLand)
    }
    scene.time.delayedCall(delay, () => {
      if (this.sprite?.texture?.key !== "loading_pokeball") {
        start()
        return
      }
      this.once("loaded", start)
      scene.time.delayedCall(BAZAAR_MAX_LOADING_MS, start)
    })
  }

  private playHopIntoWalkRoom(onLand: () => void) {
    const spriteY = this.sprite.y
    const shadowY = this.shadow?.y ?? 0
    const setDistanceToLanding = (distance: number) => {
      this.sprite.setY(spriteY + distance)
      this.shadow?.setY(shadowY + distance)
    }
    setDistanceToLanding(BAZAAR_HOP_DISTANCE)
    this.setVisible(true)
    this.scene.animationManager?.animatePokemon(
      this,
      PokemonActionState.HOP,
      false,
      false
    )
    this.scene.tweens.addCounter({
      from: BAZAAR_HOP_DISTANCE,
      to: 0,
      duration: BAZAAR_HOP_IN_MS,
      onUpdate: (tween) => {
        if (this.scene) setDistanceToLanding(tween.getValue() ?? 0)
      },
      onComplete: () => {
        if (!this.scene) return
        setDistanceToLanding(0)
        this.animationLocked = false
        this.scene.animationManager?.animatePokemon(this, this.action, false)
        onLand()
      }
    })
  }

  drawCircles() {
    const scene = this.scene as GameScene
    this.circleHitbox = new GameObjects.Ellipse(scene, 0, 0, 50, 50)
    this.add(this.circleHitbox)
    this.circleHitbox.setDepth(DEPTH.INDICATOR_BELOW_POKEMON)
    this.circleHitbox.setVisible(
      scene.room?.state.phase === GamePhaseState.TOWN
    )
    this.circleTimer = new GameObjects.Graphics(scene)
    this.add(this.circleTimer)
    this.circleTimer.setDepth(DEPTH.INDICATOR_BELOW_POKEMON)
    if (this.isCurrentPlayerAvatar) {
      this.circleHitbox.setStrokeStyle(2, 0xffffff, 0.8)
    } else {
      this.circleHitbox.setStrokeStyle(1, 0xffffff, 0.5)
    }
  }

  updateCircleTimer(timer: number) {
    if (timer <= 0) {
      this.circleTimer?.destroy()
      if (this.isCurrentPlayerAvatar) {
        playSound(SOUNDS.CAROUSEL_UNLOCK)
      }
    } else {
      this.circleTimer?.clear()
      this.circleTimer?.lineStyle(
        8,
        0x32ffea,
        this.isCurrentPlayerAvatar ? 0.8 : 0.5
      )
      this.circleTimer?.beginPath()

      const angle = (Math.min(timer, 8000) / 8000) * Math.PI * 2
      this.circleTimer?.arc(0, 0, 30, 0, angle)
      this.circleTimer?.strokePath()
    }
  }

  updateLife(life: number) {
    this.lifebar?.setHp(life)
  }

  destroy(fromScene?: boolean | undefined): void {
    this.unsubscribeTheme?.()
    this.unsubscribeTheme = null
    super.destroy(fromScene)
  }

  drawSpeechBubble(emoteAvatar: string, isOpponent: boolean) {
    if (this.emoteMenu) {
      this.emoteMenu.destroy()
      this.emoteMenu = null
    }

    this.emoteBubble?.destroy()
    const bubble = new EmoteBubble(this.scene, emoteAvatar, isOpponent)
    this.emoteBubble = bubble
    this.emotePhase = this.scene.room?.state.phase
    this.emoteStageLevel = this.scene.room?.state.stageLevel
    this.add(bubble)

    const x = isOpponent ? -40 : +40
    const y = isOpponent ? +100 : -120
    bubble.setPosition(x, y)

    setTimeout(() => {
      /* A previous bubble's timer must never destroy or retain its replacement. */
      if (bubble.scene) bubble.destroy()
      if (this.emoteBubble === bubble) {
        this.emoteBubble = null
        this.emotePhase = undefined
        this.emoteStageLevel = undefined
      }
    }, 3000)
  }

  drawLifebar() {
    this.lifebar = new LifeBar(
      this.scene,
      0,
      28,
      100,
      100,
      0,
      this.isCurrentPlayerAvatar ? 0 : 1,
      false
    )
    this.add(this.lifebar)
    this.levelBadge = new GameObjects.Graphics(this.scene)
    this.levelText = new GameObjects.Text(this.scene, 0, 0, "", {
      fontSize: "11px",
      fontFamily: "Jost",
      color: "#ffffff",
      align: "center"
    }).setOrigin(0.5)
    this.add(this.levelBadge)
    this.add(this.levelText)
    this.unsubscribeTheme = subscribeToPreference("theme", () => {
      this.scene?.time.delayedCall(THEME_REPAINT_DELAY, () => {
        if (this.scene) this.updateLevel(this.level)
      })
    })
  }

  updateLevel(level: number) {
    if (!this.levelText || !this.levelBadge) return
    this.level = level
    this.levelText.setText(`${level}`)
    const width = Math.max(LEVEL_BADGE_MIN_WIDTH, this.levelText.width + 10)
    const x = LIFEBAR_LEFT_EDGE - LEVEL_BADGE_GAP - width / 2
    const y = LIFEBAR_Y + LIFEBAR_HEIGHT / 2
    this.levelText.setPosition(x, y)
    this.levelBadge.clear()
    this.levelBadge.fillStyle(0x000000, 1)
    this.levelBadge.fillRoundedRect(
      x - width / 2,
      y - LEVEL_BADGE_HEIGHT / 2,
      width,
      LEVEL_BADGE_HEIGHT,
      LEVEL_BADGE_RADIUS
    )
    this.levelBadge.fillStyle(
      getThemeColor("--color-bg-primary", LEVEL_BADGE_FILL_FALLBACK),
      1
    )
    this.levelBadge.fillRoundedRect(
      x - width / 2 + LEVEL_BADGE_BORDER,
      y - LEVEL_BADGE_HEIGHT / 2 + LEVEL_BADGE_BORDER,
      width - LEVEL_BADGE_BORDER * 2,
      LEVEL_BADGE_HEIGHT - LEVEL_BADGE_BORDER * 2,
      LEVEL_BADGE_RADIUS - 1
    )
  }

  showEmoteMenu() {
    if (this.isCurrentPlayerAvatar && !this.emoteMenu) {
      const host = this.scene.playerAvatars?.getEmoteMenuHost(this) ?? this
      this.emoteMenu = new EmoteMenu(
        this.scene as GameScene,
        this.pokemon.index,
        this.pokemon.shiny,
        this.sendEmote,
        this.sendItemEmote,
        this.sendTextEmote
      )
      host.add(this.emoteMenu)
    }
  }

  hideEmoteMenu() {
    if (this.emoteMenu) {
      this.emoteMenu.destroy()
      this.emoteMenu = null
    }
  }

  clearEmoteDisplay() {
    this.hideEmoteMenu()
    this.emoteBubble?.destroy()
    this.emoteBubble = null
    this.emotePhase = undefined
    this.emoteStageLevel = undefined
  }

  clearStaleEmoteDisplay() {
    if (
      this.emoteBubble &&
      (this.emotePhase !== this.scene.room?.state.phase ||
        this.emoteStageLevel !== this.scene.room?.state.stageLevel)
    ) {
      this.clearEmoteDisplay()
    }
  }

  toggleEmoteMenu() {
    if (this.emoteMenu) this.hideEmoteMenu()
    else this.showEmoteMenu()
  }

  sendEmote(emotion: Emotion) {
    const state = store.getState()
    if (state.game.emotesUnlocked.includes(emotion)) {
      const emote = getAvatarString(
        this.pokemon.index,
        this.pokemon.shiny,
        emotion
      )
      this.displayLocalEmote(emote)
      showEmote(emote)
      this.hideEmoteMenu()
    }
  }

  playAnimation() {
    try {
      this.displayLocalEmote()
      showEmote()
    } catch (err) {
      console.error("could not play animation", err)
    }
  }

  onPointerDown(pointer: Phaser.Input.Pointer, event): void {
    super.onPointerDown(pointer, event)
    const scene = this.scene as GameScene

    if (!this.isCurrentPlayerAvatar) return

    if (pointer.rightButtonDown()) {
      this.toggleEmoteMenu()
    } else if (scene.room?.state.phase !== GamePhaseState.TOWN) {
      this.playAnimation()
    }
  }

  sendItemEmote(item: Item) {
    const emote = "item/" + item
    this.displayLocalEmote(emote)
    showEmote(emote)
    this.hideEmoteMenu()
  }
  sendTextEmote(text: string) {
    const emote = "text/" + text
    this.displayLocalEmote(emote)
    showEmote(emote)
    this.hideEmoteMenu()
  }

  private displayLocalEmote(emote?: string) {
    this.scene.showLocalEmote(emote)
  }
}
