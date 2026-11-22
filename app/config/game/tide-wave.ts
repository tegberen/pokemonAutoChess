import { BOARD_HEIGHT } from "./board"

// the Tidal Wave sweeps the board in this time, server effects and the client
// sprite alike, so a unit is hit when the drawn crest reaches it
export const TIDE_WAVE_DURATION = 1800

// rows of the wave sprite's centre, counted from the sending team's back row
export const TIDE_WAVE_START_ROW = -4
export const TIDE_WAVE_END_ROW = 10

// the wave's bands, in rows ahead of the sprite's centre, measured on the
// TIDAL_WAVE frames drawn at scale 3: a level-n wave shows the first n + 1
export const TIDE_WAVE_BAND_LEAD_ROWS = [2.3125, 0.8125, -0.3125, -1.8125]

export function getTideWaveBandCount(tidalWaveLevel: number): number {
  return Math.min(TIDE_WAVE_BAND_LEAD_ROWS.length, tidalWaveLevel + 1)
}

// the sending team's back row is row 0 of its wave
export function getTideWaveRelativeRow(row: number, isRedWave: boolean) {
  return isRedWave ? BOARD_HEIGHT - 1 - row : row
}

// when the front band reaches a row, in ms after the wave starts
export function getTideWaveRowReachTime(relativeRow: number): number {
  const sweptRows =
    relativeRow - TIDE_WAVE_BAND_LEAD_ROWS[0] - TIDE_WAVE_START_ROW
  return (
    (sweptRows / (TIDE_WAVE_END_ROW - TIDE_WAVE_START_ROW)) * TIDE_WAVE_DURATION
  )
}
