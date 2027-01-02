import Phaser, { GameObjects } from "phaser"
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  getTideWaveBandCount,
  getTideWaveRelativeRow,
  SYNERGY_COLORS,
  TIDE_WAVE_BAND_LEAD_ROWS,
  TIDE_WAVE_DURATION,
  TIDE_WAVE_END_ROW,
  TIDE_WAVE_START_ROW
} from "../../../../config"
import {
  FLOOD_WAVE_DURATION,
  FLOOD_WAVE_END_CELL,
  FLOOD_WAVE_START_CELL,
  FLOOD_WAVE_WIDTH
} from "../../../../config/game/flood-wave"
import PokemonFactory from "../../../../models/pokemon-factory"
import {
  type AbilityAnimation,
  type AbilityAnimationArgs,
  type AbilityAnimationMaker,
  type AbilityAnimationOptions,
  AnimationType,
  AttackSprite,
  AttackSpriteScale,
  HitSprite
} from "../../../../types/Animation"
import {
  AIR_CUTTER_FLIGHT_MS_PER_CELL,
  AIR_CUTTER_WINDUP_MS,
  ANCIENT_POWER_CHARGE_MS,
  ANCIENT_POWER_LAUNCH_STAGGER_MS,
  ANCIENT_POWER_ROCKS_BY_STAR,
  ANCIENT_POWER_ROCK_FLIGHT_MS,
  DRAGON_DARTS_DART_FLIGHT_MS,
  DRAGON_PULSE_CAST_FLIGHT_MS,
  DRAGON_PULSE_WAVE_FLIGHT_MS,
  HEAVY_SLAM_HIT_MS,
  HEAVY_SLAM_LANDING_MS,
  HEAVY_SLAM_SECOND_WAVE_HIT_MS,
  INCINERATE_FLIGHT_MS,
  INCINERATE_RELEASE_MS,
  LEAF_STORM_GROWTH_MS,
  LEAF_STORM_START_RADIUS,
  LEAF_STORM_STRIKE_FLIGHT_MS,
  LIGHT_OF_RUIN_CHARGE_MS,
  MUD_BUBBLE_HOP_MS,
  MYSTICAL_FIRE_CIRCLE_MS,
  MYSTICAL_FIRE_FLAMES,
  MYSTICAL_FIRE_STRIKE_STAGGER_MS,
  NUZZLE_CONTACT_MS,
  NUZZLE_WINDUP_MS,
  PHANTOM_ARM_FLIGHT_MS,
  POWER_GEM_BEAM_STAGGER_MS,
  POWER_GEM_FIRST_BEAM_MS,
  RAZOR_LEAF_BLADES_BY_STAR,
  RAZOR_LEAF_FLIGHT_MS_PER_CELL,
  RAZOR_LEAF_WINDUP_MS,
  RISING_VOLTAGE_CHARGE_MS,
  RISING_VOLTAGE_GATHERED_STRIKE_MS,
  RISING_VOLTAGE_ORB_ARRIVAL_MS,
  RISING_VOLTAGE_ORB_HOLD_MS,
  ROCK_SLIDE_HOP_MS,
  ROCK_SLIDE_PEBBLE,
  ROCK_SLIDE_STONE_HITS_MS,
  ROCK_SLIDE_STONES_BY_STAR,
  SHADOW_PUNCH_FLIGHT_MS,
  SHADOW_PUNCH_LAUNCH_MS,
  SHADOW_PUNCH_WINDUP_MS,
  TAR_SHOT_FLIGHT_MS,
  TAR_SHOT_WINDUP_MS,
  TERMINATING_TAIL_FLIGHT_MS,
  TERMINATING_TAIL_FUSE_MS,
  TERMINATING_TAIL_LAUNCH_MS,
  TERRAIN_PULSE_BREATH_OUT_MS,
  TRICK_ROOM_TILES_MS,
  WATER_SHURIKEN_FLIGHT_MS,
  WATER_SHURIKEN_GIANT_MS_PER_CELL,
  WATER_SHURIKEN_GIANT_WINDUP_MS,
  PROJECTILE_TIMINGS
} from "../../../../config/game/abilities"
import {
  Ability,
  CROSS_CHOP_CRIT_ANIMATION
} from "../../../../types/enum/Ability"
import {
  FATED_PLAGUE_SPREAD_MS
} from "../../../../config/game/ghost-incantations"
import {
  GALVANIC_RAIN_THROW_FLIGHT_MS,
  GLAIVE_STRIKE_DELAY,
  GLAIVE_STRIKE_SHATTER_DELAY,
  GLAIVE_STRIKE_SWORD_FALL_DURATION,
  GRAND_IGNITION_TORCH_TRAVEL_DELAY,
  MOLE_MAZE_EMERGE_DELAY,
  MOLE_MAZE_POP_DELAY,
  SWAMP_FATHER_BUBBLE_RISE_TIME,
  SWAMP_FATHER_HOP_TIME,
  UNISON_STARFALL_WARNING
} from "../../../../types/enum/Blessing"
import {
  Orientation,
  OrientationFlip,
  PokemonActionState,
  PokemonTint,
  SpriteType,
  Stat,
  Team
} from "../../../../types/enum/Game"
import { Item, Sweets } from "../../../../types/enum/Item"
import {
  Pillars,
  Pkm,
  PkmByIndex,
  PkmIndex
} from "../../../../types/enum/Pokemon"
import { Synergy } from "../../../../types/enum/Synergy"
import { range } from "../../../../utils/array"
import { distanceE, distanceM } from "../../../../utils/distance"
import { logger } from "../../../../utils/logger"
import { angleBetween, clamp, max, min } from "../../../../utils/number"
import {
  getOrientation,
  OrientationAngle,
  OrientationArray,
  OrientationVector
} from "../../../../utils/orientation"
import { pickRandomIn, randomBetween } from "../../../../utils/random"
import { AWAKENING_FRAME_TONES } from "../../pages/utils/awakening-frame"
import { transformEntityCoordinates } from "../../pages/utils/utils"
import { DEPTH } from "../depths"
import { oblivionWingAnimation } from "./oblivion-wing-animation"
import { originPulseAnimation } from "./origin-pulse-animation"
import type { DebugScene } from "../scenes/debug-scene"
import type GameScene from "../scenes/game-scene"
import { hyperBeamAnimation, hyperBeamChargeAnimation } from "./hyper-beam"
import PokemonSprite, { loadCompressedAtlas } from "./pokemon"
import { PokemonAnimations } from "./pokemon-animations"
import { gatherTerrainEnergy } from "./terrain-field"
import { gatherThunderStorm, strikeFromThunderStorm } from "./thunder-storm"

/** Fixed base angle (degrees) per feather type so each stat feather has a distinct tilt */
const FeatherBaseAngles: Record<string, number> = {
  HEALTH_FEATHER: 0,
  MUSCLE_FEATHER: -30,
  RESIST_FEATHER: 30,
  GENIUS_FEATHER: -15,
  CLEVER_FEATHER: 15,
  SWIFT_FEATHER: 45,
  PRETTY_FEATHER: -45
}

export function displayHit(
  scene: GameScene | DebugScene,
  hitSpriteTypes: HitSprite | HitSprite[],
  x: number,
  y: number,
  flip: boolean
) {
  const hitSpriteType = Array.isArray(hitSpriteTypes)
    ? pickRandomIn(hitSpriteTypes)
    : hitSpriteTypes
  const frame = `${hitSpriteType}/000.png`

  if (
    !scene.textures.exists("attacks") ||
    !scene.textures.get("attacks").has(frame)
  ) {
    logger.warn(`Missing frame: ${frame} in attacks texture`)
    return null
  }

  if (!scene.anims.exists(hitSpriteType)) {
    logger.warn(`Missing animation: ${hitSpriteType}`)
    return null
  }

  const hitSprite = scene.add.sprite(
    x + (Math.random() - 0.5) * 30,
    y + (Math.random() - 0.5) * 30,
    "attacks",
    `${hitSpriteType}/000.png`
  )
  hitSprite
    .setOrigin(0.5, 0.5)
    .setDepth(DEPTH.HIT_FX_ABOVE_POKEMON)
    .setScale(...(AttackSpriteScale[hitSpriteType] ?? [1, 1]))
  hitSprite.anims.play(hitSpriteType)
  hitSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    hitSprite.destroy()
  })
  scene.abilitiesVfxGroup?.add(hitSprite)
}

function featherAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, flip, ability } = args

  const frame = `FEATHER_DANCE/${ability}.png`
  if (
    !scene.textures.exists("abilities") ||
    !scene.textures.get("abilities").has(frame)
  ) {
    return
  }

  const destination = transformEntityCoordinates(positionX, positionY, flip)

  // Random drift direction: feather sways left or right as it falls
  const driftDir = Math.random() < 0.5 ? -1 : 1
  const driftWidth = randomBetween(25, 45)
  const startHeight = randomBetween(100, 160)
  const baseAngle = FeatherBaseAngles[ability] ?? 0

  const startX = destination[0] + driftDir * driftWidth * 1.5
  const startY = destination[1] - startHeight

  // Mid-air waypoint: drifted to opposite side, partway down
  const midX = destination[0] - driftDir * driftWidth * 0.5
  const midY = destination[1] - startHeight * 0.45

  // Final landing position with tiny random offset
  const landX = destination[0] + randomBetween(-6, 6)
  const landY = destination[1] + randomBetween(-4, 4)

  const feather = scene.add
    .image(startX, startY, "abilities", frame)
    .setOrigin(0.5, 0.5)
    .setDepth(DEPTH.ABILITY)
    .setAlpha(0)
    .setAngle(baseAngle)

  scene.abilitiesVfxGroup?.add(feather)

  scene.tweens.chain({
    targets: feather,
    tweens: [
      {
        // Phase 1: fade in, sway one direction while falling to mid-air
        x: midX,
        y: midY,
        alpha: 1,
        angle: baseAngle + driftDir * 35,
        ease: Phaser.Math.Easing.Sine.Out,
        duration: 500
      },
      {
        // Phase 2: sway back as it reaches the ground
        x: landX,
        y: landY,
        angle: baseAngle - driftDir * 20,
        ease: Phaser.Math.Easing.Quadratic.In,
        duration: 500
      },
      {
        // Phase 3: settle - tiny rock to a flat rest, slight scale-up on impact
        angle: baseAngle - driftDir * 5,
        ease: Phaser.Math.Easing.Back.Out,
        duration: 120
      },
      {
        // Phase 4: come to full rest (flatten back from impact squish)
        angle: baseAngle,
        ease: Phaser.Math.Easing.Sine.InOut,
        duration: 180
      },
      {
        // Phase 5: linger, then slowly fade away
        alpha: 0,
        scaleX: 0.6,
        scaleY: 0.6,
        ease: Phaser.Math.Easing.Sine.In,
        duration: 600,
        delay: 400
      }
    ],
    onComplete: () => {
      feather?.destroy()
    }
  })
}

// each band of the wave strikes the enemies it passes with one property's hit
// sprite, the properties taking turns band after band; synergies without their
// own hit sprite borrow the closest one
const TIDE_WAVE_PROPERTY_HITS: { [synergy in Synergy]: string } = {
  [Synergy.NORMAL]: "NORMAL/hit",
  [Synergy.FIRE]: "FIRE/hit",
  [Synergy.WATER]: "WATER/hit",
  [Synergy.GRASS]: "GRASS/hit",
  [Synergy.ELECTRIC]: "ELECTRIC/hit",
  [Synergy.ICE]: "ICE/hit",
  [Synergy.FIGHTING]: "FIGHTING/hit",
  [Synergy.POISON]: "POISON/hit",
  [Synergy.GROUND]: "GROUND/hit",
  [Synergy.FLYING]: "FLYING/hit",
  [Synergy.PSYCHIC]: "PSYCHIC/hit",
  [Synergy.BUG]: "BUG/hit",
  [Synergy.ROCK]: "ROCK/hit",
  [Synergy.GHOST]: "GHOST/hit",
  [Synergy.DRAGON]: "DRAGON/melee",
  [Synergy.DARK]: "DARK/hit",
  [Synergy.STEEL]: "STEEL/hit",
  [Synergy.FAIRY]: "FAIRY/hit",
  [Synergy.SOUND]: "SOUND/hit",
  [Synergy.WILD]: "WILD/hit",
  [Synergy.FLORA]: "GRASS/hit",
  [Synergy.AQUATIC]: "WATER/hit",
  [Synergy.MONSTER]: "DRAGON/melee",
  [Synergy.AMORPHOUS]: "POISON/hit",
  [Synergy.BABY]: "FAIRY/hit",
  [Synergy.HUMAN]: "FIGHTING/hit",
  [Synergy.LIGHT]: "PSYCHIC/hit",
  [Synergy.PRODIGY]: "PSYCHIC/hit",
  [Synergy.GOURMET]: "NORMAL/hit2",
  [Synergy.FIELD]: "NORMAL/hit3",
  [Synergy.ARTIFICIAL]: "STEEL/hit",
  [Synergy.FOSSIL]: "ROCK/hit"
}

function playTideWaveHit(
  scene: GameScene | DebugScene,
  hitKey: string,
  pokemonSprite: PokemonSprite
) {
  if (!scene.anims.exists(hitKey)) return
  const scale = AttackSpriteScale[hitKey as AttackSprite | HitSprite] ?? [1, 1]
  const hit = scene.add
    .sprite(pokemonSprite.x, pokemonSprite.y, "attacks", `${hitKey}/000.png`)
    .setDepth(DEPTH.HIT_FX_ABOVE_POKEMON)
    .setScale(...scale)
  hit.anims.play(hitKey)
  hit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => hit.destroy())
  scene.abilitiesVfxGroup?.add(hit)
}

function tidalWaveAnimation(args: AbilityAnimationArgs) {
  const {
    scene,
    targetY,
    orientation,
    flip,
    waveSynergies,
    pokemonsOnBoard,
    casterId
  } = args
  // the wave runs from the sending team's back row toward its enemies, in
  // either point of view; targetY stores the wave level minus one
  const isRedWave = orientation === Orientation.DOWN
  const [startX, startY] = transformEntityCoordinates(
    3.6,
    getTideWaveRelativeRow(TIDE_WAVE_START_ROW, isRedWave),
    flip
  )
  const [endX, endY] = transformEntityCoordinates(
    3.6,
    getTideWaveRelativeRow(TIDE_WAVE_END_ROW, isRedWave),
    flip
  )
  const travelSign = Math.sign(endY - startY)
  const { wave, strips } = createRipplingWave(
    scene,
    startX,
    startY,
    `TIDAL_WAVE/00${targetY}.png`,
    travelSign > 0 ? Math.PI : 0
  )

  const properties = REDUCED_MOTION ? [] : (waveSynergies ?? [])
  const enemyTeam = isRedWave ? Team.BLUE_TEAM : Team.RED_TEAM
  const enemies = pokemonsOnBoard.filter((pokemonSprite) =>
    // the sprite viewer's dummy has no team: anything but the caster is hit
    "team" in pokemonSprite.pokemon
      ? pokemonSprite.pokemon.team === enemyTeam
      : pokemonSprite.id !== casterId
  )
  const bandLeads = TIDE_WAVE_BAND_LEAD_ROWS.slice(
    0,
    getTideWaveBandCount(targetY + 1)
  )
  const bandsPassed = new Map<PokemonSprite, number>()

  scene.tweens.add({
    targets: wave,
    x: endX,
    y: endY,
    ease: "linear",
    duration: TIDE_WAVE_DURATION,
    onComplete: () => {
      wave.destroy()
    },
    onUpdate: function (tween) {
      if (tween.progress < 0.2) {
        wave.setAlpha(tween.progress * 5)
      } else if (tween.progress > 0.8) {
        wave.setAlpha((1 - tween.progress) * 5)
      }
      rippleWaveCrest(strips, tween.progress * TIDE_WAVE_DURATION)
      if (properties.length === 0) return
      // checked every frame against where each enemy is now, so a unit the
      // wave pushed is struck by the later bands where it landed
      enemies.forEach((pokemonSprite) => {
        if (!pokemonSprite.active) return
        let passed = bandsPassed.get(pokemonSprite) ?? 0
        while (passed < bandLeads.length) {
          const bandY = wave.y + travelSign * bandLeads[passed] * CELL_HEIGHT
          if ((bandY - pokemonSprite.y) * travelSign < 0) break
          playTideWaveHit(
            scene,
            TIDE_WAVE_PROPERTY_HITS[properties[passed % properties.length]],
            pokemonSprite
          )
          passed++
        }
        bandsPassed.set(pokemonSprite, passed)
      })
    }
  })
  scene.abilitiesVfxGroup?.add(wave)
}

function floodWaveAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, orientation, flip } = args
  const width = targetX || FLOOD_WAVE_WIDTH
  const offset = (width - 1) / 2 // centre the sprite on the strip of columns/rows
  const first = FLOOD_WAVE_START_CELL
  const last = FLOOD_WAVE_END_CELL
  let startCoords: number[]
  let endCoords: number[]
  if (orientation === Orientation.DOWN) {
    startCoords = transformEntityCoordinates(positionX + offset, first, flip)
    endCoords = transformEntityCoordinates(positionX + offset, last, flip)
  } else if (orientation === Orientation.UP) {
    startCoords = transformEntityCoordinates(positionX + offset, last, flip)
    endCoords = transformEntityCoordinates(positionX + offset, first, flip)
  } else if (orientation === Orientation.RIGHT) {
    startCoords = transformEntityCoordinates(first, positionY + offset, flip)
    endCoords = transformEntityCoordinates(last, positionY + offset, flip)
  } else {
    startCoords = transformEntityCoordinates(last, positionY + offset, flip)
    endCoords = transformEntityCoordinates(first, positionY + offset, flip)
  }
  // the sprite's crest is drawn at its top; rotate so the crest leads the
  // actual on-screen travel direction. Deriving it from the start/end pixels
  // handles every orientation correctly, including the inverted board Y axis.
  const rotation =
    Math.atan2(
      endCoords[1] - startCoords[1],
      endCoords[0] - startCoords[0]
    ) +
    Math.PI / 2
  const frame = Phaser.Math.Between(0, 2)
  const { wave, strips } = createRipplingWave(
    scene,
    startCoords[0],
    startCoords[1],
    `FLOOD_WAVE/00${frame}.png`,
    rotation
  )
  scene.tweens.add({
    targets: wave,
    x: endCoords[0],
    y: endCoords[1],
    ease: "linear",
    duration: FLOOD_WAVE_DURATION,
    onComplete: () => {
      wave.destroy()
    },
    onUpdate: function (tween) {
      if (tween.progress < 0.2) {
        wave.setAlpha(tween.progress * 5)
      } else if (tween.progress > 0.8) {
        wave.setAlpha((1 - tween.progress) * 5)
      }
      rippleWaveCrest(strips, tween.progress * FLOOD_WAVE_DURATION)
    }
  })
}

const WAVE_STRIP_WIDTH = 16

type WaveStrip = {
  sprite: GameObjects.Sprite
  swellPhase: number
}

// the wave is cut into vertical strips that lift one pixel slightly out of
// step with each other, so a slow swell rolls along the crest
function createRipplingWave(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  frameKey: string,
  rotation: number
) {
  const wave = scene.add
    .container(x, y)
    .setDepth(DEPTH.ABILITY_MINOR)
    .setScale(3)
    .setAlpha(0)
    .setRotation(rotation)
  const frame = scene.textures.getFrame("abilities", frameKey)
  const strips: WaveStrip[] = []
  for (let left = 0; left < frame.realWidth; left += WAVE_STRIP_WIDTH) {
    const sprite = scene.add
      .sprite(0, 0, "abilities", frameKey)
      .setCrop(left, 0, WAVE_STRIP_WIDTH, frame.realHeight)
    wave.add(sprite)
    strips.push({
      sprite,
      swellPhase: (left / WAVE_STRIP_WIDTH) * 0.5
    })
  }
  scene.abilitiesVfxGroup?.add(wave)
  return { wave, strips }
}

function rippleWaveCrest(strips: WaveStrip[], elapsedMs: number) {
  if (REDUCED_MOTION) return
  const swellTime = Math.floor(elapsedMs / VFX_FRAME_MS) * VFX_FRAME_MS
  strips.forEach((strip) => {
    const lifted = Math.sin(swellTime / 260 + strip.swellPhase) > 0.3
    strip.sprite.setY(lifted ? -1 : 0)
  })
}

const UNOWNS_PER_ABILITY = new Map([
  [
    Ability.HIDDEN_POWER_A,
    [Pkm.UNOWN_A, Pkm.UNOWN_B, Pkm.UNOWN_R, Pkm.UNOWN_A]
  ],
  [
    Ability.HIDDEN_POWER_B,
    [Pkm.UNOWN_B, Pkm.UNOWN_U, Pkm.UNOWN_R, Pkm.UNOWN_N]
  ],
  [
    Ability.HIDDEN_POWER_C,
    [Pkm.UNOWN_C, Pkm.UNOWN_O, Pkm.UNOWN_I, Pkm.UNOWN_N]
  ],
  [
    Ability.HIDDEN_POWER_D,
    [Pkm.UNOWN_D, Pkm.UNOWN_I, Pkm.UNOWN_T, Pkm.UNOWN_O]
  ],
  [
    Ability.HIDDEN_POWER_E,
    [Pkm.UNOWN_E, Pkm.UNOWN_G, Pkm.UNOWN_G, Pkm.UNOWN_S]
  ],
  [
    Ability.HIDDEN_POWER_F,
    [Pkm.UNOWN_F, Pkm.UNOWN_I, Pkm.UNOWN_S, Pkm.UNOWN_H]
  ],
  [
    Ability.HIDDEN_POWER_G,
    [Pkm.UNOWN_G, Pkm.UNOWN_O, Pkm.UNOWN_L, Pkm.UNOWN_D]
  ],
  [
    Ability.HIDDEN_POWER_H,
    [Pkm.UNOWN_H, Pkm.UNOWN_E, Pkm.UNOWN_A, Pkm.UNOWN_L]
  ],
  [
    Ability.HIDDEN_POWER_I,
    [Pkm.UNOWN_I, Pkm.UNOWN_T, Pkm.UNOWN_E, Pkm.UNOWN_M]
  ],
  [
    Ability.HIDDEN_POWER_J,
    [Pkm.UNOWN_J, Pkm.UNOWN_A, Pkm.UNOWN_W, Pkm.UNOWN_S]
  ],
  [
    Ability.HIDDEN_POWER_K,
    [Pkm.UNOWN_K, Pkm.UNOWN_I, Pkm.UNOWN_C, Pkm.UNOWN_K]
  ],
  [
    Ability.HIDDEN_POWER_L,
    [Pkm.UNOWN_L, Pkm.UNOWN_O, Pkm.UNOWN_C, Pkm.UNOWN_K]
  ],
  [
    Ability.HIDDEN_POWER_M,
    [Pkm.UNOWN_M, Pkm.UNOWN_A, Pkm.UNOWN_N, Pkm.UNOWN_A]
  ],
  [
    Ability.HIDDEN_POWER_N,
    [Pkm.UNOWN_N, Pkm.UNOWN_U, Pkm.UNOWN_K, Pkm.UNOWN_E]
  ],
  [
    Ability.HIDDEN_POWER_O,
    [Pkm.UNOWN_O, Pkm.UNOWN_V, Pkm.UNOWN_E, Pkm.UNOWN_N]
  ],
  [
    Ability.HIDDEN_POWER_P,
    [Pkm.UNOWN_P, Pkm.UNOWN_E, Pkm.UNOWN_S, Pkm.UNOWN_T]
  ],
  [
    Ability.HIDDEN_POWER_Q,
    [Pkm.UNOWN_Q, Pkm.UNOWN_U, Pkm.UNOWN_I, Pkm.UNOWN_T]
  ],
  [
    Ability.HIDDEN_POWER_R,
    [Pkm.UNOWN_R, Pkm.UNOWN_O, Pkm.UNOWN_L, Pkm.UNOWN_L]
  ],
  [
    Ability.HIDDEN_POWER_S,
    [Pkm.UNOWN_S, Pkm.UNOWN_U, Pkm.UNOWN_R, Pkm.UNOWN_F]
  ],
  [
    Ability.HIDDEN_POWER_T,
    [Pkm.UNOWN_T, Pkm.UNOWN_R, Pkm.UNOWN_E, Pkm.UNOWN_E]
  ],
  [
    Ability.HIDDEN_POWER_U,
    [Pkm.UNOWN_U, Pkm.UNOWN_X, Pkm.UNOWN_I, Pkm.UNOWN_E]
  ],
  [
    Ability.HIDDEN_POWER_V,
    [Pkm.UNOWN_V, Pkm.UNOWN_O, Pkm.UNOWN_L, Pkm.UNOWN_T]
  ],
  [
    Ability.HIDDEN_POWER_W,
    [Pkm.UNOWN_W, Pkm.UNOWN_I, Pkm.UNOWN_S, Pkm.UNOWN_H]
  ],
  [
    Ability.HIDDEN_POWER_X,
    [Pkm.UNOWN_X, Pkm.UNOWN_R, Pkm.UNOWN_A, Pkm.UNOWN_Y]
  ],
  [
    Ability.HIDDEN_POWER_Y,
    [Pkm.UNOWN_Y, Pkm.UNOWN_O, Pkm.UNOWN_G, Pkm.UNOWN_A]
  ],
  [
    Ability.HIDDEN_POWER_Z,
    [Pkm.UNOWN_Z, Pkm.UNOWN_E, Pkm.UNOWN_R, Pkm.UNOWN_O]
  ],
  [
    Ability.HIDDEN_POWER_EM,
    [
      Pkm.UNOWN_EXCLAMATION,
      Pkm.UNOWN_EXCLAMATION,
      Pkm.UNOWN_EXCLAMATION,
      Pkm.UNOWN_EXCLAMATION
    ]
  ],
  [
    Ability.HIDDEN_POWER_QM,
    [
      Pkm.UNOWN_QUESTION,
      Pkm.UNOWN_QUESTION,
      Pkm.UNOWN_QUESTION,
      Pkm.UNOWN_QUESTION
    ]
  ]
])

export function hiddenPowerAnimation(args: AbilityAnimationArgs) {
  const { scene, ability, positionX, positionY, flip } = args
  const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
  const unownsGroup = scene.add.group()
  const letters = UNOWNS_PER_ABILITY.get(ability as Ability)
  for (let n = 0; n < 8; n++) {
    letters?.forEach((letter, i) => {
      const unown = new PokemonSprite(
        scene,
        x,
        y,
        PokemonFactory.createPokemonFromName(letter),
        "unown",
        false,
        flip
      )
      unown.draggable = false
      unownsGroup.add(unown)
      scene.animationManager?.animatePokemon(
        unown,
        PokemonActionState.IDLE,
        flip
      )
    })
  }

  const circle = new Phaser.Geom.Circle(x, y, 10)
  Phaser.Actions.PlaceOnCircle(unownsGroup.getChildren(), circle)

  scene.tweens.add({
    targets: circle,
    radius: 500,
    ease: Phaser.Math.Easing.Quartic.Out,
    duration: 2500,
    onUpdate: function (tween) {
      Phaser.Actions.RotateAroundDistance(
        unownsGroup.getChildren(),
        { x, y },
        -0.02 * (1 - tween.progress),
        circle.radius
      )
      if (tween.progress > 0.8) {
        unownsGroup.setAlpha((1 - tween.progress) * 5)
      }
    },
    onComplete() {
      unownsGroup.destroy(true, true)
    }
  })
}

const GRAND_IGNITION_MAGIC_TINT = 0xff8a2b
const GRAND_IGNITION_ARC_BLOOM = 0xd93b0a
const GRAND_IGNITION_ARC_TINT = 0xff9a2b
const GRAND_IGNITION_ARC_CORE = 0xffe9a8
const GRAND_IGNITION_SMOKE_TINT = 0x726154
const VFX_PIXEL = 3

type PixelLayer = { grid: number; size: number; color: number; alpha: number }

function samplePolyline(
  points: { x: number; y: number }[],
  step: number
): { x: number; y: number }[] {
  const sampled: { x: number; y: number }[] = []
  for (let index = 1; index < points.length; index++) {
    const [from, to] = [points[index - 1], points[index]]
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step)
    )
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      sampled.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t
      })
    }
  }
  sampled.push(points[points.length - 1])
  return sampled
}

function drawPixelPath(
  graphics: Phaser.GameObjects.Graphics,
  points: { x: number; y: number }[],
  layers: PixelLayer[]
) {
  layers.forEach(({ grid, size, color, alpha }) => {
    const cells = new Map<string, { x: number; y: number }>()
    samplePolyline(points, grid / 2).forEach(({ x, y }) => {
      const snapped = {
        x: Math.round(x / grid) * grid,
        y: Math.round(y / grid) * grid
      }
      cells.set(`${snapped.x},${snapped.y}`, snapped)
    })
    graphics.fillStyle(color, alpha)
    cells.forEach(({ x, y }) =>
      graphics.fillRect(x - size / 2, y - size / 2, size, size)
    )
  })
}

function ringPoints(radius: number) {
  const STEPS = Math.max(32, Math.round(radius))
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const angle = (step / STEPS) * Math.PI * 2
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  })
}
/* MAGNETOSPHERE has no sprite, so the field is drawn: shockwave rings on the
   board plane, iron filings streaming along the field, and dipole arcs bowing
   the way the force pulls. Blue north pole draws in, red south pole throws out */
/* every magnet raises its own field. Kept compact so several can overlap, but
   saturated: this is a capstone blessing and it should land like one */
// the field is drawn to cover the tiles it actually reaches, one STEEL tier each
const MAGNETOSPHERE_RADIUS_PER_RANGE = 52
const MAGNETOSPHERE_FIELD_DURATION = 1100
const MAGNETOSPHERE_RINGS = 3
const MAGNETOSPHERE_FILINGS = 10
const MAGNETOSPHERE_ARCS = 6
const MAGNETOSPHERE_FLASH_DURATION = 420
const MAGNETOSPHERE_ATTRACT_CORE = 0xdafcff
const MAGNETOSPHERE_ATTRACT_TINT = 0x3aa5ff
const MAGNETOSPHERE_REPEL_CORE = 0xffc46b
const MAGNETOSPHERE_REPEL_TINT = 0xf03a10
/* blue reads far darker than orange at the same alpha under ADD blending, so
   the attracting half is pushed harder to land with equal weight */
const MAGNETOSPHERE_ATTRACT_INTENSITY = 1.4

const UNISON_NOVA_WHITE = 0xfffdf0
const UNISON_NOVA_GOLD = 0xffb03c

const GLAIVE_ICE_WHITE = 0xf0fbff
const GLAIVE_ICE_CYAN = 0x7fdcff
const GLAIVE_ICE_DEEP = 0x2f7fff
const GLAIVE_SWORD_DROP_HEIGHT = 320

function unisonBeamAnimation(): AbilityAnimation {
  return ({
    scene,
    positionX,
    positionY,
    targetX,
    targetY,
    flip
  }: AbilityAnimationArgs) => {
    const [fromX, fromY] = transformEntityCoordinates(positionX, positionY, flip)
    const [toX, toY] = transformEntityCoordinates(targetX, targetY, flip)
    const pointAt = (along: number) => ({
      x: fromX + (toX - fromX) * along,
      y: fromY + (toY - fromY) * along
    })
    const TAIL = 6
    playPixelFrames(
      scene,
      { x: 0, y: 0, duration: 1300, depth: DEPTH.ABILITY_GROUND_LEVEL },
      (graphics, linear) => {
        const progress = Phaser.Math.Easing.Sine.InOut(linear)
        const travel = Math.min(1, progress * 2)
        // the line retracts toward the target instead of fading
        const retract = progress < 0.78 ? 0 : (progress - 0.78) / 0.22
        if (travel > retract) {
          strokePixelPath(
            graphics,
            [pointAt(retract), pointAt(travel)],
            UNISON_NOVA_GOLD
          )
        }
        for (let step = TAIL - 1; step >= 0; step--) {
          const along = travel - step * 0.03
          if (along < retract) continue
          const cells = step === 0 ? 3 : 3 - (step * 2) / TAIL
          const size = Math.round(cells * (1 - retract)) * VFX_PIXEL
          if (size <= 0) continue
          const point = pointAt(along)
          graphics.fillStyle(
            step === 0 ? UNISON_NOVA_WHITE : UNISON_NOVA_GOLD,
            1
          )
          graphics.fillRect(
            snapToVfxPixel(point.x) - size / 2,
            snapToVfxPixel(point.y) - size / 2,
            size,
            size
          )
        }
      }
    )
  }
}

function unisonNovaAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip, ap }: AbilityAnimationArgs) => {
    const [centerX, centerY] = transformEntityCoordinates(
      positionX,
      positionY,
      flip
    )
    const allies = Math.max(1, ap)
    const radius = 72 + allies * 11
    const NOVA_MS = 700
    playPixelFrames(
      scene,
      { x: centerX, y: centerY - 86, duration: NOVA_MS },
      (graphics, linear) => {
        const progress = Phaser.Math.Easing.Cubic.InOut(linear)
        // the star shrinks to its centre instead of fading
        const shrink = progress < 0.72 ? 1 : (1 - progress) / 0.28
        const size = radius * Math.min(1, progress * 1.6) * shrink
        const points = Array.from({ length: 10 }, (_, index) => {
          const angle = -Math.PI / 2 + index * (Math.PI / 5)
          const pointRadius = index % 2 === 0 ? size : size * 0.4
          return {
            x: Math.cos(angle) * pointRadius,
            y: Math.sin(angle) * pointRadius,
            angle
          }
        })
        const outline = [...points, points[0]]
        strokePixelPath(graphics, outline, UNISON_NOVA_GOLD, VFX_PIXEL * 2)
        strokePixelPath(graphics, outline, UNISON_NOVA_WHITE)
        const rayGrowth = Math.max(0, (progress - 0.35) / 0.65)
        points.forEach((point, index) => {
          if (index % 2 !== 0) return
          const rayLength = (16 + allies * 2) * rayGrowth * shrink
          const rayStart = size + VFX_PIXEL * 3
          if (rayLength >= VFX_PIXEL) {
            strokePixelPath(
              graphics,
              [
                rotatePixelPoint({ x: rayStart, y: 0 }, point.angle),
                rotatePixelPoint({ x: rayStart + rayLength, y: 0 }, point.angle)
              ],
              UNISON_NOVA_GOLD
            )
          }
          drawPixelPlusStar(
            graphics,
            point,
            Math.round(2 * shrink * Math.min(1, progress * 2)),
            UNISON_NOVA_WHITE
          )
        })
      }
    )
    scene.time.delayedCall(NOVA_MS, () =>
      scene.shakeCamera({ duration: 360, intensity: 0.006 })
    )
  }
}

function mudBubbleAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
  addAbilitySprite(scene, Ability.MUD_BUBBLE, 0, [x, y], { scale: 2 })
  const [splashX, splashY] =
    targetX >= 0
      ? transformEntityCoordinates(targetX, targetY, flip)
      : [x, y]

  hopThen(args, MUD_BUBBLE_HOP_MS, () => {
    scene.shakeCamera({ duration: 160, intensity: 0.004 })
    addAbilitySprite(scene, Ability.SMASHING_WING, 0, [splashX, splashY], {
      scale: 2.5,
      depth: DEPTH.ABILITY_BELOW_POKEMON,
      tint: 0x8b4513
    })
  })
}

function hopThen(
  args: AbilityAnimationArgs,
  duration: number,
  onLanded: () => void
) {
  const hopper = args.pokemonsOnBoard.find(
    (sprite) =>
      sprite.positionX === args.positionX && sprite.positionY === args.positionY
  )
  if (!hopper) return onLanded()
  bounceSprite(args.scene, hopper.sprite, 18, duration / 2, onLanded)
}

const bouncesInProgress = new WeakMap<
  GameObjects.Sprite,
  { tween: Phaser.Tweens.Tween; restingY: number }
>()

function bounceSprite(
  scene: GameScene | DebugScene,
  sprite: GameObjects.Sprite,
  height: number,
  riseDuration: number,
  onLanded?: () => void
) {
  // a bounce started mid-air would otherwise never come back down
  const previousBounce = bouncesInProgress.get(sprite)
  if (previousBounce) {
    previousBounce.tween.stop()
    sprite.y = previousBounce.restingY
  }
  const restingY = sprite.y
  const tween = scene.tweens.add({
    targets: sprite,
    y: restingY - height,
    duration: riseDuration,
    yoyo: true,
    ease: "quad.out",
    onComplete: () => {
      sprite.y = restingY
      bouncesInProgress.delete(sprite)
      onLanded?.()
    }
  })
  bouncesInProgress.set(sprite, { tween, restingY })
}

const SWAMP_FATHER_BUBBLE_RADIUS = 12
const SWAMP_FATHER_BUBBLE_RISE = 110

function swampFatherBubbleAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, flip } = args
  const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
  const pixel = VFX_PIXEL
  const radius = SWAMP_FATHER_BUBBLE_RADIUS

  hopThen(args, SWAMP_FATHER_HOP_TIME, () => {
    const bubble = scene.add.graphics().setDepth(DEPTH.ABILITY)
    scene.abilitiesVfxGroup?.add(bubble)
    bubble.fillStyle(0x8fd0ff, 0.35)
    bubble.fillCircle(0, 0, radius)
    bubble.lineStyle(pixel, 0xbfe6ff, 1)
    bubble.strokeCircle(0, 0, radius)
    bubble.fillStyle(0xffffff, 0.9)
    bubble.fillRect(-radius / 2, -radius / 2 - pixel, pixel * 2, pixel)
    bubble.setPosition(x, y - 20).setScale(0.4)

    scene.tweens.add({
      targets: bubble,
      y: y - 20 - SWAMP_FATHER_BUBBLE_RISE,
      scale: 1,
      duration: SWAMP_FATHER_BUBBLE_RISE_TIME,
      ease: "sine.out",
      onComplete: () => {
        popSwampFatherBubble(scene, bubble.x, bubble.y)
        bubble.destroy()
      }
    })
  })
}

function popSwampFatherBubble(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  radius = SWAMP_FATHER_BUBBLE_RADIUS
) {
  const pixel = VFX_PIXEL
  const shards = 10
  for (let shard = 0; shard < shards; shard++) {
    const angle = (shard / shards) * Math.PI * 2
    const droplet = scene.add
      .rectangle(x, y, pixel, pixel, shard % 3 ? 0x8fd0ff : 0xffffff)
      .setDepth(DEPTH.ABILITY)
    scene.abilitiesVfxGroup?.add(droplet)
    scene.tweens.add({
      targets: droplet,
      x: x + Math.cos(angle) * radius * 2,
      y: y + Math.sin(angle) * radius * 2 + 12,
      alpha: 0,
      duration: 260,
      ease: "quad.out",
      onComplete: () => droplet.destroy()
    })
  }
}

const BUBBLE_RESCUE_RADIUS = 34
const BUBBLE_RESCUE_GROW_MS = 250
const BUBBLE_RESCUE_HOLD_MS = 500
// the HYDRO_PUMP bubble palette, so the drawn bubble matches the sprites
const BUBBLE_RESCUE_BASE = 0x849cff
const BUBBLE_RESCUE_LIGHT = 0xb5ceff
const BUBBLE_RESCUE_SHADE = 0x5263b5

function arcPoints(radius: number, fromDegrees: number, toDegrees: number) {
  const steps = Math.max(8, Math.round(radius / 2))
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle =
      ((fromDegrees + ((toDegrees - fromDegrees) * step) / steps) * Math.PI) /
      180
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  })
}

// redrawn at each radius instead of scaled, so the pixels stay on the grid
function drawPixelBubble(
  graphics: Phaser.GameObjects.Graphics,
  radius: number
) {
  const pixel = VFX_PIXEL
  const snapped = Math.round(radius / pixel) * pixel
  graphics.clear()
  graphics.fillStyle(BUBBLE_RESCUE_BASE, 0.2)
  const halfRows = Math.floor(snapped / pixel)
  for (let row = -halfRows; row <= halfRows; row++) {
    const halfCells = Math.floor(
      Math.sqrt(Math.max(0, snapped ** 2 - (row * pixel) ** 2)) / pixel
    )
    graphics.fillRect(
      (-halfCells - 0.5) * pixel,
      (row - 0.5) * pixel,
      (halfCells * 2 + 1) * pixel,
      pixel
    )
  }
  const layer = (color: number) => [
    { grid: pixel, size: pixel, color, alpha: 1 }
  ]
  const lit = arcPoints(snapped, 110, 340)
  const shaded = arcPoints(snapped, -20, 110)
  drawPixelPath(graphics, lit, layer(BUBBLE_RESCUE_LIGHT))
  drawPixelPath(graphics, shaded, layer(BUBBLE_RESCUE_SHADE))
  const shine = snapped - pixel * 3
  drawPixelPath(graphics, arcPoints(shine, 200, 240), layer(0xffffff))
  graphics.fillStyle(0xffffff, 1)
  graphics.fillRect(
    Math.round((Math.cos(Math.PI * 1.42) * shine) / pixel) * pixel + pixel,
    Math.round((Math.sin(Math.PI * 1.42) * shine) / pixel) * pixel + pixel,
    pixel,
    pixel
  )
}

// a tiny pixel sphere like the HYDRO_PUMP bubbles
function drawPixelMiniBubble(
  graphics: Phaser.GameObjects.Graphics,
  radius: number
) {
  const pixel = VFX_PIXEL
  drawPixelDisc(graphics, radius, pixel, BUBBLE_RESCUE_BASE)
  graphics.fillStyle(BUBBLE_RESCUE_SHADE, 1)
  graphics.fillRect(0, pixel / 2, pixel, pixel)
  graphics.fillStyle(0xffffff, 1)
  graphics.fillRect(-pixel * 1.5, -pixel * 1.5, pixel, pixel)
}

// the rescued unit spawns on the same tick as this message, so its sprite is
// looked up every frame in the live board list and the bubble follows it
function bubbleRescueAppearAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, flip, casterId, pokemonsOnBoard } = args
  const [startX, startY] = transformEntityCoordinates(positionX, positionY, flip)
  const pixel = VFX_PIXEL
  const radius = BUBBLE_RESCUE_RADIUS
  // everything sits in one holder, so the mini bubbles follow the unit too
  const holder = scene.add
    .container(startX, startY - 10)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(holder)
  const bubble = scene.add.graphics()
  holder.add(bubble)
  drawPixelBubble(bubble, radius * 0.5)

  const followRescued = () => {
    const rescued = pokemonsOnBoard.find((sprite) => sprite.id === casterId)
    if (rescued?.active) holder.setPosition(rescued.x, rescued.y - 10)
  }

  const riseMiniBubbles = () => {
    if (REDUCED_MOTION) return
    ;[
      { x: -12, size: pixel * 1.5, delay: 0 },
      { x: 9, size: pixel * 2, delay: 140 },
      { x: -3, size: pixel * 1.5, delay: 280 }
    ].forEach(({ x, size, delay }) => {
      const mini = scene.add.graphics()
      drawPixelMiniBubble(mini, size)
      mini.setPosition(x, radius * 0.45)
      holder.add(mini)
      scene.tweens.add({
        targets: mini,
        y: -radius * 0.45,
        alpha: 0,
        delay,
        duration: BUBBLE_RESCUE_HOLD_MS - delay,
        ease: "sine.out",
        onComplete: () => mini.destroy()
      })
    })
  }

  const pop = () => {
    if (!holder.active) return
    const ring = scene.add
      .graphics()
      .setDepth(DEPTH.ABILITY)
      .setPosition(holder.x, holder.y)
    scene.abilitiesVfxGroup?.add(ring)
    scene.tweens.addCounter({
      from: radius,
      to: radius * 1.35,
      duration: 300,
      ease: "quad.out",
      onUpdate: (tween) => {
        const ringRadius = tween.getValue() ?? radius
        drawPixelRing(ring, ringRadius, pixel, BUBBLE_RESCUE_LIGHT)
        ring.setAlpha(1 - tween.progress)
      },
      onComplete: () => ring.destroy()
    })
    popSwampFatherBubble(scene, holder.x, holder.y, radius)
    holder.destroy()
  }

  scene.tweens.addCounter({
    from: radius * 0.5,
    to: radius,
    duration: BUBBLE_RESCUE_GROW_MS,
    ease: "back.out",
    onUpdate: (tween) => {
      followRescued()
      if (bubble.active) drawPixelBubble(bubble, tween.getValue() ?? radius)
    },
    onComplete: () => {
      riseMiniBubbles()
      scene.tweens.addCounter({
        from: radius,
        to: REDUCED_MOTION ? radius : radius + pixel,
        duration: BUBBLE_RESCUE_HOLD_MS / 2,
        yoyo: true,
        ease: "sine.inOut",
        onUpdate: (tween) => {
          followRescued()
          if (bubble.active) drawPixelBubble(bubble, tween.getValue() ?? radius)
        },
        onComplete: pop
      })
    }
  })
}

type Point = { x: number; y: number }

function quadraticBezierPoint(
  from: Point,
  control: Point,
  to: Point,
  t: number
): Point {
  const along = (start: number, middle: number, end: number) =>
    (1 - t) ** 2 * start + 2 * (1 - t) * t * middle + t ** 2 * end
  return {
    x: along(from.x, control.x, to.x),
    y: along(from.y, control.y, to.y)
  }
}

const LEAF_STORM_SQUASH = 0.5
const LEAF_STORM_LEAVES_AT_START = 12
const LEAF_STORM_LEAVES_PER_TILE = 7
const LEAF_STORM_MAX_LEAVES = 64
const LEAF_STORM_SPIN_RADIANS_PER_MS = 0.0024
const LEAF_STORM_WIND_STREAKS = 12
const LEAF_STORM_STEP_MS = 70
const LEAF_STORM_GROW_TWEEN_MS = 350
const LEAF_STORM_FADE_IN_MS = 300
const LEAF_STORM_RELEASE_MS = 380
const LEAF_STORM_FADE_MS = 700
// in case the release or fade message was missed
const LEAF_STORM_MAX_MS = 12000
// the strikes arrive just after the release and claim their leaves first
const LEAF_STORM_CLAIM_WINDOW_MS = 60
const LEAF_STORM_LEAVES_PER_STRIKE = 3
const LEAF_STORM_PIECE_SCALE = 2
const LEAF_STORM_EYE_SCALE = 2.2
const LEAF_STORM_EYE_FRAME_RATE = 20
const LEAF_STORM_HIT_SCALE = 2.5
const LEAF_STORM_HIT_FRAME_RATE = 16
const LEAF_STORM_SHREDS = 4
const LEAF_STORM_WIND_PALE = 0xe8ffd0
const LEAF_STORM_WIND_GREEN = 0x5fae3c
// rows are sizes, big to small; columns are angles: flat, diagonal, upright
const LEAF_STORM_LEAF_FRAMES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8]
]

type StormLeaf = {
  sprite: Phaser.GameObjects.Sprite
  angle: number
  band: number
  lift: number
  phase: number
  size: number
  tumbleMs: number
  claimed: boolean
}

type LeafStormView = {
  release: () => void
  fade: () => void
  claimLeaves: (count: number, near: Point) => Phaser.GameObjects.Sprite[]
}

const activeLeafStorms = new Map<string, LeafStormView>()

// half a tile past the radius, so every tile the storm holds is inside it
function leafStormReach(radiusInTiles: number) {
  return (radiusInTiles + 0.5) * CELL_WIDTH
}

function leafStormFrame(size: number, angle: number) {
  const frame = LEAF_STORM_LEAF_FRAMES[size][angle]
  return `LEAF_STORM_LEAF/${String(frame).padStart(3, "0")}.png`
}

function addLeafStormPiece(
  scene: AbilityAnimationArgs["scene"],
  position: Point,
  size: number
) {
  const frame = leafStormFrame(size, 0)
  if (!scene.textures.get("abilities").has(frame)) {
    logger.warn(`Missing frame "${frame}" in "abilities"`)
    return null
  }
  const sprite = scene.add
    .sprite(position.x, position.y, "abilities", frame)
    .setScale(LEAF_STORM_PIECE_SCALE)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(sprite)
  return sprite
}

function tumbleLeaf(
  sprite: Phaser.GameObjects.Sprite,
  size: number,
  step: number
) {
  const turn = REDUCED_MOTION ? 0 : step % 4
  sprite
    .setFrame(leafStormFrame(size, turn === 3 ? 1 : turn))
    .setFlipX(turn === 3)
}

function leafStormAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [x, y] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const castStart = scene.time.now
  let lastFrame = castStart
  const casterSprite = args.pokemonsOnBoard.find(
    (pokemon) => pokemon.id === args.casterId
  )
  const reach = { radius: leafStormReach(LEAF_STORM_START_RADIUS) }
  const eye = addAbilitySprite(scene, "LEAF_STORM_EYE", 0, [x, y], {
    scale: [LEAF_STORM_EYE_SCALE, LEAF_STORM_EYE_SCALE * LEAF_STORM_SQUASH],
    depth: DEPTH.ABILITY_GROUND_LEVEL,
    alpha: 0.85,
    destroyOnComplete: false,
    animOptions: { frameRate: LEAF_STORM_EYE_FRAME_RATE, repeat: -1 }
  })
  const wind = scene.add
    .graphics()
    .setPosition(x, y)
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
  scene.abilitiesVfxGroup?.add(wind)
  const streaks = Array.from({ length: LEAF_STORM_WIND_STREAKS }, () => ({
    angle: Math.random() * Math.PI * 2,
    band: 0.55 + Math.random() * 0.45,
    span: 0.35 + Math.random() * 0.35,
    born: castStart - Math.random() * 900,
    lifeMs: 700 + Math.random() * 500
  }))
  const leaves: StormLeaf[] = []
  let hasLeafFrames = true
  const addLeaf = (atEdge: boolean) => {
    const size = Math.random() < 0.25 ? 0 : Math.random() < 0.6 ? 1 : 2
    const sprite = addLeafStormPiece(scene, { x, y }, size)
    if (!sprite) {
      hasLeafFrames = false
      return
    }
    sprite.setAlpha(0)
    scene.tweens.add({
      targets: sprite,
      alpha: 1,
      duration: LEAF_STORM_FADE_IN_MS
    })
    leaves.push({
      sprite,
      angle: Math.random() * Math.PI * 2,
      band: atEdge ? 0.8 + Math.random() * 0.2 : 0.15 + Math.random() * 0.85,
      lift: 6 + Math.random() * 40,
      phase: Math.random() * 1000,
      size,
      tumbleMs: 90 + Math.random() * 90,
      claimed: false
    })
  }
  for (let index = 0; index < LEAF_STORM_LEAVES_AT_START; index++) {
    addLeaf(false)
  }
  let isReleased = false
  let lastStep = -1
  const update = () => {
    if (!wind.active) return
    const now = scene.time.now
    const dt = now - lastFrame
    lastFrame = now
    const motion = REDUCED_MOTION ? 0.3 : 1
    const tiles = Math.round(reach.radius / CELL_WIDTH - 0.5)
    const wanted = Math.min(
      LEAF_STORM_MAX_LEAVES,
      LEAF_STORM_LEAVES_AT_START + tiles * LEAF_STORM_LEAVES_PER_TILE
    )
    if (!isReleased && hasLeafFrames && leaves.length < wanted) addLeaf(true)
    for (const leaf of leaves) {
      if (leaf.claimed || !leaf.sprite.active) continue
      leaf.angle +=
        dt * LEAF_STORM_SPIN_RADIANS_PER_MS * (1.35 - 0.8 * leaf.band) * motion
      const sway = REDUCED_MOTION ? 0 : 1
      const drift = sway * 0.1 * Math.sin(now * 0.0011 + leaf.phase)
      const bob = sway * 10 * Math.sin(now * 0.0023 + leaf.phase)
      const distance = reach.radius * (leaf.band + drift)
      leaf.sprite
        .setPosition(
          Math.round(x + Math.cos(leaf.angle) * distance),
          Math.round(
            y +
              Math.sin(leaf.angle) * distance * LEAF_STORM_SQUASH -
              leaf.lift -
              bob
          )
        )
        .setDepth(
          Math.sin(leaf.angle) < 0
            ? DEPTH.ABILITY_BELOW_POKEMON
            : DEPTH.ABILITY
        )
      tumbleLeaf(
        leaf.sprite,
        leaf.size,
        Math.floor((now + leaf.phase) / leaf.tumbleMs)
      )
    }
    const step = Math.floor(now / LEAF_STORM_STEP_MS)
    if (step === lastStep) return
    lastStep = step
    wind.clear()
    for (const streak of streaks) {
      const age = (now - streak.born) / streak.lifeMs
      if (age >= 1) {
        streak.angle = Math.random() * Math.PI * 2
        streak.band = 0.55 + Math.random() * 0.45
        streak.born = now
        continue
      }
      const turn =
        streak.angle +
        (now - castStart) * LEAF_STORM_SPIN_RADIANS_PER_MS * 0.6 * motion
      const points = Array.from({ length: 9 }, (_, index) => {
        const angle = turn + (index / 8) * streak.span
        const distance = reach.radius * streak.band
        return {
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance * LEAF_STORM_SQUASH
        }
      })
      const fade = Math.sin(age * Math.PI)
      drawPixelPath(wind, points, [
        { grid: 3, size: 5, color: LEAF_STORM_WIND_GREEN, alpha: fade * 0.3 },
        { grid: 3, size: 3, color: LEAF_STORM_WIND_PALE, alpha: fade * 0.7 }
      ])
    }
  }
  update()
  scene.events.on(Phaser.Scenes.Events.UPDATE, update)
  const growth = scene.time.addEvent({
    delay: LEAF_STORM_GROWTH_MS,
    loop: true,
    callback: () => {
      if (!wind.active) return
      // the server's fade is not shown while the tab is hidden
      if (casterSprite && !casterSprite.active) {
        view.fade()
        return
      }
      const elapsed = scene.time.now - castStart
      const grown = Math.round(elapsed / LEAF_STORM_GROWTH_MS)
      scene.tweens.add({
        targets: reach,
        radius: leafStormReach(LEAF_STORM_START_RADIUS + grown),
        duration: LEAF_STORM_GROW_TWEEN_MS,
        ease: "Cubic.easeOut"
      })
    }
  })
  wind.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update)
    growth.remove()
  })
  const endStorm = (isFading: boolean) => {
    if (args.casterId && activeLeafStorms.get(args.casterId) === view) {
      activeLeafStorms.delete(args.casterId)
    }
    for (const leaf of leaves) {
      if (leaf.claimed || !leaf.sprite.active) continue
      leaf.claimed = true
      const outward = Math.atan2(leaf.sprite.y - y, leaf.sprite.x - x)
      const push = isFading ? 0 : 70
      scene.tweens.add({
        targets: leaf.sprite,
        x: leaf.sprite.x + Math.cos(outward) * push,
        y:
          leaf.sprite.y +
          (isFading ? leaf.lift : Math.sin(outward) * push * LEAF_STORM_SQUASH),
        alpha: 0,
        duration: isFading ? LEAF_STORM_FADE_MS : LEAF_STORM_RELEASE_MS,
        ease: isFading ? "Sine.easeIn" : "Cubic.easeOut",
        onComplete: () => leaf.sprite.destroy()
      })
    }
    const ground = [wind, eye].filter(
      (object): object is NonNullable<typeof object> => !!object?.active
    )
    scene.tweens.add({
      targets: ground,
      alpha: 0,
      duration: isFading ? LEAF_STORM_FADE_MS : LEAF_STORM_RELEASE_MS,
      onComplete: () => ground.forEach((object) => object.destroy())
    })
  }
  const view: LeafStormView = {
    release: () => {
      if (isReleased) return
      isReleased = true
      growth.remove()
      scene.time.delayedCall(LEAF_STORM_CLAIM_WINDOW_MS, () => endStorm(false))
    },
    fade: () => {
      if (isReleased) return
      isReleased = true
      growth.remove()
      endStorm(true)
    },
    claimLeaves: (count, near) =>
      leaves
        .filter((leaf) => !leaf.claimed && leaf.sprite.active)
        .sort(
          (a, b) =>
            Math.hypot(a.sprite.x - near.x, a.sprite.y - near.y) -
            Math.hypot(b.sprite.x - near.x, b.sprite.y - near.y)
        )
        .slice(0, count)
        .map((leaf) => {
          leaf.claimed = true
          return leaf.sprite
        })
  }
  scene.time.delayedCall(LEAF_STORM_MAX_MS, view.release)
  if (args.casterId) activeLeafStorms.set(args.casterId, view)
}

function leafStormReleaseAnimation(args: AbilityAnimationArgs) {
  if (args.casterId) activeLeafStorms.get(args.casterId)?.release()
}

function leafStormFadeAnimation(args: AbilityAnimationArgs) {
  if (args.casterId) activeLeafStorms.get(args.casterId)?.fade()
}

function playLeafStormHit(
  scene: AbilityAnimationArgs["scene"],
  at: Point,
  target: PokemonSprite | undefined
) {
  const hit = addAbilitySprite(scene, "LEAF_STORM_HIT", 0, [at.x, at.y], {
    scale: LEAF_STORM_HIT_SCALE,
    animOptions: { frameRate: LEAF_STORM_HIT_FRAME_RATE }
  })
  if (hit && target?.active) followUnit(scene, hit, target)
  for (let index = 0; index < LEAF_STORM_SHREDS; index++) {
    const shred = addLeafStormPiece(scene, at, 2)
    if (!shred) continue
    const angle = Math.random() * Math.PI * 2
    const reachOut = 20 + Math.random() * 16
    tumbleLeaf(shred, 2, index)
    scene.tweens.add({
      targets: shred,
      x: at.x + Math.cos(angle) * reachOut,
      y: at.y + Math.sin(angle) * reachOut * LEAF_STORM_SQUASH + 8,
      alpha: 0,
      duration: 360 + Math.random() * 120,
      ease: "Quad.easeOut",
      onComplete: () => shred.destroy()
    })
  }
}

function leafStormStrikeAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const target = spriteAt(args.pokemonsOnBoard, args.targetX, args.targetY)
  const [targetStartX, targetStartY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const destination = () =>
    target?.active
      ? { x: target.x, y: target.y }
      : { x: targetStartX, y: targetStartY }
  const storm = args.casterId ? activeLeafStorms.get(args.casterId) : undefined
  const divers =
    storm?.claimLeaves(LEAF_STORM_LEAVES_PER_STRIKE, destination()) ?? []
  if (divers.length === 0) {
    const [centerX, centerY] = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      flip
    )
    const sprite = addLeafStormPiece(scene, { x: centerX, y: centerY }, 0)
    if (!sprite) return
    divers.push(sprite)
  }
  leafStormDive(scene, divers, target, destination)
}

function leafStormDive(
  scene: AbilityAnimationArgs["scene"],
  divers: Phaser.GameObjects.Sprite[],
  target: PokemonSprite | undefined,
  destination: () => Point
) {
  divers.forEach((sprite, index) => {
    const from = { x: sprite.x, y: sprite.y }
    const bow = (index % 2 === 0 ? 1 : -1) * (40 + index * 18)
    sprite.setDepth(DEPTH.ABILITY).setAlpha(1)
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: LEAF_STORM_STRIKE_FLIGHT_MS,
      ease: "Quad.easeIn",
      onUpdate: (tween) => {
        if (!sprite.active) return
        const to = destination()
        const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
        const control = {
          x: (from.x + to.x) / 2 - ((to.y - from.y) / length) * bow,
          y: (from.y + to.y) / 2 + ((to.x - from.x) / length) * bow
        }
        const t = tween.getValue() ?? 0
        const point = quadraticBezierPoint(from, control, to, t)
        sprite.setPosition(Math.round(point.x), Math.round(point.y))
        tumbleLeaf(sprite, 0, Math.floor(t * 12) + index)
      },
      onComplete: () => {
        if (!sprite.active) return
        sprite.destroy()
        if (index === 0) playLeafStormHit(scene, destination(), target)
      }
    })
  })
}

const TERMINATING_TAIL_MAX_SCALE = 3
const TERMINATING_TAIL_REACH = 12
const TERMINATING_TAIL_BLAST_SCALE = 4.05
const TERMINATING_TAIL_BLAST_GLOW_SCALE = 5.4
const TERMINATING_TAIL_BLAST_FRAME_RATE = 22
const TERMINATING_TAIL_SEED_SCALE = 1.35
const TERMINATING_TAIL_SEED_FRAME_RATE = 26
const TERMINATING_TAIL_SEED_START_MS = 160
const TERMINATING_TAIL_SEED_STAGGER_MS = 35
const TERMINATING_TAIL_LEAVES = 20
const TERMINATING_TAIL_KNOCK_MS = 150
const TERMINATING_TAIL_RING = [
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1]
]

function terminatingTailLeaf(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  index: number
) {
  const sprite = addLeafStormPiece(scene, { x, y }, 0)
  if (!sprite) return
  const angle =
    ((index + randomBetween(-40, 40) / 100) / TERMINATING_TAIL_LEAVES) *
    Math.PI *
    2
  const reach = randomBetween(81, 158)
  sprite.setScale(index % 3 === 0 ? 2.7 : 1.8)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: randomBetween(620, 950),
    onUpdate: (tween) => {
      if (!sprite.active) return
      const progress = tween.getValue() ?? 0
      const flung = 1 - (1 - progress) ** 3.4
      const distance = 26 + reach * flung
      const size = progress < 0.6 ? 0 : progress < 0.82 ? 1 : 2
      sprite.setPosition(
        Math.round(x + Math.cos(angle) * distance),
        Math.round(
          y + Math.sin(angle) * distance * 0.72 + 26 * progress * progress
        )
      )
      tumbleLeaf(sprite, size, Math.floor(progress * 14) + index)
    },
    onComplete: () => sprite.destroy()
  })
}

function knockUnitBack(
  scene: AbilityAnimationArgs["scene"],
  unit: PokemonSprite,
  x: number,
  y: number
) {
  const body = unit.sprite
  if (scene.tweens.isTweening(body)) return
  const distance = Math.hypot(unit.x - x, unit.y - y) || 1
  const { x: restX, y: restY } = body
  scene.tweens.add({
    targets: body,
    x: restX + ((unit.x - x) / distance) * 14,
    y: restY + ((unit.y - y) / distance) * 8 - 16,
    duration: TERMINATING_TAIL_KNOCK_MS,
    ease: "Quad.easeOut",
    yoyo: true,
    onComplete: () => {
      if (body.active) body.setPosition(restX, restY)
    }
  })
}

function terminatingTailBlast(args: AbilityAnimationArgs) {
  const { scene, pokemonsOnBoard, targetX, targetY, flip } = args
  const [x, y] = transformEntityCoordinates(targetX, targetY, flip)
  const blast = (scale: number) =>
    addAbilitySprite(scene, Ability.POPULATION_BOMB, 0, [x, y], {
      scale,
      animOptions: { frameRate: TERMINATING_TAIL_BLAST_FRAME_RATE }
    })
  blast(TERMINATING_TAIL_BLAST_GLOW_SCALE)
    ?.setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.3)
  blast(TERMINATING_TAIL_BLAST_SCALE)

  TERMINATING_TAIL_RING.forEach(([dx, dy], index) => {
    const tileX = targetX + dx
    const tileY = targetY + dy
    if (tileX < 0 || tileX >= BOARD_WIDTH) return
    if (tileY < 0 || tileY >= BOARD_HEIGHT) return
    scene.time.delayedCall(
      TERMINATING_TAIL_SEED_START_MS + index * TERMINATING_TAIL_SEED_STAGGER_MS,
      () =>
        addAbilitySprite(
          scene,
          Ability.POPULATION_BOMB,
          0,
          transformEntityCoordinates(tileX, tileY, flip),
          {
            scale: TERMINATING_TAIL_SEED_SCALE,
            animOptions: { frameRate: TERMINATING_TAIL_SEED_FRAME_RATE }
          }
        )
    )
  })
  range(0, TERMINATING_TAIL_LEAVES - 1).forEach((index) =>
    terminatingTailLeaf(scene, x, y, index)
  )

  if (REDUCED_MOTION) return
  const caster = args.casterId
    ? pokemonsOnBoard.find((unit) => unit.id === args.casterId)
    : undefined
  const casterTeam =
    caster && "team" in caster.pokemon ? caster.pokemon.team : undefined
  pokemonsOnBoard
    .filter(
      (unit) =>
        unit.active &&
        unit !== caster &&
        (casterTeam === undefined ||
          !("team" in unit.pokemon) ||
          unit.pokemon.team !== casterTeam) &&
        Math.abs(unit.positionX - targetX) <= 1 &&
        Math.abs(unit.positionY - targetY) <= 1
    )
    .forEach((unit) => knockUnitBack(scene, unit, x, y))
}

function terminatingTailAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const caster = spriteAt(args.pokemonsOnBoard, positionX, positionY)
  const [cellX, cellY] = transformEntityCoordinates(positionX, positionY, flip)
  const [toX, toY] = transformEntityCoordinates(targetX, targetY, flip)

  scene.time.delayedCall(TERMINATING_TAIL_LAUNCH_MS, () => {
    const casterScale = caster?.active ? caster.sprite.scaleX : 2
    const body = caster?.active ? caster : { x: cellX, y: cellY }
    const aim = Math.atan2(toY - body.y, toX - body.x)
    // its back is turned, so the tail points at the target
    const from = {
      x: body.x + Math.cos(aim) * TERMINATING_TAIL_REACH * casterScale,
      y: body.y + Math.sin(aim) * TERMINATING_TAIL_REACH * casterScale
    }
    const tail = addAbilitySprite(
      scene,
      "TERMINATING_TAIL",
      0,
      [from.x, from.y],
      {
        // a unit's sprite grows with its max HP, so its tail does too
        scale: max(TERMINATING_TAIL_MAX_SCALE)(casterScale),
        rotation: Math.atan2(toY - from.y, toX - from.x),
        destroyOnComplete: false
      }
    )
    if (!tail) return
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: TERMINATING_TAIL_FLIGHT_MS,
      onUpdate: (tween) => {
        if (!tail.active) return
        const progress = (tween.getValue() ?? 0) ** 2.1
        tail.setPosition(
          Math.round(from.x + (toX - from.x) * progress),
          Math.round(
            from.y + (toY - from.y) * progress - 84 * progress * (1 - progress)
          )
        )
      },
      onComplete: () => {
        if (!tail.active) return
        tail.setPosition(toX, toY)
        if (REDUCED_MOTION) return
        scene.tweens.add({
          targets: tail,
          x: { from: toX - 3, to: toX + 3 },
          duration: 40,
          yoyo: true,
          repeat: -1
        })
      }
    })
    scene.time.delayedCall(
      TERMINATING_TAIL_FLIGHT_MS + TERMINATING_TAIL_FUSE_MS,
      () => {
        scene.tweens.killTweensOf(tail)
        tail.destroy()
        terminatingTailBlast(args)
      }
    )
  })
}

const ANCIENT_POWER_FIRST_STONE_MS = 20
const ANCIENT_POWER_PULL_OUT_WINDOW_MS = 230
// after its crack opens, a stone's tip shows, it is tugged three times, and
// then it breaks free
const ANCIENT_POWER_CRACK_WIDENS_MS = 40
const ANCIENT_POWER_TIP_OUT_MS = 30
const ANCIENT_POWER_BREAK_FREE_MS = 130
const ANCIENT_POWER_AURA_START_MS = 180
const ANCIENT_POWER_TUG_STEP_MS = 17
const ANCIENT_POWER_TUG_LIFTS = [6, 10, 8, 12, 10, 14]
const ANCIENT_POWER_UNTHROWN_LINGER_MS = 400
const ANCIENT_POWER_HOLE_LINGER_MS = 260
const ANCIENT_POWER_HOLE_FADE_MS = 255
const ANCIENT_POWER_SPRAY_FRAME_MS = 45
const ANCIENT_POWER_CLOD_MS = 300
const ANCIENT_POWER_AURA_FRAME_MS = 90
const ANCIENT_POWER_AURA_FRAMES = 12
const ANCIENT_POWER_AURA_LEVELS = 3
const ANCIENT_POWER_AURA_MARGIN = 8
const ANCIENT_POWER_GROUND_SQUASH = 0.55
const ANCIENT_POWER_DRIFT_EASE_MS = 300
// rolled for each stone, so they never move in step
const rollAncientPowerDrift = () => ({
  pulledOutAfterMs: Phaser.Math.FloatBetween(
    0,
    ANCIENT_POWER_PULL_OUT_WINDOW_MS
  ),
  riseMs: Phaser.Math.FloatBetween(190, 320),
  hoverHeight: Phaser.Math.FloatBetween(20, 52),
  angleShift: Phaser.Math.FloatBetween(-0.3, 0.3),
  radiusShift: Phaser.Math.FloatBetween(-12, 14),
  radiansPerMs: Phaser.Math.FloatBetween(0.0002, 0.0007),
  swayPx: Phaser.Math.FloatBetween(2, 6),
  swayMs: Phaser.Math.FloatBetween(700, 1300),
  bobPx: Phaser.Math.FloatBetween(9, 17),
  bobMs: Phaser.Math.FloatBetween(520, 950),
  phase: Phaser.Math.FloatBetween(0, Math.PI * 2)
})
const ANCIENT_POWER_FEET_OFFSET = 18
const ANCIENT_POWER_THROW_LIFT = 26
// the hits before the last end within the volley's stagger, so they never blend
const ANCIENT_POWER_HIT_MS = 85
const ANCIENT_POWER_LAST_HIT_HOLD_MS = 80
const ANCIENT_POWER_LAST_HIT_MS = 420
const ANCIENT_POWER_SCALE = 2
const ANCIENT_POWER_SHEET = "ancient-power-stones"
const ANCIENT_POWER_SHEET_WIDTH = 1024

type PixelBox = [left: number, top: number, right: number, bottom: number]

// the PMD stones are a dark green that reads as bushes on grass
const ANCIENT_POWER_STONE_TONES: Record<number, number> = {
  0x1d2a19: 0x311808,
  0x2d3a28: 0x6e5136,
  0x484d43: 0x8b6a4a,
  0x575d52: 0xaa815c,
  0x686e5d: 0xc69f7c
}
// only the dust of Precipice Blades is kept, its spike is left out
const ANCIENT_POWER_DIRT_TONES: Record<number, number> = {
  0xe8e8c8: 0xba8c5c,
  0xc8b890: 0x805834
}
const ANCIENT_POWER_CRACK_TONES: Record<number, number> = {
  0x403008: 0x311808,
  0x684810: 0x54361c,
  0x986820: 0x54361c,
  0xb09048: 0x54361c
}
const ANCIENT_POWER_HOLE_TONE = 0x311808
const ANCIENT_POWER_AURA_DEEP = 0x532ad6
const ANCIENT_POWER_AURA_MID = 0xa449fc
const ANCIENT_POWER_AURA_BRIGHT = 0xf4cdff

const ANCIENT_POWER_STONE_CUTS: [string, string, PixelBox][] = [
  ["small", "ANCIENT_POWER/016.png", [10, 40, 26, 57]],
  ["big", "ANCIENT_POWER/019.png", [16, 24, 36, 45]],
  ["chunk", "ANCIENT_POWER/020.png", [35, 23, 47, 35]],
  ["crumb", "ANCIENT_POWER/020.png", [35, 26, 41, 32]]
]
const ANCIENT_POWER_CRACK_CUTS: [string, string, PixelBox][] = [
  ["crack-thin", "PRECIPICE_BLADES/000.png", [4, 8, 12, 14]],
  ["crack-wide", "PRECIPICE_BLADES/001.png", [3, 7, 14, 15]]
]
const ANCIENT_POWER_SPRAY_CUTS: [string, string, PixelBox][] = [
  ["spray-0", "PRECIPICE_BLADES/002.png", [3, 7, 14, 14]],
  ["spray-1", "PRECIPICE_BLADES/003.png", [3, 1, 28, 19]],
  ["spray-2", "PRECIPICE_BLADES/004.png", [1, 0, 31, 20]],
  ["spray-3", "PRECIPICE_BLADES/005.png", [7, 12, 42, 37]],
  ["spray-4", "PRECIPICE_BLADES/006.png", [4, 8, 45, 37]],
  ["spray-5", "PRECIPICE_BLADES/007.png", [2, 6, 46, 37]],
  ["spray-6", "PRECIPICE_BLADES/008.png", [1, 4, 47, 37]],
  ["spray-7", "PRECIPICE_BLADES/009.png", [1, 3, 47, 38]]
]

// [drift, height, delay, frame] of the clods that fall off a freed stone
const ANCIENT_POWER_CLODS: [number, number, number, string][] = [
  [-14, 34, 0, "chunk"],
  [12, 40, 50, "crumb"],
  [-4, 26, 110, "crumb"]
]
const ANCIENT_POWER_HIT_PIECES = [
  [-16, -10],
  [16, -12]
]
const ANCIENT_POWER_LAST_HIT_PIECES = [
  [-34, -20],
  [34, -22],
  [-26, 14],
  [28, 12],
  [0, -36]
]

type AncientPowerStone = {
  size: "small" | "big"
  container: Phaser.GameObjects.Container
  aura: Phaser.GameObjects.Image
  stone: Phaser.GameObjects.Image
}

type AncientPowerCast = {
  scene: AbilityAnimationArgs["scene"]
  feetPosition: () => Point
  feetAtStart: Point
  isCasterGone: () => boolean
  stoneCount: number
  raisedStones: RaisedAncientPowerStone[]
}

type RaisedAncientPowerStone = { take: () => AncientPowerStone | null }

// the stones each caster has raised, thrown one by one as the server throws
// them, so every stone lands with its own hit
const raisedAncientPowerStones = new WeakMap<
  PokemonSprite,
  RaisedAncientPowerStone[]
>()

function snapToVfxPixel(value: number) {
  return Math.round(value / VFX_PIXEL) * VFX_PIXEL
}

function snapToUnitPixel(value: number) {
  return Math.round(value / ANCIENT_POWER_SCALE) * ANCIENT_POWER_SCALE
}

function followEveryFrame(
  scene: AbilityAnimationArgs["scene"],
  object: Phaser.GameObjects.Components.Transform &
    Phaser.GameObjects.GameObject,
  position: () => Point
) {
  const follow = () => {
    if (!object.active) return
    const { x, y } = position()
    object.setPosition(x, y)
  }
  follow()
  scene.events.on(Phaser.Scenes.Events.UPDATE, follow)
  object.once(Phaser.GameObjects.Events.DESTROY, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, follow)
  )
}

function paintPixel(
  image: ImageData,
  x: number,
  y: number,
  color: number,
  alpha = 255
) {
  const index = (y * image.width + x) * 4
  image.data[index] = (color >> 16) & 0xff
  image.data[index + 1] = (color >> 8) & 0xff
  image.data[index + 2] = color & 0xff
  image.data[index + 3] = alpha
}

// colours without a tone in the palette are left out
function cutPixels(
  source: ImageData,
  [left, top, right, bottom]: PixelBox,
  tones: Record<number, number>
) {
  const cut = new ImageData(right - left, bottom - top)
  for (let y = 0; y < cut.height; y++) {
    for (let x = 0; x < cut.width; x++) {
      const index = ((top + y) * source.width + left + x) * 4
      if (source.data[index + 3] === 0) continue
      const color =
        (source.data[index] << 16) |
        (source.data[index + 1] << 8) |
        source.data[index + 2]
      if (color in tones) paintPixel(cut, x, y, tones[color])
    }
  }
  return cut
}

function growPixelMask(mask: boolean[], width: number, diagonal: boolean) {
  const reach = diagonal
    ? [1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1]
    : [1, -1, width, -width]
  return mask.map(
    (isFilled, index) => isFilled || reach.some((step) => mask[index + step])
  )
}

// a see-through shell that swells with its level, with a bright current
// running round its rim, as one image per animation frame
function drawAncientPowerAura(stone: ImageData, level: number) {
  const margin = ANCIENT_POWER_AURA_MARGIN
  const width = stone.width + margin * 2
  const height = stone.height + margin * 2
  const stoneMask = Array.from({ length: width * height }, (_, index) => {
    const x = (index % width) - margin
    const y = Math.floor(index / width) - margin
    if (x < 0 || y < 0 || x >= stone.width || y >= stone.height) return false
    return stone.data[(y * stone.width + x) * 4 + 3] > 0
  })
  const stoneEdge = growPixelMask(stoneMask, width, false)
  let shell = stoneMask
  for (let ring = 0; ring < level; ring++) {
    shell = growPixelMask(shell, width, ring % 2 === 1)
  }
  const swollenShell =
    level === ANCIENT_POWER_AURA_LEVELS
      ? growPixelMask(shell, width, level % 2 === 1)
      : shell
  const [restingPixels, swollenPixels] = [shell, swollenShell].map((mask) =>
    mask.flatMap((isShell, index) => {
      if (!isShell) return []
      const x = index % width
      const y = Math.floor(index / width)
      const isRim = [1, -1, width, -width].some((step) => !mask[index + step])
      const angle = Math.atan2(y - height / 2, x - width / 2)
      return [{ x, y, isRim, angle, isStoneEdge: stoneEdge[index] }]
    })
  )
  return Array.from({ length: ANCIENT_POWER_AURA_FRAMES }, (_, frame) => {
    const aura = new ImageData(width, height)
    const turn = (frame / ANCIENT_POWER_AURA_FRAMES) * Math.PI * 2
    const pixels = frame % 6 < 3 ? swollenPixels : restingPixels
    pixels.forEach(({ x, y, isRim, angle, isStoneEdge }) => {
      const current = isRim ? Math.sin(2 * angle - turn) : 0
      if (current > 0.45) {
        paintPixel(aura, x, y, ANCIENT_POWER_AURA_BRIGHT)
      } else if (isRim && current >= -0.6) {
        paintPixel(aura, x, y, ANCIENT_POWER_AURA_MID)
      } else if (isRim || isStoneEdge) {
        paintPixel(aura, x, y, ANCIENT_POWER_AURA_DEEP)
      } else {
        paintPixel(aura, x, y, ANCIENT_POWER_AURA_MID, 110)
      }
    })
    return aura
  })
}

function drawAncientPowerHole(crack: ImageData) {
  const hole = new ImageData(15, 9)
  const crackLeft = (hole.width - crack.width) / 2
  for (let y = 0; y < hole.height; y++) {
    for (let x = 0; x < hole.width; x++) {
      const crackX = x - crackLeft
      const isCrack =
        crackX >= 0 &&
        crackX < crack.width &&
        y < crack.height &&
        crack.data[(y * crack.width + crackX) * 4 + 3] > 0
      const isHole = ((x - 7) / 7) ** 2 + ((y - 4) / 3.4) ** 2 <= 1
      if (isCrack || isHole) paintPixel(hole, x, y, ANCIENT_POWER_HOLE_TONE)
    }
  }
  return hole
}

// every piece of the ability, cut and recoloured once into a single texture.
// Built while the game loads: the first read of the atlas takes over 100 ms
export function prepareAncientPowerSheet(scene: AbilityAnimationArgs["scene"]) {
  if (scene.textures.exists(ANCIENT_POWER_SHEET)) return true
  const images = new Map<string, ImageData>()
  const palettes = [
    { cuts: ANCIENT_POWER_STONE_CUTS, tones: ANCIENT_POWER_STONE_TONES },
    { cuts: ANCIENT_POWER_CRACK_CUTS, tones: ANCIENT_POWER_CRACK_TONES },
    { cuts: ANCIENT_POWER_SPRAY_CUTS, tones: ANCIENT_POWER_DIRT_TONES }
  ]
  for (const { cuts, tones } of palettes) {
    for (const [name, frameName, box] of cuts) {
      const source = readFramePixels(scene, "abilities", frameName)
      if (!source) {
        logger.warn(`Missing frame "${frameName}" in "abilities"`)
        return false
      }
      images.set(name, cutPixels(source, box, tones))
    }
  }
  images.set("hole", drawAncientPowerHole(images.get("crack-wide")!))
  for (const size of ["small", "big"]) {
    for (let level = 1; level <= ANCIENT_POWER_AURA_LEVELS; level++) {
      drawAncientPowerAura(images.get(size)!, level).forEach((aura, frame) =>
        images.set(`${size}-aura-${level}-${frame}`, aura)
      )
    }
  }

  let x = 0
  let y = 0
  let rowHeight = 0
  const placed = [...images].map(([name, image]) => {
    if (x + image.width > ANCIENT_POWER_SHEET_WIDTH) {
      x = 0
      y += rowHeight + 1
      rowHeight = 0
    }
    const spot = { name, image, x, y }
    x += image.width + 1
    rowHeight = Math.max(rowHeight, image.height)
    return spot
  })
  const texture = scene.textures.createCanvas(
    ANCIENT_POWER_SHEET,
    ANCIENT_POWER_SHEET_WIDTH,
    y + rowHeight
  )
  if (!texture) return false
  placed.forEach(({ name, image, x, y }) => {
    texture.getContext().putImageData(image, x, y)
    texture.add(name, 0, x, y, image.width, image.height)
  })
  texture.refresh()
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  return true
}

function addAncientPowerImage(
  scene: AbilityAnimationArgs["scene"],
  frame: string,
  { x, y }: Point,
  depth: number
) {
  const image = scene.add
    .image(x, y, ANCIENT_POWER_SHEET, frame)
    .setScale(ANCIENT_POWER_SCALE)
    .setDepth(depth)
  scene.abilitiesVfxGroup?.add(image)
  return image
}

function addAncientPowerStone(
  scene: AbilityAnimationArgs["scene"],
  size: AncientPowerStone["size"],
  { x, y }: Point
): AncientPowerStone | null {
  if (!prepareAncientPowerSheet(scene)) return null
  const aura = scene.add.image(0, 0, ANCIENT_POWER_SHEET, `${size}-aura-1-0`)
  const stone = scene.add.image(0, 0, ANCIENT_POWER_SHEET, size)
  const container = scene.add
    .container(x, y, [aura, stone])
    .setScale(ANCIENT_POWER_SCALE)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(container)
  return { size, container, aura, stone }
}

function showAncientPowerAura(
  { size, aura }: AncientPowerStone,
  level: number,
  elapsedMs: number
) {
  const frame = REDUCED_MOTION
    ? 0
    : Math.floor(elapsedMs / ANCIENT_POWER_AURA_FRAME_MS) %
      ANCIENT_POWER_AURA_FRAMES
  aura.setFrame(`${size}-aura-${level}-${frame}`)
}

// hides the part of a rising stone that is still in the ground
function buryAncientPowerStone(
  { container, aura, stone }: AncientPowerStone,
  groundY: number
) {
  const groundRow = Math.round((groundY - container.y) / ANCIENT_POWER_SCALE)
  for (const image of [aura, stone]) {
    const shownRows = Phaser.Math.Clamp(
      groundRow + Math.floor(image.height / 2),
      0,
      image.height
    )
    if (shownRows === image.height) image.setCrop()
    else image.setCrop(0, 0, image.width, shownRows)
  }
}

function playDirtSpray(
  scene: AbilityAnimationArgs["scene"],
  bottom: Point,
  depth: number,
  scale: number,
  firstFrame = 0
) {
  const spray = addAncientPowerImage(
    scene,
    ANCIENT_POWER_SPRAY_CUTS[firstFrame][0],
    bottom,
    depth
  )
    .setOrigin(0.5, 1)
    .setScale(scale)
  const frames = ANCIENT_POWER_SPRAY_CUTS.length
  scene.tweens.addCounter({
    from: firstFrame,
    to: frames,
    duration: (frames - firstFrame) * ANCIENT_POWER_SPRAY_FRAME_MS,
    onUpdate: (tween) => {
      if (!spray.active) return
      const shown = Math.min(frames - 1, Math.floor(tween.getValue() ?? 0))
      spray.setFrame(ANCIENT_POWER_SPRAY_CUTS[shown][0])
    },
    onComplete: () => spray.destroy()
  })
}

function sprayAncientPowerDirt(
  scene: AbilityAnimationArgs["scene"],
  ground: Point,
  isBig: boolean,
  depth: number
) {
  playDirtSpray(
    scene,
    { x: ground.x, y: ground.y + 8 },
    depth,
    isBig ? ANCIENT_POWER_SCALE : ANCIENT_POWER_SCALE * 0.75
  )
  ANCIENT_POWER_CLODS.forEach(([drift, height, delay, frame]) => {
    const clod = addAncientPowerImage(scene, frame, ground, depth)
    clod.setVisible(false)
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      delay,
      duration: ANCIENT_POWER_CLOD_MS,
      onUpdate: (tween) => {
        if (!clod.active) return
        const progress = tween.getValue() ?? 0
        const lift = height * 3.6 * progress * (1 - progress) + 4
        clod
          .setVisible(true)
          .setPosition(
            snapToUnitPixel(ground.x + drift * (0.4 + 0.8 * progress)),
            snapToUnitPixel(ground.y - lift)
          )
      },
      onComplete: () => clod.destroy()
    })
  })
}

function raiseAncientPowerStone(cast: AncientPowerCast, index: number) {
  const { scene, feetAtStart, stoneCount } = cast
  const isLast = index === stoneCount - 1
  const drift = rollAncientPowerDrift()
  // more stones stand further out, so they never clump together
  const orbitRadius = 64 + stoneCount * 3 + drift.radiusShift
  const startAngle =
    0.3 + ((index + drift.angleShift) / stoneCount) * Math.PI * 2
  const orbitOffset = (angle: number, sway = 0) => ({
    x: Math.cos(angle) * (orbitRadius + sway),
    y: Math.sin(angle) * (orbitRadius + sway) * ANCIENT_POWER_GROUND_SQUASH
  })
  const depthAt = (angle: number) =>
    Math.sin(angle) < 0 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY
  const buriedAt = orbitOffset(startAngle)
  const ground = {
    x: snapToUnitPixel(feetAtStart.x + buriedAt.x),
    y: snapToUnitPixel(feetAtStart.y + buriedAt.y)
  }
  const raised = addAncientPowerStone(scene, isLast ? "big" : "small", ground)
  if (!raised) return
  const { container, stone } = raised
  const depth = depthAt(startAngle)
  container.setVisible(false).setDepth(depth)
  raised.aura.setVisible(false)

  let isReleased = false
  const crumble = () => {
    if (isReleased || !container.active) return
    isReleased = true
    scene.tweens.add({
      targets: container,
      alpha: 0,
      duration: 150,
      onComplete: () => container.destroy()
    })
  }
  const queued: RaisedAncientPowerStone = {
    take: () => {
      if (isReleased || !container.active) return null
      isReleased = true
      container.setVisible(true)
      raised.aura.setVisible(true).setCrop()
      stone.setCrop()
      return raised
    }
  }
  cast.raisedStones.push(queued)
  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    const place = cast.raisedStones.indexOf(queued)
    if (place >= 0) cast.raisedStones.splice(place, 1)
  })

  const startsAt = ANCIENT_POWER_FIRST_STONE_MS + drift.pulledOutAfterMs
  const thrownAt =
    ANCIENT_POWER_CHARGE_MS + index * ANCIENT_POWER_LAUNCH_STAGGER_MS
  const lastThrownAt =
    ANCIENT_POWER_CHARGE_MS + stoneCount * ANCIENT_POWER_LAUNCH_STAGGER_MS
  // a stone the server never throws, because its caster was KO'd, crumbles
  const lifetime = lastThrownAt + ANCIENT_POWER_UNTHROWN_LINGER_MS - startsAt
  const height = stone.height * ANCIENT_POWER_SCALE
  const tipHeight = ANCIENT_POWER_TUG_LIFTS[ANCIENT_POWER_TUG_LIFTS.length - 1]
  let scar: Phaser.GameObjects.Image | null = null
  let isFree = false

  const place = (elapsed: number) => {
    const sinceFree = elapsed - ANCIENT_POWER_BREAK_FREE_MS
    if (sinceFree < 0) {
      const tug = REDUCED_MOTION
        ? 0
        : Math.min(
            ANCIENT_POWER_TUG_LIFTS.length - 1,
            Math.floor(
              (elapsed - ANCIENT_POWER_TIP_OUT_MS) / ANCIENT_POWER_TUG_STEP_MS
            )
          )
      container.setPosition(
        ground.x,
        ground.y + height / 2 - ANCIENT_POWER_TUG_LIFTS[tug]
      )
    } else {
      const risen = Math.min(1, sinceFree / drift.riseMs)
      const lift =
        tipHeight +
        (height + drift.hoverHeight - tipHeight) *
          Phaser.Math.Easing.Back.Out(risen)
      const swing = (periodMs: number) =>
        REDUCED_MOTION
          ? 0
          : Math.sin((sinceFree / periodMs) * Math.PI * 2 + drift.phase) * risen
      const bob = swing(drift.bobMs) * drift.bobPx
      const angle = REDUCED_MOTION
        ? startAngle
        : startAngle +
          sinceFree *
            drift.radiansPerMs *
            Math.min(1, sinceFree / ANCIENT_POWER_DRIFT_EASE_MS)
      const offset = orbitOffset(angle, swing(drift.swayMs) * drift.swayPx)
      // a freed stone keeps up with a caster that is moved while it charges
      const feet = cast.feetPosition()
      container
        .setPosition(
          snapToUnitPixel(
            feetAtStart.x + offset.x + (feet.x - feetAtStart.x) * risen
          ),
          snapToUnitPixel(
            feetAtStart.y +
              offset.y +
              (feet.y - feetAtStart.y) * risen +
              height / 2 -
              lift +
              bob
          )
        )
        .setDepth(depthAt(angle))
    }
    if (elapsed >= ANCIENT_POWER_AURA_START_MS) {
      const charge =
        sinceFree /
        (ANCIENT_POWER_CHARGE_MS - startsAt - ANCIENT_POWER_BREAK_FREE_MS)
      raised.aura.setVisible(true)
      showAncientPowerAura(
        raised,
        Phaser.Math.Clamp(
          Math.ceil(charge * ANCIENT_POWER_AURA_LEVELS),
          1,
          ANCIENT_POWER_AURA_LEVELS
        ),
        elapsed + drift.pulledOutAfterMs
      )
    }
    const isOut = sinceFree >= drift.riseMs
    buryAncientPowerStone(raised, isOut ? Infinity : ground.y + 2)
  }

  scene.tweens.addCounter({
    from: 0,
    to: lifetime,
    delay: startsAt,
    duration: lifetime,
    onUpdate: (tween) => {
      if (isReleased || !container.active) return
      if (cast.isCasterGone()) return crumble()
      const elapsed = tween.getValue() ?? 0
      if (!scar) {
        scar = addAncientPowerImage(
          scene,
          "crack-thin",
          ground,
          DEPTH.ABILITY_GROUND_LEVEL
        )
        fadeAncientPowerHole(
          scene,
          scar,
          thrownAt - startsAt + ANCIENT_POWER_HOLE_LINGER_MS
        )
      }
      if (elapsed >= ANCIENT_POWER_BREAK_FREE_MS && !isFree) {
        isFree = true
        scar.setFrame("hole")
        sprayAncientPowerDirt(scene, ground, isLast, depth)
      } else if (elapsed >= ANCIENT_POWER_CRACK_WIDENS_MS && !isFree) {
        scar.setFrame("crack-wide")
      }
      if (elapsed < ANCIENT_POWER_TIP_OUT_MS) return
      container.setVisible(true)
      place(elapsed)
    },
    onComplete: crumble
  })
}

function fadeAncientPowerHole(
  scene: AbilityAnimationArgs["scene"],
  hole: Phaser.GameObjects.Image,
  goneAfterMs: number
) {
  scene.tweens.add({
    targets: hole,
    alpha: 0,
    delay: goneAfterMs - ANCIENT_POWER_HOLE_FADE_MS,
    duration: ANCIENT_POWER_HOLE_FADE_MS,
    ease: "Stepped",
    easeParams: [3],
    onComplete: () => hole.destroy()
  })
}

function breakAncientPowerStone(
  scene: AbilityAnimationArgs["scene"],
  { x, y }: Point,
  isLastHit: boolean
) {
  const pieces = isLastHit
    ? ANCIENT_POWER_LAST_HIT_PIECES
    : ANCIENT_POWER_HIT_PIECES
  pieces.forEach(([spreadX, spreadY]) => {
    const piece = addAncientPowerImage(scene, "chunk", { x, y }, DEPTH.ABILITY)
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: isLastHit ? ANCIENT_POWER_LAST_HIT_MS : ANCIENT_POWER_HIT_MS,
      onUpdate: (tween) => {
        if (!piece.active) return
        const progress = tween.getValue() ?? 0
        const spread = 1 - 0.7 * (1 - progress) ** 2
        const fall = isLastHit
          ? 18 * progress ** 2 - 14 * Math.sin(progress * Math.PI)
          : 0
        piece.setPosition(
          snapToUnitPixel(x + spreadX * spread),
          snapToUnitPixel(y + spreadY * spread + fall)
        )
        if (isLastHit && progress > 0.6) piece.setFrame("crumb")
      },
      onComplete: () => piece.destroy()
    })
  })
}

function throwAncientPowerStone(
  scene: AbilityAnimationArgs["scene"],
  thrown: AncientPowerStone,
  targetPosition: () => Point
) {
  const { container, size } = thrown
  const from = { x: container.x, y: container.y }
  container.setDepth(DEPTH.ABILITY)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: ANCIENT_POWER_ROCK_FLIGHT_MS,
    onUpdate: (tween) => {
      if (!container.active) return
      const progress = tween.getValue() ?? 0
      const travelled = progress ** 2
      const to = targetPosition()
      container.setPosition(
        snapToUnitPixel(from.x + (to.x - from.x) * travelled),
        snapToUnitPixel(
          from.y +
            (to.y - from.y) * travelled -
            ANCIENT_POWER_THROW_LIFT * Math.sin(travelled * Math.PI)
        )
      )
      showAncientPowerAura(
        thrown,
        ANCIENT_POWER_AURA_LEVELS,
        progress * ANCIENT_POWER_ROCK_FLIGHT_MS
      )
    },
    onComplete: () => {
      if (!container.active) return
      const isLastHit = size === "big"
      const shatter = () => {
        if (!container.active) return
        container.destroy()
        breakAncientPowerStone(scene, targetPosition(), isLastHit)
      }
      if (!isLastHit) return shatter()
      followEveryFrame(scene, container, targetPosition)
      scene.time.delayedCall(ANCIENT_POWER_LAST_HIT_HOLD_MS, shatter)
    }
  })
}

// positions are only a fallback for messages sent without the caster id
function findAncientPowerCaster(args: AbilityAnimationArgs) {
  return (
    args.pokemonsOnBoard.find((sprite) => sprite.id === args.casterId) ??
    spriteAt(args.pokemonsOnBoard, args.positionX, args.positionY)
  )
}

function ancientPowerAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const caster = findAncientPowerCaster(args)
  const [casterStartX, casterStartY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const feetPosition = () => ({
    x: caster?.active ? caster.x : casterStartX,
    y: (caster?.active ? caster.y : casterStartY) + ANCIENT_POWER_FEET_OFFSET
  })
  const stoneCount =
    ANCIENT_POWER_ROCKS_BY_STAR[(caster?.pokemon.stars ?? 1) - 1] ??
    ANCIENT_POWER_ROCKS_BY_STAR[ANCIENT_POWER_ROCKS_BY_STAR.length - 1]
  const raisedStones = (caster && raisedAncientPowerStones.get(caster)) ?? []
  if (caster) raisedAncientPowerStones.set(caster, raisedStones)
  const cast: AncientPowerCast = {
    scene,
    feetPosition,
    feetAtStart: feetPosition(),
    // a KO'd caster fades out before it is removed, and its volley never lands
    isCasterGone: () =>
      caster !== undefined && (!caster.active || caster.alpha < 0.99),
    stoneCount,
    raisedStones
  }
  for (let index = 0; index < stoneCount; index++) {
    raiseAncientPowerStone(cast, index)
  }
}

// one stone of the volley, thrown at whoever the server aimed it at
function ancientPowerRockAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const caster = findAncientPowerCaster(args)
  const target = spriteAt(args.pokemonsOnBoard, args.targetX, args.targetY)
  const [casterStartX, casterStartY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [targetStartX, targetStartY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const raised = caster
    ? raisedAncientPowerStones.get(caster)?.shift()
    : undefined
  const stone =
    raised?.take() ??
    addAncientPowerStone(scene, "small", {
      x: caster?.active ? caster.x : casterStartX,
      y: caster?.active ? caster.y : casterStartY
    })
  if (!stone) return
  throwAncientPowerStone(scene, stone, () =>
    target?.active
      ? { x: target.x, y: target.y }
      : { x: targetStartX, y: targetStartY }
  )
}

const ROCK_SLIDE_HOP_HEIGHT = 46
const ROCK_SLIDE_FALL_HEIGHT = 220
// ground pixels per pixel of height: the stones slide in from the caster's side
const ROCK_SLIDE_TILT = 0.42
const ROCK_SLIDE_FEET_OFFSET = 6
const ROCK_SLIDE_BOUNCE_MS = 240
const ROCK_SLIDE_SKID_MS = 220
const ROCK_SLIDE_SKID_HOP_MS = 110
const ROCK_SLIDE_SKID_HOP_PX = 8
const ROCK_SLIDE_LIE_MS = 300
const ROCK_SLIDE_FADE_MS = 100
const ROCK_SLIDE_TUMBLE_MS = 55
const ROCK_SLIDE_SKID_TUMBLE_MS = 75
// [frame of the ROCK_SLIDE sprite, box of one of its stones]: tumbling poses
const ROCK_SLIDE_STONE_CUTS: [string, PixelBox][] = [
  ["ROCK_SLIDE/009.png", [37, 4, 48, 15]],
  ["ROCK_SLIDE/012.png", [36, 28, 47, 39]],
  ["ROCK_SLIDE/012.png", [34, 100, 45, 111]],
  ["ROCK_SLIDE/018.png", [35, 141, 45, 152]]
]
const ROCK_SLIDE_PEBBLE_CUTS: [string, PixelBox][] = [
  ["ROCK_SLIDE/000.png", [52, 58, 60, 67]],
  ["ROCK_SLIDE/006.png", [28, 40, 33, 50]]
]
// adds each stone of the packed ROCK_SLIDE frames as a frame of its own
function cutRockSlideFrames(
  scene: AbilityAnimationArgs["scene"],
  cuts: [string, PixelBox][]
) {
  const atlas = scene.textures.get("abilities")
  const names: string[] = []
  for (const [frameName, [left, top, right, bottom]] of cuts) {
    if (!atlas.has(frameName)) return null
    const name = `${frameName}:stone-${left}-${top}`
    if (!atlas.has(name)) {
      const frame = atlas.get(frameName)
      atlas.add(
        name,
        frame.sourceIndex,
        frame.cutX + left - frame.x,
        frame.cutY + top - frame.y,
        right - left,
        bottom - top
      )
    }
    names.push(name)
  }
  return names
}

// the last slide a unit cast: which of its stones hop on, and onto whom
type RockSlideHops = Map<number, () => Point>
const rockSlideHops = new WeakMap<PokemonSprite, RockSlideHops>()

function groundOffset(angle: number, distance: number): Point {
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance * ANCIENT_POWER_GROUND_SQUASH
  }
}

function rockSlideAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, pokemonsOnBoard } = args
  const poses = cutRockSlideFrames(scene, ROCK_SLIDE_STONE_CUTS)
  const pebblePoses = cutRockSlideFrames(scene, ROCK_SLIDE_PEBBLE_CUTS)
  if (!poses || !pebblePoses || !prepareAncientPowerSheet(scene)) return
  const caster = spriteAt(pokemonsOnBoard, args.positionX, args.positionY)
  const target = spriteAt(pokemonsOnBoard, args.targetX, args.targetY)
  const [casterX, casterY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [targetX, targetY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const hops: RockSlideHops = new Map()
  if (caster) rockSlideHops.set(caster, hops)
  const slideAngle = Math.atan2(targetY - casterY, targetX - casterX)
  const slide = groundOffset(slideAngle, ROCK_SLIDE_TILT)
  const stoneCount =
    ROCK_SLIDE_STONES_BY_STAR[(caster?.pokemon.stars ?? 1) - 1] ??
    ROCK_SLIDE_STONES_BY_STAR[ROCK_SLIDE_STONES_BY_STAR.length - 1]
  const between = Phaser.Math.FloatBetween

  const stones = Array.from({ length: stoneCount }, (_, index) => {
    const isBig = index === stoneCount - 1
    const isPebble = !isBig && index === ROCK_SLIDE_PEBBLE
    const spread = between(-0.6, 0.6)
    const groundPx = between(34, 50)
    const skidPx = between(10, 22)
    const restAlong = (angle: number) => {
      const ground = groundOffset(angle + spread, groundPx)
      return {
        x: ground.x,
        y: ground.y + ROCK_SLIDE_FEET_OFFSET,
        skid: groundOffset(angle + spread, skidPx)
      }
    }
    const hitsAt = ROCK_SLIDE_STONE_HITS_MS[index]
    const fallMs = Math.min(hitsAt, between(200, 270))
    return {
      index,
      isBig,
      isPebble,
      poses: isPebble ? pebblePoses : poses,
      firstPose: Phaser.Math.Between(0, 3),
      startsAt: hitsAt - fallMs,
      fallMs,
      hitX: between(-8, 8),
      hitY: between(-18, -4),
      bounceHeight: isBig ? between(14, 20) : between(20, 36),
      restAlong,
      // most stones carry on past the unit, one bounces back
      rest: restAlong(slideAngle + (index === 1 ? Math.PI : 0)),
      lieMs: ROCK_SLIDE_LIE_MS + between(0, 160)
    }
  })
  // the stones that land nearer to the viewer are drawn over the others
  stones.sort((a, b) => a.rest.y - b.rest.y)

  for (const stone of stones) {
    const image = scene.add
      .image(targetX, targetY, "abilities", stone.poses[0])
      .setScale(stone.isBig ? 3 : 2)
      .setDepth(DEPTH.ABILITY)
      .setVisible(false)
    scene.abilitiesVfxGroup?.add(image)
    let landing: Point = { x: targetX, y: targetY }
    let hopStart = landing
    let hasLanded = false
    let rest = stone.rest
    const lifetime =
      stone.fallMs + ROCK_SLIDE_HOP_MS + ROCK_SLIDE_BOUNCE_MS + stone.lieMs

    const showPose = (tumbles: number) =>
      image.setFrame(
        stone.poses[(stone.firstPose + tumbles) % stone.poses.length]
      )
    const fall = (elapsed: number) => {
      if (target?.active) landing = { x: target.x, y: target.y }
      hopStart = landing
      const height =
        ROCK_SLIDE_FALL_HEIGHT * (1 - (elapsed / stone.fallMs) ** 1.6)
      showPose(Math.floor(elapsed / ROCK_SLIDE_TUMBLE_MS)).setPosition(
        snapToUnitPixel(landing.x + stone.hitX - height * slide.x),
        snapToUnitPixel(landing.y + stone.hitY - height * slide.y - height)
      )
    }
    const hopOnto = (enemy: Point, elapsed: number) => {
      landing = enemy
      rest = stone.restAlong(
        Math.atan2(enemy.y - hopStart.y, enemy.x - hopStart.x)
      )
      const progress = elapsed / ROCK_SLIDE_HOP_MS
      const arc = 4 * progress * (1 - progress) * ROCK_SLIDE_HOP_HEIGHT
      showPose(Math.floor(elapsed / ROCK_SLIDE_TUMBLE_MS)).setPosition(
        snapToUnitPixel(
          Phaser.Math.Linear(hopStart.x, enemy.x, progress) + stone.hitX
        ),
        snapToUnitPixel(
          Phaser.Math.Linear(hopStart.y, enemy.y, progress) + stone.hitY - arc
        )
      )
    }
    const bounce = (elapsed: number) => {
      const progress = elapsed / ROCK_SLIDE_BOUNCE_MS
      const arc = 4 * progress * (1 - progress) * stone.bounceHeight
      showPose(Math.floor(elapsed / ROCK_SLIDE_TUMBLE_MS)).setPosition(
        snapToUnitPixel(
          landing.x + Phaser.Math.Linear(stone.hitX, rest.x, progress)
        ),
        snapToUnitPixel(
          landing.y + Phaser.Math.Linear(stone.hitY, rest.y, progress) - arc
        )
      )
    }
    const skid = (elapsed: number) => {
      const progress = REDUCED_MOTION
        ? 1
        : Math.min(1, elapsed / ROCK_SLIDE_SKID_MS)
      const slid = Phaser.Math.Easing.Quadratic.Out(progress)
      const hop = REDUCED_MOTION
        ? 0
        : Math.sin(Math.min(1, elapsed / ROCK_SLIDE_SKID_HOP_MS) * Math.PI) *
          ROCK_SLIDE_SKID_HOP_PX
      showPose(
        Math.floor((progress * ROCK_SLIDE_SKID_MS) / ROCK_SLIDE_SKID_TUMBLE_MS)
      )
        .setPosition(
          snapToUnitPixel(landing.x + rest.x + rest.skid.x * slid),
          snapToUnitPixel(landing.y + rest.y + rest.skid.y * slid - hop)
        )
        .setAlpha(elapsed > stone.lieMs - ROCK_SLIDE_FADE_MS ? 0.5 : 1)
    }

    scene.tweens.addCounter({
      from: 0,
      to: lifetime,
      delay: stone.startsAt,
      duration: lifetime,
      onUpdate: (tween) => {
        if (!image.active) return
        const elapsed = tween.getValue() ?? 0
        const hopsOnto = hops.get(stone.index)
        const sinceHit = elapsed - stone.fallMs
        const sinceLastHit = sinceHit - (hopsOnto ? ROCK_SLIDE_HOP_MS : 0)
        const sinceGround = sinceLastHit - ROCK_SLIDE_BOUNCE_MS
        image.setVisible(sinceGround >= 0 || !REDUCED_MOTION)
        if (sinceHit < 0) return fall(elapsed)
        if (hopsOnto && sinceLastHit < 0) return hopOnto(hopsOnto(), sinceHit)
        if (sinceGround < 0) return bounce(sinceLastHit)
        if (sinceGround >= stone.lieMs) return image.destroy()
        skid(sinceGround)
        if (hasLanded) return
        hasLanded = true
        const groundDepth =
          rest.y < 0 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY
        image.setDepth(groundDepth)
        if (stone.isPebble || REDUCED_MOTION) return
        playDirtSpray(
          scene,
          {
            x: snapToUnitPixel(landing.x + rest.x + rest.skid.x * 0.3),
            y: snapToUnitPixel(landing.y + rest.y + 18)
          },
          groundDepth,
          stone.isBig ? 1.5 : 1,
          stone.isBig ? 1 : 3
        )
      },
      onComplete: () => image.destroy()
    })
  }
}

// sent right after the cast, once for each stone that goes on to a neighbour
function rockSlideHopAnimation(args: AbilityAnimationArgs) {
  const caster = findAncientPowerCaster(args)
  const hops = caster && rockSlideHops.get(caster)
  const stone = args.data?.stone
  if (!hops || stone === undefined) return
  const struck = spriteAt(args.pokemonsOnBoard, args.targetX, args.targetY)
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  hops.set(stone, () =>
    struck?.active ? { x: struck.x, y: struck.y } : { x, y }
  )
}

const RAZOR_LEAF_FRAMES = 8
const RAZOR_LEAF_SCALE = 2
const RAZOR_LEAF_STAGGER_MS = 48
const RAZOR_LEAF_FIRST_CELL = 0.2
const RAZOR_LEAF_SPREAD_CELLS = 0.7
const RAZOR_LEAF_FADE_MS = 60

function razorLeafAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, positionX, positionY, targetX, targetY, data } = args
  const atlas = scene.textures.get("abilities")
  if (!atlas.has("RAZOR_LEAF/000.png")) return
  const aimX = data?.aimX ?? Math.sign(targetX - positionX)
  const aimY = data?.aimY ?? Math.sign(targetY - positionY)
  const cellsPerAim = Math.max(Math.abs(aimX), Math.abs(aimY))
  if (cellsPerAim === 0) return
  const stepX = aimX / cellsPerAim
  const stepY = aimY / cellsPerAim

  const isOnBoard = (cells: number) => {
    const x = positionX + stepX * cells
    const y = positionY + stepY * cells
    return x >= 0 && x < BOARD_WIDTH && y >= 0 && y < BOARD_HEIGHT
  }
  let cellsToEdge = 1
  while (isOnBoard(cellsToEdge + 1)) cellsToEdge++
  const flightCells = cellsToEdge + 0.8

  const [startX, startY] = transformEntityCoordinates(
    positionX,
    positionY,
    flip
  )
  const [nextX, nextY] = transformEntityCoordinates(
    positionX + stepX,
    positionY + stepY,
    flip
  )
  const cellX = nextX - startX
  const cellY = nextY - startY
  const cellLength = Math.hypot(cellX, cellY)
  const sideX = -cellY / cellLength
  const sideY = cellX / cellLength

  const caster = spriteAt(args.pokemonsOnBoard, positionX, positionY)
  const fullCount =
    RAZOR_LEAF_BLADES_BY_STAR[(caster?.pokemon.stars ?? 1) - 1] ??
    RAZOR_LEAF_BLADES_BY_STAR[RAZOR_LEAF_BLADES_BY_STAR.length - 1]
  const bladeCount = REDUCED_MOTION ? Math.ceil(fullCount / 2) : fullCount
  const between = Phaser.Math.FloatBetween
  // evenly spread lanes in a random order, so no two blades share one
  const lanes = Phaser.Utils.Array.Shuffle(
    range(0, bladeCount - 1).map(
      (lane) => (lane + between(0.2, 0.8)) / bladeCount - 0.5
    )
  )

  lanes.forEach((lane, index) => {
    // the first blade is the one the hits are timed on
    const isFirst = index === 0
    const side = lane * RAZOR_LEAF_SPREAD_CELLS * CELL_WIDTH
    const launchesAt = isFirst
      ? RAZOR_LEAF_WINDUP_MS
      : RAZOR_LEAF_WINDUP_MS + index * RAZOR_LEAF_STAGGER_MS + between(-15, 15)
    const msPerCell =
      RAZOR_LEAF_FLIGHT_MS_PER_CELL * (isFirst ? 1 : between(0.95, 1.2))
    const wobblePx = REDUCED_MOTION ? 0 : between(3, 9)
    const wobblePerCell = between(4, 7)
    const spinMs = between(38, 60)
    const firstFrame = Phaser.Math.Between(0, RAZOR_LEAF_FRAMES - 1)
    const startsAtMs = RAZOR_LEAF_FIRST_CELL * msPerCell
    const endsAtMs = flightCells * msPerCell

    const blade = scene.add
      .image(startX, startY, "abilities", "RAZOR_LEAF/000.png")
      .setScale(RAZOR_LEAF_SCALE)
      .setDepth(DEPTH.ABILITY)
      .setVisible(false)
    scene.abilitiesVfxGroup?.add(blade)
    scene.tweens.addCounter({
      from: startsAtMs,
      to: endsAtMs,
      delay: launchesAt + startsAtMs,
      duration: endsAtMs - startsAtMs,
      onUpdate: (tween) => {
        if (!blade.active) return
        const elapsed = tween.getValue() ?? 0
        const cells = elapsed / msPerCell
        const spread = Math.min(1, cells / 0.7)
        const offset =
          (side + Math.sin(cells * wobblePerCell) * wobblePx) * spread
        const spins = REDUCED_MOTION ? 0 : Math.floor(elapsed / spinMs)
        const frame = (firstFrame + spins) % RAZOR_LEAF_FRAMES
        blade
          .setVisible(true)
          .setFrame(`RAZOR_LEAF/00${frame}.png`)
          .setPosition(
            snapToUnitPixel(startX + cellX * cells + sideX * offset),
            snapToUnitPixel(startY + cellY * cells + sideY * offset)
          )
          .setAlpha(elapsed > endsAtMs - RAZOR_LEAF_FADE_MS ? 0.5 : 1)
      },
      onComplete: () => blade.destroy()
    })
  })
}

const NUZZLE_TOUCH_DISTANCE = 46
const NUZZLE_HOP_ANIMATION_MS = 667
const NUZZLE_ARC_HEIGHT = 14
const NUZZLE_DASH_MS = NUZZLE_CONTACT_MS - NUZZLE_WINDUP_MS
const NUZZLE_IMPACT_MS = 30
const NUZZLE_RETURN_MS = 150
const NUZZLE_RETURN_ARC_HEIGHT = 8
const NUZZLE_JUMP_PAST_MS = 220
const NUZZLE_JUMP_PAST_ARC_HEIGHT = 40
const NUZZLE_KNOCK_PX = 12
const NUZZLE_KNOCK_MS = 50
const NUZZLE_KNOCK_RETURN_MS = 130
// the brightest poses of Shock, for one short burst on impact
const NUZZLE_SHOCK_POSES = [3, 4, 6]
const NUZZLE_SHOCK_POSE_MS = 40
const NUZZLE_SHOCK_MS = NUZZLE_SHOCK_POSES.length * NUZZLE_SHOCK_POSE_MS

function turnToward(
  unit: PokemonSprite,
  from: Point,
  to: Point,
  flip: boolean
) {
  if (from.x === to.x && from.y === to.y) return
  const eighthTurns = Math.round(
    Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)
  )
  const drawnOrientation = OrientationArray[(10 - eighthTurns) % 8]
  unit.orientation = flip ? OrientationFlip[drawnOrientation] : drawnOrientation
}

function nuzzleAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, data } = args
  const caster = findAncientPowerCaster(args)
  if (!caster || caster.isDashing) return
  const target = spriteAt(args.pokemonsOnBoard, args.targetX, args.targetY)
  const cellPosition = (x: number, y: number): Point => {
    const [worldX, worldY] = transformEntityCoordinates(x, y, flip)
    return { x: worldX, y: worldY }
  }
  const targetCell = cellPosition(args.targetX, args.targetY)
  const landing = cellPosition(
    data?.destinationX ?? args.positionX,
    data?.destinationY ?? args.positionY
  )
  const start = { x: caster.x, y: caster.y }
  const approach = Math.atan2(targetCell.y - start.y, targetCell.x - start.x)
  const toward = { x: Math.cos(approach), y: Math.sin(approach) }
  // it often lands behind the target: it hits from the front, then jumps past
  const landsBehind =
    (landing.x - targetCell.x) * toward.x +
      (landing.y - targetCell.y) * toward.y >
    0
  const returnMs = landsBehind ? NUZZLE_JUMP_PAST_MS : NUZZLE_RETURN_MS
  const returnArcHeight = landsBehind
    ? NUZZLE_JUMP_PAST_ARC_HEIGHT
    : NUZZLE_RETURN_ARC_HEIGHT

  const { sprite } = caster
  const restingY = bouncesInProgress.get(sprite)?.restingY ?? sprite.y
  const struckSprite =
    target && !REDUCED_MOTION && !bouncesInProgress.has(target.sprite)
      ? target.sprite
      : null
  const struckAt = struckSprite && { x: struckSprite.x, y: struckSprite.y }

  const touchingPoint = (): Point => {
    const at = target?.active ? target : targetCell
    return {
      x: at.x - toward.x * NUZZLE_TOUCH_DISTANCE,
      y: at.y - toward.y * NUZZLE_TOUCH_DISTANCE
    }
  }
  const moveBetween = (from: Point, to: Point, progress: number) =>
    caster.setPosition(
      snapToUnitPixel(Phaser.Math.Linear(from.x, to.x, progress)),
      snapToUnitPixel(Phaser.Math.Linear(from.y, to.y, progress))
    )
  const playLocked = (animation: AnimationType, timeScale = 1) => {
    caster.animationLocked = false
    scene.animationManager?.play(caster, animation, {
      flip,
      lock: true,
      repeat: 0,
      timeScale
    })
  }
  const feetInFrame = ({ y, height }: Phaser.Textures.Frame) => y + height
  // Hop's frames jump high on their own: that height is taken out of them, and
  // only the soft arc is left
  const liftSprite = (progress: number, arcHeight: number) => {
    const pose = sprite.anims.currentAnim
    const drawnHeight = pose?.key.includes(`/${AnimationType.Hop}/`)
      ? (feetInFrame(pose.frames[0].frame) - feetInFrame(sprite.frame)) *
        sprite.scaleY
      : 0
    const arc = Math.sin(progress * Math.PI) * arcHeight
    sprite.setY(restingY + drawnHeight - snapToUnitPixel(arc))
  }
  const showShock = (sinceHit: number) => {
    const { anims } = sprite
    if (!anims.currentAnim?.key.includes(`/${AnimationType.Shock}/`)) return
    const pose =
      NUZZLE_SHOCK_POSES[Math.floor(sinceHit / NUZZLE_SHOCK_POSE_MS)]
    const frame = anims.currentAnim.frames[pose]
    if (!frame) return
    anims.pause()
    anims.setCurrentFrame(frame)
  }
  const knockTarget = (sinceHit: number) => {
    if (!struckSprite?.active || !struckAt) return
    const pushed =
      sinceHit < NUZZLE_KNOCK_MS
        ? Phaser.Math.Easing.Quadratic.Out(sinceHit / NUZZLE_KNOCK_MS)
        : 1 - Math.min(1, (sinceHit - NUZZLE_KNOCK_MS) / NUZZLE_KNOCK_RETURN_MS)
    struckSprite.setPosition(
      struckAt.x + snapToUnitPixel(toward.x * pushed * NUZZLE_KNOCK_PX),
      struckAt.y + snapToUnitPixel(toward.y * pushed * NUZZLE_KNOCK_PX)
    )
  }
  const endDash = () => {
    caster.isDashing = false
    if (sprite.active) sprite.setY(restingY)
    if (struckSprite?.active && struckAt) {
      struckSprite.setPosition(struckAt.x, struckAt.y)
    }
  }

  caster.isDashing = true
  caster.moveManager.stop()
  let hasLeapt = false
  let hasHit = false
  let hasShocked = false
  let contact = start
  const lifetime = NUZZLE_CONTACT_MS + NUZZLE_IMPACT_MS + returnMs
  const tween = scene.tweens.addCounter({
    from: 0,
    to: lifetime,
    duration: lifetime,
    onUpdate: () => {
      if (!caster.active) return tween.stop()
      const elapsed = tween.getValue() ?? 0
      if (elapsed < NUZZLE_WINDUP_MS) return
      if (!hasLeapt) {
        hasLeapt = true
        turnToward(caster, start, targetCell, flip)
        playLocked(AnimationType.Hop, NUZZLE_HOP_ANIMATION_MS / NUZZLE_DASH_MS)
      }
      const sinceHit = elapsed - NUZZLE_CONTACT_MS
      if (sinceHit < 0) {
        const progress = 1 + sinceHit / NUZZLE_DASH_MS
        moveBetween(start, touchingPoint(), progress ** 2.2)
        liftSprite(progress, NUZZLE_ARC_HEIGHT)
        return
      }
      if (!hasHit) {
        hasHit = true
        contact = touchingPoint()
        moveBetween(contact, contact, 1)
        playLocked(
          PokemonAnimations[PkmByIndex[caster.pokemon.index]]?.ability ??
            AnimationType.Shock
        )
      }
      if (sinceHit < NUZZLE_SHOCK_MS) {
        showShock(sinceHit)
      } else if (!hasShocked) {
        hasShocked = true
        playLocked(AnimationType.Hop, NUZZLE_HOP_ANIMATION_MS / returnMs)
      }
      knockTarget(sinceHit)
      const progress = Math.max(0, sinceHit - NUZZLE_IMPACT_MS) / returnMs
      moveBetween(
        contact,
        cellPosition(caster.positionX, caster.positionY),
        // at an even speed the jump is high up as it crosses the target
        landsBehind ? progress : Phaser.Math.Easing.Quadratic.Out(progress)
      )
      liftSprite(progress, returnArcHeight)
    },
    onStop: endDash,
    onComplete: () => {
      endDash()
      if (!caster.active) return
      const cell = cellPosition(caster.positionX, caster.positionY)
      caster.setPosition(cell.x, cell.y)
      turnToward(caster, cell, targetCell, flip)
      caster.animationLocked = false
      scene.animationManager?.animatePokemon(
        caster,
        caster.pokemon.action,
        flip
      )
    }
  })
}

const TELEPORT_ARRIVAL_MS = 1000

// the cast is sent just before the new cell: without this, units that teleport
// through the Prismatic Spoon Wish would walk there
function snapToTeleportDestination(args: AbilityAnimationArgs) {
  const caster = findAncientPowerCaster(args)
  if (!caster || caster.pokemon.skill === Ability.TELEPORT) return
  caster.isTeleporting = true
  args.scene.time.delayedCall(TELEPORT_ARRIVAL_MS, () => {
    caster.isTeleporting = false
  })
}

const AGILITY_STOPS = [
  { arrivesAt: 160, x: -20, y: -4 },
  { arrivesAt: 400, x: 20, y: 4 }
]
const AGILITY_STOP_JITTER_PX = 2
const AGILITY_DART_MS = 160
const AGILITY_DURATION_MS = 620
const AGILITY_COPY_ALPHAS = [0.8, 0.65, 0.4]
const AGILITY_COPY_STEP_MS = 80
const AGILITY_STANDING_POSE = 0
const AGILITY_RUNNING_POSE = 2
const dartingUnits = new WeakSet<PokemonSprite>()

function leaveAgilityCopy(
  scene: AbilityAnimationArgs["scene"],
  caster: PokemonSprite,
  offset: Point
) {
  const { sprite } = caster
  const copy = scene.add
    .sprite(
      caster.x + sprite.x + offset.x,
      caster.y + sprite.y + offset.y,
      sprite.texture.key,
      sprite.frame.name
    )
    .setOrigin(sprite.originX, sprite.originY)
    .setScale(sprite.scaleX * caster.scaleX, sprite.scaleY * caster.scaleY)
    .setFlip(sprite.flipX, sprite.flipY)
    .setAlpha(AGILITY_COPY_ALPHAS[0])
    .setDepth(caster.depth - 0.1)
  scene.abilitiesVfxGroup?.add(copy)
  const lifetime = AGILITY_COPY_ALPHAS.length * AGILITY_COPY_STEP_MS
  const fade = scene.tweens.addCounter({
    from: 0,
    to: lifetime,
    duration: lifetime,
    onUpdate: () => {
      if (!copy.active) return fade.stop()
      const step = Math.floor((fade.getValue() ?? 0) / AGILITY_COPY_STEP_MS)
      copy.setAlpha(AGILITY_COPY_ALPHAS[step] ?? 0)
    },
    onComplete: () => copy.destroy()
  })
}

function agilityAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const caster = findAncientPowerCaster(args)
  if (!caster || dartingUnits.has(caster)) return
  const { sprite, shadow } = caster
  if (bouncesInProgress.has(sprite)) return

  const sideways = Math.random() < 0.5 ? 1 : -1
  const jitter = () =>
    Phaser.Math.Between(-AGILITY_STOP_JITTER_PX, AGILITY_STOP_JITTER_PX)
  const stops = AGILITY_STOPS.map(({ arrivesAt, x, y }) => ({
    arrivesAt,
    x: snapToUnitPixel(x * sideways + jitter()),
    y: snapToUnitPixel(y + jitter())
  }))
  if (REDUCED_MOTION) return leaveAgilityCopy(scene, caster, stops[0])

  const home = { arrivesAt: 0, x: 0, y: 0 }
  const path = [home, ...stops, { ...home, arrivesAt: AGILITY_DURATION_MS }]
  const spriteAtRest = { x: sprite.x, y: sprite.y }
  const shadowAtRest = shadow && { x: shadow.x, y: shadow.y }
  // only the drawn unit darts: its container, with the life bar, stays on the
  // cell and keeps following the fight
  const drawAt = ({ x, y }: Point) => {
    if (sprite.active) {
      sprite.setPosition(spriteAtRest.x + x, spriteAtRest.y + y)
    }
    if (shadow?.active && shadowAtRest) {
      shadow.setPosition(shadowAtRest.x + x, shadowAtRest.y + y)
    }
  }
  const isPosing = () =>
    sprite.anims?.currentAnim?.key.includes(`/${AnimationType.Walk}/`) ?? false
  const showPose = (pose: number) => {
    if (!isPosing()) return
    for (const { anims } of shadow ? [sprite, shadow] : [sprite]) {
      const frame = anims.currentAnim?.frames[pose]
      if (!frame) continue
      anims.pause()
      anims.setCurrentFrame(frame)
    }
  }
  const endDarts = () => {
    dartingUnits.delete(caster)
    drawAt(home)
  }

  dartingUnits.add(caster)
  caster.animationLocked = false
  scene.animationManager?.play(caster, AnimationType.Walk, {
    flip,
    lock: true,
    repeat: 0
  })
  let stopsLeft = 0
  const tween = scene.tweens.addCounter({
    from: 0,
    to: AGILITY_DURATION_MS,
    duration: AGILITY_DURATION_MS,
    onUpdate: () => {
      if (!caster.active || caster.pokemon.hp <= 0) return tween.stop()
      const elapsed = tween.getValue() ?? 0
      const next = path.findIndex(({ arrivesAt }) => arrivesAt > elapsed)
      if (next < 1) return
      const from = path[next - 1]
      const to = path[next]
      const sinceLeaving = 1 - (to.arrivesAt - elapsed) / AGILITY_DART_MS
      if (sinceLeaving < 0) {
        drawAt(from)
        showPose(AGILITY_STANDING_POSE)
        return
      }
      const dart = Phaser.Math.Easing.Sine.InOut(sinceLeaving)
      showPose(AGILITY_RUNNING_POSE)
      if (stopsLeft < next - 1) {
        stopsLeft = next - 1
        drawAt(home)
        leaveAgilityCopy(scene, caster, from)
      }
      drawAt({
        x: snapToUnitPixel(Phaser.Math.Linear(from.x, to.x, dart)),
        y: snapToUnitPixel(Phaser.Math.Linear(from.y, to.y, dart))
      })
    },
    onStop: endDarts,
    onComplete: () => {
      endDarts()
      if (!caster.active || !isPosing()) return
      caster.animationLocked = false
      scene.animationManager?.animatePokemon(
        caster,
        caster.pokemon.action,
        flip
      )
    }
  })
}

const PECK_FLIGHT_MS = 460
const PECK_WAIT_FOR_SPEAROW_MS = 600
const PECK_START_X = 190
const PECK_START_Y = 84
const PECK_ARC_HEIGHT = 30
const PECK_FLAP_MS = 80
const PECK_SHADOW_SCALES = [0.4, 0.7, 1]

function peckAnimation(args: AbilityAnimationArgs) {
  if (REDUCED_MOTION) return
  const { scene, flip, targetX, targetY } = args
  // the Spearow reaches the client a moment after the cast that calls it
  const findSpearow = () =>
    spriteAt(
      "battle" in scene && scene.battle
        ? [...scene.battle.pokemonSprites.values()]
        : args.pokemonsOnBoard,
      targetX,
      targetY
    )
  const askedAt = scene.time.now
  const lookForSpearow = () => {
    const spearow = findSpearow()
    if (spearow || scene.time.now - askedAt > PECK_WAIT_FOR_SPEAROW_MS) {
      scene.events.off(Phaser.Scenes.Events.UPDATE, lookForSpearow)
    }
    if (spearow?.pokemon.index === PkmIndex[Pkm.SPEAROW]) {
      flySpearowIn(scene, spearow, flip)
    }
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, lookForSpearow)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, lookForSpearow)
  )
}

function flySpearowIn(
  scene: AbilityAnimationArgs["scene"],
  spearow: PokemonSprite,
  flip: boolean
) {
  const { sprite, shadow, lifebar } = spearow
  const [leftEdge] = transformEntityCoordinates(0, 0, flip)
  const [rightEdge] = transformEntityCoordinates(BOARD_WIDTH - 1, 0, flip)
  const isRedTeam =
    "team" in spearow.pokemon && spearow.pokemon.team === Team.RED_TEAM
  const start = {
    x: spearow.x < (leftEdge + rightEdge) / 2 ? -PECK_START_X : PECK_START_X,
    y: isRedTeam === flip ? PECK_START_Y : -PECK_START_Y
  }
  const spriteAtRest = { x: sprite.x, y: sprite.y }
  const shadowScale = shadow?.scale ?? 1
  const isFlapping = () =>
    sprite.anims?.currentAnim?.key.includes(`/${AnimationType.Shoot}/`) ?? false
  const flap = (elapsed: number) => {
    if (!isFlapping()) {
      spearow.animationLocked = false
      scene.animationManager?.play(spearow, AnimationType.Shoot, {
        flip,
        lock: true,
        repeat: 0
      })
    }
    // its sprite sheet can still be loading
    sprite.setVisible(isFlapping())
    if (!isFlapping()) return
    const pose = Math.floor(elapsed / PECK_FLAP_MS) % 2
    const frame = sprite.anims.currentAnim?.frames[pose]
    if (!frame) return
    sprite.anims.pause()
    sprite.anims.setCurrentFrame(frame)
  }
  const land = () => {
    lifebar?.setVisible(true)
    if (sprite.active) {
      sprite.setPosition(spriteAtRest.x, spriteAtRest.y).setVisible(true)
    }
    if (shadow?.active) shadow.setScale(shadowScale)
  }

  turnToward(spearow, start, { x: 0, y: 0 }, flip)
  lifebar?.setVisible(false)
  const drawAt = (elapsed: number) => {
    const progress = elapsed / PECK_FLIGHT_MS
    const remaining = (1 - progress) ** 1.7
    const arc = Math.sin(progress * Math.PI) * PECK_ARC_HEIGHT
    sprite.setPosition(
      spriteAtRest.x + snapToUnitPixel(start.x * remaining),
      spriteAtRest.y + snapToUnitPixel(start.y * remaining ** 2 - arc)
    )
    const step = Math.floor(progress * PECK_SHADOW_SCALES.length)
    shadow?.setScale(shadowScale * (PECK_SHADOW_SCALES[step] ?? 1))
    flap(elapsed)
  }
  drawAt(0)
  const tween = scene.tweens.addCounter({
    from: 0,
    to: PECK_FLIGHT_MS,
    duration: PECK_FLIGHT_MS,
    onUpdate: () => {
      if (!spearow.active || spearow.pokemon.hp <= 0) return tween.stop()
      drawAt(tween.getValue() ?? 0)
    },
    onStop: land,
    onComplete: () => {
      land()
      if (!spearow.active) return
      if ("orientation" in spearow.pokemon) {
        spearow.orientation = spearow.pokemon.orientation
      }
      spearow.animationLocked = false
      scene.animationManager?.animatePokemon(
        spearow,
        spearow.pokemon.action,
        flip
      )
    }
  })
}

// Smoliv's cast shakes its head: it bows and stays there instead
const TERRAIN_PULSE_POSES: { [index: string]: number } = {
  [PkmIndex[Pkm.SMOLIV]]: 2
}
const TERRAIN_PULSE_POSE = 4

function terrainFieldsOf(pokemonSprite: PokemonSprite) {
  return [
    pokemonSprite.fairyField,
    pokemonSprite.electricField,
    pokemonSprite.grassField,
    pokemonSprite.psychicField
  ].filter((field) => field !== undefined)
}

// a long breath in, a short hold, then the terrains sweep out all at once
function terrainPulseAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const caster = findAncientPowerCaster(args)
  if (!caster) return
  const ownFields = terrainFieldsOf(caster)
  if (!REDUCED_MOTION) ownFields.forEach((field) => field.close())
  const energy = gatherTerrainEnergy(caster, ownFields[0]?.kind ?? "grass")

  const pose =
    PokemonAnimations[PkmByIndex[caster.pokemon.index]]?.ability ??
    AnimationType.Charge
  const isPosing = () =>
    caster.sprite.anims?.currentAnim?.key.includes(`/${pose}/`) ?? false
  caster.animationLocked = false
  scene.animationManager?.play(caster, pose, { flip, lock: true, repeat: 0 })
  if (isPosing()) {
    const { anims } = caster.sprite
    const frames = anims.currentAnim?.frames ?? []
    const frame =
      frames[TERRAIN_PULSE_POSES[caster.pokemon.index] ?? TERRAIN_PULSE_POSE] ??
      frames[frames.length - 1]
    anims.pause()
    if (frame) anims.setCurrentFrame(frame)
  }

  const breatheOut = () => {
    energy?.clear()
    ownFields.forEach((field) => field.open())
  }
  const breath = scene.tweens.addCounter({
    from: 0,
    to: TERRAIN_PULSE_BREATH_OUT_MS,
    duration: TERRAIN_PULSE_BREATH_OUT_MS,
    onUpdate: () => {
      if (!caster.active || caster.pokemon.hp <= 0) return breath.stop()
      energy?.drawAt(breath.getValue() ?? 0)
    },
    onStop: breatheOut,
    onComplete: () => {
      breatheOut()
      args.pokemonsOnBoard
        .filter(
          (ally) =>
            ally !== caster &&
            ally.active &&
            "team" in ally.pokemon &&
            "team" in caster.pokemon &&
            ally.pokemon.team === caster.pokemon.team
        )
        .flatMap(terrainFieldsOf)
        .forEach((field) => field.swell())
      if (!caster.active || !isPosing()) return
      caster.animationLocked = false
      scene.animationManager?.animatePokemon(
        caster,
        caster.pokemon.action,
        flip
      )
    }
  })
}

const HEAVY_SLAM_LEAP_MS = 60
const HEAVY_SLAM_PEAK_MS = 220
const HEAVY_SLAM_DROP_MS = 490
const HEAVY_SLAM_FREEZE_MS = 90
const HEAVY_SLAM_WAVES_MS = HEAVY_SLAM_LANDING_MS + HEAVY_SLAM_FREEZE_MS
const HEAVY_SLAM_SQUASH_END_MS = HEAVY_SLAM_WAVES_MS + 60
const HEAVY_SLAM_STAND_UP_MS = HEAVY_SLAM_LANDING_MS + 340
const HEAVY_SLAM_LEAP_HEIGHT = 100
const HEAVY_SLAM_HANG_SINK = 16
const HEAVY_SLAM_SQUASH = { x: 1.14, y: 0.82 }
const HEAVY_SLAM_FEET_OFFSET = 18
const HEAVY_SLAM_WAVE_FRAME_MS = 34
const HEAVY_SLAM_KNOCK_UP_HEIGHT = 46
const HEAVY_SLAM_KNOCK_UP_MS = 170
const HEAVY_SLAM_SECOND_WAVE_MS = 150
// when each frame of the Hop animation starts
const HEAVY_SLAM_HOP_FRAMES_MS = [0, 60, 80, 100, 130, 170, 350, 500, 525, 560]
// the rocks that burst out around the caster, from its feet
const HEAVY_SLAM_CLOSE_ERUPTIONS = [
  { x: -44, y: 38, delay: 0 },
  { x: -50, y: -8, delay: 20 },
  { x: 46, y: 42, delay: 35 },
  { x: 52, y: -4, delay: 45 },
  { x: 4, y: -22, delay: 70 },
  { x: 0, y: 54, delay: 85 }
]

// shoots up, hangs while sinking a little, then drops all at once
function heavySlamHeight(elapsed: number) {
  if (elapsed < HEAVY_SLAM_LEAP_MS || elapsed >= HEAVY_SLAM_LANDING_MS) return 0
  if (elapsed < HEAVY_SLAM_PEAK_MS) {
    const left =
      (HEAVY_SLAM_PEAK_MS - elapsed) / (HEAVY_SLAM_PEAK_MS - HEAVY_SLAM_LEAP_MS)
    return HEAVY_SLAM_LEAP_HEIGHT * (1 - left ** 3)
  }
  const hung = Math.min(
    1,
    (elapsed - HEAVY_SLAM_PEAK_MS) / (HEAVY_SLAM_DROP_MS - HEAVY_SLAM_PEAK_MS)
  )
  const dropped = Math.max(
    0,
    (elapsed - HEAVY_SLAM_DROP_MS) /
      (HEAVY_SLAM_LANDING_MS - HEAVY_SLAM_DROP_MS)
  )
  const hangHeight = HEAVY_SLAM_LEAP_HEIGHT - HEAVY_SLAM_HANG_SINK * hung ** 2
  return hangHeight * (1 - dropped ** 2)
}

// moves the unit's own sprite, and holds its Hop pose in time with the leap
function playHeavySlamLeap(
  scene: AbilityAnimationArgs["scene"],
  { sprite }: PokemonSprite
) {
  bouncesInProgress.get(sprite)?.tween.stop()
  const restingY = bouncesInProgress.get(sprite)?.restingY ?? sprite.y
  bouncesInProgress.delete(sprite)
  const { scaleX, scaleY } = sprite
  const hopFrames = () => {
    const pose = sprite.anims.currentAnim
    return pose?.key.includes(`/${AnimationType.Hop}/`) ? pose.frames : null
  }
  const standUp = () => {
    bouncesInProgress.delete(sprite)
    if (!sprite.active) return
    sprite.setScale(scaleX, scaleY).setY(restingY)
    if (hopFrames()) sprite.anims.resume()
  }
  const tween = scene.tweens.addCounter({
    from: 0,
    to: HEAVY_SLAM_STAND_UP_MS,
    duration: HEAVY_SLAM_STAND_UP_MS,
    onUpdate: (tween) => {
      if (!sprite.active) return
      const elapsed = tween.getValue() ?? 0
      const frames = hopFrames()
      if (frames) {
        const shown = HEAVY_SLAM_HOP_FRAMES_MS.filter((ms) => ms <= elapsed)
        sprite.anims.pause()
        sprite.anims.setCurrentFrame(
          frames[Math.min(shown.length, frames.length) - 1]
        )
      }
      if (REDUCED_MOTION) return
      const isSquashed =
        elapsed >= HEAVY_SLAM_LANDING_MS && elapsed < HEAVY_SLAM_SQUASH_END_MS
      const squash = isSquashed ? HEAVY_SLAM_SQUASH : { x: 1, y: 1 }
      sprite
        .setScale(scaleX * squash.x, scaleY * squash.y)
        .setY(
          restingY -
            snapToUnitPixel(heavySlamHeight(elapsed)) +
            HEAVY_SLAM_FEET_OFFSET * (1 - squash.y)
        )
    },
    onStop: standUp,
    onComplete: standUp
  })
  bouncesInProgress.set(sprite, { tween, restingY })
}

function heavySlamEruption(
  scene: AbilityAnimationArgs["scene"],
  feet: Point,
  scale: number,
  depth: number
) {
  addAbilitySprite(scene, Ability.ROCK_SMASH, 0, [feet.x, feet.y], {
    origin: [0.5, 1],
    scale,
    depth
  })
}

function heavySlamWave(
  scene: AbilityAnimationArgs["scene"],
  center: Point,
  scale: number
) {
  addAbilitySprite(scene, Ability.HEAVY_SLAM, 0, [center.x, center.y], {
    scale,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { frameRate: 1000 / HEAVY_SLAM_WAVE_FRAME_MS }
  })
}

function heavySlamAnimation(args: AbilityAnimationArgs) {
  const { scene, pokemonsOnBoard } = args
  const caster = findAncientPowerCaster(args)
  if (!caster || !prepareAncientPowerSheet(scene)) return
  const hasSecondWave = args.data?.hasSecondWave === 1
  const isStanding = (unit: PokemonSprite) =>
    unit.active && !("hp" in unit.pokemon && unit.pokemon.hp <= 0)
  const teamOf = (unit: PokemonSprite) =>
    "team" in unit.pokemon ? unit.pokemon.team : undefined
  const adjacentEnemies = () =>
    pokemonsOnBoard.filter(
      (unit) =>
        unit !== caster &&
        isStanding(unit) &&
        teamOf(unit) !== teamOf(caster) &&
        Math.abs(unit.positionX - caster.positionX) <= 1 &&
        Math.abs(unit.positionY - caster.positionY) <= 1
    )
  // a caster knocked out in the air never lands
  const whileStanding = (delay: number, callback: () => void) =>
    scene.time.delayedCall(delay, () => {
      if (isStanding(caster)) callback()
    })
  const dirt = (x: number, firstFrame: number) =>
    playDirtSpray(
      scene,
      { x: caster.x + x, y: caster.y + HEAVY_SLAM_FEET_OFFSET + 6 },
      DEPTH.ABILITY,
      1.5,
      firstFrame
    )

  playHeavySlamLeap(scene, caster)
  if (!REDUCED_MOTION) whileStanding(HEAVY_SLAM_LEAP_MS, () => dirt(0, 3))

  whileStanding(HEAVY_SLAM_LANDING_MS, () =>
    adjacentEnemies().forEach(({ sprite }) =>
      holdCurrentFrame(scene, sprite, HEAVY_SLAM_FREEZE_MS)
    )
  )
  whileStanding(HEAVY_SLAM_WAVES_MS, () => {
    const center = { x: caster.x, y: caster.y }
    heavySlamWave(scene, center, hasSecondWave ? 1.7 : 2.6)
    if (!hasSecondWave) {
      dirt(-34, 3)
      dirt(34, 4)
      return
    }
    scene.time.delayedCall(HEAVY_SLAM_SECOND_WAVE_MS, () =>
      heavySlamWave(scene, center, 2.7)
    )
    HEAVY_SLAM_CLOSE_ERUPTIONS.forEach(({ x, y, delay }) =>
      scene.time.delayedCall(delay, () =>
        heavySlamEruption(
          scene,
          { x: center.x + x, y: center.y + y },
          1.5,
          y < 0 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY
        )
      )
    )
  })
  whileStanding(
    hasSecondWave ? HEAVY_SLAM_SECOND_WAVE_HIT_MS : HEAVY_SLAM_HIT_MS,
    () =>
      adjacentEnemies().forEach((enemy) => {
        const feet = { x: enemy.x, y: enemy.y + HEAVY_SLAM_FEET_OFFSET + 10 }
        heavySlamEruption(scene, feet, 2, DEPTH.ABILITY)
        if (REDUCED_MOTION) return
        bounceSprite(
          scene,
          enemy.sprite,
          HEAVY_SLAM_KNOCK_UP_HEIGHT,
          HEAVY_SLAM_KNOCK_UP_MS
        )
      })
  )
}

const WATER_SHURIKEN_CURVE = 30
const WATER_SHURIKEN_TRAIL_INTERVAL = 28

const WATER_SHURIKEN_BODY_TINT = 0x8fd8ff
const WATER_SHURIKEN_CORE_TINT = 0xffffff

// the sprite's own navy reads too dark on the board, so it is filled light
// blue with a white core, in the flat colors of the other water effects
function addWaterShuriken(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  scale: number
) {
  const options = { destroyOnComplete: false, animOptions: { repeat: -1 } }
  const body = addAbilitySprite(scene, Ability.WATER_SHURIKEN, 0, [x, y], {
    ...options,
    scale,
    tintFill: WATER_SHURIKEN_BODY_TINT
  })
  const core = addAbilitySprite(scene, Ability.WATER_SHURIKEN, 0, [x, y], {
    ...options,
    scale: scale * 0.45,
    tintFill: WATER_SHURIKEN_CORE_TINT
  })
  if (!body || !core) {
    body?.destroy()
    core?.destroy()
    return null
  }
  return [body, core]
}

function leaveWaterShurikenTrail(
  scene: GameScene | DebugScene,
  shuriken: GameObjects.Sprite
) {
  const ghost = scene.add
    .sprite(shuriken.x, shuriken.y, shuriken.texture.key, shuriken.frame.name)
    .setScale(shuriken.scaleX * 0.8)
    .setRotation(shuriken.rotation)
    .setAlpha(0.5)
    .setTint(WATER_SHURIKEN_BODY_TINT)
    .setTintMode(Phaser.TintModes.FILL)
    .setDepth(DEPTH.ABILITY_BELOW_POKEMON)
  scene.abilitiesVfxGroup?.add(ghost)
  scene.tweens.add({
    targets: ghost,
    alpha: 0,
    scale: ghost.scaleX * 0.5,
    duration: 180,
    onComplete: () => ghost.destroy()
  })
}

function flyWaterShuriken(
  scene: GameScene | DebugScene,
  [shuriken, core]: GameObjects.Sprite[],
  path: (progress: number) => [number, number],
  duration: number,
  spins: number,
  onArrival: () => void,
  isGiantShuriken = false
) {
  let lastTrail = 0
  let trailCount = 0
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    onUpdate: (tween) => {
      const progress = (tween.getValue() ?? 0) as number
      const [x, y] = path(progress)
      const rotation = progress * spins * Math.PI * 2
      shuriken.setPosition(x, y).setRotation(rotation)
      core.setPosition(x, y).setRotation(rotation)
      if (isGiantShuriken && progress > 0.75) {
        const fadeOut = (1 - progress) / 0.25
        shuriken.setAlpha(fadeOut)
        core.setAlpha(fadeOut)
      }
      const elapsed = progress * duration
      if (elapsed - lastTrail >= WATER_SHURIKEN_TRAIL_INTERVAL) {
        lastTrail = elapsed
        leaveWaterShurikenTrail(scene, shuriken)
        if (isGiantShuriken && trailCount++ % 3 === 0) {
          addAbilitySprite(
            scene,
            Ability.WAVE_SPLASH,
            0,
            [shuriken.x, shuriken.y + 18],
            {
              origin: [0.5, 1],
              scale: 0.9,
              depth: DEPTH.ABILITY_BELOW_POKEMON
            }
          )
        }
      }
    },
    onComplete: () => {
      shuriken.destroy()
      core.destroy()
      onArrival()
    }
  })
}

function waterShurikenThrowAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [startX, startY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [endX, endY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const shuriken = addWaterShuriken(scene, startX, startY - 10, 2.5)
  if (!shuriken) return
  const curveSide = [0, -1, 1][(args.delay ?? 0) % 3]
  const length = Math.hypot(endX - startX, endY - startY) || 1
  const normalX = -(endY - startY) / length
  const normalY = (endX - startX) / length
  flyWaterShuriken(
    scene,
    shuriken,
    (progress) => {
      const bend = Math.sin(Math.PI * progress) * WATER_SHURIKEN_CURVE
      return [
        startX + (endX - startX) * progress + normalX * bend * curveSide,
        startY -
          10 +
          (endY - startY + 10) * progress +
          normalY * bend * curveSide
      ]
    },
    WATER_SHURIKEN_FLIGHT_MS,
    2,
    () => burstWaterShurikenHit(scene, endX, endY, 2)
  )
}

// moves one tile per step of the server's hit timing, so each enemy is hit
// as the shuriken passes it
function waterShurikenGiantAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const offsetX = args.targetX - args.positionX
  const offsetY = args.targetY - args.positionY
  const tilesToTarget = Math.max(Math.abs(offsetX), Math.abs(offsetY), 1)
  const stepX = offsetX / tilesToTarget
  const stepY = offsetY / tilesToTarget
  const tiles = BOARD_WIDTH
  const [startX, startY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [endX, endY] = transformEntityCoordinates(
    args.positionX + stepX * tiles,
    args.positionY + stepY * tiles,
    flip
  )
  addAbilitySprite(scene, Ability.AQUA_RING, 0, [startX, startY], {
    scale: 2
  })

  hopThen(args, WATER_SHURIKEN_GIANT_WINDUP_MS, () => {
    const shuriken = addWaterShuriken(scene, startX, startY - 10, 5)
    if (!shuriken) return
    flyWaterShuriken(
      scene,
      shuriken,
      (progress) => [
        startX + (endX - startX) * progress,
        startY - 10 + (endY - startY) * progress
      ],
      tiles * WATER_SHURIKEN_GIANT_MS_PER_CELL,
      6,
      () => {},
      true
    )
  })
}

function waterShurikenGiantHitAnimation(args: AbilityAnimationArgs) {
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  burstWaterShurikenHit(args.scene, x, y, 3.5)
}

function burstWaterShurikenHit(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  scale: number
) {
  addAbilitySprite(scene, HitSprite.WATER_HIT, 0, [x, y], {
    textureKey: "attacks",
    scale,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  })
}

const LIGHT_OF_RUIN_DURATION = 950
const LIGHT_OF_RUIN_LENGTH = 1800
const LIGHT_OF_RUIN_FRONT = 30
const LIGHT_OF_RUIN_HAZE = 0xff8fd0
const LIGHT_OF_RUIN_BODY = 0xff3fa0
const LIGHT_OF_RUIN_DEEP = 0xd81b86
const LIGHT_OF_RUIN_CORE = 0xffd6ec
const LIGHT_OF_RUIN_THUNDER = 0x2a0f2c
const LIGHT_OF_RUIN_WHITE = 0xffffff
const LIGHT_OF_RUIN_SOURCE_WIDTH = 8
const LIGHT_OF_RUIN_FULL_WIDTH = 90
const LIGHT_OF_RUIN_SPREAD = 600
const LIGHT_OF_RUIN_PIXEL = 2

function snapToLightOfRuinPixel(value: number) {
  return Math.round(value / LIGHT_OF_RUIN_PIXEL) * LIGHT_OF_RUIN_PIXEL
}

// aimed at the exact angle the server's effectInLine hits along
const CROSS_CHOP_BEAM_LENGTH = 92
const CROSS_CHOP_BEAM_WIDTH = 13
const CROSS_CHOP_FOCUS_MS = 145
const CROSS_CHOP_HANDS_MS = 130
const CROSS_CHOP_HANDS_AT = CROSS_CHOP_FOCUS_MS - 60
const CROSS_CHOP_STRIKE_AT = CROSS_CHOP_HANDS_AT + CROSS_CHOP_HANDS_MS
const CROSS_CHOP_SLASH_MS = 70
const CROSS_CHOP_SECOND_SLASH_DELAY = 45
const CROSS_CHOP_HARDEN_AT =
  CROSS_CHOP_STRIKE_AT +
  CROSS_CHOP_SECOND_SLASH_DELAY +
  CROSS_CHOP_SLASH_MS +
  25
const CROSS_CHOP_FINISH_AT = CROSS_CHOP_HARDEN_AT + 70
const CROSS_CHOP_WIND_STREAKS = 8
const CROSS_CHOP_RAYS = 10
const CROSS_CHOP_EMBERS = 7
const CROSS_CHOP_SPEED_STREAKS = 12
const CROSS_CHOP_COLOR_BANDS = 5
const CROSS_CHOP_THUNDER_CENTER = 0x5a5cff
const CROSS_CHOP_BEAM_TIP = 0xff4a1f
const CROSS_CHOP_FLAME_CENTER = 0xffb13a
const CROSS_CHOP_FLAME_EDGE = 0xff4a1f
const CROSS_CHOP_FLAME_GLOW = 0xffa53a
const CROSS_CHOP_HAND = 0xffd84a
const CROSS_CHOP_DIAGONALS = [Math.PI / 4, -Math.PI / 4]
const CROSS_CHOP_SLASH_ANGLES = [Math.PI / 4, (3 * Math.PI) / 4]

function mixCrossChopColor(from: number, to: number, ratio: number) {
  const channel = (shift: number) => {
    const start = (from >> shift) & 0xff
    const end = (to >> shift) & 0xff
    return Math.round(start + (end - start) * ratio) << shift
  }
  return channel(16) | channel(8) | channel(0)
}

function crossChopBeamOutline(halfLength: number, halfThickness: number) {
  const shoulder = halfLength - Math.min(halfLength * 0.24, 20)
  return [
    new Phaser.Math.Vector2(-halfLength, -halfThickness * 0.2),
    new Phaser.Math.Vector2(-shoulder, -halfThickness),
    new Phaser.Math.Vector2(shoulder, -halfThickness),
    new Phaser.Math.Vector2(halfLength, -halfThickness * 0.2),
    new Phaser.Math.Vector2(halfLength, halfThickness * 0.2),
    new Phaser.Math.Vector2(shoulder, halfThickness),
    new Phaser.Math.Vector2(-shoulder, halfThickness),
    new Phaser.Math.Vector2(-halfLength, halfThickness * 0.2)
  ]
}

// lengthScale grows the beam from one tip, widthScale thins it away
function drawCrossChopBeam(
  graphics: Phaser.GameObjects.Graphics,
  beam: {
    rotation: number
    halfLength: number
    halfWidth: number
    centerColor: number
    tipColor: number
    lengthScale: number
    widthScale: number
  }
) {
  if (beam.lengthScale <= 0 || beam.widthScale <= 0) return
  const place = (outline: PixelPoint[]) =>
    outline.map((point) =>
      rotatePixelPoint(
        {
          x:
            -beam.halfLength +
            (point.x + beam.halfLength) * beam.lengthScale,
          y: point.y * beam.widthScale
        },
        beam.rotation
      )
    )
  for (let band = 0; band < CROSS_CHOP_COLOR_BANDS; band++) {
    const ratio = band / (CROSS_CHOP_COLOR_BANDS - 1)
    fillPixelPolygon(
      graphics,
      place(
        crossChopBeamOutline(
          beam.halfLength * (1 - ratio * 0.7),
          beam.halfWidth
        )
      ),
      VFX_PIXEL,
      mixCrossChopColor(beam.tipColor, beam.centerColor, ratio),
      1
    )
  }
  fillPixelPolygon(
    graphics,
    place(crossChopBeamOutline(beam.halfLength * 0.9, beam.halfWidth * 0.35)),
    VFX_PIXEL,
    0xffffff,
    1
  )
}

function drawCrossChopBolt(
  graphics: Phaser.GameObjects.Graphics,
  rotation: number,
  halfLength: number,
  lengthScale: number
) {
  const segments = 9
  const points = Array.from({ length: segments + 1 }, (_, index) => {
    const isEnd = index === 0 || index === segments
    return rotatePixelPoint(
      {
        x: -halfLength + (index / segments) * halfLength * 2 * lengthScale,
        y: isEnd ? 0 : index % 2 === 0 ? -3 : 3
      },
      rotation
    )
  })
  strokePixelPath(graphics, points, 0xffffff)
}

function playCrossChopFocus(
  scene: AbilityAnimationArgs["scene"],
  casterX: number,
  casterY: number
) {
  playPixelFrames(
    scene,
    { x: casterX, y: casterY, duration: CROSS_CHOP_FOCUS_MS },
    (graphics, progress) => {
      const pull = Phaser.Math.Easing.Sine.In(progress)
      for (let index = 0; index < CROSS_CHOP_WIND_STREAKS; index++) {
        const angle = (index / CROSS_CHOP_WIND_STREAKS) * Math.PI * 2 + 0.3
        const distance = 42 - 30 * pull
        const length = 16 * (1 - progress)
        strokePixelPath(
          graphics,
          [
            rotatePixelPoint({ x: distance, y: 0 }, angle),
            rotatePixelPoint({ x: distance + length, y: 0 }, angle)
          ],
          0xffffff
        )
      }
      strokePixelBurst(graphics, {
        radiusX: 30 - 21 * pull,
        dashLength: 6,
        color: 0xffffff,
        rays: 8,
        phase: Math.PI / 8
      })
    }
  )
}

function playCrossChopHands(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  scale: number
) {
  playPixelFrames(
    scene,
    {
      x,
      y,
      delay: CROSS_CHOP_HANDS_AT - 30,
      duration: CROSS_CHOP_HANDS_MS + 140
    },
    (graphics, _progress, elapsedMs) => {
      const strike = Math.min(1, Math.max(0, (elapsedMs - 30) / 100))
      const shrink = Math.max(0, (elapsedMs - 160) / 110)
      if (shrink >= 1) return
      const travel = Phaser.Math.Easing.Cubic.In(strike)
      for (const side of [-1, 1]) {
        const center = {
          x: side * 30 * scale * (1 - travel),
          y: -34 * scale * (1 - travel)
        }
        const rotation = side * 0.5 + (-side * 0.8 - side * 0.5) * travel
        const radiusX = 6 * (1 - shrink)
        const radiusY = 13 * (1 - shrink)
        const outline = [
          { x: -radiusX, y: -radiusY },
          { x: radiusX, y: -radiusY },
          { x: radiusX, y: radiusY },
          { x: -radiusX, y: radiusY }
        ].map((corner) => {
          const point = rotatePixelPoint(corner, rotation)
          return { x: center.x + point.x, y: center.y + point.y }
        })
        fillPixelPolygon(graphics, outline, VFX_PIXEL, CROSS_CHOP_HAND, 1)
      }
    }
  )
}

function playCrossChopFlameBurst(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  scale: number,
  crit: boolean
) {
  const rayCount = crit ? CROSS_CHOP_RAYS * 2 : CROSS_CHOP_RAYS
  const maxScale = crit ? 1.5 : 1.15
  playPixelFrames(
    scene,
    { x, y, duration: crit ? 290 : 220 },
    (graphics, progress) => {
      const size =
        0.3 + (maxScale - 0.3) * Phaser.Math.Easing.Cubic.Out(progress)
      // rays leave the centre as they end, so the burst flies apart
      for (let index = 0; index < rayCount; index++) {
        const angle = (index / rayCount) * Math.PI * 2
        const reach = (index % 2 === 0 ? 34 : 22) * scale * size
        const root = Math.max(6 * size, reach * progress)
        strokePixelStreak(graphics, angle, root, reach, CROSS_CHOP_FLAME_GLOW)
      }
      const shrink = Math.max(0, 1 - progress * 1.6)
      fillPixelBlob(graphics, 14 * scale * size * shrink, CROSS_CHOP_FLAME_EDGE)
      drawPixelPlusStar(
        graphics,
        { x: 0, y: 0 },
        Math.round((8 * scale * size * shrink) / VFX_PIXEL),
        0xffffff
      )
    }
  )

  const streakCount = crit
    ? CROSS_CHOP_SPEED_STREAKS * 1.5
    : CROSS_CHOP_SPEED_STREAKS
  const streaks = Array.from({ length: streakCount }, (_, index) => ({
    angle: (index / streakCount) * Math.PI * 2 + Math.random() * 0.2,
    length: (18 + Math.random() * 14) * scale,
    reach: (70 + Math.random() * 30) * scale,
    color: index % 3 === 0 ? 0xffffff : CROSS_CHOP_FLAME_GLOW
  }))
  const emberCount = crit ? CROSS_CHOP_EMBERS * 2 : CROSS_CHOP_EMBERS
  const embers = Array.from({ length: emberCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: (26 + Math.random() * 26) * scale
  }))
  playPixelFrames(
    scene,
    { x, y, duration: 300 },
    (graphics, progress) => {
      const fly = Phaser.Math.Easing.Quadratic.Out(progress)
      streaks.forEach((streak) => {
        const distance = 12 + (streak.reach - 12) * fly
        const length = streak.length * (1 - progress)
        if (length < VFX_PIXEL) return
        strokePixelPath(
          graphics,
          [
            rotatePixelPoint({ x: distance, y: 0 }, streak.angle),
            rotatePixelPoint({ x: distance + length, y: 0 }, streak.angle)
          ],
          streak.color
        )
      })
      embers.forEach((ember) => {
        const distance = ember.distance * fly
        const length = 7 * (1 - progress)
        if (length < VFX_PIXEL) return
        strokePixelPath(
          graphics,
          [
            rotatePixelPoint({ x: distance, y: 0 }, ember.angle),
            rotatePixelPoint({ x: distance + length, y: 0 }, ember.angle)
          ],
          CROSS_CHOP_FLAME_EDGE,
          VFX_PIXEL * 2
        )
      })
    }
  )
}

function playCrossChopEnergyBall(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  scale: number,
  crit: boolean
) {
  const growMs = CROSS_CHOP_FINISH_AT - CROSS_CHOP_STRIKE_AT
  const burstMs = crit ? 260 : 220
  const burstScale = crit ? 2 : 1.7
  playPixelFrames(
    scene,
    { x, y, duration: growMs + burstMs },
    (graphics, _progress, elapsedMs) => {
      if (elapsedMs < growMs) {
        const size =
          0.2 + 0.8 * Phaser.Math.Easing.Back.Out(elapsedMs / growMs)
        fillPixelBlob(graphics, 20 * scale * size, CROSS_CHOP_FLAME_EDGE)
        fillPixelBlob(graphics, 14 * scale * size, CROSS_CHOP_FLAME_GLOW)
        drawPixelPlusStar(
          graphics,
          { x: 0, y: 0 },
          Math.round((8 * scale * size) / VFX_PIXEL),
          0xffffff
        )
        return
      }
      // the ball bursts into dashes flying out and shortening away
      const burst = (elapsedMs - growMs) / burstMs
      const radius = 20 * scale * (1 + (burstScale - 1) * burst)
      strokePixelBurst(graphics, {
        radiusX: radius,
        dashLength: 14 * scale * (1 - burst),
        color: CROSS_CHOP_FLAME_EDGE,
        size: VFX_PIXEL * 2
      })
    }
  )
}

function crossChopAnimation(args: AbilityAnimationArgs, crit: boolean) {
  const { scene, flip } = args
  const [casterX, casterY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [x, y] = transformEntityCoordinates(args.targetX, args.targetY, flip)
  const centerY = y - 12
  const scale = crit ? 1.35 : 1
  const halfLength = CROSS_CHOP_BEAM_LENGTH * scale
  const halfWidth = (CROSS_CHOP_BEAM_WIDTH * scale) / 2

  playCrossChopFocus(scene, casterX, casterY - 12)
  playCrossChopHands(scene, x, centerY, scale)

  scene.time.delayedCall(CROSS_CHOP_STRIKE_AT, () => {
    const untilHarden = CROSS_CHOP_HARDEN_AT - CROSS_CHOP_STRIKE_AT
    playCrossChopEnergyBall(scene, x, centerY, scale, crit)
    CROSS_CHOP_SLASH_ANGLES.forEach((rotation, slash) => {
      const start = slash * CROSS_CHOP_SECOND_SLASH_DELAY
      const thinMs = 190
      playPixelFrames(
        scene,
        {
          x,
          y: centerY,
          delay: start,
          duration: untilHarden - start + thinMs
        },
        (graphics, _progress, elapsedMs) => {
          const grow = Phaser.Math.Easing.Quadratic.Out(
            Math.min(1, elapsedMs / CROSS_CHOP_SLASH_MS)
          )
          // thins away instead of fading once the flames take over
          const thin = Math.max(0, (elapsedMs - (untilHarden - start)) / thinMs)
          drawCrossChopBeam(graphics, {
            rotation,
            halfLength,
            halfWidth,
            centerColor: CROSS_CHOP_THUNDER_CENTER,
            tipColor: CROSS_CHOP_BEAM_TIP,
            lengthScale: grow,
            widthScale: 1 - thin
          })
          if (thin < 0.5) {
            drawCrossChopBolt(graphics, rotation, halfLength, grow)
          }
        }
      )
    })
  })

  const burstDelay = CROSS_CHOP_FINISH_AT - CROSS_CHOP_HARDEN_AT
  const burstMs = crit ? 300 : 250
  playPixelFrames(
    scene,
    {
      x,
      y: centerY,
      delay: CROSS_CHOP_HARDEN_AT,
      duration: burstDelay + burstMs
    },
    (graphics, progress, elapsedMs) => {
      const stretch =
        1 + (crit ? 0.15 : 0.1) * Phaser.Math.Easing.Sine.Out(progress)
      const appear = Math.min(1, elapsedMs / 60)
      const thin =
        elapsedMs < burstDelay
          ? 0
          : Phaser.Math.Easing.Sine.In((elapsedMs - burstDelay) / burstMs)
      for (const rotation of CROSS_CHOP_DIAGONALS) {
        drawCrossChopBeam(graphics, {
          rotation,
          halfLength: halfLength * stretch,
          halfWidth,
          centerColor: CROSS_CHOP_FLAME_CENTER,
          tipColor: CROSS_CHOP_BEAM_TIP,
          lengthScale: 1,
          widthScale: appear * (1 - thin)
        })
      }
    }
  )
  scene.time.delayedCall(CROSS_CHOP_HARDEN_AT, () =>
    playCrossChopFlameBurst(scene, x, centerY, scale, crit)
  )
}

const SHADOW_PUNCH_FIST_SIZE = 64
const SHADOW_PUNCH_BLAST_PUFFS = 12
const SHADOW_PUNCH_SHARDS = 14
const SHADOW_PUNCH_SPARKS = 12
const SHADOW_PUNCH_CYAN = 0x5ff6ff
const SHADOW_PUNCH_BLUE = 0x3d7bff
const SHADOW_PUNCH_PURPLE = 0xb04dff
const SHADOW_PUNCH_VIOLET = 0x6a2bd8
// bright accents: the blast is drawn additively, so darker tones would vanish
const SHADOW_PUNCH_TEAL = 0x2fd6c8
const SHADOW_PUNCH_GOLD = 0xffd65a
const SHADOW_PUNCH_PINK = 0xff6ad5
const SHADOW_PUNCH_PIXEL_SIZE = 2
const SHADOW_PUNCH_PUFF_COLORS = [
  SHADOW_PUNCH_PURPLE,
  SHADOW_PUNCH_VIOLET,
  SHADOW_PUNCH_TEAL,
  SHADOW_PUNCH_PINK
]
const SHADOW_PUNCH_SHARD_COLORS = [
  SHADOW_PUNCH_CYAN,
  SHADOW_PUNCH_PURPLE,
  SHADOW_PUNCH_GOLD
]
const SHADOW_PUNCH_SPARK_COLORS = [
  0xffffff,
  SHADOW_PUNCH_CYAN,
  SHADOW_PUNCH_GOLD
]

function drawShadowPunchFist(
  graphics: Phaser.GameObjects.Graphics,
  center: PixelPoint,
  rotation: number,
  size: number
) {
  const unit = size / 20
  const rectangle = (
    shape: { x: number; y: number; width: number; height: number }
  ) =>
    [
      { x: shape.x, y: shape.y },
      { x: shape.x + shape.width, y: shape.y },
      { x: shape.x + shape.width, y: shape.y + shape.height },
      { x: shape.x, y: shape.y + shape.height }
    ].map((corner) => {
      const point = rotatePixelPoint(
        { x: corner.x * unit, y: corner.y * unit },
        rotation
      )
      return { x: center.x + point.x, y: center.y + point.y }
    })
  const shapes = [
    { x: -9, y: -7, width: 10, height: 14 },
    { x: 0, y: -7, width: 7, height: 3.6 },
    { x: 0.5, y: -3.5, width: 7.5, height: 3.6 },
    { x: 0.5, y: 0, width: 7.5, height: 3.6 },
    { x: 0, y: 3.5, width: 7, height: 3.6 },
    { x: -6, y: 5.5, width: 8, height: 3.4 }
  ]
  shapes.forEach((shape) =>
    fillPixelPolygon(
      graphics,
      rectangle(shape),
      VFX_PIXEL,
      SHADOW_PUNCH_BLUE,
      1
    )
  )
  shapes.forEach((shape) => {
    const corners = rectangle(shape)
    strokePixelPath(graphics, [...corners, corners[0]], SHADOW_PUNCH_CYAN)
  })
  const knuckle = rectangle({ x: -7, y: -5, width: 6, height: 10 })
  strokePixelPath(graphics, [...knuckle, knuckle[0]], 0xffffff)
  const thumb = rectangle({ x: -5, y: 6, width: 6, height: 2 })
  strokePixelPath(graphics, [...thumb, thumb[0]], SHADOW_PUNCH_GOLD)
}

// the fist flies and grows, then shrinks away instead of fading
function flyShadowPunchFist(
  scene: AbilityAnimationArgs["scene"],
  flight: {
    fromX: number
    fromY: number
    toX: number
    toY: number
    fromSize: number
    toSize: number
    delay?: number
    duration: number
    ease: (progress: number) => number
    onArrive: () => void
  }
) {
  const rotation = Math.atan2(
    flight.toY - flight.fromY,
    flight.toX - flight.fromX
  )
  const SHRINK_MS = 160
  let arrived = false
  playPixelFrames(
    scene,
    {
      x: flight.fromX,
      y: flight.fromY,
      delay: flight.delay,
      duration: flight.duration + SHRINK_MS
    },
    (graphics, _progress, elapsedMs) => {
      const travel = flight.ease(Math.min(1, elapsedMs / flight.duration))
      if (elapsedMs >= flight.duration && !arrived) {
        arrived = true
        flight.onArrive()
      }
      const shrink = Math.max(0, (elapsedMs - flight.duration) / SHRINK_MS)
      const size =
        (flight.fromSize + (flight.toSize - flight.fromSize) * travel) *
        (1 - shrink)
      if (size <= VFX_PIXEL * 2) return
      drawShadowPunchFist(
        graphics,
        {
          x: (flight.toX - flight.fromX) * travel,
          y: (flight.toY - flight.fromY) * travel
        },
        rotation,
        size
      )
    }
  )
}

function playShadowPunchBlast(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  rotation: number,
  scale: number
) {
  for (let index = 0; index < SHADOW_PUNCH_BLAST_PUFFS; index++) {
    const angle = rotation + (Math.random() - 0.5) * Math.PI * 1.4
    const distance = (10 + Math.random() * 26) * scale
    const radius = (8 + Math.random() * 10) * scale
    playPixelCircle(scene, {
      x,
      y,
      toX: x + Math.cos(angle) * distance,
      toY: y + Math.sin(angle) * distance,
      color: SHADOW_PUNCH_PUFF_COLORS[index % SHADOW_PUNCH_PUFF_COLORS.length],
      fromRadius: radius * 0.5,
      toRadius: radius * 1.4,
      fromAlpha: 0.56,
      toAlpha: 0,
      pixelSize: SHADOW_PUNCH_PIXEL_SIZE,
      additive: true,
      duration: 280 + Math.random() * 160,
      ease: "Cubic.easeOut"
    })
  }
  playShadowPunchImpact(scene, x, y, scale * 0.8)
}

function drawPixelRing(
  graphics: Phaser.GameObjects.Graphics,
  radius: number,
  pixelSize: number,
  color: number
) {
  graphics.clear()
  drawPixelPath(graphics, ringPoints(radius), [
    { grid: pixelSize, size: pixelSize, color, alpha: 1 }
  ])
}

function drawPixelDisc(
  graphics: Phaser.GameObjects.Graphics,
  radius: number,
  pixelSize: number,
  color: number
) {
  graphics.clear()
  fillPixelDisc(graphics, radius, pixelSize, color, 1)
}

// drawn effects redraw at a sprite's frame rate and fade in alpha steps, so
// they read like the spritesheet abilities around them
const VFX_FRAME_MS = 1000 / 15
const VFX_ALPHA_STEPS = 8

function stepVfxAlpha(alpha: number) {
  const clamped = Math.max(0, Math.min(1, alpha))
  return Math.ceil(clamped * VFX_ALPHA_STEPS) / VFX_ALPHA_STEPS
}

// scanline fill snapped to the grid, so a convex shape stays made of square
// pixels at any angle instead of an anti-aliased edge
function fillPixelPolygon(
  graphics: Phaser.GameObjects.Graphics,
  points: { x: number; y: number }[],
  pixelSize: number,
  color: number,
  alpha: number
) {
  const steppedAlpha = stepVfxAlpha(alpha)
  if (steppedAlpha <= 0 || points.length < 3) return
  graphics.fillStyle(color, steppedAlpha)
  const ys = points.map((point) => point.y)
  const topRow = Math.round(Math.min(...ys) / pixelSize)
  const bottomRow = Math.round(Math.max(...ys) / pixelSize)
  for (let row = topRow; row <= bottomRow; row++) {
    const y = row * pixelSize
    let left = Number.POSITIVE_INFINITY
    let right = Number.NEGATIVE_INFINITY
    points.forEach((from, index) => {
      const to = points[(index + 1) % points.length]
      if ((from.y > y && to.y > y) || (from.y < y && to.y < y)) return
      const xs =
        from.y === to.y
          ? [from.x, to.x]
          : [from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x)]
      xs.forEach((x) => {
        left = Math.min(left, x)
        right = Math.max(right, x)
      })
    })
    if (left > right) continue
    const leftCell = Math.round(left / pixelSize)
    const rightCell = Math.round(right / pixelSize)
    graphics.fillRect(
      (leftCell - 0.5) * pixelSize,
      (row - 0.5) * pixelSize,
      (rightCell - leftCell + 1) * pixelSize,
      pixelSize
    )
  }
}

type PixelPoint = { x: number; y: number }

function strokePixelPath(
  graphics: Phaser.GameObjects.Graphics,
  points: PixelPoint[],
  color: number,
  size = VFX_PIXEL
) {
  drawPixelPath(graphics, points, [{ grid: VFX_PIXEL, size, color, alpha: 1 }])
}

// drawn effects never use circles or triangles: energy is a blocky clump
// with pushed corners, a ring is a burst of radial dashes, a point of light
// is a plus star
const PIXEL_BLOB_BUMPS = [1, 0.8, 1.1, 0.85, 1, 0.78, 1.12, 0.88]

function fillPixelBlob(
  graphics: Phaser.GameObjects.Graphics,
  radius: number,
  color: number,
  center: PixelPoint = { x: 0, y: 0 },
  pixelSize = VFX_PIXEL,
  alpha = 1
) {
  if (radius < pixelSize / 2) return
  // a few pixels of octagon read as a plus sign, so a tiny clump is a square
  if (radius < pixelSize * 2.5) {
    const side = radius < pixelSize * 1.5 ? pixelSize : pixelSize * 2
    graphics.fillStyle(color, alpha)
    graphics.fillRect(
      Math.round(center.x / pixelSize) * pixelSize - side / 2,
      Math.round(center.y / pixelSize) * pixelSize - side / 2,
      side,
      side
    )
    return
  }
  fillPixelPolygon(
    graphics,
    PIXEL_BLOB_BUMPS.map((bump, index) => {
      const angle = (index / PIXEL_BLOB_BUMPS.length) * Math.PI * 2 + 0.4
      return {
        x: center.x + Math.cos(angle) * radius * bump,
        y: center.y + Math.sin(angle) * radius * bump
      }
    }),
    pixelSize,
    color,
    alpha
  )
}

function strokePixelBurst(
  graphics: Phaser.GameObjects.Graphics,
  burst: {
    radiusX: number
    radiusY?: number
    dashLength: number
    color: number
    rays?: number
    size?: number
    pixelSize?: number
    phase?: number
  }
) {
  if (burst.dashLength <= 0) return
  const rays = burst.rays ?? 12
  const radiusY = burst.radiusY ?? burst.radiusX
  const squash = radiusY / burst.radiusX
  const pixelSize = burst.pixelSize ?? VFX_PIXEL
  for (let ray = 0; ray < rays; ray++) {
    const angle = (ray / rays) * Math.PI * 2 + (burst.phase ?? 0)
    const reach = (radius: number) => ({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius * squash
    })
    drawPixelPath(
      graphics,
      [reach(burst.radiusX), reach(burst.radiusX + burst.dashLength)],
      [
        {
          grid: pixelSize,
          size: burst.size ?? pixelSize,
          color: burst.color,
          alpha: 1
        }
      ]
    )
  }
}

function drawPixelPlusStar(
  graphics: Phaser.GameObjects.Graphics,
  center: PixelPoint,
  arms: number,
  color: number,
  pixelSize = VFX_PIXEL
) {
  if (arms <= 0) return
  const x = Math.round(center.x / pixelSize) * pixelSize
  const y = Math.round(center.y / pixelSize) * pixelSize
  graphics.fillStyle(color, 1)
  graphics.fillRect(
    x - (arms + 0.5) * pixelSize,
    y - pixelSize / 2,
    (arms * 2 + 1) * pixelSize,
    pixelSize
  )
  graphics.fillRect(
    x - pixelSize / 2,
    y - (arms + 0.5) * pixelSize,
    pixelSize,
    (arms * 2 + 1) * pixelSize
  )
}

// a radial pixel streak, thick at its root and thin at its tip
function strokePixelStreak(
  graphics: Phaser.GameObjects.Graphics,
  angle: number,
  from: number,
  to: number,
  color: number
) {
  if (to - from < VFX_PIXEL) return
  const middle = (from + to) / 2
  strokePixelPath(
    graphics,
    [
      rotatePixelPoint({ x: from, y: 0 }, angle),
      rotatePixelPoint({ x: middle, y: 0 }, angle)
    ],
    color,
    VFX_PIXEL * 2
  )
  strokePixelPath(
    graphics,
    [
      rotatePixelPoint({ x: middle, y: 0 }, angle),
      rotatePixelPoint({ x: to, y: 0 }, angle)
    ],
    color
  )
}

function rotatePixelPoint(point: PixelPoint, rotation: number): PixelPoint {
  return {
    x: point.x * Math.cos(rotation) - point.y * Math.sin(rotation),
    y: point.x * Math.sin(rotation) + point.y * Math.cos(rotation)
  }
}

// one unrotated layer redrawn at sprite frame rate: shapes are rotated point
// by point and snapped, since rotating the Graphics would tilt its pixels
function playPixelFrames(
  scene: AbilityAnimationArgs["scene"],
  options: {
    x: number
    y: number
    duration: number
    delay?: number
    depth?: number
  },
  draw: (
    graphics: Phaser.GameObjects.Graphics,
    progress: number,
    elapsedMs: number
  ) => void
) {
  const graphics = scene.add
    .graphics()
    .setPosition(snapToVfxPixel(options.x), snapToVfxPixel(options.y))
    .setDepth(options.depth ?? DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(graphics)
  let lastFrame = -1
  scene.tweens.addCounter({
    from: 0,
    to: options.duration,
    delay: options.delay ?? 0,
    duration: options.duration,
    onUpdate: (tween) => {
      const elapsedMs = (tween.getValue() ?? 0) as number
      const frame = Math.floor(elapsedMs / VFX_FRAME_MS)
      if (frame === lastFrame) return
      lastFrame = frame
      const frameMs = Math.min(options.duration, frame * VFX_FRAME_MS)
      graphics.clear()
      draw(graphics, frameMs / options.duration, frameMs)
    },
    onComplete: () => graphics.destroy()
  })
}

function fillPixelDisc(
  graphics: Phaser.GameObjects.Graphics,
  radius: number,
  pixelSize: number,
  color: number,
  alpha: number
) {
  graphics.fillStyle(color, alpha)
  const halfRows = Math.floor(radius / pixelSize)
  for (let row = -halfRows; row <= halfRows; row++) {
    const halfCells = Math.floor(
      Math.sqrt(Math.max(0, radius ** 2 - (row * pixelSize) ** 2)) / pixelSize
    )
    graphics.fillRect(
      (-halfCells - 0.5) * pixelSize,
      (row - 0.5) * pixelSize,
      (halfCells * 2 + 1) * pixelSize,
      pixelSize
    )
  }
}

function playPixelCircle(
  scene: AbilityAnimationArgs["scene"],
  options: {
    x: number
    y: number
    toX?: number
    toY?: number
    color: number
    fromRadius: number
    toRadius: number
    fromAlpha: number
    toAlpha: number
    pixelSize: number
    hollow?: boolean
    additive?: boolean
    delay?: number
    duration: number
    ease: string
  }
) {
  const circle = scene.add
    .graphics()
    .setPosition(options.x, options.y)
    .setDepth(DEPTH.ABILITY)
  if (options.additive) circle.setBlendMode(Phaser.BlendModes.ADD)
  scene.abilitiesVfxGroup?.add(circle)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    delay: options.delay ?? 0,
    duration: options.duration,
    ease: options.ease,
    onUpdate: (tween) => {
      if (!circle.scene) return
      const progress = tween.getValue() ?? 0
      const radius = Phaser.Math.Linear(
        options.fromRadius,
        options.toRadius,
        progress
      )
      circle.clear()
      if (options.hollow) {
        strokePixelBurst(circle, {
          radiusX: radius,
          dashLength: Math.max(options.pixelSize * 2, radius * 0.25),
          color: options.color,
          pixelSize: options.pixelSize
        })
      } else {
        fillPixelBlob(
          circle,
          radius,
          options.color,
          { x: 0, y: 0 },
          options.pixelSize
        )
      }
      circle
        .setAlpha(
          Phaser.Math.Linear(options.fromAlpha, options.toAlpha, progress)
        )
        .setPosition(
          Phaser.Math.Linear(options.x, options.toX ?? options.x, progress),
          Phaser.Math.Linear(options.y, options.toY ?? options.y, progress)
        )
    },
    onComplete: () => circle.destroy()
  })
}

function playShadowPunchImpact(
  scene: AbilityAnimationArgs["scene"],
  x: number,
  y: number,
  scale: number
) {
  playPixelCircle(scene, {
    x,
    y,
    color: 0xffffff,
    fromRadius: 16 * scale,
    toRadius: 29 * scale,
    fromAlpha: 0.5,
    toAlpha: 0,
    pixelSize: SHADOW_PUNCH_PIXEL_SIZE,
    additive: true,
    duration: 160,
    ease: "Quad.easeOut"
  })

  const ringLayers = [
    { color: SHADOW_PUNCH_CYAN, pixelSize: 3, endScale: 3, delay: 0 },
    { color: SHADOW_PUNCH_PINK, pixelSize: 2, endScale: 2.3, delay: 40 },
    { color: SHADOW_PUNCH_TEAL, pixelSize: 2, endScale: 3.7, delay: 90 }
  ]
  for (const layer of REDUCED_MOTION ? ringLayers.slice(0, 1) : ringLayers) {
    playPixelCircle(scene, {
      x,
      y,
      color: layer.color,
      fromRadius: 18 * scale,
      toRadius: 18 * scale * layer.endScale,
      fromAlpha: 0.6,
      toAlpha: 0,
      pixelSize: layer.pixelSize,
      hollow: true,
      delay: layer.delay,
      duration: 320,
      ease: "Cubic.easeOut"
    })
  }

  const sparks = Array.from({ length: SHADOW_PUNCH_SPARKS }, (_, index) => ({
    angle: Math.random() * Math.PI * 2,
    distance: (34 + Math.random() * 30) * scale,
    color: SHADOW_PUNCH_SPARK_COLORS[index % SHADOW_PUNCH_SPARK_COLORS.length]
  }))
  playPixelFrames(scene, { x, y, duration: 320 }, (graphics, progress) => {
    const burst = Phaser.Math.Easing.Cubic.Out(progress)
    const size = 0.4 + 0.8 * burst
    // shards leave the centre as they end, so the burst flies apart
    for (let index = 0; index < SHADOW_PUNCH_SHARDS; index++) {
      const angle = (index / SHADOW_PUNCH_SHARDS) * Math.PI * 2 + index * 0.37
      const reach = (index % 2 === 0 ? 46 : 30) * scale * size
      const root = Math.max(8 * size, reach * progress)
      strokePixelStreak(
        graphics,
        angle,
        root,
        reach,
        SHADOW_PUNCH_SHARD_COLORS[index % SHADOW_PUNCH_SHARD_COLORS.length]
      )
    }
    const sparkSize = progress < 0.5 ? VFX_PIXEL * 2 : VFX_PIXEL
    const sparkTravel = Phaser.Math.Easing.Quadratic.Out(progress)
    sparks.forEach((spark) => {
      const point = rotatePixelPoint(
        { x: spark.distance * sparkTravel, y: 0 },
        spark.angle
      )
      graphics.fillStyle(spark.color, 1)
      graphics.fillRect(
        snapToVfxPixel(point.x) - sparkSize / 2,
        snapToVfxPixel(point.y) - sparkSize / 2,
        sparkSize,
        sparkSize
      )
    })
  })
}

function addShadowPunchTrail(
  scene: AbilityAnimationArgs["scene"],
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  delay: number,
  duration: number
) {
  const trailLayers = [
    { color: SHADOW_PUNCH_VIOLET, thickness: 18 },
    { color: SHADOW_PUNCH_PURPLE, thickness: 10 },
    { color: SHADOW_PUNCH_PINK, thickness: 5 },
    { color: SHADOW_PUNCH_CYAN, thickness: 2 }
  ]
  const rotation = Math.atan2(toY - fromY, toX - fromX)
  const length = Math.hypot(toX - fromX, toY - fromY)
  const THIN_MS = 180
  playPixelFrames(
    scene,
    { x: fromX, y: fromY, delay, duration: duration + THIN_MS },
    (graphics, _progress, elapsedMs) => {
      const grow = Phaser.Math.Easing.Quadratic.Out(
        Math.min(1, elapsedMs / duration)
      )
      // thins away once the fist lands instead of fading
      const thin = Math.max(0, (elapsedMs - duration) / THIN_MS)
      trailLayers.forEach((layer) => {
        const half = (layer.thickness * (1 - thin)) / 2
        if (half <= 0) return
        fillPixelPolygon(
          graphics,
          [
            rotatePixelPoint({ x: 0, y: -half }, rotation),
            rotatePixelPoint({ x: length * grow, y: -half }, rotation),
            rotatePixelPoint({ x: length * grow, y: half }, rotation),
            rotatePixelPoint({ x: 0, y: half }, rotation)
          ],
          VFX_PIXEL,
          layer.color,
          1
        )
      })
    }
  )
}

function shadowPunchAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [casterX, casterY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [targetX, targetY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const fromY = casterY - 12
  const toY = targetY - 12
  const rotation = Math.atan2(toY - fromY, targetX - casterX)
  const muzzleX = casterX + Math.cos(rotation) * 20
  const muzzleY = fromY + Math.sin(rotation) * 20

  const chargeLayers = [
    { color: SHADOW_PUNCH_VIOLET, radius: 30, startScale: 1.6, alpha: 0.6 },
    { color: SHADOW_PUNCH_PURPLE, radius: 22, startScale: 1.5, alpha: 0.7 },
    { color: SHADOW_PUNCH_PINK, radius: 13, startScale: 1.3, alpha: 0.6 },
    { color: SHADOW_PUNCH_CYAN, radius: 6, startScale: 1, alpha: 0.9 }
  ]
  for (const layer of chargeLayers) {
    playPixelCircle(scene, {
      x: muzzleX,
      y: muzzleY,
      color: layer.color,
      fromRadius: layer.radius * layer.startScale,
      toRadius: layer.radius * 0.3,
      fromAlpha: 0.15,
      toAlpha: layer.alpha,
      pixelSize: SHADOW_PUNCH_PIXEL_SIZE,
      additive: true,
      duration: SHADOW_PUNCH_WINDUP_MS,
      ease: "Sine.easeIn"
    })
  }
  if (!REDUCED_MOTION) {
    playPixelCircle(scene, {
      x: muzzleX,
      y: muzzleY,
      color: SHADOW_PUNCH_TEAL,
      fromRadius: 34 * 1.4,
      toRadius: 34 * 0.2,
      fromAlpha: 0,
      toAlpha: 1,
      pixelSize: SHADOW_PUNCH_PIXEL_SIZE,
      hollow: true,
      duration: SHADOW_PUNCH_WINDUP_MS,
      ease: "Quad.easeIn"
    })
  }

  scene.time.delayedCall(SHADOW_PUNCH_WINDUP_MS, () => {
    playShadowPunchBlast(scene, muzzleX, muzzleY, rotation, 1.2)
    scene.shakeCamera({ intensity: 0.004, duration: 120 })
    flyShadowPunchFist(scene, {
      fromX: muzzleX,
      fromY: muzzleY,
      toX: targetX,
      toY,
      fromSize: SHADOW_PUNCH_FIST_SIZE * 0.6,
      toSize: SHADOW_PUNCH_FIST_SIZE,
      duration: SHADOW_PUNCH_FLIGHT_MS,
      ease: Phaser.Math.Easing.Quadratic.In,
      onArrive: () => {
        playShadowPunchImpact(scene, targetX, toY, 1.2)
        scene.shakeCamera({ intensity: 0.007, duration: 180 })
      }
    })
  })
  addShadowPunchTrail(
    scene,
    muzzleX,
    muzzleY,
    targetX,
    toY,
    SHADOW_PUNCH_WINDUP_MS,
    SHADOW_PUNCH_FLIGHT_MS
  )
}

function shadowPunchLaunchAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [fromX, fromY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [toX, toY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  addShadowPunchTrail(scene, fromX, fromY - 12, toX, toY - 12, 0, 220)
  flyShadowPunchFist(scene, {
    fromX,
    fromY: fromY - 12,
    toX,
    toY: toY - 12,
    fromSize: SHADOW_PUNCH_FIST_SIZE * 0.8,
    toSize: SHADOW_PUNCH_FIST_SIZE * 0.8,
    duration: SHADOW_PUNCH_LAUNCH_MS,
    ease: Phaser.Math.Easing.Quadratic.Out,
    onArrive: () => playShadowPunchImpact(scene, toX, toY - 12, 0.7)
  })
}

function shadowPunchCatapultAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [fromX, fromY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [toX, toY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  playShadowPunchImpact(scene, fromX, fromY - 12, 0.5)
  playPixelFrames(
    scene,
    { x: fromX, y: fromY - 12, duration: 300 },
    (graphics, progress) => {
      const travel = Phaser.Math.Easing.Sine.Out(progress)
      const center = {
        x: (toX - fromX) * travel,
        y: (toY - fromY) * travel - Math.sin(travel * Math.PI) * 40
      }
      graphics.setPosition(
        snapToVfxPixel(fromX + center.x),
        snapToVfxPixel(fromY - 12 + center.y)
      )
      fillPixelBlob(graphics, 7, SHADOW_PUNCH_PURPLE)
      drawPixelPlusStar(graphics, { x: 0, y: 0 }, 1, SHADOW_PUNCH_PINK)
    }
  )
  scene.time.delayedCall(300, () =>
    playShadowPunchImpact(scene, toX, toY - 12, 0.4)
  )
}

function lightOfRuinAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const [casterX, casterY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [aimX, aimY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const angle = Math.atan2(aimY - casterY, aimX - casterX)
  const originX = snapToLightOfRuinPixel(
    casterX + Math.cos(angle) * LIGHT_OF_RUIN_FRONT
  )
  const originY = snapToLightOfRuinPixel(
    casterY - 14 + Math.sin(angle) * LIGHT_OF_RUIN_FRONT
  )
  // never rotated: a rotated Graphics would tilt its pixels, so every shape
  // is placed along the aim by alongBeam and snapped to the grid instead
  const beam = scene.add
    .graphics()
    .setPosition(originX, originY)
    .setDepth(DEPTH.ABILITY)
  const burst = scene.add
    .graphics()
    .setPosition(originX, originY)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(beam)
  scene.abilitiesVfxGroup?.add(burst)

  const pixel = LIGHT_OF_RUIN_PIXEL
  const alongBeam = (along: number, across: number) => ({
    x: along * Math.cos(angle) - across * Math.sin(angle),
    y: along * Math.sin(angle) + across * Math.cos(angle)
  })
  const atAngle = (pointAngle: number, distance: number) => ({
    x: Math.cos(pointAngle) * distance,
    y: Math.sin(pointAngle) * distance
  })
  const arcPoints = (
    radius: number,
    from: number,
    to: number,
    squash = 1,
    tilt = 0
  ) =>
    Array.from({ length: 17 }, (_, step) => {
      const arcAngle = from + ((to - from) * step) / 16
      const x = Math.cos(arcAngle) * radius
      const y = Math.sin(arcAngle) * radius * squash
      return {
        x: x * Math.cos(tilt) - y * Math.sin(tilt),
        y: x * Math.sin(tilt) + y * Math.cos(tilt)
      }
    })
  const strokePixels = (
    graphics: Phaser.GameObjects.Graphics,
    points: { x: number; y: number }[],
    color: number,
    size = pixel
  ) => drawPixelPath(graphics, points, [{ grid: pixel, size, color, alpha: 1 }])
  const fillPolygon = (
    graphics: Phaser.GameObjects.Graphics,
    points: { x: number; y: number }[],
    color: number
  ) => fillPixelPolygon(graphics, points, pixel, color, 1)
  const fillDisc = (
    graphics: Phaser.GameObjects.Graphics,
    radius: number,
    color: number
  ) => fillPixelBlob(graphics, radius, color, { x: 0, y: 0 }, pixel)

  const inwardStreaks = Array.from({ length: 18 }, () => ({
    angle: Math.random() * Math.PI * 2,
    start: randomBetween(110, 170),
    delay: Math.random() * 0.5,
    length: randomBetween(18, 34)
  }))
  const sparkles = Array.from({ length: 14 }, (_, index) => ({
    along: randomBetween(30, 700),
    side: index % 2 === 0 ? 1 : -1,
    jitter: randomBetween(-6, 6),
    arms: Math.random() < 0.4 ? 3 : 2,
    twinkle: Math.random() * Math.PI * 2
  }))
  const lightStreaks = Array.from({ length: 26 }, (_, index) => ({
    lane: randomBetween(-50, 50) / 100,
    phase: Math.random(),
    length: randomBetween(12, 36),
    speed: randomBetween(150, 250) / 100,
    color: index % 3 === 0 ? LIGHT_OF_RUIN_HAZE : LIGHT_OF_RUIN_CORE
  }))
  const swirlSlashes = Array.from({ length: 5 }, (_, index) => ({
    radius: 34 + index * 9,
    start: Math.random() * Math.PI * 2,
    sweep: randomBetween(70, 130),
    speed: (index % 2 === 0 ? 1 : -1) * randomBetween(8, 12)
  }))
  let lastThunder = -1
  let thunderBolts: { x: number; y: number }[][] = []

  const drawStar = (x: number, y: number, arms: number) => {
    if (arms <= 0) return
    const centerX = snapToLightOfRuinPixel(x)
    const centerY = snapToLightOfRuinPixel(y)
    beam.fillStyle(LIGHT_OF_RUIN_CORE, 1)
    beam.fillRect(
      centerX - (arms + 0.5) * pixel,
      centerY - pixel / 2,
      (arms * 2 + 1) * pixel,
      pixel
    )
    beam.fillRect(
      centerX - pixel / 2,
      centerY - (arms + 0.5) * pixel,
      pixel,
      (arms * 2 + 1) * pixel
    )
    for (let step = 1; step < arms; step++) {
      ;[
        [step, step],
        [step, -step],
        [-step, step],
        [-step, -step]
      ].forEach(([dx, dy]) =>
        beam.fillRect(
          centerX + (dx - 0.5) * pixel,
          centerY + (dy - 0.5) * pixel,
          pixel,
          pixel
        )
      )
    }
  }

  // jagged dark bolts, rebuilt a few times a second so they crackle
  const strokeThunder = (graphics: Phaser.GameObjects.Graphics) =>
    thunderBolts.forEach((bolt) => {
      strokePixels(graphics, bolt, LIGHT_OF_RUIN_THUNDER, pixel * 2)
      strokePixels(graphics, bolt, LIGHT_OF_RUIN_DEEP)
    })
  const crackleAround = (radius: number) =>
    Array.from({ length: 4 }, () => {
      const startAngle = Math.random() * Math.PI * 2
      return Array.from({ length: 6 }, (_, step) =>
        atAngle(
          startAngle + step * 0.3,
          radius * 1.35 + randomBetween(-7, 7)
        )
      )
    })
  const crackleAlongCone = (reach: number, fade: number) =>
    Array.from({ length: 3 }, () => {
      const start = randomBetween(30, Math.max(60, Math.min(reach, 900)))
      const side = Math.random() < 0.5 ? -1 : 1
      const lane = randomBetween(45, 105) / 100
      return Array.from({ length: 8 }, (_, step) => {
        const along = start + step * randomBetween(12, 22)
        return alongBeam(
          along,
          side * (lane * coneHalfWidth(along, fade) + randomBetween(-8, 8))
        )
      })
    })

  const drawCharge = (chargeProgress: number) => {
    const swell = chargeProgress * chargeProgress
    const radius = 8 + 32 * swell
    const pulse = 1 + Math.sin(chargeProgress * Math.PI * 10) * 0.06

    inwardStreaks.forEach((streak) => {
      const local = (chargeProgress - streak.delay) / (1 - streak.delay)
      if (local <= 0 || local >= 1) return
      const distance = radius + (streak.start - radius) * (1 - local)
      strokePixels(
        burst,
        [
          atAngle(streak.angle, distance),
          atAngle(streak.angle, distance + streak.length)
        ],
        LIGHT_OF_RUIN_CORE
      )
    })

    swirlSlashes.forEach((slash) => {
      const from = slash.start + chargeProgress * slash.speed
      const to = from + Phaser.Math.DegToRad(slash.sweep)
      const slashRadius = slash.radius * (0.6 + 0.6 * chargeProgress)
      const points = arcPoints(slashRadius, from, to)
      strokePixels(burst, points, LIGHT_OF_RUIN_HAZE, pixel * 2)
      strokePixels(burst, points, LIGHT_OF_RUIN_CORE)
    })

    // the swirl ring is a flat ellipse tilted like a ring seen from the side
    const ringRadius = radius * 2.2
    const ringTilt = Phaser.Math.DegToRad(-24)
    const spin = chargeProgress * Math.PI * 4
    strokePixels(
      burst,
      arcPoints(ringRadius, spin, spin + Math.PI * 0.8, 0.35, ringTilt),
      LIGHT_OF_RUIN_CORE
    )

    fillDisc(burst, radius * 1.25 * pulse, LIGHT_OF_RUIN_DEEP)
    fillDisc(burst, radius * pulse, LIGHT_OF_RUIN_BODY)
    fillDisc(burst, radius * 0.5 * pulse, LIGHT_OF_RUIN_CORE)

    const thunderFrame = Math.floor(chargeProgress * 14)
    if (thunderFrame !== lastThunder) {
      lastThunder = thunderFrame
      thunderBolts = crackleAround(radius)
    }
    strokeThunder(burst)
  }

  const orbBlades = [
    { radius: 34, tilt: -30, squash: 0.55, start: 0, spin: 1 },
    { radius: 40, tilt: 25, squash: 0.7, start: 1.6, spin: -1 },
    { radius: 30, tilt: 70, squash: 0.45, start: 3.1, spin: 1 },
    { radius: 46, tilt: -65, squash: 0.6, start: 4.4, spin: -1 },
    { radius: 38, tilt: 5, squash: 0.85, start: 2.3, spin: 1 }
  ]
  const orbSparks = Array.from({ length: 12 }, (_, index) => ({
    angle: Math.random() * Math.PI * 2,
    reach: randomBetween(50, 110),
    phase: Math.random(),
    color: index % 2 === 0 ? LIGHT_OF_RUIN_BODY : LIGHT_OF_RUIN_WHITE
  }))
  const edgeStreaks = Array.from({ length: 48 }, (_, index) => ({
    side: index % 2 === 0 ? 1 : -1,
    lane: randomBetween(65, 125) / 100,
    phase: Math.random(),
    length: randomBetween(40, 150),
    speed: randomBetween(120, 220) / 100,
    thick: Math.random() < 0.3,
    color: [LIGHT_OF_RUIN_BODY, LIGHT_OF_RUIN_HAZE, LIGHT_OF_RUIN_DEEP][
      index % 3
    ]
  }))

  const coneHalfWidth = (along: number, fade: number) =>
    fade *
    (LIGHT_OF_RUIN_SOURCE_WIDTH +
      (LIGHT_OF_RUIN_FULL_WIDTH - LIGHT_OF_RUIN_SOURCE_WIDTH) *
        Math.min(1, Math.max(0, along) / LIGHT_OF_RUIN_SPREAD))

  // short segments with a rippling width, so the edges flow instead of
  // running dead straight
  const CONE_SEGMENT = 24
  const fillConeBand = (
    band: { widthScale: number; ripple: number; phase: number; color: number },
    reach: number,
    fade: number,
    progress: number
  ) => {
    const halfWidth = (along: number, sign: number) => {
      const wave = Math.sin(
        along * 0.025 - progress * 24 + band.phase + (sign > 0 ? 1.7 : 0)
      )
      const tipFlare =
        along > reach - 60
          ? 1 + 0.15 * ((along - (reach - 60)) / 60) * (0.5 + 0.5 * wave)
          : 1
      return (
        coneHalfWidth(along, fade) *
        band.widthScale *
        (1 + band.ripple * wave) *
        tipFlare
      )
    }
    for (let from = 0; from < reach; from += CONE_SEGMENT) {
      const to = Math.min(reach, from + CONE_SEGMENT)
      fillPolygon(
        beam,
        [
          alongBeam(from, -halfWidth(from, -1)),
          alongBeam(to, -halfWidth(to, -1)),
          alongBeam(to, halfWidth(to, 1)),
          alongBeam(from, halfWidth(from, 1))
        ],
        band.color
      )
    }
  }
  const coneBands = [
    { widthScale: 1, ripple: 0.03, phase: 0, color: LIGHT_OF_RUIN_DEEP },
    { widthScale: 0.85, ripple: 0.04, phase: 2.1, color: LIGHT_OF_RUIN_BODY },
    { widthScale: 0.68, ripple: 0.04, phase: 4.3, color: LIGHT_OF_RUIN_HAZE },
    { widthScale: 0.52, ripple: 0.05, phase: 1.2, color: LIGHT_OF_RUIN_CORE },
    { widthScale: 0.32, ripple: 0.06, phase: 3.4, color: LIGHT_OF_RUIN_WHITE }
  ]

  const drawBeam = (progress: number) => {
    // shoots out almost at once, matching the damage landing as it fires
    const reach = LIGHT_OF_RUIN_LENGTH * Math.min(1, progress / 0.08)
    // the end narrows in steps instead of fading, like a sprite's last frames
    const fade =
      progress < 0.6 ? 1 : Math.ceil((1 - (progress - 0.6) / 0.4) * 4) / 4
    if (fade <= 0) return

    coneBands.forEach((band) => fillConeBand(band, reach, fade, progress))

    edgeStreaks.forEach((streak) => {
      const along = ((streak.phase + progress * streak.speed) % 1) * reach
      const across = streak.side * streak.lane * coneHalfWidth(along, fade)
      strokePixels(
        beam,
        [
          alongBeam(along, across),
          alongBeam(Math.min(reach, along + streak.length), across)
        ],
        streak.color,
        streak.thick ? pixel * 2 : pixel
      )
    })

    const thunderFrame = 100 + Math.floor(progress * 16)
    if (thunderFrame !== lastThunder) {
      lastThunder = thunderFrame
      thunderBolts = crackleAlongCone(reach, fade)
    }
    strokeThunder(beam)

    lightStreaks.forEach((streak) => {
      const along = ((streak.phase + progress * streak.speed) % 1) * reach
      const coreWidth = coneHalfWidth(along, fade) * 0.5
      if (coreWidth < pixel * 2) return
      const across = streak.lane * coreWidth
      strokePixels(
        beam,
        [
          alongBeam(along, across),
          alongBeam(Math.min(reach, along + streak.length), across)
        ],
        LIGHT_OF_RUIN_HAZE
      )
    })

    sparkles.forEach((sparkle) => {
      if (sparkle.along > reach) return
      const twinkle = 0.5 + 0.5 * Math.sin(progress * 24 + sparkle.twinkle)
      const position = alongBeam(
        sparkle.along,
        sparkle.side *
          (coneHalfWidth(sparkle.along, fade) * 1.1 + sparkle.jitter)
      )
      drawStar(
        position.x,
        position.y,
        Math.max(1, Math.round(sparkle.arms * twinkle))
      )
    })

    const pulse = Math.floor(progress * 16) % 2 === 0 ? pixel : 0
    const orbRadius = 22 * fade
    fillDisc(burst, orbRadius + pixel, LIGHT_OF_RUIN_DEEP)
    fillDisc(burst, orbRadius, LIGHT_OF_RUIN_THUNDER)
    fillDisc(burst, orbRadius * 0.6 + pulse, LIGHT_OF_RUIN_BODY)
    fillDisc(burst, orbRadius * 0.42 + pulse, LIGHT_OF_RUIN_HAZE)
    fillDisc(burst, orbRadius * 0.26 + pulse, LIGHT_OF_RUIN_WHITE)

    orbSparks.forEach((spark) => {
      const local = (spark.phase + progress * 1.8) % 1
      const distance = orbRadius + local * spark.reach * fade
      const length = (24 - 14 * local) * fade
      const bend = 0.25 * (1 - local)
      strokePixels(
        burst,
        [
          atAngle(spark.angle - bend, distance),
          atAngle(spark.angle - bend / 2, distance + length / 2),
          atAngle(spark.angle, distance + length)
        ],
        spark.color,
        local < 0.4 ? pixel * 2 : pixel
      )
    })

    // each blade is stacked arcs that shorten inward, so it is thick in the
    // middle and sharp at both tips
    const BLADE_LAYERS = 4
    orbBlades.forEach((blade) => {
      const radius = blade.radius * fade
      const tilt = angle + Phaser.Math.DegToRad(blade.tilt)
      const middle = blade.start + blade.spin * progress * Math.PI * 3
      const halfSpan = Math.PI * 0.42
      for (let layer = 0; layer < BLADE_LAYERS; layer++) {
        const span = halfSpan * (1 - layer / BLADE_LAYERS)
        strokePixels(
          burst,
          arcPoints(
            radius - layer * pixel,
            middle - span,
            middle + span,
            blade.squash,
            tilt
          ),
          layer === BLADE_LAYERS - 1 ? LIGHT_OF_RUIN_HAZE : LIGHT_OF_RUIN_WHITE
        )
      }
    })
  }

  const totalMs = LIGHT_OF_RUIN_CHARGE_MS + LIGHT_OF_RUIN_DURATION
  let lastFrame = -1
  scene.tweens.addCounter({
    from: 0,
    to: totalMs,
    duration: totalMs,
    onUpdate: (tween) => {
      const elapsedMs = (tween.getValue() ?? 0) as number
      const frame = Math.floor(elapsedMs / VFX_FRAME_MS)
      if (frame === lastFrame) return
      lastFrame = frame
      const elapsed = Math.min(totalMs, frame * VFX_FRAME_MS)
      beam.clear()
      burst.clear()
      if (elapsed < LIGHT_OF_RUIN_CHARGE_MS) {
        drawCharge(elapsed / LIGHT_OF_RUIN_CHARGE_MS)
      } else {
        drawBeam((elapsed - LIGHT_OF_RUIN_CHARGE_MS) / LIGHT_OF_RUIN_DURATION)
      }
    },
    onComplete: () => {
      beam.destroy()
      burst.destroy()
    }
  })
}

function sandTombAnimation(): AbilityAnimation {
  return ({
    scene,
    pokemonsOnBoard,
    positionX,
    positionY,
    flip
  }: AbilityAnimationArgs) => {
    const [cx, cy] = transformEntityCoordinates(positionX, positionY, flip)
    const casterSprite = pokemonsOnBoard.find(
      (pokemon) =>
        pokemon.positionX === positionX && pokemon.positionY === positionY
    )
    // Slightly overscan the gameplay radius so every affected edge cell is
    // visibly inside the quicksand after board/camera projection.
    const maxRadius = CELL_WIDTH * 5
    const pixel = VFX_PIXEL
    const verticalScale = 0.65
    const sandStops = [0x3a302d, 0x665044, 0x9a7042, 0xc99755, 0xe0b96f]
    const mixColor = (from: number, to: number, amount: number) => {
      const channel = (shift: number) =>
        Math.round(
          ((from >> shift) & 0xff) * (1 - amount) +
            ((to >> shift) & 0xff) * amount
        )
      return (channel(16) << 16) | (channel(8) << 8) | channel(0)
    }
    const sandGradient = Array.from({ length: 25 }, (_, index) => {
      const position = index / 24 * (sandStops.length - 1)
      const stop = Math.min(sandStops.length - 2, Math.floor(position))
      return mixColor(sandStops[stop], sandStops[stop + 1], position - stop)
    })
    const dormantGradient = sandGradient.map((color) =>
      mixColor(0x817466, color, 0.22)
    )
    const sandCells = Array.from({ length: 97 * 97 }, (_, index) => {
      const x = index % 97 - 48
      const y = Math.floor(index / 97) - 48
      const nx = x / 48
      const ny = y / 48
      return {
        x: nx,
        y: ny,
        radius: Math.hypot(nx, ny),
        angle: Math.atan2(ny, nx),
        noise: Math.sin(x * 12.9898 + y * 78.233) * 0.5 + 0.5
      }
    }).filter((cell) => cell.radius <= 1)
    const grains = Array.from({ length: 96 }, (_, i) => ({
      angle: (i / 96) * Math.PI * 2 + Math.random() * 0.18,
      radius: 0.16 + Math.random() * 0.84,
      drift: 0.65 + Math.random() * 0.5,
      size: randomBetween(1, 2) * pixel,
      lift: randomBetween(0, 10) * pixel,
      shade: i % 5
    }))
    const ground = scene.add.graphics().setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    const storm = scene.add.graphics().setDepth(DEPTH.ABILITY)
    scene.abilitiesVfxGroup?.add(ground)
    scene.abilitiesVfxGroup?.add(storm)
    let lastFrame = -1
    let cancellationStart: number | undefined

    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 5000,
      ease: "Linear",
      onUpdate: (tween) => {
        const p = (tween.getValue() ?? 0) as number
        if (
          casterSprite &&
          cancellationStart === undefined &&
          (!casterSprite.active || casterSprite.alpha < 0.99)
        ) {
          cancellationStart = p
        }
        const cancellationFade =
          cancellationStart === undefined
            ? 1
            : Math.max(0, 1 - (p - cancellationStart) / 0.08)
        // PMD effects update in visible animation steps instead of gliding.
        const frame = Math.floor(p * 5000 / 90)
        if (frame === lastFrame) return
        lastFrame = frame
        const steppedTime = frame * 0.09
        const summon = 1
        const materializeProgress = Math.min(1, p / 0.18)
        const materialize =
          materializeProgress * materializeProgress *
          (3 - 2 * materializeProgress)
        const collapse = p < 0.86 ? 1 : Math.max(0, (1 - p) / 0.14)
        const radius = maxRadius * summon * collapse
        const rotation = steppedTime * 1.55
        const alpha =
          Math.min(0.08 + materialize * 0.92, Math.max(0, collapse * 1.8)) *
          cancellationFade
        ground.clear()
        storm.clear()
        if (cancellationFade <= 0) return

        // A continuous quicksand funnel: pale and raised at the perimeter,
        // progressively darker and lower toward one recessed opening.
        const cellSize = Math.max(pixel, pixel * 2.7 * summon * collapse)
        sandCells.forEach((cell) => {
          const spiral = Math.sin(
            cell.angle * 1.8 + cell.radius * 10 - rotation * 0.5
          )
          const pitDepth = Math.max(0, (0.72 - cell.radius) / 0.62)
          const shadePosition = Math.max(
            0,
            Math.min(
              1,
              cell.radius * 0.86 +
                spiral * 0.055 +
                (cell.noise - 0.5) * 0.035 -
                pitDepth * 0.12
            )
          )
          const edgeFade = Math.max(
            0,
            Math.min(1, (1.04 - cell.radius + (cell.noise - 0.5) * 0.12) / 0.22)
          )
          const shadeIndex = Math.round(
            shadePosition * (sandGradient.length - 1)
          )
          ground.fillStyle(
            mixColor(
              dormantGradient[shadeIndex],
              sandGradient[shadeIndex],
              materialize
            ),
            alpha * edgeFade * (0.3 + pitDepth * 0.18 + Math.abs(spiral) * 0.08 + cell.noise * 0.04)
          )
          ground.fillRect(
            Math.round((cx + cell.x * radius) / pixel) * pixel - cellSize / 2,
            Math.round((cy + 12 + cell.y * radius * verticalScale + pitDepth * pitDepth * 38) / pixel) * pixel - cellSize / 4,
            cellSize,
            cellSize * 0.55
          )
        })

        // Closely packed spiral contours make the full pool visibly whirl.
        // Each contour advances outward during its turn, so none reads as a
        // separate closed ring or a large isolated noodle.
        for (let band = 0; band < 7; band++) {
          const points = Array.from({ length: 73 }, (_, step) => {
            const turn = step / 72
            const angle = turn * Math.PI * 2 * 1.25 + rotation * 0.5
            const normalizedRadius = 0.06 + (band + turn * 2.2) / 9.2 * 0.9
            const ripple = Math.sin(angle * 3 + band * 0.9) * pixel * 0.7
            const bandRadius = radius * normalizedRadius + ripple
            const depth = Math.max(0, (0.68 - normalizedRadius) / 0.58)
            return {
              x: cx + Math.cos(angle) * bandRadius,
              y: cy + 12 + Math.sin(angle) * bandRadius * verticalScale + depth * depth * 32
            }
          })
          const bandFade = Math.min(1, (7 - band) / 2.5)
          drawPixelPath(ground, points, [
            { grid: pixel * 2, size: pixel * 2, color: 0x65482f, alpha: 0.24 * alpha * bandFade },
            { grid: pixel, size: pixel, color: band % 3 === 0 ? 0xe4bd76 : 0xb5834d, alpha: 0.4 * alpha * bandFade }
          ])
        }

        sandCells
          .filter((cell) => cell.radius < 0.135)
          .forEach((cell) => {
            ground.fillStyle(
              cell.radius < 0.07 ? 0x242326 : 0x403735,
              0.86 * alpha
            )
            ground.fillRect(
              cx + cell.x * radius - cellSize * 0.7,
              cy + 39 + cell.y * radius * verticalScale - cellSize * 0.4,
              cellSize * 1.4,
              cellSize * 0.8
            )
          })

        grains.forEach((grain, i) => {
          const flow = (grain.radius - steppedTime * 0.085 * grain.drift + 1) % 1
          const r = radius * (0.07 + flow * 0.93)
          const angle = grain.angle + rotation * grain.drift + (1 - flow) * 2.4
          const x = Math.round((cx + Math.cos(angle) * r) / pixel) * pixel
          const y = Math.round((cy + 12 + Math.sin(angle) * r * verticalScale + (1 - flow) * pixel * 5 - grain.lift * flow * 0.25) / pixel) * pixel
          const colors = [0x5d493d, 0x826142, 0xa87a45, 0xc99855, 0xe3ba70]
          storm.fillStyle(colors[grain.shade], alpha * (0.52 + grain.shade * 0.08))
          const sinkingSize = Math.max(pixel, grain.size * (0.35 + flow * 0.65))
          storm.fillRect(x - sinkingSize / 2, y - sinkingSize / 2, sinkingSize, sinkingSize)
          if (i % 7 === frame % 7) {
            storm.fillStyle(0xe6bd73, alpha * 0.45)
            storm.fillRect(x + pixel, y - pixel * 2, pixel, pixel)
          }
        })

      },
      onComplete: () => {
        ground.destroy()
        storm.destroy()
      }
    })
  }
}

function unisonStarfallAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip }: AbilityAnimationArgs) => {
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    playPixelFrames(
      scene,
      { x, y, duration: UNISON_STARFALL_WARNING },
      (graphics, linear) => {
        const progress = Phaser.Math.Easing.Quintic.In(linear)
        const starY = -300 + progress * 300
        strokePixelPath(
          graphics,
          [
            { x: 0, y: -300 },
            { x: 0, y: starY }
          ],
          UNISON_NOVA_GOLD
        )
        drawPixelPlusStar(graphics, { x: 0, y: starY }, 3, UNISON_NOVA_WHITE)
      }
    )

    playPixelFrames(
      scene,
      { x, y, delay: UNISON_STARFALL_WARNING, duration: 720 },
      (graphics, linear) => {
        const progress = Phaser.Math.Easing.Quintic.Out(linear)
        // the column narrows away in its second half instead of fading
        const narrow = linear < 0.5 ? 1 : 1 - (linear - 0.5) * 2
        const width = (6 + progress * 12) * narrow
        const column = (halfWidth: number, top: number, color: number) =>
          fillPixelPolygon(
            graphics,
            [
              { x: -halfWidth, y: top },
              { x: halfWidth, y: top },
              { x: halfWidth, y: 10 },
              { x: -halfWidth, y: 10 }
            ],
            VFX_PIXEL,
            color,
            1
          )
        if (width >= VFX_PIXEL / 2) {
          column(width, -420, UNISON_NOVA_GOLD)
          column(width * 1.5, -140, UNISON_NOVA_GOLD)
          column(width * 0.45, -420, UNISON_NOVA_WHITE)
        }
        strokePixelBurst(graphics, {
          radiusX: 20 + progress * 70,
          dashLength: 14 * (1 - progress),
          color: UNISON_NOVA_GOLD,
          rays: 8,
          phase: Math.PI / 8
        })
      }
    )
  }
}

const KINGS_GAMBIT_SWORDS = 4
const KINGS_GAMBIT_SWORD_SCALE = 1.3
const KINGS_GAMBIT_ORBIT_RADIUS = 58
const KINGS_GAMBIT_ORBIT_FLATTEN = 0.45
const KINGS_GAMBIT_ORBIT_TURNS = 1.5
const KINGS_GAMBIT_ORBIT_HEIGHT = -20
const KINGS_GAMBIT_SPIRAL_OUT = 0.3
const KINGS_GAMBIT_ORBIT_DURATION = 2000
const KINGS_GAMBIT_GLOW_COLOR = 0xffd35a

// the returning king's swords spiral out and circle it, tips to the sky. Judgement
// is drawn tip-down, so each is turned over; the orbit is an ellipse on the board
// plane, and a sword passes behind the king on the far half of the circle
function kingsGambitEntranceAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip, pokemonsOnBoard }) => {
    const king = pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === positionX && sprite.positionY === positionY
    )
    const [cellX, cellY] = transformEntityCoordinates(positionX, positionY, flip)
    const swords = range(0, KINGS_GAMBIT_SWORDS - 1).flatMap(() => {
      const sword = addAbilitySprite(scene, Ability.JUDGEMENT, 0, [cellX, cellY], {
        rotation: Math.PI,
        scale: KINGS_GAMBIT_SWORD_SCALE,
        alpha: 0,
        destroyOnComplete: false,
        animOptions: { repeat: -1 }
      })
      if (!sword) return []
      sword.enableFilters()
      sword.filters?.internal.addGlow(KINGS_GAMBIT_GLOW_COLOR, 6, 0, 0.2)
      return [sword]
    })
    if (swords.length === 0) return
    king?.royalAuraAnimation(KINGS_GAMBIT_ORBIT_DURATION)

    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: KINGS_GAMBIT_ORBIT_DURATION,
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        const centerX = king?.active ? king.x : cellX
        const centerY =
          (king?.active ? king.y : cellY) + KINGS_GAMBIT_ORBIT_HEIGHT
        const spiral = Math.min(1, progress / KINGS_GAMBIT_SPIRAL_OUT)
        const radius = KINGS_GAMBIT_ORBIT_RADIUS * Phaser.Math.Easing.Sine.Out(spiral)
        const alpha = Math.min(spiral * 2, (1 - progress) / 0.2, 1)
        swords.forEach((sword, index) => {
          // the swords can be wiped early with the fight's other effects
          if (!sword.active) return
          const angle =
            (index / swords.length) * Math.PI * 2 +
            progress * KINGS_GAMBIT_ORBIT_TURNS * Math.PI * 2
          const depthSide = Math.sin(angle)
          sword
            .setPosition(
              centerX + Math.cos(angle) * radius,
              centerY + depthSide * radius * KINGS_GAMBIT_ORBIT_FLATTEN
            )
            .setDepth(depthSide < 0 ? DEPTH.BOOST_BACK : DEPTH.BOOST_FRONT)
            .setAlpha(alpha)
        })
      },
      onComplete: () => swords.forEach((sword) => sword.destroy())
    })
  }
}

// the Volt Switch bolt is drawn downward from its top and is 122px long
const VOLT_SWITCH_BOLT_LENGTH = 122

const VOLT_SWITCH_TRAIL_FADE = 420
const VOLT_SWITCH_TRAIL_SLICES = 16
const VOLT_SWITCH_TRAIL_STAGGER = 22
// the ability message can land before the position update that starts the dash
const VOLT_SWITCH_DASH_START = 100

// the bolt is a trail: anchored at the dash start, it grows behind the runner as it moves
function voltSwitchBolt(args: AbilityAnimationArgs) {
  const { scene } = args
  const [startX, startY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    args.flip
  )
  const [endX, endY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const dashLength = Math.hypot(endX - startX, endY - startY)
  if (dashLength === 0) return
  const bolt = addAbilitySprite(scene, Ability.VOLT_SWITCH, 0, [startX, startY], {
    origin: [0.5, 0],
    rotation: Math.atan2(endY - startY, endX - startX) - Math.PI / 2,
    scale: [2, 0],
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    destroyOnComplete: false,
    animOptions: { repeat: -1 }
  })
  if (!bolt) return
  const reachTo = (length: number) =>
    bolt.setScale(2, Math.min(length, dashLength) / VOLT_SWITCH_BOLT_LENGTH)
  // light dims in place, oldest first: the full trail is swapped for slices of itself,
  // each cropped to its stretch of the path, fading from the start toward the runner
  const fadeOut = () => {
    if (!bolt.active) return
    const frameHeight = bolt.frame.height
    const sliceHeight = frameHeight / VOLT_SWITCH_TRAIL_SLICES
    range(0, VOLT_SWITCH_TRAIL_SLICES - 1).forEach((slice) => {
      const piece = scene.add
        .sprite(startX, startY, bolt.texture.key, bolt.frame.name)
        .setOrigin(0.5, 0)
        .setRotation(bolt.rotation)
        .setScale(2, dashLength / VOLT_SWITCH_BOLT_LENGTH)
        .setDepth(bolt.depth)
        .setCrop(0, slice * sliceHeight, bolt.frame.width, sliceHeight)
      scene.abilitiesVfxGroup?.add(piece)
      scene.tweens.add({
        targets: piece,
        alpha: 0,
        scaleX: 1.7,
        delay: slice * VOLT_SWITCH_TRAIL_STAGGER,
        duration: VOLT_SWITCH_TRAIL_FADE,
        ease: "Sine.easeInOut",
        onComplete: () => piece.destroy()
      })
    })
    bolt.destroy()
  }

  scene.time.delayedCall(VOLT_SWITCH_DASH_START, () => {
    const runner = args.pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.targetX && sprite.positionY === args.targetY
    )
    if (!runner?.moveManager.isRunning) return fadeOut()
    const stopTrailing = () =>
      scene.events.off(Phaser.Scenes.Events.UPDATE, trailRunner)
    const trailRunner = () => {
      if (!bolt.active || !runner.active) return stopTrailing()
      reachTo(Math.hypot(runner.x - startX, runner.y - startY))
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, trailRunner)
    runner.moveManager.once("complete", () => {
      stopTrailing()
      fadeOut()
    })
  })
}

const DRAGON_PULSE_SCALE_BY_WAVE = [
  { launch: 2, landing: 3.6 },
  { launch: 1.2, landing: 2.6 },
  { launch: 0.8, landing: 2 }
]

// the sprite animation outlasts the flight: its last frames play on the enemy,
// for one pulse only when several land on the same one
function flyDragonPulse(
  scene: AbilityAnimationArgs["scene"],
  start: number[],
  end: number[],
  wave: number,
  { flightMs, endsOnEnemy }: { flightMs: number; endsOnEnemy: boolean }
) {
  const { launch, landing } =
    DRAGON_PULSE_SCALE_BY_WAVE[wave] ?? DRAGON_PULSE_SCALE_BY_WAVE[0]
  const pulse = addAbilitySprite(scene, Ability.DRAGON_PULSE, 0, start, {
    scale: launch,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { repeat: 0 }
  })
  if (!pulse) return
  scene.tweens.add({
    targets: pulse,
    x: end[0],
    y: end[1],
    scale: landing,
    duration: flightMs,
    onComplete: () => {
      if (!endsOnEnemy) pulse.destroy()
    }
  })
}

function castDragonPulse(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const start =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, flip)
  const end = transformEntityCoordinates(args.targetX, args.targetY, flip)
  flyDragonPulse(scene, start, end, 0, {
    flightMs: DRAGON_PULSE_CAST_FLIGHT_MS,
    endsOnEnemy: true
  })
}

function spreadDragonPulse(args: AbilityAnimationArgs) {
  const { scene, flip, data } = args
  const start = transformEntityCoordinates(args.positionX, args.positionY, flip)
  const end = transformEntityCoordinates(args.targetX, args.targetY, flip)
  flyDragonPulse(scene, start, end, data?.wave ?? 1, {
    flightMs: DRAGON_PULSE_WAVE_FLIGHT_MS,
    endsOnEnemy: data?.endsOnEnemy === 1
  })
}

const MAGNETIC_ABSORPTION_TINT = 0xf1c232
const MAGNETIC_ABSORPTION_SPARK_DELAYS = [0, 90, 180, 270]
const MAGNETIC_ABSORPTION_SPARK_FLIGHT = 420

const CLANGOROUS_SOULBLAZE_TINT = 0xff7a1a

const CURSED_COFFIN_WISP_FLIGHT = 500

function cursedCoffinDrainAnimation(
  wispDelays: number[],
  wispScale: number
): AbilityAnimation[] {
  return wispDelays.map((delay, index) =>
    projectile({
      ability: "GHOST/range",
      textureKey: "attacks",
      startCoords: "target",
      endCoords: "caster",
      duration: CURSED_COFFIN_WISP_FLIGHT,
      scale: wispScale - index * 0.2,
      delay
    })
  )
}

// Sliggoo's pale lilac
const GOOEY_GLOBULES_TINT = 0xd2b4f0
const GOOEY_GLOBULES_FLIGHT = 450
const GOOEY_GLOBULES_ARC_HEIGHT = 55
const GOOEY_GLOBULES_GLOBULE_SCALE = 0.4

function gooeyGlobulesBlobAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const [startX, startY] = transformEntityCoordinates(positionX, positionY, flip)
  const [endX, endY] = transformEntityCoordinates(targetX, targetY, flip)
  const blob = scene.add
    .sprite(startX, startY, "abilities", "GOOEY_GLOBULE/000.png")
    .setScale(GOOEY_GLOBULES_GLOBULE_SCALE)
    .setDepth(DEPTH.ABILITY)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: GOOEY_GLOBULES_FLIGHT,
    onUpdate: (tween) => {
      const progress = tween.getValue() ?? 1
      const arc = 4 * progress * (1 - progress) * GOOEY_GLOBULES_ARC_HEIGHT
      blob.setPosition(
        startX + (endX - startX) * progress,
        startY + (endY - startY) * progress - arc
      )
      // a jelly wobble: it stretches on the way up and squashes coming down
      const wobble = Math.sin(progress * Math.PI * 3) * 0.25
      blob.setScale(
        GOOEY_GLOBULES_GLOBULE_SCALE * (1 + wobble),
        GOOEY_GLOBULES_GLOBULE_SCALE * (1 - wobble)
      )
    },
    onComplete: () => {
      blob.destroy()
      onTarget({
        ability: "ACID_SPRAY",
        scale: 1.5,
        tint: GOOEY_GLOBULES_TINT
      })(args)
      onTarget({ ability: "PUFF_PINK", scale: 1.5 })(args)
    }
  })
}

const SALT_SHAKER_FLIGHT = 600
const SALT_SHAKER_ARC_HEIGHT = 110
const SALT_SHAKER_ICON_SCALE = 0.75

function saltShakerRockSaltAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const [startX, startY] = transformEntityCoordinates(positionX, positionY, flip)
  const [endX, endY] = transformEntityCoordinates(targetX, targetY, flip)
  const rockSalt = scene.add
    .sprite(startX, startY, "item", `${Item.ROCK_SALT}.png`)
    .setScale(SALT_SHAKER_ICON_SCALE)
    .setDepth(DEPTH.ABILITY)
  const tumbleDirection = endX >= startX ? 1 : -1
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: SALT_SHAKER_FLIGHT,
    onUpdate: (tween) => {
      const progress = tween.getValue() ?? 1
      const arc = 4 * progress * (1 - progress) * SALT_SHAKER_ARC_HEIGHT
      rockSalt.setPosition(
        startX + (endX - startX) * progress,
        startY + (endY - startY) * progress - arc
      )
      rockSalt.setAngle(tumbleDirection * 360 * progress)
    },
    onComplete: () => {
      onTarget({ ability: "PUFF_BROWN", scale: 2 })(args)
      scene.tweens.add({
        targets: rockSalt,
        scale: SALT_SHAKER_ICON_SCALE * 1.5,
        alpha: 0,
        duration: 300,
        onComplete: () => rockSalt.destroy()
      })
    }
  })
}

const SHRAPNEL_FANG_FLIGHT = 350
const SHRAPNEL_FANG_ARC_HEIGHT = 60
const SHRAPNEL_FANG_ICON_SCALE = 0.6
const SHRAPNEL_FANG_SHRINK = 120

function shrapnelFangAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const fangFrame = `${Item.RAZOR_FANG}.png`
  if (!scene.textures.get("item").has(fangFrame)) return
  const [startX, startY] = transformEntityCoordinates(
    positionX,
    positionY,
    flip
  )
  const [endX, endY] = transformEntityCoordinates(targetX, targetY, flip)
  const fang = scene.add
    .sprite(startX, startY, "item", fangFrame)
    .setScale(SHRAPNEL_FANG_ICON_SCALE)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(fang)
  const tumbleDirection = endX >= startX ? 1 : -1
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: SHRAPNEL_FANG_FLIGHT,
    onUpdate: (tween) => {
      const progress = tween.getValue() ?? 1
      const arc = 4 * progress * (1 - progress) * SHRAPNEL_FANG_ARC_HEIGHT
      fang.setPosition(
        startX + (endX - startX) * progress,
        startY + (endY - startY) * progress - arc
      )
      fang.setAngle(tumbleDirection * 360 * progress)
    },
    onComplete: () => {
      addAbilitySprite(scene, HitSprite.NORMAL_HIT, 0, [endX, endY], {
        textureKey: "attacks",
        scale: 2,
        depth: DEPTH.HIT_FX_ABOVE_POKEMON
      })
      scene.tweens.add({
        targets: fang,
        scale: 0,
        duration: SHRAPNEL_FANG_SHRINK,
        onComplete: () => fang.destroy()
      })
    }
  })
}

const GALVANIC_RAIN_THROW_ARC_HEIGHT = 140
const GALVANIC_RAIN_THROW_MIN_FLIGHT = 200

// a stand-in Geodude sprite flies the arc; the server spawns the real unit on
// the landing cell once GALVANIC_RAIN_THROW_FLIGHT_MS is up
function galvanicRainThrowAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const [startX, startY] = transformEntityCoordinates(positionX, positionY, flip)
  const [landingX, landingY] = transformEntityCoordinates(targetX, targetY, flip)
  const geodudeIndex = PkmIndex[Pkm.ALOLAN_GEODUDE]
  // screen coordinates, so it faces where it flies even on a flipped board
  const flightDirection = getOrientation(startX, startY, landingX, landingY)
  const idlePath = `${PokemonTint.NORMAL}/${AnimationType.Idle}/${SpriteType.ANIM}/${flightDirection}`
  const thrownAt = scene.time.now

  const textureReady = scene.textures.exists(geodudeIndex)
    ? Promise.resolve()
    : loadCompressedAtlas(scene, geodudeIndex)
  textureReady.then(() => {
    if (!scene.sys?.isActive() || !scene.textures.exists(geodudeIndex)) return
    scene.animationManager?.createPokemonAnimations(
      geodudeIndex,
      PokemonTint.NORMAL
    )
    const flyingGeodude = scene.add
      .sprite(startX, startY, geodudeIndex, `${idlePath}/0000`)
      .setScale(2)
      .setDepth(DEPTH.ABILITY)
    const idleAnimation = `${geodudeIndex}/${idlePath}`
    if (scene.anims.exists(idleAnimation)) {
      flyingGeodude.anims.play({ key: idleAnimation, repeat: -1 })
    }
    const tumbleDirection = landingX >= startX ? 1 : -1
    // loading the texture ate into the flight, so the landing still matches the spawn
    const flightLeft = Math.max(
      GALVANIC_RAIN_THROW_MIN_FLIGHT,
      GALVANIC_RAIN_THROW_FLIGHT_MS - (scene.time.now - thrownAt)
    )
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: flightLeft,
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 1
        const arc = 4 * progress * (1 - progress) * GALVANIC_RAIN_THROW_ARC_HEIGHT
        flyingGeodude.setPosition(
          startX + (landingX - startX) * progress,
          startY + (landingY - startY) * progress - arc
        )
        flyingGeodude.setAngle(tumbleDirection * 360 * progress)
      },
      onComplete: () => flyingGeodude.destroy()
    })
  })
}

// the bolts' own centre sits off the middle of the Shockwave frames
const SHOCKWAVE_ORIGIN: [number, number] = [49 / 96, 43.5 / 80]
const SHOCKWAVE_FEET_OFFSET = 8
const SHOCKWAVE_CHARGE_OFFSET = -4
const SHOCKWAVE_HIT_DELAYS = [
  PROJECTILE_TIMINGS.SHOCKWAVE.adjacent,
  PROJECTILE_TIMINGS.SHOCKWAVE.farther
]
const SHOCKWAVE_RANGE = 2

const SHOCKWAVE_BLASTS = [
  { start: 160, frameMs: 90, firstFrame: 0, scale: 5, glow: 0.7 },
  { start: 250, frameMs: 90, firstFrame: 1, scale: 4 },
  { start: 160, frameMs: 90, firstFrame: 0, scale: 3 },
  { start: 320, frameMs: 60, firstFrame: 0, scale: 5 }
]

function playSpriteFrames(
  scene: AbilityAnimationArgs["scene"],
  options: {
    ability: Ability
    frames: number[]
    frameMs: number
    start: number
    scale: number
    depth: number
    position: () => Point
    origin?: [number, number]
    additiveAlpha?: number
  }
) {
  const frameName = (frame: number) =>
    `${options.ability}/${frame.toString().padStart(3, "0")}.png`
  scene.time.delayedCall(options.start, () => {
    const { x, y } = options.position()
    const image = scene.add
      .image(x, y, "abilities", frameName(options.frames[0]))
      .setOrigin(...(options.origin ?? [0.5, 0.5]))
      .setScale(options.scale)
      .setDepth(options.depth)
    if (options.additiveAlpha) {
      image
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(options.additiveAlpha)
    }
    scene.abilitiesVfxGroup?.add(image)
    followEveryFrame(scene, image, options.position)
    options.frames.forEach((frame, index) => {
      if (index === 0) return
      scene.time.delayedCall(index * options.frameMs, () => {
        if (image.active) image.setFrame(frameName(frame))
      })
    })
    scene.time.delayedCall(options.frames.length * options.frameMs, () =>
      image.destroy()
    )
  })
}

// a short charge, then one blast that fills the range it hits
function shockwaveAnimation(args: AbilityAnimationArgs) {
  const { scene, pokemonsOnBoard, positionX, positionY, flip } = args
  const caster = spriteAt(pokemonsOnBoard, positionX, positionY)
  const [cellX, cellY] = transformEntityCoordinates(positionX, positionY, flip)
  const range = SHOCKWAVE_RANGE + (caster?.electricField ? 1 : 0)
  const reach = (range + 0.5) / (SHOCKWAVE_RANGE + 0.5)
  const casterPoint = (offsetY: number) => () => ({
    x: caster?.active ? caster.x : cellX,
    y: (caster?.active ? caster.y : cellY) + offsetY
  })

  playSpriteFrames(scene, {
    ability: Ability.DISCHARGE,
    frames: [0, 1, 2],
    frameMs: 55,
    start: 0,
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    position: casterPoint(SHOCKWAVE_CHARGE_OFFSET)
  })
  SHOCKWAVE_BLASTS.forEach(({ start, frameMs, firstFrame, scale, glow }) => {
    const blast = {
      ability: Ability.SHOCKWAVE,
      frameMs,
      start,
      scale: Math.round(scale * reach),
      depth: DEPTH.ABILITY_BELOW_POKEMON,
      position: casterPoint(SHOCKWAVE_FEET_OFFSET),
      origin: SHOCKWAVE_ORIGIN
    }
    playSpriteFrames(scene, {
      ...blast,
      frames: [0, 1, 2].slice(firstFrame)
    })
    if (glow) {
      playSpriteFrames(scene, { ...blast, frames: [0], additiveAlpha: glow })
    }
  })

  if (!caster || !("team" in caster.pokemon)) return
  const casterTeam = caster.pokemon.team
  pokemonsOnBoard.forEach((enemy) => {
    if (!("team" in enemy.pokemon) || enemy.pokemon.team === casterTeam) return
    const distanceX = enemy.positionX - positionX
    const distanceY = enemy.positionY - positionY
    // the same round area as Board.getCellsInRadius
    if (Math.hypot(distanceX, distanceY) >= range + 0.5) return
    const isAdjacent =
      Math.max(Math.abs(distanceX), Math.abs(distanceY)) <= 1
    let { x, y } = enemy
    playSpriteFrames(scene, {
      ability: Ability.SHOCKWAVE,
      frames: [0, 1],
      frameMs: 80,
      start: SHOCKWAVE_HIT_DELAYS[isAdjacent ? 0 : 1],
      scale: 2,
      depth: DEPTH.ABILITY,
      origin: SHOCKWAVE_ORIGIN,
      position: () => {
        if (enemy.active) ({ x, y } = enemy)
        return { x, y: y + SHOCKWAVE_FEET_OFFSET }
      }
    })
  })
}

// the Shockwave bolts span about 94px, so this carries them 2 cells out: the fear's reach
const APEX_PREDATOR_ROAR_SCALE = 4.4
const APEX_PREDATOR_ROAR_ECHO = 120

// an electric roar: a pulse of bolts, then a wider echo out to the feared enemies.
// The dash's on-screen length depends on Shinx's SPEED, so it waits for the sprite to land
function apexPredatorRoarAnimation(args: AbilityAnimationArgs) {
  const roar = () => {
    onCaster({
      ability: Ability.SHOCKWAVE,
      scale: APEX_PREDATOR_ROAR_SCALE * 0.6,
      alpha: 0.7
    })(args)
    onCaster({
      ability: Ability.SHOCKWAVE,
      scale: APEX_PREDATOR_ROAR_SCALE,
      alpha: 0.7,
      delay: APEX_PREDATOR_ROAR_ECHO
    })(args)
  }
  args.scene.time.delayedCall(VOLT_SWITCH_DASH_START, () => {
    const shinx = args.pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.positionX &&
        sprite.positionY === args.positionY
    )
    if (shinx?.moveManager.isRunning) shinx.moveManager.once("complete", roar)
    else roar()
  })
}

// dusky tones so the room sits in the scene instead of glowing on top of it
const TRICK_ROOM_OUTLINE = 0x2e1f44
const TRICK_ROOM_FACE_DARK = 0x4a3668
const TRICK_ROOM_FACE = 0x6b5090
const TRICK_ROOM_TOP = 0xb9a3d4
const TRICK_ROOM_TOP_LIGHT = 0xd9c9ec
// the one saturated tone, kept to lit edges so the room still reads as PSYCHIC
const TRICK_ROOM_ACCENT = 0xe07ac8
const TRICK_ROOM_GLARE = 0xf4ecfa
const TRICK_ROOM_LINGER = 1000
const TRICK_ROOM_RISE = 600
// sits just inside the outer edges of the 3x3 cells the ability hits
const TRICK_ROOM_HALF_SIZE = (CELL_WIDTH * 3 - 16) / 2
// one art pixel on screen, so the room shares the terrain's chunky grid
const TRICK_ROOM_PIXEL = 3
const TRICK_ROOM_GRID_TILES = 6
// one tile in art pixels, shared by the floor and the walls so they line up
const TRICK_ROOM_TILE = Math.round(
  (Math.round(TRICK_ROOM_HALF_SIZE / TRICK_ROOM_PIXEL) * 2) /
    TRICK_ROOM_GRID_TILES
)
const TRICK_ROOM_WALL_HEIGHT = TRICK_ROOM_TILE * 2
const TRICK_ROOM_WALL_THICKNESS = 2
const TRICK_ROOM_TILE_COLORS = [
  0x4fd6f2, 0x3d7be8, 0x2f4fc4, 0x6a5cf0, 0x9a6ee6
]
// each tile holds a colour this long, then eases into the next one: slow
// enough to stay well under the photosensitive flash rate
const TRICK_ROOM_DISCO_SECONDS = 0.7
const TRICK_ROOM_TRAPPED_TINT = 0xc4b0ff
// effects calm down for players who reduce motion
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true

type PowerGemColour = "BLUE" | "RED" | "YELLOW" | "GREEN" | "PURPLE" | "PINK"
type PowerGemRamp = {
  outline: number
  deep: number
  mid: number
  light: number
  shine: number
}
type PowerGemBeamStage = "full" | "coreAndOutline" | "coreOnly"

// sampled from each gem's own sprite, darkest to palest
const POWER_GEM_RAMPS: Record<PowerGemColour, PowerGemRamp> = {
  BLUE: {
    outline: 0x001040,
    deep: 0x002090,
    mid: 0x2050e0,
    light: 0x6090f0,
    shine: 0xc0f0f0
  },
  RED: {
    outline: 0x400040,
    deep: 0xa01030,
    mid: 0xd02030,
    light: 0xf06070,
    shine: 0xf0d0e0
  },
  YELLOW: {
    outline: 0x401000,
    deep: 0xb06000,
    mid: 0xe09000,
    light: 0xf0c020,
    shine: 0xf0f0a0
  },
  GREEN: {
    outline: 0x005000,
    deep: 0x008040,
    mid: 0x00a040,
    light: 0x40e060,
    shine: 0xd0f0d0
  },
  PURPLE: {
    outline: 0x701090,
    deep: 0xa010c0,
    mid: 0xd020f0,
    light: 0xe070f0,
    shine: 0xf0d0f0
  },
  PINK: {
    outline: 0x500030,
    deep: 0x900050,
    mid: 0xd02080,
    light: 0xf060b0,
    shine: 0xf0c0e0
  }
}

// a diamond around the caster; the upper and left gems sit behind the unit
const POWER_GEM_FORMATIONS: {
  dx: number
  dy: number
  colour: PowerGemColour
}[][] = [
  [
    { dx: 0, dy: -42, colour: "PINK" },
    { dx: -38, dy: 0, colour: "BLUE" },
    { dx: 38, dy: 0, colour: "YELLOW" },
    { dx: 0, dy: 34, colour: "GREEN" }
  ],
  [
    { dx: 0, dy: -42, colour: "PINK" },
    { dx: -19, dy: -21, colour: "PURPLE" },
    { dx: -38, dy: 0, colour: "BLUE" },
    { dx: -19, dy: 17, colour: "RED" },
    { dx: 0, dy: 34, colour: "GREEN" },
    { dx: 19, dy: 17, colour: "YELLOW" },
    { dx: 38, dy: 0, colour: "BLUE" },
    { dx: 19, dy: -21, colour: "PURPLE" }
  ]
]
const POWER_GEM_CENTRE_OFFSET = { x: -4, y: -30 }
const POWER_GEM_TARGET_OFFSET_Y = -20
const POWER_GEM_AIM_SPREAD = 4
const POWER_GEM_SPAWN_MS = 100
const POWER_GEM_SPAWN_STAGGER_MS = 40
const POWER_GEM_SHINE_FRAME_RATE = 12
const POWER_GEM_BEAM_FRAMES = 5
const POWER_GEM_SHRUNK_FRAMES = 2

function powerGemBeamPixelColour(
  x: number,
  y: number,
  beam: {
    from: { x: number; y: number }
    along: { x: number; y: number }
    across: { x: number; y: number }
    length: number
    bands: number[]
  }
) {
  const relativeX = x + 0.5 - beam.from.x
  const relativeY = y + 0.5 - beam.from.y
  const along = relativeX * beam.along.x + relativeY * beam.along.y
  if (along < 0 || along > beam.length) return -1
  const across = relativeX * beam.across.x + relativeY * beam.across.y
  const halfWidth = beam.bands.length / 2
  const taper = Math.min(along, beam.length - along)
  const widthHere = Math.min(halfWidth, 1.5 + taper * 0.5)
  if (Math.abs(across) >= widthHere) return -1
  if (widthHere < halfWidth && Math.abs(across) >= widthHere - 1) {
    return beam.bands[0]
  }
  const band = Math.floor(across + halfWidth)
  return beam.bands[Math.max(0, Math.min(beam.bands.length - 1, band))]
}

// drawn by distance to the true line on a 1 px grid, so it never staircases
function drawPowerGemBeam(
  graphics: Phaser.GameObjects.Graphics,
  from: { x: number; y: number },
  to: { x: number; y: number },
  ramp: PowerGemRamp,
  stage: PowerGemBeamStage,
  bright: boolean
) {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  if (length === 0) return
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const across =
    along.x >= 0
      ? { x: -along.y, y: along.x }
      : { x: along.y, y: -along.x }
  const bandTones =
    stage === "full"
      ? [
          ramp.outline,
          bright ? ramp.light : ramp.mid,
          ramp.shine,
          bright ? ramp.light : ramp.deep,
          ramp.outline
        ]
      : stage === "coreAndOutline"
        ? [ramp.outline, ramp.shine, ramp.outline]
        : [ramp.shine]
  const beam = {
    from,
    along,
    across,
    length,
    bands: bandTones.flatMap((tone) => [tone, tone])
  }
  const margin = 6
  const left = Math.floor(Math.min(from.x, to.x)) - margin
  const right = Math.ceil(Math.max(from.x, to.x)) + margin
  const top = Math.floor(Math.min(from.y, to.y)) - margin
  const bottom = Math.ceil(Math.max(from.y, to.y)) + margin
  for (let y = top; y <= bottom; y++) {
    let runColour = -1
    let runStart = left
    for (let x = left; x <= right + 1; x++) {
      const colour = x <= right ? powerGemBeamPixelColour(x, y, beam) : -1
      if (colour === runColour) continue
      if (runColour >= 0) {
        graphics.fillStyle(runColour, 1)
        graphics.fillRect(runStart, y, x - runStart, 1)
      }
      runColour = colour
      runStart = x
    }
  }
  if (stage === "full") drawPowerGemImpactStar(graphics, to, ramp, bright)
}

function drawPowerGemImpactStar(
  graphics: Phaser.GameObjects.Graphics,
  centre: { x: number; y: number },
  ramp: PowerGemRamp,
  bright: boolean
) {
  const x = Math.round(centre.x)
  const y = Math.round(centre.y)
  const reach = bright ? 8 : 6
  for (let offset = -reach; offset <= reach; offset++) {
    const distance = Math.abs(offset)
    graphics.fillStyle(
      distance <= 2 ? ramp.shine : distance < reach - 1 ? ramp.light : ramp.mid,
      1
    )
    graphics.fillRect(x + offset, y, 1, 2)
    graphics.fillRect(x, y + offset, 2, 1)
  }
  graphics.fillStyle(ramp.light, 1)
  for (const [dx, dy] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ]) {
    graphics.fillRect(x + dx, y + dy, 1, 1)
  }
}

const powerGemAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const [casterX, casterY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, args.flip)
  const [targetX, targetY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const formation =
    (args.data?.gemCount ?? 4) > 4
      ? POWER_GEM_FORMATIONS[1]
      : POWER_GEM_FORMATIONS[0]
  const centreX = casterX + POWER_GEM_CENTRE_OFFSET.x
  const centreY = casterY + POWER_GEM_CENTRE_OFFSET.y
  formation.forEach(({ dx, dy, colour }, gemIndex) => {
    const isBehindCaster = dy < 0 || (dx < 0 && dy <= 0)
    const depth = isBehindCaster ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY
    const gemPosition = { x: centreX + dx, y: centreY + dy }
    const aim = {
      x: targetX,
      y:
        targetY +
        POWER_GEM_TARGET_OFFSET_Y +
        (gemIndex - (formation.length - 1) / 2) * POWER_GEM_AIM_SPREAD
    }
    const fireMs =
      POWER_GEM_FIRST_BEAM_MS + gemIndex * POWER_GEM_BEAM_STAGGER_MS
    const beamEndMs = fireMs + POWER_GEM_BEAM_FRAMES * VFX_FRAME_MS
    const spawnMs = POWER_GEM_SPAWN_MS + gemIndex * POWER_GEM_SPAWN_STAGGER_MS

    scene.time.delayedCall(spawnMs, () => {
      const animationKey = `POWER_GEM_${colour}`
      const gem = scene.add
        .sprite(
          gemPosition.x,
          gemPosition.y,
          "abilities",
          `${animationKey}/000.png`
        )
        .setScale(2)
        .setDepth(depth)
      scene.abilitiesVfxGroup?.add(gem)
      if (!REDUCED_MOTION && scene.anims.exists(animationKey)) {
        gem.anims.play({
          key: animationKey,
          frameRate: POWER_GEM_SHINE_FRAME_RATE,
          repeat: -1
        })
      }
      scene.time.delayedCall(beamEndMs - spawnMs, () => gem.setScale(1))
      scene.time.delayedCall(
        beamEndMs + POWER_GEM_SHRUNK_FRAMES * VFX_FRAME_MS - spawnMs,
        () => gem.destroy()
      )
    })

    playPixelFrames(
      scene,
      {
        x: 0,
        y: 0,
        delay: fireMs,
        duration: POWER_GEM_BEAM_FRAMES * VFX_FRAME_MS,
        depth
      },
      (graphics, _progress, elapsedMs) => {
        const frame = Math.round(elapsedMs / VFX_FRAME_MS)
        const stage: PowerGemBeamStage =
          frame < 3 ? "full" : frame === 3 ? "coreAndOutline" : "coreOnly"
        const bright = REDUCED_MOTION || frame % 2 === 0
        drawPowerGemBeam(
          graphics,
          gemPosition,
          aim,
          POWER_GEM_RAMPS[colour],
          stage,
          bright
        )
      }
    )
  })
}

// staggered across the room so the tiles shimmer instead of blinking in sync
function trickRoomTileColor(row: number, column: number, seconds: number) {
  const base = (row * 7 + column * 13 + row * column) % 5
  if (REDUCED_MOTION) {
    return { color: TRICK_ROOM_TILE_COLORS[base], next: 0, blend: 0, base }
  }
  const phase =
    seconds / TRICK_ROOM_DISCO_SECONDS + ((row * 3 + column * 5) % 4) / 4
  const step = Math.floor(phase)
  const blend = Math.min(1, Math.max(0, (phase - step - 0.6) / 0.4))
  return {
    color: TRICK_ROOM_TILE_COLORS[(base + step) % 5],
    next: TRICK_ROOM_TILE_COLORS[(base + step + 1) % 5],
    blend,
    base
  }
}

// a unit already tinted by another effect is left alone, and only the room's
// own tint is ever cleared
function trapInTrickRoom(
  scene: Phaser.Scene,
  pokemonsOnBoard: PokemonSprite[],
  caster: { x: number; y: number },
  room: { x: number; y: number }
) {
  const casterSprite = pokemonsOnBoard.find(
    (pokemon) =>
      pokemon.positionX === caster.x && pokemon.positionY === caster.y
  )
  const teamOf = (sprite: PokemonSprite | undefined) =>
    sprite && "team" in sprite.pokemon ? sprite.pokemon.team : undefined
  const trapped = pokemonsOnBoard.filter(
    (pokemon) =>
      Math.abs(pokemon.positionX - room.x) <= 1 &&
      Math.abs(pokemon.positionY - room.y) <= 1 &&
      teamOf(pokemon) !== teamOf(casterSprite) &&
      !pokemon.sprite.isTinted
  )
  trapped.forEach((pokemon) => pokemon.sprite.setTint(TRICK_ROOM_TRAPPED_TINT))
  scene.time.delayedCall(TRICK_ROOM_RISE + TRICK_ROOM_LINGER + 350, () =>
    trapped.forEach((pokemon) => {
      if (
        pokemon.sprite?.active &&
        pokemon.sprite.tintTopLeft === TRICK_ROOM_TRAPPED_TINT
      ) {
        pokemon.sprite.clearTint()
      }
    })
  )
}

function trickRoomAnimation(): AbilityAnimation {
  return ({
    scene,
    pokemonsOnBoard,
    positionX,
    positionY,
    targetX,
    targetY,
    flip
  }) => {
    const [x, y] = transformEntityCoordinates(targetX, targetY, flip)
    const room = scene.add
      .graphics({ x, y })
      .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
      .setAlpha(0)
    scene.abilitiesVfxGroup?.add(room)
    trapInTrickRoom(
      scene,
      pokemonsOnBoard,
      { x: positionX, y: positionY },
      { x: targetX, y: targetY }
    )
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: TRICK_ROOM_RISE,
      ease: "Sine.easeOut",
      onUpdate: (tween) => {
        const rise = (tween.getValue() ?? 0) as number
        room.setAlpha(rise)
        drawTrickRoom(
          room,
          Math.round(rise * TRICK_ROOM_WALL_HEIGHT),
          scene.time.now / 1000
        )
      },
      onComplete: () =>
        scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: TRICK_ROOM_LINGER,
          ease: "Sine.easeInOut",
          onUpdate: (tween) => {
            const sweep = (tween.getValue() ?? 0) as number
            room.setAlpha(1 - 0.25 * sweep)
            drawTrickRoom(
              room,
              TRICK_ROOM_WALL_HEIGHT,
              scene.time.now / 1000,
              sweep
            )
          },
          onComplete: () =>
            scene.tweens.add({
              targets: room,
              alpha: 0,
              duration: 350,
              ease: "Sine.easeIn",
              onComplete: () => room.destroy()
            })
        })
    })
  }
}

// seen from the board's angled camera, so walls stand straight up the screen
// and only the side walls' tops show. Everything is in art pixels
function drawTrickRoom(
  room: Phaser.GameObjects.Graphics,
  wallHeight: number,
  seconds: number,
  sweep?: number
) {
  const P = TRICK_ROOM_PIXEL
  const half = Math.round(TRICK_ROOM_HALF_SIZE / P)
  const thickness = TRICK_ROOM_WALL_THICKNESS
  const tile = TRICK_ROOM_TILE
  const block = (
    color: number,
    alpha: number,
    left: number,
    top: number,
    width = 1,
    height = 1
  ) => {
    if (width <= 0 || height <= 0 || alpha <= 0) return
    room.fillStyle(color, alpha)
    room.fillRect(left * P, top * P, width * P, height * P)
  }
  room.clear()

  const inner = half * 2
  const lastTile = TRICK_ROOM_GRID_TILES - 1

  // darker toward the back wall, so the floor recedes
  block(TRICK_ROOM_ACCENT, 0.16, -half, -half, inner, inner)
  for (let row = 0; row < TRICK_ROOM_GRID_TILES; row++) {
    const depth = 0.16 * (1 - row / lastTile)
    block(TRICK_ROOM_OUTLINE, depth, -half, -half + row * tile, inner, tile)
  }
  for (let line = 1; line < TRICK_ROOM_GRID_TILES; line++) {
    const offset = -half + line * tile
    block(TRICK_ROOM_GLARE, 0.22, offset, -half, 1, inner)
    block(TRICK_ROOM_GLARE, 0.22, -half, offset, inner, 1)
  }
  if (wallHeight <= 0) return

  const backTop = -half - wallHeight
  const frontTop = half - wallHeight

  // each wall reflects the floor rows nearest it, fading toward its top
  const wallFace = (
    top: number,
    footRow: number,
    rowStep: number,
    footAlpha: number,
    topAlpha: number
  ) => {
    for (let y = 0; y < wallHeight; y++) {
      const fromFoot = wallHeight - 1 - y
      if (fromFoot % tile === tile - 1) continue
      const row = footRow + rowStep * Math.floor(fromFoot / tile)
      const nearFoot = (y + 1) / wallHeight
      const alpha = topAlpha + (footAlpha - topAlpha) * nearFoot
      for (let column = 0; column < TRICK_ROOM_GRID_TILES; column++) {
        const { color, next, blend } = trickRoomTileColor(row, column, seconds)
        const left = -half + column * tile
        block(color, alpha * (1 - blend), left, top + y, tile - 1)
        block(next, alpha * blend, left, top + y, tile - 1)
      }
    }
  }
  wallFace(backTop, 0, 1, 0.85, 0.35)
  block(TRICK_ROOM_OUTLINE, 0.18, -half, backTop, inner, wallHeight)
  // the front wall is glass, faint so the units behind it stay visible
  wallFace(frontTop, lastTile, -1, 0.3, 0.12)
  block(TRICK_ROOM_GLARE, 0.06, -half, frontTop, inner, wallHeight)

  const streak = (
    top: number,
    column: number,
    width: number,
    alpha: number
  ) => {
    for (let y = 0; y < wallHeight; y++) {
      const start = column + (wallHeight - 1 - y)
      const left = Math.max(start, -half)
      const right = Math.min(start + width, half)
      block(TRICK_ROOM_GLARE, alpha, left, top + y, right - left)
    }
  }
  const backGlare = -half + Math.round(inner * 0.12)
  const frontGlare = -half + Math.round(inner * 0.62)
  streak(backTop, backGlare, 2, 0.18)
  streak(backTop, backGlare + 4, 1, 0.18)
  streak(frontTop, frontGlare, 2, 0.15)
  streak(frontTop, frontGlare + 4, 1, 0.15)
  if (sweep !== undefined) {
    const column = Math.round(
      -half - wallHeight + sweep * (inner + wallHeight)
    )
    const alpha = 0.4 * Math.sin(sweep * Math.PI)
    streak(backTop, column, 3, alpha)
    streak(frontTop, column, 3, alpha)
  }

  // one light from the top left for every face
  const outerLeft = -half - thickness
  const outerWidth = inner + thickness * 2
  const sideHeight = frontTop - backTop
  const backRim = backTop - thickness
  const frontRim = frontTop - thickness
  block(TRICK_ROOM_TOP, 0.6, outerLeft, backRim, outerWidth, thickness)
  block(TRICK_ROOM_TOP, 0.6, outerLeft, frontRim, outerWidth, thickness)
  block(TRICK_ROOM_TOP, 0.6, outerLeft, backTop, thickness, sideHeight)
  block(TRICK_ROOM_TOP, 0.6, half, backTop, thickness, sideHeight)
  block(TRICK_ROOM_TOP_LIGHT, 0.6, outerLeft, backRim, outerWidth)
  block(TRICK_ROOM_TOP_LIGHT, 0.5, outerLeft, frontRim, outerWidth)
  block(TRICK_ROOM_TOP_LIGHT, 0.5, outerLeft, backTop, 1, sideHeight)
  const rightEdge = half + thickness - 1
  block(TRICK_ROOM_FACE_DARK, 0.5, rightEdge, backTop, 1, sideHeight)
  block(TRICK_ROOM_FACE_DARK, 0.4, outerLeft, half - 1, outerWidth)
  // the back wall's top catches the most light
  block(TRICK_ROOM_ACCENT, 0.8, -half, backRim, inner)
  for (const [left, top] of [
    [outerLeft - 1, backRim - 1],
    [half, backRim - 1],
    [outerLeft - 1, frontRim - 1],
    [half, frontRim - 1]
  ]) {
    block(TRICK_ROOM_ACCENT, 0.95, left, top, 3, 3)
    block(TRICK_ROOM_GLARE, 0.9, left, top)
  }

  // one-pixel outline around the whole silhouette
  const outlineTop = backRim - 1
  const outlineHeight = half + 1 - outlineTop
  const outlineWidth = outerWidth + 2
  const outlineRight = half + thickness
  block(TRICK_ROOM_OUTLINE, 0.55, outerLeft - 1, outlineTop, outlineWidth)
  block(TRICK_ROOM_OUTLINE, 0.55, outerLeft - 1, half, outlineWidth)
  block(TRICK_ROOM_OUTLINE, 0.55, outerLeft - 1, outlineTop, 1, outlineHeight)
  block(TRICK_ROOM_OUTLINE, 0.55, outlineRight, outlineTop, 1, outlineHeight)
}

// the floor creeps in from the centre, and the walls rise once it has
function drawTrickRoomTiles(
  tiles: Phaser.GameObjects.Graphics,
  ripple: number,
  fade: number,
  seconds: number
) {
  const P = TRICK_ROOM_PIXEL
  const half = Math.round(TRICK_ROOM_HALF_SIZE / P)
  const tileSize = TRICK_ROOM_TILE
  const centre = (TRICK_ROOM_GRID_TILES - 1) / 2
  const block = (
    color: number,
    alpha: number,
    left: number,
    top: number,
    width = 1,
    height = 1
  ) => {
    if (alpha <= 0) return
    tiles.fillStyle(color, alpha)
    tiles.fillRect(left * P, top * P, width * P, height * P)
  }
  tiles.clear()
  for (let row = 0; row < TRICK_ROOM_GRID_TILES; row++) {
    for (let column = 0; column < TRICK_ROOM_GRID_TILES; column++) {
      const distance =
        Math.max(Math.abs(row - centre), Math.abs(column - centre)) /
        (centre + 0.5)
      // a wide, soft edge: tiles creep in rather than switching on
      const lit = Math.min(1, Math.max(0, (ripple - distance) * 2)) * fade
      if (lit === 0) continue
      const { color, next, blend, base } = trickRoomTileColor(
        row,
        column,
        seconds
      )
      const left = -half + column * tileSize
      const top = -half + row * tileSize
      const inner = tileSize - 1

      block(color, lit * 0.7 * (1 - blend), left, top, inner, inner)
      block(next, lit * 0.7 * blend, left, top, inner, inner)
      block(TRICK_ROOM_GLARE, lit * 0.45, left, top, inner, 1)
      block(TRICK_ROOM_GLARE, lit * 0.3, left, top + 1, 1, inner - 1)
      const edge = inner - 1
      block(TRICK_ROOM_OUTLINE, lit * 0.4, left + 1, top + edge, edge)
      block(TRICK_ROOM_OUTLINE, lit * 0.4, left + edge, top + 1, 1, edge - 1)
      for (let step = 0; step < 3; step++) {
        block(TRICK_ROOM_GLARE, lit * 0.35, left + 2 + step, top + 4 - step)
      }

      if (base === 0) {
        const twinkle = REDUCED_MOTION
          ? 0.6
          : 0.3 + 0.3 * Math.sin(seconds * 3 + row + column)
        const glint = lit * twinkle
        block(TRICK_ROOM_GLARE, glint, left - 1, top - 1)
        block(TRICK_ROOM_TOP_LIGHT, glint * 0.7, left - 2, top - 1)
        block(TRICK_ROOM_TOP_LIGHT, glint * 0.7, left, top - 1)
        block(TRICK_ROOM_TOP_LIGHT, glint * 0.7, left - 1, top - 2)
        block(TRICK_ROOM_TOP_LIGHT, glint * 0.7, left - 1, top)
      }
    }
  }
}

function trickRoomCastAnimation(): AbilityAnimation {
  const openRoom = trickRoomAnimation()
  return (args) => {
    const { scene, targetX, targetY, flip } = args
    const [x, y] = transformEntityCoordinates(targetX, targetY, flip)
    const tiles = scene.add
      .graphics({ x, y })
      .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    scene.abilitiesVfxGroup?.add(tiles)
    scene.tweens.addCounter({
      from: 0,
      // past 1 so the outer tiles have fully faded in before the walls rise
      to: 1.5,
      duration: TRICK_ROOM_TILES_MS,
      ease: "Sine.easeInOut",
      onUpdate: (tween) =>
        drawTrickRoomTiles(
          tiles,
          (tween.getValue() ?? 0) as number,
          1,
          scene.time.now / 1000
        ),
      onComplete: () => {
        openRoom(args)
        scene.tweens.addCounter({
          from: 1,
          to: 0,
          duration: TRICK_ROOM_RISE + TRICK_ROOM_LINGER,
          ease: "Sine.easeIn",
          onUpdate: (tween) =>
            drawTrickRoomTiles(
              tiles,
              1.5,
              (tween.getValue() ?? 0) as number,
              scene.time.now / 1000
            ),
          onComplete: () => tiles.destroy()
        })
      }
    })
  }
}

// in screen pixels: the stars rise from the dancer's feet to above its head
const VICTORY_DANCE_RISE_FROM = 30
const VICTORY_DANCE_RISE = 60
const VICTORY_DANCE_FADE_FIRST_FRAME = 15

function victoryDanceAnimation(): AbilityAnimation {
  return ({ scene, pokemonsOnBoard, positionX, positionY, flip }) => {
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    // the Wish casts it as units start walking, so it follows the dancer
    const dancer = spriteAt(pokemonsOnBoard, positionX, positionY)
    const stars = addAbilitySprite(scene, "VICTORY_DANCE", 0, [x, y], {
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
    if (!stars) return
    const lastFrame = stars.anims.getTotalFrames() - 1
    let fading = false
    const followDancer = () => {
      if (!stars.active) return
      const currentFrame = stars.anims.currentFrame
      if (!currentFrame) return
      const frameIndex = currentFrame.index - 1
      if (!fading && frameIndex >= VICTORY_DANCE_FADE_FIRST_FRAME) {
        fading = true
        scene.tweens.add({
          targets: stars,
          alpha: 0,
          duration: (lastFrame + 1 - frameIndex) * stars.anims.msPerFrame
        })
      }
      const rise = snapToVfxPixel(
        VICTORY_DANCE_RISE_FROM - (VICTORY_DANCE_RISE * frameIndex) / lastFrame
      )
      const centerX = dancer?.active ? dancer.x : x
      const centerY = (dancer?.active ? dancer.y : y) + rise
      stars.setPosition(centerX, centerY)
    }
    followDancer()
    scene.events.on(Phaser.Scenes.Events.UPDATE, followDancer)
    stars.once(Phaser.GameObjects.Events.DESTROY, () =>
      scene.events.off(Phaser.Scenes.Events.UPDATE, followDancer)
    )
  }
}

// effects played on a unit keep following it while it walks
function followUnit(
  scene: Phaser.Scene,
  effect: Phaser.GameObjects.Sprite,
  unit: PokemonSprite
) {
  const follow = () => {
    if (unit.active) effect.setPosition(unit.x, unit.y)
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, follow)
  effect.once(Phaser.GameObjects.Events.DESTROY, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, follow)
  )
}

function spriteAt(pokemons: PokemonSprite[], x: number, y: number) {
  return pokemons.find(
    (pokemon) => pokemon.positionX === x && pokemon.positionY === y
  )
}

// one effect on the unit the event comes from, following it while it walks
function onUnit(
  ability: Ability,
  options: AbilityAnimationOptions
): AbilityAnimation {
  return ({ scene, pokemonsOnBoard, positionX, positionY }) => {
    const unit = spriteAt(pokemonsOnBoard, positionX, positionY)
    if (!unit) return
    const position = [unit.x, unit.y]
    const effect = addAbilitySprite(scene, ability, 0, position, options)
    if (effect) followUnit(scene, effect, unit)
  }
}

const GHOST_SCALE = 1.8
const RITUAL_TINT = 0xc8a8f0
// one ghost per unit at a time, or frequent LUCK rituals would stack them
const ghostsOnUnits = new WeakMap<PokemonSprite, Phaser.GameObjects.Sprite>()

function playGhostOn(scene: GameScene | DebugScene, unit: PokemonSprite) {
  if (ghostsOnUnits.get(unit)?.active) return
  const position = [unit.x, unit.y]
  const effect = addAbilitySprite(scene, Ability.PHANTOM_FORCE, 0, position, {
    scale: GHOST_SCALE
  })
  if (!effect) return
  ghostsOnUnits.set(unit, effect)
  followUnit(scene, effect, unit)
}

// the event comes from one of the side's own units: every enemy loses
function ritualLossAnimation(): AbilityAnimation {
  return ({ scene, pokemonsOnBoard, positionX, positionY }) => {
    const teamOf = (sprite: PokemonSprite | undefined) =>
      sprite && "team" in sprite.pokemon ? sprite.pokemon.team : undefined
    const team = teamOf(spriteAt(pokemonsOnBoard, positionX, positionY))
    if (team === undefined) return
    pokemonsOnBoard
      .filter((pokemon) => {
        const enemyTeam = teamOf(pokemon)
        return enemyTeam !== undefined && enemyTeam !== team
      })
      .forEach((pokemon) => playGhostOn(scene, pokemon))
  }
}

// flies from the event's position to the unit at its target, homing in every
// frame so it still lands when that unit walks away mid-flight
function homingAnimation(options: {
  ability: string
  duration: number
  scale: number
  oriented?: boolean
  burst?: { ability: string; scale: number }
  // shown on the receiver for the whole flight: fades in, spins, fades out
  channel?: { ability: string; scale: number }
}): AbilityAnimation {
  const { ability, duration, scale, oriented, burst, channel } = options
  return ({
    scene,
    pokemonsOnBoard,
    positionX,
    positionY,
    targetX,
    targetY,
    flip,
    ap
  }) => {
    const start = transformEntityCoordinates(positionX, positionY, flip)
    const source = spriteAt(pokemonsOnBoard, positionX, positionY)
    const receiver = spriteAt(pokemonsOnBoard, targetX, targetY)
    const receiverStart = transformEntityCoordinates(targetX, targetY, flip)
    const receiverPosition = () =>
      receiver?.active ? [receiver.x, receiver.y] : receiverStart
    // both effects stay on their unit when it walks, not on the tile it left
    if (burst) {
      const effect = addAbilitySprite(scene, burst.ability, ap, start, {
        scale: burst.scale
      })
      if (effect && source) followUnit(scene, effect, source)
    }
    const flying = addAbilitySprite(scene, ability, ap, start, {
      scale,
      destroyOnComplete: false,
      animOptions: { repeat: -1 }
    })
    if (!flying) return
    const channeling =
      channel && receiver?.active
        ? addAbilitySprite(scene, channel.ability, ap, receiverPosition(), {
            scale: channel.scale,
            alpha: 0,
            destroyOnComplete: false,
            animOptions: { repeat: -1 }
          })
        : null
    if (channeling && receiver) {
      followUnit(scene, channeling, receiver)
      channeling.once(Phaser.GameObjects.Events.DESTROY, () =>
        scene.tweens.killTweensOf(channeling)
      )
      scene.tweens.add({ targets: channeling, alpha: 1, duration: 350 })
      if (!REDUCED_MOTION) {
        scene.tweens.add({
          targets: channeling,
          angle: 360,
          duration,
          repeat: -1
        })
      }
    }
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        const [endX, endY] = receiverPosition()
        const x = start[0] + (endX - start[0]) * progress
        const y = start[1] + (endY - start[1]) * progress
        if (oriented) {
          flying.setRotation(Math.atan2(endY - y, endX - x) + Math.PI / 2)
        }
        flying.setPosition(x, y)
      },
      onComplete: () => {
        flying.destroy()
        if (!channeling) return
        scene.tweens.add({
          targets: channeling,
          alpha: 0,
          duration: 450,
          onComplete: () => channeling.destroy()
        })
      }
    })
  }
}

// three chevrons sliding down: the usual "stat lowered" cue, here for the
// SPEED and casting a Trick Room takes away
function trickRoomSlowAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip }) => {
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    const chevrons = scene.add
      .graphics({ x, y: y - 40 })
      .setDepth(DEPTH.ABILITY)
    scene.abilitiesVfxGroup?.add(chevrons)
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 700,
      ease: "Sine.easeIn",
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        chevrons.clear()
        for (let row = 0; row < 3; row++) {
          const chevronY = row * 12 + progress * 24
          drawPixelPath(
            chevrons,
            [
              { x: -12, y: chevronY - 8 },
              { x: 0, y: chevronY },
              { x: 12, y: chevronY - 8 }
            ],
            [
              { grid: 4, size: 5, color: TRICK_ROOM_FACE, alpha: 1 - progress },
              { grid: 2, size: 2, color: TRICK_ROOM_TOP_LIGHT, alpha: 1 - progress }
            ]
          )
        }
      },
      onComplete: () => chevrons.destroy()
    })
  }
}

// aimed in screen space: a flipped board mirrors the vertical axis, so an angle
// taken from grid coordinates points diagonal shots the wrong way
function snipeShotProjectile(args: AbilityAnimationArgs, scale: number) {
  const { duration, tiles } = PROJECTILE_TIMINGS.SNIPE_SHOT
  const gridAngle = angleBetween(
    [args.positionX, args.positionY],
    [args.targetX, args.targetY]
  )
  const endX = args.positionX + Math.round(Math.cos(gridAngle) * tiles)
  const endY = args.positionY + Math.round(Math.sin(gridAngle) * tiles)
  const [startScreenX, startScreenY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    args.flip
  )
  const [endScreenX, endScreenY] = transformEntityCoordinates(
    endX,
    endY,
    args.flip
  )
  projectile({
    ability: "SNIPE_SHOT/projectile",
    scale,
    duration,
    rotation: Math.atan2(endScreenY - startScreenY, endScreenX - startScreenX),
    endCoords: [endX, endY, args.flip]
  })(args)
}

// the mark follows the unit it was put on, so it stays readable if it moves
function glaiveStrikeMarkAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip, pokemonsOnBoard }) => {
    const markedSprite = pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === positionX && sprite.positionY === positionY
    )
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    const snowflake = boardPlaneGraphics(scene, x, y)
    const sparkles = addAbilitySprite(scene, Ability.GLACIATE, 0, [x, y], {
      scale: 2,
      tint: GLAIVE_ICE_CYAN,
      destroyOnComplete: false,
      animOptions: { repeat: -1 }
    })

    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: GLAIVE_STRIKE_DELAY,
      ease: "Sine.easeOut",
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        if (markedSprite?.active) {
          snowflake.setPosition(markedSprite.x, markedSprite.y)
          sparkles?.setPosition(markedSprite.x, markedSprite.y)
        }
        snowflake.clear()
        glaiveSnowflakePaths(8 + progress * 36).forEach((path) =>
          drawPixelPath(snowflake, path, [
            { grid: 6, size: 6, color: GLAIVE_ICE_DEEP, alpha: 0.4 },
            { grid: 3, size: 3, color: GLAIVE_ICE_WHITE, alpha: 0.9 }
          ])
        )
      },
      onComplete: () => {
        snowflake.destroy()
        sparkles?.destroy()
      }
    })
  }
}

function glaiveSnowflakePaths(armLength: number) {
  const point = (angle: number, distance: number, from = { x: 0, y: 0 }) => ({
    x: from.x + Math.cos(angle) * distance,
    y: from.y + Math.sin(angle) * distance
  })
  return range(0, 5).flatMap((arm) => {
    const angle = (arm * Math.PI) / 3
    const branchRoot = point(angle, armLength * 0.6)
    return [
      [point(angle, 0), point(angle, armLength)],
      [branchRoot, point(angle + Math.PI / 4, armLength * 0.3, branchRoot)],
      [branchRoot, point(angle - Math.PI / 4, armLength * 0.3, branchRoot)]
    ]
  })
}

function glaiveStrikeSwordAnimation(): AbilityAnimation {
  return ({ scene, positionX, positionY, flip }) => {
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    const sword = addAbilitySprite(
      scene,
      "SACRED_SWORD",
      0,
      [x, y - GLAIVE_SWORD_DROP_HEIGHT],
      {
        origin: [0.5, 0.2],
        rotation: Math.PI,
        scale: 2.5,
        tint: GLAIVE_ICE_CYAN,
        alpha: 0,
        destroyOnComplete: false,
        animOptions: { repeat: -1 }
      }
    )
    if (!sword) return

    const trail = scene.add
      .graphics()
      .setDepth(DEPTH.ABILITY)
      .setBlendMode(Phaser.BlendModes.ADD)
    scene.abilitiesVfxGroup?.add(trail)

    scene.tweens.add({
      targets: sword,
      y,
      alpha: 1,
      duration: GLAIVE_STRIKE_SWORD_FALL_DURATION,
      ease: "Quad.easeIn",
      onUpdate: () => {
        const travelled = sword.y - (y - GLAIVE_SWORD_DROP_HEIGHT)
        trail.clear()
        trail.fillStyle(GLAIVE_ICE_CYAN, 0.35)
        trail.fillRect(x - 6, sword.y - travelled, 12, travelled)
        trail.fillStyle(GLAIVE_ICE_WHITE, 0.7)
        trail.fillRect(x - 2, sword.y - travelled, 4, travelled)
      },
      onComplete: () => {
        trail.destroy()
        scene.tweens.add({
          targets: sword,
          x: x + 2,
          duration: 40,
          yoyo: true,
          repeat: -1
        })
        scene.time.delayedCall(GLAIVE_STRIKE_SHATTER_DELAY, () => {
          scene.tweens.killTweensOf(sword)
          sword.destroy()
          glaiveStrikeShatter(scene, x, y)
        })
      }
    })
  }
}

function glaiveStrikeShatter(
  scene: GameScene | DebugScene,
  x: number,
  y: number
) {
  // ICICLE_CRASH is drawn converging onto its target, reversed it shatters outwards
  addAbilitySprite(scene, Ability.ICICLE_CRASH, 0, [x, y], {
    scale: 2.5
  })?.playReverse(Ability.ICICLE_CRASH)
}

function boardPlaneGraphics(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number
) {
  const graphics = scene.add
    .graphics({ x: centerX, y: centerY })
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    .setBlendMode(Phaser.BlendModes.ADD)
  graphics.setScale(1, BOARD_PLANE_FLATTEN)
  scene.abilitiesVfxGroup?.add(graphics)
  return graphics
}

/* the shockwave: rings collapsing inwards or blasting outwards, staggered so
   the field reads as several pulses rather than one line */
function magnetosphereRings(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  attracting: boolean,
  core: number,
  tint: number,
  fieldRadius: number
) {
  for (let ring = 0; ring < MAGNETOSPHERE_RINGS; ring++) {
    const graphics = boardPlaneGraphics(scene, centerX, centerY)
    scene.tweens.addCounter({
      from: attracting ? 1 : 0,
      to: attracting ? 0 : 1,
      duration: MAGNETOSPHERE_FIELD_DURATION,
      delay: ring * 140,
      ease: attracting ? "Cubic.easeIn" : "Cubic.easeOut",
      onUpdate: (tween) => {
        const progress = (tween.getValue() ?? 0) as number
        /* attracting tightens as it closes, so it is dim while wide and at its
           brightest the instant it snaps shut */
        const fade = attracting
          ? (0.4 + (1 - progress) * 0.6) * MAGNETOSPHERE_ATTRACT_INTENSITY
          : 1 - progress
        const radius = progress * fieldRadius
        graphics.clear()
        drawPixelPath(graphics, ringPoints(radius), [
          { grid: 8, size: 8, color: tint, alpha: fade * 0.3 },
          { grid: 4, size: 4, color: core, alpha: fade * 0.8 }
        ])
      },
      onComplete: () => graphics.destroy()
    })
  }
}

/* iron filings: pixel comets riding the field in or out, each with a tail */
function magnetosphereFilings(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  attracting: boolean,
  core: number,
  tint: number,
  count: number,
  fieldRadius: number
) {
  const TAIL = 7
  for (let filing = 0; filing < count; filing++) {
    const angle =
      (filing / count) * Math.PI * 2 + randomBetween(-20, 20) / 100
    const runner = scene.add
      .graphics()
      .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
      .setBlendMode(Phaser.BlendModes.ADD)
    scene.abilitiesVfxGroup?.add(runner)
    const head = { t: 0 }
    scene.tweens.add({
      targets: head,
      t: 1,
      duration: MAGNETOSPHERE_FIELD_DURATION,
      delay: randomBetween(0, 220),
      ease: attracting ? "Cubic.easeIn" : "Cubic.easeOut",
      onUpdate: () => {
        runner.clear()
        for (let step = 0; step < TAIL; step++) {
          const t = head.t - step * 0.045
          if (t < 0) continue
          const radius = (attracting ? 1 - t : t) * fieldRadius
          const size = VFX_PIXEL * (step === 0 ? 2 : 1.1)
          runner.fillStyle(
            step === 0 ? core : tint,
            (1 - step / TAIL) *
              0.75 *
              (attracting ? MAGNETOSPHERE_ATTRACT_INTENSITY : 1)
          )
          runner.fillRect(
            centerX + Math.cos(angle) * radius - size / 2,
            centerY +
              Math.sin(angle) * radius * BOARD_PLANE_FLATTEN -
              size / 2,
            size,
            size
          )
        }
      },
      onComplete: () => runner.destroy()
    })
  }
}

/* dipole arcs, bowed towards the magnet when attracting and away when
   repelling, so the direction of the force is legible without the motion */
function magnetosphereArcs(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  attracting: boolean,
  core: number,
  fieldRadius: number
) {
  const graphics = boardPlaneGraphics(scene, centerX, centerY)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: MAGNETOSPHERE_FIELD_DURATION,
    ease: "Sine.easeInOut",
    onUpdate: (tween) => {
      const progress = (tween.getValue() ?? 0) as number
      const spread = attracting ? 1 - progress : progress
      const arcAlpha =
        Math.sin(progress * Math.PI) *
        0.45 *
        (attracting ? MAGNETOSPHERE_ATTRACT_INTENSITY : 1)
      graphics.clear()
      for (let arc = 0; arc < MAGNETOSPHERE_ARCS; arc++) {
        const angle = (arc / MAGNETOSPHERE_ARCS) * Math.PI * 2
        const points = Array.from({ length: 13 }, (_, step) => {
          const along = step / 12
          const radius = along * fieldRadius * spread
          // bow sideways in the middle, the classic field line shape
          const bow = Math.sin(along * Math.PI) * 40 * (attracting ? -1 : 1)
          return {
            x: Math.cos(angle) * radius - Math.sin(angle) * bow,
            y: Math.sin(angle) * radius + Math.cos(angle) * bow
          }
        })
        drawPixelPath(graphics, points, [
          { grid: 4, size: 4, color: core, alpha: arcAlpha }
        ])
      }
    },
    onComplete: () => graphics.destroy()
  })
}

/* the payoff beat: repelling detonates at the magnet as the blast leaves,
   attracting slams shut once the field has finished dragging everything in */
function magnetosphereCoreFlash(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  attracting: boolean,
  core: number,
  tint: number
) {
  const graphics = boardPlaneGraphics(scene, centerX, centerY)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: MAGNETOSPHERE_FLASH_DURATION,
    delay: attracting
      ? MAGNETOSPHERE_FIELD_DURATION - MAGNETOSPHERE_FLASH_DURATION
      : 0,
    ease: "Cubic.easeOut",
    onUpdate: (tween) => {
      const progress = (tween.getValue() ?? 0) as number
      graphics.clear()
      const punch = attracting ? MAGNETOSPHERE_ATTRACT_INTENSITY : 1
      drawPixelPath(graphics, ringPoints(12 + progress * 52), [
        { grid: 6, size: 9, color: tint, alpha: (1 - progress) * 0.6 * punch },
        { grid: 3, size: 5, color: core, alpha: (1 - progress) * punch }
      ])
    },
    onComplete: () => graphics.destroy()
  })
}

function magnetosphereFieldAnimation(attracting: boolean): AbilityAnimation {
  // ap carries the reach in tiles, so the field is as wide as it actually pulls
  return ({ scene, positionX, positionY, flip, ap }: AbilityAnimationArgs) => {
    const [centerX, centerY] = transformEntityCoordinates(
      positionX,
      positionY,
      flip
    )
    const fieldRadius = Math.max(1, ap) * MAGNETOSPHERE_RADIUS_PER_RANGE
    const core = attracting
      ? MAGNETOSPHERE_ATTRACT_CORE
      : MAGNETOSPHERE_REPEL_CORE
    const tint = attracting
      ? MAGNETOSPHERE_ATTRACT_TINT
      : MAGNETOSPHERE_REPEL_TINT
    magnetosphereArcs(scene, centerX, centerY, attracting, core, fieldRadius)
    magnetosphereRings(
      scene,
      centerX,
      centerY,
      attracting,
      core,
      tint,
      fieldRadius
    )
    magnetosphereFilings(
      scene,
      centerX,
      centerY,
      attracting,
      core,
      tint,
      MAGNETOSPHERE_FILINGS,
      fieldRadius
    )
    magnetosphereCoreFlash(scene, centerX, centerY, attracting, core, tint)
  }
}

const BOARD_PLANE_FLATTEN = 0.55
const GRAND_IGNITION_CORNERS: [number, number][] = [
  [0, 0],
  [BOARD_WIDTH - 1, 0],
  [0, BOARD_HEIGHT - 1],
  [BOARD_WIDTH - 1, BOARD_HEIGHT - 1]
]

const GRAND_IGNITION_FLAME_BASE: [number, number] = [0.5, 1]
// EMBER frames keep 3 empty source rows under the flame
const GRAND_IGNITION_EMBER_BOTTOM_PADDING = 3
const GRAND_IGNITION_NEAR_CORNER_DROP = 26

function grandIgnitionCornerDrop(cornerPixelY: number, flip: boolean) {
  const [, centerPixelY] = transformEntityCoordinates(
    (BOARD_WIDTH - 1) / 2,
    (BOARD_HEIGHT - 1) / 2,
    flip
  )
  return cornerPixelY > centerPixelY ? GRAND_IGNITION_NEAR_CORNER_DROP : 0
}

function grandIgnitionFlame(
  scene: GameScene | DebugScene,
  x: number,
  groundY: number,
  width: number,
  height: number,
  phase: number,
  depth: number = DEPTH.ABILITY_MINOR
) {
  return addAbilitySprite(scene, "EMBER", 0, [x, groundY], {
    scale: [width, height],
    origin: GRAND_IGNITION_FLAME_BASE,
    depth,
    destroyOnComplete: false,
    animOptions: {
      repeat: -1,
      delay: phase,
      frameRate: randomBetween(11, 18)
    }
  })
}

function grandIgnitionWanderingFlame(
  scene: GameScene | DebugScene,
  x: number,
  groundY: number,
  width: number,
  height: number,
  depth: number
) {
  const anchorY = groundY + GRAND_IGNITION_EMBER_BOTTOM_PADDING * height
  const flame = grandIgnitionFlame(
    scene,
    x,
    anchorY,
    width,
    height,
    randomBetween(0, 500),
    depth
  )
  if (!flame) return
  scene.tweens.add({
    targets: flame,
    x: x + randomBetween(-7, 7),
    y: anchorY + randomBetween(-4, 4),
    duration: randomBetween(1500, 2900),
    yoyo: true,
    repeat: -1,
    ease: Phaser.Math.Easing.Sine.InOut
  })
}

function grandIgnitionSparks(
  scene: GameScene | DebugScene,
  x: number,
  groundY: number,
  count: number,
  spread: number
) {
  for (let i = 0; i < count; i++) {
    const spark = addAbilitySprite(
      scene,
      "EMBER",
      0,
      [x + randomBetween(-spread, spread), groundY],
      {
        scale: randomBetween(3, 6) / 10,
        depth: DEPTH.ABILITY,
        destroyOnComplete: false,
        animOptions: { repeat: -1 }
      }
    )
    if (!spark) continue
    scene.tweens.add({
      targets: spark,
      y: groundY - randomBetween(140, 300),
      x: spark.x + randomBetween(-50, 50),
      alpha: 0,
      duration: randomBetween(1100, 2000),
      delay: randomBetween(0, 500),
      ease: Phaser.Math.Easing.Sine.Out,
      onComplete: () => spark.destroy()
    })
  }
}

function grandIgnitionSmoke(
  scene: GameScene | DebugScene,
  x: number,
  groundY: number,
  scale: number
) {
  const smoke = addAbilitySprite(scene, "SMOKE", 0, [x, groundY - 20], {
    scale: scale * 0.6,
    depth: DEPTH.ABILITY_MINOR,
    tint: GRAND_IGNITION_SMOKE_TINT,
    alpha: 0,
    destroyOnComplete: false,
    animOptions: { repeat: -1, frameRate: randomBetween(4, 7) }
  })
  if (!smoke) return
  scene.tweens.add({
    targets: smoke,
    alpha: { from: 0, to: 0.22 },
    duration: 900,
    delay: randomBetween(0, 1200),
    yoyo: true,
    hold: 900,
    repeat: -1,
    ease: Phaser.Math.Easing.Sine.InOut
  })
  scene.tweens.add({
    targets: smoke,
    y: groundY - randomBetween(150, 230),
    x: x + randomBetween(-90, 90),
    scaleX: scale * 1.8,
    scaleY: scale * 1.8,
    angle: randomBetween(-25, 25),
    duration: 2700,
    delay: randomBetween(0, 1200),
    repeat: -1,
    ease: Phaser.Math.Easing.Sine.Out
  })
}

function grandIgnitionBoardCenter(flip: boolean) {
  return transformEntityCoordinates(
    (BOARD_WIDTH - 1) / 2,
    (BOARD_HEIGHT - 1) / 2,
    flip
  )
}

const grandIgnitionSigilRadius = () => (CELL_WIDTH * BOARD_WIDTH) / 2

const GRAND_IGNITION_EYE_TILT = 0.55
const GRAND_IGNITION_EYELID_HALF_HEIGHT = 0.5
const GRAND_IGNITION_IRIS_RADIUS = 0.44
const GRAND_IGNITION_COMMA_START = (235 * Math.PI) / 180
const GRAND_IGNITION_COMMA_SWEEP = (307 * Math.PI) / 180

function grandIgnitionEyeToPlane(x: number, y: number) {
  return { x, y: (y * GRAND_IGNITION_EYE_TILT) / BOARD_PLANE_FLATTEN }
}

function grandIgnitionEyelidPoint(radius: number, upper: boolean, t: number) {
  const halfHeight = radius * GRAND_IGNITION_EYELID_HALF_HEIGHT
  const lidRadius =
    (radius * radius + halfHeight * halfHeight) / (2 * halfHeight)
  const halfSweep = Math.asin(radius / lidRadius)
  const angle = -halfSweep + t * 2 * halfSweep
  const sag = lidRadius * Math.cos(angle) - (lidRadius - halfHeight)
  return grandIgnitionEyeToPlane(
    Math.sin(angle) * lidRadius,
    upper ? -sag : sag
  )
}

function grandIgnitionEyelidSagAt(radius: number, x: number) {
  if (Math.abs(x) >= radius) return 0
  const halfHeight = radius * GRAND_IGNITION_EYELID_HALF_HEIGHT
  const lidRadius =
    (radius * radius + halfHeight * halfHeight) / (2 * halfHeight)
  return Math.sqrt(lidRadius * lidRadius - x * x) - (lidRadius - halfHeight)
}

function grandIgnitionIrisPoint(radius: number, t: number) {
  const angle = t * Math.PI * 2
  const irisRadius = radius * GRAND_IGNITION_IRIS_RADIUS
  return grandIgnitionEyeToPlane(
    Math.cos(angle) * irisRadius,
    Math.sin(angle) * irisRadius
  )
}

// fitted to the swirl of the Wish icon: a thin tail at the upper left, thick
// along the bottom, curling over the top into the centre
function grandIgnitionCommaSpine(radius: number, t: number) {
  const irisRadius = radius * GRAND_IGNITION_IRIS_RADIUS
  const angle = GRAND_IGNITION_COMMA_START - GRAND_IGNITION_COMMA_SWEEP * t
  const distance =
    (0.58 - 0.5 * Phaser.Math.SmoothStep(t, 0.55, 1)) * irisRadius
  const thickness =
    (0.05 +
      0.15 * Phaser.Math.SmoothStep(t, 0, 0.4) -
      0.08 * Phaser.Math.SmoothStep(t, 0.65, 0.95)) *
    irisRadius
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    thickness
  }
}

function grandIgnitionCommaCells(radius: number, grid: number) {
  const STEPS = 300
  const tilt = GRAND_IGNITION_EYE_TILT
  const cells = new Map<string, { x: number; y: number }>()
  for (let step = 0; step <= STEPS; step++) {
    const { x, y, thickness } = grandIgnitionCommaSpine(radius, step / STEPS)
    const top = Math.floor(((y - thickness) * tilt) / grid)
    const bottom = Math.ceil(((y + thickness) * tilt) / grid)
    const left = Math.floor((x - thickness) / grid)
    const right = Math.ceil((x + thickness) / grid)
    for (let cellY = top; cellY <= bottom; cellY++) {
      for (let cellX = left; cellX <= right; cellX++) {
        const offsetX = cellX * grid - x
        const offsetY = (cellY * grid) / tilt - y
        if (offsetX ** 2 + offsetY ** 2 > thickness ** 2) continue
        cells.set(`${cellX},${cellY}`, { x: cellX, y: cellY })
      }
    }
  }
  const NEIGHBOURS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ]
  const toScreen = ({ x, y }: { x: number; y: number }) => ({
    x: x * grid,
    y: y * grid
  })
  return {
    body: [...cells.values()].map(toScreen),
    outline: [...cells.values()]
      .filter(({ x, y }) =>
        NEIGHBOURS.some(([dx, dy]) => !cells.has(`${x + dx},${y + dy}`))
      )
      .map(toScreen)
  }
}

type PlanePoint = { x: number; y: number }

function grandIgnitionIsInsideEye(radius: number, point: PlanePoint) {
  const eyeY = (point.y * BOARD_PLANE_FLATTEN) / GRAND_IGNITION_EYE_TILT
  return Math.abs(eyeY) < grandIgnitionEyelidSagAt(radius, point.x)
}

function grandIgnitionEyeEdgeDistance(radius: number, angle: number) {
  let inside = 0
  let outside = radius
  for (let step = 0; step < 24; step++) {
    const middle = (inside + outside) / 2
    const point = grandIgnitionEyeToPlane(
      Math.cos(angle) * middle,
      Math.sin(angle) * middle
    )
    if (grandIgnitionIsInsideEye(radius, point)) inside = middle
    else outside = middle
  }
  return inside
}

// drawn upright on screen, not flat on the ground: flattened, the tongues
// read as cracks
function grandIgnitionFlameTongue(
  radius: number,
  angle: number,
  length: number,
  width: number
) {
  const CURL = -0.3
  const STEPS = 80
  const edge = grandIgnitionEyeEdgeDistance(radius, angle)
  const base = grandIgnitionEyeToPlane(
    Math.cos(angle) * edge,
    Math.sin(angle) * edge
  )
  const baseY = base.y * BOARD_PLANE_FLATTEN
  const heading = Math.atan2(baseY, base.x)
  const [alongX, alongY] = [Math.cos(heading), Math.sin(heading)]
  const pointAt = (s: number, side: number): PlanePoint => {
    const halfWidth =
      width *
      Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + s * 1.1)), 0.6) *
      Math.pow(1 - s, 0.7)
    const lick =
      side > 0 ? width * 0.5 * Math.exp(-(((s - 0.5) / 0.13) ** 2)) : 0
    const sideways = CURL * length * s * s + side * (halfWidth + lick)
    const forward = s * length
    return {
      x: base.x + alongX * forward - alongY * sideways,
      y: (baseY + alongY * forward + alongX * sideways) / BOARD_PLANE_FLATTEN
    }
  }
  const outerSide = Array.from({ length: STEPS + 1 }, (_, step) =>
    pointAt(step / STEPS, 1)
  )
  const innerSide = Array.from({ length: STEPS + 1 }, (_, step) =>
    pointAt(step / STEPS, -1)
  )
  return {
    points: outerSide.concat(innerSide.reverse()),
    centerAt: (s: number) => pointAt(s, 0)
  }
}

function grandIgnitionMandalaRing(radius: number) {
  const RING_RADIUS = radius * 1.36
  const STEPS = 240
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const angle = (step / STEPS) * Math.PI * 2
    return grandIgnitionEyeToPlane(
      Math.cos(angle) * RING_RADIUS,
      Math.sin(angle) * RING_RADIUS
    )
  })
}

function grandIgnitionMandalaTongues(radius: number) {
  const TONGUES = 8
  return Array.from({ length: TONGUES }, (_, index) => {
    const angle = (index / TONGUES) * Math.PI * 2
    return [
      {
        ...grandIgnitionFlameTongue(radius, angle + Math.PI / TONGUES, 170, 48),
        long: true
      },
      { ...grandIgnitionFlameTongue(radius, angle, 105, 34), long: false }
    ]
  }).flat()
}

function grandIgnitionKeptRuns(
  points: PlanePoint[],
  keep: (point: PlanePoint) => boolean
) {
  const runs: PlanePoint[][] = []
  let run: PlanePoint[] = []
  points.forEach((point) => {
    if (keep(point)) {
      run.push(point)
      return
    }
    if (run.length > 1) runs.push(run)
    run = []
  })
  if (run.length > 1) runs.push(run)
  return runs
}

function grandIgnitionIsOnBoard(point: PlanePoint) {
  return (
    Math.abs(point.x) <= (CELL_WIDTH * BOARD_WIDTH) / 2 &&
    Math.abs(point.y * BOARD_PLANE_FLATTEN) <= (CELL_HEIGHT * BOARD_HEIGHT) / 2
  )
}

// drawn flat in screen space with the points tilted, so every pixel stays a
// square on the VFX_PIXEL grid instead of being squashed by a plane container
function grandIgnitionGroundLayer(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number
) {
  const graphics = scene.add
    .graphics({ x: centerX, y: centerY })
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0)
  scene.abilitiesVfxGroup?.add(graphics)
  return graphics
}

function fillGrandIgnitionCells(
  graphics: Phaser.GameObjects.Graphics,
  cells: Iterable<PlanePoint>,
  size: number,
  color: number,
  alpha: number
) {
  graphics.fillStyle(color, alpha)
  for (const { x, y } of cells) {
    graphics.fillRect(
      snapToVfxPixel(x - size / 2),
      snapToVfxPixel(y - size / 2),
      size,
      size
    )
  }
}

function grandIgnitionPathCells(points: PlanePoint[], grid: number) {
  const onScreen = points.map(({ x, y }) => ({
    x,
    y: y * BOARD_PLANE_FLATTEN
  }))
  const cells = new Map<string, PlanePoint>()
  samplePolyline(onScreen, grid / 2).forEach(({ x, y }) => {
    const cell = {
      x: Math.round(x / grid) * grid,
      y: Math.round(y / grid) * grid
    }
    cells.set(`${cell.x},${cell.y}`, cell)
  })
  return [...cells.values()]
}

function drawGrandIgnitionGroundPath(
  graphics: Phaser.GameObjects.Graphics,
  points: PlanePoint[],
  layers: PixelLayer[]
) {
  layers.forEach(({ grid, size, color, alpha }) =>
    fillGrandIgnitionCells(
      graphics,
      grandIgnitionPathCells(points, grid),
      size,
      color,
      alpha
    )
  )
}

const GRAND_IGNITION_WAVE_PALETTE = [0xfff7a0, 0xfff700, 0xffb01a, 0xff6a1a]
const GRAND_IGNITION_WAVE_CYCLE = [0, 1, 2, 3, 2, 1]
const GRAND_IGNITION_SIGIL_SHADOW = 0x5a2a8a
const GRAND_IGNITION_WAVE_BAND = 14
const GRAND_IGNITION_WAVE_PX_PER_MS = 0.09

function grandIgnitionColorWave(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  cells: (PlanePoint & { alpha: number })[]
) {
  const darkEdge = grandIgnitionGroundLayer(
    scene,
    centerX,
    centerY
  ).setBlendMode(Phaser.BlendModes.NORMAL)
  const cellKey = (x: number, y: number) =>
    `${snapToVfxPixel(x)},${snapToVfxPixel(y)}`
  const occupied = new Set(cells.map(({ x, y }) => cellKey(x, y)))
  cells.forEach(({ x, y, alpha }) => {
    if (occupied.has(cellKey(x, y + VFX_PIXEL))) return
    fillGrandIgnitionCells(
      darkEdge,
      [{ x, y: y + VFX_PIXEL }],
      VFX_PIXEL,
      GRAND_IGNITION_SIGIL_SHADOW,
      alpha
    )
  })
  const wave = grandIgnitionGroundLayer(scene, centerX, centerY).setBlendMode(
    Phaser.BlendModes.NORMAL
  )
  const alphas = [...new Set(cells.map(({ alpha }) => alpha))]
  const waveCells = cells.map((cell) => ({
    ...cell,
    alphaIndex: alphas.indexOf(cell.alpha),
    distanceFromEye: Math.hypot(cell.x, cell.y / BOARD_PLANE_FLATTEN)
  }))
  const cycleLength = GRAND_IGNITION_WAVE_CYCLE.length
  let lastFrame = -1
  const redraw = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 1000,
    repeat: -1,
    onUpdate: () => {
      if (!wave.scene) {
        redraw.remove()
        return
      }
      const frame = Math.floor(scene.time.now / VFX_FRAME_MS)
      if (frame === lastFrame) return
      lastFrame = frame
      const travelled = frame * VFX_FRAME_MS * GRAND_IGNITION_WAVE_PX_PER_MS
      const buckets = alphas.map(() =>
        GRAND_IGNITION_WAVE_PALETTE.map((): PlanePoint[] => [])
      )
      waveCells.forEach((cell) => {
        const band = Math.floor(
          (cell.distanceFromEye - travelled) / GRAND_IGNITION_WAVE_BAND
        )
        const colorIndex =
          GRAND_IGNITION_WAVE_CYCLE[
            ((band % cycleLength) + cycleLength) % cycleLength
          ]
        buckets[cell.alphaIndex][colorIndex].push(cell)
      })
      wave.clear()
      buckets.forEach((byColor, alphaIndex) =>
        byColor.forEach((bucket, colorIndex) =>
          fillGrandIgnitionCells(
            wave,
            bucket,
            VFX_PIXEL,
            GRAND_IGNITION_WAVE_PALETTE[colorIndex],
            alphas[alphaIndex]
          )
        )
      )
    }
  })
  return [darkEdge, wave]
}

function boardGroundPlane(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number
) {
  const plane = scene.add
    .container(centerX, centerY)
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    .setScale(1, BOARD_PLANE_FLATTEN)
  scene.abilitiesVfxGroup?.add(plane)
  const graphics = scene.add
    .graphics()
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0)
  plane.add(graphics)
  return graphics
}

function grandIgnitionLineRunner(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  pointAt: (t: number) => { x: number; y: number },
  duration: number
) {
  const pixel = VFX_PIXEL
  const TAIL = 7
  const runner = scene.add
    .graphics()
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    .setBlendMode(Phaser.BlendModes.ADD)
  scene.abilitiesVfxGroup?.add(runner)

  const head = { t: 0 }
  const tween = scene.tweens.add({
    targets: head,
    t: 1,
    duration,
    repeat: -1,
    repeatDelay: randomBetween(200, 900),
    ease: Phaser.Math.Easing.Sine.InOut,
    onUpdate: () => {
      runner.clear()
      for (let step = 0; step < TAIL; step++) {
        const t = head.t - step * 0.022
        if (t < 0) continue
        const point = pointAt(t)
        const size = pixel * (step === 0 ? 2.4 : 1.6)
        runner.fillStyle(
          step === 0 ? GRAND_IGNITION_ARC_CORE : GRAND_IGNITION_ARC_TINT,
          (1 - step / TAIL) * 0.85
        )
        runner.fillRect(
          centerX + point.x - size / 2,
          centerY + point.y * BOARD_PLANE_FLATTEN - size / 2,
          size,
          size
        )
      }
    }
  })
  return () => {
    tween.remove()
    runner.destroy()
  }
}

// the lines each torch draws on landing, wiped once the blaze ignites
const grandIgnitionTorchMarks = new WeakMap<
  GameScene | DebugScene,
  (() => void)[]
>()

// the last torch lands after the server already ignited the blaze
const GRAND_IGNITION_LATE_TORCH_MARK_WINDOW = 1500
const grandIgnitionIgnitedAt = new WeakMap<GameScene | DebugScene, number>()

function clearGrandIgnitionTorchMarks(scene: GameScene | DebugScene) {
  grandIgnitionIgnitedAt.set(scene, scene.time.now)
  grandIgnitionTorchMarks.get(scene)?.forEach((remove) => remove())
  grandIgnitionTorchMarks.delete(scene)
}

function grandIgnitionQuarterArc(
  scene: GameScene | DebugScene,
  cornerX: number,
  cornerY: number,
  flip: boolean
) {
  const ignitedAt = grandIgnitionIgnitedAt.get(scene)
  if (
    ignitedAt !== undefined &&
    scene.time.now - ignitedAt < GRAND_IGNITION_LATE_TORCH_MARK_WINDOW
  ) {
    return
  }
  const [centerX, centerY] = grandIgnitionBoardCenter(flip)
  const quarter = grandIgnitionGroundLayer(scene, centerX, centerY)
  const radius = grandIgnitionSigilRadius()
  const cornerLocal = {
    x: cornerX - centerX,
    y: (cornerY - centerY) / BOARD_PLANE_FLATTEN
  }
  const upperLid = cornerLocal.y < 0
  const [lidStart, lidEnd] = cornerLocal.x < 0 ? [0, 0.5] : [0.5, 1]
  const lidHalfPoint = (t: number) =>
    grandIgnitionEyelidPoint(
      radius,
      upperLid,
      lidStart + (lidEnd - lidStart) * t
    )
  const pixel = VFX_PIXEL
  const points = Array.from({ length: 33 }, (_, step) =>
    lidHalfPoint(step / 32)
  )
  drawGrandIgnitionGroundPath(quarter, points, [
    { grid: pixel, size: pixel, color: GRAND_IGNITION_ARC_CORE, alpha: 0.6 }
  ])

  const distanceToCorner = (point: { x: number; y: number }) =>
    Math.hypot(point.x - cornerLocal.x, point.y - cornerLocal.y)
  const arcEdge = points.reduce((nearest, point) =>
    distanceToCorner(point) < distanceToCorner(nearest) ? point : nearest
  )
  drawGrandIgnitionGroundPath(quarter, [arcEdge, cornerLocal], [
    { grid: pixel, size: pixel, color: GRAND_IGNITION_ARC_TINT, alpha: 0.45 }
  ])

  scene.tweens.add({
    targets: quarter,
    alpha: 1,
    duration: 520,
    ease: Phaser.Math.Easing.Cubic.Out
  })

  const stopLidRunner = grandIgnitionLineRunner(
    scene,
    centerX,
    centerY,
    lidHalfPoint,
    2600
  )
  const stopSpokeRunner = grandIgnitionLineRunner(
    scene,
    centerX,
    centerY,
    (t) => ({
      x: cornerLocal.x + (arcEdge.x - cornerLocal.x) * t,
      y: cornerLocal.y + (arcEdge.y - cornerLocal.y) * t
    }),
    1500
  )
  const marks = grandIgnitionTorchMarks.get(scene) ?? []
  marks.push(stopLidRunner, stopSpokeRunner, () => {
    scene.tweens.killTweensOf(quarter)
    quarter.destroy()
  })
  grandIgnitionTorchMarks.set(scene, marks)
}

function grandIgnitionSigil(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  radius: number
) {
  const pixel = VFX_PIXEL
  const PATH_STEPS = 64
  const pathPoints = (pointAt: (t: number) => { x: number; y: number }) =>
    Array.from({ length: PATH_STEPS + 1 }, (_, step) =>
      pointAt(step / PATH_STEPS)
    )
  const upperLid = (t: number) => grandIgnitionEyelidPoint(radius, true, t)
  const lowerLid = (t: number) => grandIgnitionEyelidPoint(radius, false, 1 - t)
  const iris = (t: number) => grandIgnitionIrisPoint(radius, t)

  grandIgnitionLineRunner(scene, centerX, centerY, upperLid, 3600)
  grandIgnitionLineRunner(scene, centerX, centerY, lowerLid, 3600)
  grandIgnitionLineRunner(scene, centerX, centerY, iris, 4200)

  const LINE_ALPHA = 0.9
  const RING_ALPHA = 0.75
  const COMMA_BODY_ALPHA = 0.5
  const waveCells: (PlanePoint & { alpha: number })[] = []
  const drawLine = (points: PlanePoint[], alpha: number) =>
    grandIgnitionPathCells(points, pixel).forEach((cell) =>
      waveCells.push({ ...cell, alpha })
    )

  ;[upperLid, lowerLid, iris].forEach((path) =>
    drawLine(pathPoints(path), LINE_ALPHA)
  )
  const outsideEyeOnBoard = (point: PlanePoint) =>
    !grandIgnitionIsInsideEye(radius, point) && grandIgnitionIsOnBoard(point)
  grandIgnitionMandalaTongues(radius).forEach(({ points }) =>
    grandIgnitionKeptRuns(points, outsideEyeOnBoard).forEach((run) =>
      drawLine(run, LINE_ALPHA)
    )
  )
  const mandalaRing = grandIgnitionMandalaRing(radius)
  grandIgnitionKeptRuns(mandalaRing, grandIgnitionIsOnBoard).forEach((run) =>
    drawLine(run, RING_ALPHA)
  )

  const comma = grandIgnitionCommaCells(radius, pixel)
  comma.body.forEach((cell) =>
    waveCells.push({ ...cell, alpha: COMMA_BODY_ALPHA })
  )
  comma.outline.forEach((cell) =>
    waveCells.push({ ...cell, alpha: LINE_ALPHA })
  )
  const waveLayers = grandIgnitionColorWave(scene, centerX, centerY, waveCells)

  scene.tweens.add({
    targets: waveLayers,
    alpha: { from: 0, to: 1 },
    duration: 700,
    ease: Phaser.Math.Easing.Cubic.Out
  })
}

const TOXIC_RESONANCE_BLOOM = 0x6b2fa0
const TOXIC_RESONANCE_BODY = 0x7ae582
const TOXIC_RESONANCE_CORE = 0xe8fff0
const TOXIC_RESONANCE_HARMONIC_BEAT = 4
// below 0.894 the diagonal neighbours fall outside a ring that does poison them
const TOXIC_RESONANCE_RING_TILT = 0.9

function toxicResonanceRing(
  scene: GameScene | DebugScene,
  centerX: number,
  centerY: number,
  radius: number,
  delay: number,
  duration: number,
  weight: number
) {
  const ring = scene.add
    .graphics({ x: centerX, y: centerY })
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
    .setBlendMode(Phaser.BlendModes.ADD)
  scene.abilitiesVfxGroup?.add(ring)
  drawPixelPath(ring, ringPoints(radius), [
    {
      grid: VFX_PIXEL * 6,
      size: VFX_PIXEL * 7 * weight,
      color: TOXIC_RESONANCE_BLOOM,
      alpha: 0.3
    },
    {
      grid: VFX_PIXEL * 4,
      size: VFX_PIXEL * 4.5 * weight,
      color: TOXIC_RESONANCE_BODY,
      alpha: 0.55
    },
    {
      grid: VFX_PIXEL * 2,
      size: VFX_PIXEL * 2.4 * weight,
      color: TOXIC_RESONANCE_CORE,
      alpha: 0.9
    }
  ])
  ring.setScale(0.25, 0.25 * TOXIC_RESONANCE_RING_TILT).setAlpha(0)
  scene.tweens.add({
    targets: ring,
    scaleX: 1,
    scaleY: TOXIC_RESONANCE_RING_TILT,
    alpha: { from: 0.95, to: 0 },
    delay,
    duration,
    ease: Phaser.Math.Easing.Cubic.Out,
    onComplete: () => ring.destroy()
  })
}

function toxicResonanceBeatMarks(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  beat: number
) {
  const marks = boardGroundPlane(scene, x, y - 6)
  const radius = 46
  for (let pip = 0; pip < TOXIC_RESONANCE_HARMONIC_BEAT; pip++) {
    const angle =
      (pip / TOXIC_RESONANCE_HARMONIC_BEAT) * Math.PI * 2 - Math.PI / 2
    const isLit = pip < beat
    marks.fillStyle(
      isLit ? TOXIC_RESONANCE_CORE : TOXIC_RESONANCE_BLOOM,
      isLit ? 0.95 : 0.3
    )
    const size = VFX_PIXEL * (isLit ? 4 : 2)
    marks.fillRect(
      Math.round((Math.cos(angle) * radius) / VFX_PIXEL) * VFX_PIXEL - size / 2,
      Math.round((Math.sin(angle) * radius) / VFX_PIXEL) * VFX_PIXEL - size / 2,
      size,
      size
    )
  }
  marks.setAlpha(0)
  scene.tweens.add({
    targets: marks,
    alpha: { from: 0.9, to: 0 },
    scale: { from: 0.85, to: 1.2 },
    duration: 1100,
    ease: Phaser.Math.Easing.Sine.Out,
    onComplete: () => marks.parentContainer?.destroy()
  })
}

function toxicResonanceReaction(
  args: AbilityAnimationArgs,
  radiusInCells: number,
  isHarmonic = false
) {
  const { scene, positionX, positionY, flip, pokemonsOnBoard } = args
  /* mirrors Board.getCellsInRadius: euclidean against radius + 0.5, not a
     chebyshev square, or the wave animates on units it never poisons */
  const reach = radiusInCells + 0.5
  pokemonsOnBoard.forEach((unit) => {
    const [dx, dy] = [unit.positionX - positionX, unit.positionY - positionY]
    if (dx * dx + dy * dy >= reach * reach) return
    const distance = Math.round(Math.hypot(dx, dy))
    const [unitX, unitY] = transformEntityCoordinates(
      unit.positionX,
      unit.positionY,
      flip
    )
    const isChampion = distance === 0
    scene.time.delayedCall(distance * 90, () => {
      addAbilitySprite(
        scene,
        isChampion ? Ability.ECHO : "SMOG",
        0,
        [unitX, unitY - 10],
        {
          scale: isChampion ? 2.4 : 1.6,
          depth: DEPTH.ABILITY_MINOR,
          tint: TOXIC_RESONANCE_BLOOM,
          alpha: 0.8
        }
      )
      const bubbles = isHarmonic ? 7 : 3
      for (let bubble = 0; bubble < bubbles; bubble++) {
        const drop = addAbilitySprite(
          scene,
          Ability.MUD_BUBBLE,
          0,
          [unitX + randomBetween(-22, 22), unitY + randomBetween(-6, 10)],
          {
            scale: randomBetween(6, 11) / 10,
            depth: DEPTH.ABILITY,
            tint: TOXIC_RESONANCE_BODY,
            destroyOnComplete: false
          }
        )
        if (!drop) continue
        scene.tweens.add({
          targets: drop,
          y: drop.y - randomBetween(34, 74),
          alpha: 0,
          duration: randomBetween(520, 900),
          delay: randomBetween(0, 180),
          ease: Phaser.Math.Easing.Sine.Out,
          onComplete: () => drop.destroy()
        })
      }
      if (!isHarmonic) return
      addAbilitySprite(scene, Ability.ECHO, 0, [unitX, unitY - 12], {
        scale: 2.2,
        depth: DEPTH.ABILITY_MAJOR,
        tint: TOXIC_RESONANCE_CORE,
        alpha: 0.9
      })
      for (let mote = 0; mote < 6; mote++) {
        toxicResonanceUplift(scene, unitX + randomBetween(-20, 20), unitY)
      }
    })
  })
}

function toxicResonanceUplift(
  scene: GameScene | DebugScene,
  x: number,
  y: number
) {
  const mote = scene.add
    .graphics({ x, y })
    .setDepth(DEPTH.ABILITY_MAJOR)
    .setBlendMode(Phaser.BlendModes.ADD)
  const size = VFX_PIXEL * randomBetween(2, 3)
  mote.fillStyle(TOXIC_RESONANCE_CORE, 0.9)
  mote.fillRect(-size / 2, -size / 2, size, size)
  scene.abilitiesVfxGroup?.add(mote)
  scene.tweens.add({
    targets: mote,
    x: x + randomBetween(-14, 14),
    y: y - randomBetween(60, 110),
    alpha: 0,
    duration: randomBetween(480, 780),
    delay: randomBetween(0, 200),
    ease: Phaser.Math.Easing.Sine.Out,
    onComplete: () => mote.destroy()
  })
}

function grandIgnitionMagicBlister(
  scene: GameScene | DebugScene,
  x: number,
  y: number
) {
  const blister = addAbilitySprite(scene, Ability.MYSTICAL_FIRE, 0, [x, y], {
    scale: randomBetween(15, 32) / 10,
    depth: DEPTH.ABILITY,
    animOptions: { frameRate: randomBetween(18, 26) }
  })
  if (!blister) return
  scene.tweens.add({
    targets: blister,
    y: y - randomBetween(30, 70),
    alpha: { from: 1, to: 0 },
    duration: randomBetween(500, 900),
    ease: Phaser.Math.Easing.Sine.Out
  })
}

function grandIgnitionArc(
  scene: GameScene | DebugScene,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  const length = Math.hypot(x1 - x0, y1 - y0)
  const [midX, midY] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const local = [
    { x: x0 - midX, y: y0 - midY },
    { x: x1 - midX, y: y1 - midY }
  ]
  const arc = scene.add
    .graphics({ x: midX, y: midY })
    .setDepth(DEPTH.ABILITY)
    .setBlendMode(Phaser.BlendModes.ADD)
  const weight = 1 + length / 220
  const pixel = VFX_PIXEL
  drawPixelPath(arc, local, [
    { grid: pixel * 4, size: pixel * 5 * weight, color: GRAND_IGNITION_ARC_BLOOM, alpha: 0.09 },
    { grid: pixel * 2, size: pixel * 3 * weight, color: GRAND_IGNITION_ARC_TINT, alpha: 0.24 },
    { grid: pixel, size: pixel * 1.5 * weight, color: GRAND_IGNITION_ARC_CORE, alpha: 0.7 }
  ])
  scene.abilitiesVfxGroup?.add(arc)

  arc.setScale(0.9)
  scene.tweens.add({
    targets: arc,
    alpha: 0,
    scale: 1.1,
    duration: randomBetween(260, 460),
    ease: Phaser.Math.Easing.Sine.Out,
    onComplete: () => arc.destroy()
  })
}

function grandIgnitionSpark(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  heading: number,
  distance: number,
  duration: number
) {
  const pixel = VFX_PIXEL
  const tail = randomBetween(4, 9) * pixel
  const [dx, dy] = [Math.cos(heading), Math.sin(heading)]
  const spark = scene.add
    .graphics({ x, y })
    .setDepth(DEPTH.ABILITY)
    .setBlendMode(Phaser.BlendModes.ADD)

  drawPixelPath(
    spark,
    [
      { x: -dx * tail, y: -dy * tail },
      { x: 0, y: 0 }
    ],
    [
      { grid: pixel * 2, size: pixel * 2.5, color: GRAND_IGNITION_ARC_BLOOM, alpha: 0.12 },
      { grid: pixel, size: pixel, color: GRAND_IGNITION_ARC_TINT, alpha: 0.5 }
    ]
  )
  spark.fillStyle(GRAND_IGNITION_ARC_CORE, 0.95)
  spark.fillRect(-pixel, -pixel, pixel * 2, pixel * 2)
  scene.abilitiesVfxGroup?.add(spark)

  scene.tweens.add({
    targets: spark,
    x: x + dx * distance,
    y: y + dy * distance,
    duration,
    ease: Phaser.Math.Easing.Cubic.Out
  })
  scene.tweens.add({
    targets: spark,
    alpha: 0,
    duration: duration * 0.5,
    delay: duration * 0.5,
    onComplete: () => spark.destroy()
  })
}

function grandIgnitionSparksInward(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  count: number,
  reach: number
) {
  for (let index = 0; index < count; index++) {
    const heading = Math.random() * Math.PI * 2
    scene.time.delayedCall(randomBetween(0, 260), () =>
      grandIgnitionSpark(
        scene,
        x + Math.cos(heading) * reach,
        y + Math.sin(heading) * reach * BOARD_PLANE_FLATTEN,
        heading + Math.PI,
        reach,
        randomBetween(280, 460)
      )
    )
  }
}

function grandIgnitionTorchFlame(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  size: number,
  flip: boolean
) {
  const groundY = y + 24 + grandIgnitionCornerDrop(y, flip)
  const depth = DEPTH.ABILITY_BELOW_POKEMON
  grandIgnitionFlame(scene, x, groundY, size * 0.9, size * 2.2, 0, depth)
  grandIgnitionFlame(
    scene,
    x - 16 * size * 0.4,
    groundY,
    size * 0.6,
    size * 1.4,
    210,
    depth
  )
  grandIgnitionFlame(
    scene,
    x + 15 * size * 0.4,
    groundY,
    size * 0.55,
    size * 1.6,
    390,
    depth
  )
  grandIgnitionSparks(scene, x, groundY, 6, 22 * size * 0.4)
  grandIgnitionSmoke(scene, x, groundY - size * 22, size * 0.5)
}

const grandIgnitionTorchAnimation =
  (litCorners: number) => (args: AbilityAnimationArgs) => {
  const { scene, positionX, positionY, targetX, targetY, flip } = args
  const [startX, startY] = transformEntityCoordinates(
    positionX,
    positionY,
    flip
  )
  const [endX, endY] = transformEntityCoordinates(targetX, targetY, flip)

  const torch = addAbilitySprite(scene, "FIRE/range", 0, [startX, startY], {
    textureKey: "attacks",
    scale: 2.5,
    depth: DEPTH.PROJECTILE,
    destroyOnComplete: false,
    animOptions: { repeat: -1 }
  })
  if (!torch) return

  scene.tweens.add({ targets: torch, x: endX, duration: 720, ease: "Linear" })
  scene.tweens.chain({
    targets: torch,
    tweens: [
      { angle: -25, duration: 360, ease: Phaser.Math.Easing.Sine.Out },
      { angle: 20, duration: 360, ease: Phaser.Math.Easing.Sine.In }
    ]
  })
  scene.tweens.chain({
    targets: torch,
    tweens: [
      {
        y: Math.min(startY, endY) - 150,
        duration: 360,
        ease: Phaser.Math.Easing.Quadratic.Out
      },
      { y: endY, duration: 360, ease: Phaser.Math.Easing.Quadratic.In }
    ],
    onComplete: () => {
      torch.destroy()
      const landingY = endY + 24 + grandIgnitionCornerDrop(endY, flip)
      addAbilitySprite(scene, Ability.TORCH_SONG, 0, [endX, landingY], {
        scale: [2.5, 4],
        origin: GRAND_IGNITION_FLAME_BASE,
        depth: DEPTH.ABILITY_BELOW_POKEMON
      })
      grandIgnitionTorchFlame(scene, endX, endY, 2.5, flip)
      scene.shakeCamera({ duration: 120, intensity: 0.003 })

      grandIgnitionSparksInward(scene, endX, landingY, 8 + litCorners * 2, 90)
      // the fourth arc is what closes the square, so every torch draws one
      scene.time.delayedCall(220, () =>
        grandIgnitionQuarterArc(scene, endX, endY, flip)
      )
    }
  })
}

/* a ring of FLOOD_WAVE sprites laid tangentially, crests facing outward, so each
   one is an arc segment instead of a spoke. The whole ring is built at unit
   radius inside a container and then scaled up, which grows the segments and the
   radius together — the seams never open, so it reads as one circular wave */
function highBreachingRing(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  segments: number,
  from: number,
  to: number,
  alpha: number,
  delay: number
) {
  const ring = scene.add
    .container(x, y)
    .setDepth(DEPTH.ABILITY_BELOW_POKEMON)
  scene.abilitiesVfxGroup?.add(ring)

  const radius = CELL_WIDTH * 0.9
  // arc length each segment must cover, plus overlap so the seams stay hidden
  const segmentWidth = ((2 * Math.PI * radius) / segments / CELL_WIDTH) * 1.6
  for (let step = 0; step < segments; step++) {
    const angle =
      (step / segments) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.1, 0.1)
    const segment = scene.add
      .sprite(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        "abilities",
        `FLOOD_WAVE/00${Phaser.Math.Between(0, 2)}.png`
      )
      .setOrigin(0.5, 0.5)
      // crest is drawn at the sprite's top, so this points it outward
      .setRotation(angle + Math.PI / 2)
      .setScale(segmentWidth, segmentWidth * Phaser.Math.FloatBetween(0.85, 1.1))
      .setAlpha(Phaser.Math.FloatBetween(0.8, 1))
    ring.add(segment)
  }

  ring.setScale(from, from * BOARD_PLANE_FLATTEN).setAlpha(0)
  scene.tweens.add({
    targets: ring,
    scaleX: to,
    scaleY: to * BOARD_PLANE_FLATTEN,
    delay,
    duration: 720,
    ease: Phaser.Math.Easing.Quadratic.Out,
    onComplete: () => ring.destroy(),
    onUpdate: (tween) => {
      ring.setAlpha(
        tween.progress < 0.18
          ? (tween.progress / 0.18) * alpha
          : (1 - (tween.progress - 0.18) / 0.82) * alpha
      )
    }
  })
}

/* HIGH_BREACHING crash: Dive's splash as the core of the impact, with two rings
   of wave sprites sweeping out of it to the tiles the crash reaches */
function highBreachingCrashAnimation(args: AbilityAnimationArgs) {
  const { scene, targetX, targetY, flip } = args
  const [x, y] = transformEntityCoordinates(targetX, targetY, flip)

  addAbilitySprite(scene, Ability.DIVE, 0, [x, y], {
    scale: [4, 4 * BOARD_PLANE_FLATTEN],
    depth: DEPTH.ABILITY_BELOW_POKEMON
  })
  // 12 segments is dense enough that the ring never shows its parts
  highBreachingRing(scene, x, y, 12, 0.6, 3.4, 1, 0)
  highBreachingRing(scene, x, y, 12, 0.5, 4.6, 0.55, 140)

  scene.shakeCamera({ duration: 300, intensity: 0.014 })
}

const toxicResonanceBeatAnimation =
  (beat: number) => (args: AbilityAnimationArgs) => {
    const { scene, positionX, positionY, flip } = args
    const [championX, championY] = transformEntityCoordinates(
      positionX,
      positionY,
      flip
    )
    addAbilitySprite(scene, Ability.ECHO, 0, [championX, championY - 10], {
      scale: 1.6 + beat * 0.7,
      depth: DEPTH.ABILITY,
      tint: TOXIC_RESONANCE_BODY
    })
    toxicResonanceBeatMarks(scene, championX, championY, beat)
    for (let ring = 0; ring < 3; ring++) {
      toxicResonanceRing(
        scene,
        championX,
        championY,
        CELL_WIDTH * (beat + 0.5),
        ring * 120,
        420 + beat * 90,
        1 - ring * 0.22
      )
    }
    toxicResonanceReaction(args, beat)
    scene.shakeCamera({ duration: 140, intensity: 0.002 * beat })
  }

function toxicResonanceHarmonicAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, flip } = args
  const [championX, championY] = transformEntityCoordinates(
    positionX,
    positionY,
    flip
  )

  {
    addAbilitySprite(scene, Ability.ECHO, 0, [championX, championY - 10], {
      scale: 5,
      depth: DEPTH.ABILITY_MAJOR,
      tint: TOXIC_RESONANCE_CORE
    })
    toxicResonanceBeatMarks(
      scene,
      championX,
      championY,
      TOXIC_RESONANCE_HARMONIC_BEAT
    )

    const [boardCenterX, boardCenterY] = transformEntityCoordinates(
      (BOARD_WIDTH - 1) / 2,
      (BOARD_HEIGHT - 1) / 2,
      flip
    )
    const wash = scene.add
      .rectangle(
        boardCenterX,
        boardCenterY,
        CELL_WIDTH * (BOARD_WIDTH + 1),
        CELL_HEIGHT * (BOARD_HEIGHT + 1),
        TOXIC_RESONANCE_BLOOM,
        0
      )
      .setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
      .setBlendMode(Phaser.BlendModes.ADD)
    scene.abilitiesVfxGroup?.add(wash)
    scene.tweens.add({
      targets: wash,
      alpha: { from: 0, to: 0.3 },
      duration: 500,
      yoyo: true,
      hold: 500,
      ease: Phaser.Math.Easing.Sine.InOut,
      onComplete: () => wash.destroy()
    })

    const RINGS = 5
    const reach = CELL_WIDTH * (BOARD_WIDTH + 1)
    for (let ring = 0; ring < RINGS; ring++) {
      toxicResonanceRing(
        scene,
        championX,
        championY,
        reach,
        ring * 190,
        1500,
        1.5 - ring * 0.18
      )
    }
    toxicResonanceReaction(args, BOARD_WIDTH + BOARD_HEIGHT, true)
    scene.shakeCamera({ duration: 900, intensity: 0.009 })
  }
}

function grandIgnitionBlazeAnimation(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const corners = GRAND_IGNITION_CORNERS.map(([x, y]) =>
    transformEntityCoordinates(x, y, flip)
  )
  const [centerX, centerY] = transformEntityCoordinates(
    (BOARD_WIDTH - 1) / 2,
    (BOARD_HEIGHT - 1) / 2,
    flip
  )

  clearGrandIgnitionTorchMarks(scene)
  corners.forEach(([x, y]) => grandIgnitionTorchFlame(scene, x, y, 5, flip))
  grandIgnitionSigil(scene, centerX, centerY, grandIgnitionSigilRadius())

  corners.forEach(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length]
    scene.time.delayedCall(index * 120, () =>
      grandIgnitionArc(scene, x, y, nextX, nextY)
    )
    scene.time.delayedCall(index * 120 + 200, () =>
      grandIgnitionArc(scene, x, y, centerX, centerY)
    )
  })

  const BURST_SPARKS = 34
  scene.time.delayedCall(560, () => {
    for (let spark = 0; spark < BURST_SPARKS; spark++) {
      const heading = (spark / BURST_SPARKS) * Math.PI * 2 + Math.random() * 0.2
      grandIgnitionSpark(
        scene,
        centerX,
        centerY,
        heading,
        randomBetween(220, 460),
        randomBetween(420, 760)
      )
    }
  })

  const flash = scene.add
    .rectangle(
      centerX,
      centerY,
      CELL_WIDTH * (BOARD_WIDTH + 1),
      CELL_HEIGHT * (BOARD_HEIGHT + 1),
      GRAND_IGNITION_MAGIC_TINT,
      0
    )
    .setDepth(DEPTH.BOARD_EFFECT_AIR_LEVEL)
    .setBlendMode(Phaser.BlendModes.ADD)
  scene.abilitiesVfxGroup?.add(flash)
  scene.tweens.add({
    targets: flash,
    alpha: { from: 0, to: 0.2 },
    duration: 900,
    delay: 400,
    yoyo: true,
    hold: 700,
    ease: Phaser.Math.Easing.Sine.InOut,
    onComplete: () => flash.destroy()
  })

  const radius = grandIgnitionSigilRadius()
  const INWARD_WAVE_STEP = 300
  const SWEEP_STEP = 900
  const cornerBearings = corners.map(([cornerX, cornerY]) =>
    Math.atan2(
      (cornerY - centerY) / BOARD_PLANE_FLATTEN,
      cornerX - centerX
    )
  )
  const sweepFromCorners = (angle: number) =>
    Math.min(
      ...cornerBearings.map((bearing) => {
        const delta = Math.abs(
          ((angle - bearing + Math.PI * 3) % (Math.PI * 2)) - Math.PI
        )
        return delta / Math.PI
      })
    )

  const commaSpine = (t: number) => {
    const { x, y } = grandIgnitionCommaSpine(radius, t)
    return grandIgnitionEyeToPlane(x, y)
  }
  const burningPaths = [
    {
      pointAt: (t: number) => grandIgnitionEyelidPoint(radius, true, t),
      flames: 12,
      size: 1.6,
      wave: 0
    },
    {
      pointAt: (t: number) => grandIgnitionEyelidPoint(radius, false, t),
      flames: 12,
      size: 1.6,
      wave: 0
    },
    {
      pointAt: (t: number) => grandIgnitionIrisPoint(radius, t),
      flames: 18,
      size: 1.25,
      wave: 1
    },
    { pointAt: commaSpine, flames: 10, size: 1.1, wave: 2 }
  ]
  burningPaths.forEach(({ pointAt, flames, size, wave }) => {
    for (let index = 0; index < flames; index++) {
      const t = Phaser.Math.Clamp(
        (index + 0.5 + randomBetween(-40, 40) / 100) / flames,
        0,
        1
      )
      const point = pointAt(t)
      const localX = point.x + randomBetween(-10, 10)
      const localY = point.y + randomBetween(-10, 10)
      const worldX = centerX + localX
      const worldY =
        centerY + localY * BOARD_PLANE_FLATTEN + randomBetween(-4, 6)
      const delay =
        wave * INWARD_WAVE_STEP +
        sweepFromCorners(Math.atan2(localY, localX)) * SWEEP_STEP +
        randomBetween(0, 120)
      scene.time.delayedCall(delay, () => {
        grandIgnitionWanderingFlame(
          scene,
          worldX,
          worldY,
          (size * randomBetween(80, 125)) / 100,
          (size * randomBetween(190, 260)) / 100,
          DEPTH.ABILITY_BELOW_POKEMON
        )
        if (index % 4 === 0) grandIgnitionSparks(scene, worldX, worldY, 2, 26)
        if (wave === 0 && index % 5 === 0) {
          grandIgnitionSmoke(scene, worldX, worldY - 60, 0.9)
        }
      })
    }
  })

  const RING_FLAME_SPACING = 64
  const RING_FLAME_TORCH_CLEARANCE = 90
  const ringFlameSpots: PlanePoint[] = []
  let untilNextRingFlame = RING_FLAME_SPACING / 2
  grandIgnitionMandalaRing(radius).forEach((point, index, ring) => {
    if (index === 0) return
    const previous = ring[index - 1]
    untilNextRingFlame -= Math.hypot(
      point.x - previous.x,
      (point.y - previous.y) * BOARD_PLANE_FLATTEN
    )
    if (untilNextRingFlame > 0) return
    untilNextRingFlame += RING_FLAME_SPACING
    ringFlameSpots.push(point)
  })
  ringFlameSpots.forEach((spot) => {
    const worldX = centerX + spot.x
    const worldY = centerY + spot.y * BOARD_PLANE_FLATTEN
    const nearTorch = corners.some(
      ([x, y]) =>
        Math.hypot(worldX - x, worldY - y) < RING_FLAME_TORCH_CLEARANCE
    )
    if (!grandIgnitionIsOnBoard(spot) || nearTorch) return
    scene.time.delayedCall(
      sweepFromCorners(Math.atan2(spot.y, spot.x)) * SWEEP_STEP * 0.6 +
        randomBetween(0, 120),
      () =>
        grandIgnitionWanderingFlame(
          scene,
          worldX,
          worldY,
          randomBetween(100, 140) / 100,
          randomBetween(230, 300) / 100,
          DEPTH.ABILITY_BELOW_POKEMON
        )
    )
  })

  const LONG_TONGUE_FLAME_STEPS = [0.3, 0.62, 1]
  const SHORT_TONGUE_FLAME_STEPS = [0.5, 1]
  const tongueFlames = grandIgnitionMandalaTongues(radius).flatMap(
    ({ centerAt, long }) =>
      (long ? LONG_TONGUE_FLAME_STEPS : SHORT_TONGUE_FLAME_STEPS).map(
        (step) => ({ spot: centerAt(step), tip: step === 1, long })
      )
  )
  tongueFlames.forEach(({ spot, tip, long }) => {
    if (!grandIgnitionIsOnBoard(spot)) return
    const worldX = centerX + spot.x
    const worldY = centerY + spot.y * BOARD_PLANE_FLATTEN
    const size = long ? 1.6 : 1.2
    scene.time.delayedCall(
      sweepFromCorners(Math.atan2(spot.y, spot.x)) * SWEEP_STEP * 0.8 +
        randomBetween(0, 120),
      () => {
        grandIgnitionWanderingFlame(
          scene,
          worldX,
          worldY,
          (size * randomBetween(90, 115)) / 100,
          (size * randomBetween(210, 260)) / 100,
          DEPTH.ABILITY_BELOW_POKEMON
        )
        if (tip) grandIgnitionSparks(scene, worldX, worldY, 2, 26)
        if (tip && long) grandIgnitionSmoke(scene, worldX, worldY - 60, 0.9)
      }
    )
  })

  const AIRBURST_COUNT = 40
  const [boardLeft, boardTop] = transformEntityCoordinates(0, 0, flip)
  const [boardRight, boardBottom] = transformEntityCoordinates(
    BOARD_WIDTH - 1,
    BOARD_HEIGHT - 1,
    flip
  )
  const randomPointInTheAir = (): [number, number] => [
    randomBetween(
      Math.min(boardLeft, boardRight) - 30,
      Math.max(boardLeft, boardRight) + 30
    ),
    randomBetween(
      Math.min(boardTop, boardBottom) - 140,
      Math.max(boardTop, boardBottom) - 40
    )
  ]
  scene.time.addEvent({
    delay: 110,
    repeat: AIRBURST_COUNT,
    callback: () => {
      const [x, y] = randomPointInTheAir()
      if (randomBetween(0, 3) === 0) {
        grandIgnitionMagicBlister(scene, x, y)
      } else {
        grandIgnitionSpark(
          scene,
          x,
          y,
          -Math.PI / 2 + (randomBetween(-45, 45) / 180) * Math.PI,
          randomBetween(80, 190),
          randomBetween(360, 620)
        )
      }
    }
  })

  scene.shakeCamera({ duration: 2200, intensity: 0.004 })
}

// the crystal's widest pose, in art pixels, relative to the frame centre
const CRYSTAL_ART = { width: 26, height: 27, centerX: -1, bottom: 14 }
// pink is recoloured to the stone, the shatter's blue shards with it
const CRYSTAL_TONE_BY_ART_COLOR: Record<string, number> = {
  "255,255,255": 3,
  "214,148,222": 2,
  "173,107,181": 1,
  "140,222,255": 2,
  "24,156,231": 1
}

function crystalAnimationKey(
  scene: AbilityAnimationArgs["scene"],
  baseKey: "CRYSTALLISE" | "CRYSTALLISE_SHATTER",
  stone: string
) {
  const key = `${baseKey}-${stone}`
  if (scene.anims.exists(key)) return key
  const base = scene.anims.get(baseKey)
  const tones: string[] | undefined =
    AWAKENING_FRAME_TONES[stone as keyof typeof AWAKENING_FRAME_TONES]
  if (!base || !tones) return null
  const images = base.frames.map((frame) =>
    readFramePixels(scene, "abilities", String(frame.textureFrame))
  )
  const { width, height } = images[0] ?? { width: 0, height: 0 }
  const texture = scene.textures.createCanvas(key, width * images.length, height)
  if (!texture) return null
  images.forEach((image, index) => {
    if (!image) return
    for (let i = 0; i < image.data.length; i += 4) {
      const tone =
        CRYSTAL_TONE_BY_ART_COLOR[image.data.subarray(i, i + 3).join(",")]
      if (tone === undefined || image.data[i + 3] === 0) continue
      const hex = parseInt(tones[tone].slice(1), 16)
      image.data.set([hex >> 16, (hex >> 8) & 255, hex & 255], i)
    }
    texture.context.putImageData(image, index * width, 0)
    texture.add(String(index), 0, index * width, 0, width, height)
  })
  texture.refresh()
  scene.anims.create({
    key,
    frames: images.map((_, index) => ({ key, frame: String(index) })),
    frameRate: base.frameRate
  })
  return key
}

export function displayCrystallisation(
  scene: AbilityAnimationArgs["scene"],
  holder: PokemonSprite,
  baseKey: "CRYSTALLISE" | "CRYSTALLISE_SHATTER",
  stone: string
) {
  const key = crystalAnimationKey(scene, baseKey, stone)
  if (!key) return
  const { sprite: unit } = holder
  const frame = unit.frame
  const unitScale = unit.scaleX * holder.scaleX
  const unitWidth = frame.cutWidth * unitScale
  const unitHeight = frame.cutHeight * unitScale
  const unitCenterX =
    unit.x * holder.scaleX +
    (frame.x + frame.cutWidth / 2 - frame.realWidth * unit.originX) * unitScale
  const feetY =
    unit.y * holder.scaleY +
    (frame.y + frame.cutHeight - frame.realHeight * unit.originY) * unitScale

  let scale = 3
  while (
    scale < 8 &&
    (CRYSTAL_ART.width * scale < unitWidth + 8 ||
      CRYSTAL_ART.height * scale < unitHeight + 12)
  ) {
    scale++
  }
  const position = () => ({
    x: holder.x + unitCenterX - CRYSTAL_ART.centerX * scale,
    y: holder.y + feetY + 2 * scale - CRYSTAL_ART.bottom * scale
  })
  const crystal = addAbilitySprite(
    scene,
    key,
    0,
    [position().x, position().y],
    { scale, textureKey: key, frame: "0" }
  )
  if (crystal) followEveryFrame(scene, crystal, position)
}

export function addAbilitySprite(
  scene: GameScene | DebugScene,
  ability: Ability | string,
  ap: number,
  position: number[],
  options: AbilityAnimationOptions = {}
) {
  const frame = options.frame ?? `${ability}/000.png`
  const textureKey = options.textureKey ?? "abilities"

  if (
    !scene.textures.exists(textureKey) ||
    !scene.textures.get(textureKey).has(frame)
  ) {
    logger.warn(`Missing frame "${frame}" in texture "${textureKey}"`)
    return null
  }

  if (ability && !scene.anims.exists(ability)) {
    logger.warn(`Missing animation: ${ability}`)
    return null
  }

  const sprite = scene.add.sprite(position[0], position[1], textureKey, frame)
  scene.abilitiesVfxGroup?.add(sprite)

  const {
    origin,
    scale,
    depth,
    tint,
    tintFill,
    rotation,
    angle,
    alpha,
    flipX,
    flipY,
    destroyOnComplete = true,
    animOptions = {}
  } = options
  sprite.setOrigin(
    ...(Array.isArray(origin)
      ? origin
      : origin !== undefined
        ? [origin]
        : [0.5, 0.5])
  )
  const scaleX = max(10)(
    (Array.isArray(scale) ? scale[0] : (scale ?? 2)) * (1 + ap / 200)
  )
  const scaleY = max(10)(
    (Array.isArray(scale) ? scale[1] : (scale ?? 2)) * (1 + ap / 200)
  )
  sprite.setScale(scaleX, scaleY)
  sprite.setDepth(depth ?? DEPTH.ABILITY)
  if (tint) sprite.setTint(tint)
  if (tintFill) {
    sprite.setTint(tintFill).setTintMode(Phaser.TintModes.FILL)
  }
  if (rotation !== undefined) sprite.setRotation(rotation)
  if (angle !== undefined) sprite.setAngle(angle)
  if (alpha !== undefined) sprite.setAlpha(alpha)
  if (flipX) sprite.flipX = true
  if (flipY) sprite.flipY = true
  if (destroyOnComplete) {
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      sprite.destroy()
    })
  }

  if (ability) sprite.play({ key: ability, ...animOptions })
  return sprite
}

const staticAnimation: AbilityAnimationMaker<{ x: number; y: number }> =
  (options) => (args) => {
    let rotation = options.rotation
    if (options?.oriented) {
      const coordinates = transformEntityCoordinates(
        args.positionX,
        args.positionY,
        args.flip
      )
      const coordinatesTarget = transformEntityCoordinates(
        args.targetX,
        args.targetY,
        args.flip
      )
      rotation = angleBetween(coordinates, coordinatesTarget) + (rotation ?? 0)
    }

    const delay = options.delay ?? args.delay ?? 0
    setTimeout(() => {
      addAbilitySprite(
        args.scene,
        options.ability ?? args.ability,
        args.ap,
        [
          options.x + (options?.positionOffset?.[0] ?? 0),
          options.y + (options?.positionOffset?.[1] ?? 0)
        ],
        { ...options, rotation }
      )
    }, delay)
  }

const onCaster: AbilityAnimationMaker = (options) => (args) => {
  const [x, y] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, args.flip)
  return staticAnimation({ x, y, ...options })(args)
}

// drawn on the unit's sprite and moving with it: the unit can still be on
// its way to the cell it already holds on the server
const onHolder =
  (scale: number): AbilityAnimation =>
  (args) => {
    const holder = args.pokemonsOnBoard[0]
    if (!holder?.active) return onCaster({ scale })(args)
    const sprite = addAbilitySprite(
      args.scene,
      args.ability,
      args.ap,
      [holder.x, holder.y],
      { scale }
    )
    if (sprite) {
      followEveryFrame(args.scene, sprite, () => ({ x: holder.x, y: holder.y }))
    }
  }

// Mega Sableye's chest crystal, dark to light
const GEM_SHIELD_CRYSTAL_TONES = [0x940045, 0xda1a31, 0xff6e91]
// photosensitivity: under 3 colour changes per second
const GEM_SHIELD_STEP_MS = 400
const GEM_SHIELD_RELEASE_STEP_MS = 80
const GEM_SHIELD_RELEASE_SHARES = [1, 0.66, 0.32]
const gemShieldCrystalCleanups = new WeakMap<PokemonSprite, () => void>()

function gemShieldCrystalFrame(
  scene: AbilityAnimationArgs["scene"],
  textureKey: string,
  frameName: string,
  synergy: Synergy,
  share: number
) {
  return derivedFrameTexture(
    scene,
    textureKey,
    frameName,
    `gem-shield-${synergy}-${share}`,
    (pixels) => {
      const base = Phaser.Display.Color.HexStringToColor(
        SYNERGY_COLORS[synergy]
      )
      const shades = [
        [base.red * 0.5, base.green * 0.5, base.blue * 0.5],
        [base.red, base.green, base.blue],
        [base.red, base.green, base.blue].map((c) => c + (255 - c) * 0.55)
      ]
      for (let i = 0; i < pixels.length; i += 4) {
        const colour = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]
        const toneIndex = GEM_SHIELD_CRYSTAL_TONES.indexOf(colour)
        if (toneIndex < 0 || pixels[i + 3] === 0) {
          pixels[i + 3] = 0
          continue
        }
        for (let channel = 0; channel < 3; channel++) {
          pixels[i + channel] =
            pixels[i + channel] * (1 - share) +
            shades[toneIndex][channel] * share
        }
      }
    }
  )
}

// the crystal cycles through the caster's synergy colours while the shield
// holds, then fades back in steps once it is gone
const gemShieldAnimation: AbilityAnimation = (args) => {
  const caster =
    args.pokemonsOnBoard.find(({ id }) => id === args.casterId) ??
    args.pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.positionX &&
        sprite.positionY === args.positionY
    )
  if (!caster) return
  gemShieldCrystalCleanups.get(caster)?.()
  const synergies = [...caster.pokemon.types.values()]
  if (synergies.length === 0) return
  const synergyLevels =
    "room" in args.scene
      ? args.scene.room?.state.players.get(caster.playerId)?.synergies
      : undefined
  const strongest = synergies.reduce((best, synergy) =>
    (synergyLevels?.get(synergy) ?? 0) > (synergyLevels?.get(best) ?? 0)
      ? synergy
      : best
  )
  const order = REDUCED_MOTION
    ? [strongest]
    : [...synergies.filter((synergy) => synergy !== strongest), strongest]
  const crystal = args.scene.add.image(0, 0, caster.sprite.texture.key)
  caster.addAt(crystal, caster.getIndex(caster.sprite) + 1)
  const startedAt = args.scene.time.now
  // the shield reaches the client in a later state patch than the cast
  const shieldArrivedAt = startedAt + GEM_SHIELD_STEP_MS
  let releasedAt: number | null = null
  const sync = () => {
    const sprite = caster.sprite
    if (!crystal.active || !caster.active || !sprite?.active) {
      cleanup()
      return
    }
    const now = args.scene.time.now
    if (
      releasedAt === null &&
      now >= shieldArrivedAt &&
      caster.pokemon.shield <= 0
    ) {
      releasedAt = now
    }
    const step = Math.floor(
      ((releasedAt ?? now) - startedAt) / GEM_SHIELD_STEP_MS
    )
    const releaseStep =
      releasedAt === null
        ? 0
        : Math.floor((now - releasedAt) / GEM_SHIELD_RELEASE_STEP_MS)
    if (releaseStep >= GEM_SHIELD_RELEASE_SHARES.length) {
      cleanup()
      return
    }
    const key = gemShieldCrystalFrame(
      args.scene,
      sprite.texture.key,
      sprite.frame.name,
      order[step % order.length],
      GEM_SHIELD_RELEASE_SHARES[releaseStep]
    )
    if (key && crystal.texture.key !== key) crystal.setTexture(key)
    crystal
      .setPosition(sprite.x, sprite.y)
      .setOrigin(sprite.originX, sprite.originY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setFlip(sprite.flipX, sprite.flipY)
      .setAngle(sprite.angle)
      .setAlpha(sprite.alpha)
      .setVisible(sprite.visible && key !== null)
  }
  const cleanup = () => {
    args.scene.events.off(Phaser.Scenes.Events.UPDATE, sync)
    gemShieldCrystalCleanups.delete(caster)
    crystal.destroy()
  }
  gemShieldCrystalCleanups.set(caster, cleanup)
  sync()
  args.scene.events.on(Phaser.Scenes.Events.UPDATE, sync)
}

const onTarget: AbilityAnimationMaker = (options) => (args) => {
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  return staticAnimation({ x, y, ...options })(args)
}

// the first frames of the sprite are the tail wipe, the rest is the dust
const DRAGON_TAIL_WIPE_LAST_FRAME = 6
const dragonTailDust: AbilityAnimation = (args) =>
  onTarget({
    ability: Ability.DRAGON_TAIL,
    scale: 2,
    animOptions: { startFrame: DRAGON_TAIL_WIPE_LAST_FRAME }
  })({ ...args, ap: 0 })

// the Circuit Cannon recipe: each sprite gets an additive glow copy, and the
// orb leaves an afterimage trail, so one spritesheet lands like a big hit
const DOUBLE_SHOCK_GLOW = 0xfff3a0
const DOUBLE_SHOCK_CHARGE_TINT = 0xffef5a
const DOUBLE_SHOCK_ORB_FRAME = `${Ability.DOUBLE_SHOCK}/003.png`
const DOUBLE_SHOCK_CHARGES = [
  { at: 0, scale: 1.5 },
  { at: 120, scale: 2 }
]
// the ball counts tiles as the server does, so a diagonal flies further
const reboundingBall: AbilityAnimation = (args) => {
  const { duration, tiles } = PROJECTILE_TIMINGS.REBOUNDING_BALL
  const dx = Math.abs(args.targetX - args.positionX)
  const dy = Math.abs(args.targetY - args.positionY)
  return projectile({
    distance: tiles * (Math.hypot(dx, dy) / (Math.max(dx, dy) || 1)),
    duration,
    scale: 1,
    ease: "Power2",
    tweenProps: { yoyo: true }
  })(args)
}

const DOUBLE_SHOCK_RELEASE_AT_MS = PROJECTILE_TIMINGS.DOUBLE_SHOCK.release
const DOUBLE_SHOCK_FLIGHT_MS = PROJECTILE_TIMINGS.DOUBLE_SHOCK.flight
const DOUBLE_SHOCK_TRAIL_INTERVAL = 18
const DOUBLE_SHOCK_TRAIL_FADE = 160
const DOUBLE_SHOCK_DASH_SHARE = 0.6
const DOUBLE_SHOCK_AFTERIMAGE_INTERVAL = 40
const DOUBLE_SHOCK_AFTERIMAGE_FADE = 220
const DOUBLE_SHOCK_HOLD_AFTER_LAST_HIT_MS = 120
const DOUBLE_SHOCK_HOP_MS = 200
const DOUBLE_SHOCK_HOP_HEIGHT = 16
const DOUBLE_SHOCK_FLASH_MS = 70
const DOUBLE_SHOCK_CHEST_OFFSET = 12
const DOUBLE_SHOCK_HITS = [
  { at: 0, scale: 2.5, offset: [-8, -4], flash: true, shake: 0.004 },
  { at: 100, scale: 2.5, offset: [8, 4], flash: false, shake: 0.004 }
]
const DOUBLE_SHOCK_EXECUTE_HIT = {
  at: PROJECTILE_TIMINGS.DOUBLE_SHOCK.executeAfter,
  scale: 3.5,
  offset: [0, 0],
  flash: true,
  shake: 0.008
}

function playGlowingDoubleShock(
  scene: AbilityAnimationArgs["scene"],
  position: () => Point,
  scale: number
) {
  const { x, y } = position()
  const glow = addAbilitySprite(scene, Ability.DOUBLE_SHOCK, 0, [x, y], {
    scale: scale * 1.6,
    tint: DOUBLE_SHOCK_GLOW,
    alpha: 0.45,
    depth: DEPTH.ABILITY - 1
  })
  glow?.setBlendMode(Phaser.BlendModes.ADD)
  const burst = addAbilitySprite(scene, Ability.DOUBLE_SHOCK, 0, [x, y], {
    scale
  })
  ;[glow, burst].forEach((sprite) => {
    if (sprite) followEveryFrame(scene, sprite, position)
  })
}

function flyDoubleShockOrb(
  scene: AbilityAnimationArgs["scene"],
  from: Point,
  to: () => Point,
  onArrive: () => void
) {
  if (!scene.textures.get("abilities").has(DOUBLE_SHOCK_ORB_FRAME)) {
    onArrive()
    return
  }
  const addOrbCopy = (position: Point) => {
    const copy = scene.add.sprite(
      position.x,
      position.y,
      "abilities",
      DOUBLE_SHOCK_ORB_FRAME
    )
    scene.abilitiesVfxGroup?.add(copy)
    return copy
  }
  const orb = addOrbCopy(from).setScale(1.5).setDepth(DEPTH.ABILITY)
  const glow = addOrbCopy(from)
    .setScale(2.4)
    .setTint(DOUBLE_SHOCK_GLOW)
    .setAlpha(0.45)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ABILITY - 1)
  const trail = scene.time.addEvent({
    delay: DOUBLE_SHOCK_TRAIL_INTERVAL,
    loop: true,
    callback: () => {
      const ghost = addOrbCopy({ x: orb.x, y: orb.y })
        .setScale(1.5)
        .setTint(DOUBLE_SHOCK_GLOW)
        .setAlpha(0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.ABILITY - 1)
      scene.tweens.add({
        targets: ghost,
        alpha: 0,
        scale: 0.4,
        duration: DOUBLE_SHOCK_TRAIL_FADE,
        onComplete: () => ghost.destroy()
      })
    }
  })
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: DOUBLE_SHOCK_FLIGHT_MS,
    ease: "Quad.easeIn",
    onUpdate: (tween) => {
      const progress = tween.getValue() ?? 0
      const end = to()
      const x = from.x + (end.x - from.x) * progress
      const y = from.y + (end.y - from.y) * progress
      orb.setPosition(x, y)
      glow.setPosition(x, y)
    },
    onComplete: () => {
      trail.remove()
      orb.destroy()
      glow.destroy()
      onArrive()
    }
  })
}

function addDoubleShockAfterimage(
  scene: AbilityAnimationArgs["scene"],
  caster: PokemonSprite
) {
  const body = caster.sprite
  if (!body) return
  const afterimage = scene.add
    .sprite(
      caster.x + body.x * caster.scaleX,
      caster.y + body.y * caster.scaleY,
      body.texture.key,
      body.frame.name
    )
    .setOrigin(body.originX, body.originY)
    .setScale(body.scaleX * caster.scaleX, body.scaleY * caster.scaleY)
    .setFlip(body.flipX, body.flipY)
    .setTint(DOUBLE_SHOCK_GLOW)
    .setAlpha(0.55)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(caster.depth)
  scene.abilitiesVfxGroup?.add(afterimage)
  scene.tweens.add({
    targets: afterimage,
    alpha: 0,
    duration: DOUBLE_SHOCK_AFTERIMAGE_FADE,
    onComplete: () => afterimage.destroy()
  })
}

function dashDoubleShockCaster(
  scene: AbilityAnimationArgs["scene"],
  caster: PokemonSprite | undefined,
  toward: Point,
  home: () => Point,
  holdMs: number
) {
  if (!caster?.active) return
  const start = { x: caster.x, y: caster.y }
  const afterimages = scene.time.addEvent({
    delay: DOUBLE_SHOCK_AFTERIMAGE_INTERVAL,
    loop: true,
    callback: () => {
      if (caster.active) addDoubleShockAfterimage(scene, caster)
    }
  })
  scene.tweens.add({
    targets: caster,
    x: start.x + (toward.x - start.x) * DOUBLE_SHOCK_DASH_SHARE,
    y: start.y + (toward.y - start.y) * DOUBLE_SHOCK_DASH_SHARE,
    duration: DOUBLE_SHOCK_FLIGHT_MS,
    ease: "Quad.easeIn",
    onComplete: () => {
      afterimages.remove()
      scene.time.delayedCall(holdMs, () =>
        hopDoubleShockCasterHome(scene, caster, home)
      )
    }
  })
}

function hopDoubleShockCasterHome(
  scene: AbilityAnimationArgs["scene"],
  caster: PokemonSprite,
  homeOf: () => Point
) {
  if (!caster.active) return
  const from = { x: caster.x, y: caster.y }
  const home = homeOf()
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: DOUBLE_SHOCK_HOP_MS,
    ease: "Sine.easeInOut",
    onUpdate: (tween) => {
      if (!caster.active) return
      const progress = tween.getValue() ?? 0
      const hop = Math.sin(progress * Math.PI) * DOUBLE_SHOCK_HOP_HEIGHT
      caster.setPosition(
        from.x + (home.x - from.x) * progress,
        from.y + (home.y - from.y) * progress - hop
      )
    },
    onComplete: () => {
      if (caster.active) caster.setPosition(home.x, home.y)
    }
  })
}

// a white copy laid over the unit, so the flash never touches its own tint
function flashDoubleShockTarget(
  scene: AbilityAnimationArgs["scene"],
  target: PokemonSprite | undefined
) {
  const body = target?.sprite
  if (!target?.active || !body) return
  const flash = scene.add
    .sprite(body.x, body.y, body.texture.key, body.frame.name)
    .setOrigin(body.originX, body.originY)
    .setScale(body.scaleX, body.scaleY)
    .setFlip(body.flipX, body.flipY)
    .setTint(0xffffff)
    .setTintMode(Phaser.TintModes.FILL)
  target.addAt(flash, target.getIndex(body) + 1)
  scene.time.delayedCall(DOUBLE_SHOCK_FLASH_MS, () => flash.destroy())
}

function tintDoubleShockCaster(
  scene: AbilityAnimationArgs["scene"],
  caster: PokemonSprite | undefined,
  duration: number
) {
  if (!caster?.sprite) return
  caster.sprite.setTint(DOUBLE_SHOCK_CHARGE_TINT)
  scene.time.delayedCall(duration, () => {
    if (caster.sprite?.tintTopLeft === DOUBLE_SHOCK_CHARGE_TINT) {
      caster.sprite.clearTint()
    }
  })
}

const doubleShockAnimation =
  (executes: boolean): AbilityAnimation =>
  (args) => {
    const { scene, flip, pokemonsOnBoard } = args
    const caster = spriteAt(pokemonsOnBoard, args.positionX, args.positionY)
    const target = spriteAt(pokemonsOnBoard, args.targetX, args.targetY)
    const [casterStartX, casterStartY] = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      flip
    )
    const [targetStartX, targetStartY] = transformEntityCoordinates(
      args.targetX,
      args.targetY,
      flip
    )
    const casterChest = () =>
      caster?.active
        ? { x: caster.x, y: caster.y - DOUBLE_SHOCK_CHEST_OFFSET }
        : { x: casterStartX, y: casterStartY - DOUBLE_SHOCK_CHEST_OFFSET }
    const targetChest = () =>
      target?.active
        ? { x: target.x, y: target.y - DOUBLE_SHOCK_CHEST_OFFSET }
        : { x: targetStartX, y: targetStartY - DOUBLE_SHOCK_CHEST_OFFSET }

    DOUBLE_SHOCK_CHARGES.forEach(({ at, scale }) =>
      scene.time.delayedCall(at, () =>
        playGlowingDoubleShock(scene, casterChest, scale)
      )
    )
    tintDoubleShockCaster(scene, caster, DOUBLE_SHOCK_RELEASE_AT_MS)

    const hits = executes
      ? [...DOUBLE_SHOCK_HITS, DOUBLE_SHOCK_EXECUTE_HIT]
      : DOUBLE_SHOCK_HITS
    const lastHitAt = Math.max(...hits.map((hit) => hit.at))

    scene.time.delayedCall(DOUBLE_SHOCK_RELEASE_AT_MS, () => {
      dashDoubleShockCaster(
        scene,
        caster,
        target?.active ? { x: target.x, y: target.y } : targetChest(),
        () => {
          const [homeX, homeY] = transformEntityCoordinates(
            caster?.positionX ?? args.positionX,
            caster?.positionY ?? args.positionY,
            flip
          )
          return { x: homeX, y: homeY }
        },
        lastHitAt + DOUBLE_SHOCK_HOLD_AFTER_LAST_HIT_MS
      )
      flyDoubleShockOrb(scene, casterChest(), targetChest, () => {
        hits.forEach((hit) =>
          scene.time.delayedCall(hit.at, () => {
            const hitPosition = () => {
              const { x, y } = targetChest()
              return { x: x + hit.offset[0], y: y + hit.offset[1] }
            }
            playGlowingDoubleShock(scene, hitPosition, hit.scale)
            const { x, y } = hitPosition()
            addAbilitySprite(scene, HitSprite.ELECTRIC_HIT, 0, [x, y], {
              textureKey: "attacks",
              scale: 2,
              depth: DEPTH.HIT_FX_ABOVE_POKEMON
            })
            if (hit.flash) flashDoubleShockTarget(scene, target)
            scene.shakeCamera({ intensity: hit.shake, duration: 120 })
          })
        )
      })
    })
  }

const AIR_CUTTER_GLOW = 0xd6dede
const AIR_CUTTER_VORTEX = "AIR_CUTTER_VORTEX"
const AIR_CUTTER_FRAMES_PER_DIRECTION = 8
const AIR_CUTTER_BLADE_FRAME_MS = 1000 / 24
const AIR_CUTTER_GLOW_ALPHA = 0.2
const AIR_CUTTER_VORTEX_LOOP_MS = 900
const AIR_CUTTER_VORTEX_FADE_MS = 150
const AIR_CUTTER_CHEST_OFFSET = 12
const AIR_CUTTER_FEET_OFFSET = 6
const AIR_CUTTER_BLADE_SCALE = 2.5

// the PMD sheet holds one 8-frame spin per direction, in Orientation order
function airCutterDirection(from: Point, to: Point) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const step = Math.round((Math.PI / 2 - angle) / (Math.PI / 4))
  return ((step % 8) + 8) % 8
}

function airCutterBladeFrame(direction: number, elapsedMs: number) {
  const spinFrame =
    Math.floor(elapsedMs / AIR_CUTTER_BLADE_FRAME_MS) %
    AIR_CUTTER_FRAMES_PER_DIRECTION
  const frame = direction * AIR_CUTTER_FRAMES_PER_DIRECTION + spinFrame
  return `${Ability.AIR_CUTTER}/${String(frame).padStart(3, "0")}.png`
}

function throwAirCutterBlades(
  scene: AbilityAnimationArgs["scene"],
  from: Point,
  to: () => Point,
  cellsAway: number,
  onArrive: () => void
) {
  if (!scene.textures.get("abilities").has(`${Ability.AIR_CUTTER}/000.png`)) {
    onArrive()
    return
  }
  const direction = airCutterDirection(from, to())
  const flightMs = cellsAway * AIR_CUTTER_FLIGHT_MS_PER_CELL
  const addBladeCopy = () => {
    const copy = scene.add.sprite(
      from.x,
      from.y,
      "abilities",
      airCutterBladeFrame(direction, 0)
    )
    scene.abilitiesVfxGroup?.add(copy)
    return copy
  }
  const blades = addBladeCopy()
    .setScale(AIR_CUTTER_BLADE_SCALE)
    .setDepth(DEPTH.ABILITY)
  const glow = addBladeCopy()
    .setScale(AIR_CUTTER_BLADE_SCALE * 1.1)
    .setTint(AIR_CUTTER_GLOW)
    .setAlpha(AIR_CUTTER_GLOW_ALPHA)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ABILITY - 1)
  // a steady speed, so the blades cross each cell when the server hits it
  scene.tweens.addCounter({
    from: 0,
    to: flightMs,
    duration: flightMs,
    onUpdate: (tween) => {
      const elapsedMs = tween.getValue() ?? 0
      const progress = elapsedMs / flightMs
      const end = to()
      const x = from.x + (end.x - from.x) * progress
      const y = from.y + (end.y - from.y) * progress
      const frame = airCutterBladeFrame(direction, elapsedMs)
      blades.setPosition(x, y).setFrame(frame)
      glow.setPosition(x, y).setFrame(frame)
    },
    onComplete: () => {
      blades.destroy()
      glow.destroy()
      onArrive()
    }
  })
}

// spins around the caster until the blades land, then fades
function playAirCutterVortex(
  scene: AbilityAnimationArgs["scene"],
  feet: () => Point
) {
  const { x, y } = feet()
  const loop = {
    destroyOnComplete: false,
    animOptions: { duration: AIR_CUTTER_VORTEX_LOOP_MS, repeat: -1 }
  }
  const glow = addAbilitySprite(scene, AIR_CUTTER_VORTEX, 0, [x, y], {
    ...loop,
    scale: 1.8,
    origin: [0.5, 1],
    tint: AIR_CUTTER_GLOW,
    alpha: AIR_CUTTER_GLOW_ALPHA,
    depth: DEPTH.ABILITY - 1
  })
  glow?.setBlendMode(Phaser.BlendModes.ADD)
  const vortex = addAbilitySprite(scene, AIR_CUTTER_VORTEX, 0, [x, y], {
    ...loop,
    scale: 1.5,
    origin: [0.5, 1]
  })
  const sprites = [glow, vortex].filter(
    (sprite): sprite is Phaser.GameObjects.Sprite => sprite !== null
  )
  sprites.forEach((sprite) => followEveryFrame(scene, sprite, feet))
  return () =>
    scene.tweens.add({
      targets: sprites,
      alpha: 0,
      duration: AIR_CUTTER_VORTEX_FADE_MS,
      onComplete: () => sprites.forEach((sprite) => sprite.destroy())
    })
}

const airCutterAnimation: AbilityAnimation = (args) => {
  const { scene, flip, pokemonsOnBoard } = args
  const caster = spriteAt(pokemonsOnBoard, args.positionX, args.positionY)
  const target = spriteAt(pokemonsOnBoard, args.targetX, args.targetY)
  const [casterStartX, casterStartY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [targetStartX, targetStartY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const casterChest = () =>
    caster?.active
      ? { x: caster.x, y: caster.y - AIR_CUTTER_CHEST_OFFSET }
      : { x: casterStartX, y: casterStartY - AIR_CUTTER_CHEST_OFFSET }
  const targetCenter = () =>
    target?.active
      ? { x: target.x, y: target.y }
      : { x: targetStartX, y: targetStartY }
  const targetChest = () => {
    const { x, y } = targetCenter()
    return { x, y: y - AIR_CUTTER_CHEST_OFFSET }
  }
  const casterFeet = () => {
    const { x, y } = casterChest()
    return { x, y: y + AIR_CUTTER_CHEST_OFFSET + AIR_CUTTER_FEET_OFFSET }
  }

  const cellsAway = Math.max(
    1,
    Math.abs(args.targetX - args.positionX),
    Math.abs(args.targetY - args.positionY)
  )
  const fadeVortex = playAirCutterVortex(scene, casterFeet)
  scene.time.delayedCall(AIR_CUTTER_WINDUP_MS, () =>
    throwAirCutterBlades(
      scene,
      casterChest(),
      targetChest,
      cellsAway,
      fadeVortex
    )
  )
}

// sent by the server with each hit, so the stars land with the damage number
const airCutterHitAnimation: AbilityAnimation = (args) => {
  const { scene, flip, pokemonsOnBoard } = args
  const struck = spriteAt(pokemonsOnBoard, args.targetX, args.targetY)
  const [cellX, cellY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const chest = () =>
    struck?.active
      ? { x: struck.x, y: struck.y - AIR_CUTTER_CHEST_OFFSET }
      : { x: cellX, y: cellY - AIR_CUTTER_CHEST_OFFSET }
  const { x, y } = chest()
  const impact = addAbilitySprite(scene, HitSprite.FLYING_HIT, 0, [x, y], {
    textureKey: "attacks",
    scale: 2,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  })
  if (impact) followEveryFrame(scene, impact, chest)
}

const ROAR_MOUTH_OFFSET = 18
const ROAR_CHEST_OFFSET = 12
const ROAR_SHOUT_RELEASE_MS = 120
const ROAR_SHOUT_FLIGHT_MS = 220
const ROAR_SHOUT_SCALE = 1.6
const ROAR_SHOUT_FRAME = `${Ability.GROWL}/003.png`
const ROAR_TRAIL_INTERVAL_MS = 35
const ROAR_TRAIL_SHRINK_MS = 140
const ROAR_SHOUT_SHRINK_MS = 80
// the Growl art points down, so a quarter turn back aims it at the target
const ROAR_GROWL_ROTATION_OFFSET = -Math.PI / 2

function roarAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, pokemonsOnBoard } = args
  const caster = spriteAt(pokemonsOnBoard, args.positionX, args.positionY)
  const [casterCellX, casterCellY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, flip)
  const [targetCellX, targetCellY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const aim = Math.atan2(targetCellY - casterCellY, targetCellX - casterCellX)
  const rotation = aim + ROAR_GROWL_ROTATION_OFFSET
  const mouth = () => {
    const x = caster?.active ? caster.x : casterCellX
    const y = caster?.active ? caster.y : casterCellY
    return {
      x: x + Math.cos(aim) * ROAR_MOUTH_OFFSET,
      y: y + Math.sin(aim) * ROAR_MOUTH_OFFSET - ROAR_CHEST_OFFSET
    }
  }
  const struckChest = { x: targetCellX, y: targetCellY - ROAR_CHEST_OFFSET }

  const shout = addAbilitySprite(scene, Ability.GROWL, args.ap, [0, 0], {
    rotation,
    scale: 2
  })
  if (shout) followEveryFrame(scene, shout, mouth)

  const playHit = () =>
    addAbilitySprite(
      scene,
      HitSprite.NORMAL_HIT,
      0,
      [struckChest.x, struckChest.y],
      { textureKey: "attacks", scale: 2, depth: DEPTH.HIT_FX_ABOVE_POKEMON }
    )

  scene.time.delayedCall(ROAR_SHOUT_RELEASE_MS, () => {
    if (
      REDUCED_MOTION ||
      !scene.textures.get("abilities").has(ROAR_SHOUT_FRAME)
    ) {
      playHit()
      return
    }
    const start = mouth()
    const addShoutCopy = () => {
      const copy = scene.add
        .sprite(start.x, start.y, "abilities", ROAR_SHOUT_FRAME)
        .setRotation(rotation)
        .setDepth(DEPTH.ABILITY)
      scene.abilitiesVfxGroup?.add(copy)
      return copy
    }
    const flyingShout = addShoutCopy().setScale(ROAR_SHOUT_SCALE)
    const trail = scene.time.addEvent({
      delay: ROAR_TRAIL_INTERVAL_MS,
      loop: true,
      callback: () => {
        const afterimage = addShoutCopy()
          .setPosition(flyingShout.x, flyingShout.y)
          .setScale(ROAR_SHOUT_SCALE * 0.8)
          .setAlpha(0.5)
          .setDepth(DEPTH.ABILITY - 1)
        scene.tweens.add({
          targets: afterimage,
          scaleX: 0.2,
          scaleY: 0.2,
          duration: ROAR_TRAIL_SHRINK_MS,
          onComplete: () => afterimage.destroy()
        })
      }
    })
    scene.tweens.add({
      targets: flyingShout,
      x: struckChest.x,
      y: struckChest.y,
      duration: ROAR_SHOUT_FLIGHT_MS,
      ease: "Sine.easeIn",
      onComplete: () => {
        trail.remove()
        playHit()
        scene.tweens.add({
          targets: flyingShout,
          scaleX: 0,
          scaleY: 0,
          duration: ROAR_SHOUT_SHRINK_MS,
          onComplete: () => flyingShout.destroy()
        })
      }
    })
  })
}

const PURSUIT_CHEST_OFFSET = 12

function pursuitAnimation(args: AbilityAnimationArgs) {
  const { scene, flip, pokemonsOnBoard } = args
  const target = spriteAt(pokemonsOnBoard, args.targetX, args.targetY)
  const [targetCellX, targetCellY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    flip
  )
  const chest = () => {
    const x = target?.active ? target.x : targetCellX
    const y = target?.active ? target.y : targetCellY
    return { x, y: y - PURSUIT_CHEST_OFFSET }
  }
  const { x, y } = chest()
  const slash = addAbilitySprite(scene, AttackSprite.DARK_MELEE, 0, [x, y], {
    textureKey: "attacks",
    scale: 2,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  })
  if (slash) followEveryFrame(scene, slash, chest)
}

const onCasterScale1 = onCaster({ scale: 1 })
const onCasterScale2 = onCaster({ scale: 2 })
const onCasterScale3 = onCaster({ scale: 3 })
const onCasterScale4 = onCaster({ scale: 4 })
const onTargetScale1 = onTarget({ scale: 1 })
const onTargetScale2 = onTarget({ scale: 2 })
const onTargetScale3 = onTarget({ scale: 3 })
const onTargetScale4 = onTarget({ scale: 4 })

const REVELATION_DANCE_TINT_BY_STYLE: { [pkm in Pkm]?: number } = {
  [Pkm.ORICORIO_BAILE]: 0xe8535e,
  [Pkm.ORICORIO_POMPOM]: 0xebe13f,
  [Pkm.ORICORIO_PA_U]: 0xec8099,
  [Pkm.ORICORIO_SENSU]: 0x9898cb
}

const onSprite =
  (
    handler: (
      args: AbilityAnimationArgs & {
        casterSprite?: PokemonSprite
        targetSprite?: PokemonSprite
      }
    ) => void
  ) =>
  (args) => {
    const casterSprite = args.pokemonsOnBoard.find(
      (pkmUI) =>
        pkmUI.positionX === args.positionX && pkmUI.positionY === args.positionY
    )
    const targetSprite = args.pokemonsOnBoard.find(
      (pkmUI) =>
        pkmUI.positionX === args.targetX && pkmUI.positionY === args.targetY
    )
    handler({ casterSprite, targetSprite, ...args })
  }

type AbilityCoordinates = [number, number, boolean?] | "target" | "caster"

type TweenAnimationMakerOptions = {
  duration?: number
  ease?: string | ((v: number) => number)
  hitAnim?: AbilityAnimation
  tweenProps?: Record<string, any>
  startCoords?: AbilityCoordinates
  endCoords?: AbilityCoordinates
  startPositionOffset?: [number, number]
  endPositionOffset?: [number, number]
  startPosition?: [number, number]
  destroyOnTweenComplete?: boolean
}

const parseCoordinates = (
  coords: AbilityCoordinates,
  args: AbilityAnimationArgs
): [number, number, boolean?] => {
  if (coords === "caster") {
    return [args.positionX, args.positionY, args.flip]
  } else if (coords === "target") {
    return [args.targetX, args.targetY, args.flip]
  }
  return coords
}

const tweenAnimation: AbilityAnimationMaker<TweenAnimationMakerOptions> =
  (options = {}) =>
  (args) => {
    const { scene, flip } = args
    let { rotation } = options
    const [startRow, startCol, startFlip] = parseCoordinates(
      options.startCoords ?? "caster",
      args
    )
    const delay = options.delay ?? args.delay ?? 0
    const launch = () => {
      const startPosition =
        options.startPosition ||
        transformEntityCoordinates(startRow, startCol, startFlip ?? flip).map(
          (coord, i) => coord + (options.startPositionOffset?.[i] ?? 0)
        )

      if (options?.oriented) {
        const coordinates = transformEntityCoordinates(
          args.positionX,
          args.positionY,
          args.flip
        )
        const coordinatesTarget = transformEntityCoordinates(
          args.targetX,
          args.targetY,
          args.flip
        )
        rotation =
          angleBetween(coordinates, coordinatesTarget) + (rotation ?? 0)
      }

      const sprite = addAbilitySprite(
        scene,
        options.ability ?? args.ability,
        args.ap,
        startPosition,
        {
          destroyOnComplete: false,
          ...options,
          rotation
        }
      )
      if (!sprite) return null

      const tweenConfig: Phaser.Types.Tweens.TweenBuilderConfig = {
        targets: sprite,
        duration: options.duration || 500,
        ease: options.ease || "linear",
        onComplete: () => {
          if (options.destroyOnTweenComplete !== false) sprite?.destroy()
          if (options.hitAnim) options.hitAnim(args)
        },
        ...(options.tweenProps ?? {})
      }

      scene.tweens.add(tweenConfig)
    }
    // scene time, so slow motion slows the wait too
    if (delay > 0) scene.time.delayedCall(delay, launch)
    else setTimeout(launch)
  }

const projectile: AbilityAnimationMaker<
  TweenAnimationMakerOptions & {
    orientation?: Orientation | true
    distance?: number
    easeX?: string | ((v: number) => number)
    easeY?: string | ((v: number) => number)
    projectileSpeed?: number // manhattan distance travelled in one second
  }
> =
  (options = {}) =>
  (args) => {
    let {
      startCoords,
      endCoords,
      oriented,
      rotation,
      distance,
      orientation,
      projectileSpeed,
      duration
    } = options

    let endPosition: [number, number]
    if (distance !== undefined || orientation !== undefined) {
      // projectile passing through units over a certain distance

      let ox: number, oy: number
      if (endCoords !== undefined) {
        ;[ox, oy] = parseCoordinates(endCoords ?? "caster", args)
      } else {
        ;[ox, oy] = parseCoordinates(startCoords ?? "caster", args)
      }

      let dx: number, dy: number
      if (options.orientation !== undefined) {
        ;[dx, dy] =
          OrientationVector[
            options.orientation === true
              ? args.orientation
              : options.orientation
          ]
      } else {
        const angleToTarget = Math.atan2(
          args.targetY - args.positionY,
          args.targetX - args.positionX
        )
        dx = Math.cos(angleToTarget)
        dy = Math.sin(angleToTarget)
      }
      // the flipped board mirrors y only, so a sprite aimed from the raw
      // vector would point its tip backward in the opponent's view
      const drawnDy = options.orientation === undefined && args.flip ? -dy : dy
      endPosition = transformEntityCoordinates(
        ox + dx * (distance ?? 12),
        oy + dy * (distance ?? 12),
        args.flip
      )

      if (oriented) {
        rotation = angleBetween([dx, -drawnDy], [0, 0]) + (rotation ?? 0)
        oriented = false // rotation is already set, prevent computation from tweenAnimation
      }
    } else {
      // projectile stopping on target or certain coordinates
      const [endX, endY, endFlip] = parseCoordinates(endCoords ?? "target", args)
      const [ox, oy] = parseCoordinates(startCoords ?? "caster", args)
      distance = distanceM(ox, oy, endX, endY)
      endPosition = transformEntityCoordinates(endX, endY, endFlip ?? args.flip)
    }

    endPosition[0] += options.endPositionOffset?.[0] ?? 0
    endPosition[1] += options.endPositionOffset?.[1] ?? 0

    if (projectileSpeed !== undefined && duration === undefined) {
      duration = Math.round(((distance ?? 12) * 1000) / projectileSpeed)
    }

    return tweenAnimation({
      ...options,
      oriented,
      duration,
      rotation,
      startCoords,
      endCoords,
      tweenProps: {
        x: {
          value: endPosition[0],
          ease: options.easeX ?? options.ease ?? "linear"
        },
        y: {
          value: endPosition[1],
          ease: options.easeY ?? options.ease ?? "linear"
        },
        ...(options.tweenProps ?? {})
      }
    })(args)
  }

const skyfall: AbilityAnimationMaker<TweenAnimationMakerOptions> =
  (options) => (args) => {
    return projectile({
      ...options,
      startCoords: [args.targetX, 9, false]
    })(args)
  }

const shakeCamera: AbilityAnimationMaker<{
  duration?: number
  intensity?: number
}> =
  (options) =>
  ({ scene }) =>
    scene.shakeCamera(options)

const poppingIcon: AbilityAnimationMaker<
  TweenAnimationMakerOptions & { maxScale: number }
> = (options) => (args) =>
  tweenAnimation({
    ...options,
    startCoords:
      options.startCoords === "target"
        ? [args.targetX, args.targetY]
        : [args.positionX, args.positionY],
    ease: Phaser.Math.Easing.Cubic.Out,
    scale: options.scale ?? 0.25,
    tweenProps: { scale: options?.maxScale ?? 3, ...(options.tweenProps ?? {}) }
  })(args)

const EARTH_QUAKE_MAX_RADIUS = 3
const EARTH_QUAKE_CELL_DELAY = 20
const EARTH_QUAKE_FRAME_RATE = 4

const earthQuakeAnim: AbilityAnimation = ({
  scene,
  positionX,
  positionY,
  flip,
  ap,
  casterId,
  pokemonsOnBoard
}) => {
  const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
  const stars =
    pokemonsOnBoard.find((sprite) => sprite.id === casterId)?.pokemon.stars ?? 1
  const radius = Math.min(stars, EARTH_QUAKE_MAX_RADIUS)

  const spawnCrack = (crackX: number, crackY: number) => {
    const crack = scene.add
      .sprite(crackX, crackY, "abilities", `${Ability.EARTH_QUAKE}/000.png`)
      .setScale(2 * (1 + ap / 600))
    crack.anims.play({
      key: Ability.EARTH_QUAKE,
      frameRate: EARTH_QUAKE_FRAME_RATE
    })
    scene.abilitiesVfxGroup?.add(crack)
    crack.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
      crack.destroy()
    )
  }

  spawnCrack(x, y)

  // cracks spread outwards ring by ring, in random order inside a ring
  const rings = new Map<number, { dx: number; dy: number }[]>()
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const distance = Math.sqrt(dx * dx + dy * dy)
      if ((dx === 0 && dy === 0) || distance >= radius + 0.5) continue
      const ring = Math.round(distance)
      rings.set(ring, [...(rings.get(ring) ?? []), { dx, dy }])
    }
  }
  const cells = [...rings.keys()]
    .sort((a, b) => a - b)
    .flatMap((ring) => Phaser.Utils.Array.Shuffle(rings.get(ring)!))

  cells.forEach(({ dx, dy }, index) => {
    scene.time.delayedCall(index * EARTH_QUAKE_CELL_DELAY, () =>
      spawnCrack(x + dx * CELL_WIDTH, y + dy * CELL_WIDTH)
    )
  })
}

const FLAMETHROWER_JET_LENGTH = CELL_WIDTH * 8
/** the jet starts just in front of the caster's muzzle, not on its sprite */
const FLAMETHROWER_MUZZLE_OFFSET = CELL_WIDTH * 0.2
const FLAMETHROWER_JET_DURATION = 820
const FLAMETHROWER_JET_GROWTH = 300
/** the jet holds at full length before fading out */
const FLAMETHROWER_JET_HOLD = 540
const FLAMETHROWER_EMBER_TINT = 0xffc65a
/** slight multiply tint, just enough to stop the flame reading as pale pink */
const FLAMETHROWER_JET_TINT = 0xffd9a0
/** eruptions trail the flame front instead of landing on the cast frame */
const FLAMETHROWER_ERUPT_DELAY = PROJECTILE_TIMINGS.FLAMETHROWER.delay
const FLAMETHROWER_ERUPT_DELAY_PER_CELL =
  PROJECTILE_TIMINGS.FLAMETHROWER.delayPerTile

function flamethrowerEmber(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  toX: number,
  toY: number,
  duration: number,
  delay: number
) {
  const ember = addAbilitySprite(scene, "EMBER", 0, [x, y], {
    scale: randomBetween(4, 8) / 10,
    depth: DEPTH.ABILITY,
    destroyOnComplete: false,
    animOptions: { repeat: -1 }
  })
  if (!ember) return
  ember.setBlendMode(Phaser.BlendModes.ADD)
  scene.tweens.add({
    targets: ember,
    x: toX,
    y: toY,
    alpha: { from: 1, to: 0 },
    duration,
    delay,
    ease: Phaser.Math.Easing.Cubic.Out,
    onComplete: () => ember.destroy()
  })
}

/** A jet of fire stretching from the caster to the far edge of the board,
    matching the full line the server burns PP on */
function flamethrowerJetAnimation(args: AbilityAnimationArgs) {
  const { scene, positionX, positionY, targetX, targetY, ap, flip } = args
  const from = transformEntityCoordinates(positionX, positionY, flip)
  const to = transformEntityCoordinates(targetX, targetY, flip)
  const angle = angleBetween(from, to)
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)]

  const muzzle = [
    from[0] + dx * FLAMETHROWER_MUZZLE_OFFSET,
    from[1] + dy * FLAMETHROWER_MUZZLE_OFFSET
  ]

  const jet = addAbilitySprite(scene, Ability.FLAMETHROWER, ap, muzzle, {
    origin: [0.5, 1],
    rotation: angle + Math.PI / 2,
    scale: 2,
    depth: DEPTH.ABILITY,
    tint: FLAMETHROWER_JET_TINT,
    destroyOnComplete: false
  })
  if (jet) {
    const jetScaleY = Math.max(2, FLAMETHROWER_JET_LENGTH / jet.height)
    scene.tweens.add({
      targets: jet,
      scaleX: { from: jet.scaleX * 0.3, to: jet.scaleX },
      scaleY: { from: jetScaleY * 0.08, to: jetScaleY },
      duration: FLAMETHROWER_JET_GROWTH,
      ease: Phaser.Math.Easing.Cubic.Out
    })
    scene.tweens.add({
      targets: jet,
      alpha: 0,
      duration: FLAMETHROWER_JET_DURATION - FLAMETHROWER_JET_HOLD,
      delay: FLAMETHROWER_JET_HOLD,
      ease: Phaser.Math.Easing.Quadratic.In,
      onComplete: () => jet.destroy()
    })
  }

  const EMBERS = 6
  for (let index = 0; index < EMBERS; index++) {
    const spread = randomBetween(-14, 14)
    const reach = FLAMETHROWER_JET_LENGTH * (randomBetween(6, 10) / 10)
    flamethrowerEmber(
      scene,
      muzzle[0] - dy * spread,
      muzzle[1] + dx * spread,
      muzzle[0] + dx * reach - dy * spread,
      muzzle[1] + dy * reach + dx * spread,
      randomBetween(400, 540),
      index * 45
    )
  }

  scene.shakeCamera({ duration: 300, intensity: 0.002 })
}

/** how long the flame front takes to reach the erupting cell */
function flamethrowerEruptDelay(args: AbilityAnimationArgs) {
  return (
    FLAMETHROWER_ERUPT_DELAY +
    distanceM(args.positionX, args.positionY, args.targetX, args.targetY) *
      FLAMETHROWER_ERUPT_DELAY_PER_CELL
  )
}

/** PP burn overflowing into an eruption on one enemy of the line */
function flamethrowerEruptAnimation(args: AbilityAnimationArgs) {
  const { scene, targetX, targetY, ap, flip } = args
  const [x, y] = transformEntityCoordinates(targetX, targetY, flip)

  addAbilitySprite(scene, HitSprite.FIRE_HIT, ap, [x, y], {
    textureKey: "attacks",
    scale: 5.5,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  })

  playPixelFrames(scene, { x, y, duration: 380 }, (graphics, progress) => {
    const spread = Phaser.Math.Easing.Cubic.Out(progress)
    strokePixelBurst(graphics, {
      radiusX: CELL_WIDTH * 0.75 * (1 + 2.6 * spread),
      radiusY: CELL_WIDTH * 0.75 * (1 + 1.1 * spread),
      dashLength: 24 * (1 - progress),
      color: FLAMETHROWER_EMBER_TINT,
      rays: 14,
      size: VFX_PIXEL * 2
    })
  })

  const EMBERS = 12
  for (let index = 0; index < EMBERS; index++) {
    const heading = (index / EMBERS) * Math.PI * 2 + Math.random() * 0.5
    const reach = randomBetween(90, 160)
    flamethrowerEmber(
      scene,
      x,
      y,
      x + Math.cos(heading) * reach,
      y + Math.sin(heading) * reach - 35,
      randomBetween(300, 420),
      0
    )
  }
}

/** both eruption animations wait for the flame front to actually get there */
const flamethrowerDelayed =
  (animation: AbilityAnimation): AbilityAnimation =>
  (args) => {
    args.scene.time.delayedCall(flamethrowerEruptDelay(args), () =>
      animation(args)
    )
  }

const MOLE_MAZE_POP_HEIGHT = 60
const MOLE_MAZE_EMERGE_HEIGHT = 30
const MOLE_MAZE_SINK_DEPTH = 20
const MOLE_MAZE_SINK_DURATION = 250
const MOLE_MAZE_RISE_DURATION = 250
const MOLE_MAZE_FLASH_DURATION = 120
const MOLE_MAZE_SHAKE_DURATION = 80
const MOLE_MAZE_SHAKE_INTENSITY = 0.004
const MOLE_MAZE_EMERGE_SHAKE_DURATION = 180
const MOLE_MAZE_EMERGE_SHAKE_INTENSITY = 0.008
const MOLE_MAZE_KNOCK_UP_HEIGHT = 16
const MOLE_MAZE_KNOCK_UP_DURATION = 110
const MOLE_MAZE_DRILL_HOLD = 200

const moleMazeActiveCopy = new WeakMap<PokemonSprite, GameObjects.Sprite>()
const moleMazeHiddenBurrows = new WeakMap<PokemonSprite, number>()
let moleMazeBurrowCount = 0
// longest the body can be underground on the server, plus the emerge animation
const MOLE_MAZE_REVEAL_FALLBACK =
  Math.max(MOLE_MAZE_EMERGE_DELAY, MOLE_MAZE_POP_DELAY) +
  MOLE_MAZE_RISE_DURATION * 2 +
  MOLE_MAZE_DRILL_HOLD +
  500

// positions are only a fallback for messages sent without the caster id
function findMoleMazeDigger(args: AbilityAnimationArgs) {
  if (args.casterId) {
    return args.pokemonsOnBoard.find((sprite) => sprite.id === args.casterId)
  }
  return (
    args.pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.positionX &&
        sprite.positionY === args.positionY
    ) ??
    args.pokemonsOnBoard.find(
      (sprite) =>
        sprite.positionX === args.targetX && sprite.positionY === args.targetY
    )
  )
}

// fight-only holes stay until abilitiesVfxGroup is cleared at the end of the fight
function addMoleMazeHole(args: AbilityAnimationArgs) {
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const hole = args.scene.add
    .sprite(x, y + 10, "ground_holes", "hole5.png")
    .setScale(2)
    .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
  args.scene.abilitiesVfxGroup?.add(hole)
}

// two mirrored DIG sprites spraying dirt to both sides, like HYPER_DRILL
const moleMazeDirtSpray = (
  scale: [number, number],
  positionOffset: [number, number] = [0, 0]
) =>
  [false, true].map((flipX) =>
    onTarget({
      ability: "DIG",
      origin: [flipX ? 1 : 0, 1],
      flipX,
      scale,
      positionOffset,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  )

const moleMazeDirtBurst = [
  ...moleMazeDirtSpray([1, 2]),
  onTarget({
    ability: "PUFF_BROWN",
    scale: 2,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  })
]

function moleMazeDig(args: AbilityAnimationArgs) {
  addMoleMazeHole(args)
  moleMazeDirtBurst.forEach((animation) => animation(args))
}

function moleMazeImpact(args: AbilityAnimationArgs, body: GameObjects.Sprite) {
  const flash = args.scene.add
    .sprite(body.x, body.y, body.texture.key, body.frame.name)
    .setScale(body.scaleX, body.scaleY)
    .setDepth(DEPTH.HIT_FX_ABOVE_POKEMON)
    .setBlendMode(Phaser.BlendModes.ADD)
  args.scene.tweens.add({
    targets: flash,
    alpha: 0,
    scale: body.scaleX * 1.3,
    duration: MOLE_MAZE_FLASH_DURATION,
    onUpdate: () => flash.setPosition(body.x, body.y),
    onComplete: () => flash.destroy()
  })
}

const moleMazeShockwave = onTarget({
  ability: Ability.HEAVY_SLAM,
  scale: 1.5,
  depth: DEPTH.ABILITY_BELOW_POKEMON
})
const moleMazeFeetDirt = moleMazeDirtSpray([0.75, 1.25], [0, 20])

// shockwave at the exit hole, dirt kicked up under every enemy it hits and a
// short knock up
function moleMazeEarthImpact(args: AbilityAnimationArgs, digger: PokemonSprite) {
  moleMazeShockwave(args)
  const diggerTeam = "team" in digger.pokemon ? digger.pokemon.team : undefined
  args.pokemonsOnBoard
    .filter(
      (sprite) =>
        "team" in sprite.pokemon &&
        sprite.pokemon.team !== diggerTeam &&
        Math.abs(sprite.positionX - args.targetX) <= 1 &&
        Math.abs(sprite.positionY - args.targetY) <= 1
    )
    .forEach((enemy) => {
      const enemyCell = {
        ...args,
        targetX: enemy.positionX,
        targetY: enemy.positionY
      }
      moleMazeFeetDirt.forEach((animation) => animation(enemyCell))
      bounceSprite(
        args.scene,
        enemy.sprite,
        MOLE_MAZE_KNOCK_UP_HEIGHT,
        MOLE_MAZE_KNOCK_UP_DURATION
      )
    })
  args.scene.shakeCamera({
    duration: MOLE_MAZE_EMERGE_SHAKE_DURATION,
    intensity: MOLE_MAZE_EMERGE_SHAKE_INTENSITY
  })
}

// only one copy per digger, so a slow drill never overlaps the next hole
function copyMoleMazeBody(
  args: AbilityAnimationArgs,
  digger: PokemonSprite,
  x: number,
  y: number
) {
  const previousCopy = moleMazeActiveCopy.get(digger)
  if (previousCopy?.active) {
    args.scene.tweens.killTweensOf(previousCopy)
    previousCopy.destroy()
  }
  const body = digger.sprite
  const copy = args.scene.add
    .sprite(x, y, body.texture.key, body.frame.name)
    .setScale(body.scaleX, body.scaleY)
    .setDepth(DEPTH.POKEMON)
  args.scene.abilitiesVfxGroup?.add(copy)
  moleMazeActiveCopy.set(digger, copy)
  return copy
}

// the ability animation lunges and reopens its arms on its own, so only the
// windup plays and the first closed drill frame (the narrowest) is held
function playMoleMazeDrill(
  args: AbilityAnimationArgs,
  digger: PokemonSprite,
  copy: GameObjects.Sprite,
  orientation: Orientation.DOWN | Orientation.UP,
  onDrillClosed?: () => void
) {
  const [textureIndex, tint] =
    digger.sprite.anims.currentAnim?.key.split("/") ?? []
  const drill =
    args.scene.animationManager?.convertPokemonActionStateToAnimationType(
      PokemonActionState.ABILITY,
      digger
    ) ?? AnimationType.Idle
  const drillKey = [orientation, Orientation.DOWN]
    .map(
      (facing) =>
        `${textureIndex}/${tint}/${drill}/${SpriteType.ANIM}/${facing}`
    )
    .find((key) => args.scene.anims.exists(key))
  const drillFrames = drillKey ? args.scene.anims.get(drillKey).frames : []
  if (!drillKey || drillFrames.length === 0) return onDrillClosed?.()
  const closedDrillFrame = drillFrames.reduce((narrowest, animFrame) =>
    animFrame.frame.width < narrowest.frame.width ? animFrame : narrowest
  )
  const holdClosedDrill = () => {
    copy.off(Phaser.Animations.Events.ANIMATION_UPDATE, onFrame)
    copy.anims.stop()
    copy.setFrame(closedDrillFrame.textureFrame)
    onDrillClosed?.()
  }
  const onFrame = (_: unknown, animFrame: Phaser.Animations.AnimationFrame) => {
    if (animFrame === closedDrillFrame) holdClosedDrill()
  }
  copy.on(Phaser.Animations.Events.ANIMATION_UPDATE, onFrame)
  copy.anims.play({ key: drillKey, repeat: 0 })
  if (copy.anims.currentFrame === closedDrillFrame) holdClosedDrill()
}

function afterMoleMazeHold(
  args: AbilityAnimationArgs,
  copy: GameObjects.Sprite,
  next: () => void
) {
  args.scene.time.delayedCall(MOLE_MAZE_DRILL_HOLD, () => {
    if (copy.active) next()
  })
}

function sinkMoleMazeCopy(
  args: AbilityAnimationArgs,
  copy: GameObjects.Sprite,
  holeY: number
) {
  args.scene.tweens.add({
    targets: copy,
    y: holeY + MOLE_MAZE_SINK_DEPTH,
    alpha: 0,
    duration: MOLE_MAZE_SINK_DURATION,
    ease: "quad.in",
    onComplete: () => copy.destroy()
  })
}

// drills up to a peak above the hole, turns into a drill facing down and dives in
function leapIntoMoleMazeHole(
  args: AbilityAnimationArgs,
  digger: PokemonSprite,
  copy: GameObjects.Sprite,
  holeY: number
) {
  playMoleMazeDrill(args, digger, copy, Orientation.UP)
  args.scene.tweens.add({
    targets: copy,
    y: holeY - MOLE_MAZE_POP_HEIGHT,
    duration: MOLE_MAZE_RISE_DURATION,
    ease: "quad.out",
    onComplete: () =>
      afterMoleMazeHold(args, copy, () =>
        playMoleMazeDrill(args, digger, copy, Orientation.DOWN, () =>
          sinkMoleMazeCopy(args, copy, holeY)
        )
      )
  })
}

// the emerge message is skipped while the tab is hidden, so the body also
// comes back on its own once the dig must be over
function hideMoleMazeDigger(
  args: AbilityAnimationArgs,
  digger: PokemonSprite
) {
  digger.isTeleporting = true
  digger.sprite.setAlpha(0)
  const burrow = ++moleMazeBurrowCount
  moleMazeHiddenBurrows.set(digger, burrow)
  args.scene.time.delayedCall(MOLE_MAZE_REVEAL_FALLBACK, () => {
    if (moleMazeHiddenBurrows.get(digger) === burrow) {
      revealMoleMazeDigger(args, digger)
    }
  })
}

// clears whatever the dig left behind: a copy still drilling, or the lock of
// the ability animation the hidden body played when it snapped to the hole
function revealMoleMazeDigger(
  args: AbilityAnimationArgs,
  digger: PokemonSprite
) {
  moleMazeHiddenBurrows.delete(digger)
  const leftoverCopy = moleMazeActiveCopy.get(digger)
  if (leftoverCopy?.active) {
    args.scene.tweens.killTweensOf(leftoverCopy)
    leftoverCopy.destroy()
  }
  if (!digger.active) return
  digger.sprite.setAlpha(1)
  digger.isTeleporting = false
  digger.animationLocked = false
  args.scene.animationManager?.animatePokemon(digger, digger.action, args.flip)
}

// the body hides while a copy launches up and dives into its own hole
function moleMazeBurrow(args: AbilityAnimationArgs) {
  moleMazeDig(args)
  const digger = findMoleMazeDigger(args)
  if (!digger) return
  const [x, y] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    args.flip
  )
  const launcher = copyMoleMazeBody(args, digger, x, y)
  hideMoleMazeDigger(args, digger)
  leapIntoMoleMazeHole(args, digger, launcher, y)
}

// a copy bursts out of an old hole and dives straight back in
function moleMazePop(args: AbilityAnimationArgs) {
  moleMazeDig(args)
  const digger = findMoleMazeDigger(args)
  if (!digger) return
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const leaper = copyMoleMazeBody(args, digger, x, y + MOLE_MAZE_SINK_DEPTH)
  moleMazeImpact(args, leaper)
  args.scene.shakeCamera({
    duration: MOLE_MAZE_SHAKE_DURATION,
    intensity: MOLE_MAZE_SHAKE_INTENSITY
  })
  leapIntoMoleMazeHole(args, digger, leaper, y)
}

// a copy drills up out of the new hole, so the real sprite only shows up once
// its position patch has landed there
function moleMazeEmerge(args: AbilityAnimationArgs) {
  moleMazeDig(args)
  const digger = findMoleMazeDigger(args)
  if (!digger) return
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const riser = copyMoleMazeBody(args, digger, x, y + MOLE_MAZE_SINK_DEPTH)
  // a missed burrow would leave the body showing next to its copy
  hideMoleMazeDigger(args, digger)
  moleMazeImpact(args, riser)
  moleMazeEarthImpact(args, digger)
  playMoleMazeDrill(args, digger, riser, Orientation.UP)

  const stopWatchingWalk = () =>
    args.scene.events.off(Phaser.Scenes.Events.UPDATE, handOverIfWalking)
  const handOverToBody = () => {
    stopWatchingWalk()
    revealMoleMazeDigger(args, digger)
  }
  // a melee digger walks on to a target that moved, so the body takes over
  // instead of leaving its lifebar walking away from the copy
  const handOverIfWalking = () => {
    if (!riser.active) return stopWatchingWalk()
    if (digger.moveManager.isRunning) handOverToBody()
  }
  args.scene.events.on(Phaser.Scenes.Events.UPDATE, handOverIfWalking)

  args.scene.tweens.chain({
    targets: riser,
    tweens: [
      {
        y: y - MOLE_MAZE_EMERGE_HEIGHT,
        duration: MOLE_MAZE_RISE_DURATION,
        ease: "quad.out"
      },
      { y, duration: MOLE_MAZE_RISE_DURATION, ease: "quad.in" }
    ],
    onComplete: () => afterMoleMazeHold(args, riser, handOverToBody)
  })
}

const CIRCUIT_CANNON_RANGE = PROJECTILE_TIMINGS.CIRCUIT_CANNON.tiles
const CIRCUIT_CANNON_TRAVEL = PROJECTILE_TIMINGS.CIRCUIT_CANNON.duration
const CIRCUIT_CANNON_TRAIL_INTERVAL = 18
const CIRCUIT_CANNON_TRAIL_FADE = 160
const CIRCUIT_CANNON_GLOW = 0xfff3a0

const circuitCannonSpark = onTarget({
  ability: HitSprite.ELECTRIC_HIT,
  textureKey: "attacks",
  scale: 2,
  depth: DEPTH.HIT_FX_ABOVE_POKEMON
})

function circuitCannonShot(args: AbilityAnimationArgs) {
  const { scene, flip } = args
  const angleToTarget = Math.atan2(
    args.targetY - args.positionY,
    args.targetX - args.positionX
  )
  const cellDirection = [Math.cos(angleToTarget), Math.sin(angleToTarget)]
  const [startX, startY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    flip
  )
  const [endX, endY] = transformEntityCoordinates(
    args.positionX + cellDirection[0] * CIRCUIT_CANNON_RANGE,
    args.positionY + cellDirection[1] * CIRCUIT_CANNON_RANGE,
    flip
  )
  // the attack art points left, hence the half turn
  const rotation = Math.atan2(endY - startY, endX - startX) + Math.PI

  const muzzle = scene.add
    .circle(startX, startY, 14, CIRCUIT_CANNON_GLOW)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.add(muzzle)
  scene.tweens.add({
    targets: muzzle,
    scale: 2.4,
    alpha: 0,
    duration: 140,
    ease: "Cubic.easeOut",
    onComplete: () => muzzle.destroy()
  })

  const bolt = addAbilitySprite(
    scene,
    AttackSprite.ELECTRIC_RANGE,
    0,
    [startX, startY],
    {
      textureKey: "attacks",
      scale: 2,
      rotation,
      destroyOnComplete: false,
      animOptions: { repeat: -1 }
    }
  )
  if (!bolt) return
  const glow = scene.add
    .sprite(startX, startY, bolt.texture.key, bolt.frame.name)
    .setScale(bolt.scaleX * 1.6, bolt.scaleY * 1.6)
    .setRotation(rotation)
    .setAlpha(0.45)
    .setTint(CIRCUIT_CANNON_GLOW)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ABILITY - 1)
  scene.abilitiesVfxGroup?.add(glow)

  const trail = scene.time.addEvent({
    delay: CIRCUIT_CANNON_TRAIL_INTERVAL,
    loop: true,
    callback: () => {
      const ghost = scene.add
        .sprite(bolt.x, bolt.y, bolt.texture.key, bolt.frame.name)
        .setScale(bolt.scaleX, bolt.scaleY)
        .setRotation(rotation)
        .setAlpha(0.5)
        .setTint(CIRCUIT_CANNON_GLOW)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.ABILITY - 1)
      scene.abilitiesVfxGroup?.add(ghost)
      scene.tweens.add({
        targets: ghost,
        alpha: 0,
        scaleY: 0.2,
        duration: CIRCUIT_CANNON_TRAIL_FADE,
        onComplete: () => ghost.destroy()
      })
    }
  })

  scene.tweens.add({
    targets: [bolt, glow],
    x: endX,
    y: endY,
    duration: CIRCUIT_CANNON_TRAVEL,
    ease: "Sine.easeIn",
    onComplete: () => {
      trail.remove()
      scene.tweens.add({
        targets: [bolt, glow],
        alpha: 0,
        duration: 80,
        onComplete: () => {
          bolt.destroy()
          glow.destroy()
        }
      })
    }
  })

  const caster = args.pokemonsOnBoard.find(
    (sprite) =>
      sprite.positionX === args.positionX && sprite.positionY === args.positionY
  )
  if (!caster || !("team" in caster.pokemon)) return
  const casterTeam = caster.pokemon.team
  args.pokemonsOnBoard
    .filter(
      (sprite) =>
        "team" in sprite.pokemon &&
        sprite.pokemon.team !== casterTeam
    )
    .forEach((enemy) => {
      const relX = enemy.positionX - args.positionX
      const relY = enemy.positionY - args.positionY
      const along = relX * cellDirection[0] + relY * cellDirection[1]
      const across = Math.abs(relX * cellDirection[1] - relY * cellDirection[0])
      if (along <= 0 || along > CIRCUIT_CANNON_RANGE || across > 0.5) return
      const progress = along / CIRCUIT_CANNON_RANGE
      const arrival =
        (Math.acos(1 - progress) / (Math.PI / 2)) * CIRCUIT_CANNON_TRAVEL
      scene.time.delayedCall(arrival, () =>
        circuitCannonSpark({
          ...args,
          targetX: enemy.positionX,
          targetY: enemy.positionY
        })
      )
    })
}

const FIGHTING_THROW_FIST_HOLD = 700
const FIGHTING_THROW_FIST_SCALE = 3

function fightingThrowFist(args: AbilityAnimationArgs) {
  const [fromX, fromY] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    args.flip
  )
  const fist = args.scene.add
    .sprite(fromX, fromY, "attacks", `${AttackSprite.FIGHTING_MELEE}/000.png`)
    .setDepth(DEPTH.HIT_FX_ABOVE_POKEMON)
    .setScale(FIGHTING_THROW_FIST_SCALE)
  fist.anims.play(AttackSprite.FIGHTING_MELEE)
  args.scene.tweens.add({
    targets: fist,
    alpha: 0,
    delay: FIGHTING_THROW_FIST_HOLD,
    duration: 250,
    ease: "sine.in",
    onComplete: () => fist.destroy()
  })
}

const TROP_KICK_COMBO_RESET = 400
const TROP_KICK_BASE_SCALE = 1.6
const TROP_KICK_SCALE_STEP = 0.15
const TROP_KICK_MAX_SCALE = 2.6
const TROP_KICK_FINISHER_SCALE = 3.4
const TROP_KICK_LUNGE_DISTANCE = 12
const TROP_KICK_HOP_HEIGHT = 12
const TROP_KICK_LEAN_ANGLE = 20
const TROP_KICK_MOVE_DURATION = 65
const TROP_KICK_FINISHER_HOP_HEIGHT = 26
const TROP_KICK_FINISHER_WINDUP = 140
const TROP_KICK_TARGET_BOUNCE = 14
const TROP_KICK_PETAL_COLORS = [0xff7eb6, 0xffd84a, 0x9be15d]
const TROP_KICK_PETAL_TEXTURE = "trop-kick-petal"

const tropKickCombos = new WeakMap<
  PokemonSprite,
  { count: number; lastKickAt: number }
>()

const pokemonBodyTweens = new WeakMap<
  GameObjects.Sprite,
  { tween: Phaser.Tweens.Tween; restX: number; restY: number }
>()

// back-to-back kicks restart from the resting pose so the Pokémon never drifts or stays tilted
function tweenPokemonBody(
  pokemonSprite: PokemonSprite,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, "targets">
) {
  const body = pokemonSprite.sprite
  pokemonBodyTweens.get(body)?.tween.stop()
  const restX = body.x
  const restY = body.y
  const toRest = () => body.setPosition(restX, restY).setAngle(0)
  const tween = body.scene.tweens.add({
    ...config,
    targets: body,
    x: restX + ((config.x as number) ?? 0),
    y: restY + ((config.y as number) ?? 0),
    onComplete: toRest,
    onStop: toRest
  })
  pokemonBodyTweens.set(body, { tween, restX, restY })
}

const tropKick = (isFinisher: boolean) =>
  onSprite(
    ({ scene, casterSprite, targetSprite, ap, targetX, targetY, flip }) => {
      const [x, y] = transformEntityCoordinates(targetX, targetY, flip)
      const now = scene.time.now
      const combo = casterSprite ? tropKickCombos.get(casterSprite) : undefined
      const count =
        combo && now - combo.lastKickAt < TROP_KICK_COMBO_RESET
          ? combo.count + 1
          : 0

      if (casterSprite) {
        tropKickCombos.set(casterSprite, { count, lastKickAt: now })
        const distance =
          Math.hypot(x - casterSprite.x, y - casterSprite.y) || 1
        const towardX = (x - casterSprite.x) / distance
        const towardY = (y - casterSprite.y) / distance
        const side = count % 2 === 0 ? 1 : -1
        if (isFinisher) {
          tweenPokemonBody(casterSprite, {
            x: towardX * TROP_KICK_LUNGE_DISTANCE,
            y: -TROP_KICK_FINISHER_HOP_HEIGHT,
            angle: TROP_KICK_LEAN_ANGLE * side,
            duration: TROP_KICK_FINISHER_WINDUP,
            yoyo: true,
            ease: "quad.out"
          })
        } else {
          tweenPokemonBody(casterSprite, {
            x: towardX * TROP_KICK_LUNGE_DISTANCE,
            y: towardY * TROP_KICK_LUNGE_DISTANCE - TROP_KICK_HOP_HEIGHT,
            angle: TROP_KICK_LEAN_ANGLE * side,
            duration: TROP_KICK_MOVE_DURATION,
            yoyo: true,
            ease: "sine.out"
          })
        }
      }

      if (!isFinisher) {
        addAbilitySprite(
          scene,
          Ability.TROP_KICK,
          ap,
          [x + randomBetween(-10, 10), y + randomBetween(-10, 6)],
          {
            scale: Math.min(
              TROP_KICK_MAX_SCALE,
              TROP_KICK_BASE_SCALE + count * TROP_KICK_SCALE_STEP
            ),
            depth: DEPTH.ABILITY,
            flipX: count % 2 === 1,
            angle: randomBetween(-15, 15)
          }
        )
        burstTropKickPetals(scene, x, y, 3, 24)
        return
      }

      scene.time.delayedCall(TROP_KICK_FINISHER_WINDUP, () => {
        const kick = addAbilitySprite(scene, Ability.TROP_KICK, ap, [x, y], {
          scale: TROP_KICK_FINISHER_SCALE,
          depth: DEPTH.ABILITY
        })
        if (kick) {
          scene.tweens.add({
            targets: kick,
            scale: {
              from: TROP_KICK_FINISHER_SCALE * 1.3,
              to: TROP_KICK_FINISHER_SCALE
            },
            duration: 140,
            ease: "back.out"
          })
        }
        if (targetSprite?.active) {
          tweenPokemonBody(targetSprite, {
            y: -TROP_KICK_TARGET_BOUNCE,
            duration: 120,
            yoyo: true,
            ease: "quad.out"
          })
        }
        tropKickShockwave(scene, x, y)
        burstTropKickPetals(scene, x, y, 14, 48)
      })
    }
  )

function tropKickShockwave(scene: GameScene | DebugScene, x: number, y: number) {
  TROP_KICK_PETAL_COLORS.forEach((color, index) => {
    playPixelFrames(
      scene,
      { x, y, delay: index * 70, duration: 420, depth: DEPTH.ABILITY_MINOR },
      (graphics, progress) => {
        const radius = 20 * (0.3 + 1.9 * Phaser.Math.Easing.Cubic.Out(progress))
        strokePixelBurst(graphics, {
          radiusX: radius,
          dashLength: 12 * (1 - progress),
          color,
          phase: index * 0.3
        })
      }
    )
  })
}

function burstTropKickPetals(
  scene: GameScene | DebugScene,
  x: number,
  y: number,
  amount: number,
  reach: number
) {
  if (!scene.textures.exists(TROP_KICK_PETAL_TEXTURE)) {
    const texture = scene.textures.createCanvas(TROP_KICK_PETAL_TEXTURE, 3, 2)
    if (!texture) return
    const context = texture.getContext()
    context.fillStyle = "#ffffff"
    context.fillRect(1, 0, 2, 1)
    context.fillRect(0, 1, 2, 1)
    texture.refresh()
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  }
  for (let i = 0; i < amount; i++) {
    const direction = Math.random() * 2 * Math.PI
    const distance = randomBetween(10, reach)
    const petal = scene.add
      .image(x, y, TROP_KICK_PETAL_TEXTURE)
      .setScale(2)
      .setTint(pickRandomIn(TROP_KICK_PETAL_COLORS))
      .setAngle(randomBetween(0, 360))
      .setDepth(DEPTH.ABILITY_MINOR)
    scene.tweens.add({
      targets: petal,
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance * 0.6 + 10,
      angle: petal.angle + randomBetween(-180, 180),
      alpha: 0,
      duration: randomBetween(350, 550),
      ease: "cubic.out",
      onComplete: () => petal.destroy()
    })
  }
}

const COAL_ENGINE_CHEST_OFFSET = 14
const TAR_SHOT_ARC_HEIGHT = 48
const TAR_SHOT_BLOB_SCALE = 2
const TAR_SHOT_BLOB_FRAME_MS = 90
const TAR_SHOT_SPLAT_DROP = 8
const TAR_SHOT_SPLAT_SCALE = 2
const STEAM_ENGINE_CLOUD_LIFT = 6
const STEAM_ENGINE_WHEEL_SPREAD = 18
const STEAM_ENGINE_WHEEL_DROP = 4
const INCINERATE_GLOW = 0xffa040
const INCINERATE_ORB_FRAME = "INCINERATE/000.png"
const INCINERATE_CHARGES = [
  { at: 0, scale: 1 },
  { at: 120, scale: 1.5 }
]
const INCINERATE_ORB_SCALE = 1.5
const INCINERATE_SPLASH_SCALE = 2.2
const INCINERATE_TRAIL_INTERVAL = 18
const INCINERATE_TRAIL_FADE = 160

function unitPosition(
  args: AbilityAnimationArgs,
  cellX: number,
  cellY: number,
  liftY = 0
) {
  const unit = spriteAt(args.pokemonsOnBoard, cellX, cellY)
  const [startX, startY] = transformEntityCoordinates(cellX, cellY, args.flip)
  return () =>
    unit?.active
      ? { x: unit.x, y: unit.y - liftY }
      : { x: startX, y: startY - liftY }
}

function addGlowCopy(
  args: AbilityAnimationArgs,
  ability: string,
  position: () => Point,
  scale: number,
  tint: number,
  alpha: number
) {
  const { x, y } = position()
  const glow = addAbilitySprite(args.scene, ability, 0, [x, y], {
    scale: scale * 1.2,
    tint,
    alpha,
    depth: DEPTH.ABILITY - 1
  })
  glow?.setBlendMode(Phaser.BlendModes.ADD)
  if (glow) followEveryFrame(args.scene, glow, position)
}

function addIncinerateOrb(
  args: AbilityAnimationArgs,
  position: Point,
  scale: number,
  isGlow = false
) {
  const orb = args.scene.add
    .sprite(position.x, position.y, "abilities", INCINERATE_ORB_FRAME)
    .setScale(isGlow ? scale * 1.6 : scale)
    .setDepth(isGlow ? DEPTH.ABILITY - 1 : DEPTH.ABILITY)
  if (isGlow) {
    orb
      .setTint(INCINERATE_GLOW)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
  }
  args.scene.abilitiesVfxGroup?.add(orb)
  return orb
}

const tarShotAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const from = unitPosition(
    args,
    args.positionX,
    args.positionY,
    COAL_ENGINE_CHEST_OFFSET
  )()
  const to = unitPosition(args, args.targetX, args.targetY)
  if (!scene.textures.get("abilities").has("TAR_SHOT/000.png")) return
  scene.time.delayedCall(Math.max(0, args.delay ?? 0), () => {
    const blob = scene.add
      .sprite(from.x, from.y, "abilities", "TAR_SHOT/000.png")
      .setScale(TAR_SHOT_BLOB_SCALE)
      .setDepth(DEPTH.ABILITY)
    scene.abilitiesVfxGroup?.add(blob)
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: TAR_SHOT_FLIGHT_MS,
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0
        const end = to()
        const lift = 4 * TAR_SHOT_ARC_HEIGHT * progress * (1 - progress)
        blob.setPosition(
          snapToVfxPixel(from.x + (end.x - from.x) * progress),
          snapToVfxPixel(from.y + (end.y - from.y) * progress - lift)
        )
        const frame =
          Math.floor((progress * TAR_SHOT_FLIGHT_MS) / TAR_SHOT_BLOB_FRAME_MS) %
          2
        blob.setFrame(`TAR_SHOT/00${frame}.png`)
      },
      onComplete: () => {
        blob.destroy()
        splatTar(args, to)
      }
    })
  })
}

function splatTar(args: AbilityAnimationArgs, at: () => Point) {
  const scale = TAR_SHOT_SPLAT_SCALE
  const landing = at()
  addAbilitySprite(
    args.scene,
    "TAR_SHOT_SPLAT",
    0,
    [landing.x, landing.y + TAR_SHOT_SPLAT_DROP],
    { scale, depth: DEPTH.ABILITY_GROUND_LEVEL }
  )
  const ignitePosition = () => {
    const { x, y } = at()
    return { x, y: y - TAR_SHOT_SPLAT_DROP }
  }
  const { x, y } = ignitePosition()
  const ignite = addAbilitySprite(
    args.scene,
    Ability.DARKEST_LARIAT,
    0,
    [x, y],
    { scale, depth: DEPTH.HIT_FX_ABOVE_POKEMON }
  )
  if (ignite) followEveryFrame(args.scene, ignite, ignitePosition)
}

const steamEngineAnimation: AbilityAnimation = (args) => {
  const steamPosition = unitPosition(
    args,
    args.positionX,
    args.positionY,
    COAL_ENGINE_CHEST_OFFSET + STEAM_ENGINE_CLOUD_LIFT
  )
  const { x, y } = steamPosition()
  const steam = addAbilitySprite(args.scene, "STEAM_ENGINE", args.ap, [x, y], {
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  })
  if (steam) followEveryFrame(args.scene, steam, steamPosition)

  const groundPosition = unitPosition(args, args.positionX, args.positionY)
  ;[-1, 1].forEach((side) => {
    const wheelPosition = () => {
      const ground = groundPosition()
      return {
        x: ground.x + side * STEAM_ENGINE_WHEEL_SPREAD,
        y: ground.y + STEAM_ENGINE_WHEEL_DROP
      }
    }
    const wheel = wheelPosition()
    const puff = addAbilitySprite(
      args.scene,
      "STEAM_ENGINE_PUFF",
      0,
      [wheel.x, wheel.y],
      { scale: 1.5, flipX: side < 0 }
    )
    if (puff) followEveryFrame(args.scene, puff, wheelPosition)
  })
}

const steamEnginePuffAnimation: AbilityAnimation = (args) => {
  const puffPosition = unitPosition(
    args,
    args.positionX,
    args.positionY,
    COAL_ENGINE_CHEST_OFFSET
  )
  args.scene.time.delayedCall(Math.max(0, args.delay ?? 0), () => {
    const { x, y } = puffPosition()
    const puff = addAbilitySprite(args.scene, "STEAM_ENGINE_PUFF", 0, [x, y], {
      scale: 1.5
    })
    if (puff) followEveryFrame(args.scene, puff, puffPosition)
  })
}

const incinerateChargeAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  if (!scene.textures.get("abilities").has(INCINERATE_ORB_FRAME)) return
  const chest = unitPosition(
    args,
    args.positionX,
    args.positionY,
    COAL_ENGINE_CHEST_OFFSET
  )
  const glow = addIncinerateOrb(args, chest(), 0, true)
  const orb = addIncinerateOrb(args, chest(), 0)
  followEveryFrame(scene, glow, chest)
  followEveryFrame(scene, orb, chest)
  INCINERATE_CHARGES.forEach(({ at, scale }) =>
    scene.time.delayedCall(at, () => {
      if (!orb.active) return
      orb.setScale(scale)
      glow.setScale(scale * 1.6)
    })
  )
  scene.time.delayedCall(INCINERATE_RELEASE_MS, () => {
    orb.destroy()
    glow.destroy()
  })
}

function burstIncinerate(
  args: AbilityAnimationArgs,
  at: () => Point,
  scale = 3
) {
  addGlowCopy(args, "INCINERATE", at, scale, INCINERATE_GLOW, 0.35)
  const { x, y } = at()
  const blast = addAbilitySprite(args.scene, "INCINERATE", args.ap, [x, y], {
    scale,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  })
  if (blast) followEveryFrame(args.scene, blast, at)
}

const incinerateSplashAnimation: AbilityAnimation = (args) =>
  burstIncinerate(
    args,
    unitPosition(args, args.targetX, args.targetY, COAL_ENGINE_CHEST_OFFSET),
    INCINERATE_SPLASH_SCALE
  )

const incinerateAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const from = unitPosition(
    args,
    args.positionX,
    args.positionY,
    COAL_ENGINE_CHEST_OFFSET
  )
  const to = unitPosition(
    args,
    args.targetX,
    args.targetY,
    COAL_ENGINE_CHEST_OFFSET
  )
  scene.time.delayedCall(Math.max(0, args.delay ?? 0), () => {
    if (!scene.textures.get("abilities").has(INCINERATE_ORB_FRAME)) {
      burstIncinerate(args, to)
      return
    }
    const start = from()
    const orb = addIncinerateOrb(args, start, INCINERATE_ORB_SCALE)
    const glow = addIncinerateOrb(args, start, INCINERATE_ORB_SCALE, true)
    const trail = scene.time.addEvent({
      delay: INCINERATE_TRAIL_INTERVAL,
      loop: true,
      callback: () => {
        const ghost = addIncinerateOrb(
          args,
          { x: orb.x, y: orb.y },
          INCINERATE_ORB_SCALE,
          true
        ).setScale(INCINERATE_ORB_SCALE)
        scene.tweens.add({
          targets: ghost,
          alpha: 0,
          scale: 0.4,
          duration: INCINERATE_TRAIL_FADE,
          onComplete: () => ghost.destroy()
        })
      }
    })
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: INCINERATE_FLIGHT_MS,
      ease: "Quad.easeIn",
      onUpdate: (tween) => {
        const progress = tween.getValue() ?? 0
        const end = to()
        const x = snapToVfxPixel(start.x + (end.x - start.x) * progress)
        const y = snapToVfxPixel(start.y + (end.y - start.y) * progress)
        orb.setPosition(x, y)
        glow.setPosition(x, y)
      },
      onComplete: () => {
        trail.remove()
        orb.destroy()
        glow.destroy()
        burstIncinerate(args, to)
      }
    })
  })
}

// the server never sends COAL_ENGINE itself: this steps through the cycle
// so the sprite viewer shows one move per replay
let coalEngineViewerStep = 0
const coalEngineViewerAnimation: AbilityAnimation = (args) => {
  const step = coalEngineViewerStep++ % 3
  if (step === 0) steamEngineAnimation(args)
  if (step === 1) tarShotAnimation({ ...args, delay: TAR_SHOT_WINDUP_MS })
  if (step === 2) {
    incinerateChargeAnimation(args)
    incinerateAnimation({ ...args, delay: INCINERATE_RELEASE_MS })
  }
}

const GRAND_IGNITION_VIEWER_TORCH_GAP_MS = 900
const GRAND_IGNITION_VIEWER_RUN_MS = 10000
const grandIgnitionViewerNextRun = new WeakMap<
  GameScene | DebugScene,
  number
>()

// the viewer replays every 2 s, shorter than one full ignition, so a run
// ignores the replays that land while it is still playing
const grandIgnitionSequenceViewerAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  if (scene.time.now < (grandIgnitionViewerNextRun.get(scene) ?? 0)) return
  grandIgnitionViewerNextRun.set(
    scene,
    scene.time.now + GRAND_IGNITION_VIEWER_RUN_MS
  )
  clearAbilityAnimations(scene)
  GRAND_IGNITION_CORNERS.forEach(([targetX, targetY], index) =>
    scene.time.delayedCall(index * GRAND_IGNITION_VIEWER_TORCH_GAP_MS, () =>
      grandIgnitionTorchAnimation(index + 1)({ ...args, targetX, targetY })
    )
  )
  scene.time.delayedCall(
    (GRAND_IGNITION_CORNERS.length - 1) * GRAND_IGNITION_VIEWER_TORCH_GAP_MS +
      GRAND_IGNITION_TORCH_TRAVEL_DELAY,
    () => grandIgnitionBlazeAnimation(args)
  )
}

const MYSTICAL_FIRE_FLAME_FRAME = `${Ability.BURN_UP}/002.png`
const MYSTICAL_FIRE_FLAME_SCALE = 2.5
const MYSTICAL_FIRE_FLICKER_MS = 100
const MYSTICAL_FIRE_RING_RADIUS = 48
const MYSTICAL_FIRE_RING_SQUASH = 0.45
const MYSTICAL_FIRE_RING_LIFT = 6
const MYSTICAL_FIRE_TURN_MS = 600
const MYSTICAL_FIRE_DIVE_MS = 130
const MYSTICAL_FIRE_HIT_LIFT = 8
const MYSTICAL_FIRE_RING_TIGHTEN_PER_DIVE = 9
const MYSTICAL_FIRE_FLAME_SWELL_PER_DIVE = 0.35
const MYSTICAL_FIRE_FLAME_GLOW_TINT = 0xff7a20
const MYSTICAL_FIRE_FLAME_GLOW_ALPHA = 0.3
const MYSTICAL_FIRE_HIT_GLOW_TINT = 0xffb040
const MYSTICAL_FIRE_HIT_GLOW_ALPHA = 0.5
const MYSTICAL_FIRE_HIT_GLOW_FRAMES = 3
const MYSTICAL_FIRE_ESCALATING_HIT_SCALES = [1.8, 2.3]
const MYSTICAL_FIRE_HIT_STREAK_MS = 400
const MYSTICAL_FIRE_EXPLOSION_HOLD_MS = 90
const MYSTICAL_FIRE_SCORCH_FRAME = "FLAME_HIT/005.png"
const MYSTICAL_FIRE_SCORCH_TINT = 0x2a1408
const MYSTICAL_FIRE_SCORCH_DROP = 26
const MYSTICAL_FIRE_SCORCH_SCALE = [3.4, 0.9]
const MYSTICAL_FIRE_SCORCH_MS = 450
// both skip the sprite's white discs, and a hit ends before the next one
const MYSTICAL_FIRE_HIT = {
  scale: 1.8,
  animOptions: { startFrame: 4, frameRate: 47 }
}
const MYSTICAL_FIRE_EXPLOSION = {
  scale: 3.6,
  animOptions: { startFrame: 3, frameRate: 24 }
}

const mysticalFireStrikeTime = (flame: number) =>
  MYSTICAL_FIRE_CIRCLE_MS + flame * MYSTICAL_FIRE_STRIKE_STAGGER_MS

// only the frame's brightest pixels, so an additive copy lights the core of
// a flame instead of laying a pale halo over the whole sprite
const BRIGHT_CORE_MIN_CHANNEL_SUM = 560
function brightCoreFrame(
  scene: AbilityAnimationArgs["scene"],
  textureKey: string,
  frameName: string
) {
  return derivedFrameTexture(scene, textureKey, frameName, "core", (pixels) => {
    for (let i = 0; i < pixels.length; i += 4) {
      const channelSum = pixels[i] + pixels[i + 1] + pixels[i + 2]
      if (channelSum < BRIGHT_CORE_MIN_CHANNEL_SUM) pixels[i + 3] = 0
    }
  })
}

// four tones picked by brightness, so another move's sprite takes on the
// palette of the ability it is reused for
function recolouredFrame(
  scene: AbilityAnimationArgs["scene"],
  textureKey: string,
  frameName: string,
  paletteName: string,
  tones: number[]
) {
  return derivedFrameTexture(
    scene,
    textureKey,
    frameName,
    paletteName,
    (pixels) => {
      for (let i = 0; i < pixels.length; i += 4) {
        const brightness =
          (pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11) / 255
        const toneIndex =
          brightness < 0.38
            ? 0
            : brightness < 0.55
              ? 1
              : brightness < 0.75
                ? 2
                : 3
        const tone = tones[toneIndex]
        pixels[i] = (tone >> 16) & 0xff
        pixels[i + 1] = (tone >> 8) & 0xff
        pixels[i + 2] = tone & 0xff
      }
    }
  )
}

// plays an animation frame by frame through derived textures, at the
// animation's own frame names and rate
function playDerivedAnimation(
  scene: AbilityAnimationArgs["scene"],
  animationKey: string,
  derive: (textureKey: string, frameName: string) => string | null,
  options: {
    x: number
    y: number
    scale: number
    depth: number
  }
) {
  const animation = scene.anims.get(animationKey)
  if (!animation) return null
  const frames = animation.frames.map(({ textureKey, textureFrame }) =>
    derive(textureKey, String(textureFrame))
  )
  if (frames.some((key) => key === null)) return null
  const image = scene.add
    .image(snapToVfxPixel(options.x), snapToVfxPixel(options.y), frames[0]!)
    .setScale(options.scale)
    .setDepth(options.depth)
  scene.abilitiesVfxGroup?.add(image)
  let shown = 0
  scene.time.addEvent({
    delay: 1000 / animation.frameRate,
    repeat: frames.length - 1,
    callback: () => {
      shown++
      if (!image.active) return
      if (shown >= frames.length) image.destroy()
      else image.setTexture(frames[shown]!)
    }
  })
  return image
}

export function readFramePixels(
  scene: AbilityAnimationArgs["scene"],
  textureKey: string,
  frameName: string
) {
  const texture = scene.textures.get(textureKey)
  if (!texture.has(frameName)) return null
  const frame = texture.get(frameName)
  const image = frame.source.image
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })
  if (!context || !(image instanceof HTMLImageElement)) return null
  context.canvas.width = frame.realWidth
  context.canvas.height = frame.realHeight
  context.drawImage(
    image,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    frame.x,
    frame.y,
    frame.cutWidth,
    frame.cutHeight
  )
  return context.getImageData(0, 0, frame.realWidth, frame.realHeight)
}

function derivedFrameTexture(
  scene: AbilityAnimationArgs["scene"],
  textureKey: string,
  frameName: string,
  variant: string,
  transform: (pixels: Uint8ClampedArray) => void
) {
  const derivedKey = `${textureKey}:${frameName}:${variant}`
  if (scene.textures.exists(derivedKey)) return derivedKey
  const pixels = readFramePixels(scene, textureKey, frameName)
  if (!pixels) return null
  const texture = scene.textures.createCanvas(
    derivedKey,
    pixels.width,
    pixels.height
  )
  if (!texture) return null
  transform(pixels.data)
  texture.getContext().putImageData(pixels, 0, 0)
  texture.refresh()
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  return derivedKey
}

const PHANTOM_ARM_FIST_FRAME = "FIGHTING/FIST/000.png"
const PHANTOM_ARM_SCALE = 2
const PHANTOM_ARM_PIXEL = 2
const PHANTOM_ARM_LAUNCH_OFFSET = 24
const PHANTOM_ARM_CONTACT_OFFSET = 36
const PHANTOM_ARM_THIN_MS = 55
const PHANTOM_ARM_TRAIL_GROW_MS = 120
const PHANTOM_ARM_TRAIL_BACK = 16
const PHANTOM_ARM_GLOW_PULSES_PER_SECOND = 2.5
// [offset across the flight, length, half width at the fist, phase]
const PHANTOM_ARM_FLAME_TONGUES = [
  [-9, 52, 9, 0],
  [0, 76, 12, 2.1],
  [9, 46, 8, 4.2]
]
// [width ratio, length ratio, colour, alpha], drawn outermost first
const PHANTOM_ARM_FLAME_LAYERS = [
  [1.2, 1.05, 0x73cda5, 0.375],
  [0.95, 0.95, 0x9ee6c3, 0.5],
  [0.6, 0.78, 0xc8f5dc, 0.75],
  [0.28, 0.5, 0xf0fff7, 1]
]
const PHANTOM_ARM_FLAME_STEPS = 12
const PHANTOM_ARM_FLAME_NECK = 0.65
const PHANTOM_ARM_FLAME_SHOULDER = 0.2
const PHANTOM_ARM_FLAME_SWAY = 4
const PHANTOM_ARM_FLAME_TIP_FLICKER = 0.12
const PHANTOM_ARM_FLAME_FLICKERS_PER_SECOND = 3
const PHANTOM_ARM_LINE: [number, number, number, number] = [200, 245, 220, 255]
const PHANTOM_ARM_RIM: [number, number, number, number] = [115, 205, 165, 150]
const PHANTOM_ARM_BODY: [number, number, number, number] = [70, 150, 115, 100]
const PHANTOM_ARM_EDGE: [number, number, number, number] = [40, 85, 65, 200]
const PHANTOM_ARM_IMPACT_FRAMES = 3
const PHANTOM_ARM_IMPACT_FRAME_MS = 50

// the FIGHTING fist icon's light lines become the glowing outline of a
// see-through jade fist, ringed by a dark edge so it reads on any floor
function phantomArmFrame(
  scene: AbilityAnimationArgs["scene"],
  variant: "body" | "lines"
) {
  return derivedFrameTexture(
    scene,
    "abilities",
    PHANTOM_ARM_FIST_FRAME,
    `phantom-arm-${variant}`,
    (pixels) => {
      const source = pixels.slice()
      const width = Math.round(Math.sqrt(source.length / 4))
      const isOpaque = (x: number, y: number) =>
        x >= 0 &&
        y >= 0 &&
        x < width &&
        y < width &&
        source[(y * width + x) * 4 + 3] > 0
      const isLine = (x: number, y: number) =>
        isOpaque(x, y) && source[(y * width + x) * 4] > 150
      const touches = (
        x: number,
        y: number,
        test: (x: number, y: number) => boolean
      ) =>
        test(x + 1, y) || test(x - 1, y) || test(x, y + 1) || test(x, y - 1)
      for (let y = 0; y < width; y++) {
        for (let x = 0; x < width; x++) {
          const tone = isLine(x, y)
            ? PHANTOM_ARM_LINE
            : variant === "lines"
              ? null
              : isOpaque(x, y)
                ? touches(x, y, isLine)
                  ? PHANTOM_ARM_RIM
                  : PHANTOM_ARM_BODY
                : touches(x, y, isOpaque)
                  ? PHANTOM_ARM_EDGE
                  : null
          pixels.set(tone ?? [0, 0, 0, 0], (y * width + x) * 4)
        }
      }
    }
  )
}

// a chakra flame streaming behind the fist: a few wavy tongues whose ripple
// runs back to their flickering tips, see-through like the fist itself
function drawPhantomArmTrail(
  graphics: Phaser.GameObjects.Graphics,
  fist: Point,
  direction: Point,
  grow: number,
  elapsedMs: number
) {
  graphics.clear()
  if (grow <= 0) return
  const across = { x: -direction.y, y: direction.x }
  const backX = fist.x - direction.x * PHANTOM_ARM_TRAIL_BACK
  const backY = fist.y - direction.y * PHANTOM_ARM_TRAIL_BACK
  const flickerMs = REDUCED_MOTION
    ? 0
    : Math.floor(elapsedMs / VFX_FRAME_MS) * VFX_FRAME_MS
  const flickerTurns =
    (flickerMs / 1000) * PHANTOM_ARM_FLAME_FLICKERS_PER_SECOND
  const steps = range(0, PHANTOM_ARM_FLAME_STEPS)
  for (const layer of PHANTOM_ARM_FLAME_LAYERS) {
    const [widthRatio, lengthRatio, color, alpha] = layer
    for (const tongue of PHANTOM_ARM_FLAME_TONGUES) {
      const [offset, length, halfWidth, phase] = tongue
      const flicker =
        1 +
        PHANTOM_ARM_FLAME_TIP_FLICKER *
          Math.sin(Math.PI * 2 * flickerTurns * 1.3 + phase)
      const reach = length * lengthRatio * flicker * Math.min(1, grow)
      const point = (step: number, side: 1 | -1) => {
        const t = step / PHANTOM_ARM_FLAME_STEPS
        const sway =
          PHANTOM_ARM_FLAME_SWAY *
          t *
          Math.sin(Math.PI * 2 * (t * 1.3 - flickerTurns) + phase)
        const neck =
          PHANTOM_ARM_FLAME_NECK +
          (1 - PHANTOM_ARM_FLAME_NECK) *
            Math.min(1, t / PHANTOM_ARM_FLAME_SHOULDER)
        const width = side * halfWidth * widthRatio * neck * (1 - t) ** 0.8
        const along = t * reach
        const sideways = offset + sway + width
        return {
          x: backX - direction.x * along + across.x * sideways,
          y: backY - direction.y * along + across.y * sideways
        }
      }
      fillPixelPolygon(
        graphics,
        [
          ...steps.map((step) => point(step, 1)),
          ...[...steps].reverse().map((step) => point(step, -1))
        ],
        PHANTOM_ARM_PIXEL,
        color,
        alpha
      )
    }
  }
}

// the PSYCHIC burst repainted in the arm's jade, darkest pixels to the edge
function phantomArmImpactFrame(
  scene: AbilityAnimationArgs["scene"],
  index: number
) {
  const tonesFromDark = [
    PHANTOM_ARM_EDGE,
    [70, 150, 115, 255],
    [115, 205, 165, 255],
    PHANTOM_ARM_LINE
  ]
  return derivedFrameTexture(
    scene,
    "attacks",
    `${HitSprite.PSYCHIC_HIT}/${String(index).padStart(3, "0")}.png`,
    "phantom-arm-jade",
    (pixels) => {
      for (let offset = 0; offset < pixels.length; offset += 4) {
        const alpha = pixels[offset + 3]
        if (alpha === 0) continue
        const brightness =
          (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 765
        const tone =
          tonesFromDark[
            Math.min(
              tonesFromDark.length - 1,
              Math.floor(brightness * tonesFromDark.length)
            )
          ]
        pixels.set([tone[0], tone[1], tone[2], alpha], offset)
      }
    }
  )
}

function playPhantomArmImpact(
  scene: AbilityAnimationArgs["scene"],
  position: Point
) {
  const frameKeys = range(0, PHANTOM_ARM_IMPACT_FRAMES - 1).map((index) =>
    phantomArmImpactFrame(scene, index)
  )
  if (frameKeys.some((key) => key === null)) return
  const hit = scene.add
    .image(position.x, position.y, frameKeys[0]!)
    .setScale(...AttackSpriteScale[HitSprite.PSYCHIC_HIT])
    .setDepth(DEPTH.HIT_FX_ABOVE_POKEMON)
  scene.abilitiesVfxGroup?.add(hit)
  let frameIndex = 0
  // the burst stops before its dots scatter round the target
  scene.time.addEvent({
    delay: PHANTOM_ARM_IMPACT_FRAME_MS,
    repeat: PHANTOM_ARM_IMPACT_FRAMES - 1,
    callback: () => {
      frameIndex++
      if (frameIndex >= PHANTOM_ARM_IMPACT_FRAMES) hit.destroy()
      else hit.setTexture(frameKeys[frameIndex]!)
    }
  })
}

const phantomArmAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const bodyKey = phantomArmFrame(scene, "body")
  const linesKey = phantomArmFrame(scene, "lines")
  if (!bodyKey || !linesKey) return
  const casterAt = unitPosition(args, args.positionX, args.positionY)
  const targetAt = unitPosition(args, args.targetX, args.targetY)
  const caster = casterAt()
  const target = targetAt()
  const flightAngle = Math.atan2(target.y - caster.y, target.x - caster.x)
  const direction = { x: Math.cos(flightAngle), y: Math.sin(flightAngle) }
  const start = {
    x: caster.x + direction.x * PHANTOM_ARM_LAUNCH_OFFSET,
    y: caster.y + direction.y * PHANTOM_ARM_LAUNCH_OFFSET
  }
  const contact = () => {
    const { x, y } = targetAt()
    return {
      x: x - direction.x * PHANTOM_ARM_CONTACT_OFFSET,
      y: y - direction.y * PHANTOM_ARM_CONTACT_OFFSET
    }
  }
  const fistRotation = flightAngle + Math.PI / 2
  const trail = scene.add.graphics().setDepth(DEPTH.ABILITY)
  const fist = scene.add
    .image(start.x, start.y, bodyKey)
    .setScale(PHANTOM_ARM_SCALE)
    .setRotation(fistRotation)
    .setDepth(DEPTH.ABILITY)
  const glow = scene.add
    .image(start.x, start.y, linesKey)
    .setScale(PHANTOM_ARM_SCALE)
    .setRotation(fistRotation)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.ABILITY)
  scene.abilitiesVfxGroup?.addMultiple([trail, fist, glow])
  const snap = (value: number) =>
    Math.round(value / PHANTOM_ARM_PIXEL) * PHANTOM_ARM_PIXEL
  let hasLanded = false
  scene.tweens.addCounter({
    from: 0,
    to: PHANTOM_ARM_FLIGHT_MS + PHANTOM_ARM_THIN_MS,
    duration: PHANTOM_ARM_FLIGHT_MS + PHANTOM_ARM_THIN_MS,
    onUpdate: (tween) => {
      const elapsed = (tween.getValue() ?? 0) as number
      const end = contact()
      const flight = Math.min(1, elapsed / PHANTOM_ARM_FLIGHT_MS)
      const position = {
        x: snap(start.x + (end.x - start.x) * flight),
        y: snap(start.y + (end.y - start.y) * flight)
      }
      if (flight >= 1 && !hasLanded) {
        hasLanded = true
        playPhantomArmImpact(scene, targetAt())
      }
      const grow =
        flight < 1 ? Math.min(1, elapsed / PHANTOM_ARM_TRAIL_GROW_MS) : 0
      if (!REDUCED_MOTION) {
        drawPhantomArmTrail(trail, position, direction, grow, elapsed)
      }
      fist.setPosition(position.x, position.y)
      glow.setPosition(position.x, position.y)
      const isThinning = flight >= 1
      fist.setTexture(isThinning ? linesKey : bodyKey)
      const pulse = REDUCED_MOTION
        ? 0.5
        : 0.5 +
          0.5 *
            Math.sin(
              (elapsed / 1000) *
                Math.PI *
                2 *
                PHANTOM_ARM_GLOW_PULSES_PER_SECOND
            )
      glow.setVisible(!isThinning).setAlpha(stepVfxAlpha(0.1 + 0.25 * pulse))
    },
    onComplete: () => {
      trail.destroy()
      fist.destroy()
      glow.destroy()
    }
  })
}

// a cast's hits arrive as separate messages, so the streak on a cell is
// counted here to make each flame land harder than the one before
const mysticalFireHitStreaks = new Map<string, { count: number; at: number }>()
function nextMysticalFireHitScale(args: AbilityAnimationArgs) {
  const cell = `${args.targetX},${args.targetY}`
  const now = args.scene.time.now
  const previous = mysticalFireHitStreaks.get(cell)
  const count =
    previous && now - previous.at < MYSTICAL_FIRE_HIT_STREAK_MS
      ? previous.count + 1
      : 0
  mysticalFireHitStreaks.set(cell, { count, at: now })
  return MYSTICAL_FIRE_ESCALATING_HIT_SCALES[
    Math.min(count, MYSTICAL_FIRE_ESCALATING_HIT_SCALES.length - 1)
  ]
}

const mysticalFireCircleAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const center = unitPosition(
    args,
    args.targetX,
    args.targetY,
    MYSTICAL_FIRE_RING_LIFT
  )
  if (!scene.textures.get("abilities").has(MYSTICAL_FIRE_FLAME_FRAME)) return
  const coreKey = brightCoreFrame(scene, "abilities", MYSTICAL_FIRE_FLAME_FRAME)
  const flames = range(0, MYSTICAL_FIRE_FLAMES - 1).map(() => {
    const flame = scene.add
      .sprite(center().x, center().y, "abilities", MYSTICAL_FIRE_FLAME_FRAME)
      .setScale(MYSTICAL_FIRE_FLAME_SCALE)
    scene.abilitiesVfxGroup?.add(flame)
    const glow = coreKey
      ? scene.add
          .image(center().x, center().y, coreKey)
          .setTint(MYSTICAL_FIRE_FLAME_GLOW_TINT)
          .setAlpha(MYSTICAL_FIRE_FLAME_GLOW_ALPHA)
          .setBlendMode(Phaser.BlendModes.ADD)
      : null
    if (glow) scene.abilitiesVfxGroup?.add(glow)
    return { flame, glow }
  })
  const destroyFlame = ({ flame, glow }: (typeof flames)[number]) => {
    flame.destroy()
    glow?.destroy()
  }

  const duration = mysticalFireStrikeTime(MYSTICAL_FIRE_FLAMES - 1)
  const placeFlames = (elapsed: number) => {
    const { x, y } = center()
    // the spin speeds up through the cast, as if the dives wind it tighter
    const turn = REDUCED_MOTION
      ? 0
      : ((elapsed + (elapsed * elapsed) / duration) / MYSTICAL_FIRE_TURN_MS) *
        Math.PI *
        2
    const isMirrored = Math.floor(elapsed / MYSTICAL_FIRE_FLICKER_MS) % 2 === 1
    const dived = range(0, MYSTICAL_FIRE_FLAMES - 1).filter(
      (index) => elapsed >= mysticalFireStrikeTime(index)
    ).length
    const scale =
      MYSTICAL_FIRE_FLAME_SCALE + MYSTICAL_FIRE_FLAME_SWELL_PER_DIVE * dived
    flames.forEach((pair, index) => {
      const { flame, glow } = pair
      // the flames can be wiped early with the fight's other effects
      if (!flame.active) return
      const timeLeft = mysticalFireStrikeTime(index) - elapsed
      if (timeLeft <= 0) {
        destroyFlame(pair)
        return
      }
      const dive = Math.min(1, timeLeft / MYSTICAL_FIRE_DIVE_MS)
      const radius =
        (MYSTICAL_FIRE_RING_RADIUS -
          MYSTICAL_FIRE_RING_TIGHTEN_PER_DIVE * dived) *
        dive
      const angle = ((index + 0.5) / flames.length) * Math.PI * 2 + turn
      const depthSide = Math.sin(angle)
      const flameX = snapToVfxPixel(x + Math.cos(angle) * radius)
      const flameY = snapToVfxPixel(
        y + depthSide * radius * MYSTICAL_FIRE_RING_SQUASH
      )
      const depth =
        depthSide < 0 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY
      flame
        .setFlipX(isMirrored)
        .setScale(scale)
        .setPosition(flameX, flameY)
        .setDepth(depth)
      glow
        ?.setFlipX(isMirrored)
        .setScale(scale * 1.15)
        .setPosition(flameX, flameY - VFX_PIXEL)
        .setDepth(depth)
    })
  }
  placeFlames(0)
  scene.tweens.addCounter({
    from: 0,
    to: duration,
    duration,
    onUpdate: (tween) => placeFlames(tween.getValue() ?? 0),
    onComplete: () => flames.forEach(destroyFlame)
  })
}

function burstMysticalFire(
  args: AbilityAnimationArgs,
  ap: number,
  options: AbilityAnimationOptions,
  holdMs = 0
) {
  const { scene } = args
  const at = unitPosition(
    args,
    args.targetX,
    args.targetY,
    MYSTICAL_FIRE_HIT_LIFT
  )
  const { x, y } = at()
  const burst = addAbilitySprite(scene, "FLAME_HIT", ap, [x, y], options)
  if (!burst) return
  followEveryFrame(scene, burst, at)
  if (holdMs > 0) holdCurrentFrame(scene, burst, holdMs)
  glowHitCore(scene, burst, at, {
    textureKey: "abilities",
    scale: 1.25,
    tint: MYSTICAL_FIRE_HIT_GLOW_TINT,
    alpha: MYSTICAL_FIRE_HIT_GLOW_ALPHA,
    frames: MYSTICAL_FIRE_HIT_GLOW_FRAMES
  })
}

// an impact hold: the effect waits on its current frame before playing out
function holdCurrentFrame(
  scene: AbilityAnimationArgs["scene"],
  sprite: Phaser.GameObjects.Sprite,
  holdMs: number
) {
  sprite.anims.pause()
  scene.time.delayedCall(holdMs, () => {
    if (sprite.active) sprite.anims.resume()
  })
}

// an additive copy of the hit's bright core over its first frames only
function glowHitCore(
  scene: AbilityAnimationArgs["scene"],
  hit: Phaser.GameObjects.Sprite,
  position: () => Point,
  glow: {
    textureKey: string
    scale: number
    tint: number
    alpha: number
    frames: number
  }
) {
  const { x, y } = position()
  const core = scene.add
    .image(x, y, glow.textureKey, hit.frame.name)
    .setScale(hit.scaleX * glow.scale)
    .setTint(glow.tint)
    .setAlpha(glow.alpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(hit.depth)
  scene.abilitiesVfxGroup?.add(core)
  followEveryFrame(scene, core, position)
  const showCore = () => {
    const coreKey = brightCoreFrame(scene, glow.textureKey, hit.frame.name)
    if (coreKey) core.setTexture(coreKey)
    else core.setVisible(false)
  }
  showCore()
  let framesShown = 1
  hit.on(Phaser.Animations.Events.ANIMATION_UPDATE, () => {
    framesShown++
    if (framesShown > glow.frames) core.destroy()
    else if (core.active) showCore()
  })
  hit.once(Phaser.GameObjects.Events.DESTROY, () => core.destroy())
}

const TELEPORT_STRIKE_HIT_SCALE = 2.6
const TELEPORT_STRIKE_HIT_FRAME_RATE = 14
const TELEPORT_STRIKE_HOLD_MS = 100
const TELEPORT_STRIKE_GLOW_TINT = 0xff9ad8
const TELEPORT_STRIKE_GLOW_ALPHA = 0.35
const TELEPORT_STRIKE_GLOW_FRAMES = 2
const TELEPORT_STRIKE_LIFT = 8

const teleportStrikeAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const at = unitPosition(
    args,
    args.targetX,
    args.targetY,
    TELEPORT_STRIKE_LIFT
  )
  const { x, y } = at()
  const hit = addAbilitySprite(scene, HitSprite.PSYCHIC_HIT, 0, [x, y], {
    textureKey: "attacks",
    frame: `${HitSprite.PSYCHIC_HIT}/000.png`,
    scale: TELEPORT_STRIKE_HIT_SCALE,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON,
    animOptions: { frameRate: TELEPORT_STRIKE_HIT_FRAME_RATE }
  })
  if (!hit) return
  followEveryFrame(scene, hit, at)
  if (!REDUCED_MOTION) holdCurrentFrame(scene, hit, TELEPORT_STRIKE_HOLD_MS)
  glowHitCore(scene, hit, at, {
    textureKey: "attacks",
    scale: 1.115,
    tint: TELEPORT_STRIKE_GLOW_TINT,
    alpha: TELEPORT_STRIKE_GLOW_ALPHA,
    frames: TELEPORT_STRIKE_GLOW_FRAMES
  })
}

function scorchMysticalFireGround(args: AbilityAnimationArgs) {
  const { scene } = args
  if (!scene.textures.get("abilities").has(MYSTICAL_FIRE_SCORCH_FRAME)) return
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const [scaleX, scaleY] = MYSTICAL_FIRE_SCORCH_SCALE
  const scorch = scene.add
    .image(
      snapToVfxPixel(x),
      snapToVfxPixel(y + MYSTICAL_FIRE_SCORCH_DROP),
      "abilities",
      MYSTICAL_FIRE_SCORCH_FRAME
    )
    .setScale(scaleX, scaleY)
    .setTint(MYSTICAL_FIRE_SCORCH_TINT)
    .setDepth(DEPTH.ABILITY_BELOW_POKEMON)
  scene.abilitiesVfxGroup?.add(scorch)
  scene.tweens.addCounter({
    from: 0,
    to: MYSTICAL_FIRE_SCORCH_MS,
    duration: MYSTICAL_FIRE_SCORCH_MS,
    onUpdate: (tween) => {
      const steppedMs =
        Math.floor((tween.getValue() ?? 0) / VFX_FRAME_MS) * VFX_FRAME_MS
      const left = Math.max(0, 1 - steppedMs / MYSTICAL_FIRE_SCORCH_MS)
      scorch.setScale(scaleX * left, scaleY * left)
    },
    onComplete: () => scorch.destroy()
  })
}

const mysticalFireExplosionAnimation: AbilityAnimation = (args) => {
  scorchMysticalFireGround(args)
  burstMysticalFire(
    args,
    args.ap,
    MYSTICAL_FIRE_EXPLOSION,
    REDUCED_MOTION ? 0 : MYSTICAL_FIRE_EXPLOSION_HOLD_MS
  )
}

const mysticalFireHitAnimation: AbilityAnimation = (args) =>
  burstMysticalFire(args, 0, {
    ...MYSTICAL_FIRE_HIT,
    scale: nextMysticalFireHitScale(args)
  })

// a cast sends its circle and each strike separately. This plays all of them
// for the sprite viewer, and only a hit when Magic Bounce sends the fire back
const mysticalFireAnimation: AbilityAnimation = (args) => {
  if (!args.casterId) {
    mysticalFireHitAnimation(args)
    return
  }
  mysticalFireCircleAnimation(args)
  range(0, MYSTICAL_FIRE_FLAMES - 1).forEach((flame) => {
    const isLastFlame = flame === MYSTICAL_FIRE_FLAMES - 1
    const strike = isLastFlame
      ? mysticalFireExplosionAnimation
      : mysticalFireHitAnimation
    args.scene.time.delayedCall(mysticalFireStrikeTime(flame), () =>
      strike(args)
    )
  })
}

// built from the bolt sheet alone, as Double Shock is from its own: the
// sheet's crackles circle the caster first as it charges, then the bolt and
// its glow land with a hold on the impact and the sheet's burst frames
// replay bigger under it
const RISING_VOLTAGE_FRAME_RATE = 18
const RISING_VOLTAGE_GROUND_DROP = 34
const RISING_VOLTAGE_ORIGIN: [number, number] = [0.5, 0.88]
// animation frame indexes count from 1: frame 3 is the white impact burst
// and the strike ends at frame 5, before the crackles
const RISING_VOLTAGE_IMPACT_FRAME = 3
const RISING_VOLTAGE_LAST_STRIKE_FRAME = 5
const RISING_VOLTAGE_IMPACT_MS = 2 * (1000 / RISING_VOLTAGE_FRAME_RATE)
const RISING_VOLTAGE_HOLD_MS = 100
const RISING_VOLTAGE_GLOW_TINT = 0x9fd8ff
const RISING_VOLTAGE_GLOW_ALPHA = 0.3
const RISING_VOLTAGE_GLOW_SCALE = 1.2
const RISING_VOLTAGE_BURST_SCALE = 1.5
// the burst frames of the sheet, played again big under the strike
const RISING_VOLTAGE_BURST_START_FRAME = 2
// the crackles are the sheet's frames 5 to 12, counted from 0
const RISING_VOLTAGE_CRACKLE_START_FRAME = 5
const RISING_VOLTAGE_CRACKLE_FRAME_RATE = 24
const RISING_VOLTAGE_ORB_FRAME_MS = 50
const RISING_VOLTAGE_ORB_FRAMES = 4
const RISING_VOLTAGE_ORB_SCALE = 2
const RISING_VOLTAGE_GATHER_FRAME_RATE = 16
const RISING_VOLTAGE_SCALE_PER_CHARGE = 0.15
const RISING_VOLTAGE_MAX_SCALED_CHARGES = 4
const RISING_VOLTAGE_CRACKLE_SCALE = 0.8
// where the crackle frames gather in the sheet, put on the caster's body
const RISING_VOLTAGE_CRACKLE_ORIGIN: [number, number] = [0.48, 0.7]
const RISING_VOLTAGE_CRACKLE_LIFT = 8

function cutRisingVoltageStrike(
  scene: AbilityAnimationArgs["scene"],
  sprite: Phaser.GameObjects.Sprite,
  holdMs: number
) {
  sprite.on(
    Phaser.Animations.Events.ANIMATION_UPDATE,
    (_animation: unknown, animFrame: Phaser.Animations.AnimationFrame) => {
      const isImpact = animFrame.index === RISING_VOLTAGE_IMPACT_FRAME
      if (holdMs > 0 && isImpact) holdCurrentFrame(scene, sprite, holdMs)
      if (animFrame.index <= RISING_VOLTAGE_LAST_STRIKE_FRAME) return
      sprite.setVisible(false)
      // not destroyed inside the animation update, it would break the loop
      setTimeout(() => sprite.destroy(), 0)
    }
  )
}

// the bolt and a bigger additive copy of itself playing in step
function playRisingVoltageWithGlow(
  scene: AbilityAnimationArgs["scene"],
  position: () => Point,
  options: {
    scale: number
    holdMs: number
    startFrame?: number
    depth?: number
  }
) {
  const { x, y } = position()
  const animOptions = {
    frameRate: RISING_VOLTAGE_FRAME_RATE,
    startFrame: options.startFrame ?? 0
  }
  const glow = addAbilitySprite(scene, Ability.RISING_VOLTAGE, 0, [x, y], {
    scale: options.scale * RISING_VOLTAGE_GLOW_SCALE,
    origin: RISING_VOLTAGE_ORIGIN,
    tint: RISING_VOLTAGE_GLOW_TINT,
    alpha: RISING_VOLTAGE_GLOW_ALPHA,
    depth: (options.depth ?? DEPTH.ABILITY) - 1,
    animOptions
  })
  glow?.setBlendMode(Phaser.BlendModes.ADD)
  const bolt = addAbilitySprite(scene, Ability.RISING_VOLTAGE, 0, [x, y], {
    scale: options.scale,
    origin: RISING_VOLTAGE_ORIGIN,
    depth: options.depth,
    animOptions
  })
  ;[glow, bolt].forEach((sprite) => {
    if (!sprite) return
    followEveryFrame(scene, sprite, position)
    cutRisingVoltageStrike(scene, sprite, options.holdMs)
  })
}

function playRisingVoltageOrb(
  scene: AbilityAnimationArgs["scene"],
  position: () => Point,
  durationMs: number,
  scaleAt: (elapsedMs: number) => number
) {
  const { x, y } = position()
  const orb = scene.add
    .image(x, y, "abilities", "RISING_VOLTAGE_CHARGE/000.png")
    .setScale(scaleAt(0))
    .setDepth(DEPTH.ABILITY_BELOW_POKEMON)
  scene.abilitiesVfxGroup?.add(orb)
  followEveryFrame(scene, orb, position)
  let step = 0
  const steps = Math.ceil(durationMs / RISING_VOLTAGE_ORB_FRAME_MS)
  scene.time.addEvent({
    delay: RISING_VOLTAGE_ORB_FRAME_MS,
    repeat: steps - 1,
    callback: () => {
      if (!orb.active) return
      step++
      if (step === steps) return orb.destroy()
      orb
        .setFrame(
          `RISING_VOLTAGE_CHARGE/00${step % RISING_VOLTAGE_ORB_FRAMES}.png`
        )
        .setScale(scaleAt(step * RISING_VOLTAGE_ORB_FRAME_MS))
    }
  })
}

const risingVoltageChargeAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const ally = unitPosition(args, args.positionX, args.positionY)
  const caster = unitPosition(args, args.targetX, args.targetY)
  const startedAt = scene.time.now
  const flightMs = RISING_VOLTAGE_ORB_ARRIVAL_MS - RISING_VOLTAGE_ORB_HOLD_MS
  const position = () => {
    const elapsed = scene.time.now - startedAt - RISING_VOLTAGE_ORB_HOLD_MS
    const progress = REDUCED_MOTION
      ? 0
      : Phaser.Math.Clamp(elapsed / flightMs, 0, 1) ** 2
    const from = ally()
    const to = caster()
    return {
      x: Phaser.Math.Linear(from.x, to.x, progress),
      y: Phaser.Math.Linear(from.y, to.y, progress)
    }
  }
  playRisingVoltageOrb(
    scene,
    position,
    RISING_VOLTAGE_ORB_ARRIVAL_MS,
    () => RISING_VOLTAGE_ORB_SCALE
  )
}

const risingVoltageGatherAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const caster = unitPosition(args, args.positionX, args.positionY)
  scene.time.delayedCall(RISING_VOLTAGE_ORB_ARRIVAL_MS, () => {
    playRisingVoltageOrb(
      scene,
      caster,
      RISING_VOLTAGE_GATHERED_STRIKE_MS - RISING_VOLTAGE_ORB_ARRIVAL_MS,
      (elapsedMs) =>
        elapsedMs < RISING_VOLTAGE_ORB_FRAME_MS
          ? RISING_VOLTAGE_ORB_SCALE + 1
          : RISING_VOLTAGE_ORB_SCALE + 2
    )
    const { x, y } = caster()
    const burst = addAbilitySprite(scene, "RISING_VOLTAGE_GATHER", 0, [x, y], {
      scale: 2,
      depth: DEPTH.ABILITY_BELOW_POKEMON,
      animOptions: { frameRate: RISING_VOLTAGE_GATHER_FRAME_RATE }
    })
    if (burst) followEveryFrame(scene, burst, caster)
  })
}

const risingVoltageAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const charges = Math.min(
    args.data?.charges ?? 0,
    RISING_VOLTAGE_MAX_SCALED_CHARGES
  )
  const strikeScale = 1 + RISING_VOLTAGE_SCALE_PER_CHARGE * charges
  const boltFoot = unitPosition(
    args,
    args.targetX,
    args.targetY,
    -RISING_VOLTAGE_GROUND_DROP
  )
  const chargeMs = charges > 0 ? 0 : RISING_VOLTAGE_CHARGE_MS
  if (charges === 0) {
    const casterBody = unitPosition(
      args,
      args.positionX,
      args.positionY,
      RISING_VOLTAGE_CRACKLE_LIFT
    )
    const { x, y } = casterBody()
    const crackles = addAbilitySprite(
      scene,
      Ability.RISING_VOLTAGE,
      0,
      [x, y],
      {
        scale: RISING_VOLTAGE_CRACKLE_SCALE,
        origin: RISING_VOLTAGE_CRACKLE_ORIGIN,
        animOptions: {
          startFrame: RISING_VOLTAGE_CRACKLE_START_FRAME,
          frameRate: RISING_VOLTAGE_CRACKLE_FRAME_RATE
        }
      }
    )
    if (crackles) followEveryFrame(scene, crackles, casterBody)
  }
  scene.time.delayedCall(chargeMs, () => {
    playRisingVoltageWithGlow(scene, boltFoot, {
      scale: strikeScale,
      holdMs: REDUCED_MOTION ? 0 : RISING_VOLTAGE_HOLD_MS
    })
  })
  const burstAtMs = chargeMs + RISING_VOLTAGE_IMPACT_MS
  scene.time.delayedCall(burstAtMs, () =>
    playRisingVoltageWithGlow(scene, boltFoot, {
      scale: RISING_VOLTAGE_BURST_SCALE * strikeScale,
      holdMs: 0,
      startFrame: RISING_VOLTAGE_BURST_START_FRAME,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  )
}

// each fireball's shadow grows on the cell while it falls from the sky
const ERUPTION_FALL_MS = 420
const ERUPTION_FALL_HEIGHT = 300
const ERUPTION_FALL_DRIFT_X = 70
const ERUPTION_ORB_FRAME = `${Ability.ERUPTION}/001.png`
const ERUPTION_ORB_SCALE = 2.6
const ERUPTION_ORB_GLOW_TINT = 0xffc030
const ERUPTION_SHADOW_TINT = 0x1a1410
const ERUPTION_SHADOW_DROP = 26
const ERUPTION_SHADOW_SCALE: [number, number] = [2.6, 0.9]
const ERUPTION_SHADOW_START_SIZE = 0.3
const ERUPTION_LANDING_FIRST_FRAME = 3
const ERUPTION_LANDING_FRAME_RATE = 18
const ERUPTION_FIRE_HIT_SCALE = 3

const eruptionAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  if (!scene.textures.get("abilities").has(ERUPTION_ORB_FRAME)) return
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const drift = args.flip ? ERUPTION_FALL_DRIFT_X : -ERUPTION_FALL_DRIFT_X
  const shadow = scene.add
    .image(
      snapToVfxPixel(x),
      snapToVfxPixel(y + ERUPTION_SHADOW_DROP),
      "abilities",
      ERUPTION_ORB_FRAME
    )
    .setTint(ERUPTION_SHADOW_TINT)
    .setDepth(DEPTH.ABILITY_GROUND_LEVEL)
  const orb = scene.add
    .image(x, y, "abilities", ERUPTION_ORB_FRAME)
    .setScale(ERUPTION_ORB_SCALE)
    .setDepth(DEPTH.ABILITY)
  const glowKey = brightCoreFrame(scene, "abilities", ERUPTION_ORB_FRAME)
  const glow = glowKey
    ? scene.add
        .image(x, y, glowKey)
        .setScale(ERUPTION_ORB_SCALE * 1.2)
        .setTint(ERUPTION_ORB_GLOW_TINT)
        .setAlpha(0.45)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.ABILITY)
    : null
  scene.abilitiesVfxGroup?.addMultiple(
    [shadow, orb, glow].filter((object) => object !== null)
  )
  const place = (elapsed: number) => {
    const steppedMs = Math.floor(elapsed / VFX_FRAME_MS) * VFX_FRAME_MS
    const linear = Math.min(1, steppedMs / ERUPTION_FALL_MS)
    const fall = Math.min(1, elapsed / ERUPTION_FALL_MS) ** 2
    const size =
      ERUPTION_SHADOW_START_SIZE + (1 - ERUPTION_SHADOW_START_SIZE) * linear
    shadow.setScale(
      ERUPTION_SHADOW_SCALE[0] * size,
      ERUPTION_SHADOW_SCALE[1] * size
    )
    const orbX = x + drift * (1 - fall)
    const orbY = y - ERUPTION_FALL_HEIGHT * (1 - fall)
    orb.setPosition(orbX, orbY)
    glow?.setPosition(orbX, orbY)
  }
  place(0)
  scene.tweens.addCounter({
    from: 0,
    to: ERUPTION_FALL_MS,
    duration: ERUPTION_FALL_MS,
    onUpdate: (tween) => place(tween.getValue() ?? 0),
    onComplete: () => {
      shadow.destroy()
      orb.destroy()
      glow?.destroy()
      addAbilitySprite(scene, Ability.ERUPTION, 0, [x, y], {
        scale: ERUPTION_ORB_SCALE,
        animOptions: {
          startFrame: ERUPTION_LANDING_FIRST_FRAME,
          frameRate: ERUPTION_LANDING_FRAME_RATE
        }
      })
      addAbilitySprite(scene, HitSprite.FIRE_HIT, 0, [x, y], {
        textureKey: "attacks",
        frame: `${HitSprite.FIRE_HIT}/000.png`,
        scale: ERUPTION_FIRE_HIT_SCALE,
        depth: DEPTH.HIT_FX_ABOVE_POKEMON
      })
    }
  })
}

// the tail lands bigger and waits on its contact frame before the knockback
const IRON_TAIL_SCALE = 3.6
const IRON_TAIL_FRAME_RATE = 14
const IRON_TAIL_CONTACT_FRAME = 3
const IRON_TAIL_CONTACT_HOLD_MS = 120
const IRON_TAIL_TOWARD_CASTER = 6
const IRON_TAIL_LIFT = 16

const ironTailAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const [casterX] = transformEntityCoordinates(
    args.positionX,
    args.positionY,
    args.flip
  )
  const [targetX, targetY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const towardCaster = Math.sign(casterX - targetX) * IRON_TAIL_TOWARD_CASTER
  const tail = addAbilitySprite(
    scene,
    Ability.IRON_TAIL,
    0,
    [targetX + towardCaster, targetY - IRON_TAIL_LIFT],
    {
      scale: IRON_TAIL_SCALE,
      animOptions: { frameRate: IRON_TAIL_FRAME_RATE }
    }
  )
  if (!tail || REDUCED_MOTION) return
  const holdOnContact = (
    _animation: Phaser.Animations.Animation,
    frame: Phaser.Animations.AnimationFrame
  ) => {
    if (frame.index !== IRON_TAIL_CONTACT_FRAME + 1) return
    tail.off(Phaser.Animations.Events.ANIMATION_UPDATE, holdOnContact)
    holdCurrentFrame(scene, tail, IRON_TAIL_CONTACT_HOLD_MS)
  }
  tail.on(Phaser.Animations.Events.ANIMATION_UPDATE, holdOnContact)
}

// the sphere grows at the paw, then pierces the line, squashing on each
// enemy it passes and waiting a beat on the first one
const AURA_SPHERE_CHARGE_MS = PROJECTILE_TIMINGS.AURASPHERE.charge
const AURA_SPHERE_PAW_OFFSET = PROJECTILE_TIMINGS.AURASPHERE.pawPx
const AURA_SPHERE_CHARGE_START_SCALE = 0.5
const AURA_SPHERE_LAUNCH_SCALE = 2
const AURA_SPHERE_FLIGHT_GROWTH = 1
const AURA_SPHERE_GROWTH_DISTANCE = 400
const AURA_SPHERE_SPEED_PX_PER_MS = PROJECTILE_TIMINGS.AURASPHERE.pxPerMs
const AURA_SPHERE_RANGE_CELLS = 8
const AURA_SPHERE_FIRST_HIT_HOLD_MS = PROJECTILE_TIMINGS.AURASPHERE.firstHitHold
const AURA_SPHERE_PIERCE_SQUASH = 0.35
const AURA_SPHERE_PIERCE_MS = 260
const AURA_SPHERE_PIERCE_REACH = 40
const AURA_SPHERE_HIT_SCALE = 3
const AURA_SPHERE_LIFT = 8

const auraSphereAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const [casterX, casterY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, args.flip)
  const [aimX, aimY] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  const aimLength = Math.hypot(aimX - casterX, aimY - casterY) || 1
  const direction = {
    x: (aimX - casterX) / aimLength,
    y: (aimY - casterY) / aimLength
  }
  const [cellX] = transformEntityCoordinates(0, 0, args.flip)
  const [nextCellX] = transformEntityCoordinates(1, 0, args.flip)
  const cellSize = Math.abs(nextCellX - cellX)
  const start = {
    x: casterX + direction.x * AURA_SPHERE_PAW_OFFSET,
    y: casterY + direction.y * AURA_SPHERE_PAW_OFFSET - AURA_SPHERE_LIFT
  }
  const length = AURA_SPHERE_RANGE_CELLS * cellSize
  const rotation = Math.atan2(direction.y, direction.x)

  const caster = spriteAt(args.pokemonsOnBoard, args.positionX, args.positionY)
  const casterTeam =
    caster && "team" in caster.pokemon ? caster.pokemon.team : undefined
  const pierced = args.pokemonsOnBoard
    .filter(
      (unit) =>
        unit.active &&
        unit !== caster &&
        !(
          casterTeam !== undefined &&
          "team" in unit.pokemon &&
          unit.pokemon.team === casterTeam
        )
    )
    .map((unit) => {
      const along =
        (unit.x - start.x) * direction.x + (unit.y - start.y) * direction.y
      const across = Math.abs(
        (unit.x - start.x) * direction.y - (unit.y - start.y) * direction.x
      )
      return { unit, along, across }
    })
    .filter(
      ({ along, across }) =>
        along > 0 && along < length && across < AURA_SPHERE_PIERCE_REACH
    )
    .sort((a, b) => a.along - b.along)
  const holdAt = pierced[0]?.along ?? Infinity
  const holdMs = REDUCED_MOTION ? 0 : AURA_SPHERE_FIRST_HIT_HOLD_MS
  const reachMs = (along: number) =>
    along / AURA_SPHERE_SPEED_PX_PER_MS + (along > holdAt ? holdMs : 0)

  const sphere = addAbilitySprite(
    scene,
    Ability.AURASPHERE,
    0,
    [start.x, start.y],
    {
      scale: AURA_SPHERE_CHARGE_START_SCALE,
      rotation,
      depth: DEPTH.PROJECTILE,
      destroyOnComplete: false,
      animOptions: { repeat: -1 }
    }
  )
  if (!sphere) return
  const chargeAndFlightMs = AURA_SPHERE_CHARGE_MS + reachMs(length)
  scene.tweens.addCounter({
    from: 0,
    to: chargeAndFlightMs,
    duration: chargeAndFlightMs,
    onUpdate: (tween) => {
      const elapsed = tween.getValue() ?? 0
      if (elapsed < AURA_SPHERE_CHARGE_MS) {
        const charge = 1 - (1 - elapsed / AURA_SPHERE_CHARGE_MS) ** 2
        sphere.setScale(
          AURA_SPHERE_CHARGE_START_SCALE +
            (AURA_SPHERE_LAUNCH_SCALE - AURA_SPHERE_CHARGE_START_SCALE) * charge
        )
        return
      }
      const flightMs = elapsed - AURA_SPHERE_CHARGE_MS
      const holdStartMs = holdAt / AURA_SPHERE_SPEED_PX_PER_MS
      const travelMs =
        flightMs < holdStartMs
          ? flightMs
          : Math.max(holdStartMs, flightMs - holdMs)
      const travelled = travelMs * AURA_SPHERE_SPEED_PX_PER_MS
      const grow =
        AURA_SPHERE_LAUNCH_SCALE +
        AURA_SPHERE_FLIGHT_GROWTH *
          Math.min(1, travelled / AURA_SPHERE_GROWTH_DISTANCE)
      const squeeze = Math.max(
        0,
        ...pierced.map(({ along }) => {
          const since = (flightMs - reachMs(along)) / AURA_SPHERE_PIERCE_MS
          if (since < 0 || since >= 1) return 0
          return (
            AURA_SPHERE_PIERCE_SQUASH *
            Math.max(0, Math.exp(-5 * since) * Math.cos(since * 3 * Math.PI))
          )
        })
      )
      sphere
        .setPosition(
          start.x + direction.x * travelled,
          start.y + direction.y * travelled
        )
        .setScale(grow * (1 - squeeze), grow * (1 + squeeze))
    },
    onComplete: () => sphere.destroy()
  })
  pierced.forEach(({ unit, along }) => {
    scene.time.delayedCall(AURA_SPHERE_CHARGE_MS + reachMs(along), () => {
      if (!unit.active) return
      const hit = addAbilitySprite(
        scene,
        HitSprite.FIGHTING_HIT,
        0,
        [unit.x, unit.y - AURA_SPHERE_LIFT],
        {
          textureKey: "attacks",
          frame: `${HitSprite.FIGHTING_HIT}/000.png`,
          scale: AURA_SPHERE_HIT_SCALE,
          depth: DEPTH.HIT_FX_ABOVE_POKEMON
        }
      )
      if (hit) {
        followEveryFrame(scene, hit, () => ({
          x: unit.x,
          y: unit.y - AURA_SPHERE_LIFT
        }))
      }
    })
  })
}

// odd frames of the electric orb are a plain dark ball, only the even ones
// crackle
const SUCTION_HEAL_ORB_FRAMES = [0, 2, 4].map(
  (index) => `${AttackSprite.ELECTRIC_RANGE}/00${index}.png`
)
const SUCTION_HEAL_ORBS = 3
const SUCTION_HEAL_ORB_SCALE = 2
const SUCTION_HEAL_CIRCLE_MS = PROJECTILE_TIMINGS.SUCTION_HEAL.duration
const SUCTION_HEAL_PULL_MS = PROJECTILE_TIMINGS.SUCTION_HEAL.returnDuration
// the ring closes over the circle's last beat, merging the orbs into one ball
const SUCTION_HEAL_MERGE_MS = 140
const SUCTION_HEAL_MERGED_SCALE = 2.6
const SUCTION_HEAL_TURN_MS = 420
const SUCTION_HEAL_ORBIT_RADIUS = 38
const SUCTION_HEAL_ORBIT_SQUASH = 0.45
const SUCTION_HEAL_ENEMY_LIFT = 8
const SUCTION_HEAL_CASTER_LIFT = 12
const SUCTION_HEAL_JAG = 6
const SUCTION_HEAL_ARRIVAL_SPARKLE = {
  scale: 2.6,
  startFrame: 6,
  frameRate: 15,
  lift: 10,
  leadMs: 40
}

const suctionHealAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const attacks = scene.textures.get("attacks")
  if (!SUCTION_HEAL_ORB_FRAMES.every((frame) => attacks.has(frame))) return
  const enemy = unitPosition(
    args,
    args.targetX,
    args.targetY,
    SUCTION_HEAL_ENEMY_LIFT
  )
  const casterSprite = spriteAt(
    args.pokemonsOnBoard,
    args.positionX,
    args.positionY
  )
  const [casterStartX, casterStartY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, args.flip)
  const caster = () =>
    casterSprite?.active
      ? { x: casterSprite.x, y: casterSprite.y - SUCTION_HEAL_CASTER_LIFT }
      : { x: casterStartX, y: casterStartY - SUCTION_HEAL_CASTER_LIFT }
  // each drained enemy's ring starts at its own angle
  const ringOffset = args.targetX * 1.7 + args.targetY * 2.3
  const orbs = range(0, SUCTION_HEAL_ORBS - 1).map(() => {
    const orb = scene.add
      .image(enemy().x, enemy().y, "attacks", SUCTION_HEAL_ORB_FRAMES[0])
      .setScale(SUCTION_HEAL_ORB_SCALE)
    scene.abilitiesVfxGroup?.add(orb)
    return orb
  })
  const totalMs = SUCTION_HEAL_CIRCLE_MS + SUCTION_HEAL_PULL_MS
  const placeOrbs = (elapsed: number) => {
    const frame = Math.floor(elapsed / VFX_FRAME_MS)
    const steppedMs = frame * VFX_FRAME_MS
    const from = enemy()
    const to = caster()
    const pullLinear = Math.max(
      0,
      Math.min(1, (steppedMs - SUCTION_HEAL_CIRCLE_MS) / SUCTION_HEAL_PULL_MS)
    )
    const pull = pullLinear * pullLinear
    const merge = Math.max(
      0,
      Math.min(
        1,
        (steppedMs - SUCTION_HEAL_CIRCLE_MS + SUCTION_HEAL_MERGE_MS) /
          SUCTION_HEAL_MERGE_MS
      )
    )
    const isMerged = merge >= 1
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
    const normal = {
      x: -(to.y - from.y) / length,
      y: (to.x - from.x) / length
    }
    const turn = REDUCED_MOTION
      ? 0
      : (steppedMs / SUCTION_HEAL_TURN_MS) * Math.PI * 2
    orbs.forEach((orb, index) => {
      if (!orb.active) return
      if (isMerged && index > 0) {
        orb.destroy()
        return
      }
      const angle = (index / orbs.length) * Math.PI * 2 + turn + ringOffset
      const radius = SUCTION_HEAL_ORBIT_RADIUS * (1 - merge)
      const depthSide = isMerged ? 0 : Math.sin(angle)
      const jag =
        pull > 0 && pull < 1
          ? ((frame + index) % 2 ? 1 : -1) *
            SUCTION_HEAL_JAG *
            Math.sin(Math.PI * pull)
          : 0
      orb
        .setTexture(
          "attacks",
          SUCTION_HEAL_ORB_FRAMES[frame % SUCTION_HEAL_ORB_FRAMES.length]
        )
        .setScale(isMerged ? SUCTION_HEAL_MERGED_SCALE : SUCTION_HEAL_ORB_SCALE)
        .setPosition(
          snapToVfxPixel(
            from.x +
              Math.cos(angle) * radius +
              (to.x - from.x) * pull +
              normal.x * jag
          ),
          snapToVfxPixel(
            from.y +
              depthSide * radius * SUCTION_HEAL_ORBIT_SQUASH +
              (to.y - from.y) * pull +
              normal.y * jag
          )
        )
        .setDepth(depthSide < 0 ? DEPTH.ABILITY_BELOW_POKEMON : DEPTH.ABILITY)
    })
  }
  placeOrbs(0)
  scene.tweens.addCounter({
    from: 0,
    to: totalMs,
    duration: totalMs,
    onUpdate: (tween) => placeOrbs(tween.getValue() ?? 0),
    onComplete: () => orbs.forEach((orb) => orb.destroy())
  })
  scene.time.delayedCall(totalMs - SUCTION_HEAL_ARRIVAL_SPARKLE.leadMs, () => {
    const { x, y } = caster()
    const sparkle = addAbilitySprite(
      scene,
      Ability.SUCTION_HEAL,
      0,
      [x, y + SUCTION_HEAL_CASTER_LIFT - SUCTION_HEAL_ARRIVAL_SPARKLE.lift],
      {
        scale: SUCTION_HEAL_ARRIVAL_SPARKLE.scale,
        animOptions: {
          startFrame: SUCTION_HEAL_ARRIVAL_SPARKLE.startFrame,
          frameRate: SUCTION_HEAL_ARRIVAL_SPARKLE.frameRate
        }
      }
    )
    if (sparkle && casterSprite?.active) {
      followEveryFrame(scene, sparkle, () => ({
        x: casterSprite.x,
        y: casterSprite.y - SUCTION_HEAL_ARRIVAL_SPARKLE.lift
      }))
    }
  })
}

// the orb's own purples, darkest first: the Dive splash recoloured to them
// reads as the orb's sludge instead of pink-tinted water
const SLUDGE_WAVE_TONES = [0x480878, 0x680890, 0x7808a0, 0xd890e8]
const SLUDGE_WAVE_SPLASH_SCALE = 3

const sludgeWaveSplash: AbilityAnimation = (args) => {
  const [x, y] = transformEntityCoordinates(
    args.targetX,
    args.targetY,
    args.flip
  )
  playDerivedAnimation(
    args.scene,
    Ability.DIVE,
    (textureKey, frameName) =>
      recolouredFrame(
        args.scene,
        textureKey,
        frameName,
        "sludge",
        SLUDGE_WAVE_TONES
      ),
    {
      x,
      y,
      scale: SLUDGE_WAVE_SPLASH_SCALE,
      depth: DEPTH.ABILITY_GROUND_LEVEL
    }
  )
}

const BEAT_UP_HOWL_HEAD_HEIGHT = 34
const BEAT_UP_HOWL_SCALE = 2.4

// Houndoom rears up and howls straight up; the pack appears with it
const beatUpHowlAnimation: AbilityAnimation = (args) => {
  const { scene } = args
  const caster = spriteAt(args.pokemonsOnBoard, args.positionX, args.positionY)
  const [cellX, cellY] =
    args.casterWorldPosition ??
    transformEntityCoordinates(args.positionX, args.positionY, args.flip)
  const howl = addAbilitySprite(scene, Ability.GROWL, args.ap, [0, 0], {
    rotation: -Math.PI / 2 + ROAR_GROWL_ROTATION_OFFSET,
    scale: BEAT_UP_HOWL_SCALE,
    depth: DEPTH.ABILITY
  })
  if (howl) {
    followEveryFrame(scene, howl, () => ({
      x: caster?.active ? caster.x : cellX,
      y: (caster?.active ? caster.y : cellY) - BEAT_UP_HOWL_HEAD_HEIGHT
    }))
  }
}

export const AbilitiesAnimations: {
  [animKey: string]: AbilityAnimation | AbilityAnimation[]
} = {
  ["MYSTICAL_FIRE_CIRCLE"]: mysticalFireCircleAnimation,
  ["MYSTICAL_FIRE_EXPLOSION"]: mysticalFireExplosionAnimation,
  ["MYSTICAL_FIRE_HIT"]: mysticalFireHitAnimation,
  ["TELEPORT_STRIKE"]: teleportStrikeAnimation,
  [Ability.COAL_ENGINE]: coalEngineViewerAnimation,
  ["TAR_SHOT"]: tarShotAnimation,
  ["STEAM_ENGINE"]: steamEngineAnimation,
  ["STEAM_ENGINE_PUFF"]: steamEnginePuffAnimation,
  ["INCINERATE_CHARGE"]: incinerateChargeAnimation,
  ["INCINERATE"]: incinerateAnimation,
  ["INCINERATE_SPLASH"]: incinerateSplashAnimation,
  /* IMPENDING_DOOM borrows the Dark Void sprite but sits at ground level, so
     the shadow reads as falling under the victim rather than over it. Its own
     key keeps Darkrai's DARK_VOID depth untouched. */
  ["IMPENDING_DOOM"]: onTarget({
    ability: Ability.DARK_VOID,
    scale: 6,
    depth: DEPTH.ABILITY_GROUND_LEVEL
  }),
  ["PRISON_BOTTLE_PORTAL"]: onCasterScale2,
  ["PUFF_RED"]: onTargetScale2,
  ["PUFF_PINK"]: onTargetScale2,
  ["INFLATABLE_PUFF"]: onCaster({ ability: "PUFF_PINK", scale: 4 }),
  ["PUFF_GREEN"]: onTargetScale2,
  ["PUFF_BROWN"]: onTargetScale2,
  ["COCONUT"]: projectile({
    duration: 500,
    scale: 3
  }),
  // projectile for DAMP_ROCK awakening.
  ["WATER_RANGE"]: projectile({
    ability: "WATER/range",
    textureKey: "attacks",
    duration: 400,
    scale: 5
  }),
  ["GALVANIC_RAIN_THROW"]: galvanicRainThrowAnimation,
  ["SALT_SHAKER_ROCK_SALT"]: saltShakerRockSaltAnimation,
  ["GOOEY_GLOBULES_BLOB"]: gooeyGlobulesBlobAnimation,
  ["SWAMP_FATHER_BUBBLE"]: swampFatherBubbleAnimation,
  ["BUBBLE_RESCUE_APPEAR"]: bubbleRescueAppearAnimation,
  ["SWAMP_FATHER_RAIN"]: onTarget({
    ability: Ability.MUDDY_WATER,
    origin: [0.5, 1],
    scale: 0.8
  }),
  ["BONEMERANG_RANGER_THROW"]: projectile({
    ability: Ability.BONEMERANG,
    duration: 500,
    ease: "Power2",
    scale: 2,
    tweenProps: { yoyo: true }
  }),
  ["ROLLING_SNOWBALL_IMPACT"]: onTarget({
    ability: "ICE/hit",
    textureKey: "attacks",
    scale: 2
  }),
  ["CURSED_COFFIN_DRAIN"]: cursedCoffinDrainAnimation([0, 150], 1.2),
  ["CURSED_COFFIN_SPITE_DRAIN"]: [
    onTarget({ ability: Ability.ACID_SPRAY, scale: 2 }),
    ...cursedCoffinDrainAnimation([0, 100, 200, 300], 1.8)
  ],
  ["CLANGOROUS_SOULBLAZE_BURST"]: [
    onCaster({
      ability: Ability.CLANGOROUS_SOUL,
      scale: 5,
      tint: CLANGOROUS_SOULBLAZE_TINT
    }),
    onCaster({
      ability: Ability.CLANGOROUS_SOUL,
      scale: 3,
      tint: CLANGOROUS_SOULBLAZE_TINT,
      delay: 150
    }),
    shakeCamera({ duration: 350, intensity: 0.006 })
  ],
  ["CLANGOROUS_SOULBLAZE_SPREAD"]: projectile({
    ability: "DRAGON/range",
    textureKey: "attacks",
    duration: 500,
    scale: 3,
    oriented: true,
    tint: CLANGOROUS_SOULBLAZE_TINT,
    delay: 200,
    hitAnim: onTarget({
      ability: Ability.CLANGOROUS_SOUL,
      scale: 2,
      tint: CLANGOROUS_SOULBLAZE_TINT
    })
  }),
  // projectile for the LEAF_TORNADO blessing ricochet
  ["GRASS_RANGE"]: projectile({
    ability: "GRASS/range",
    textureKey: "attacks",
    duration: 300,
    scale: 3,
    hitAnim: onTarget({ ability: "PUFF_GREEN", scale: 1 })
  }),
  ["FLAMETHROWER_ERUPT"]: flamethrowerDelayed(flamethrowerEruptAnimation),
  ["TOXIC_RESONANCE_BEAT_1"]: toxicResonanceBeatAnimation(1),
  ["TOXIC_RESONANCE_BEAT_2"]: toxicResonanceBeatAnimation(2),
  ["TOXIC_RESONANCE_BEAT_3"]: toxicResonanceBeatAnimation(3),
  ["TOXIC_RESONANCE_HARMONIC"]: toxicResonanceHarmonicAnimation,
  ["GRAND_IGNITION_TORCH_1"]: grandIgnitionTorchAnimation(1),
  ["GRAND_IGNITION_TORCH_2"]: grandIgnitionTorchAnimation(2),
  ["GRAND_IGNITION_TORCH_3"]: grandIgnitionTorchAnimation(3),
  ["GRAND_IGNITION_TORCH_4"]: grandIgnitionTorchAnimation(4),
  ["GRAND_IGNITION_BLAZE"]: grandIgnitionBlazeAnimation,
  ["GRAND_IGNITION_SEQUENCE"]: grandIgnitionSequenceViewerAnimation,
  ["HIGH_BREACHING_CRASH"]: highBreachingCrashAnimation,
  ["TERMINATING_TAIL"]: terminatingTailAnimation,
  ["UNISON_BEAM"]: unisonBeamAnimation(),
  ["UNISON_NOVA"]: unisonNovaAnimation(),
  ["UNISON_STARFALL"]: unisonStarfallAnimation(),
  ["MULTISHOT"]: (args) => snipeShotProjectile(args, 1.5),
  ["KINGS_GAMBIT_ENTRANCE"]: kingsGambitEntranceAnimation(),
  ["APEX_PREDATOR_FEAR"]: apexPredatorRoarAnimation,
  ["GLAIVE_STRIKE_MARK"]: glaiveStrikeMarkAnimation(),
  ["GLAIVE_STRIKE_SWORD"]: glaiveStrikeSwordAnimation(),
  ["MAGNETOSPHERE_ATTRACT"]: magnetosphereFieldAnimation(true),
  ["MAGNETOSPHERE_REPEL"]: magnetosphereFieldAnimation(false),
  // soul fragment travelling back to the caster, for the SOUL_DRAIN blessing
  ["GHOST_RANGE"]: projectile({
    ability: "GHOST/range",
    textureKey: "attacks",
    duration: 600,
    scale: 1.5
  }),
  [Ability.AQUA_STEP]: onCaster({
    ability: Ability.AQUA_STEP,
    scale: 1.5,
    positionOffset: [+5, -15]
  }),
  [Ability.EARTH_QUAKE]: [
    earthQuakeAnim,
    shakeCamera({ duration: 800, intensity: 0.004 })
  ],
  [Ability.FORESTS_CURSE]: onTarget({
    scale: 2,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.LUMINA_CRASH]: onTargetScale2,
  [Ability.TREASURE_RUSH]: onCaster({
    ability: Ability.GOLD_RUSH
  }),
  [Ability.SURPRISING_HAND]: onTarget({
    ability: Ability.ASSURANCE,
    scale: 1.4,
    tint: 0x35c1a8
  }),
  [Ability.CURSED_LAND]: onCaster({
    scale: 4,
    tint: 0x6a329f,
    positionOffset: [+2, -40],
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { frameRate: 12 }
  }),
  [Ability.MAGNETIC_FLUX]: onCaster({
    scale: 2.7,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    positionOffset: [0, -10]
  }),
  [Ability.MAGNETIC_ABSORPTION]: [
    onTarget({ scale: 3, tint: MAGNETIC_ABSORPTION_TINT, positionOffset: [0, -20] }),
    ...MAGNETIC_ABSORPTION_SPARK_DELAYS.map((delay, index) =>
      projectile({
        ability: "ELECTRIC/range",
        textureKey: "attacks",
        startCoords: "target",
        endCoords: "caster",
        duration: MAGNETIC_ABSORPTION_SPARK_FLIGHT,
        // oriented aims from the user to the target, these fly the other way
        oriented: true,
        rotation: Math.PI,
        scale: 2.5 - index * 0.4,
        tint: MAGNETIC_ABSORPTION_TINT,
        delay
      })
    )
  ],
  [Ability.FRENZY_PLANT]: (args) => {
    const { scene, targetX, targetY, flip, ap } = args
    const [tx, ty] = transformEntityCoordinates(targetX, targetY, flip)

    const offsets = [
      [0, -80], [-50, -40], [-45, -10], [50, -40], [45, -10]
    ]
    const [dx, dy] = pickRandomIn(offsets)
    const flipX = flip ? -dx : dx

    const sprite = scene.add
      .sprite(tx + flipX, ty + dy, "abilities", `${Ability.FRENZY_PLANT}/000.png`)
      ?.setScale(4.5 * (1 + ap / 200))
      ?.setFlipX(flip)
    sprite.anims.play({ key: Ability.FRENZY_PLANT, frameRate: 16 })
    scene.abilitiesVfxGroup?.add(sprite)
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.destroy())

    tweenAnimation({
      ability: Ability.BRICK_BREAK,
      scale: 1.2,
      startCoords: "target",
      tint: 0x97AC97,
      startPositionOffset: [randomBetween(-30, 30), randomBetween(-30, 30)],
      tweenProps: { alpha: 0 }
    })(args)
  },
  [Ability.NIHIL_LIGHT]: [
    (args) => {
      const coordinates = transformEntityCoordinates(
        args.positionX,
        args.positionY,
        args.flip
      )
      const [dx, dy] = OrientationVector[args.orientation]
      return staticAnimation({
        ability: Ability.DYNAMAX_CANNON,
        x: coordinates[0] + dx * 16,
        y: coordinates[1] - dy * 16,
        tint: 0xc010ca,
        depth: DEPTH.ABILITY_BELOW_POKEMON,
        origin: [0.5, 0],
        oriented: true,
        rotation: -Math.PI / 2
      })(args)
    }
  ],
  [Ability.LIGHT_OF_RUIN]: lightOfRuinAnimation,
  [Ability.CROSS_CHOP]: (args) => crossChopAnimation(args, false),
  [Ability.SHADOW_PUNCH]: shadowPunchAnimation,
  ["SHADOW_PUNCH_LAUNCH"]: shadowPunchLaunchAnimation,
  ["SHADOW_PUNCH_CATAPULT"]: shadowPunchCatapultAnimation,
  [CROSS_CHOP_CRIT_ANIMATION]: (args) => crossChopAnimation(args, true),

  [Ability.DIAMOND_STORM]: onCasterScale2,
  [Ability.THRASH]: onCasterScale2,
  [Ability.HELPING_HAND]: onCasterScale2,
  [Ability.ENCORE]: onCaster({ ability: Ability.HELPING_HAND }),
  [Ability.FLORAL_HEALING]: onCasterScale2,
  [Ability.CAMOUFLAGE]: onCasterScale2,
  [Ability.ROAR_OF_TIME]: onCasterScale2,
  [Ability.HAPPY_HOUR]: onCasterScale2,
  [Ability.TELEPORT]: [onCasterScale2, snapToTeleportDestination],
  [Ability.PSYCHO_BOOST]: onCasterScale2,
  [Ability.SHIELDS_UP]: onCasterScale2,
  [Ability.AQUA_RING]: onCasterScale2,
  [Ability.INGRAIN]: onCasterScale2,
  [Ability.DEFENSE_CURL]: onCasterScale2,
  [Ability.RECOVER]: onCasterScale2,
  [Ability.METRONOME]: onCasterScale2,
  [Ability.LUNAR_BLESSING]: onCasterScale2,
  [Ability.MAGIC_POWDER]: onCasterScale2,
  [Ability.LANDS_WRATH]: onCasterScale2,
  [Ability.NIGHT_DAZE]: onCasterScale2,
  [Ability.BITTER_MALICE]: onTarget({ ability: Ability.NIGHT_DAZE, scale: 2 }),
  [Ability.POWER_WHIP]: [
    onCaster({
      oriented: true,
      scale: 4,
      origin: [0.5, 1],
      rotation: Math.PI / 2
    }),
    onTarget({ ability: "POWER_WHIP/hit", scale: 2, delay: 100 })
  ],
  [Ability.STORED_POWER]: onCaster({
    ability: Ability.POWER_WHIP,
    tint: 0xff80ff
  }),
  [Ability.YAWN]: onCasterScale2,
  [Ability.WISE_YAWN]: projectile({
    scale: 2,
    duration: PROJECTILE_TIMINGS.WISE_YAWN.duration,
    ability: Ability.YAWN
  }),
  [Ability.MEDITATE]: onCasterScale2,
  [Ability.MUD_BUBBLE]: mudBubbleAnimation,
  [Ability.SOFT_BOILED]: onCasterScale2,
  [Ability.FAKE_TEARS]: onCasterScale2,
  ["COVERT_CLOAK"]: onCaster({ ability: Ability.FAKE_TEARS, scale: 1.5, tint: 0xff9900 }),
  [Ability.TEA_TIME]: onCasterScale2,
  ["SOOTHE_BELL"]: onTarget({ ability: "TEA_TIME", scale: 2 }),

  [Ability.FUTURE_SIGHT]: onTarget({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { repeat: 2 }
  }),
  ["FUTURE_SIGHT_HIT"]: onTarget({
    scale: 2,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    tint: 0xbb90ff
  }),
  [Ability.DOOM_DESIRE]: onTarget({
    depth: DEPTH.ABILITY_MAJOR,
    scale: 1,
    positionOffset: [0, -20]
  }),
  ["DOOM_DESIRE_HIT"]: onTarget({
    depth: DEPTH.ABILITY_MAJOR,
    scale: 1,
    positionOffset: [0, -20]
  }),
  [Ability.PETAL_DANCE]: [
    onCaster({ scale: 2, positionOffset: [0, -40] }),
    ({ scene, positionX, positionY, flip, ap }) => {
      const [x, y] = transformEntityCoordinates(positionX, positionY, flip)
      const petalCount = 5

      for (const r of [64, 96]) {
        const petalGroup = scene.add.group()
        const circle = new Phaser.Geom.Circle(x, y, 48)
        for (let i = 0; i < petalCount; i++) {
          const petalSprite = scene.add
            .sprite(0, 0, "abilities", `PETAL_DANCE_PROJECTILE/000.png`)
            ?.setScale(2 * (1 + ap / 200))
          petalSprite.anims.play({
            key: "PETAL_DANCE_PROJECTILE",
            frameRate: 8
          })
          petalGroup.add(petalSprite)
          scene.abilitiesVfxGroup?.add(petalSprite)
        }

        Phaser.Actions.PlaceOnCircle(petalGroup.getChildren(), circle)

        scene.tweens.add({
          targets: circle,
          radius: r,
          ease: Phaser.Math.Easing.Quartic.Out,
          duration: 1200,
          onUpdate: function (tween) {
            Phaser.Actions.RotateAroundDistance(
              petalGroup.getChildren(),
              { x, y },
              (r === 96 ? 1 : -1) * 0.04,
              circle.radius
            )
          },
          onComplete: function () {
            petalGroup.destroy(true, true)
          }
        })
      }
    }
  ],
  ["PETAL_DANCE_PROJECTILE"]: projectile({
    projectileSpeed: 10,
    hitAnim: onTarget({ ability: "PUFF_GREEN", scale: 1 })
  }),
  [Ability.AROMATHERAPY]: onCasterScale2,
  [Ability.BOUNCE]: onCasterScale2,
  [Ability.BRICK_BREAK]: onTargetScale2,
  [Ability.REVELATION_DANCE]: onSprite(({ casterSprite, ...args }) => {
    const tint = casterSprite
      ? REVELATION_DANCE_TINT_BY_STYLE[casterSprite.pokemon.name]
      : undefined
    const spread = ((casterSprite?.pokemon.range ?? 2) / 2) * CELL_WIDTH
    const featherOffsets: [number, number][] = [
      [0, 0],
      [-spread, -spread],
      [spread, -spread],
      [-spread, spread],
      [spread, spread]
    ]
    featherOffsets.forEach((positionOffset) =>
      onCaster({ scale: 2, tint, positionOffset })(args)
    )
  }),
  [Ability.RETURN]: onTarget({ ability: Ability.BRICK_BREAK, scale: 2 }),
  [Ability.BULK_UP]: onCasterScale2,
  [Ability.VICTORY_DANCE]: victoryDanceAnimation(),
  [Ability.FLASH]: onCasterScale2,
  ["CLEAR_AMULET"]: onCaster({ ability: "FLASH", tint: 0x87e5fa, scale: 2 }),
  [Ability.METEOR_MASH]: onTarget({ ability: Ability.FLASH }),
  [Ability.STEEL_WING]: onCasterScale2,
  [Ability.HYPNOSIS]: projectile({
    oriented: true,
    textureKey: "attacks",
    ability: AttackSprite.PSYCHIC_RANGE,
    scale: 2,
    distance: 1
  }),
  ["FIELD_DEATH"]: onHolder(2),
  ["FAIRY_CRIT"]: onHolder(2),
  ["FAIRY_HIT"]: onTarget({
    ability: "FAIRY/hit",
    textureKey: "attacks"
  }),
  ["FAIRY_TUNNEL"]: projectile({
    ability: Ability.PSYCHO_CUT,
    distance: 8,
    duration: 1000,
    oriented: true,
    rotation: +Math.PI / 2
  }),
  ["POWER_LENS"]: onCasterScale2,
  ["STAR_DUST"]: onHolder(2),
  ["HEAL_ORDER"]: onCasterScale2,
  ["ATTACK_ORDER"]: onCasterScale2,
  ["DEFEND_ORDER"]: onCasterScale2,
  ["FOSSIL_RESURRECT"]: onCasterScale2,
  ["LANDS_WRATH/hit"]: onCasterScale2,
  [Ability.BUG_BUZZ]: onTargetScale2,
  [Ability.VENOSHOCK]: onTarget({ scale: 2, origin: [0.5, 1] }),
  [Ability.LEECH_LIFE]: onTargetScale2,
  [Ability.THIEF]: onTargetScale2,
  [Ability.STUN_SPORE]: onTargetScale2,
  ["STUN_SPORE_PINK"]: onTarget({ ability: "STUN_SPORE", tint: 0xff69b4, scale: 1.2 }),
  // drifts for the same 1s the server waits before the powder lands
  [Ability.SLEEP_POWDER]: projectile({
    ability: "STUN_SPORE",
    tint: 0xa9c8ff,
    duration: 1000,
    ease: "Sine.easeInOut",
    hitAnim: onTarget({ ability: "STUN_SPORE", tint: 0xa9c8ff, scale: 2 })
  }),
  [Ability.CRABHAMMER]: onTargetScale2,
  [Ability.JAW_LOCK]: onTarget({
    ability: Ability.ICE_FANG,
    scale: 2,
    tint: 0x798f8d
  }),
  [Ability.BARED_FANGS]: onTarget({
    ability: Ability.ICE_FANG,
    scale: 2,
    tint: 0x8b0000
  }),
  [Ability.RAZOR_WIND]: onTargetScale2,
  [Ability.SEISMIC_TOSS]: onTargetScale2,
  [Ability.ASSURANCE]: onTargetScale2,
  [Ability.CRUSH_GRIP]: onTargetScale2,
  [Ability.METAL_BURST]: onTargetScale2,
  [Ability.SHADOW_SNEAK]: onTargetScale2,
  [Ability.PURSUIT]: pursuitAnimation,
  [Ability.IVY_CUDGEL]: onTargetScale2,
  [Ability.FACADE]: onTargetScale2,
  [Ability.SHIELDS_DOWN]: onTargetScale2,
  [Ability.BRAVE_BIRD]: onTargetScale2,
  [Ability.DYNAMIC_PUNCH]: onTargetScale2,
  [Ability.ELECTRO_WEB]: onTargetScale2,
  [Ability.PSYSHIELD_BASH]: onTargetScale2,
  [Ability.LIQUIDATION]: onTargetScale2,
  [Ability.ACID_ARMOR]: onCasterScale2,
  [Ability.AIR_CUTTER]: airCutterAnimation,
  ["AIR_CUTTER_HIT"]: airCutterHitAnimation,
  [Ability.AIR_SLASH]: onTargetScale2,
  [Ability.DREAM_EATER]: onTargetScale2,
  [Ability.BURN_UP]: onTargetScale3,
  [Ability.ICE_HAMMER]: onTargetScale2,
  [Ability.MANTIS_BLADES]: onTargetScale2,
  [Ability.PSYCHIC_FANGS]: onTargetScale2,
  [Ability.THUNDER_FANG]: onTargetScale2,
  [Ability.ICE_FANG]: onTargetScale2,
  [Ability.FIRE_FANG]: onTargetScale2,
  [Ability.POPULATION_BOMB]: onTargetScale2,
  [Ability.SCREECH]: onTargetScale2,
  [Ability.SAND_TOMB]: sandTombAnimation(),
  ["SAND_TOMB_HIT"]: onTarget({ ability: Ability.SAND_TOMB, scale: 2 }),
  [Ability.FIRST_IMPRESSION]: onTarget({ ability: "PUFF_BROWN", scale: 3 }),
  [Ability.PLAY_ROUGH]: onTargetScale2,
  [Ability.ANCHOR_SHOT]: onTargetScale1,
  [Ability.LEAF_BLADE]: onTargetScale2,
  [Ability.SLASHING_CLAW]: onTargetScale2,
  [Ability.DIRE_CLAW]: onTarget({ ability: Ability.SLASHING_CLAW, scale: 3 }),
  [Ability.HEX]: onTargetScale2,
  [Ability.PLASMA_FIST]: onTargetScale2,
  [Ability.LEECH_SEED]: onTargetScale2,
  [Ability.TRIPLE_DIVE]: onTarget({ ability: Ability.WATERFALL, scale: 2 }),
  [Ability.LOCK_ON]: onTargetScale2,
  [Ability.DISABLE]: onTargetScale2,
  [Ability.ROCK_SMASH]: onTargetScale2,
  [Ability.BLAZE_KICK]: onTarget({ positionOffset: [0, -35] }),
  [Ability.BITE]: onTargetScale2,
  [Ability.DRAGON_TAIL]: (args) => {
    const [x, y] = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      args.flip
    )
    const wipe = addAbilitySprite(args.scene, Ability.DRAGON_TAIL, 0, [x, y], {
      scale: 2
    })
    wipe?.on(
      Phaser.Animations.Events.ANIMATION_UPDATE,
      (_: unknown, animFrame: Phaser.Animations.AnimationFrame) => {
        if (animFrame.index <= DRAGON_TAIL_WIPE_LAST_FRAME) return
        wipe.setVisible(false)
        // not destroyed inside the animation update, it would break the loop
        setTimeout(() => wipe.destroy(), 0)
      }
    )
    dragonTailDust(args)
  },
  ["DRAGON_TAIL_DUST"]: dragonTailDust,
  [Ability.SOAK]: onTargetScale2,
  [Ability.IRON_TAIL]: ironTailAnimation,
  [Ability.ICICLE_CRASH]: onTargetScale2,
  [Ability.DRAIN_PUNCH]: onTargetScale2,
  [Ability.LICK]: onTargetScale2,
  [Ability.OCTOLOCK]: onTargetScale2,
  [Ability.SPITE]: onTarget({ ability: Ability.ACID_SPRAY, scale: 2 }),
  [Ability.SPIRIT_BREAK]: onTargetScale2,
  [Ability.PSYSHOCK]: onTargetScale2,
  [Ability.SHEER_COLD]: onTargetScale2,
  [Ability.COTTON_SPORE]: onTargetScale2,
  [Ability.RETALIATE]: onTargetScale2,
  [Ability.THUNDER_CAGE]: onTargetScale2,
  ["FIGHTING_KNOCKBACK"]: onTargetScale2,
  ["MOLE_MAZE_BURROW"]: moleMazeBurrow,
  ["MOLE_MAZE_POP"]: moleMazePop,
  ["MOLE_MAZE_EMERGE"]: moleMazeEmerge,
  ["FIGHTING_THROW_FIST"]: [
    fightingThrowFist,
    onCaster({
      ability: Ability.SMASHING_WING,
      scale: 3,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  ],
  [Ability.FIRE_BLAST]: onTargetScale3,
  [Ability.CLOSE_COMBAT]: onTargetScale3,
  [Ability.SUPER_FANG]: onTargetScale3,
  [Ability.VINE_WHIP]: onTargetScale3,
  [Ability.STOMP]: onTargetScale3,
  [Ability.GUILLOTINE]: onTargetScale3,
  [Ability.CROSS_POISON]: onTargetScale3,
  [Ability.FIERY_DANCE]: onTarget({ ability: Ability.FIRE_BLAST, scale: 2 }),
  [Ability.ANACHRONISM_REPULSOR]: onCaster({scale: 1.8, positionOffset: [0, -30]}),
  [Ability.SMASHING_WING]: onCaster({ scale: 5, depth: DEPTH.ABILITY_BELOW_POKEMON }),
  ["DARK_SUBSTITUTE"]: onCaster({ ability: Ability.SMASHING_WING, scale: 3.5 }),
  [Ability.FIRE_SPIN]: onTarget({ ability: Ability.MAGMA_STORM, scale: 2 }),
  [Ability.DRAGON_ENERGY]: onTarget({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  [Ability.GRUDGE_DIVE]: projectile({
    ability: Ability.DRAGON_ENERGY,
    tint: 0xcbc3e3,
    duration: PROJECTILE_TIMINGS.GRUDGE_DIVE.duration
  }),
  [Ability.ROCK_WRECKER]: onSprite(({ casterSprite, ...args }) =>
    projectile({
      duration: PROJECTILE_TIMINGS.ROCK_WRECKER.duration,
      ability: "",
      frame: `ROCK_WRECKER/${(casterSprite?.pokemon?.stars ?? 0) > 1 ? "001" : "000"}.png`,
      hitAnim: onTarget({ ability: "SMOKE_BALL", scale: 2 })
    })(args)
  ),
  [Ability.DYNAMAX_CANNON]: onCaster({
    origin: [0.5, 0],
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.MOONGEIST_BEAM]: onCaster({
    origin: [0.5, 0],
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.FREEZING_GLARE]: onCaster({
    origin: [0.5, 0.98],
    positionOffset: [0, -50],
    oriented: true,
    rotation: +Math.PI / 2
  }),
  [Ability.MYSTICAL_FIRE]: mysticalFireAnimation,
  [Ability.FLAME_CHARGE]: onCaster({
    oriented: true,
    rotation: +Math.PI / 2,
    origin: [0.5, 1],
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.PASTEL_VEIL]: onCaster({
    oriented: true,
    rotation: +Math.PI,
    origin: [1, 1],
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.AQUA_JET]: onCaster({ oriented: true, rotation: -Math.PI / 2 }),
  [Ability.STOCKPILE]: onCaster({
    oriented: true,
    rotation: -Math.PI / 2,
    ability: Ability.AQUA_JET
  }),
  [Ability.EXTREME_SPEED]: [onCaster({}), onTarget({})],
  [Ability.SALT_CURE]: onCaster({
    ability: Ability.MAGIC_POWDER,
    tint: 0xb0ff80,
    scale: 2
  }),
  [Ability.SPICY_EXTRACT]: onCaster({
    ability: Ability.MAGIC_POWDER,
    tint: 0xff9000,
    scale: 3
  }),
  [Ability.SWEET_SCENT]: onCaster({
    ability: Ability.MAGIC_POWDER,
    tint: 0xffc0c0,
    scale: 3
  }),
  [Ability.DARK_VOID]: onTarget({
    scale: 6,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.SEED_FLARE]: onCasterScale3,
  [Ability.MULTI_ATTACK]: onCasterScale4,
  [Ability.ROCK_SLIDE]: rockSlideAnimation,
  ["ROCK_SLIDE_HOP"]: rockSlideHopAnimation,
  [Ability.FLAMETHROWER]: flamethrowerJetAnimation,
  [Ability.SUPER_HEAT]: [
    onCaster({
      oriented: true,
      origin: [0, 0.5],
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    onCaster({
      oriented: true,
      origin: [0, 0.5],
      rotation: Math.PI / 4,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    onCaster({
      oriented: true,
      origin: [0, 0.5],
      rotation: -Math.PI / 4,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  ],
  [Ability.BLOODMOON_ABILITY]: [
    onCaster({ ability: "COSMIC_POWER", tint: 0xff5060, origin: [0.5, 1] }),
    (args) => {
      const coordinates = transformEntityCoordinates(
        args.positionX,
        args.positionY,
        args.flip
      )
      const [dx, dy] = OrientationVector[args.orientation]
      return staticAnimation({
        ability: Ability.DYNAMAX_CANNON,
        x: coordinates[0] + dx * 16,
        y: coordinates[1] - dy * 16 - 24,
        tint: 0xff5060,
        origin: [0.5, 0],
        oriented: true,
        rotation: -Math.PI / 2
      })(args)
    }
  ],
  [Ability.PSYBEAM]: onCaster({
    oriented: true,
    rotation: -Math.PI / 2,
    origin: [0.5, 0],
    scale: [1, 2]
  }),
  [Ability.POWER_GEM]: powerGemAnimation,
  [Ability.TWIN_BEAM]: onCaster({
    ability: Ability.PSYBEAM,
    oriented: true,
    rotation: -Math.PI / 2,
    origin: [0.5, 0],
    scale: [1, 2]
  }),
  [Ability.HYPER_BEAM]: hyperBeamAnimation,
  ["HYPER_BEAM_CHARGE"]: hyperBeamChargeAnimation,
  [Ability.THUNDER_SHOCK]: onTarget({
    ability: Ability.THUNDER,
    scale: 2,
    origin: [0.5, 1]
  }),
  ["THUNDER_STORM"]: ({ scene }) => gatherThunderStorm(scene),
  ["THUNDER_STORM_STRIKE"]: ({ scene, targetX, targetY, flip, ap }) =>
    strikeFromThunderStorm(
      scene,
      transformEntityCoordinates(targetX, targetY, flip),
      ap
    ),
  [Ability.HYDRO_PUMP]: onCaster({
    oriented: true,
    rotation: Math.PI / 2,
    origin: [0.5, 1]
  }),
  [Ability.WITHDRAW]: OrientationArray.map((orientation) =>
    projectile({
      orientation,
      scale: 1.2,
      distance: PROJECTILE_TIMINGS.WITHDRAW.tiles,
      ability: "HYDRO_PUMP",
      oriented: true,
      rotation: -Math.PI / 2,
      duration: PROJECTILE_TIMINGS.WITHDRAW.duration
    })
  ),
  [Ability.SWALLOW]: onCaster({
    ability: Ability.HYDRO_PUMP,
    oriented: true,
    rotation: +Math.PI / 2,
    origin: [0.5, 1],
    tint: 0x60ff60
  }),
  [Ability.DRACO_METEOR]: onTarget({ origin: [0.5, 0.9] }),
  [Ability.WISH]: onCasterScale3,
  [Ability.GRAVITY]: onCaster({
    ability: Ability.MEDITATE,
    scale: 3,
    tint: 0xccff33,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.COSMIC_POWER_MOON]: onCaster({
    ability: "COSMIC_POWER",
    tint: 0xccb0ff,
    origin: [0.5, 1]
  }),
  [Ability.COSMIC_POWER_SUN]: onCaster({
    ability: "COSMIC_POWER",
    tint: 0xffffd0,
    origin: [0.5, 1]
  }),
  [Ability.FORECAST]: onCaster({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  [Ability.CHATTER]: onCasterScale2,
  [Ability.BOOMBURST]: onCaster({ ability: Ability.CHATTER, scale: 3 }),
  [Ability.BLAST_BURN]: onCasterScale3,
  [Ability.INFERNO_X]: onCasterScale3,
  ["FLARE_BLITZ"]: onCasterScale3,
  [Ability.CHARGE]: onCaster({
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    origin: [0.5, 0.8]
  }),
  [Ability.DISCHARGE]: onCasterScale3,
  [Ability.SHOCKWAVE]: shockwaveAnimation,
  [Ability.OVERDRIVE]: onCaster({ scale: 3, positionOffset: [0, -20] }),
  [Ability.SMOG]: onCaster({ scale: 4, depth: DEPTH.ABILITY_MINOR }),
  [Ability.POISON_GAS]: onCaster({
    ability: Ability.SMOG,
    scale: 3,
    tint: 0xa0f0f0,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.SLUDGE]: onTarget({
    ability: Ability.SMOG,
    scale: 3,
    tint: 0xa0c020
  }),
  [Ability.CRUNCH]: onTarget({ ability: Ability.BITE, scale: 3 }),
  [Ability.PUMMELING_PAYBACK]: onTarget({
    ability: Ability.BITE,
    scale: 3,
    tint: 0xc89d7c
  }),
  [Ability.CAVERNOUS_CHOMP]: onTarget({
    ability: Ability.BITE,
    scale: 2,
    tint: 0x804000
  }),
  [Ability.FROST_BREATH]: onCaster({
    oriented: true,
    positionOffset: [0, -30],
    origin: [-0.1, 0.5],
    scale: 4
  }),
  [Ability.TORMENT]: onCaster({ positionOffset: [0, -50] }),
  [Ability.RAGING_BULL]: onCaster({
    positionOffset: [0, -50],
    ability: Ability.TORMENT
  }),
  [Ability.RAGE]: onCaster({
    ability: Ability.TORMENT,
    positionOffset: [0, -50],
    tint: 0xff0000
  }),
  [Ability.NIGHT_SLASH]: onTargetScale2,
  [Ability.KOWTOW_CLEAVE]: onTarget({ ability: Ability.NIGHT_SLASH, scale: 3 }),
  [Ability.FELL_STINGER]: onTarget({
    ability: Ability.VENOSHOCK,
    tint: 0xc0ffc0,
    origin: [0.5, 1]
  }),
  [Ability.NASTY_PLOT]: onCaster({ positionOffset: [0, -50] }),
  [Ability.ROCK_TOMB]: onTarget({ origin: [0.5, 0.9], scale: 1 }),
  [Ability.SLACK_OFF]: onCaster({ ability: Ability.CAMOUFLAGE, scale: 1 }),
  [Ability.FISHIOUS_REND]: onTarget({ ability: Ability.BITE, scale: 3 }),
  [Ability.HORN_ATTACK]: onTarget({ ability: Ability.CUT, scale: 3 }),
  [Ability.HORN_DRILL]: onTarget({ ability: Ability.CUT, scale: 4 }),
  [Ability.CUT]: [
    onTargetScale3,
    onCaster({
      ability: Ability.FISHIOUS_REND,
      oriented: true,
      rotation: -Math.PI / 2
    })
  ],
  [Ability.PAYDAY]: [
    onTargetScale2,
    onTarget({ ability: Ability.FACADE, scale: 1 })
  ],
  [Ability.VOLT_SWITCH]: voltSwitchBolt,
  [Ability.BEHEMOTH_BLADE]: onCaster({
    ability: Ability.VOLT_SWITCH,
    origin: [0.5, 0],
    oriented: true,
    rotation: -Math.PI / 2,
    tint: 0xffc0ff
  }),
  [Ability.BEHEMOTH_BASH]: onCaster({
    oriented: true,
    scale: 1.7
  }),
  [Ability.MUDDY_WATER]: onTarget({ origin: [0.5, 1] }),
  [Ability.FAIRY_LOCK]: onTargetScale1,
  [Ability.STEAM_ERUPTION]: onTargetScale2,
  [Ability.SEARING_SHOT]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    scale: 3
  }),
  ["BLUE_IGNITION_BURST"]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    scale: 3
  }),
  ["PURPLE_IGNITION_BURST"]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    scale: 3
  }),
  [Ability.VOLT_SURGE]: onCaster({
    ability: Ability.PARABOLIC_CHARGE,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    scale: 3
  }),
  [Ability.POWER_HUG]: onTarget({ ability: Ability.ANCHOR_SHOT }),
  [Ability.HEAVY_SLAM]: heavySlamAnimation,
  [Ability.MORTAL_SPIN]: onCaster({
    ability: Ability.HEAVY_SLAM,
    scale: 1.5,
    tint: 0xa0ff90
  }),
  [Ability.BODY_SLAM]: shakeCamera({}),
  [Ability.BULLDOZE]: [
    onCaster({ ability: Ability.HEAVY_SLAM, scale: 1.5 }),
    shakeCamera({})
  ],
  [Ability.EAR_DIG]: [
    onTarget({ ability: Ability.HEAVY_SLAM, scale: 1 }),
    (args) => {
      const [x, y] = transformEntityCoordinates(
        args.targetX,
        args.targetY,
        args.flip
      )
      const hole = args.delay ?? 0
      if (hole > 0) {
        const groundHole = args.scene.add
          .sprite(x, y + 10, "ground_holes", `hole${hole}.png`)
          .setScale(2)
          .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        args.scene.abilitiesVfxGroup?.add(groundHole)
        args.scene.tweens.add({
          alpha: 0,
          delay: 15000,
          duration: 2000,
          targets: groundHole,
          onComplete() {
            groundHole.destroy()
          }
        })
        args.scene.abilitiesVfxGroup?.add(groundHole)
      }
    }
  ],
  [Ability.FAKE_OUT]: onCaster({ ability: Ability.FACADE }),
  [Ability.FILLET_AWAY]: onCaster({ ability: Ability.SHIELDS_UP }),
  [Ability.BITTER_BLADE]: onCasterScale3,
  [Ability.MIND_BEND]: onTarget({
    ability: Ability.ASSURANCE,
    positionOffset: [0, -20]
  }),
  ["REQUIEM"]: tweenAnimation({
    ability: Ability.ATTRACT,
    startCoords: "caster",
    startPositionOffset: [0, -70],
    duration: 1100,
    tweenProps: { alpha: 0, y: "-=50" }
  }),
  [Ability.ATTRACT]: onCaster({ positionOffset: [0, -70] }),
  [Ability.MAGNET_RISE]: onCasterScale2,
  [Ability.FORCE_PALM]: onTarget({ ability: Ability.ANCHOR_SHOT }),
  [Ability.WATERFALL]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    positionOffset: [0, -50]
  }),
  [Ability.MAGMA_STORM]: onTargetScale1,
  [Ability.ABSORB]: onCaster({ depth: DEPTH.ABILITY_GROUND_LEVEL }),
  [Ability.GIGATON_HAMMER]: [
    onTarget({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
    shakeCamera({})
  ],
  [Ability.COUNTER]: onCasterScale2,
  ["ROCK_EXPLOSION"]: onCasterScale4,
  // poison rework sprites
  ["CORROSION"]: onCasterScale4,
  ["TOXIC_BURST"]: onCaster({
    ability: Ability.SMOG,
    scale: 3,
    depth: DEPTH.ABILITY_MINOR
  }),
  ["HEAL_PULSE"]: projectile({
    ability: Ability.HEAL_ORDER,
    duration: 500
  }),
  ["STATIC_CHARGE"]: onCaster({
    ability: Ability.DISCHARGE,
    scale: 2,
    depth: DEPTH.ABILITY_MINOR
  }),
  ["TOXIC_BURST_SPREAD"]: onCaster({
    ability: Ability.SMOG,
    scale: 2,
    tint: 0xa040c0,
    depth: DEPTH.ABILITY_MINOR
  }),
  [Ability.HIGH_HORSEPOWER]: onCaster({
    ability: Ability.COUNTER,
    scale: 2,
    tint: 0xc4a484
  }),
  [Ability.CITY_SHUTTLE]: onCaster({
    ability: "SMOKE_BROWN",
    scale: 2,
    tint: 0xc19a6b
  }),
  [Ability.SPECTRAL_THIEF]: [onTargetScale2, onCasterScale2],
  ["PARTING_GIFT"]: [
    tweenAnimation({
      ability: "SACRED_SWORD",
      startCoords: "caster",
      startPositionOffset: [0, -40],
      origin: [0.5, 0.2],
      rotation: Math.PI,
      scale: 2,
      duration: 900,
      tweenProps: { alpha: 0 }
    }),
    projectile({
      ability: Ability.PRESENT,
      startCoords: "caster",
      endCoords: "target",
      scale: 2,
      duration: 700
    })
  ],
  [Ability.SACRED_SWORD_IRON]: onTarget({
    ability: "SACRED_SWORD",
    origin: [0.5, 0.2],
    rotation: Math.PI
  }),
  [Ability.SACRED_SWORD_GRASS]: onTarget({
    ability: "SACRED_SWORD",
    origin: [0.5, 0.2],
    rotation: Math.PI,
    tint: 0xb0ffa0
  }),
  [Ability.SACRED_SWORD_CAVERN]: onTarget({
    ability: "SACRED_SWORD",
    origin: [0.5, 0.2],
    rotation: Math.PI,
    tint: 0xe0c0a0
  }),
  [Ability.SECRET_SWORD]: projectile({
    ability: "SACRED_SWORD",
    startCoords: "target",
    startPositionOffset: [0, -30],
    tint: 0xfff0b0,
    tweenProps: {
      angle: 540,
      duration: PROJECTILE_TIMINGS.SECRET_SWORD.duration
    }
  }),
  [Ability.JUDGEMENT]: onTarget({ origin: [0.5, 1] }),
  [Ability.DIVE]: onCaster({ scale: 3, depth: DEPTH.ABILITY_BELOW_POKEMON }),
  // the leap itself is the skydive animation, so the cast reuses Dive's splash
  [Ability.HIGH_BREACHING]: onCaster({
    scale: 3,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    ability: Ability.DIVE
  }),
  [Ability.SMOKE_SCREEN]: onTargetScale3,
  [Ability.BARB_BARRAGE]: onTargetScale2,
  [Ability.OUTRAGE]: onTargetScale2,
  [Ability.KNOCK_OFF]: onTargetScale2,
  [Ability.SLASH]: onTargetScale2,
  [Ability.SHADOW_CLONE]: onCasterScale2,
  [Ability.ECHO]: onCaster({ origin: [0.5, 0.7] }),
  [Ability.UPROAR]: onCaster({
    ability: Ability.ECHO,
    origin: [0.5, 0.7],
    scale: 2
  }),
  [Ability.EXPLOSION]: [
    onCasterScale2,
    shakeCamera({ duration: 400, intensity: 0.01 })
  ],
  [Ability.CHLOROBLAST]: [
    onCaster({ ability: Ability.EXPLOSION, tint: 0x90ffd0 }),
    shakeCamera({ duration: 300, intensity: 0.015 })
  ],
  [Ability.CLANGOROUS_SOUL]: onCasterScale2,
  [Ability.GROWL]: onCaster({ oriented: true, rotation: -Math.PI / 2 }),
  [Ability.FAIRY_WIND]: onCasterScale2,
  [Ability.TAKE_HEART]: onCaster({
    ability: Ability.FAIRY_WIND,
    tint: 0xc0c0ff
  }),
  [Ability.HEART_SWAP]: [
    onCaster({
      ability: Ability.FAIRY_WIND,
      tint: 0xc0c0ff
    }),
    onTarget({
      ability: Ability.FAIRY_WIND,
      tint: 0xc0c0ff
    })
  ],
  [Ability.GRASSY_SURGE]: onCaster({
    ability: Ability.FAIRY_WIND,
    tint: 0x80ff80
  }),
  [Ability.ELECTRIC_SURGE]: onCaster({
    ability: Ability.FAIRY_WIND,
    tint: 0xffff80
  }),
  [Ability.PSYCHIC_SURGE]: onCaster({
    ability: Ability.FAIRY_WIND,
    tint: 0xc050ff
  }),
  [Ability.MISTY_SURGE]: onCaster({
    ability: Ability.FAIRY_WIND,
    tint: 0xffa0ff
  }),
  [Ability.RELIC_SONG]: onCasterScale2,
  [Ability.SING]: poppingIcon({ ability: Ability.RELIC_SONG, maxScale: 2 }),
  [Ability.DISARMING_VOICE]: onCaster({ ability: Ability.RELIC_SONG }),
  [Ability.LOVELY_KISS]: poppingIcon({
    textureKey: "attacks",
    ability: AttackSprite.FAIRY_MELEE,
    maxScale: 2,
    startPositionOffset: [0, -50]
  }),
  [Ability.CHARM]: poppingIcon({
    textureKey: "attacks",
    ability: AttackSprite.FAIRY_MELEE,
    maxScale: 3,
    startPositionOffset: [0, -50]
  }),
  [Ability.HIGH_JUMP_KICK]: onTargetScale2,
  [Ability.LUNGE]: onTarget({ ability: Ability.HIGH_JUMP_KICK }),
  [Ability.TROP_KICK]: tropKick(false),
  ["TROP_KICK_FINISHER"]: tropKick(true),
  [Ability.SHELL_TRAP]: onCaster({ ability: Ability.COUNTER }),
  [Ability.SHELL_SMASH]: onCaster({ ability: Ability.COUNTER }),
  [Ability.SONG_OF_DESIRE]: onTarget({ positionOffset: [0, -60] }),
  [Ability.CONFUSING_MIND]: [onTargetScale2, onCasterScale2],
  [Ability.DOUBLE_SHOCK]: doubleShockAnimation(false),
  ["DOUBLE_SHOCK_EXECUTE"]: doubleShockAnimation(true),
  [Ability.FIRE_LASH]: onCaster({
    ability: Ability.FISHIOUS_REND,
    tint: 0xff6000,
    oriented: true,
    rotation: -Math.PI / 2,
    scale: 3
  }),
  [Ability.WONDER_GUARD]: onCaster({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  [Ability.THUNDERCLAP_PRESS]: onTarget({
    ability: Ability.WONDER_GUARD,
    scale: 2
  }),

  [Ability.X_SCISSOR]: onTargetScale2,
  [Ability.OBLIVION_WING]: oblivionWingAnimation,
  [Ability.GEM_SHIELD]: gemShieldAnimation,
  [Ability.GEOMANCY]: onCaster({
    positionOffset: [0, -50],
    depth: DEPTH.ABILITY_GROUND_LEVEL
  }),
  [Ability.BLIZZARD]: onCaster({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  [Ability.OVERHEAT]: onCaster({
    ability: Ability.FIRE_BLAST,
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.FIERY_WRATH]: onCaster({
    ability: Ability.FIRE_BLAST,
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    tint: 0xb000ff
  }),
  ["LINK_CABLE_link"]: (args) => {
    const distance = distanceE(
      args.positionX,
      args.positionY,
      args.targetX,
      args.targetY
    )
    return onCaster({
      ability: Ability.LINK_CABLE,
      origin: [0.5, 0],
      oriented: true,
      rotation: -Math.PI / 2,
      scale: [2, distance * 0.36]
    })(args)
  },
  ["LINK_CABLE_discharge"]: onCaster({ ability: Ability.DISCHARGE }),
  ["GRASS_HEAL"]: onCaster({ depth: DEPTH.BOOST_BACK }),
  ["FLAME_HIT"]: onCaster({ depth: DEPTH.HIT_FX_BELOW_POKEMON }),
  [Ability.TEETER_DANCE]: (args) => {
    args.pokemonsOnBoard.forEach((pkmUI) => {
      const coordinates = transformEntityCoordinates(
        pkmUI.positionX,
        pkmUI.positionY,
        args.flip
      )
      addAbilitySprite(args.scene, Ability.TEETER_DANCE, args.ap, coordinates, {
        depth: DEPTH.ABILITY_BELOW_POKEMON
      })
    })
  },
  [Ability.STRUGGLE_BUG]: onCaster({ ability: Ability.PSYCHIC }),
  [Ability.SPIN_OUT]: projectile({
    distance: 1,
    duration: 400,
    oriented: true,
    rotation: 0,
    scale: 4,
    destroyOnComplete: true
  }),
  [Ability.SPACIAL_REND]: (args) =>
    addAbilitySprite(
      args.scene,
      args.ability,
      args.ap,
      transformEntityCoordinates(4, args.targetY, args.flip),
      {
        scale: 4
      }
    ),
  [Ability.TEMPORAL_RUPTURE]: onCaster({ depth: DEPTH.ABILITY_BELOW_POKEMON, scale: 3}),
  [Ability.PRIMAL_ROAR]: onCaster({ scale: 2, positionOffset: [0, -40] }),
  [Ability.SUBSPACE_SWELL]: onCaster({ scale: 4, positionOffset: [+3,-50]}),
  [Ability.PETAL_BLIZZARD]: onCasterScale3,
  [Ability.NIGHTMARE]: onCaster({ origin: [0.5, 1] }),
  [Ability.AQUA_TAIL]: projectile({
    ability: Ability.SPIN_OUT,
    tint: 0x80eeff,
    distance: 1,
    duration: 400,
    oriented: true,
    rotation: 0,
    scale: 3,
    destroyOnComplete: true
  }),
  // sent once per cell, so each of the three gets its own slash
  [Ability.CEASELESS_EDGE]: ({ scene, ap, positionX, positionY, flip }) => {
    const { duration, impact } = PROJECTILE_TIMINGS.CEASELESS_EDGE
    // the sheet opens on a purple wind up and ends on a second burst of white
    // shards, which read as another hit: only the red strokes are played
    const firstRedFrame = 2
    const redFrames = 4
    scene.time.delayedCall(impact, () => {
      const slash = addAbilitySprite(
        scene,
        Ability.CEASELESS_EDGE,
        ap,
        transformEntityCoordinates(positionX, positionY, flip),
        {
          scale: 2,
          animOptions: {
            startFrame: firstRedFrame,
            frameRate: (redFrames * 1000) / duration
          }
        }
      )
      scene.time.delayedCall(duration, () => slash?.destroy())
    })
  },
  [Ability.PSYBLADE]: onTarget({ ability: Ability.SLASHING_CLAW }),

  [Ability.WAVE_SPLASH]: projectile({
    distance: PROJECTILE_TIMINGS.WAVE_SPLASH.tiles,
    duration: PROJECTILE_TIMINGS.WAVE_SPLASH.duration,
    oriented: true,
    rotation: -Math.PI / 2,
    scale: 3,
    destroyOnComplete: true
  }),
  [Ability.RAPID_SPIN]: onTarget({ scale: 1.5 }),
  [Ability.COTTON_GUARD]: onCaster({ ability: Ability.COTTON_SPORE, scale: 3 }),
  ["FLOWER_TRICK_EXPLOSION"]: onCaster({ ability: "PUFF_PINK", scale: 3 }),
  [Ability.FLOWER_TRICK]: onSprite(({ targetSprite }) =>
    targetSprite?.addFlowerTrick()
  ),
  [Ability.ENTRAINMENT]: onSprite(({ targetSprite }) =>
    targetSprite?.emoteAnimation()
  ),
  [Ability.SCHOOLING]: onCaster({
    scale: 4,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.STONE_AXE]: onTargetScale2,
  [Ability.CRUSH_CLAW]: onTargetScale2,
  [Ability.ICE_SPINNER]: onTarget({ scale: 1 }),
  [Ability.METAL_CLAW]: onTarget({ ability: Ability.CRUSH_CLAW, scale: 2 }),
  [Ability.DRAGON_CLAW]: onTargetScale1,
  // one blade per cell of the line, so AP must not grow them into each other
  [Ability.PRECIPICE_BLADES]: [
    (args) => onCaster({ scale: 2 })({ ...args, ap: 0 }),
    shakeCamera({ duration: 350 })
  ],
  [Ability.OCTAZOOKA]: projectile({
    duration: PROJECTILE_TIMINGS.OCTAZOOKA.duration,
    ability: Ability.ARMOR_CANNON,
    scale: 1,
    tint: 0x303030,
    hitAnim: onTarget({
      ability: Ability.SMOKE_SCREEN,
      tint: 0x303030,
      scale: 3
    })
  }),
  [Ability.WOOD_HAMMER]: onTarget({ scale: 1, origin: [0.5, 1] }),
  [Ability.TRICK_OR_TREAT]: onTarget({ origin: [0.5, 1] }),
  [Ability.HEADBUTT]: onTarget({ ability: "FIGHTING_KNOCKBACK" }),
  [Ability.DIZZY_PUNCH]: onTarget({ ability: "FIGHTING_KNOCKBACK" }),
  [Ability.HEAD_SMASH]: onTarget({
    ability: "FIGHTING_KNOCKBACK",
    tint: 0xffffa0
  }),
  [Ability.IRON_HEAD]: onTarget({
    ability: "FIGHTING_KNOCKBACK",
    tint: 0x8090a0
  }),
  [Ability.DOUBLE_EDGE]: onTarget({
    ability: "FIGHTING_KNOCKBACK",
    scale: 2,
    tint: 0x606060
  }),
  ["GROUND_GROW"]: onCaster({ scale: 1.5 }),
  ["FISHING"]: onCaster({
    ability: Ability.DIVE,
    scale: 1,
    origin: [0.5, -1],
    depth: DEPTH.ABILITY_GROUND_LEVEL
  }),
  ["SPAWN"]: onCaster({ origin: [0.5, -0.5], depth: DEPTH.BOOST_BACK }),
  ["EVOLUTION"]: onCaster({ origin: [0.5, 0.4], depth: DEPTH.BOOST_BACK }),
  ["HATCH"]: onCaster({
    ability: "SOFT_BOILED",
    origin: [0.5, 0.4],
    depth: DEPTH.BOOST_BACK
  }),
  ["FLYING_TAKEOFF"]: onCaster({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  ["DIG"]: [
    onCaster({
      ability: "DIG",
      origin: [0, 1],
      scale: [1, 2],
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    onCaster({
      ability: "DIG",
      origin: [1, 1],
      flipX: true,
      delay: 250,
      scale: [1, 2],
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  ],
  [Ability.SAND_SPIT]: [
    onCaster({ ability: "DIG", oriented: true, origin: [0, 1], scale: [3, 3] }),
    onCaster({ ability: "DIG", oriented: true, origin: [0, 1], scale: [3, -3] })
  ],
  [Ability.PLASMA_FISSION]: [
    (args) => {
      const distance = distanceM(
        args.positionX,
        args.positionY,
        args.targetX,
        args.targetY
      )
      const speed = 0.01
      const duration = distance / speed

      return projectile({
        scale: 2,
        duration: duration
      })(args)
    }
  ],
  [Ability.PLASMA_TEMPEST]: projectile({
    ability: Ability.PLASMA_FISSION,
    scale: 3,
    duration: 500
  }),
  [Ability.DEEP_FREEZE]: projectile({
    ability: Ability.PLASMA_FISSION,
    scale: 2,
    duration: 300
  }),
  [Ability.PLASMA_FLASH]: projectile({
    ability: Ability.PLASMA_FISSION,
    scale: 2,
    duration: 300,
    tint: 0xffea00
  }),
  [Ability.HYPER_DRILL]: [
    projectile({
      startCoords: "target",
      startPositionOffset: [0, -40],
      duration: PROJECTILE_TIMINGS.HYPER_DRILL.duration,
      scale: 2,
      rotation: Math.PI / 2,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    onTarget({
      ability: "DIG",
      origin: [0, 1],
      scale: [1, 2],
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    onTarget({
      ability: "DIG",
      origin: [1, 1],
      flipX: true,
      scale: [1, 2],
      depth: DEPTH.ABILITY_BELOW_POKEMON
    }),
    (args) => {
      const [x, y] = transformEntityCoordinates(
        args.targetX,
        args.targetY,
        args.flip
      )
      const hole = args.delay ?? 0
      if (hole > 0) {
        const groundHole = args.scene.add
          .sprite(x, y + 10, "ground_holes", `hole${hole}.png`)
          .setScale(2)
          .setDepth(DEPTH.BOARD_EFFECT_GROUND_LEVEL)
        args.scene.abilitiesVfxGroup?.add(groundHole)
        args.scene.tweens.add({
          alpha: 0,
          delay: 15000,
          duration: 2000,
          targets: groundHole,
          onComplete() {
            groundHole.destroy()
          }
        })
        args.scene.abilitiesVfxGroup?.add(groundHole)
      }
    }
  ],
  [Ability.PURIFY]: [
    onTarget({ ability: Ability.SMOG, scale: 1 }),
    onCaster({ ability: Ability.MUD_BUBBLE, scale: 1 })
  ],
  [Ability.FOUL_PLAY]: onTarget({ ability: Ability.NIGHT_SLASH }),
  [Ability.WONDER_ROOM]: onTargetScale4,
  [Ability.DOUBLE_IRON_BASH]: onTarget({ ability: Ability.DRAIN_PUNCH }),
  [Ability.FOCUS_PUNCH]: onTargetScale2,
  ["PHANTOM_ARM"]: phantomArmAnimation,
  ["FOCUS_PUNCH_CHARGE"]: onCaster({
    ability: "HYPER_BEAM_CHARGE",
    scale: 1,
    tint: 0xffc0c0
  }),
  ["FOCUS_PUNCH_EJECT"]: onSprite(
    ({ targetSprite, orientation, positionX, positionY, scene, flip }) => {
      const [dx, dy] = OrientationVector[orientation]
      const [x, y] = transformEntityCoordinates(
        positionX + dx * 8,
        positionY + dy * 8,
        flip
      )
      scene.tweens.add({
        targets: targetSprite,
        duration: 1000,
        delay: 100,
        x,
        y
      })
    }
  ),
  [Ability.STONE_EDGE]: onCaster({ ability: Ability.TORMENT }),
  [Ability.MAGNET_PULL]: onCaster({
    ability: Ability.THUNDER_CAGE,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.BIDE]: onCaster({ ability: Ability.COUNTER, scale: 3 }),
  [Ability.SHORE_UP]: onCaster({ ability: Ability.PRECIPICE_BLADES }),
  [Ability.DRUM_BEATING]: onCaster({ positionOffset: [-20, -40], angle: -45 }),
  [Ability.TAUNT]: onCaster({ positionOffset: [0, -30] }),
  ["TAUNT_HIT"]: onTarget({ positionOffset: [0, -30] }),
  ["SMOKE_BALL"]: onCasterScale3,
  ["DEEP_SEA_TOOTH"]: (args) => {
    const holder = args.pokemonsOnBoard.find(
      (p) => p.positionX === args.positionX && p.positionY === args.positionY
    )
    if (holder) displayBoost(holder, Stat.PP)
  },
  [Ability.EXPANDING_FORCE]: onCaster({
    ability: Ability.PSYCHIC,
    tint: 0xff90d0,
    scale: 3,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.TAILWIND]: onCaster({
    oriented: true,
    rotation: -Math.PI / 2,
    scale: 4,
    alpha: 0.5
  }),
  [Ability.SILVER_WIND]: projectile({
    ability: Ability.EXTREME_SPEED,
    duration: PROJECTILE_TIMINGS.SILVER_WIND.duration
  }),
  [Ability.INFERNAL_PARADE]: projectile({
    ease: "Power2",
    tweenProps: { yoyo: true }
  }),
  [Ability.BLUE_FLARE]: projectile({ scale: 3 }),
  [Ability.GLACIATE]: projectile({ scale: 3, duration: 1000 }),
  [Ability.ICE_BURN]: [
    projectile({ ability: Ability.BLUE_FLARE, scale: 3, tint: 0xC7E2E0,
      duration: PROJECTILE_TIMINGS.ICE_BURN.duration }), 
  ],
  [Ability.FREEZE_SHOCK]: [
    projectile({ ability: Ability.FUSION_BOLT, scale: 3, tint: 0xC7E2E0,
      duration: PROJECTILE_TIMINGS.FREEZE_SHOCK.duration }), 
  ],
  [Ability.WHEEL_OF_FIRE]: projectile({
    ease: "Power2",
    tweenProps: { yoyo: true }
  }),
  [Ability.SHADOW_BALL]: projectile({
    duration: PROJECTILE_TIMINGS.SHADOW_BALL.duration,
    scale: 2
  }),
  [Ability.TRICK_ROOM]: trickRoomCastAnimation(),
  ["TRICK_ROOM_SLOW"]: trickRoomSlowAnimation(),
  // the hexed enemy is the "caster" and the reaper the "target"
  // Reap's orange curse, carrying the stolen stats to the reaper
  ["REAP"]: homingAnimation({
    ability: "CURSE_OF_WEAKNESS",
    duration: 800,
    scale: 1.5,
    burst: { ability: Ability.SPECTRAL_THIEF, scale: 2 },
    channel: { ability: Ability.SPECTRAL_THIEF, scale: 2 }
  }),
  // the same orange curse, carrying the CRIT_CHANCE to every ally
  ["REAP_CRIT_CHANCE"]: homingAnimation({
    ability: "CURSE_OF_WEAKNESS",
    duration: 800,
    scale: 1.5
  }),
  ["PLAGUE"]: homingAnimation({
    ability: "CURSE_OF_TORMENT",
    duration: FATED_PLAGUE_SPREAD_MS,
    scale: 1.5
  }),
  // a soft shimmer on the unit that set the ritual off
  ["RITUAL_ALLIES"]: onUnit(Ability.MEDITATE, {
    scale: 1.2,
    alpha: 0.6,
    tint: RITUAL_TINT
  }),
  // the same shimmer at full strength: the ritual fired twice
  ["RITUAL_ECHO"]: onUnit(Ability.MEDITATE, { scale: 1.8, tint: RITUAL_TINT }),
  ["RITUAL_ENEMIES"]: ritualLossAnimation(),
  ["TRICK_ROOM_HIT"]: onTarget({
    ability: HitSprite.GHOST_HIT,
    textureKey: "attacks",
    scale: 1.5,
    alpha: 0.8,
    depth: DEPTH.HIT_FX_ABOVE_POKEMON
  }),
  [Ability.GRUDGE]: projectile({
    duration: PROJECTILE_TIMINGS.GRUDGE.duration,
    scale: 2,
    ability: Ability.DARK_HARVEST
  }),
  [Ability.FUSION_BOLT]: projectile({ duration: 750, scale: 3 }),
  [Ability.SOLAR_BEAM]: projectile({
    oriented: true,
    duration: PROJECTILE_TIMINGS.SOLAR_BEAM.duration,
    rotation: Math.PI / 2,
    origin: [0.5, 1]
  }),
  [Ability.HYDRO_STEAM]: onCaster({
    ability: Ability.SOLAR_BEAM,
    oriented: true,
    rotation: Math.PI / 2,
    origin: [0.5, 1],
    alpha: 0.8,
    tint: 0xa0c0ff,
    positionOffset: [0, -36],
    scale: [4, 2]
  }),
  [Ability.POWDER]: onCaster({
    ability: "PUFF_PINK",
    scale: 3
  }),
  [Ability.ORIGIN_PULSE]: (args) => originPulseAnimation(args),
  ["SCALE_SHOT_CHARGE"]: (args) =>
    projectile({
      ability: Ability.SCALE_SHOT,
      duration: args.delay,
      delay: 0,
      animOptions: { repeat: -1, duration: 300 }
    })(args),
  [Ability.SCALE_SHOT]: projectile({ duration: 400 }),
  [Ability.LAST_RESPECTS]: projectile({
    duration: PROJECTILE_TIMINGS.LAST_RESPECTS.duration,
    ability: "SMOKE_PURPLE",
    scale: 3
  }),
  ["SOLAR_BLADE_CHARGE"]: projectile({
    ability: Ability.RECOVER,
    animOptions: { repeat: -1, duration: 500 },
    duration: 2000,
    scale: 3
  }),
  [Ability.GOLD_RUSH]: projectile({
    duration: PROJECTILE_TIMINGS.GOLD_RUSH.duration,
    scale: 3
  }),
  [Ability.MAKE_IT_RAIN]: projectile({
    ability: Ability.GOLD_RUSH,
    duration: PROJECTILE_TIMINGS.MAKE_IT_RAIN.duration,
    scale: 4
  }),
  [Ability.MUD_SHOT]: projectile({
    scale: 4,
    duration: PROJECTILE_TIMINGS.MUD_SHOT.duration
  }),
  [Ability.MOONBLAST]: (args) =>
    projectile({
      scale: 1,
      duration: 200,
      delay: args.delay,
      tweenProps: { scale: 2 },
      hitAnim: onTarget({ ability: "PUFF_PINK" })
    })(args),
  [Ability.POLTERGEIST]: projectile({
    scale: 3,
    duration: PROJECTILE_TIMINGS.POLTERGEIST.duration,
    animOptions: { repeat: -1 },
    startPositionOffset: [0, -50]
  }),
  [Ability.ZAP_CANNON]: projectile({
    scale: 3,
    duration: PROJECTILE_TIMINGS.ZAP_CANNON.duration
  }),
  [Ability.ELECTRO_BALL]: (args) =>
    projectile({
      ability: Ability.ZAP_CANNON,
      duration: args.delay ?? 300,
      hitAnim: onTarget({ ability: Ability.DISCHARGE, scale: 1 })
    })(args),
  [Ability.SPARKLING_ARIA]: projectile({ scale: 3, duration: 1000 }),
  ["FLYING_SKYDIVE"]: skyfall({}),
  [Ability.SKY_ATTACK]: skyfall({ scale: 1.5, duration: 500 }),
  [Ability.SKY_ATTACK_SHADOW]: skyfall({ scale: 1.5, duration: 500 }),
  [Ability.FLYING_PRESS]: skyfall({
    hitAnim: onTarget({ ability: Ability.HEAVY_SLAM })
  }),
  [Ability.ORDER_UP]: [
    skyfall({
      scale: 1,
      ease: Phaser.Math.Easing.Bounce.Out,
      duration: 1000
    }),
    onTarget({
      ability: Ability.HEAVY_SLAM,
      scale: 1,
      delay: PROJECTILE_TIMINGS.ORDER_UP.duration
    })
  ],
  [Ability.SUNSTEEL_STRIKE]: skyfall({ hitAnim: shakeCamera({}), scale: 1 }),
  [Ability.EXPLOSION_Y]: skyfall({
    ability: Ability.SUNSTEEL_STRIKE,
    scale: 0.75,
    hitAnim: (args) => {
      onCaster({ ability: Ability.SEARING_SHOT, scale: 2 })(args)
      shakeCamera({ duration: 200, intensity: 0.003 })(args)
    }
  }),
  ["COMET_CRASH"]: skyfall({
    ability: Ability.SUNSTEEL_STRIKE,
    scale: 0.5,
    duration: 500,
    tint: 0x2020ff
  }),
  [Ability.DARK_NOVA]: skyfall({
    ability: Ability.SUNSTEEL_STRIKE,
    scale: 1,
    duration: 500,
    tint: 0xffe8ff,
    hitAnim: onCaster({
      ability: Ability.COUNTER,
      scale: 2,
      tint: 0xffe0e0
    })
  }),
  ["PSYCHIC_INFINITY"]: onTarget({
    scale: 3,
    positionOffset: [0, -90]
  }),
  [Ability.ACROBATICS]: (args) =>
    projectile({
      startCoords: [args.targetX + 1, args.targetY + 1],
      duration: PROJECTILE_TIMINGS.ACROBATICS.duration
    })(args),
  [Ability.ROLLOUT]: projectile({
    duration: PROJECTILE_TIMINGS.ROLLOUT.duration
  }),
  [Ability.ICE_BALL]: projectile({
    duration: PROJECTILE_TIMINGS.ICE_BALL.duration
  }),
  [Ability.PRESENT]: projectile({
    duration: PROJECTILE_TIMINGS.PRESENT.duration
  }),
  [Ability.TOPSY_TURVY]: projectile({}),
  [Ability.WHIRLWIND]: projectile({
    duration: PROJECTILE_TIMINGS.WHIRLWIND.duration
  }),
  [Ability.ACID_SPRAY]: projectile({
    duration: PROJECTILE_TIMINGS.ACID_SPRAY.duration
  }),
  [Ability.WATER_PULSE]: projectile({
    duration: PROJECTILE_TIMINGS.WATER_PULSE.duration,
    scale: 3
  }),
  [Ability.POWER_WASH]: skyfall({
    ability: Ability.PLASMA_FISSION,
    scale: 2,
    duration: 400,
    hitAnim: onTarget({ ability: "SMOKE_BLACK" })
  }),
  [Ability.GRAV_APPLE]: skyfall({
    ability: Ability.NUTRIENTS,
    scale: 3,
    duration: PROJECTILE_TIMINGS.GRAV_APPLE.duration,
    hitAnim: onTarget({ ability: "PUFF_RED" })
  }),
  [Ability.NUTRIENTS]: projectile({
    scale: 2,
    duration: PROJECTILE_TIMINGS.NUTRIENTS.duration,
    hitAnim: onTarget({ ability: "PUFF_GREEN" })
  }),
  [Ability.SYRUP_BOMB]: projectile({
    ability: Ability.NUTRIENTS,
    scale: 2,
    duration: PROJECTILE_TIMINGS.SYRUP_BOMB.duration,
    hitAnim: onTarget({ ability: "PUFF_RED" })
  }),
  [Ability.APPLE_ACID]: projectile({
    ability: Ability.NUTRIENTS,
    scale: 2,
    duration: PROJECTILE_TIMINGS.APPLE_ACID.duration,
    hitAnim: onTarget({ ability: "PUFF_RED" })
  }),
  [Ability.FICKLE_BEAM]: projectile({
    duration: PROJECTILE_TIMINGS.FICKLE_BEAM.duration
  }),
  [Ability.POLLEN_PUFF]: projectile({
    ability: Ability.HEAL_ORDER,
    duration: PROJECTILE_TIMINGS.POLLEN_PUFF.duration
  }),
  [Ability.PSYSTRIKE]: projectile({
    duration: PROJECTILE_TIMINGS.PSYSTRIKE.duration
  }),
  [Ability.EGG_BOMB]: projectile({
    duration: PROJECTILE_TIMINGS.EGG_BOMB.duration,
    scale: 3
  }),
  [Ability.SPARK]: projectile({ duration: 250 }),
  [Ability.SUCTION_HEAL]: suctionHealAnimation,
  [Ability.HORN_LEECH]: [
    projectile({
      ability: Ability.SUCTION_HEAL,
      tint: 0x80ff90,
      scale: 3,
      startCoords: "target",
      endCoords: "caster"
    }),
    onTarget({ ability: "FIGHTING_KNOCKBACK", scale: 2, tint: 0x80ff90 })
  ],
  [Ability.ANCIENT_POWER]: ancientPowerAnimation,
  ["ANCIENT_POWER_ROCK"]: ancientPowerRockAnimation,
  [Ability.LEAF_STORM]: leafStormAnimation,
  ["LEAF_STORM_RELEASE"]: leafStormReleaseAnimation,
  ["LEAF_STORM_STRIKE"]: leafStormStrikeAnimation,
  ["LEAF_STORM_FADE"]: leafStormFadeAnimation,
  [Ability.MOON_DREAM]: projectile({
    startPositionOffset: [0, -100],
    endCoords: "caster",
    scale: 1.5,
    duration: PROJECTILE_TIMINGS.MOON_DREAM.duration,
    tweenProps: { scale: 0.5 }
  }),
  [Ability.MAGICAL_LEAF]: [
    projectile({ duration: PROJECTILE_TIMINGS.MAGICAL_LEAF.duration }),
    onCaster({ ability: "MAGICAL_LEAF_CHARGE" })
  ],
  [Ability.NATURAL_GIFT]: projectile({
    duration: PROJECTILE_TIMINGS.NATURAL_GIFT.duration
  }),
  [Ability.NIGHT_SHADE]: projectile({
    duration: PROJECTILE_TIMINGS.NIGHT_SHADE.duration
  }),
  [Ability.PARABOLIC_CHARGE]: projectile({
    duration: PROJECTILE_TIMINGS.PARABOLIC_CHARGE.duration
  }),
  [Ability.ARMOR_CANNON]: (args) =>
    projectile({ duration: 400, scale: 2 - (args.delay ?? 0) * 0.5 })(args),
  [Ability.FISSURE]: [
    projectile({
      scale: 1,
      tweenProps: { scale: 3, yoyo: true },
      startCoords: "target",
      endCoords: "target",
      duration: PROJECTILE_TIMINGS.FISSURE.duration,
      ease: Phaser.Math.Easing.Sine.InOut,
      depth: DEPTH.ABILITY_GROUND_LEVEL
    })
  ],
  [Ability.ERUPTION]: eruptionAnimation,

  [Ability.THOUSAND_ARROWS]: (args) =>
    projectile({
      startCoords: [args.targetX, BOARD_HEIGHT - 1, false],
      scale: 4,
      duration: 300
    })(args),
  [Ability.TRI_ATTACK]: (args) => {
    // same order as the server roll: 1 freeze, 2 burn, 3 paralysis
    const element = ["ICE", "FIRE", "ELECTRIC"][(args.data?.effect ?? 1) - 1]
    projectile({
      ability: `${element}/range`,
      textureKey: "attacks",
      scale: 3,
      duration: PROJECTILE_TIMINGS.TRI_ATTACK.duration,
      hitAnim: ({ scene, ap, targetX, targetY, flip }) => {
        const [x, y] = transformEntityCoordinates(targetX, targetY, flip)
        displayHit(scene, `${element}/hit` as HitSprite, x, y, flip)
        addAbilitySprite(scene, Ability.TRI_ATTACK, ap, [x, y], { scale: 1 })
      }
    })(args)
  },
  [Ability.AURA_WHEEL]: projectile({
    duration: PROJECTILE_TIMINGS.AURA_WHEEL.duration,
    scale: 1
  }),
  [Ability.PSYCHIC]: projectile({
    duration: PROJECTILE_TIMINGS.PSYCHIC.duration,
    scale: 2
  }),
  [Ability.PYRO_BALL]: projectile({
    scale: 1,
    tweenProps: { scale: 2 },
    duration: PROJECTILE_TIMINGS.PYRO_BALL.duration
  }),
  [Ability.SLUDGE_WAVE]: projectile({
    scale: 1,
    duration: PROJECTILE_TIMINGS.SLUDGE_WAVE.duration,
    tweenProps: { scale: 2 },
    hitAnim: sludgeWaveSplash
  }),
  [Ability.LAVA_PLUME]: projectile({
    ability: Ability.SLUDGE_WAVE,
    scale: 1,
    duration: PROJECTILE_TIMINGS.LAVA_PLUME.duration,
    tint: 0xffc020,
    tweenProps: { scale: 2 },
    hitAnim: onTarget({ ability: "FLAME_HIT", scale: 2 })
  }),
  [Ability.PRISMATIC_LASER]: (args) =>
    projectile({
      startCoords: [args.targetX, args.flip ? BOARD_HEIGHT : 0, args.flip],
      endCoords: [args.targetX, args.flip ? 0 : BOARD_HEIGHT, args.flip],
      scale: 5,
      duration: PROJECTILE_TIMINGS.PRISMATIC_LASER.duration
    })(args),
  ["GULP_MISSILE/pikachu"]: (args) =>
    projectile({
      duration:
        distanceM(args.positionX, args.positionY, args.targetX, args.targetY) *
        150,
      oriented: true,
      rotation: -Math.PI / 2
    })(args),
  ["GULP_MISSILE/arrokuda"]: (args) =>
    projectile({
      duration:
        distanceM(args.positionX, args.positionY, args.targetX, args.targetY) *
        150,
      oriented: true,
      rotation: -Math.PI / 2
    })(args),
  [Ability.DRAGON_DARTS]: projectile({
    scale: 1,
    oriented: true,
    positionOffset: [0, -30],
    duration: DRAGON_DARTS_DART_FLIGHT_MS,
    rotation: -Math.PI / 2,
    hitAnim: onTarget({ ability: "PUFF_PINK", scale: 1 })
  }),
  [Ability.ASTRAL_BARRAGE]: (args) => {
    const pokemonSprite = args.pokemonsOnBoard.find(
      (p) => p.positionX === args.positionX && p.positionY === args.positionY
    )
    projectile({
      scale: 1,
      oriented: true,
      startPosition: pokemonSprite
        ? [pokemonSprite.x, pokemonSprite.y]
        : undefined,
      rotation: -Math.PI
    })(args)
  },
  [Ability.MACH_PUNCH]: poppingIcon({
    ability: "FIGHTING/FIST",
    maxScale: 2,
    startCoords: "target"
  }),
  [Ability.MEGA_PUNCH]: poppingIcon({
    ability: "FIGHTING/FIST",
    maxScale: 3,
    startCoords: "target"
  }),
  [Ability.MAWASHI_GERI]: poppingIcon({
    ability: "FIGHTING/FOOT",
    maxScale: 2,
    startCoords: "target"
  }),
  [Ability.THUNDEROUS_KICK]: poppingIcon({
    ability: "FIGHTING/FOOT",
    maxScale: 3,
    startPositionOffset: [0, -20],
    startCoords: "target"
  }),
  [Ability.TRIPLE_KICK]: [
    poppingIcon({
      ability: "FIGHTING/PAW",
      scale: 1.5,
      maxScale: 2,
      duration: 250,
      startPositionOffset: [50, 0],
      startCoords: "target"
    }),
    poppingIcon({
      ability: "FIGHTING/PAW",
      scale: 1.5,
      maxScale: 2,
      duration: 250,
      delay: PROJECTILE_TIMINGS.TRIPLE_KICK.interval,
      startPositionOffset: [-25, 43],
      startCoords: "target"
    }),
    poppingIcon({
      ability: "FIGHTING/PAW",
      scale: 1.5,
      maxScale: 2,
      duration: 250,
      delay: 2 * PROJECTILE_TIMINGS.TRIPLE_KICK.interval,
      startPositionOffset: [-25, -43],
      startCoords: "target"
    })
  ],
  [Ability.STRING_SHOT]: projectile({
    duration: PROJECTILE_TIMINGS.STRING_SHOT.duration,
    ease: Phaser.Math.Easing.Cubic.Out,
    alpha: 0.5,
    scale: 0.25,
    tweenProps: { scale: 2, alpha: 0.9 }
  }),
  [Ability.STICKY_WEB]: projectile({
    duration: PROJECTILE_TIMINGS.STICKY_WEB.duration,
    ease: Phaser.Math.Easing.Cubic.Out,
    alpha: 0.5,
    scale: 0.25,
    tint: 0xccffcc,
    tweenProps: { scale: 2, alpha: 1 }
  }),
  [Ability.ENTANGLING_THREAD]: projectile({
    ability: Ability.STICKY_WEB,
    duration: PROJECTILE_TIMINGS.ENTANGLING_THREAD.duration,
    ease: Phaser.Math.Easing.Cubic.Out,
    alpha: 0.5,
    scale: 0.25,
    tweenProps: { scale: 3, alpha: 0.9 }
  }),
  [Ability.AERIAL_ACE]: (args) =>
    projectile({
      startCoords: [args.targetX, 8, false],
      duration: PROJECTILE_TIMINGS.AERIAL_ACE.duration
    })(args),
  [Ability.SPIKES]: projectile({
    scale: 1,
    oriented: true,
    rotation: -Math.PI / 2
  }),
  ["TOXIC_SPIKES"]: projectile({
    scale: 2,
    oriented: true,
    rotation: -Math.PI / 2
  }),
  ["SHRAPNEL_FANGS"]: shrapnelFangAnimation,
  [Ability.TORCH_SONG]: projectile({ oriented: true, rotation: -Math.PI / 2 }),
  ["CURSE_EFFECT"]: tweenAnimation({
    textureKey: "status",
    duration: 1500,
    endCoords: "caster",
    endPositionOffset: [0, -80]
  }),
  [Ability.MAGNET_BOMB]: projectile({
    duration: PROJECTILE_TIMINGS.MAGNET_BOMB.duration
  }),
  [Ability.CIRCUIT_CANNON]: onCaster({
    ability: Ability.MAGNET_BOMB,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { repeat: 2 }
  }),
  ["CIRCUIT_CANNON_SHOT"]: circuitCannonShot,
  ["ELECTRO_SHOT_CHARGE"]: onCaster({
    ability: Ability.MAGNET_BOMB,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    animOptions: { repeat: 5 }
  }),
  [Ability.ELECTRO_SHOT]: onCaster({
    scale: 4,
    origin: [0, 0.5],
    oriented: true,
    animOptions: { repeat: 3 }
  }),
  [Ability.GUNK_SHOT]: projectile({
    duration: PROJECTILE_TIMINGS.GUNK_SHOT.duration,
    ease: "Power2",
    hitAnim: onTarget({
      ability: Ability.DIVE,
      scale: 1.5,
      tint: 0xf060a0,
      depth: DEPTH.ABILITY_GROUND_LEVEL
    })
  }),
  [Ability.TOXIC]: projectile({
    ability: Ability.GUNK_SHOT,
    scale: 1.5,
    duration: PROJECTILE_TIMINGS.TOXIC.duration,
    tint: 0xc0ffa0,
    hitAnim: onTarget({
      ability: Ability.DIVE,
      scale: 1.5,
      tint: 0xc06080,
      depth: DEPTH.ABILITY_GROUND_LEVEL
    })
  }),
  [Ability.CHAIN_CRAZED]: onCaster({
    ability: Ability.STUN_SPORE,
    tint: 0xff60ff,
    scale: 2
  }),
  [Ability.MALIGNANT_CHAIN]: (args) => {
    const distance = distanceE(
      args.positionX,
      args.positionY,
      args.targetX,
      args.targetY
    )
    return tweenAnimation({
      scale: [1, 0],
      origin: [0.5, 0],
      oriented: true,
      rotation: -Math.PI / 2,
      duration: PROJECTILE_TIMINGS.MALIGNANT_CHAIN.duration,
      tweenProps: {
        scaleY: distance * 1.2
      }
    })(args)
  },
  [Ability.SURF]: projectile({
    duration: PROJECTILE_TIMINGS.SURF.duration,
    oriented: true,
    rotation: -(3 / 4) * Math.PI
  }),
  [Ability.JET_PUNCH]: [
    projectile({
      ability: Ability.SURF,
      duration: 300,
      oriented: true,
      rotation: -(3 / 4) * Math.PI,
      ease: Phaser.Math.Easing.Quadratic.Out
    }),
    projectile({
      ability: "FIGHTING/FIST",
      duration: PROJECTILE_TIMINGS.JET_PUNCH.duration,
      oriented: false,
      scale: 2,
      tweenProps: { scale: 3 },
      tint: 0xa0c0ff,
      ease: Phaser.Math.Easing.Quadratic.Out
    })
  ],
  [Ability.BURNING_JEALOUSY]: projectile({
    duration: PROJECTILE_TIMINGS.BURNING_JEALOUSY.duration
  }),
  [Ability.STRENGTH]: projectile({
    duration: PROJECTILE_TIMINGS.STRENGTH.duration,
    startCoords: "target",
    startPositionOffset: [0, -150],
    ease: Phaser.Math.Easing.Quadratic.In
  }),
  [Ability.DRAGON_PULSE]: castDragonPulse,
  ["DRAGON_PULSE_SPREAD"]: spreadDragonPulse,
  [Ability.FREEZE_DRY]: projectile({
    duration: 250,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    destroyOnComplete: true,
    destroyOnTweenComplete: false
  }),
  [Ability.BOLT_BEAK]: projectile({
    duration: 250,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.DARKEST_LARIAT]: projectile({ depth: DEPTH.ABILITY_BELOW_POKEMON }),
  [Ability.FIRESTARTER]: projectile({
    duration: 800,
    startCoords: "target",
    startPositionOffset: [0, -25],
    endPositionOffset: [0, +25]
  }),
  [Ability.GLAIVE_RUSH]: projectile({
    scale: 3,
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.PSYCHO_SHIFT]: [
    projectile({
      ability: Ability.PRESENT,
      duration: PROJECTILE_TIMINGS.PSYCHO_SHIFT.duration,
      tweenProps: { yoyo: true, repeat: 1 }
    }),
    projectile({
      ability: Ability.PRESENT,
      duration: PROJECTILE_TIMINGS.PSYCHO_SHIFT.duration,
      tweenProps: { yoyo: true, repeat: 1 },
      startCoords: "target",
      endCoords: "caster"
    })
  ],
  [Ability.HYPER_VOICE]: (args) =>
    projectile({
      startCoords: [0, args.targetY, args.flip],
      endCoords: [BOARD_WIDTH, args.targetY, args.flip],
      duration: PROJECTILE_TIMINGS.HYPER_VOICE.duration
    })(args),
  [Ability.WHIRLPOOL]: range(1, 3).map((i) =>
    projectile({
      duration: PROJECTILE_TIMINGS.WHIRLPOOL.duration,
      delay: i * PROJECTILE_TIMINGS.WHIRLPOOL.stagger,
      scale: 0.5,
      ease: "Power1",
      tweenProps: { scale: 2 }
    })
  ),
  [Ability.HEAT_CRASH]: projectile({
    ability: Ability.SUNSTEEL_STRIKE,
    oriented: true,
    rotation: -Math.PI / 2,
    scale: 0.5,
    duration: PROJECTILE_TIMINGS.HEAT_CRASH.duration,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.HIDDEN_POWER_A]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_B]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_C]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_D]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_E]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_F]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_G]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_H]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_I]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_J]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_K]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_L]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_M]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_N]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_O]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_P]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_Q]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_R]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_S]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_T]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_U]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_V]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_W]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_X]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_Y]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_Z]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_QM]: hiddenPowerAnimation,
  [Ability.HIDDEN_POWER_EM]: hiddenPowerAnimation,
  [Ability.ICY_WIND]: projectile({
    duration: PROJECTILE_TIMINGS.ICY_WIND.duration,
    distance: PROJECTILE_TIMINGS.ICY_WIND.tiles
  }),
  [Ability.POWDER_SNOW]: projectile({
    duration: PROJECTILE_TIMINGS.POWDER_SNOW.duration,
    distance: PROJECTILE_TIMINGS.POWDER_SNOW.tiles
  }),
  [Ability.EERIE_SPELL]: projectile({
    duration: PROJECTILE_TIMINGS.EERIE_SPELL.duration,
    ability: Ability.FISSURE,
    tint: 0xff00bf
  }),
  [Ability.HURRICANE]: projectile({
    duration: PROJECTILE_TIMINGS.HURRICANE.duration,
    distance: PROJECTILE_TIMINGS.HURRICANE.tiles
  }),
  [Ability.DRILL_RUN]: projectile({
    ability: Ability.HURRICANE,
    duration: 500,
    distance: 1,
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.DRILL_PECK]: projectile({
    ability: Ability.HURRICANE,
    duration: 500,
    distance: 1,
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.ROAR]: roarAnimation,
  [Ability.BEAT_UP]: beatUpHowlAnimation,
  [Ability.FLEUR_CANNON]: projectile({
    duration: PROJECTILE_TIMINGS.FLEUR_CANNON.duration,
    distance: PROJECTILE_TIMINGS.FLEUR_CANNON.tiles
  }),
  [Ability.SANDSEAR_STORM]: projectile({
    duration: PROJECTILE_TIMINGS.SANDSEAR_STORM.duration,
    distance: PROJECTILE_TIMINGS.SANDSEAR_STORM.tiles
  }),
  [Ability.WILDBOLT_STORM]: projectile({
    duration: PROJECTILE_TIMINGS.WILDBOLT_STORM.duration,
    distance: PROJECTILE_TIMINGS.WILDBOLT_STORM.tiles
  }),
  [Ability.BLEAKWIND_STORM]: projectile({
    duration: PROJECTILE_TIMINGS.BLEAKWIND_STORM.duration,
    distance: PROJECTILE_TIMINGS.BLEAKWIND_STORM.tiles
  }),
  [Ability.SPRINGTIDE_STORM]: projectile({
    duration: PROJECTILE_TIMINGS.SPRINGTIDE_STORM.duration,
    distance: PROJECTILE_TIMINGS.SPRINGTIDE_STORM.tiles
  }),
  // delay carries the blade's reach in tiles. The angle is measured on screen,
  // so it holds for all 8 facings and on a flipped board
  [Ability.SOLAR_BLADE]: (args) => {
    const reach = args.delay ?? 1
    const [facingX, facingY] = OrientationVector[args.orientation]
    const [startX, startY] = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      args.flip
    )
    const [endX, endY] = transformEntityCoordinates(
      args.positionX + facingX * reach,
      args.positionY + facingY * reach,
      args.flip
    )
    return projectile({
      delay: 0,
      distance: reach,
      orientation: true,
      rotation: Math.atan2(endY - startY, endX - startX) + Math.PI / 2,
      scale: 2 + 0.4 * (reach - 1),
      duration: 250 + 150 * reach,
      ease: "Cubic.easeOut",
      tweenProps: { alpha: { value: 0, ease: "Quad.easeIn" } }
    })(args)
  },
  [Ability.AXE_BLAST]: [
    onTarget({
      ability: Ability.SOLAR_BLADE,
      rotation: (7 * Math.PI) / 9,
      flipY: true,
      scale: 2.5
    }),
    onTarget({
      ability: Ability.SOLAR_BLADE,
      rotation: (2 * Math.PI) / 9,
      scale: 2.5
    })
  ],
  [Ability.DRAGON_BREATH]: onCaster({
    oriented: true,
    origin: [0.5, 1],
    rotation: Math.PI / 2
  }),
  [Ability.BONEMERANG]: projectile({
    distance: 5,
    duration: 1000,
    ease: "Power2",
    tweenProps: { yoyo: true }
  }),
  [Ability.SHADOW_BONE]: projectile({
    ability: Ability.BONEMERANG,
    distance: PROJECTILE_TIMINGS.SHADOW_BONE.tiles,
    duration: PROJECTILE_TIMINGS.SHADOW_BONE.duration,
    tint: 0x301030
  }),
  [Ability.AURORA_BEAM]: onCaster({
    ability: Ability.MOONGEIST_BEAM,
    origin: [0.5, 0],
    scale: [1, 2],
    oriented: true,
    rotation: -Math.PI / 2
  }),
  [Ability.SPIRIT_SHACKLE]: projectile({
    distance: PROJECTILE_TIMINGS.SPIRIT_SHACKLE.tiles,
    scale: 1,
    duration: PROJECTILE_TIMINGS.SPIRIT_SHACKLE.duration,
    oriented: true
  }),
  [Ability.TRIPLE_ARROWS]: range(1, 3).map((i) =>
    projectile({
      ability: Ability.SPIRIT_SHACKLE,
      scale: 0.8,
      distance: PROJECTILE_TIMINGS.TRIPLE_ARROWS.tiles,
      duration: PROJECTILE_TIMINGS.TRIPLE_ARROWS.duration,
      oriented: true,
      tint: 0xff0000,
      tweenProps: { delay: i * PROJECTILE_TIMINGS.TRIPLE_ARROWS.stagger }
    })
  ),
  [Ability.AGILITY]: agilityAnimation,
  [Ability.NUZZLE]: nuzzleAnimation,
  [Ability.PECK]: peckAnimation,
  [Ability.RAZOR_LEAF]: razorLeafAnimation,
  [Ability.TERRAIN_PULSE]: terrainPulseAnimation,
  [Ability.ESPER_WING]: [
    projectile({
      ability: "MAGICAL_LEAF",
      tint: 0xDA70D6,
      duration: PROJECTILE_TIMINGS.ESPER_WING.duration
    })
  ],
  [Ability.PSYCHO_CUT]: range(1, 3).map((i) =>
    projectile({
      distance: PROJECTILE_TIMINGS.PSYCHO_CUT.tiles,
      duration: PROJECTILE_TIMINGS.PSYCHO_CUT.duration,
      oriented: true,
      rotation: +Math.PI / 2,
      ability: "PSYCHO_CUT_VIOLET",
      tweenProps: { delay: i * PROJECTILE_TIMINGS.PSYCHO_CUT.stagger }
    })
  ),
  [Ability.MIST_BALL]: reboundingBall,
  [Ability.LUSTER_PURGE]: reboundingBall,
  [Ability.STEALTH_ROCKS]: projectile({
    distance: 1,
    scale: 2,
    depth: DEPTH.ABILITY_GROUND_LEVEL
  }),
  [Ability.SPIKY_SHIELD]: OrientationArray.map((orientation) =>
    projectile({
      orientation,
      distance: PROJECTILE_TIMINGS.SPIKY_SHIELD.tiles,
      ability: "SPIKE",
      oriented: true,
      rotation: -Math.PI / 2,
      duration: PROJECTILE_TIMINGS.SPIKY_SHIELD.duration
    })
  ),
  [Ability.AMPING_BEAK]: onCaster({ ability: Ability.BOLT_BEAK }),
  [Ability.FROZEN_REND]: onCasterScale3,
  [Ability.HARD_FACE]: onUnit(Ability.REFLECT, {
    tint: 0xc0a080,
    scale: 2.5,
    animOptions: { repeat: 1 }
  }),
  [Ability.SHELTER]: onCaster({
    ability: Ability.REFLECT,
    tint: 0xa080ff,
    positionOffset: [0, -15],
    scale: 2.5,
    animOptions: { repeat: 1 }
  }),
  [Ability.AURASPHERE]: auraSphereAnimation,
  [Ability.ULTRA_THRUSTERS]: [
    onCaster({ ability: Ability.LANDS_WRATH }),
    (args) => {
      const [dx, dy] = OrientationVector[args.orientation]
      // target is used to pass the new destination coordinates
      const coordinatesTarget = transformEntityCoordinates(
        args.targetX,
        args.targetY,
        args.flip
      )
      return tweenAnimation({
        ability: Ability.MYSTICAL_FIRE,
        startCoords: [args.positionX, args.positionY, args.flip],
        startPositionOffset: [dx * 32, dy * 32],
        tweenProps: { x: coordinatesTarget[0], y: coordinatesTarget[1] },
        scale: 2,
        origin: [0.5, 1],
        duration: 750,
        oriented: true,
        rotation: -Math.PI / 2
      })(args)
    }
  ],
  [Ability.BONE_ARMOR]: OrientationArray.map((orientation) =>
    projectile({
      orientation,
      distance: 0.5,
      ability: Ability.BONEMERANG,
      startCoords: "target",
      endCoords: "caster",
      duration: PROJECTILE_TIMINGS.BONE_ARMOR.duration
    })
  ),
  [Ability.CORE_ENFORCER]: [
    onTarget({ positionOffset: [-96, -96], origin: [0, 0.5] }),
    onTarget({
      positionOffset: [+100, -90],
      origin: [0, 0.5],
      rotation: (Math.PI * 3) / 4,
      delay: 100
    }),
    onTarget({ positionOffset: [-96, +96], origin: [0, 0.5], delay: 200 })
  ],
  [Ability.FOLLOW_ME]: poppingIcon({ maxScale: 1, tweenProps: { yoyo: true } }),
  [Ability.AFTER_YOU]: poppingIcon({ maxScale: 1, tweenProps: { yoyo: true } }),

  [Ability.HYPERSPACE_FURY]: (args) => {
    let nbHits = Number(args.orientation)
    if (isNaN(nbHits) || nbHits < 1) {
      nbHits = 4 // default to 4 hits if orientation is not a valid number
    }
    const { shownHits, interval } = PROJECTILE_TIMINGS.HYPERSPACE_FURY
    nbHits = Math.min(nbHits, shownHits)
    for (let i = 0; i < nbHits; i++) {
      onTarget({
        scale: 1,
        positionOffset: [randomBetween(-30, +30), randomBetween(-30, +30)],
        rotation: -Math.PI / 2,
        tint: 0xc080ff,
        delay: i * interval
      })(args)
    }
  },
  ["HOOPA_PORTAL"]: onCaster({
    scale: 4,
    positionOffset: [0, -20]
  }),

  ["WATER_SHURIKEN_THROW"]: waterShurikenThrowAnimation,
  ["WATER_SHURIKEN_GIANT"]: waterShurikenGiantAnimation,
  ["WATER_SHURIKEN_GIANT_HIT"]: waterShurikenGiantHitAnimation,

  [Ability.SHADOW_FORCE]: (args) => {
    OrientationArray.forEach((orientation) => {
      projectile({
        orientation,
        distance: 1,
        ability: "SMOKE_BLACK",
        duration: 1000
      })(args)
    })
  },

  [Ability.SNIPE_SHOT]: (args) => {
    const orientationAngle = OrientationAngle[args.orientation] ?? 0
    const coordinates = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      args.flip
    )
    snipeShotProjectile(args, 3)
    staticAnimation({
      ability: "SNIPE_SHOT/shoot",
      x: coordinates[0] + Math.round(Math.cos(orientationAngle) * 30),
      y: coordinates[1] - Math.round(Math.sin(orientationAngle) * 50) - 10,
      scale: 1,
      oriented: true,
      rotation: Math.PI / 2,
      origin: [0.5, 1]
    })(args)
  },

  [Ability.GLACIAL_LANCE]: (args) => {
    const targetAngle = angleBetween(
      [args.positionX, args.positionY],
      [args.targetX, args.targetY]
    )
    const orientationAngle = OrientationAngle[args.orientation] ?? 0
    const coordinates = transformEntityCoordinates(
      args.positionX,
      args.positionY,
      args.flip
    )
    projectile({
      ability: Ability.GLACIAL_LANCE,
      scale: 1.5,
      duration: 500,
      rotation: -targetAngle - Math.PI / 2,
      hitAnim: onTarget({ ability: Ability.SHEER_COLD, scale: 2 })
    })(args)
    staticAnimation({
      ability: "SNIPE_SHOT/shoot",
      x: coordinates[0] + Math.round(Math.cos(orientationAngle) * 30),
      y: coordinates[1] - Math.round(Math.sin(orientationAngle) * 50) - 10,
      scale: 1,
      oriented: true,
      rotation: Math.PI / 2,
      origin: [0.5, 0.6]
    })(args)
  },

  [Ability.DRAGON_RAGE]: projectile({
    duration: 300,
    scale: 2,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  [Ability.DARK_HARVEST]: ({ scene, positionX, positionY, flip, ap }) => {
    const darkHarvestGroup = scene.add.group()
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)

    for (let i = 0; i < 5; i++) {
      const darkHarvestSprite = scene.add
        .sprite(0, 0, "abilities", `${Ability.DARK_HARVEST}/000.png`)
        ?.setScale(2 * (1 + ap / 200))
      darkHarvestSprite.anims.play({
        key: Ability.DARK_HARVEST,
        frameRate: 8
      })
      darkHarvestGroup.add(darkHarvestSprite)
      scene.abilitiesVfxGroup?.add(darkHarvestSprite)
    }

    const circle = new Phaser.Geom.Circle(x, y, 48)
    Phaser.Actions.PlaceOnCircle(darkHarvestGroup.getChildren(), circle)

    scene.tweens.add({
      targets: circle,
      radius: 96,
      ease: Phaser.Math.Easing.Quartic.Out,
      duration: 1000,
      onUpdate: function (tween) {
        Phaser.Actions.RotateAroundDistance(
          darkHarvestGroup.getChildren(),
          { x, y },
          0.08,
          circle.radius
        )
      },
      onComplete: function () {
        darkHarvestGroup.destroy(true, true)
      }
    })
  },
  [Ability.PHANTOM_FORCE]: ({ scene, positionX, positionY, flip, ap }) => {
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)

    // All 9 cells (center + 8 adjacent) in grid units
    const adjacentOffsets = [
      [-1, -1], [0, -1], [1, -1],
      [-1,  0], [1,  0],
      [-1,  1], [0,  1], [1,  1]
    ]

    // Shuffle so sprites trigger in a random order
    Phaser.Utils.Array.Shuffle(adjacentOffsets)

    // Cell size in pixels (adjust to match your grid)
    const CELL_SIZE = 96

    adjacentOffsets.forEach(([dx, dy], i) => {

      const offsetX = x + dx * CELL_SIZE
      const offsetY = y + dy * CELL_SIZE

      scene.time.delayedCall(i * 40, () => {
        const sprite = scene.add
          .sprite(offsetX, offsetY, "abilities", `${Ability.PHANTOM_FORCE}/000.png`)
          ?.setScale(2 * (1 + ap / 200))
        sprite.anims.play({
          key: Ability.PHANTOM_FORCE,
          frameRate: 16
        })
        scene.abilitiesVfxGroup?.add(sprite)
        sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
          sprite.destroy()
        })
      })
    })
  },

  [Ability.TWISTER]: ({ scene, positionX, positionY, flip, ap, data }) => {
    let [x, y] = transformEntityCoordinates(positionX, positionY, flip)
    y -= 30 // adjust y to make the tornado appear more centered on the target

    const tornadoCount = data?.radius ?? 1
    for (let ring = 0; ring < tornadoCount; ring++) {
      const tornadoSprite = scene.add
        .sprite(0, 0, "abilities", `${Ability.TWISTER}/000.png`)
        ?.setScale(2 * (1 + ap / 200))
        ?.setTint(0xc0fff0)
      tornadoSprite.anims.play({
        key: Ability.TWISTER,
        frameRate: 15
      })
      scene.abilitiesVfxGroup?.add(tornadoSprite)

      const circle = new Phaser.Geom.Circle(x, y, 48 * (ring + 1))
      Phaser.Actions.PlaceOnCircle(
        [tornadoSprite],
        circle,
        Math.PI + (ring * Math.PI) / 2
      )

      scene.tweens.add({
        targets: circle,
        radius: 48 * (ring + 2),
        ease: Phaser.Math.Easing.Quartic.Out,
        duration: 1000,
        onUpdate: function () {
          Phaser.Actions.RotateAroundDistance(
            [tornadoSprite],
            { x, y },
            0.05 * (ring % 2 ? -1 : 1),
            circle.radius
          )
        },
        onComplete: function () {
          tornadoSprite.destroy(true)
        }
      })
    }
  },

  [Ability.TRIMMING_MOWER]: ({ scene, positionX, positionY, flip, ap }) => {
    const group = scene.add.group()
    const [x, y] = transformEntityCoordinates(positionX, positionY, flip)

    for (let i = 0; i < 5; i++) {
      const sprite = scene.add
        .sprite(0, 0, "abilities", `${Ability.DARK_HARVEST}/000.png`)
        ?.setScale(2 * (1 + ap / 200))
      sprite.setTint(0x90ee90)
      sprite.anims.play({
        key: Ability.PLASMA_FISSION,
        frameRate: 8
      })
      group.add(sprite)
      scene.abilitiesVfxGroup?.add(sprite)
    }

    const circle = new Phaser.Geom.Circle(x, y, 48)
    Phaser.Actions.PlaceOnCircle(group.getChildren(), circle)

    scene.tweens.add({
      targets: circle,
      radius: 96,
      ease: Phaser.Math.Easing.Quartic.Out,
      duration: 1000,
      onUpdate: function (tween) {
        Phaser.Actions.RotateAroundDistance(
          group.getChildren(),
          { x, y },
          0.08,
          circle.radius
        )
      },
      onComplete: function () {
        group.destroy(true, true)
      }
    })
  },

  [Ability.SHADOW_CLAW]: (args) => {
    const orientations = [
      args.orientation,
      OrientationArray[(OrientationArray.indexOf(args.orientation) + 1) % 8],
      OrientationArray[(OrientationArray.indexOf(args.orientation) + 7) % 8]
    ]
    orientations.forEach((orientation) => {
      projectile({
        scale: 2,
        orientation,
        distance: 1,
        duration: 500,
        ability: "DARK_HARVEST"
      })(args)
    })
  },

  [Ability.DECORATE]: ({ scene, targetX, targetY, flip, ap }) => {
    const decorateGroup = scene.add.group()
    const [x, y] = transformEntityCoordinates(targetX, targetY, flip)

    Sweets.forEach((sweet) => {
      const sweetSprite = scene.add
        .sprite(0, 0, "item", `${sweet}.png`)
        ?.setScale(0.3 * (1 + ap / 200))
      decorateGroup.add(sweetSprite)
    })

    const circle = new Phaser.Geom.Circle(x, y, 30)
    Phaser.Actions.PlaceOnCircle(decorateGroup.getChildren(), circle)

    scene.tweens.add({
      targets: circle,
      radius: 60,
      ease: Phaser.Math.Easing.Quartic.Out,
      duration: 1000,
      onUpdate: function (tween) {
        Phaser.Actions.RotateAroundDistance(
          decorateGroup.getChildren(),
          { x, y },
          0.08,
          circle.radius
        )
      },
      onComplete: function () {
        decorateGroup.destroy(true, true)
      }
    })
  },

  ["HAIL_PROJECTILE"]: projectile({
    startCoords: "target",
    startPositionOffset: [+60, -240],
    scale: 1,
    duration: PROJECTILE_TIMINGS.HAIL.duration,
    // the fall already waited for the server's delay
    hitAnim: (args) =>
      onTarget({ ability: Ability.SHEER_COLD, scale: 1 })({ ...args, delay: 0 })
  }),

  [Ability.INFESTATION]: (args) => {
    const { positionX, positionY, targetX, targetY } = args
    if (positionY === 8 || positionY === 0) {
      const duration = distanceM(positionX, positionY, targetX, targetY) * 150
      projectile({ ability: "HEAL_ORDER", scale: 3, duration })(args)
    } else {
      onTarget({ ability: "ATTACK_ORDER" })(args)
    }
  },

  ["TIDAL_WAVE"]: tidalWaveAnimation,
  ["FLOOD_WAVE"]: floodWaveAnimation,

  [Ability.COLUMN_CRUSH]: (args) => {
    const distance = min(1)(
      distanceE(args.positionX, args.positionY, args.targetX, args.targetY)
    )
    // orientation field is used to pass the type of the pillar
    const pillarType = Pillars[args.orientation] ?? Pkm.PILLAR_WOOD
    const animKey = `${PkmIndex[pillarType]}/${PokemonTint.NORMAL}/${AnimationType.Idle}/${SpriteType.ANIM}/${Orientation.DOWN}`
    const frame = `${PokemonTint.NORMAL}/${AnimationType.Idle}/${SpriteType.ANIM}/${Orientation.DOWN}/0000`
    return projectile({
      textureKey: PkmIndex[pillarType],
      frame,
      ability: animKey,
      duration: distance * 200,
      tweenProps: { angle: 270 }
    })(args)
  },

  [Ability.SHELL_SIDE_ARM]: projectile({
    duration: PROJECTILE_TIMINGS.SHELL_SIDE_ARM.duration,
    ability: Ability.FISSURE,
    tint: 0xff00bf
  }),

  ["ZYGARDE_CELL"]: (args) => {
    let orientation = getOrientation(
      args.targetX,
      args.targetY,
      args.positionX,
      args.positionY
    )
    if (!args.flip) orientation = OrientationFlip[orientation]
    const distance = min(1)(
      distanceE(args.positionX, args.positionY, args.targetX, args.targetY)
    )
    const animName = `ZYGARDE_CELL/${orientation}`
    const duration = max(2000)(Math.round(distance * 400))
    return projectile({
      frame: `${animName}/000.png`,
      ability: animName,
      duration,
      delay: randomBetween(0, max(500)(2000 - duration)),
      depth: DEPTH.ABILITY_BELOW_POKEMON,
      startCoords: "target",
      endCoords: "caster",
      scale: 1
    })(args)
  },

  [Ability.ICICLE_MISSILE]: (args) => {
    const {
      scene,
      ability,
      ap,
      delay,
      positionX,
      positionY,
      targetX,
      targetY,
      flip
    } = args
    const coordinates = transformEntityCoordinates(positionX, positionY, flip)
    const coordinatesTarget = transformEntityCoordinates(targetX, targetY, flip)
    const dx = delay === 1 ? -3 : delay === 2 ? +3 : 0 // delay is used to determine the index of the projectile
    const topCoords = transformEntityCoordinates(
      targetX + dx,
      positionY + 5,
      false
    )
    const angle1 = angleBetween(coordinates, topCoords) - Math.PI / 2
    const angle2 = angleBetween(topCoords, coordinatesTarget) - Math.PI / 2

    const missile = addAbilitySprite(scene, ability, ap, coordinates, {
      rotation: angle1
    })

    scene.tweens.chain({
      targets: missile,
      tweens: [
        {
          x: topCoords[0],
          y: topCoords[1],
          rotation: angle2,
          duration: 500,
          ease: Phaser.Math.Easing.Quadratic.Out
        },
        {
          x: coordinatesTarget[0],
          y: coordinatesTarget[1],
          duration: 500,
          ease: Phaser.Math.Easing.Quadratic.In
        }
      ],
      onComplete: () => {
        missile?.destroy()
      }
    })
  },

  [Ability.MIND_BLOWN]: (args) => {
    const { scene, ability, ap, positionX, positionY, targetX, targetY, flip } =
      args
    const coordinates = transformEntityCoordinates(positionX, positionY, flip)
    const topCoords = transformEntityCoordinates(targetX, targetY + 1, false)
    const head = addAbilitySprite(scene, ability, ap, [
      coordinates[0],
      coordinates[1] - 32 * (flip ? -1 : 1)
    ])

    scene.add.tween({
      targets: head,
      x: { value: topCoords[0], ease: Phaser.Math.Easing.Linear },
      y: {
        value: topCoords[1],
        ease:
          Math.sign(targetY - positionY) === Math.sign(flip ? +1 : -1)
            ? Phaser.Math.Easing.Back.In
            : Phaser.Math.Easing.Back.Out
      },
      duration: 1000,
      onComplete: () => {
        head?.destroy()
      }
    })
  },

  ["MIND_BLOWN_FIREWORK"]: (args) =>
    onTarget({
      ability: Ability.MAGIC_POWDER,
      scale: 3,
      tintFill: [0xd369c3, 0x41acf0, 0xe9ef4d, 0xfefff9][args.delay ?? 0],
      positionOffset: [randomBetween(-50, 50), randomBetween(-50, 50)],
      delay: randomBetween(0, 200)
    })(args),

  [Ability.ARM_THRUST]: (args) => {
    // delay is used to pass the info of the number of hits
    for (let i = 0; i < (args.delay ?? 2); i++) {
      tweenAnimation({
        ability: Ability.BRICK_BREAK,
        startCoords: "target",
        startPositionOffset: [randomBetween(-30, 30), randomBetween(-30, 30)],
        delay: i * PROJECTILE_TIMINGS.ARM_THRUST.interval,
        tweenProps: { alpha: 0 }
      })(args)
    }
  },

  ["PARTING_SHOT"]: ({ scene, ability, ap, positionX, positionY, flip }) => {
    setTimeout(() => {
      const coordinates = transformEntityCoordinates(positionX, positionY, flip)
      const anim = addAbilitySprite(scene, ability, ap, coordinates)
      //add tween chain to make it bouncy (scale 120% with quad easing before scaling back to 100M) before fading out
      scene.tweens.chain({
        targets: anim,
        tweens: [
          {
            scaleX: 1.2,
            scaleY: 1.2,
            ease: Phaser.Math.Easing.Quadratic.Out,
            duration: 100
          },
          {
            scaleX: 1,
            scaleY: 1,
            ease: Phaser.Math.Easing.Quadratic.In,
            duration: 200
          },
          {
            alpha: 0,
            duration: 200
          }
        ],
        onComplete: () => {
          anim?.destroy()
        }
      })
    }, 750)
  },
  [Ability.ROCK_ARTILLERY]: skyfall({
    frame: "ROCK_ARTILLERY/001.png",
    duration: 200,
    scale: 0.75,
    hitAnim: onTarget({ ability: "ROCK_ARTILLERY", scale: 0.75 })
  }),
  [Ability.MOUNTAIN_GALE]: onSprite(({ casterSprite, ...args }) => {
    const {
      scene,
      ability,
      ap,
      delay,
      positionX,
      positionY,
      targetX,
      targetY,
      flip
    } = args
    const coordinates = transformEntityCoordinates(positionX, positionY, flip)
    const coordinatesTarget = transformEntityCoordinates(targetX, targetY, flip)
    const isBergmite = delay !== undefined && delay >= 0
    const topCoords = transformEntityCoordinates(
      (positionX + targetX) / 2,
      targetY + 2,
      false
    )
    const angle1 = angleBetween(coordinates, topCoords) - Math.PI / 2
    const angle2 = angleBetween(topCoords, coordinatesTarget) - Math.PI / 2
    const midAngle = angleBetween(coordinates, coordinatesTarget) - Math.PI / 2

    const tint = casterSprite?.pokemon?.shiny
      ? PokemonTint.SHINY
      : PokemonTint.NORMAL
    const orientation = casterSprite?.orientation ?? Orientation.DOWN
    const animKey = isBergmite
      ? `${PkmIndex.BERGMITE}/${tint}/${AnimationType.Idle}/${SpriteType.ANIM}/${orientation}`
      : ability
    const frame = isBergmite
      ? `${tint}/${AnimationType.Idle}/${SpriteType.ANIM}/${orientation}/0000`
      : undefined

    const missile = addAbilitySprite(scene, animKey, ap, coordinates, {
      scale: isBergmite ? 2 : 1.5,
      flipY: isBergmite,
      textureKey: isBergmite ? PkmIndex.BERGMITE : undefined,
      frame,
      rotation: angle1
    })

    scene.tweens.chain({
      targets: missile,
      tweens: [
        {
          x: topCoords[0],
          y: topCoords[1],
          rotation: midAngle,
          duration: isBergmite ? 250 : 150,
          ease: Phaser.Math.Easing.Quadratic.Out
        },
        {
          x: coordinatesTarget[0],
          y: coordinatesTarget[1],
          rotation: angle2,
          duration: isBergmite ? 150 : 250,
          ease: Phaser.Math.Easing.Quadratic.In
        }
      ],
      onComplete: () => {
        missile?.destroy()
        onTarget({ ability: Ability.ICE_BALL, scale: 2 })({
          ...args,
          positionX: targetX,
          positionY: targetY
        })
      }
    })

    if (!casterSprite) return
    casterSprite.troopers?.forEach((trooper, i) => {
      setTimeout(() => trooper.destroy(), (i + 3) * 200)
    })
    casterSprite.troopers = []
  }),

  [Ability.ZING_ZAP]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    ability: Ability.DISCHARGE
  }),
  [Ability.STATIC_SHOCK]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    ability: Ability.DISCHARGE
  }),
  [Ability.SOUL_TRAP]: onCaster({
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    ability: Ability.DARK_VOID,
    scale: 2
  }),
  ["WISP"]: projectile({
    duration: 1000,
    rotation: Math.PI / 2,
    ability: "WISP",
    oriented: true,
    scale: 1,
    startCoords: "target",
    endCoords: "caster",
    hitAnim: onCaster({
      ability: "BARB_BARRAGE",
      scale: 2,
      depth: DEPTH.ABILITY_BELOW_POKEMON
    })
  }),
  [Ability.GEAR_GRIND]: [
    projectile({
      duration: 500,
      scale: 1,
      hitAnim: onTarget({
        ability: "STEEL/hit",
        textureKey: "attacks",
        oriented: true,
        rotation: (-3 * Math.PI) / 4
      })
    }),
    projectile({
      duration: 500,
      delay: 250,
      scale: 1,
      hitAnim: onTarget({
        ability: "STEEL/hit",
        textureKey: "attacks",
        oriented: true,
        rotation: (-3 * Math.PI) / 4
      })
    })
  ],
  [Ability.RISING_VOLTAGE]: risingVoltageAnimation,
  ["RISING_VOLTAGE_CHARGE"]: risingVoltageChargeAnimation,
  ["RISING_VOLTAGE_GATHER"]: risingVoltageGatherAnimation,
  ["SUPERCHARGE"]: ({ scene, pokemonsOnBoard, positionX, positionY }) => {
    const pokemon = pokemonsOnBoard.find(
      (p) => p.positionX === positionX && p.positionY === positionY
    )
    if (pokemon) {
      pokemon.superchargeAnimation(scene, false, true)
    }
  },
  ["AURA"]: ({ scene, pokemonsOnBoard, positionX, positionY }) => {
    const pokemon = pokemonsOnBoard.find(
      (p) => p.positionX === positionX && p.positionY === positionY
    )
    if (pokemon) {
      pokemon.auraAnimation(scene, false, true)
    }
  },
  ["HEALTH_FEATHER"]: featherAnimation,
  ["MUSCLE_FEATHER"]: featherAnimation,
  ["RESIST_FEATHER"]: featherAnimation,
  ["GENIUS_FEATHER"]: featherAnimation,
  ["CLEVER_FEATHER"]: featherAnimation,
  ["SWIFT_FEATHER"]: featherAnimation,
  ["PRETTY_FEATHER"]: featherAnimation,
  ["LOADED_DICE"]: projectile({
    tweenProps: {
      angle: 480,
      easeY: Phaser.Math.Easing.Back.In
    },
    hitAnim: onTarget({ ability: "PUFF_GREEN", scale: 1 }),
    scale: 0.25
  }),
  ["GREEN_ORB"]: onCaster({
    ability: "GREEN_ORB",
    oriented: false,
    scale: 3,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  ["GREEN_ORB_EMERALD"]: onCaster({
    ability: "GREEN_ORB",
    oriented: false,
    scale: 6,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  ["GRACIDEA_BLOSSOM"]: onCaster({
    ability: "GREEN_ORB",
    oriented: false,
    scale: 1,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  ["COMBAT_BLESSING_ACTIVATION"]: onCaster({
    oriented: false,
    scale: 2,
    depth: DEPTH.ABILITY_BELOW_POKEMON
  }),
  ["GALARIAN_DARMANITAN_ZEN_BURN"]: onCaster({
    ability: "INFERNO",
    depth: DEPTH.ABILITY_BELOW_POKEMON,
    scale: 2
  }),
  ["WARP_WAND"]: onSprite(({ targetSprite, ...args }) => {
    onTarget({ ability: "WARP", scale: 1.5 })(args)
    if (targetSprite) {
      targetSprite.isTeleporting = true
      setTimeout(() => {
        targetSprite.isTeleporting = false
      }, 1000)
    }
  }),
  ["WHIRLWIND_WAND"]: projectile({
    ability: Ability.WHIRLWIND,
    duration: 1500,
    distance: 8
  }),
  ["BALL"]: (args) =>
    projectile({
      delay: 0,
      scale: 1,
      duration: args.delay,
      oriented: true
    })(args)
}

// effects grow by 1% per 2 AP, so they stop at 2.25 times their normal size
const LARGEST_AP_FOR_ABILITY_SIZE = 250

// a crit multiplies the AP sent, so a drained caster can send far below -100
export function displayAbility(unclampedArgs: AbilityAnimationArgs) {
  const args = {
    ...unclampedArgs,
    ap: clamp(unclampedArgs.ap, -100, LARGEST_AP_FOR_ABILITY_SIZE)
  }
  const anims = AbilitiesAnimations[args.ability]
  if (Array.isArray(anims)) {
    anims.forEach((anim) => anim(args))
  } else if (anims) {
    anims(args)
  }
}

export function clearAbilityAnimations(scene: GameScene | DebugScene) {
  scene.abilitiesVfxGroup?.clear(true, true)
}

export function displayBoost(
  pokemonSprite: PokemonSprite,
  stat: Stat,
  dX: number = 0,
  dY: number = 0,
  debug?: boolean
) {
  const tint =
    {
      [Stat.AP]: 0xff00aa,
      [Stat.PP]: 0x8080ff,
      [Stat.SPEED]: 0xffaa44,
      [Stat.ATK]: 0xff6633,
      [Stat.DEF]: 0xffaa66,
      [Stat.SPE_DEF]: 0xff99cc,
      [Stat.SHIELD]: 0xffcc99
    }[stat] ?? 0xffffff

  const boost = new GameObjects.Sprite(
    pokemonSprite.scene,
    0 + dX * CELL_WIDTH,
    dY * CELL_HEIGHT - 20,
    "abilities",
    `BOOST/000.png`
  )
    .setDepth(DEPTH.BOOST_BACK)
    .setScale(2)
    .setTint(tint)

  pokemonSprite.add(boost)

  boost.anims.play({
    key: "BOOST",
    repeat: debug ? 5 : 0
  })
  boost.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    boost.destroy()
  })
}
