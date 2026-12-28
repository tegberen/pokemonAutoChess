import { logger } from "./logger"

const FREEZE_CHECK_INTERVAL_MS = 500
const FREEZE_LOGGED_FROM_MS = 1000

let lastFreezeEndedAt: number | null = null

// a frozen server answers neither pings nor reconnections, so its players drop
export function startFreezeMonitor() {
  let lastCheckAt = performance.now()
  setInterval(() => {
    const now = performance.now()
    const frozenForMs = now - lastCheckAt - FREEZE_CHECK_INTERVAL_MS
    lastCheckAt = now
    if (frozenForMs < FREEZE_LOGGED_FROM_MS) return
    lastFreezeEndedAt = now
    logger.warn(
      `[connection] ${new Date().toISOString()} server froze for ${Math.round(frozenForMs)}ms`
    )
  }, FREEZE_CHECK_INTERVAL_MS).unref()
}

export function logConnectionDrop(
  room: { roomName: string; roomId: string; clients: { length: number } },
  code: number
) {
  const lastFreeze =
    lastFreezeEndedAt === null
      ? "no freeze so far"
      : `last freeze ${Math.round((performance.now() - lastFreezeEndedAt) / 1000)}s ago`
  logger.info(
    `[connection] ${new Date().toISOString()} drop from ${room.roomName} ${room.roomId}, code ${code}, ${room.clients.length} still connected, ${lastFreeze}`
  )
}
