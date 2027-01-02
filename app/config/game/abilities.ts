import { Ability } from "../../types/enum/Ability"

// each Dragon Darts dart is thrown as the previous one lands, and hits on arrival
export const DRAGON_DARTS_DART_FLIGHT_MS = 200

// Mega Medicham's zen arm hits as the fist lands
export const PHANTOM_ARM_FLIGHT_MS = 280

// Mud Splash hits as the user lands from its hop
export const MUD_BUBBLE_HOP_MS = 300

// Light of Ruin fires once the user has charged it
export const LIGHT_OF_RUIN_CHARGE_MS = 1000

// Hyper Beam gathers its energy ball, then hits the whole line at once
export const HYPER_BEAM_CHARGE_MS = 1000
// the user stays in place until the beam and its ball are gone
export const HYPER_BEAM_RECOVERY_MS = 1100

// each Water Shuriken hits on arrival; the next one leaves a moment later
export const WATER_SHURIKEN_FLIGHT_MS = 260
export const WATER_SHURIKEN_STAGGER_MS = 110
export const WATER_SHURIKEN_GIANT_MS_PER_CELL = 70
// the giant shuriken is thrown after the user's hop
export const WATER_SHURIKEN_GIANT_WINDUP_MS = 300

// Air Cutter is thrown once the user lands from its flight, and each enemy on
// the line is hit as the blades pass its cell
export const AIR_CUTTER_LANDING_MARGIN_MS = 80
export const AIR_CUTTER_WINDUP_MS = 200
export const AIR_CUTTER_FLIGHT_MS_PER_CELL = 80

// Tar Shot's balls land after their lob, and Incinerate's fireball leaves
// once the user has charged its fire
export const TAR_SHOT_WINDUP_MS = 200
export const TAR_SHOT_FLIGHT_MS = 450
export const TAR_SHOT_STAGGER_MS = 90
export const INCINERATE_RELEASE_MS = 290
export const INCINERATE_FLIGHT_MS = 160

// Mystical Fire's flames circle the target, then strike one after another
export const MYSTICAL_FIRE_FLAMES = 3
export const MYSTICAL_FIRE_CIRCLE_MS = 400
export const MYSTICAL_FIRE_STRIKE_STAGGER_MS = 200

export const INFERNO_X_CHARGE_MS = 350

export const DRAGON_PULSE_CAST_FLIGHT_MS = 400
export const DRAGON_PULSE_WAVE_FLIGHT_MS = 300

// Shadow Punch fires its fist once the user lies down into its cannon pose,
// and hits on arrival
export const SHADOW_PUNCH_WINDUP_MS = 330
export const SHADOW_PUNCH_FLIGHT_MS = 160
export const SHADOW_PUNCH_LAUNCH_MS = 260

// Trick Room's floor tiles light up first, and the room opens once they have
export const TRICK_ROOM_TILES_MS = 1000

export const LEAF_STORM_GROWTH_MS = 1000
export const LEAF_STORM_START_RADIUS = 1
export const LEAF_STORM_STRIKE_FLIGHT_MS = 300

// Ancient Power raises its rocks first, then throws them one by one, and each
// rock hits as it lands
export const ANCIENT_POWER_CHARGE_MS = 900
export const ANCIENT_POWER_ROCK_FLIGHT_MS = 260
export const ANCIENT_POWER_LAUNCH_STAGGER_MS = 90
export const ANCIENT_POWER_ROCKS_BY_STAR = [2, 4, 6, 8]

// Rock Slide's stones reach the target one by one, the last one a boulder. Each
// can hop onto an adjacent enemy and hits it as it lands
export const ROCK_SLIDE_STONES_BY_STAR = [3, 4, 5, 5, 6]
export const ROCK_SLIDE_STONE_HITS_MS = [225, 350, 445, 565, 655, 770]
export const ROCK_SLIDE_PEBBLE = 2
export const ROCK_SLIDE_HOP_MS = 300

// Razor Leaf's first blade reaches the enemies of its line one after another,
// and each is hit as it passes
export const RAZOR_LEAF_WINDUP_MS = 230
export const RAZOR_LEAF_FLIGHT_MS_PER_CELL = 110
export const RAZOR_LEAF_BLADES_BY_STAR = [3, 5, 7, 7]

// Nuzzle crouches, dashes, and hits as it touches the target
export const NUZZLE_WINDUP_MS = 130
export const NUZZLE_CONTACT_MS = 470

// Terrain Pulse breathes the energy in slowly, holds it a moment, then breathes
// it out: the fields spread and trigger with the breath out
export const TERRAIN_PULSE_BREATH_IN_MS = 720
export const TERRAIN_PULSE_BREATH_OUT_MS = 880

// Heavy Slam hits when its wave reaches the enemies around the caster. A much
// heavier caster sends a second wave, and that one hits
export const HEAVY_SLAM_LANDING_MS = 560
export const HEAVY_SLAM_HIT_MS = 800
export const HEAVY_SLAM_SECOND_WAVE_HIT_MS = 920

// Power Gem's gems fire one after another, and each gem hits as its beam lands
export const POWER_GEM_FIRST_BEAM_MS = 300
export const POWER_GEM_BEAM_STAGGER_MS = 50
export const POWER_GEM_BEAM_TRAVEL_MS = 67

// a 5-star Thunder gathers a storm first, then strikes its targets in turn
export const THUNDER_STORM_MIN_STARS = 5
export const THUNDER_STORM_GATHER_MS = 600
export const THUNDER_STRIKE_STAGGER_MS = 500
export const THUNDER_MAX_STRIKES = 3

export const InimitableAbilities: Ability[] = [
  Ability.ASSIST,
  Ability.AURA_WHEEL,
  Ability.ENCORE,
  Ability.LEAF_STORM,
  Ability.HIDDEN_POWER_A,
  Ability.HIDDEN_POWER_B,
  Ability.HIDDEN_POWER_C,
  Ability.HIDDEN_POWER_D,
  Ability.HIDDEN_POWER_E,
  Ability.HIDDEN_POWER_EM,
  Ability.HIDDEN_POWER_F,
  Ability.HIDDEN_POWER_G,
  Ability.HIDDEN_POWER_H,
  Ability.HIDDEN_POWER_I,
  Ability.HIDDEN_POWER_J,
  Ability.HIDDEN_POWER_K,
  Ability.HIDDEN_POWER_L,
  Ability.HIDDEN_POWER_M,
  Ability.HIDDEN_POWER_N,
  Ability.HIDDEN_POWER_O,
  Ability.HIDDEN_POWER_P,
  Ability.HIDDEN_POWER_Q,
  Ability.HIDDEN_POWER_QM,
  Ability.HIDDEN_POWER_R,
  Ability.HIDDEN_POWER_S,
  Ability.HIDDEN_POWER_T,
  Ability.HIDDEN_POWER_U,
  Ability.HIDDEN_POWER_V,
  Ability.HIDDEN_POWER_W,
  Ability.HIDDEN_POWER_X,
  Ability.HIDDEN_POWER_Y,
  Ability.HIDDEN_POWER_Z,
  Ability.KNOWLEDGE_THIEF,
  Ability.MAGNET_PULL,
  Ability.METRONOME,
  Ability.MIMIC,
  Ability.REVELATION_DANCE,
  Ability.SHADOW_FORCE,
  Ability.SKETCH,
  Ability.SKILL_SWAP,
  Ability.SWARM
]

export const RISING_VOLTAGE_CHARGE_MS = 300
export const RISING_VOLTAGE_ORB_HOLD_MS = 200
export const RISING_VOLTAGE_ORB_ARRIVAL_MS = 450
export const RISING_VOLTAGE_GATHERED_STRIKE_MS = 660
export const RISING_VOLTAGE_DAMAGE_PER_CHARGE = 0.2

export const TERMINATING_TAIL_CAST_EVERY = 3
export const TERMINATING_TAIL_LAUNCH_MS = 250
export const TERMINATING_TAIL_FLIGHT_MS = 320
export const TERMINATING_TAIL_FUSE_MS = 160
export const TERMINATING_TAIL_IMPACT_MS =
  TERMINATING_TAIL_LAUNCH_MS +
  TERMINATING_TAIL_FLIGHT_MS +
  TERMINATING_TAIL_FUSE_MS

// read by the server and the client, so damage lands when the projectile does.
// "tiles" is how far a piercing projectile flies in "duration"
export const PROJECTILE_TIMINGS = {
  // out in "duration" then back, cubic ease out like the client tween
  REBOUNDING_BALL: { duration: 1000, tiles: 4 },
  NATURAL_GIFT: { duration: 600 },
  PYRO_BALL: { duration: 500 },
  // eases out, so it reaches its target before the tween ends
  STRING_SHOT: { duration: 1000, impact: 600 },
  WHIRLPOOL: { duration: 1000, stagger: 100, impact: 900 },
  HEAT_CRASH: { duration: 300 },
  HURRICANE: { duration: 1000, tiles: 5 },
  SPIRIT_SHACKLE: { duration: 1200, tiles: 8 },
  TRIPLE_ARROWS: { duration: 1000, tiles: 8, stagger: 200 },
  PSYCHO_CUT: { duration: 1500, tiles: 12, stagger: 100 },
  WISE_YAWN: { duration: 500 },
  WITHDRAW: { duration: 900, tiles: 8 },
  LAST_RESPECTS: { duration: 800 },
  ROLLOUT: { duration: 600 },
  ICE_BALL: { duration: 533 },
  PARABOLIC_CHARGE: { duration: 750 },
  SLUDGE_WAVE: { duration: 800 },
  STICKY_WEB: { duration: 1000, impact: 600 },
  MAGNET_BOMB: { duration: 400 },
  GUNK_SHOT: { duration: 700 },
  TOXIC: { duration: 500 },
  ICY_WIND: { duration: 2000, tiles: 12 },
  EERIE_SPELL: { duration: 400 },
  SPIKY_SHIELD: { duration: 1000, tiles: 8 },
  SHELL_SIDE_ARM: { duration: 400 },
  SILVER_WIND: { duration: 500 },
  GRUDGE: { duration: 750 },
  SOLAR_BEAM: { duration: 500, beamTiles: 8 / 3 },
  DRILL_RUN: { duration: 300 },
  BONE_ARMOR: { duration: 600 },
  MUD_SHOT: { duration: 350 },
  WATER_PULSE: { duration: 600 },
  POLLEN_PUFF: { duration: 600 },
  MOON_DREAM: { duration: 500 },
  LAVA_PLUME: { duration: 800 },
  AERIAL_ACE: { duration: 500 },
  ESPER_WING: { duration: 500 },
  POWDER_SNOW: { duration: 1600, tiles: 12 },
  ROCK_WRECKER: { duration: 200 },
  NIGHT_SHADE: { duration: 600 },
  FISSURE: { duration: 800, impact: 600 },
  ENTANGLING_THREAD: { duration: 1200, impact: 600 },
  HYPER_VOICE: { duration: 600 },
  DRILL_PECK: { duration: 300 },
  SHADOW_BONE: { duration: 1000, tiles: 5 },
  SNIPE_SHOT: { duration: 1000, tiles: 10 },
  TRI_ATTACK: { duration: 500 },
  PSYCHIC: { duration: 600 },
  // impact: the caster's dive slash, 333ms into its Strike animation
  CEASELESS_EDGE: { duration: 270, impact: 333 },
  APPLE_ACID: { duration: 400 },
  FICKLE_BEAM: { duration: 400 },
  // reachTiles: how far the sparkles stick out ahead of their centre
  GOLD_RUSH: { duration: 600, reachTiles: 0.75 },
  GRUDGE_DIVE: { duration: 500 },
  JET_PUNCH: { duration: 200 },
  MAKE_IT_RAIN: { duration: 600, reachTiles: 1 },
  NUTRIENTS: { duration: 400 },
  PRESENT: { duration: 600 },
  PSYCHO_SHIFT: { duration: 300 },
  SYRUP_BOMB: { duration: 400 },
  ACID_SPRAY: { duration: 600 },
  BURNING_JEALOUSY: { duration: 400 },
  FREEZE_SHOCK: { duration: 500 },
  ICE_BURN: { duration: 500 },
  MALIGNANT_CHAIN: { duration: 600 },
  ORIGIN_PULSE: { duration: 800, windup: 600 },
  OBLIVION_WING: { windup: 980, impact: 60, duration: 580, heal: 660 },
  PSYSTRIKE: { duration: 1000 },
  SECRET_SWORD: { duration: 400 },
  ZAP_CANNON: { duration: 500 },
  PRISMATIC_LASER: { duration: 500, impact: 250 },
  FLEUR_CANNON: { duration: 2000, tiles: 8 },
  BLEAKWIND_STORM: { duration: 2000, tiles: 12 },
  SANDSEAR_STORM: { duration: 2000, tiles: 12 },
  SPRINGTIDE_STORM: { duration: 2000, tiles: 12 },
  WILDBOLT_STORM: { duration: 2000, tiles: 12 },
  WAVE_SPLASH: { duration: 600, tiles: 2 },
  OCTAZOOKA: { duration: 500 },
  SHADOW_BALL: { duration: 600 },
  POLTERGEIST: { duration: 750 },
  ACROBATICS: { duration: 300 },
  EGG_BOMB: { duration: 800 },
  AURA_WHEEL: { duration: 500 },
  SURF: { duration: 600 },
  STRENGTH: { duration: 450 },
  GRAV_APPLE: { duration: 400 },
  // popping fist or foot, most of its size reached by then
  FIGHTING_ICON: { duration: 200 },
  TRIPLE_KICK: { duration: 150, interval: 200 },
  ARM_THRUST: { duration: 150, interval: 200 },
  // the second slash crosses the first
  CROSS_CHOP: { duration: 330 },
  IRON_TAIL: { duration: 210 },
  // first bounce of the falling sushi
  ORDER_UP: { duration: 360 },
  MAGICAL_LEAF: { duration: 500 },
  FLAMETHROWER: { delay: 150, delayPerTile: 30 },
  // orbs are torn off the enemy, then reach the caster
  SUCTION_HEAL: { duration: 420, returnDuration: 420 },
  CIRCUIT_CANNON: { duration: 380, tiles: 8 },
  WHIRLWIND: { duration: 1000 },
  HAIL: { duration: 800, spread: 300 },
  DOUBLE_SHOCK: { release: 300, flight: 160, executeAfter: 220 },
  HYPER_DRILL: { duration: 1000 },
  HYPERSPACE_FURY: { duration: 100, interval: 150, shownHits: 12 },
  SHOCKWAVE: { adjacent: 200, farther: 300 },
  AURASPHERE: { charge: 420, pxPerMs: 0.6, pawPx: 30, firstHitHold: 90 }
} as const
