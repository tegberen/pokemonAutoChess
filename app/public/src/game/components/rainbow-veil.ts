import Phaser from "phaser"
import type GameScene from "../scenes/game-scene"
import type PokemonAvatar from "./pokemon-avatar"

const ORB_COLORS = [
  0xff6b6b, 0xffb050, 0xfff06a, 0x6fdc84, 0x6ee1eb, 0x6a92ff, 0xbe7eeb
]
// stacked from the outside in, so the alphas add up towards the orb
const ORB_HALO_LAYERS = [
  { reach: 4, alpha: 0.26 },
  { reach: 3, alpha: 0.32 },
  { reach: 1, alpha: 0.6 }
]
const ORB_PULSE_MS = 1400
const ORB_PULSE_STEPS = 4
const ORB_PULSE_MIN = 0.5
const ORBIT_TILTS = [0, Math.PI / 3, (2 * Math.PI) / 3]
const ORBIT_RADIUS_X = 60
const ORBIT_RADIUS_Y = 20
const ORBIT_CENTER_Y = -7
const ORBIT_MS = 3600
const BREATH_MS = 2400
const GLOW_SPREAD = 0.4
const GLOW_MIN_STRENGTH = 0.5
const GLOW_MAX_STRENGTH = 4
const FADE_IN_MS = 600
const IDLE_GRACE_MS = 2000
const FADE_OUT_MS = 1800
const ORB_PIXEL = 2

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

export class RainbowVeil {
  private orbs: Phaser.GameObjects.Graphics[]
  private drawnPulseSteps: number[] = []
  private glow?: Phaser.Filters.Glow
  private presence = { value: 0 }
  private presenceTween?: Phaser.Tweens.Tween
  private motion: Phaser.Tweens.Tween
  private fading = false

  constructor(
    private scene: GameScene,
    private avatar: PokemonAvatar
  ) {
    this.orbs = ORB_COLORS.map(() => {
      const orb = scene.add.graphics()
      avatar.add(orb)
      return orb
    })
    if (scene.game.renderer.type === Phaser.WEBGL) {
      avatar.sprite.enableFilters()
      this.glow = avatar.sprite.filters?.internal.addGlow(
        ORB_COLORS[0],
        0,
        0,
        GLOW_SPREAD
      )
    }
    const clock = { elapsed: 0 }
    const cycleMs = BREATH_MS * ORB_COLORS.length * 3
    const isStill = prefersReducedMotion()
    this.motion = scene.tweens.add({
      targets: clock,
      elapsed: cycleMs,
      duration: cycleMs,
      repeat: -1,
      onUpdate: () => this.draw(isStill ? BREATH_MS / 2 : clock.elapsed)
    })
    this.draw(0)
    this.show()
  }

  show() {
    if (this.presenceTween && !this.fading) return
    this.fading = false
    this.presenceTween?.stop()
    this.presenceTween = this.scene.tweens.add({
      targets: this.presence,
      value: 1,
      duration: FADE_IN_MS
    })
  }

  fadeOut(onFaded: () => void) {
    if (this.fading) return
    this.fading = true
    this.presenceTween?.stop()
    this.presenceTween = this.scene.tweens.add({
      targets: this.presence,
      value: 0,
      delay: IDLE_GRACE_MS,
      duration: FADE_OUT_MS,
      onComplete: onFaded
    })
  }

  destroy() {
    this.presenceTween?.stop()
    this.motion.stop()
    this.orbs.forEach((orb) => orb.destroy())
    if (this.glow) {
      const filters = this.avatar.sprite?.filters?.internal
      if (filters) filters.remove(this.glow)
      else this.glow.destroy()
    }
  }

  private draw(elapsed: number) {
    if (!this.avatar.scene) return
    this.orbs.forEach((orb, index) => {
      const orbit = index % ORBIT_TILTS.length
      const orbsOnOrbit = orbit === 0 ? 3 : 2
      const turns =
        elapsed / ORBIT_MS +
        Math.floor(index / ORBIT_TILTS.length) / orbsOnOrbit +
        orbit * 0.11
      const angle = 2 * Math.PI * turns
      const x = Math.cos(angle) * ORBIT_RADIUS_X
      const y = Math.sin(angle) * ORBIT_RADIUS_Y
      const tilt = ORBIT_TILTS[orbit]
      orb
        .setPosition(
          x * Math.cos(tilt) - y * Math.sin(tilt),
          ORBIT_CENTER_Y + x * Math.sin(tilt) + y * Math.cos(tilt)
        )
        .setAlpha(this.presence.value)
      const pulseTurns = elapsed / ORB_PULSE_MS + index / ORB_COLORS.length
      const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * pulseTurns)
      const pulseStep = Math.round(pulse * ORB_PULSE_STEPS)
      if (this.drawnPulseSteps[index] !== pulseStep) {
        this.drawnPulseSteps[index] = pulseStep
        this.drawOrb(orb, ORB_COLORS[index], pulseStep / ORB_PULSE_STEPS)
      }
      if (Math.sin(angle) < 0) this.avatar.sendToBack(orb)
      else this.avatar.bringToTop(orb)
    })
    if (this.glow) {
      const breath = elapsed / BREATH_MS
      const swell = 0.5 - 0.5 * Math.cos(breath * 2 * Math.PI)
      // the colour changes between two breaths, when the glow is faintest
      this.glow.color = ORB_COLORS[Math.floor(breath) % ORB_COLORS.length]
      this.glow.outerStrength =
        this.presence.value *
        (GLOW_MIN_STRENGTH + (GLOW_MAX_STRENGTH - GLOW_MIN_STRENGTH) * swell)
    }
  }

  private drawOrb(
    orb: Phaser.GameObjects.Graphics,
    color: number,
    pulse: number
  ) {
    const block = (x: number, y: number, width: number, height: number) =>
      orb.fillRect(
        x * ORB_PIXEL,
        y * ORB_PIXEL,
        width * ORB_PIXEL,
        height * ORB_PIXEL
      )
    const fillRoundedOrb = (reach: number) => {
      block(-3 - reach, -2, 6 + 2 * reach, 4)
      for (let step = 1; step <= reach + 1; step++) {
        const halfWidth = 3 + reach - step
        block(-halfWidth, -2 - step, 2 * halfWidth, 1)
        block(-halfWidth, 1 + step, 2 * halfWidth, 1)
      }
    }
    orb.clear()
    const haloStrength = ORB_PULSE_MIN + (1 - ORB_PULSE_MIN) * pulse
    ORB_HALO_LAYERS.forEach(({ reach, alpha }) => {
      orb.fillStyle(color, alpha * haloStrength)
      fillRoundedOrb(reach)
    })
    orb.fillStyle(color)
    fillRoundedOrb(0)
    orb.fillStyle(0xffffff, 0.55)
    block(-2, -2, 4, 4)
    orb.fillStyle(0xffffff)
    block(-2, -1, 4, 2)
    block(-1, -2, 2, 4)
  }
}
