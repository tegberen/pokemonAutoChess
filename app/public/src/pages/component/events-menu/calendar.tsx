import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { TOURNAMENT_RULES } from "../../../../../core/tournament-swiss"
import { GameModification } from "../../../../../types/enum/Game"
import type {
  TournamentFormat
} from "../../../../../types/interfaces/Tournament"
import { useAppSelector } from "../../../hooks"
import { formatDate } from "../../utils/date"
import { GameModificationIcon } from "../preparation/game-modification-banner"
import "./calendar.css"

function useCalendarNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])
  return now
}

function formatEventCountdown(milliseconds: number): string {
  const totalHours = Math.max(0, Math.ceil(milliseconds / 3_600_000))
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return days > 0 ? `${days}d ${hours}h` : `${hours}h`
}

export type CalendarCardVariant =
  | "solo"
  | "doubleup"
  | "news"

type CalendarEvent = {
  id: string
  name: string
  description: string
  image: string
  variant: CalendarCardVariant
  start: Date | null
  showCountdown: boolean
}

const TOURNAMENT_FORMAT_BY_CARD: Partial<
  Record<CalendarCardVariant, TournamentFormat>
> = {
  solo: "solo_wishes",
  doubleup: "duo"
}

function CalendarEventFormat(props: { format: TournamentFormat }) {
  const rules = TOURNAMENT_RULES[props.format]
  return (
    <div className="calendar-event-format">
      <span>{`${rules.label} ·`}</span>
      {rules.blessingsEnabled && (
        <img
          src={GameModificationIcon[GameModification.WISHES]}
          alt=""
          aria-hidden="true"
        />
      )}
      <span>{rules.gameMode}</span>
    </div>
  )
}

export function CalendarEventCard(props: Omit<CalendarEvent, "id"> & {
  now: Date
}) {
  const { t } = useTranslation()
  const tournamentFormat = TOURNAMENT_FORMAT_BY_CARD[props.variant]
  return (
    <article className={`calendar-event-card ${props.variant}`}>
      {props.image && <img src={`assets/ui/${props.image}`} alt="" />}
      <div className="calendar-event-content">
        <div className="calendar-event-copy">
          {tournamentFormat && (
            <CalendarEventFormat format={tournamentFormat} />
          )}
          <h3>{props.name}</h3>
          <p>{props.description}</p>
        </div>
        {props.start && (
          <div className="calendar-event-timer">
            {props.showCountdown && (
              <img className="calendar-clock" src="assets/ui/clock.png" alt="" aria-hidden="true" />
            )}
            <div>
              {props.showCountdown && (
                <p>
                  {t("event_starts_in", {
                    time: formatEventCountdown(props.start.getTime() - props.now.getTime())
                  })}
                </p>
              )}
              <time>{formatDate(props.start, { dateStyle: "long", timeStyle: undefined })}</time>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

export function Calendar() {
  const now = useCalendarNow()
  const tournament = useAppSelector((state) => state.lobby.eventNpc)
  const tournamentStart = tournament.tournamentDate
    ? new Date(tournament.tournamentDate)
    : new Date(2026, 7, 8)
  const events: CalendarEvent[] = []

  if (tournament.tournamentEnabled) {
    events.push({
      id: "solo",
      name: tournament.tournamentTitle || "Solo Wishes Tournament",
      description: tournament.tournamentMessage,
      image: "",
      variant: "solo",
      start: tournamentStart,
      showCountdown: false
    })
  }

  if (tournament.doubleUpEnabled) {
    events.push({
      id: "doubleup",
      name: tournament.doubleUpTitle || "Double Up Tournament",
      description: tournament.doubleUpMessage,
      image: "",
      variant: "doubleup",
      start: tournament.doubleUpDate
        ? new Date(tournament.doubleUpDate)
        : new Date(),
      showCountdown: false
    })
  }

  if (tournament.newsEnabled) {
    events.push({
      id: "news",
      name: tournament.newsTitle || "News",
      description: tournament.newsMessage,
      image: "",
      variant: "news",
      start: tournament.newsDate ? new Date(tournament.newsDate) : null,
      showCountdown: false
    })
  }

  // undated news stays on top
  events.sort(
    (a, b) => (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0)
  )

  return (
    <div className="events-calendar">
      {events.map(({ id, ...event }) => (
        <CalendarEventCard key={id} {...event} now={now} />
      ))}
    </div>
  )
}
