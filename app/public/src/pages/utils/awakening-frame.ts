import type { CSSProperties } from "react"
import { Awakening } from "../../../../types/enum/Awakening"
import "./awakening-frame.css"

// four tones per stone, from the frame's darkest band to its brightest
export const AWAKENING_FRAME_TONES: Record<
  Exclude<Awakening, Awakening.NONE>,
  [string, string, string, string]
> = {
  HEAT_ROCK: ["#5c0500", "#c21500", "#ff6a00", "#ffd000"],
  SUN_STONE: ["#0b4f00", "#17b300", "#74dc34", "#fff3a8"],
  DAMP_ROCK: ["#0b3d7a", "#1670c4", "#35b0ee", "#c8f4ff"],
  ICY_ROCK: ["#2f7fb8", "#6cc0ea", "#b4e8ff", "#eefbff"],
  SMOOTH_ROCK: ["#8a5f2c", "#bf8f4c", "#e3bd7a", "#f8e3b4"],
  BLACK_AUGURITE: ["#000000", "#161417", "#302c32", "#a6a6a6"],
  FLOAT_STONE: ["#4fc3f7", "#a5e9ff", "#e4faff", "#ffffff"],
  ELECTRIC_QUARTZ: ["#a56b00", "#deb500", "#fff700", "#ffffff"],
  MIST_STONE: ["#c9579f", "#ee8fc9", "#ffc4e8", "#fff0fa"],
  BLOOD_STONE: ["#302c32", "#4e0000", "#b22334", "#e8606e"],
  SMELLY_CLAY: ["#2e0f40", "#6b1f86", "#7d9a0c", "#c3e81f"],
  ODD_KEYSTONE: ["#2c1f45", "#574275", "#876dad", "#c4aef0"],
  METAL_ALLOY: ["#4a5362", "#8390a2", "#bcc8d8", "#ffffff"],
  STICKY_GLOB: ["#6b6800", "#bdb800", "#fffe66", "#ffffd6"],
  ECLIPSE_STONE: ["#2a0a36", "#6b2482", "#b955d2", "#edbdf8"],
  PEARL_STONE: ["#04605f", "#0aa3a3", "#1ee0d2", "#a8fff2"],
  ELDER_CRYSTAL: ["#3f220c", "#7d4a1c", "#b87333", "#f2c18a"],
  DISTORTION_SLATE: ["#263440", "#44596a", "#2fc9c4", "#ff4d78"],
  FOSSIL_FRAGMENT: ["#34420c", "#6e8a18", "#b4d234", "#ecfaa0"],
  CLOUD_ORB: ["#8a4fa0", "#bd7fd0", "#e5b2f4", "#fdf0ff"],
  PEAT_BLOCK: ["#3a1f0e", "#8f4d22", "#de8a4e", "#ffc89a"],
  BLOSSOM_SHARD: ["#a80e9a", "#ff60f1", "#ffb4f8", "#fff2b0"],
  ZEN_BALL: ["#5a0a02", "#b01f0c", "#f33218", "#ffb0a0"]
}

export function getAwakeningFrameStyle(
  awakening: keyof typeof AWAKENING_FRAME_TONES
) {
  return Object.fromEntries(
    AWAKENING_FRAME_TONES[awakening].map((tone, index) => [
      `--awakening-tone-${index + 1}`,
      tone
    ])
  ) as CSSProperties
}
