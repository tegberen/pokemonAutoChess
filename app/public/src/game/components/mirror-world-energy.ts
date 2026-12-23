import Phaser, { type GameObjects } from "phaser"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"

const ENERGY_SPREAD_MS = 2160
const ENERGY_RETREAT_MS = 1400

// drawn on the graphics card: every pixel of the 4 px grid is recomputed each
// frame, which is far too slow on a canvas texture
const ENERGY_SHADER = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform vec2 uSize;
uniform float uTime;
uniform float uSpread;
varying vec2 outTexCoord;

const float PIXEL = 4.0;
const vec2 CALM_MIN = vec2(600.0, 112.0);
const vec2 CALM_MAX = vec2(1464.0, 880.0);
const vec2 CENTER = vec2(1032.0, 424.0);

float random(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec2 point, float period) {
  vec2 cell = floor(point);
  vec2 blend = fract(point);
  blend = blend * blend * (3.0 - 2.0 * blend);
  float left = mod(cell.x, period);
  float right = mod(cell.x + 1.0, period);
  return mix(
    mix(random(vec2(left, cell.y)), random(vec2(right, cell.y)), blend.x),
    mix(
      random(vec2(left, cell.y + 1.0)),
      random(vec2(right, cell.y + 1.0)),
      blend.x
    ),
    blend.y
  );
}

vec4 over(vec4 below, vec3 color, float alpha) {
  return vec4(mix(below.rgb, color, alpha), below.a + (1.0 - below.a) * alpha);
}

void main() {
  vec2 screen = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize;
  vec2 world = (floor(screen / PIXEL) + 0.5) * PIXEL;
  vec2 beyond = max(max(CALM_MIN - world, world - CALM_MAX), 0.0);
  float outside = length(beyond * vec2(0.4, 0.65));
  vec2 fromCenter = (world - CENTER) / vec2(2.7, 2.0);
  float radius = length(fromCenter);
  float turn = atan(fromCenter.y, fromCenter.x) / 6.2831853 + 0.5;

  float clouds = noise(
    vec2((turn + radius / 1260.0 - uTime * 0.05) * 27.0, radius / 26.0),
    27.0
  );
  float ribbons = noise(
    vec2((turn + radius / 950.0 - uTime * 0.09) * 60.0, radius / 5.0 + 200.0),
    60.0
  );
  float energy = clouds * 0.72 + ribbons * 0.34;

  vec4 color = vec4(0.0);
  float retreat = 330.0 * pow(1.0 - uSpread, 3.0);
  float depth = outside + (energy - 0.52) * 150.0 - retreat;
  if (outside > 6.0) {
    float fog = depth > 140.0 ? 0.78
      : depth > 84.0 ? 0.58
      : depth > 38.0 ? 0.3
      : 0.0;
    color = over(color, vec3(0.055, 0.078, 0.345), fog);
  }

  float edge = 0.69 + 0.25 * (1.0 - uSpread);
  // the middle of the board stays clear to read the units
  float strength = outside > 0.0
    ? 0.13 + 0.12 * min(3.0, floor(outside / 24.0))
    : 0.12 * smoothstep(90.0, 190.0, radius);
  strength *= uSpread;
  if (energy > edge) color = over(color, vec3(0.173, 0.36, 0.84), strength);
  if (energy > edge + 0.09) {
    color = over(color, vec3(0.36, 0.588, 0.98), strength);
  }

  // short comets racing along the current
  vec2 lane = vec2(
    (turn + radius / 950.0 - uTime * 0.14) * 44.0,
    radius / 9.0
  );
  vec2 comet = vec2(mod(floor(lane.x), 44.0), floor(lane.y));
  vec2 inside = fract(lane);
  float body = 0.24 * inside.x * step(inside.x, 0.94);
  if (
    outside > 10.0 &&
    depth > 38.0 &&
    random(comet + 71.0) > 0.93 &&
    abs(inside.y - 0.5) < body
  ) {
    vec3 tone = inside.x > 0.72
      ? vec3(0.78, 0.9, 1.0)
      : vec3(0.44, 0.67, 1.0);
    color = over(color, tone, (inside.x > 0.4 ? 0.85 : 0.5) * uSpread);
  }
  gl_FragColor = color;
}
`

export default class MirrorWorldEnergy {
  private readonly shader: GameObjects.Shader | null = null
  private spread: number

  constructor(
    private readonly scene: GameScene,
    private readonly isMoving: boolean,
    isSpread: boolean
  ) {
    this.spread = isSpread ? 1 : 0
    if (scene.game.renderer.type !== Phaser.WEBGL) return
    const startTime = scene.time.now
    const { width, height } = scene.scale
    this.shader = scene.add
      .shader(
        {
          name: "MirrorWorldEnergy",
          fragmentSource: ENERGY_SHADER,
          setupUniforms: (setUniform: (name: string, value: any) => void) => {
            setUniform("uSize", [this.shader?.width, this.shader?.height])
            setUniform(
              "uTime",
              isMoving ? (scene.time.now - startTime) / 1000 : 0
            )
            setUniform("uSpread", this.spread)
          }
        },
        0,
        0,
        width,
        height
      )
      .setOrigin(0, 0)
      .setDepth(DEPTH.STORM_SKY + 0.1)
    if (!isSpread) this.spreadTo(1, ENERGY_SPREAD_MS)
  }

  fitScreen() {
    const { width, height } = this.scene.scale
    this.shader?.setSize(width, height).setOrigin(0, 0)
  }

  retreat() {
    this.spreadTo(0, ENERGY_RETREAT_MS)
  }

  destroy() {
    this.scene.tweens.killTweensOf(this)
    this.shader?.destroy()
  }

  private spreadTo(spread: number, duration: number) {
    this.scene.tweens.killTweensOf(this)
    if (this.isMoving) {
      this.scene.tweens.add({ targets: this, spread, duration })
    } else {
      this.spread = spread
    }
  }
}
