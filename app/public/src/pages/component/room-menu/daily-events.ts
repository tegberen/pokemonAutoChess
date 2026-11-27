import { t } from "i18next"
import {
  getNextRainbowHours,
  RAINBOW_FINALE_ROOM_NAME,
  RAINBOW_FINALE_WINNER_BOOSTERS,
  RAINBOW_FINALE_WONDER_PICKS,
  RAINBOW_HOURS_TICKETS_PER_GAME,
  RAINBOW_HOURS_TICKETS_PER_WIN,
  RAINBOW_HOURS_WINDOWS_UTC
} from "../../../../../config/game/rainbow-hours"
import {
  getNextScheduledScribbleTime,
  SCHEDULED_SCRIBBLE_LOBBY_HOURS_UTC,
  SCHEDULED_SCRIBBLE_ROOM_NAME,
  SCHEDULED_SCRIBBLE_WONDER_PICKS
} from "../../../../../config/game/scheduled-scribble"

export const DAILY_DUEL_HOUR_UTC = 21
export const SCRIBBLE_ICON = "/assets/ui/game_modes/scribble_icon.svg"
export const DAILY_DUEL_ICON = "/assets/ui/daily_duel.svg"
export const HOURLY_WISHES_ICON = "/assets/ui/star_flag.svg"
export const RAINBOW_HOURS_ICON = "/assets/ui/rainbow_hours.svg"
export const SMEARGLE_PACK_ICON = "/assets/ui/smeargle_packs.svg"

// one icon per event, wherever its room shows up
export function getEventRoomIcon(room: {
  dailyDuel?: boolean
  rainbowFinale?: boolean
  soloWishes?: boolean
}) {
  if (room.rainbowFinale) return SMEARGLE_PACK_ICON
  if (room.dailyDuel) return DAILY_DUEL_ICON
  if (room.soloWishes) return HOURLY_WISHES_ICON
  return "/assets/icons/fire_week_streak.svg"
}
// 4 January 2026 is a Sunday, so a UTC day number is a day offset from it
const REFERENCE_SUNDAY_UTC = Date.UTC(2026, 0, 4)

export function getNextDailyDuel(now: Date) {
  const next = new Date(now)
  next.setUTCHours(DAILY_DUEL_HOUR_UTC, 0, 0, 0)
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1)
  return next
}

export function formatLocalTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function atUtc(utcDay: number, utcHour: number) {
  return new Date(REFERENCE_SUNDAY_UTC + (utcDay * 24 + utcHour) * 3600000)
}

const formatUtcHour = (utcHour: number) => formatLocalTime(atUtc(0, utcHour))

const TICKETS_ICON = "/assets/icons/season_poke.svg"
const WONDER_PICK_ICON = "/assets/ui/pokecard.png"
const BOOSTER_ICON = "/assets/ui/booster.png"

// written like the banner: an amount and its icon, the winner's after "Win"
export type RewardPart = {
  amount: string
  icon?: string
  winnerOnly?: boolean
}

// what the event plays, as "Solo · Wishes"
export function getSoloFormat(format: string) {
  return `${t("new_game_solo")} · ${format}`
}

export type DailyEvent = {
  id: "scheduled-scribble" | "daily-duel" | "rainbow-hours" | "rainbow-finale"
  name: string
  icon: string
  start: Date
  // only Rainbow Hours last: the others are a lobby opening
  end?: Date
  when: string
  format: string
  reward: string
  rewardParts: RewardPart[]
}

export function getDailyEvents(now: Date): DailyEvent[] {
  const rainbowHours = getNextRainbowHours(now)
  const everyDay = t("daily_events.every_day")
  const events: DailyEvent[] = [
    {
      id: "scheduled-scribble",
      name: SCHEDULED_SCRIBBLE_ROOM_NAME,
      icon: SCRIBBLE_ICON,
      start: getNextScheduledScribbleTime(now),
      format: getSoloFormat(t("random_rule")),
      when: `${everyDay} · ${SCHEDULED_SCRIBBLE_LOBBY_HOURS_UTC.map(
        formatUtcHour
      ).join(", ")}`,
      reward: t("daily_events.scheduled_scribble_reward", {
        wonderPicks: SCHEDULED_SCRIBBLE_WONDER_PICKS
      }),
      rewardParts: [
        {
          amount: `+${SCHEDULED_SCRIBBLE_WONDER_PICKS}`,
          icon: WONDER_PICK_ICON
        }
      ]
    },
    {
      id: "daily-duel",
      name: "Daily Duel",
      icon: DAILY_DUEL_ICON,
      start: getNextDailyDuel(now),
      when: `${everyDay} · ${formatUtcHour(DAILY_DUEL_HOUR_UTC)}`,
      format: getSoloFormat(t("game_modification.WISHES")),
      reward: t("daily_events.daily_duel_reward"),
      rewardParts: [{ amount: t("daily_events.podium") }]
    },
    {
      id: "rainbow-hours",
      name: "Rainbow Hours",
      icon: RAINBOW_HOURS_ICON,
      start: rainbowHours.start,
      end: rainbowHours.end,
      when: `${everyDay} · ${RAINBOW_HOURS_WINDOWS_UTC.map(
        (window) =>
          `${formatUtcHour(window.startHour)}–${formatUtcHour(window.endHour)}`
      ).join(", ")}`,
      format: t("daily_events.any_game"),
      reward: t("daily_events.rainbow_hours_reward", {
        ticketsPerGame: RAINBOW_HOURS_TICKETS_PER_GAME,
        ticketsPerWin: RAINBOW_HOURS_TICKETS_PER_WIN
      }),
      rewardParts: [
        { amount: `+${RAINBOW_HOURS_TICKETS_PER_GAME}`, icon: TICKETS_ICON },
        {
          amount: `+${RAINBOW_HOURS_TICKETS_PER_WIN}`,
          icon: TICKETS_ICON,
          winnerOnly: true
        }
      ]
    },
    {
      id: "rainbow-finale",
      name: RAINBOW_FINALE_ROOM_NAME,
      icon: SMEARGLE_PACK_ICON,
      start: rainbowHours.end,
      when: `${everyDay} · ${RAINBOW_HOURS_WINDOWS_UTC.map((window) =>
        formatUtcHour(window.endHour)
      ).join(", ")}`,
      format: getSoloFormat(t("scribble.SMEARGLE_PACK")),
      reward: t("daily_events.rainbow_finale_reward", {
        wonderPicks: RAINBOW_FINALE_WONDER_PICKS,
        boosters: RAINBOW_FINALE_WINNER_BOOSTERS
      }),
      rewardParts: [
        { amount: `+${RAINBOW_FINALE_WONDER_PICKS}`, icon: WONDER_PICK_ICON },
        {
          amount: `+${RAINBOW_FINALE_WINNER_BOOSTERS}`,
          icon: BOOSTER_ICON,
          winnerOnly: true
        }
      ]
    }
  ]
  return events.sort((a, b) => a.start.getTime() - b.start.getTime())
}
