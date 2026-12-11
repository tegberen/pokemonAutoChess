import { useTranslation } from "react-i18next"
import { GameModification } from "../../../../../types/enum/Game"
import { GameModificationIcon } from "../preparation/game-modification-banner"
import { getDailyEvents, HOURLY_WISHES_ICON } from "../room-menu/daily-events"
import "./wiki-game-structure.css"

type StructureEvent = {
  name: string
  icon: string
  when: string
  details: string
}

type StructureMode = {
  modification: GameModification
  events: StructureEvent[]
}

const TOURNAMENT_ICON = "/assets/ui/tournament.svg"

function EventDetails(props: { event: StructureEvent }) {
  const { name, icon, when, details } = props.event
  return (
    <>
      <img src={icon} width={36} height={36} alt="" />
      <div className="structure-event-details">
        <b>{name}</b>
        <p>
          <img src="/assets/ui/calendar.svg" width={16} height={16} alt="" />
          {when}
        </p>
        <p>
          <img src="/assets/ui/reward.svg" width={16} height={16} alt="" />
          {details}
        </p>
      </div>
    </>
  )
}

export default function WikiGameStructure() {
  const { t } = useTranslation()

  const dailyEvents = getDailyEvents(new Date()).map((event) => ({
    id: event.id,
    name: event.name,
    icon: event.icon,
    when: event.when,
    details: event.reward
  }))
  const dailyDuel = dailyEvents.filter(({ id }) => id === "daily-duel")
  const rainbowFinale = dailyEvents.filter(({ id }) => id === "rainbow-finale")
  const rainbowHours = dailyEvents.filter(({ id }) => id === "rainbow-hours")
  const victoryRoad = {
    name: t("victory_road.title"),
    icon: HOURLY_WISHES_ICON,
    when: t("daily_events.every_hour"),
    details: t("wiki.game_structure.victory_road_reward")
  }

  const formats: Array<{ name: string; modes: StructureMode[] }> = [
    {
      name: t("new_game_solo"),
      modes: [
        { modification: GameModification.CLASSIC, events: [] },
        {
          modification: GameModification.WISHES,
          events: [
            ...dailyDuel,
            victoryRoad,
            {
              name: t("wiki.game_structure.wish_cup"),
              icon: TOURNAMENT_ICON,
              when: t("wiki.game_structure.twice_a_year"),
              details: t("wiki.game_structure.wish_cup_reward")
            }
          ]
        },
        {
          modification: GameModification.SCRIBBLE,
          events: [
            ...rainbowFinale,
            {
              name: t("wiki.game_structure.monthly_tournament"),
              icon: TOURNAMENT_ICON,
              when: t("wiki.game_structure.every_month"),
              details: t("wiki.game_structure.scribble_tournament_reward")
            }
          ]
        }
      ]
    },
    {
      name: t("new_game_duo"),
      modes: [
        { modification: GameModification.CLASSIC, events: [] },
        {
          modification: GameModification.WISHES,
          events: [
            victoryRoad,
            {
              name: t("wiki.game_structure.monthly_tournament"),
              icon: TOURNAMENT_ICON,
              when: t("wiki.game_structure.every_month"),
              details: t("wiki.game_structure.duo_tournament_reward")
            }
          ]
        },
        { modification: GameModification.SCRIBBLE, events: [] }
      ]
    }
  ]

  return (
    <div className="wiki-game-structure">
      <div className="structure-columns">
        <div className="structure-column-format">
          <h2>{t("wiki.game_structure.format")}</h2>
        </div>
        <div className="structure-column-game-mode">
          <h2>{t("wiki.game_structure.game_mode")}</h2>
        </div>
        <div className="structure-column-event">
          <h2>{t("wiki.game_structure.event")}</h2>
        </div>
      </div>
      <ul className="structure-tree">
        {formats.map((format) => (
          <li key={format.name}>
            <div className="structure-node structure-column-format my-box">
              <b>{format.name}</b>
            </div>
            <ul>
              {format.modes.map(({ modification, events }) => (
                <li key={modification}>
                  <div className="structure-node structure-column-game-mode my-box">
                    <img
                      src={GameModificationIcon[modification]}
                      width={24}
                      height={24}
                      alt=""
                    />
                    <b>{t(`game_modification.${modification}`)}</b>
                  </div>
                  {events.length > 0 && (
                    <ul>
                      {events.map((event) => (
                        <li key={event.name}>
                          <div className="structure-node structure-column-event my-box">
                            <EventDetails event={event} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {rainbowHours.map((event) => (
        <div key={event.id} className="structure-any-game">
          <EventDetails
            event={{
              ...event,
              name: `${event.name} · ${t("daily_events.any_game")}`
            }}
          />
        </div>
      ))}
    </div>
  )
}
