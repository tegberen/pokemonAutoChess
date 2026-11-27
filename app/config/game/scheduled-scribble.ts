export const SCHEDULED_SCRIBBLE_ROOM_NAME = "Scribble"
// keep in sync with SCHEDULED_SCRIBBLE_LOBBY_CRON
export const SCHEDULED_SCRIBBLE_LOBBY_HOURS_UTC = [8, 12, 16]
export const SCHEDULED_SCRIBBLE_WONDER_PICKS = 1

export function getNextScheduledScribbleTime(date = new Date()) {
  const next = new Date(date)
  const hour = SCHEDULED_SCRIBBLE_LOBBY_HOURS_UTC.find(
    (lobbyHour) => lobbyHour > date.getUTCHours()
  )
  if (hour === undefined) {
    next.setUTCDate(next.getUTCDate() + 1)
    next.setUTCHours(SCHEDULED_SCRIBBLE_LOBBY_HOURS_UTC[0], 0, 0, 0)
  } else {
    next.setUTCHours(hour, 0, 0, 0)
  }
  return next
}
