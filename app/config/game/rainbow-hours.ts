export const RAINBOW_HOURS_TICKETS_PER_GAME = 50
export const RAINBOW_HOURS_TICKETS_PER_WIN = 100

// every day, UTC: the evening one opens with the Daily Duel
export const RAINBOW_HOURS_WINDOWS_UTC = [
  { startHour: 3, endHour: 6 },
  { startHour: 20, endHour: 23 }
]

// the current Rainbow Hours, or the next ones
export function getNextRainbowHours(date = new Date()) {
  for (let dayOffset = 0; ; dayOffset++) {
    for (const window of RAINBOW_HOURS_WINDOWS_UTC) {
      const start = new Date(date)
      start.setUTCDate(start.getUTCDate() + dayOffset)
      start.setUTCHours(window.startHour, 0, 0, 0)
      const end = new Date(start)
      end.setUTCHours(window.endHour, 0, 0, 0)
      if (end > date) return { start, end }
    }
  }
}

export function isRainbowHours(date = new Date()) {
  return getNextRainbowHours(date).start <= date
}
