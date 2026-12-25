import Phaser from "phaser"
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BOARD_X_START,
  BOARD_Y_START,
  CELL_HEIGHT,
  CELL_WIDTH
} from "../../../../config"
import { preference } from "../../preferences"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { AUTUMN_LEAF_COLORS, drawMapleLeaf } from "./maple-leaf"

export default class WeatherManager {
  scene: Phaser.Scene
  screen: Phaser.Geom.Rectangle
  colorFilter: Phaser.GameObjects.Rectangle | undefined
  particlesEmitters: Phaser.GameObjects.Particles.ParticleEmitter[]
  image: Phaser.GameObjects.Image | undefined
  images: Phaser.GameObjects.Image[]
  graphics: Phaser.GameObjects.Graphics[]
  fadingLayers: Phaser.GameObjects.Container[]
  timers: Phaser.Time.TimerEvent[]
  tweens: Phaser.Tweens.BaseTween[]
  containers: Phaser.GameObjects.Container[]
  tileSprites: Phaser.GameObjects.TileSprite[]
  rectangles: Phaser.GameObjects.Rectangle[]
  fxs: Phaser.Filters.Controller[]

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.screen = new Phaser.Geom.Rectangle(0, 0, 3000, 2000)
    this.particlesEmitters = []
    this.images = []
    this.graphics = []
    this.fadingLayers = []
    this.timers = []
    this.tweens = []
    this.containers = []
    this.tileSprites = []
    this.rectangles = []
    this.fxs = []
  }

  addRain() {
    const offscreenSource = {
      x: { min: 0, max: 2000 },
      y: { min: 0, max: 100 }
    }

    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x296383,
        0.3
      ).setDepth(DEPTH.WEATHER_FX)
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 50,
        speedY: { min: 260, max: 280 },
        lifespan: 5000,
        scale: 0.5
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 100,
        speedY: { min: 360, max: 380 },
        lifespan: 5000,
        scale: 0.8
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 200,
        quantity: 4,
        speedY: { min: 460, max: 480 },
        lifespan: 5000
      })
    )
  }

  addSnow() {
    const offscreenSource = {
      x: { min: 0, max: 2000 },
      y: { min: 0, max: 100 }
    }
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xa7cade,
        0.3
      ).setDepth(DEPTH.WEATHER_FX)
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "snowflakes", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 10,
        speedY: { min: 70, max: 80 },
        lifespan: 5000,
        scale: 0.5
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "snowflakes", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 20,
        speedY: { min: 100, max: 110 },
        lifespan: 5000,
        scale: 0.8
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "snowflakes", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 40,
        speedY: { min: 200, max: 210 },
        lifespan: 5000
      })
    )
  }

  addSun() {
    this.image = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 550, 250, "sun")
        .setScale(4, 4)
        .setDepth(DEPTH.WEATHER_FX)
    )
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xffe800,
        0.15
      ).setDepth(DEPTH.WEATHER_FX)
    )
  }

  addSandstorm() {
    const leftScreenSource = {
      x: { min: -200, max: 600 },
      y: { min: 500, max: 1500 }
    }
    const deathZoneSource = new Phaser.Geom.Rectangle(0, 0, 2000, 4000)

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "sand", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 25,
        speedX: { min: 560, max: 580 },
        speedY: { min: -500, max: -600 },
        lifespan: 3000,
        scale: 0.8
      }),
      this.scene.add.particles(0, 0, "sand", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 50,
        speedX: { min: 560, max: 580 },
        speedY: { min: -600, max: -700 },
        lifespan: 3000,
        scale: 1.2
      }),
      this.scene.add.particles(0, 0, "sand", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 100,
        quantity: 4,
        scale: 1.5,
        speedX: { min: 660, max: 680 },
        speedY: { min: -600, max: -700 },
        lifespan: 3000
      })
    )

    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x9a791a,
        0.2
      ).setDepth(DEPTH.WEATHER_FX)
    )
  }

  addNight() {
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x141346,
        0.6
      ).setDepth(DEPTH.WEATHER_FX)
    )
  }

  addDrought() {
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xa04818,
        0.3
      ).setDepth(DEPTH.WEATHER_FX)
    )

    // Add heat haze effect using WebGL shader
    if (
      this.scene.renderer.type === Phaser.WEBGL &&
      !preference("disableAnimatedTilemap")
    ) {
      this.fxs =
        (this.scene as GameScene).map?.layers.map((layer) => {
          const tilemapLayer = layer.tilemapLayer
          tilemapLayer.enableFilters()
          return tilemapLayer.filters!.external.addDisplacement(
            "distort",
            -0.001,
            0
          )
        }) ?? []

      this.tweens = [
        this.scene.tweens.add({
          targets: this.fxs,
          x: 0.001,
          y: 0,
          yoyo: true,
          loop: -1,
          duration: 500,
          ease: "sine.inout"
        })
      ]
    }
  }

  addBloodMoon() {
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x460818,
        0.6
      ).setDepth(DEPTH.WEATHER_FX)
    )

    const offscreenSource = {
      x: { min: 0, max: 2000 },
      y: { min: 0, max: 100 }
    }

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 400,
        speedY: { min: 260, max: 280 },
        tint: 0xff0000,
        lifespan: 5000,
        scale: 0.7
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 500,
        speedY: { min: 360, max: 380 },
        tint: 0xff0000,
        lifespan: 5000,
        scale: 0.8
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 800,
        quantity: 4,
        speedY: { min: 460, max: 480 },
        tint: 0xff0000,
        lifespan: 5000
      })
    )
  }

  addWind() {
    const leftScreenSource = {
      x: { min: 0, max: 100 },
      y: { min: 0, max: 1000 }
    }
    const deathZoneSource = new Phaser.Geom.Rectangle(0, 0, 2000, 4000)

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "wind", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 100,
        speedX: { min: 500, max: 800 },
        speedY: { min: -100, max: 100 },
        lifespan: 2000,
        scale: 1
      }),
      this.scene.add.particles(0, 0, "wind", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 100,
        speedX: { min: 1000, max: 1400 },
        speedY: { min: -100, max: 100 },
        lifespan: 2000,
        scale: 0.5
      })
    )
  }

  addSmog() {
    this.image = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1000, 500, "clouds")
        .setTint(0x508050)
        .setScale(3, 2)
        .setOrigin(0.5)
        .setDepth(DEPTH.WEATHER_FX)
        .setAlpha(0.5)
    )
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x6e994c,
        0.15
      ).setDepth(DEPTH.WEATHER_FX)
    )

    const leftScreenSource = {
      x: { min: -200, max: -100 },
      y: { min: 0, max: 1000 }
    }
    const rightScreenSource = {
      x: { min: 2100, max: 2200 },
      y: { min: 0, max: 1000 }
    }
    const deathZoneSource = new Phaser.Geom.Rectangle(-250, 0, 2500, 4000)

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "smog", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 400,
        speedX: { min: 100, max: 160 },
        speedY: { min: 0, max: 0 },
        lifespan: 20000,
        scale: 1
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "smog", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 600,
        speedX: { min: 80, max: 140 },
        speedY: { min: 0, max: 0 },
        lifespan: 20000,
        scale: 2
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "smog", {
        ...rightScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 400,
        speedX: { min: -160, max: -100 },
        speedY: { min: 0, max: 0 },
        lifespan: 20000,
        scale: 1
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "smog", {
        ...rightScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 600,
        speedX: { min: -140, max: -80 },
        speedY: { min: 0, max: 0 },
        lifespan: 20000,
        scale: 2
      })
    )
  }

  addMurky() {
    this.image = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1000, 500, "clouds")
        .setTint(0x80c0a0)
        .setScale(2, 1)
        .setOrigin(0.5)
        .setDepth(DEPTH.WEATHER_FX)
        .setAlpha(0.25)
    )
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x142e59,
        0.3
      ).setDepth(DEPTH.WEATHER_FX)
    )

    const leftScreenSource = {
      x: { min: -200, max: -100 },
      y: { min: 0, max: 1000 }
    }
    const rightScreenSource = {
      x: { min: 2100, max: 2200 },
      y: { min: 0, max: 1000 }
    }
    const deathZoneSource = new Phaser.Geom.Rectangle(-250, 0, 2500, 4000)

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "fog", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 600,
        speedX: { min: 20, max: 30 },
        speedY: { min: 0, max: 0 },
        lifespan: 40000,
        scale: 1
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "fog", {
        ...leftScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 1000,
        speedX: { min: 15, max: 25 },
        speedY: { min: 0, max: 0 },
        lifespan: 40000,
        scale: 2
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "fog", {
        ...rightScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 600,
        speedX: { min: -20, max: -30 },
        speedY: { min: 0, max: 0 },
        lifespan: 40000,
        scale: 1
      })
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "fog", {
        ...rightScreenSource,
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 1000,
        speedX: { min: -15, max: -25 },
        speedY: { min: 0, max: 0 },
        lifespan: 40000,
        scale: 2
      })
    )
  }

  addMist() {
    const offscreenSource = {
      x: { min: 0, max: 2000 },
      y: { min: 900, max: 1000 }
    }
    this.image = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1000, 500, "clouds")
        .setScale(3, 2)
        .setOrigin(0.5)
        .setDepth(DEPTH.WEATHER_FX)
        .setAlpha(0.4)
    )
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x994c6e,
        0.15
      ).setDepth(DEPTH.WEATHER_FX)
    )
    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "snowflakes", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 20,
        speedY: { min: -60, max: -40 },
        lifespan: 5000,
        scale: 1,
        tint: 0xff80ae,
        alpha: { start: 1, end: 0 }
      }),
      this.scene.add.particles(0, 0, "snowflakes", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 40,
        speedY: { min: -60, max: -40 },
        lifespan: 5000,
        scale: 2,
        tint: 0xff80be,
        alpha: { start: 1, end: 0 }
      })
    )
  }

  addStorm() {
    const offscreenSource = {
      x: { min: 0, max: 2000 },
      y: { min: 0, max: 100 }
    }
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x2b3838,
        0.4
      ).setDepth(DEPTH.WEATHER_FX)
    )

    this.particlesEmitters.push(
      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 200,
        quantity: 12,
        speedY: { min: 700, max: 800 },
        speedX: { min: 900, max: 1000 },
        lifespan: 5000,
        scale: 0.8,
        tint: 0xa0a0a0
      }),

      this.scene.add.particles(0, 0, "rain", {
        ...offscreenSource,
        deathZone: { source: this.screen, type: "onLeave" },
        frequency: 200,
        quantity: 8,
        speedY: { min: 800, max: 1000 },
        speedX: { min: 1000, max: 1200 },
        lifespan: 5000,
        scale: 1,
        tint: 0xa0a0a0
      })
    )
  }

  addAurora() {
    const fadeIn = 1200
    const arcColors = [0xefe726, 0xb4436e, 0xa80155, 0x950274]
    const sparkTints = [0xf0c698, 0xefe726, 0xb4436e, 0xa80155, 0x950274]
    const auroraPalette = [
      0xf0c698, // cream
      0xefe726, // yellow
      0xb4436e, // rose
      0xa80155, // magenta
      0x950274, // purple
      0xa80155, // magenta
      0xb4436e // rose
    ]

    // full-width sky region (the canvas is ~1950 wide) — the aurora now washes
    // uniformly across the whole sky instead of two side curtains
    const region = { minX: -40, maxX: 1990, minY: 60, maxY: 980 }

    // uniform greyish base tint. The aurora/sparks/lightning are all additive
    // (SCREEN/ADD) and only read against a darker canvas. MULTIPLY (rather than
    // a normal overlay) crushes bright map regions — grass, sand — down toward
    // dark while barely touching already-dark regions, so the weather reads the
    // same everywhere. Rendered first so it sits under the glow.
    const tintAlpha = 0.50 // brighten/darken base tint
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(this.scene, 1500, 1000, 3000, 2000, 0x282b34, tintAlpha)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setDepth(DEPTH.WEATHER_FX)
        .setAlpha(0)
    )
    // ease the tint in
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: tintAlpha,
        duration: fadeIn,
        ease: "sine.out"
      })
    )

    // --- textures ------------------------------------------------------
    // soft radial glow (for the faint background haze)
    const glowKey = "aurora-blob"
    if (!this.scene.textures.exists(glowKey)) {
      const size = 256
      const tex = this.scene.textures.createCanvas(glowKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const glow = ctx.createRadialGradient(r, r, 0, r, r, r)
        glow.addColorStop(0, "rgba(255,255,255,1)")
        glow.addColorStop(0.4, "rgba(255,255,255,0.55)")
        glow.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }
    //---  the metallic sparks
    const sparkKey = "steel-spark"
    if (!this.scene.textures.exists(sparkKey)) {
      const w = 8
      const h = 48
      const tex = this.scene.textures.createCanvas(sparkKey, w, h)
      if (tex) {
        const ctx = tex.getContext()
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, "rgba(255,255,255,0)")
        g.addColorStop(0.5, "rgba(255,255,255,1)")
        g.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        tex.refresh()
      }
    }

    // --- soft aurora, spread evenly over the whole sky ------------------
    // a jittered grid of wide, overlapping blobs so the colour blends into one
    // continuous aurora wash rather than distinct curtains
    const cols = 6
    const rows = 4
    let colorIndex = 0
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x =
          region.minX +
          ((c + 0.5) / cols) * (region.maxX - region.minX) +
          Phaser.Math.Between(-70, 70)
        const y =
          region.minY +
          ((r + 0.5) / rows) * (region.maxY - region.minY) +
          Phaser.Math.Between(-60, 60)
        const baseAlpha = 0.09 + Phaser.Math.FloatBetween(0, 0.05)
        const blob = this.scene.add.existing(
          new Phaser.GameObjects.Image(this.scene, x, y, glowKey)
            .setOrigin(0.5)
            .setDepth(DEPTH.WEATHER_FX)
            .setBlendMode(Phaser.BlendModes.SCREEN)
            .setTint(auroraPalette[colorIndex++ % auroraPalette.length])
            .setScale(3.2, 3.0) // wide + overlapping → uniform coverage
            .setAlpha(0)
        )
        this.images.push(blob)

        // ease each blob in, staggered across the grid so the aurora washes in
        const entranceDelay = (r * cols + c) * 60
        this.tweens.push(
          this.scene.tweens.add({
            targets: blob,
            alpha: baseAlpha,
            duration: fadeIn,
            delay: entranceDelay,
            ease: "sine.out"
          })
        )

        // The sky stays present — no fade in/out. Instead each blob slowly
        // wanders on X and Y at *different* periods (a lissajous drift) so the
        // coloured blobs keep sliding over one another and mixing. Brightness
        // only drifts gently and never dips low, so the aurora never vanishes.
        this.tweens.push(
          this.scene.tweens.add({
            targets: blob,
            x: x + Phaser.Math.Between(-180, 180),
            scaleX: { from: 2.9, to: 3.8 },
            alpha: { from: baseAlpha * 0.75, to: baseAlpha * 1.35 },
            duration: 5000 + Phaser.Math.Between(0, 2800),
            delay: fadeIn + entranceDelay + Phaser.Math.Between(0, 2200),
            yoyo: true,
            repeat: -1,
            ease: "sine.inout"
          })
        )
        this.tweens.push(
          this.scene.tweens.add({
            targets: blob,
            y: y + Phaser.Math.Between(-130, 130),
            scaleY: { from: 2.7, to: 3.5 },
            duration: 6500 + Phaser.Math.Between(0, 3000), // different period → wander
            delay: fadeIn + entranceDelay + Phaser.Math.Between(0, 2200),
            yoyo: true,
            repeat: -1,
            ease: "sine.inout"
          })
        )
      }
    }

    // --- fast, sharp metallic sparks streaking upward, across the whole width.
    // Spawned as tracked Images (not a particle emitter) so they survive a
    // spectate round-trip and get cleaned up the same way as the other effects.
    const spawnUpSpark = () => {
      const x = Phaser.Math.Between(region.minX, region.maxX)
      const y = Phaser.Math.Between(region.minY + 60, region.maxY)
      const s = Phaser.Math.FloatBetween(0.7, 1.0)
      const spark = this.scene.add.existing(
        new Phaser.GameObjects.Image(this.scene, x, y, sparkKey)
          .setDepth(DEPTH.WEATHER_FX)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(Phaser.Utils.Array.GetRandom(sparkTints))
          .setRotation(Phaser.Math.FloatBetween(-0.2, 0.2))
          .setScale(s)
          .setAlpha(1)
      )
      this.images.push(spark)
      this.tweens.push(
        this.scene.tweens.add({
          targets: spark,
          y: y - Phaser.Math.Between(120, 320), // streak upward
          x: x + Phaser.Math.Between(-40, 40),
          scaleX: s * 0.2,
          scaleY: s * 0.2,
          alpha: 0,
          duration: Phaser.Math.Between(400, 1000),
          ease: "sine.out",
          onComplete: () => {
            spark.destroy()
            this.images = this.images.filter((im) => im !== spark)
          }
        })
      )
    }
    this.timers.push(
      this.scene.time.delayedCall(fadeIn, () => {
        this.timers.push(
          this.scene.time.addEvent({
            delay: 55,
            loop: true,
            callback: () => {
              const n = Phaser.Math.Between(1, 2)
              for (let k = 0; k < n; k++) spawnUpSpark()
            }
          })
        )
      })
    )

    // --- crackling lightning arcs, forking down from the top of the sky
    const makeBolt = (x0: number, y0: number, x1: number, y1: number) => {
      const segs = Phaser.Math.Between(5, 9)
      const pts: { x: number; y: number }[] = [{ x: x0, y: y0 }]
      for (let s = 1; s <= segs; s++) {
        const t = s / segs
        const yy = Phaser.Math.Linear(y0, y1, t)
        const xx = Phaser.Math.Linear(x0, x1, t)
        const jitter = s === segs ? 0 : Phaser.Math.Between(-45, 45)
        pts.push({ x: xx + jitter, y: yy })
      }
      return pts
    }
    const stroke = (
      g: Phaser.GameObjects.Graphics,
      pts: { x: number; y: number }[]
    ) => {
      g.beginPath()
      g.moveTo(pts[0].x, pts[0].y)
      for (let s = 1; s < pts.length; s++) g.lineTo(pts[s].x, pts[s].y)
      g.strokePath()
    }
    const regionH = region.maxY - region.minY
    const spawnArc = () => {
      // originate above the top edge of the sky and fork downward, drifting
      // sideways as they descend so they don't read as vertical mid-screen lines.
      // All derived from `region` so the bolts stay aligned if the region changes
      const x0 = Phaser.Math.Between(region.minX, region.maxX)
      const y0 = region.minY - Phaser.Math.Between(20, 120)
      const x1 = x0 + Phaser.Math.Between(-180, 180)
      const y1 = region.minY + Phaser.Math.Between(regionH * 0.4, regionH * 0.92)
      const color = Phaser.Utils.Array.GetRandom(arcColors)
      const pts = makeBolt(x0, y0, x1, y1)
      const g = this.scene.add
        .graphics()
        .setDepth(DEPTH.WEATHER_FX)
        .setBlendMode(Phaser.BlendModes.ADD)
      g.lineStyle(8, color, 0.22)
      stroke(g, pts)
      g.lineStyle(2.5, 0xffffff, 0.95)
      stroke(g, pts)
      this.graphics.push(g)
      this.tweens.push(
        this.scene.tweens.add({
          targets: g,
          alpha: 0,
          duration: Phaser.Math.Between(110, 260),
          ease: "cubic.in",
          onComplete: () => {
            g.destroy()
            const idx = this.graphics.indexOf(g)
            if (idx >= 0) this.graphics.splice(idx, 1)
          }
        })
      )
    }
    // bursty crackle: every tick, fire 0-2 bolts so gaps and clusters happen.
    // Delayed so the lightning eases in after the aurora wash rather than
    // snapping on instantly.
    this.timers.push(
      this.scene.time.delayedCall(fadeIn, () => {
        this.timers.push(
          this.scene.time.addEvent({
            delay: 350,
            loop: true,
            callback: () => {
              const n = Phaser.Math.Between(0, 2)
              for (let k = 0; k < n; k++) spawnArc()
            }
          })
        )
      })
    )

    // --- rare jagged white sparks snapping across the sky: small electric
    // texture that fires only occasionally
    const spawnCrackle = () => {
      const x0 = Phaser.Math.Between(region.minX, region.maxX)
      const y0 = Phaser.Math.Between(region.minY, region.maxY)
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2)
      const len = Phaser.Math.Between(45, 120)
      const x1 = x0 + Math.cos(ang) * len
      const y1 = y0 + Math.sin(ang) * len
      // perpendicular unit vector for jitter proportional to the bolt length
      const perpX = -Math.sin(ang)
      const perpY = Math.cos(ang)
      const segs = Phaser.Math.Between(3, 5)
      const pts: { x: number; y: number }[] = [{ x: x0, y: y0 }]
      for (let s = 1; s <= segs; s++) {
        const t = s / segs
        const j =
          s === segs ? 0 : Phaser.Math.FloatBetween(-1, 1) * len * 0.2
        pts.push({
          x: Phaser.Math.Linear(x0, x1, t) + perpX * j,
          y: Phaser.Math.Linear(y0, y1, t) + perpY * j
        })
      }
      const g = this.scene.add
        .graphics()
        .setDepth(DEPTH.WEATHER_FX)
        .setBlendMode(Phaser.BlendModes.ADD)
      g.lineStyle(4, 0xbcd4ff, 0.25)
      stroke(g, pts)
      g.lineStyle(1.5, 0xffffff, 0.9) // jagged white core
      stroke(g, pts)
      this.graphics.push(g)
      this.tweens.push(
        this.scene.tweens.add({
          targets: g,
          alpha: 0,
          duration: Phaser.Math.Between(90, 200),
          ease: "cubic.in",
          onComplete: () => {
            g.destroy()
            const idx = this.graphics.indexOf(g)
            if (idx >= 0) this.graphics.splice(idx, 1)
          }
        })
      )
    }
    // rare: most ticks fire nothing, an occasional single spark
    this.timers.push(
      this.scene.time.delayedCall(fadeIn, () => {
        this.timers.push(
          this.scene.time.addEvent({
            delay: 700,
            loop: true,
            callback: () => {
              if (Math.random() < 0.5) spawnCrackle()
            }
          })
        )
      })
    )
  }

  addPlague() {
    // --- dead-ground pall: a dark, desaturated brown-green haze that drains
    // the life out of the battlefield so nothing looks alive underneath
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x14160e,
        0.42
      ).setDepth(DEPTH.WEATHER_FX)
    )
    // faint, uneven "rot" throb so the darkness feels alive with decay
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: { from: 0.38, to: 0.5 },
        duration: 3600,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // --- tiny, noisy "bug" speck texture, generated once. A couple of offset
    // dark dots give each speck an irregular, grainy silhouette.
    const bugKey = "plague-bug"
    if (!this.scene.textures.exists(bugKey)) {
      const size = 6
      const tex = this.scene.textures.createCanvas(bugKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        ctx.fillStyle = "rgba(20,22,10,1)"
        ctx.fillRect(1, 2, 3, 2) // body
        ctx.fillRect(3, 1, 2, 2) // head / offset chunk
        ctx.fillRect(0, 3, 2, 1) // trailing leg speck
        tex.refresh()
      }
    }

    // muddy green-brown carapaces, a couple lighter so the swarm still reads
    const bugTints = [0x2b3316, 0x39401c, 0x222c12, 0x161c0c, 0x47501f]

    // Spawn from a border frame (canvas is 1950x1000) and cull anything that
    // reaches the centre, so the middle of the field (where the units fight)
    // stays clean while the bugs teem thickest at the edges and thin inward.
    const bands = [
      new Phaser.Geom.Rectangle(0, 0, 300, 1000), // left
      new Phaser.Geom.Rectangle(1650, 0, 300, 1000), // right
      new Phaser.Geom.Rectangle(300, 0, 1350, 160), // top
      new Phaser.Geom.Rectangle(300, 840, 1350, 160) // bottom
    ]
    // single custom emit zone that scatters points across all four bands
    // (Phaser 4 does not reliably honour an array of emit zones)
    const emitZone = {
      type: "random" as const,
      source: {
        getRandomPoint: (vec: Phaser.Types.Math.Vector2Like) => {
          const band = Phaser.Utils.Array.GetRandom(bands)
          vec.x = band.x + Math.random() * band.width
          vec.y = band.y + Math.random() * band.height
          return vec
        }
      }
    }
    const cleanCenter = new Phaser.Geom.Rectangle(300, 160, 1350, 680)

    // --- dark substrate haze so the swarm emerges from gloom at the edges
    // rather than popping against clean dark ground
    const hazeKey = "plague-haze"
    if (!this.scene.textures.exists(hazeKey)) {
      const size = 256
      const tex = this.scene.textures.createCanvas(hazeKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const glow = ctx.createRadialGradient(r, r, 0, r, r, r)
        glow.addColorStop(0, "rgba(255,255,255,0.9)")
        glow.addColorStop(0.5, "rgba(255,255,255,0.4)")
        glow.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }
    for (let i = 0; i < 10; i++) {
      const p = new Phaser.Math.Vector2()
      emitZone.source.getRandomPoint(p)
      const baseAlpha = 0.1 + Phaser.Math.FloatBetween(0, 0.08)
      const haze = this.scene.add.existing(
        new Phaser.GameObjects.Image(this.scene, p.x, p.y, hazeKey)
          .setOrigin(0.5)
          .setDepth(DEPTH.WEATHER_FX)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setTint(0x1c2410)
          .setScale(Phaser.Math.FloatBetween(2.2, 3.4))
          .setAlpha(baseAlpha)
      )
      this.images.push(haze)
      this.tweens.push(
        this.scene.tweens.add({
          targets: haze,
          alpha: { from: baseAlpha * 0.5, to: baseAlpha + 0.06 },
          duration: 3000 + Phaser.Math.Between(0, 2500),
          delay: Phaser.Math.Between(0, 2000),
          yoyo: true,
          repeat: -1,
          ease: "sine.inout"
        })
      )
    }

    // dense swarm darting in every direction — reads as millions of crawling
    // bugs eating everything. Several layers of size/speed give teeming depth.
    const swarm = (
      frequency: number,
      quantity: number,
      speed: number,
      scale: number,
      lifespan: { min: number; max: number },
      alphaStart = 1
    ) =>
      this.scene.add
        .particles(0, 0, bugKey, {
          emitZone,
          deathZone: { source: cleanCenter, type: "onEnter" },
          frequency,
          quantity,
          lifespan,
          speedX: { min: -speed, max: speed },
          speedY: { min: -speed, max: speed },
          scale: { min: scale * 0.55, max: scale },
          rotate: { min: 0, max: 360 },
          alpha: { start: alphaStart, end: 0 },
          tint: bugTints
        })
        .setDepth(DEPTH.WEATHER_FX)

    this.particlesEmitters.push(
      // fast tiny flies flickering everywhere
      swarm(6, 7, 150, 0.6, { min: 500, max: 1100 }),
      // mid layer
      swarm(9, 8, 95, 0.85, { min: 700, max: 1400 }),
      // slower, slightly larger crawlers
      swarm(14, 6, 50, 1.1, { min: 1000, max: 2000 }),
      // big, out-of-focus foreground bugs streaking past the "camera" for depth
      swarm(69, 1, 260, 3.2, { min: 350, max: 700 }, 0.5)
    )
  }

  addEclipse() {
    // the field stays bathed in warm sunlight underneath
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xffe0a0,
        0.1
      ).setDepth(DEPTH.WEATHER_FX)
    )

    // a soft dark void that creeps in from the bottom-right corner and keeps
    // growing until it blankets the whole board
    const shadowKey = "eclipse-shadow"
    if (!this.scene.textures.exists(shadowKey)) {
      const size = 512
      const tex = this.scene.textures.createCanvas(shadowKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const g = ctx.createRadialGradient(r, r, 0, r, r, r)
        g.addColorStop(0, "rgba(20,12,44,1)")
        g.addColorStop(0.82, "rgba(20,12,44,1)")
        g.addColorStop(1, "rgba(20,12,44,0)") // soft leading edge
        ctx.fillStyle = g
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }
    // centred on the bottom-right corner so the darkness is densest there
    const shadow = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1950, 1000, shadowKey)
        .setScale(0.6)
        .setAlpha(0)
        .setDepth(DEPTH.WEATHER_FX)
    )
    this.images.push(shadow)
    // fade the void up, then grow it steadily to swallow the board
    this.tweens.push(
      this.scene.tweens.add({
        targets: shadow,
        alpha: 0.29,
        duration: 2000,
        ease: "sine.out"
      })
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: shadow,
        scale: 9,
        duration: 7000,
        ease: "sine.out"
      })
    )

    // psychic "third eyes"
    const eyeKey = "eclipse-eye"
    if (!this.scene.textures.exists(eyeKey)) {
      const w = 128
      const h = 112
      const tex = this.scene.textures.createCanvas(eyeKey, w, h)
      if (tex) {
        const ctx = tex.getContext()
        const cx = w / 2
        const cy = h / 2
        const eyeW = 58
        const eyeH = 36

        // almond shaped   
        const almond = () => {
          ctx.beginPath()
          ctx.moveTo(cx - eyeW, cy)
          ctx.bezierCurveTo(cx - eyeW * 0.4, cy - eyeH, cx + eyeW * 0.4, cy - eyeH, cx + eyeW, cy)
          ctx.bezierCurveTo(cx + eyeW * 0.4, cy + eyeH, cx - eyeW * 0.4, cy + eyeH, cx - eyeW, cy)
          ctx.closePath()
        }

        // soft inner glow, clipped to the eye so it never bleeds past the border
        ctx.save()
        almond()
        ctx.clip()
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, eyeW)
        glow.addColorStop(0, "rgba(205,140,255,0.55)")
        glow.addColorStop(1, "rgba(205,140,255,0)")
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, w, h)
        ctx.restore()

        // coloured outline
        ctx.strokeStyle = "rgba(232,205,255,0.95)"
        ctx.lineWidth = 3
        almond()
        ctx.stroke()
        tex.refresh()
      }
    }

    const activeEyes: Phaser.GameObjects.Image[] = []
    const removeEye = (eye: Phaser.GameObjects.Image) => {
      eye.destroy()
      let idx = this.images.indexOf(eye)
      if (idx >= 0) this.images.splice(idx, 1)
      idx = activeEyes.indexOf(eye)
      if (idx >= 0) activeEyes.splice(idx, 1)
    }

    const spawnEye = () => {
      const size = Phaser.Math.FloatBetween(1.0, 1.9) // a bit bigger
      const peak = Phaser.Math.FloatBetween(0.48, 0.64)
      const radius = size * 75 // rough footprint used for spacing

      // find a spot clear of every eye currently on screen
      let x = 0
      let y = 0
      let placed = false
      for (let tries = 0; tries < 15 && !placed; tries++) {
        x = Phaser.Math.Between(180, 1770)
        y = Phaser.Math.Between(140, 880)
        placed = activeEyes.every((e) => {
          const er = (e.getData("radius") as number) ?? 75
          return Phaser.Math.Distance.Between(x, y, e.x, e.y) > radius + er
        })
      }
      if (!placed) return

      const eye = this.scene.add.existing(
        new Phaser.GameObjects.Image(this.scene, x, y, eyeKey)
          .setScale(size, size * 0.06)
          .setAlpha(0)
          .setAngle(Phaser.Math.Between(-12, 12))
          .setDepth(DEPTH.WEATHER_FX)
      )
      eye.setData("radius", radius)
      this.images.push(eye)
      activeEyes.push(eye)
      this.tweens.push(
        this.scene.tweens.add({
          targets: eye,
          scaleY: size,
          alpha: peak,
          duration: 1400,
          ease: "sine.out",
          onComplete: () => {
            this.tweens.push(
              this.scene.tweens.add({
                targets: eye,
                alpha: 0,
                delay: 2500,
                duration: 1600,
                ease: "sine.in",
                onComplete: () => removeEye(eye)
              })
            )
          }
        })
      )
    }

    this.timers.push(
      this.scene.time.delayedCall(7000, () => {
        this.timers.push(
          this.scene.time.addEvent({
            delay: 1750,
            loop: true,
            callback: () => {
              const n = Phaser.Math.Between(0, 2)
              for (let k = 0; k < n; k++) spawnEye()
            }
          })
        )
      })
    )
  }

  addFlood() {
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x1c5a7a,
        0.2
      ).setDepth(DEPTH.WEATHER_FX)
    )

    // bubble texture used by the incoming wavefronts
    const bubbleKey = "flood-bubble"
    if (!this.scene.textures.exists(bubbleKey)) {
      const size = 28
      const tex = this.scene.textures.createCanvas(bubbleKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const fill = ctx.createRadialGradient(r, r, 0, r, r, r)
        fill.addColorStop(0, "rgba(200,235,255,0.15)")
        fill.addColorStop(1, "rgba(200,235,255,0)")
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.arc(r, r, r - 1, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = "rgba(215,242,255,0.9)"
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(r, r, r - 2, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = "rgba(255,255,255,0.9)"
        ctx.beginPath()
        ctx.arc(r - 3, r - 4, 1.5, 0, Math.PI * 2)
        ctx.fill()
        tex.refresh()
      }
    }

    // a diagonal wavefront of bubble splashes rolls across the board (top-down,
    // coming in from NE / SW / NW / SE), one or several at a time
    const spawnWave = (
      dir: { dx: number; dy: number },
      delay: number,
      intensity: number
    ) => {
      const inv = 1 / Math.SQRT2
      const tx = dir.dx * inv
      const ty = dir.dy * inv // unit travel direction
      const px = -ty
      const py = tx // unit vector along the wavefront line

      const fx = 975 - tx * 1500 // start well off the entering edge
      const fy = 500 - ty * 1500
      const frontHalf = 1000
      const travelDist = 3000
      const n = Math.round(Phaser.Math.Between(80, 120) * intensity)
      for (let i = 0; i < n; i++) {
        const along = Phaser.Math.FloatBetween(-frontHalf, frontHalf)
        const jitter = Phaser.Math.FloatBetween(-70, 70)
        const sx = fx + px * along + tx * jitter
        const sy = fy + py * along + ty * jitter
        const baseScale =
          Phaser.Math.FloatBetween(0.06, 0.15) * (0.75 + 0.25 * intensity)
        const baseAlpha = Phaser.Math.FloatBetween(0.55, 0.9)
        const b = this.scene.add.existing(
          new Phaser.GameObjects.Image(this.scene, sx, sy, bubbleKey)
            .setDepth(DEPTH.WEATHER_FX)
            .setScale(baseScale)
            .setAlpha(0)
        )
        this.images.push(b)
        this.tweens.push(
          this.scene.tweens.add({
            targets: b,
            x: sx + tx * travelDist,
            y: sy + ty * travelDist,
            delay,
            duration: Phaser.Math.Between(2400, 3400),
            ease: "linear",
            onUpdate: (tween) => {
              // the crest rises toward the camera at mid-travel, then drops back
              // — a wave crashing in while still moving across the board
              const crest = Math.sin(Math.PI * tween.progress)
              b.setScale(baseScale * (1 + 1.4 * crest))
              b.setAlpha(baseAlpha * (0.25 + 0.75 * crest))
            },
            onComplete: () => {
              b.destroy()
              const idx = this.images.indexOf(b)
              if (idx >= 0) this.images.splice(idx, 1)
            }
          })
        )
      }
    }

    this.timers.push(
      this.scene.time.addEvent({
        delay: 4160, // +25% cadence (was 5200)
        loop: true,
        callback: () => {
          // a wave is really its splatter: a light leading splash, the main
          // crest, then a trailing splash — all from the same direction
          const dir = Phaser.Utils.Array.GetRandom([
            { dx: 1, dy: 1 },
            { dx: -1, dy: 1 },
            { dx: 1, dy: -1 },
            { dx: -1, dy: -1 }
          ])
          spawnWave(dir, 0, 0.35) // pre-splatter
          spawnWave(dir, 550, 1) // main wave
          spawnWave(dir, 1250, 0.45) // post-splatter
        }
      })
    )

    // a couple of slow drifting mist banks reusing the clouds sprite, tinted
    // watery, so the surface reads as flooded rather than just tinted
    this.image = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1000, 520, "clouds")
        .setTint(0x4a8fb0)
        .setScale(3, 1.6)
        .setOrigin(0.5)
        .setDepth(DEPTH.WEATHER_FX)
        .setAlpha(0.18)
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.image,
        x: 1100,
        alpha: { from: 0.12, to: 0.22 },
        duration: 6000,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )
  }

  addElderStorm() {
    // centre on the real battlefield (from the board cell transform) so the eye
    // lines up with the arena: cells span x 672..1344, y 184..664 (centres)
    const cx = 1008
    const cy = 424
    const tilt = 0.5 // vertical squash ≈ 30° view onto the plane

    // --- gloom: tints the whole scene and is the fallback fill behind the
    // clouds, so any area the vortex doesn't reach is still storm-coloured (no
    // hard boundary anywhere). MULTIPLY (rather than a normal overlay) crushes
    // bright map regions — grass, sand — toward the storm-purple so the weather
    // reads the same over bright and dark ground alike.
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0x201024
      )
        .setAlpha(0)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setDepth(DEPTH.WEATHER_FX)
    )
    // ease the gloom in rather than snapping on
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: 0.29, // ~20% less tint than before
        duration: 2000,
        ease: "sine.out"
      })
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: { from: 0.29, to: 0.36 }, // ~20% less gloom
        delay: 2000,
        duration: 4600,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // --- soft radial glow texture (white, tinted per-use) for the currents
    const glowKey = "elder-glow"
    if (!this.scene.textures.exists(glowKey)) {
      const size = 256
      const tex = this.scene.textures.createCanvas(glowKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const g = ctx.createRadialGradient(r, r, 0, r, r, r)
        g.addColorStop(0, "rgba(255,255,255,1)")
        g.addColorStop(0.45, "rgba(255,255,255,0.5)")
        g.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }

    // Vortex geometry, in texture px (the texture is drawn at high res so the
    // cloud puffs stay fine even though the sprite is scaled up a lot). The eye
    // and wall land at these radii * ringScale in world space.
    const innerR = 150 // clear eye radius
    const peakR = 225 // cloud wall crest
    const wallOuter = 330 // outer limit of wall detail
    const ringScale = 700 / innerR // eye world-radius ≈ 700px (whole board fits)

    // --- vortex texture: a clear eye, a cloudy wall, then a SOLID cloud fill
    // sustained all the way to the edge. The outer fill is radially symmetric,
    // so rotation never opens a gap and there is no outer ring edge — the cloud
    // just runs off the board. Wall puffs give the rim its churn.
    const vortexKey = "elder-vortex-v3"
    if (!this.scene.textures.exists(vortexKey)) {
      const size = 1024
      const tex = this.scene.textures.createCanvas(vortexKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        // base: transparent eye -> ramp -> sustained (slightly translucent) fill
        // to the edge. Sitting a touch below full opacity lets the billows below
        // read as rolling masses with depth between them.
        const base = ctx.createRadialGradient(r, r, 0, r, r, r)
        base.addColorStop(0, "rgba(255,255,255,0)")
        base.addColorStop(innerR / r, "rgba(255,255,255,0)")
        base.addColorStop(peakR / r, "rgba(255,255,255,0.82)")
        base.addColorStop(1, "rgba(255,255,255,0.82)")
        ctx.fillStyle = base
        ctx.fillRect(0, 0, size, size)
        // cloudy wall detail (visible where the base is still ramping)
        for (let i = 0; i < 1800; i++) {
          const t = Math.random()
          const rr = innerR + t * (wallOuter - innerR)
          const theta =
            Math.random() * Math.PI * 2 +
            ((rr - innerR) / (wallOuter - innerR)) * 1.6 // spiral curl
          const x = r + Math.cos(theta) * rr
          const y = r + Math.sin(theta) * rr
          const w =
            rr < peakR
              ? (rr - innerR) / (peakR - innerR)
              : 1 - (rr - peakR) / (wallOuter - peakR)
          const ww = Math.max(0, Math.min(1, w))
          const blob = Phaser.Math.Linear(5, 20, ww)
          const alpha = 0.1 * ww
          const grad = ctx.createRadialGradient(x, y, 0, x, y, blob)
          grad.addColorStop(0, `rgba(255,255,255,${alpha})`)
          grad.addColorStop(1, "rgba(255,255,255,0)")
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(x, y, blob, 0, Math.PI * 2)
          ctx.fill()
        }
        // outer billows: big, soft, sparse masses across the whole outer field
        // so the far cloud rolls in 3D (with the layers spinning at different
        // speeds) instead of being a flat wall
        for (let i = 0; i < 1400; i++) {
          const rr = peakR + Math.random() * (r - peakR)
          const theta =
            Math.random() * Math.PI * 2 +
            ((rr - innerR) / (r - innerR)) * 2.4 // long banding sweep
          const x = r + Math.cos(theta) * rr
          const y = r + Math.sin(theta) * rr
          const blob = Phaser.Math.Linear(22, 72, Math.random())
          const alpha = 0.03 + 0.05 * Math.random()
          const grad = ctx.createRadialGradient(x, y, 0, x, y, blob)
          grad.addColorStop(0, `rgba(255,255,255,${alpha})`)
          grad.addColorStop(1, "rgba(255,255,255,0)")
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(x, y, blob, 0, Math.PI * 2)
          ctx.fill()
        }
        tex.refresh()
      }
    }

    // --- the vortex lives in a container tilted ~30° toward the ground: its
    // children rotate in-plane, then the container foreshortens Y, so the ring
    // spins like a hurricane seen at an angle instead of tumbling like a coin
    const vortex = this.scene.add
      .container(cx, cy)
      .setDepth(DEPTH.WEATHER_FX)
      .setScale(1, tilt)
      .setAlpha(0)
    this.containers.push(vortex)
    // let the whole vortex swirl in instead of popping on
    this.tweens.push(
      this.scene.tweens.add({
        targets: vortex,
        alpha: 1,
        duration: 2000,
        ease: "sine.out"
      })
    )

    // --- inner tint: eases the harsh brightness gap between a bright battlefield
    // and the dark storm wall. Faint over the centre so the fight stays readable,
    // deepening toward the eye rim to meet the cloud, then gone under the wall.
    const eyeTintKey = "elder-eyetint"
    if (!this.scene.textures.exists(eyeTintKey)) {
      const size = 1024
      const tex = this.scene.textures.createCanvas(eyeTintKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const g = ctx.createRadialGradient(r, r, 0, r, r, r)
        g.addColorStop(0, "rgba(255,255,255,0.1)")
        g.addColorStop((innerR * 0.5) / r, "rgba(255,255,255,0.12)")
        g.addColorStop(innerR / r, "rgba(255,255,255,0.45)")
        g.addColorStop((innerR + (peakR - innerR) * 0.55) / r, "rgba(255,255,255,0)")
        g.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }
    const eyeTint = new Phaser.GameObjects.Image(this.scene, 0, 0, eyeTintKey)
      .setOrigin(0.5)
      .setBlendMode(Phaser.BlendModes.NORMAL)
      .setTint(0x201024)
      .setScale(ringScale)
      .setAlpha(0.72)
    vortex.add(eyeTint)

    // Stacked cloud layers twirling the same way at different speeds. A shared
    // warm-purple family (plum -> mauve-brown -> shadow) so the tints blend
    // instead of fighting; all dark + NORMAL-blended so it reads as storm cloud.
    const donutLayers = [
      { scale: ringScale, alpha: 0.55, tint: 0x3a2246, duration: 32500 },
      { scale: ringScale * 0.94, alpha: 0.5, tint: 0x4a2f3e, duration: 21250 },
      { scale: ringScale * 1.03, alpha: 0.42, tint: 0x160b1a, duration: 26250 },
      // faint inner haze: a slightly smaller copy so a whisper of tint bleeds
      // just inside the eye rim, easing the clear->cloud edge (very subtle)
      { scale: ringScale * 0.92, alpha: 0.09, tint: 0x5a3a5e, duration: 37500 }
    ]
    for (const layer of donutLayers) {
      const donut = new Phaser.GameObjects.Image(this.scene, 0, 0, vortexKey)
        .setOrigin(0.5)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setTint(layer.tint)
        .setScale(layer.scale)
        .setAlpha(layer.alpha)
      vortex.add(donut)
      // continuous rotation = the hurricane twirling
      this.tweens.push(
        this.scene.tweens.add({
          targets: donut,
          angle: 360,
          duration: layer.duration,
          repeat: -1,
          ease: "linear"
        })
      )
      // slow breathe on scale + alpha so the wall of cloud churns and pulses
      this.tweens.push(
        this.scene.tweens.add({
          targets: donut,
          scale: layer.scale * 1.04,
          alpha: layer.alpha * 0.78,
          duration: 5200,
          yoyo: true,
          repeat: -1,
          ease: "sine.inout"
        })
      )
    }

    // --- currents: bright energy caught in the wall of cloud, riding the band.
    // A round glow stretched along the tangent reads as a fast-moving streak.
    const currentColors = [0xc6a2f0, 0xd9a24e] // soft lilac + warm gold
    const bandR = peakR * ringScale // ride the wall crest
    const spawnCurrent = (opts: {
      alpha: number
      scale: number
      duration: number
      sweep: number
      stretch: number
    }) => {
      const a0 = Phaser.Math.FloatBetween(0, Math.PI * 2)
      const rr = bandR * Phaser.Math.FloatBetween(0.82, 1.12)
      const cur = new Phaser.GameObjects.Image(
        this.scene,
        Math.cos(a0) * rr,
        Math.sin(a0) * rr,
        glowKey
      )
        .setOrigin(0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(Phaser.Utils.Array.GetRandom(currentColors))
        .setAlpha(0)
      vortex.add(cur)
      const driver = { p: 0 }
      this.tweens.push(
        this.scene.tweens.add({
          targets: driver,
          p: 1,
          duration: opts.duration,
          ease: "sine.inout",
          onUpdate: () => {
            const ang = a0 + opts.sweep * driver.p // same direction as the spin
            const fade = Math.sin(Math.PI * driver.p)
            cur
              .setPosition(Math.cos(ang) * rr, Math.sin(ang) * rr)
              .setRotation(ang + Math.PI / 2) // lie along the tangent
              .setScale(
                opts.scale * opts.stretch * (0.7 + 0.5 * fade),
                opts.scale * (0.55 + 0.3 * fade)
              )
              .setAlpha(opts.alpha * fade)
          },
          onComplete: () => cur.destroy()
        })
      )
    }

    // gentle constant drift so the cloud is always subtly moving
    this.timers.push(
      this.scene.time.addEvent({
        delay: 850,
        loop: true,
        callback: () =>
          spawnCurrent({
            alpha: 0.16,
            scale: 1.0,
            duration: Phaser.Math.Between(3200, 4200),
            sweep: Phaser.Math.FloatBetween(0.5, 1.0),
            stretch: 2.2
          })
      })
    )

    // every 2s (matching the weather's stat-buff cadence) a stronger current
    // rips around the eye — the reminder that this is a hurricane
    this.timers.push(
      this.scene.time.addEvent({
        delay: 2000,
        loop: true,
        callback: () => {
          const n = Phaser.Math.Between(2, 3)
          for (let k = 0; k < n; k++) {
            spawnCurrent({
              alpha: 0.5,
              scale: 1.3,
              duration: Phaser.Math.Between(1500, 1900),
              sweep: Phaser.Math.FloatBetween(1.6, 2.4),
              stretch: 3.0
            })
          }
        }
      })
    )

    // --- orbiting cloud wisps: soft, cloud-tinted masses that ride around the
    // eye so the whole wall visibly turns (not just the bright currents). Spread
    // across the wall + outer field, long-lived, NORMAL-blended so they read as
    // cloud rather than glow.
    const wispTints = [0x4a2f3e, 0x3a2246, 0x5a3a5e]
    const spawnWisp = () => {
      const a0 = Phaser.Math.FloatBetween(0, Math.PI * 2)
      const rr = bandR * Phaser.Math.FloatBetween(0.7, 1.5) // wall + outer field
      const sweep = Phaser.Math.FloatBetween(1.2, 2.6)
      const baseAlpha = Phaser.Math.FloatBetween(0.1, 0.22)
      const baseScale = Phaser.Math.FloatBetween(1.6, 3.2)
      const wisp = new Phaser.GameObjects.Image(
        this.scene,
        Math.cos(a0) * rr,
        Math.sin(a0) * rr,
        glowKey
      )
        .setOrigin(0.5)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setTint(Phaser.Utils.Array.GetRandom(wispTints))
        .setAlpha(0)
      vortex.add(wisp)
      const driver = { p: 0 }
      this.tweens.push(
        this.scene.tweens.add({
          targets: driver,
          p: 1,
          duration: Phaser.Math.Between(4500, 7500),
          ease: "sine.inout",
          onUpdate: () => {
            const ang = a0 + sweep * driver.p // same direction as the spin
            const fade = Math.sin(Math.PI * driver.p)
            wisp
              .setPosition(Math.cos(ang) * rr, Math.sin(ang) * rr)
              .setRotation(ang + Math.PI / 2) // stretch along the tangent
              .setScale(
                baseScale * 1.9 * (0.8 + 0.3 * fade),
                baseScale * (0.9 + 0.3 * fade)
              )
              .setAlpha(baseAlpha * fade)
          },
          onComplete: () => wisp.destroy()
        })
      )
    }
    this.timers.push(
      this.scene.time.addEvent({
        delay: 480,
        loop: true,
        callback: () => {
          const n = Phaser.Math.Between(1, 2)
          for (let k = 0; k < n; k++) spawnWisp()
        }
      })
    )

    // --- glow-motes: a sparse, always-on sprinkle that eases in and out as it
    // rides the spin — a soft rose counterpoint to the explosive white surges
    const moteColors = [0xe878c8, 0xf0a0d8]
    const spawnGlowMote = () => {
      const a0 = Phaser.Math.FloatBetween(0, Math.PI * 2)
      const rr = bandR * Phaser.Math.FloatBetween(0.8, 1.2)
      const sweep = Phaser.Math.FloatBetween(0.3, 0.6) // gentle, with the spin
      const baseScale = Phaser.Math.FloatBetween(0.05, 0.11)
      const mote = new Phaser.GameObjects.Image(
        this.scene,
        Math.cos(a0) * rr,
        Math.sin(a0) * rr,
        glowKey
      )
        .setOrigin(0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(Phaser.Utils.Array.GetRandom(moteColors))
        .setAlpha(0)
      vortex.add(mote)
      const driver = { p: 0 }
      this.tweens.push(
        this.scene.tweens.add({
          targets: driver,
          p: 1,
          duration: Phaser.Math.Between(1000, 1700),
          ease: "sine.inout",
          onUpdate: () => {
            const ang = a0 + sweep * driver.p // rides the spin
            const env = Math.sin(Math.PI * driver.p) // glow in and out
            const flick = 0.7 + 0.3 * Math.sin(driver.p * Math.PI * 6)
            mote
              .setPosition(Math.cos(ang) * rr, Math.sin(ang) * rr)
              .setRotation(ang + Math.PI / 2)
              .setScale(baseScale * 2.2, baseScale)
              .setAlpha(0.8 * env * flick)
          },
          onComplete: () => mote.destroy()
        })
      )
    }
    this.timers.push(
      this.scene.time.addEvent({
        delay: 650,
        loop: true,
        callback: () => {
          if (Math.random() < 0.85) spawnGlowMote() // keep it sparse
        }
      })
    )

    // --- energetic sparks: come in explosive surges. A cluster of long, sharp
    // streaks rips along one stretch of the wall, flares instantly, then decays.
    // Not lightning — aether embers snapping around in the hurricane's spin.
    const sparkColors = [0xe8c6ff, 0xffe6a6, 0xffffff]
    const spawnSparkSurge = () => {
      const base = Phaser.Math.FloatBetween(0, Math.PI * 2) // where the surge hits
      const n = Phaser.Math.Between(3, 6)
      for (let k = 0; k < n; k++) {
        const a0 = base + Phaser.Math.FloatBetween(-0.25, 0.25)
        const rr = bandR * Phaser.Math.FloatBetween(0.85, 1.15)
        // always sweep with the spin (clockwise), never against it
        const sweep = Phaser.Math.FloatBetween(0.7, 1.3) // long fast arc
        const baseScale = Phaser.Math.FloatBetween(0.06, 0.13)
        const spark = new Phaser.GameObjects.Image(
          this.scene,
          Math.cos(a0) * rr,
          Math.sin(a0) * rr,
          glowKey
        )
          .setOrigin(0.5)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(Phaser.Utils.Array.GetRandom(sparkColors))
          .setAlpha(0)
        vortex.add(spark)
        const driver = { p: 0 }
        this.tweens.push(
          this.scene.tweens.add({
            targets: driver,
            p: 1,
            delay: Phaser.Math.Between(0, 160), // stagger so the surge ripples
            duration: Phaser.Math.Between(750, 1100),
            ease: "sine.out",
            onUpdate: () => {
              const ang = a0 + sweep * driver.p // rides the spin
              const rad = rr + Math.sin(driver.p * Math.PI) * 14 // bows outward
              const env = Math.pow(1 - driver.p, 1.3) // flare instantly, decay
              spark
                .setPosition(Math.cos(ang) * rad, Math.sin(ang) * rad)
                .setRotation(ang + Math.PI / 2)
                .setScale(baseScale * 5.5, baseScale * 0.8) // long, sharp streak
                .setAlpha(env)
            },
            onComplete: () => spark.destroy()
          })
        )
      }
    }
    this.timers.push(
      this.scene.time.addEvent({
        delay: 700,
        loop: true,
        callback: () => spawnSparkSurge()
      })
    )
  }

  addDistortion() {
    // A weather that doesn't exist IRL: the arena reads as a corrupted simulation
    // — space is physically warped (WebGL displacement), overlaid with a uniform
    // holographic grid + scanlines, and periodically the whole field glitches.
    // Full-arena footprint so the look stays identical over bright OR dark maps.
    const ax = 1500,
      ay = 1000,
      aw = 3000,
      ah = 2000

    // ---- 1. consistent base tint -------------------------------------------
    // A near-opaque dark indigo compresses the underlying scene's brightness so
    // a sunlit town and a midnight cave both settle to the same sci-fi gloom.
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(this.scene, ax, ay, aw, ah, 0x160a2e, 0.55)
        .setDepth(DEPTH.WEATHER_FX)
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: { from: 0.5, to: 0.6 },
        duration: 3200,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )
    // additive violet/cyan energy wash for the colour grade (SCREEN keeps it
    // uniform: it lifts the flattened base by the same amount everywhere)
    const energyWash = this.scene.add.graphics().setDepth(DEPTH.WEATHER_FX)
    energyWash.setBlendMode(Phaser.BlendModes.SCREEN)
    energyWash.fillStyle(0x4a2a9c, 1)
    energyWash.fillRect(0, 0, aw, ah)
    energyWash.setAlpha(0.1)
    this.graphics.push(energyWash)
    this.tweens.push(
      this.scene.tweens.add({
        targets: energyWash,
        alpha: { from: 0.07, to: 0.16 },
        duration: 2600,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // ---- 3. holographic grid + scanlines (uniform digital overlay) ---------
    // A seamless tile of neon grid lines + fine scanlines, scrolled a single
    // period on loop so the whole field shimmers evenly (no localized hotspots).
    const gridKey = "distortion-grid"
    const tile = 48 // grid + scroll period
    if (!this.scene.textures.exists(gridKey)) {
      const tex = this.scene.textures.createCanvas(gridKey, tile, tile)
      if (tex) {
        const ctx = tex.getContext()
        ctx.clearRect(0, 0, tile, tile)
        // grid lines (cyan)
        ctx.strokeStyle = "rgba(120,235,255,0.5)"
        ctx.lineWidth = 1
        ctx.strokeRect(0.5, 0.5, tile, tile)
        // fine scanlines every 6px (violet-white)
        ctx.fillStyle = "rgba(190,170,255,0.22)"
        for (let y = 0; y < tile; y += 6) ctx.fillRect(0, y, tile, 1)
        tex.refresh()
      }
    }
    const grid = this.scene.add
      .tileSprite(ax, ay, aw, ah, gridKey)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0.17)
      .setDepth(DEPTH.WEATHER_FX)
    this.tileSprites.push(grid)
    // slow diagonal scroll of the grid = the simulation "flowing"
    this.tweens.push(
      this.scene.tweens.add({
        targets: grid,
        tilePositionX: tile,
        tilePositionY: tile,
        duration: 6000,
        loop: -1,
        ease: "linear"
      })
    )
    // subtle brightness flicker on the whole grid
    this.tweens.push(
      this.scene.tweens.add({
        targets: grid,
        alpha: { from: 0.14, to: 0.23 },
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // ---- 4. glitch tear bands ----------------------------------------------
    // Occasional screen-wide horizontal tears for texture. Muted cyan/violet
    // palette (never white). They snap in fast and explosive, hold for a beat,
    // then fade back out. Only one tear is ever on screen at a time.
    let glitchActive = false
    const glitchPulse = () => {
      glitchActive = true
      const split = Phaser.Math.Between(8, 18)
      const bands: Phaser.GameObjects.Rectangle[] = []
      const nbBands = Phaser.Math.Between(1, 3)
      for (let i = 0; i < nbBands; i++) {
        const band = this.scene.add.existing(
          new Phaser.GameObjects.Rectangle(
            this.scene,
            ax + Phaser.Math.Between(-split, split),
            Phaser.Math.Between(240, 620),
            aw,
            Phaser.Math.Between(3, 12),
            Phaser.Math.RND.pick([0x18f0ff, 0xb0a0ff, 0xff2d7a, 0xffe066]),
            1
          )
            .setBlendMode(Phaser.BlendModes.SCREEN)
            .setAlpha(0)
            .setDepth(DEPTH.WEATHER_FX)
        )
        bands.push(band)
        // tracked so clearWeather() tears them down if the fight ends mid-tear
        this.rectangles.push(band)
      }
      // Procedurally build an erratic "dying signal" timeline so every tear
      // dies to its own rhythm: snap in, then a random mix of steady HOLDs and
      // quick flicker bursts. Holds dim and flickers grow more frequent toward
      // the end, as if the energy is slowly running out; then a final fade.
      const peak = Phaser.Math.FloatBetween(0.15, 0.18)
      const steps: object[] = []
      // ~20% of tears stutter in with a flicker; the rest snap in cleanly
      if (Math.random() < 0.2) {
        const flickers = Phaser.Math.Between(2, 4)
        for (let k = 0; k < flickers; k++) {
          steps.push({ alpha: peak, duration: Phaser.Math.Between(20, 40) })
          steps.push({ alpha: 0.02, duration: Phaser.Math.Between(20, 40) })
        }
        steps.push({ alpha: peak, duration: Phaser.Math.Between(30, 50) })
      } else {
        steps.push({
          alpha: peak,
          duration: Phaser.Math.Between(35, 55),
          ease: "quad.out"
        })
      }
      const beats = Phaser.Math.Between(2, 4)
      for (let i = 0; i < beats; i++) {
        const drain = i / beats // 0 → 1 across the tear's life
        if (Math.random() < 0.12 + 0.28 * drain) {
          // an occasional quick flicker, snapping back to full brightness
          const n = Phaser.Math.Between(1, 2)
          for (let f = 0; f < n; f++) {
            steps.push({
              alpha: Phaser.Math.FloatBetween(0.03, 0.07),
              duration: Phaser.Math.Between(28, 48),
              yoyo: true
            })
          }
        } else {
          // a steady hold at full brightness — the light does not dim
          steps.push({ alpha: peak, duration: Phaser.Math.Between(1100, 1500) })
        }
      }
      // it's light — it doesn't fade, it just cuts out
      steps.push({ alpha: 0, duration: 0 })
      const chain = this.scene.tweens.chain({
        targets: bands,
        tweens: steps,
        onComplete: () => {
          bands.forEach((b) => b.destroy())
          // drop the now-destroyed bands from the tracking array
          this.rectangles = this.rectangles.filter((r) => !bands.includes(r))
          glitchActive = false
        }
      })
      // tracked so clearWeather() stops the timeline on phase change
      this.tweens.push(chain)
    }
    // slow, irregular cadence — but never start a new tear while one is live
    this.timers.push(
      this.scene.time.addEvent({
        delay: 2200,
        loop: true,
        callback: () => {
          if (!glitchActive && Math.random() < 0.6) glitchPulse()
        }
      })
    )
  }

  addMeteorShower() {
    // A warm, dusty paleo-era sky (like drought/zenith) streaked with distant
    // falling meteors. The big impacts on the board are separate per-strike
    // events (battle-manager BOARD_EVENT).
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xc0601c,
        0.3
      ).setDepth(DEPTH.WEATHER_FX)
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: this.colorFilter,
        alpha: { from: 0.26, to: 0.38 },
        duration: 3400,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // meteor streak texture, drawn as chunky pixel-art to match the game: a
    // blocky white-hot head with a stepped, dashed warm tail. Low-res + NEAREST
    // filtering so it stays crisp pixels when scaled up.
    const streakKey = "meteor-streak"
    const streakW = 52
    if (!this.scene.textures.exists(streakKey)) {
      const h = 9
      const tex = this.scene.textures.createCanvas(streakKey, streakW, h)
      if (tex) {
        const ctx = tex.getContext()
        ctx.imageSmoothingEnabled = false
        const cy = 4 // centre row
        const px = (x: number, y: number, c: string) => {
          ctx.fillStyle = c
          ctx.fillRect(x, y, 1, 1)
        }
        const WHITE = "#ffffff",
          PALE = "#ffe9a0",
          ORANGE = "#ff9a3c",
          DEEP = "#e0561a"
        // tail: single-pixel steps from faint dashes to a solid warm core
        for (let x = 6; x < 47; x++) {
          const t = (x - 6) / 40 // 0 at tail tip → 1 near head
          if (t < 0.5 && x % 3 === 0) continue // far tail breaks into dashes
          const c = t > 0.85 ? PALE : t > 0.55 ? ORANGE : DEEP
          px(x, cy, c)
          if (t > 0.72) {
            px(x, cy - 1, c) // thickens toward the head
            px(x, cy + 1, c)
          }
        }
        // blocky white-hot head with a pale tip
        for (const [x, y] of [
          [47, cy - 1],
          [48, cy - 1],
          [47, cy],
          [48, cy],
          [49, cy],
          [47, cy + 1],
          [48, cy + 1]
        ] as const) {
          px(x, y, WHITE)
        }
        px(50, cy, PALE)
        px(46, cy, PALE)
        tex.refresh()
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST)
      }
    }

    // periodically send a distant meteor streaking diagonally across the sky,
    // travelling down and to the right (matching the impact strikes)
    const angle = Math.PI * 0.28 // down and to the right
    const spawnStreak = () => {
      // always start off-screen, above the top edge, so they streak in from far
      // away instead of popping into existence mid-board
      const startX = Phaser.Math.Between(-300, 1200)
      const startY = Phaser.Math.Between(-320, -60)
      const dist = Phaser.Math.Between(700, 1200)
      // derive duration from speed (px/ms): a natural mix of slow drifters and
      // quick zips. Averaging two rolls gives a triangular spread — mid speeds
      // common, extremes uncommon.
      const speed =
        (Phaser.Math.FloatBetween(0.85, 1.7) +
          Phaser.Math.FloatBetween(0.85, 1.7)) /
        2
      const duration = Math.round(dist / speed)
      const streak = this.scene.add.existing(
        new Phaser.GameObjects.Image(this.scene, startX, startY, streakKey)
          .setRotation(angle)
          .setScale(Phaser.Math.FloatBetween(2.6, 5.0)) // chunky pixels
          .setAlpha(0)
          .setBlendMode(Phaser.BlendModes.SCREEN)
          .setDepth(DEPTH.WEATHER_FX)
      )
      this.images.push(streak)
      const endX = startX + Math.cos(angle) * dist
      const endY = startY + Math.sin(angle) * dist
      this.tweens.push(
        this.scene.tweens.add({
          targets: streak,
          x: endX,
          y: endY,
          alpha: { from: 0.9, to: 0 },
          duration,
          ease: "sine.in",
          onComplete: () => {
            streak.destroy()
            this.images = this.images.filter((i) => i !== streak)
          }
        })
      )
    }
    this.timers.push(
      this.scene.time.addEvent({
        delay: 640, // 30% less frequent
        loop: true,
        callback: () => {
          const n = Phaser.Math.Between(1, 2)
          for (let i = 0; i < n; i++) spawnStreak()
        }
      })
    )

    // ---- paleo atmosphere: ground heat + drifting dust motes ----------------
    // soft radial helper texture, tinted per use (ground glow / dust motes)
    const softKey = "meteor-soft"
    if (!this.scene.textures.exists(softKey)) {
      const size = 256
      const tex = this.scene.textures.createCanvas(softKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const r = size / 2
        const g = ctx.createRadialGradient(r, r, 0, r, r, r)
        g.addColorStop(0, "rgba(255,255,255,1)")
        g.addColorStop(0.5, "rgba(255,255,255,0.5)")
        g.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, size, size)
        tex.refresh()
      }
    }

    // a warm heat glow hugging the ground, breathing to feel like shimmering air
    const groundGlow = this.scene.add.existing(
      new Phaser.GameObjects.Image(this.scene, 1008, 700, softKey)
        .setScale(6, 1.6)
        .setTint(0xff7a1e)
        .setAlpha(0.12)
        .setBlendMode(Phaser.BlendModes.SCREEN)
        .setDepth(DEPTH.WEATHER_FX)
    )
    this.images.push(groundGlow)
    this.tweens.push(
      this.scene.tweens.add({
        targets: groundGlow,
        alpha: { from: 0.1, to: 0.22 },
        scaleY: { from: 1.6, to: 1.9 },
        duration: 2600,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )

    // very subtle drifting dust motes — a faint dusty haze suspended in the hot
    // primordial air, barely there, slowly wafting down and to the right
    const spawnMote = () => {
      const x = Phaser.Math.Between(640, 1380)
      const y = Phaser.Math.Between(180, 620)
      const mote = this.scene.add.existing(
        new Phaser.GameObjects.Image(this.scene, x, y, softKey)
          .setScale(Phaser.Math.FloatBetween(0.04, 0.1))
          .setTint(0xd8b48c) // warm tan dust
          .setAlpha(0)
          .setBlendMode(Phaser.BlendModes.SCREEN)
          .setDepth(DEPTH.WEATHER_FX)
      )
      this.images.push(mote)
      this.tweens.push(
        this.scene.tweens.add({
          targets: mote,
          x: x + Phaser.Math.Between(30, 90),
          y: y + Phaser.Math.Between(20, 70),
          alpha: { from: 0.1, to: 0 },
          duration: Phaser.Math.Between(3200, 5200),
          ease: "sine.inout",
          onComplete: () => {
            mote.destroy()
            this.images = this.images.filter((i) => i !== mote)
          }
        })
      )
    }
    this.timers.push(
      this.scene.time.addEvent({
        delay: 420,
        loop: true,
        callback: spawnMote
      })
    )

    // horizon fire glow: a warm border that creeps in from the screen edges,
    // as if distant eruptions set the sky ablaze. Screen-fixed so it frames the
    // view without ever covering the units.
    const vignetteKey = "meteor-horizon"
    if (!this.scene.textures.exists(vignetteKey)) {
      const size = 512
      const tex = this.scene.textures.createCanvas(vignetteKey, size, size)
      if (tex) {
        const ctx = tex.getContext()
        ctx.clearRect(0, 0, size, size)
        const edge = Math.round(size * 0.14) // thin band hugging the outer edge
        const warm = (a: number) => `rgba(255,85,20,${a})`
        // one warm→transparent gradient band per edge (corners overlap = hotter)
        const bands: [number, number, number, number, number, number][] = [
          [0, 0, 0, edge, size, edge], // top
          [0, size, 0, size - edge, size, edge], // bottom
          [0, 0, edge, 0, edge, size], // left
          [size, 0, size - edge, 0, edge, size] // right
        ]
        for (const [x0, y0, x1, y1, w, h] of bands) {
          const g = ctx.createLinearGradient(x0, y0, x1, y1)
          g.addColorStop(0, warm(0.85))
          g.addColorStop(1, warm(0))
          ctx.fillStyle = g
          ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), w, h)
        }
        tex.refresh()
      }
    }
    const cam = this.scene.cameras.main
    const horizon = this.scene.add.existing(
      new Phaser.GameObjects.Image(
        this.scene,
        cam.width / 2,
        cam.height / 2,
        vignetteKey
      )
        .setScrollFactor(0)
        .setDisplaySize(cam.width, cam.height)
        .setBlendMode(Phaser.BlendModes.SCREEN)
        .setAlpha(0.3)
        .setDepth(DEPTH.WEATHER_FX)
    )
    this.images.push(horizon)
    this.tweens.push(
      this.scene.tweens.add({
        targets: horizon,
        alpha: { from: 0.24, to: 0.48 },
        duration: 3200,
        yoyo: true,
        repeat: -1,
        ease: "sine.inout"
      })
    )
  }

  setTownDaytime(stageLevel: number) {
    // ambient light based on day time
    let red = 255,
      green = 255,
      blue = 255,
      alpha = 0

    if (stageLevel === 0) {
      // dawn light
      red = 255
      green = 160
      blue = 50
      alpha = 0.15
    } else if (stageLevel === 20) {
      // sunset light
      red = 150
      green = 0
      blue = 50
      alpha = 0.15
    } else if (stageLevel > 20) {
      // night light
      red = 0
      green = 20
      blue = 255
      alpha = 0.15
    }

    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        new Phaser.Display.Color(red, green, blue).color,
        alpha
      ).setDepth(DEPTH.WEATHER_FX)
    )
  }

  // leaves blowing over Treasure Town from the upper-left, like addBlossom's
  // petals but slower and heavier, one emitter per leaf color
  addFallingLeaves() {
    const deathZoneSource = new Phaser.Geom.Rectangle(-200, -200, 2600, 2400)
    AUTUMN_LEAF_COLORS.forEach((color, index) => {
      const textureKey = `falling_leaf_${index}`
      if (!this.scene.textures.exists(textureKey)) {
        // drawn large and scaled down with smooth filtering, so it stays crisp.
        // generateTexture ignores the position, so the drawing itself is moved
        const leaf = this.scene.add.graphics()
        leaf.translateCanvas(32, 32)
        drawMapleLeaf(leaf, 26, color)
        leaf.generateTexture(textureKey, 64, 64)
        leaf.destroy()
        this.scene.textures
          .get(textureKey)
          .setFilter(Phaser.Textures.FilterMode.LINEAR)
      }
      const emitter = this.scene.add.particles(0, 0, textureKey, {
        x: { min: -150, max: 0 },
        deathZone: { source: deathZoneSource, type: "onLeave" },
        frequency: 2180,
        lifespan: 30000,
        gravityY: 4,
        speedX: { min: 60, max: 95 },
        speedY: { min: 20, max: 40 },
        scale: { min: 0.22, max: 0.35 },
        alpha: { min: 0.55, max: 0.8 },
        // a slow sway across the wind reads as a leaf fluttering down
        y: {
          onEmit: () => Phaser.Math.Between(-150, 900),
          onUpdate: (_particle, _key, lifeProgress, y) =>
            y + Math.sin(lifeProgress * Math.PI * 24) * 0.35
        },
        rotate: {
          onEmit: () => Phaser.Math.Between(0, 360),
          onUpdate: (_particle, _key, _lifeProgress, rotation) =>
            rotation + 0.3
        }
      })
      emitter.setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
      this.particlesEmitters.push(emitter)
    })
  }

  addCloudy() {
    // Top-down overcast: the SHADOWS of clouds passing overhead slide across the
    // board in one direction. A seamless tile of soft dark blobs is stretched
    // over the whole arena and scrolled horizontally, so the shadows drift
    // left-to-right uniformly over both bright and dark maps. A faint global dim
    // sets the overcast mood.
    const ax = 1500,
      ay = 1000,
      aw = 3000,
      ah = 2000

    // Overcast wash: a flat, uniform ~12% cool grey-blue over the whole arena so
    // the sun reads as hidden behind cloud. Kept as a simple rectangle on
    // purpose — the drifting shadow patches below already supply the texture and
    // motion; a second textured haze layer would only muddy that read.
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(this.scene, ax, ay, aw, ah, 0x44505f, 0.12)
        .setDepth(DEPTH.WEATHER_FX)
    )

    // Build (once) a seamless tile of soft cloud SHADOWS. A single radial blob
    // reads as a dot; a real cloud shadow is lumpy and irregular, so each cloud
    // is a cluster of overlapping soft puffs (wider than tall). Every puff fades
    // fully to transparent before the tile edge, so the borders stay transparent
    // and the tile repeats without visible seams.
    // The tile height is sized to the vertical band actually shown at this tile
    // scale (ah / tileScale ≈ 512), so clouds placed across the tile's full
    // height cover the screen top-to-bottom instead of only the middle.
    const shadowKey = "cloud-shadows"
    const tileW = 640
    const tileH = 512
    const tileScale = 4
    if (!this.scene.textures.exists(shadowKey)) {
      const tex = this.scene.textures.createCanvas(shadowKey, tileW, tileH)
      if (tex) {
        const ctx = tex.getContext()
        ctx.clearRect(0, 0, tileW, tileH)

        // Relative [dx, dy, radius] puffs forming one lumpy, elongated cloud.
        const puffs: [number, number, number][] = [
          [-82, 6, 44],
          [-46, -14, 58],
          [-8, -22, 54],
          [30, -14, 50],
          [70, -2, 42],
          [98, 8, 32],
          [44, 20, 46],
          [4, 26, 50],
          [-40, 22, 46],
          [-74, 18, 34]
        ]
        const drawCloud = (
          cx: number,
          cy: number,
          scale: number,
          alpha: number,
          flip: 1 | -1
        ) => {
          for (const [dx, dy, r] of puffs) {
            const px = cx + flip * dx * scale
            const py = cy + dy * scale
            const pr = r * scale
            const grad = ctx.createRadialGradient(px, py, 0, px, py, pr)
            grad.addColorStop(0, `rgba(42,46,54,${alpha})`)
            grad.addColorStop(0.65, `rgba(42,46,54,${alpha * 0.72})`)
            grad.addColorStop(1, "rgba(42,46,54,0)")
            ctx.fillStyle = grad
            ctx.fillRect(0, 0, tileW, tileH)
          }
        }

        // 3 BIG clouds spread across the FULL tile height (one high enough to
        // reach the top of the screen), kept clear of the left/right edges so
        // the horizontal scroll stays seamless. Puffs stack softly, so a low
        // per-puff alpha still builds a believable shadow.
        drawCloud(190, 100, 1.3, 0.18, 1)
        drawCloud(450, 250, 1.3, 0.17, -1)
        drawCloud(280, 415, 1.25, 0.2, 1)

        tex.refresh()
      }
    }

    const shadows = this.scene.add
      .tileSprite(ax, ay, aw, ah, shadowKey)
      .setTileScale(tileScale)
      .setAlpha(0.9)
      .setDepth(DEPTH.WEATHER_FX)
    this.tileSprites.push(shadows)

    // Scroll the texture so the shadows sweep left-to-right (decreasing
    // tilePositionX moves the sampled pattern rightward). One tile period per
    // loop keeps the motion seamless.
    this.tweens.push(
      this.scene.tweens.add({
        targets: shadows,
        tilePositionX: -tileW,
        duration: 34000,
        loop: -1,
        ease: "linear"
      }),
      // Give the clouds some life: breathe the tile scale on each axis at
      // different rates so the shadows slowly stretch, swell and morph as they
      // drift, instead of sliding as one rigid pattern.
      this.scene.tweens.add({
        targets: shadows,
        tileScaleX: tileScale * 1.08,
        duration: 12000,
        yoyo: true,
        loop: -1,
        ease: "sine.inout"
      }),
      this.scene.tweens.add({
        targets: shadows,
        tileScaleY: tileScale * 1.06,
        duration: 8000,
        yoyo: true,
        loop: -1,
        ease: "sine.inout"
      })
    )
  }

  addHardTerrain() {
    // Hard Terrain isn't weather in the sky — it's the ground itself: a parched,
    // sun-baked plain. We etch a network of dried-mud cracks onto the play board
    // (only there — it's the terrain) and lay a light dry wash over the scene.

    // The play board is BOARD_WIDTH x BOARD_HEIGHT cells; derive its pixel rect
    // from the same constants the pokemon are positioned with.
    const boardW = BOARD_WIDTH * CELL_WIDTH
    const boardH = BOARD_HEIGHT * CELL_HEIGHT
    const boardCenterX = BOARD_X_START + (CELL_WIDTH * (BOARD_WIDTH - 1)) / 2
    const topCellY =
      BOARD_Y_START - CELL_HEIGHT * (BOARD_HEIGHT + 1) + CELL_HEIGHT / 2
    const bottomCellY = BOARD_Y_START - CELL_HEIGHT * 2 + CELL_HEIGHT / 2
    const boardCenterY = (topCellY + bottomCellY) / 2

    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(this.scene, 1500, 1000, 3000, 2000, 0x6b5a34, 0.12)
        .setDepth(DEPTH.WEATHER_FX)
    )

    // Build (once) a seamless cracked-earth texture. A Voronoi diagram gives the
    // characteristic dried-mud plates; pixels near a cell boundary (where the
    // nearest two seeds are equidistant) are the dark cracks, everything else is
    // transparent so the underlying ground shows through between the fissures.
    const key = "cracked-earth"
    const size = 768
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.createCanvas(key, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const crackWidth = 9 // px band around each cell boundary (fat cracks)
        const yStretch = 2.8 // >1 strongly widens the plates (penalises vertical distance)
        // Random seeds keep the natural chaos, but reject any that land too close
        // (in the same stretched metric) to one already placed — otherwise the fat
        // cracks fully fill a too-small plate, leaving it shaded solid.
        const seeds: [number, number][] = []
        const minDistSq = 100 * 100
        let attempts = 0
        while (seeds.length < 32 && attempts < 3000) {
          attempts++
          const px = Math.random() * size
          const py = Math.random() * size
          const tooClose = seeds.some(([sx, sy]) => {
            let dx = Math.abs(px - sx)
            dx = Math.min(dx, size - dx)
            let dy = Math.abs(py - sy)
            dy = Math.min(dy, size - dy)
            dy *= yStretch
            return dx * dx + dy * dy < minDistSq
          })
          if (!tooClose) seeds.push([px, py])
        }
        const img = ctx.createImageData(size, size)
        const data = img.data
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            let d1 = Infinity
            let d2 = Infinity // nearest & 2nd-nearest squared distances
            for (const [sx, sy] of seeds) {
              // toroidal distance keeps the tile seamless
              let dx = Math.abs(x - sx)
              dx = Math.min(dx, size - dx)
              let dy = Math.abs(y - sy)
              dy = Math.min(dy, size - dy)
              dy *= yStretch // stretch cells horizontally
              const dsq = dx * dx + dy * dy
              if (dsq < d1) {
                d2 = d1
                d1 = dsq
              } else if (dsq < d2) {
                d2 = dsq
              }
            }
            const edge = Math.sqrt(d2) - Math.sqrt(d1) // ~0 on a boundary
            const t = Math.max(0, 1 - edge / crackWidth)
            const idx = (y * size + x) * 4
            data[idx] = 34 // dark earth-brown crack
            data[idx + 1] = 25
            data[idx + 2] = 16
            data[idx + 3] = Math.round(Math.pow(t, 1.6) * 215)
          }
        }
        ctx.putImageData(img, 0, 0)
        tex.refresh()
      }
    }

    // Etch the cracks onto the board only, below the units. The X tile scale
    // maps one texture across the board width (~one repeat, so no obvious tiling
    // and just a handful of big slabs); the smaller Y scale foreshortens the
    // pattern so it lies on the ground plane at the game's top-down angle.
    const cracks = this.scene.add
      .tileSprite(boardCenterX, boardCenterY, boardW, boardH, key)
      .setTileScale(0.5, 0.34)
      .setAlpha(0.55)
      .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
    this.tileSprites.push(cracks)

    // A gentle dry breeze drifting across the plain (same left-to-right direction
    // as the tumbleweeds) — the WINDY streaks, but slow, sparse and faded.
    this.particlesEmitters.push(
      this.scene.add
        .particles(0, 0, "wind", {
          x: { min: -150, max: 0 },
          y: { min: boardCenterY - boardH, max: boardCenterY + boardH },
          deathZone: {
            source: new Phaser.Geom.Rectangle(-200, 0, 3400, 2000),
            type: "onLeave"
          },
          frequency: 170,
          speedX: { min: 220, max: 360 },
          speedY: { min: -25, max: 25 },
          lifespan: 5000,
          scale: { min: 0.7, max: 1.3 },
          tint: 0xcdbb8c,
          alpha: 0.42
        })
        .setDepth(DEPTH.WEATHER_FX)
    )

    this.addTumbleweeds(boardCenterX, boardCenterY, boardW, boardH)
  }

  // Cowboy-movie tumbleweeds: a few tangled balls of dry brush rolling steadily
  // left-to-right across the field, spinning as they go.
  private addTumbleweeds(
    boardCenterX: number,
    boardCenterY: number,
    boardW: number,
    boardH: number
  ) {
    const key = "tumbleweed"
    // Draw at a slightly reduced resolution and upscale with nearest-neighbour
    // filtering: same brush ball, just a touch blockier.
    const size = 40
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.createCanvas(key, size, size)
      if (tex) {
        const ctx = tex.getContext()
        const c = size / 2
        const r = size / 2 - 2
        ctx.lineCap = "round"
        // A ball of dry brush: curved twigs radiating from near the centre, some
        // overshooting the edge for a wispy, uneven silhouette.
        const strokes = 64
        const step = (Math.PI * 2) / strokes
        for (let i = 0; i < strokes; i++) {
          // even angular spacing + jitter, so the twigs cover the whole ball
          // instead of clumping and leaving a bald wedge
          const ang = i * step + (Math.random() - 0.5) * step * 1.6
          const innerR = r * (0.05 + Math.random() * 0.35)
          const outerR = r * (0.55 + Math.random() * 0.5) // some past the rim
          const bend = (Math.random() - 0.5) * 1.1
          const midAng = ang + bend * 0.5
          const midR = (innerR + outerR) * 0.5 + r * 0.12
          const shade = 80 + Math.floor(Math.random() * 70)
          ctx.strokeStyle = `rgba(${shade},${Math.round(shade * 0.7)},${Math.round(
            shade * 0.35
          )},${0.4 + Math.random() * 0.45})`
          ctx.lineWidth = 0.8 + Math.random() * 1.4
          ctx.beginPath()
          ctx.moveTo(c + Math.cos(ang) * innerR, c + Math.sin(ang) * innerR)
          ctx.quadraticCurveTo(
            c + Math.cos(midAng) * midR,
            c + Math.sin(midAng) * midR,
            c + Math.cos(ang + bend) * outerR,
            c + Math.sin(ang + bend) * outerR
          )
          ctx.stroke()
        }
        tex.refresh()
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST) // crisp upscaled pixels
      }
    }

    // Start far off-screen to the left so they roll IN from the distance and
    // cover the full width of the field before rolling off the right.
    const startX = boardCenterX - boardW / 2 - 950
    const endX = boardCenterX + boardW / 2 + 250
    const count = 3
    for (let i = 0; i < count; i++) {
      // stagger them across different rows of the field
      const baseY = boardCenterY - boardH * 0.3 + (i / (count - 1)) * boardH * 0.6
      // (64 / size) keeps the same on-screen footprint now the texture is small
      const scale = (0.75 + i * 0.2) * 0.8 * (64 / size)
      const tw = this.scene.add
        .image(startX, baseY, key)
        .setScale(scale)
        .setAlpha(0.9)
        .setDepth(DEPTH.PROJECTILE)
      this.images.push(tw)

      const crossDuration = 9800 + i * 1900

      // Spin must match the roll or it looks like a sliding pinwheel: one full
      // turn per circumference travelled (roll without slipping).
      const radius = (size / 2) * scale
      const rotations = (endX - startX) / (2 * Math.PI * radius)
      const spinDuration = crossDuration / rotations

      // Hop roughly once per turn so the bounces feel tied to the roll.
      const hopDuration = spinDuration

      this.tweens.push(
        // roll continuously across; no repeatDelay so it never waits on the side,
        // only the staggered start and differing speeds space them out
        this.scene.tweens.add({
          targets: tw,
          x: endX,
          duration: crossDuration,
          delay: i * 2400,
          repeat: -1,
          ease: "linear"
        }),
        // roll-matched spin
        this.scene.tweens.add({
          targets: tw,
          angle: 360,
          duration: spinDuration,
          repeat: -1,
          ease: "linear"
        }),
        // hop arcs over the uneven ground: decelerate up, accelerate down (yoyo
        // mirrors the ease) for a gravity-like bounce rather than a smooth float
        this.scene.tweens.add({
          targets: tw,
          y: baseY - 22,
          duration: hopDuration,
          yoyo: true,
          repeat: -1,
          ease: "quad.out"
        })
      )
    }
  }

  addBlossom() {
    // Cherry blossom petals drifting over the field on a soft breeze, reusing
    // the petal frame from the PETAL_DANCE ability atlas.
    const petalFrame = "PETAL_DANCE_PROJECTILE/000.png"

    // soft warm-pink wash
    this.colorFilter = this.scene.add.existing(
      new Phaser.GameObjects.Rectangle(
        this.scene,
        1500,
        1000,
        3000,
        2000,
        0xffdfea,
        0.066
      ).setDepth(DEPTH.WEATHER_FX)
    )

    // enter from the upper-left, flow rightward across the field
    const source = {
      x: { min: -150, max: 0 },
      y: { min: -150, max: 900 }
    }
    const deathZoneSource = new Phaser.Geom.Rectangle(-200, -200, 2600, 2400)

    // shared motion for every petal so the flow reads steady
    const baseConfig = {
      frame: petalFrame,
      ...source,
      deathZone: { source: deathZoneSource, type: "onLeave" as const },
      gravityY: 6,
      speedX: { min: 168, max: 232 },
      speedY: { min: 20, max: 60 },
      lifespan: 12000,
      rotate: { min: 0, max: 360 },
      scale: { min: 0.4, max: 0.85 },
      alpha: { min: 0.6, max: 1 }
    }

    // ambient trickle so the sky is never fully empty
    this.particlesEmitters.push(
      this.scene.add
        .particles(0, 0, "abilities", {
          ...baseConfig,
          frequency: 197,
          quantity: 1
        })
        .setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
    )

    // periodic swells: a short continuous burst from a wide spawn band, so
    // petals string out horizontally along the flow rather than as one wall
    const swell = this.scene.add
      .particles(0, 0, "abilities", {
        ...baseConfig,
        x: { min: -450, max: 0 },
        frequency: 35,
        quantity: 1,
        emitting: false
      })
      .setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
    this.particlesEmitters.push(swell)

    // ~40% of waves are a heavier, longer gust for variety
    const spawnSwell = () => {
      const big = Math.random() < 0.4
      swell.setFrequency(big ? 5 : 11, 1)
      swell.start()
      this.timers.push(
        this.scene.time.delayedCall(big ? 3200 : 1900, () => swell.stop())
      )
    }
    spawnSwell()
    this.timers.push(
      this.scene.time.addEvent({
        delay: 13500,
        loop: true,
        callback: spawnSwell
      })
    )
  }

  addZenZone() {
    const ink = "rgb(115,205,165)"
    const inkEdge = "rgb(40,85,65)"
    const floorTilt = 0.75
    const floorAlpha = { min: 0.3, max: 0.36 }
    const erosion = { patches: 0.16, pixels: 0.06 }
    // matches the pixel size of the upscaled map tiles
    const pixelSize = 2
    const yinYangRadius = 115
    const trigramRadius = 191
    const middleRingRadius = 246
    const hexagramRadius = 297
    const outerRingRadius = 345
    const padding = 8

    // the entrance ends within 1.5s so it never competes with the fight's start
    const yinYangFadeDuration = 700
    const ringsDelay = 200
    const ringsFadeDuration = 700
    const trigramsDelay = ringsDelay + 200
    const trigramInterval = 45
    const hexagramsDelay = trigramsDelay + 8 * trigramInterval
    const hexagramInterval = 35
    const symbolFadeDuration = 450
    const breathingDelay =
      hexagramsDelay + 8 * hexagramInterval + symbolFadeDuration
    const breathingPeriod = 8000

    const boardCenterX = BOARD_X_START + (CELL_WIDTH * (BOARD_WIDTH - 1)) / 2
    const topCellY =
      BOARD_Y_START - CELL_HEIGHT * (BOARD_HEIGHT + 1) + CELL_HEIGHT / 2
    const bottomCellY = BOARD_Y_START - CELL_HEIGHT * 2 + CELL_HEIGHT / 2
    const boardCenterY = (topCellY + bottomCellY) / 2

    const inkStroke = (
      context: CanvasRenderingContext2D,
      tracePath: () => void,
      width: number
    ) => {
      context.beginPath()
      tracePath()
      context.lineWidth = width + 4
      context.strokeStyle = inkEdge
      context.stroke()
      context.lineWidth = width
      context.strokeStyle = ink
      context.stroke()
    }
    const inkFill = (
      context: CanvasRenderingContext2D,
      tracePath: () => void
    ) => {
      context.beginPath()
      tracePath()
      context.lineWidth = 4
      context.strokeStyle = inkEdge
      context.stroke()
      context.fillStyle = ink
      context.fill()
    }
    const inkCircle = (
      context: CanvasRenderingContext2D,
      center: number,
      radius: number,
      width: number
    ) =>
      inkStroke(
        context,
        () => context.arc(center, center, radius, 0, 2 * Math.PI),
        width
      )
    const inkBars = (
      context: CanvasRenderingContext2D,
      pattern: number,
      nbBars: number,
      barWidth: number,
      barHeight: number
    ) => {
      const barGap = barHeight
      const brokenGap = barHeight * 1.8
      inkFill(context, () => {
        for (let bar = 0; bar < nbBars; bar++) {
          const y =
            (bar - (nbBars - 1) / 2) * (barHeight + barGap) - barHeight / 2
          if (((pattern >> bar) & 1) === 1) {
            context.rect(-barWidth / 2, y, barWidth, barHeight)
          } else {
            const segment = (barWidth - brokenGap) / 2
            context.rect(-barWidth / 2, y, segment, barHeight)
            context.rect(brokenGap / 2, y, segment, barHeight)
          }
        }
      })
    }
    const createPixelTexture = (
      key: string,
      size: number,
      draw: (context: CanvasRenderingContext2D, center: number) => void,
      { wear = 1, seed = 7 } = {}
    ) => {
      if (this.scene.textures.exists(key)) return
      const pixels = Math.ceil(size / pixelSize)
      const texture = this.scene.textures.createCanvas(key, pixels, pixels)
      if (!texture) return
      const context = texture.getContext()
      context.save()
      context.scale(1 / pixelSize, 1 / pixelSize)
      draw(context, size / 2)
      context.restore()
      const image = context.getImageData(0, 0, pixels, pixels)
      // seeded so the wear pattern stays the same from one fight to the next
      let randomState = seed
      const random = () => {
        randomState = (randomState * 16807) % 2147483647
        return randomState / 2147483647
      }
      const patchSize = 4
      const nbPatchesPerRow = Math.ceil(pixels / patchSize)
      const patchWear = Array.from(
        { length: nbPatchesPerRow * nbPatchesPerRow },
        random
      )
      for (let pixel = 0; pixel < pixels * pixels; pixel++) {
        const alphaIndex = pixel * 4 + 3
        const x = pixel % pixels
        const y = Math.floor(pixel / pixels)
        const patch =
          patchWear[
            Math.floor(y / patchSize) * nbPatchesPerRow +
              Math.floor(x / patchSize)
          ]
        const isEroded =
          patch < erosion.patches * wear ||
          random() < erosion.pixels * wear
        image.data[alphaIndex] =
          image.data[alphaIndex] >= 128 && !isEroded
            ? Math.round(255 * (1 - 0.4 * wear * (1 - patch)))
            : 0
      }
      context.putImageData(image, 0, 0)
      texture.refresh()
      texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
    }
    const snapToPixel = (value: number) =>
      Math.round(value / pixelSize) * pixelSize

    const ringsSize = 2 * (outerRingRadius + padding)
    createPixelTexture("zen-zone-rings", ringsSize, (context, center) => {
      inkCircle(context, center, middleRingRadius, 6)
      inkCircle(context, center, outerRingRadius, 3)
    })

    createPixelTexture(
      "zen-zone-yin-yang",
      2 * (yinYangRadius + padding),
      (context, center) => {
        const r = yinYangRadius
        inkCircle(context, center, r, 3)

        context.beginPath()
        context.arc(center, center, r, -Math.PI / 2, Math.PI / 2, false)
        context.arc(
          center,
          center + r / 2,
          r / 2,
          Math.PI / 2,
          (3 * Math.PI) / 2,
          false
        )
        context.arc(
          center,
          center - r / 2,
          r / 2,
          Math.PI / 2,
          -Math.PI / 2,
          true
        )
        context.closePath()
        context.fillStyle = ink
        context.fill()

        // the dark lobe is the ground itself, so its dot is cut out of the ink
        context.save()
        context.globalCompositeOperation = "destination-out"
        context.beginPath()
        context.arc(center, center + r / 2, r / 7, 0, 2 * Math.PI)
        context.fill()
        context.restore()

        context.beginPath()
        context.arc(center, center - r / 2, r / 7, 0, 2 * Math.PI)
        context.fillStyle = ink
        context.fill()
      },
      { wear: 0 }
    )

    const yinYang = this.scene.add
      .image(0, 0, "zen-zone-yin-yang")
      .setScale(pixelSize)
      .setAlpha(0)

    const rings = this.scene.add
      .image(0, 0, "zen-zone-rings")
      .setScale(pixelSize)
      .setAlpha(0)

    const clockwiseFromTop = [6, 7, 0, 1, 2, 3, 4, 5]
    const trigrams = clockwiseFromTop.map((index) => {
      const angle = (index * Math.PI) / 4
      const key = `zen-zone-trigram-${index}`
      createPixelTexture(
        key,
        72,
        (context, center) => {
          context.translate(center, center)
          context.rotate(angle + Math.PI / 2)
          inkBars(context, index, 3, 46, 6)
        },
        { seed: 101 + index }
      )
      return this.scene.add
        .image(
          snapToPixel(Math.cos(angle) * trigramRadius),
          snapToPixel(Math.sin(angle) * trigramRadius),
          key
        )
        .setScale(pixelSize)
        .setAlpha(0)
    })
    const hexagrams = clockwiseFromTop.map((index) => {
      const angle = (index * Math.PI) / 4 + Math.PI / 8
      const key = `zen-zone-hexagram-${index}`
      createPixelTexture(
        key,
        68,
        (context, center) => {
          context.translate(center, center)
          context.rotate(angle + Math.PI / 2)
          inkBars(context, (index * 11 + 5) % 64, 6, 30, 4)
        },
        { seed: 201 + index }
      )
      return this.scene.add
        .image(
          snapToPixel(Math.cos(angle) * hexagramRadius),
          snapToPixel(Math.sin(angle) * hexagramRadius),
          key
        )
        .setScale(pixelSize)
        .setAlpha(0)
    })

    // nothing spins: rotated pixel art in a tilted container shears and shimmers
    const floor = this.scene.add
      .container(boardCenterX, boardCenterY, [
        rings,
        yinYang,
        ...trigrams,
        ...hexagrams
      ])
      .setScale(1, floorTilt)
      .setAlpha(floorAlpha.max)
      .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
    this.fadingLayers.push(floor)

    const fadeIn = (
      target: Phaser.GameObjects.Image,
      delay: number,
      duration: number
    ) => {
      this.tweens.push(
        this.scene.tweens.add({
          targets: target,
          alpha: 1,
          delay,
          duration,
          ease: "sine.inOut"
        })
      )
    }

    fadeIn(yinYang, 0, yinYangFadeDuration)
    fadeIn(rings, ringsDelay, ringsFadeDuration)
    trigrams.forEach((trigram, order) =>
      fadeIn(trigram, trigramsDelay + order * trigramInterval, symbolFadeDuration)
    )
    hexagrams.forEach((hexagram, order) =>
      fadeIn(
        hexagram,
        hexagramsDelay + order * hexagramInterval,
        symbolFadeDuration
      )
    )
    this.tweens.push(
      this.scene.tweens.add({
        targets: floor,
        alpha: { from: floorAlpha.max, to: floorAlpha.min },
        delay: breathingDelay,
        duration: breathingPeriod / 2,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1
      })
    )
  }

  clearWeather() {
    this.fadingLayers.forEach((layer) =>
      this.scene.tweens.add({
        targets: layer,
        alpha: 0,
        duration: 800,
        ease: "sine.in",
        onComplete: () => layer.destroy()
      })
    )
    this.fadingLayers = []
    this.particlesEmitters.forEach((emitter) => emitter.destroy())
    this.particlesEmitters = []
    if (this.colorFilter) {
      this.colorFilter.destroy()
      this.colorFilter = undefined
    }
    if (this.image) {
      this.image.destroy()
      this.image = undefined
    }
    if (this.images) {
      this.images.forEach((image) => image.destroy())
      this.images = []
    }
    if (this.timers) {
      this.timers.forEach((timer) => timer.remove(false))
      this.timers = []
    }
    if (this.graphics) {
      this.graphics.forEach((g) => g.destroy())
      this.graphics = []
    }
    if (this.tweens) {
      this.tweens.forEach((tween) => tween.destroy())
      this.tweens = []
    }
    if (this.containers) {
      this.containers.forEach((container) => container.destroy())
      this.containers = []
    }
    if (this.tileSprites) {
      this.tileSprites.forEach((ts) => ts.destroy())
      this.tileSprites = []
    }
    if (this.rectangles) {
      this.rectangles.forEach((r) => r.destroy())
      this.rectangles = []
    }
    if (this.fxs) {
      this.fxs.forEach((effect) => effect.destroy())
      this.fxs = []
      const scene = this.scene as GameScene
      scene.map?.layers.forEach((layer) => {
        layer.tilemapLayer.filters?.internal.clear()
        layer.tilemapLayer.filters?.external.clear()
      })
    }
  }
}
