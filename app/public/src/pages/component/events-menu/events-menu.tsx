import { t } from "i18next"
import { type DragEvent, type ReactNode, useEffect, useState } from "react"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import { getCurrentGameEvent } from "../../../../../config"
import type { TournamentSchema } from "../../../../../models/colyseus-models/tournament"
import { GameEvent } from "../../../../../types/events"
import { useAppSelector } from "../../../hooks"
import { usePreference } from "../../../preferences"
import { cc } from "../../utils/jsx"
import { Announcements } from "./announcements"
import { Calendar } from "./calendar"
import {
  completeEventTabOrder,
  type EventTab,
  moveEventTab
} from "./event-tabs"
import { Expeditions } from "./expeditions"
import { TournamentsList } from "./tournaments-list"
import { TwitchStreams } from "./twitch-streams"
import { VictoryRoad } from "./victory-road"

export function EventsMenu() {
  const user = useAppSelector((state) => state.network.profile)
  const tournaments: TournamentSchema[] = useAppSelector(
    (state) => state.lobby.tournaments
  )
  const [showTwitchTab, setShowTwitchTab] = useState(false)
  const [savedTabOrder, saveTabOrder] = usePreference("eventTabOrder")
  const [openedTab, setOpenedTab] = usePreference("openedEventTab")
  const [draggedTab, setDraggedTab] = useState<EventTab | null>(null)
  const [dropTargetTab, setDropTargetTab] = useState<EventTab | null>(null)
  const currentGameEvent = getCurrentGameEvent()

  const tabs: Record<
    EventTab,
    { label: string; isVisible: boolean; panel: ReactNode }
  > = {
    "victory-road": {
      label: t("victory_road.title"),
      isVisible: currentGameEvent === GameEvent.VICTORY_ROAD,
      panel: <VictoryRoad />
    },
    tournaments: {
      label: t("game_modes.TOURNAMENT"),
      isVisible: tournaments.length > 0,
      panel: <TournamentsList />
    },
    calendar: {
      label: t("event_calendar"),
      isVisible: true,
      panel: <Calendar />
    },
    streams: {
      label: t("twitch_streams.title"),
      isVisible: showTwitchTab,
      panel: <TwitchStreams />
    },
    feedback: {
      label: t("feedback"),
      isVisible: true,
      panel: <Announcements />
    },
    expeditions: {
      label: t("expeditions.title"),
      isVisible: currentGameEvent === GameEvent.EXPEDITIONS,
      panel: <Expeditions />
    }
  }
  const tabOrder = completeEventTabOrder(savedTabOrder)
  const visibleTabs = tabOrder.filter((tab) => tabs[tab].isVisible)
  // the front tab opens until the player has clicked another one
  const selectedIndex = Math.max(
    0,
    visibleTabs.findIndex((tab) => tab === openedTab)
  )

  const stopDragging = () => {
    setDraggedTab(null)
    setDropTargetTab(null)
  }
  const hoverTab = (e: DragEvent, tab: EventTab) => {
    if (!draggedTab) return
    e.preventDefault()
    setDropTargetTab(tab)
  }
  const dropOnTab = (targetTab: EventTab) => {
    if (draggedTab && draggedTab !== targetTab) {
      setOpenedTab(visibleTabs[selectedIndex])
      saveTabOrder(moveEventTab(tabOrder, draggedTab, targetTab))
    }
    stopDragging()
  }

  useEffect(() => {
    let isMounted = true

    async function fetchTwitchStreams() {
      try {
        const response = await fetch(
          `/twitch/streams?t=${Math.floor(Date.now() / 300000)}`
        )
        const data = (await response.json()) as { streams: unknown[] }
        if (isMounted) {
          setShowTwitchTab((data.streams?.length ?? 0) > 0)
        }
      } catch {
        if (isMounted) {
          setShowTwitchTab(false)
        }
      }
    }

    fetchTwitchStreams()
    const interval = setInterval(fetchTwitchStreams, 1000 * 60 * 2)

    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  return (
    <Tabs
      className="my-container events-menu custom-bg hidden-scrollable"
      onSelect={(index) => setOpenedTab(visibleTabs[index])}
      selectedIndex={selectedIndex}
    >
      <h2>{t("events")}</h2>
      <TabList>
        {visibleTabs.map((tab) => (
          <Tab
            key={tab}
            className={cc("react-tabs__tab", {
              "is-dragged": tab === draggedTab,
              "is-drop-target": tab === dropTargetTab && tab !== draggedTab
            })}
            title={t("drag_to_reorder")}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move"
              // Firefox only starts a drag that carries data
              e.dataTransfer.setData("application/x-event-tab", tab)
              setDraggedTab(tab)
            }}
            onDragEnter={(e) => hoverTab(e, tab)}
            onDragOver={(e) => hoverTab(e, tab)}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return
              setDropTargetTab((target) => (target === tab ? null : target))
            }}
            onDrop={(e) => {
              e.preventDefault()
              dropOnTab(tab)
            }}
            onDragEnd={stopDragging}
          >
            <span>{tabs[tab].label}</span>
          </Tab>
        ))}
      </TabList>
      {visibleTabs.map((tab) => (
        <TabPanel key={tab}>{tabs[tab].panel}</TabPanel>
      ))}
      {!user && <p className="subtitle">{t("loading")}</p>}
    </Tabs>
  )
}
