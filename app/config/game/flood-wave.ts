// a Flood wave's sprite centre travels from cell -2 to cell 8 along its axis
// in this time, and its effects land on each line as the drawn crest reaches it
export const FLOOD_WAVE_DURATION = 1200
export const FLOOD_WAVE_START_CELL = -2
export const FLOOD_WAVE_END_CELL = 8
export const FLOOD_WAVE_WIDTH = 2

// the crest is the top row of the 172 px FLOOD_WAVE frame drawn at scale 3,
// 258 px or 2.6875 cells ahead of the sprite's centre
const FLOOD_WAVE_CREST_LEAD_CELLS = 2.6875

export function getFloodWaveLineReachTime(
  lineCoordinate: number,
  travelSign: number
): number {
  const startCell =
    travelSign > 0 ? FLOOD_WAVE_START_CELL : FLOOD_WAVE_END_CELL
  const sweptCells =
    travelSign * (lineCoordinate - startCell) - FLOOD_WAVE_CREST_LEAD_CELLS
  return Math.max(
    0,
    (sweptCells / (FLOOD_WAVE_END_CELL - FLOOD_WAVE_START_CELL)) *
      FLOOD_WAVE_DURATION
  )
}
