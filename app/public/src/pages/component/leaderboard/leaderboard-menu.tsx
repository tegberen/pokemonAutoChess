import { type ReactNode, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { Tab, TabList, TabPanel, Tabs } from "react-tabs"
import type { IRecentVictory } from "../../../../../types/interfaces/RecentVictory"
import { useAppDispatch } from "../../../hooks"
import { usePreference } from "../../../preferences"
import {
  setDuoEventLeaderboard,
  setEloLeaderboard,
  setEventLeaderboard,
  setLevelLeaderboard,
  setRecentVictories
} from "../../../stores/LobbyStore"
import { completeTabOrder, useDraggableTabs } from "../../utils/draggable-tabs"
import Newspaper from "../newspaper/newspaper"
import { COMMUNITY_TABS, type CommunityTab } from "./community-tabs"
import DailyDuelGazette from "./daily-duel-gazette"
import EloLeaderboard from "./elo-leaderboard"
import LevelLeaderboard from "./level-leaderboard"
import "./leaderboard-menu.css"

export default function LeaderboardMenu() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()

  const [savedTabOrder, saveTabOrder] = usePreference("communityTabOrder")
  const [openedTab, setOpenedTab] = usePreference("openedCommunityTab")
  const [hideElo] = usePreference("hideEloNumbers")
  const tabOrder = completeTabOrder(COMMUNITY_TABS, savedTabOrder).filter(
    (tab) => !(hideElo && tab === "elo")
  )
  // the front tab opens until the player has clicked another one
  const selectedIndex = Math.max(
    0,
    tabOrder.findIndex((tab) => tab === openedTab)
  )
  const getDraggableTabProps = useDraggableTabs(tabOrder, (newOrder) => {
    setOpenedTab(tabOrder[selectedIndex])
    saveTabOrder(newOrder)
  })

  const tabs: Record<CommunityTab, { label: string; panel: ReactNode }> = {
    gazette: { label: t("newspaper.tab"), panel: <Newspaper /> },
    elo: { label: t("elo"), panel: <EloLeaderboard /> },
    level: { label: t("level"), panel: <LevelLeaderboard /> },
    "daily-duel": { label: t("daily_duel"), panel: <DailyDuelGazette /> }
  }

  useEffect(() => {
    fetch("/leaderboards")
      .then((res) => res.json())
      .then((data) => {
        dispatch(setLevelLeaderboard(data.levelLeaderboard))
        dispatch(setEloLeaderboard(data.eloLeaderboard))
        dispatch(setEventLeaderboard(data.eventLeaderboard))
        dispatch(setDuoEventLeaderboard(data.duoEventLeaderboard))
      })

    // the newspaper refreshes with the lobby, no polling
    fetch("/recent-victories")
      .then((res) => (res.ok ? res.json() : []))
      .then((victories: IRecentVictory[]) =>
        dispatch(
          setRecentVictories(
            Array.isArray(victories)
              ? victories.filter((v) => (v?.winners?.length ?? 0) > 0)
              : []
          )
        )
      )
      .catch(() => dispatch(setRecentVictories([])))
  }, [])

  return (
    <Tabs
      className="my-container user-menu custom-bg hidden-scrollable"
      selectedIndex={selectedIndex}
      onSelect={(index: number) => setOpenedTab(tabOrder[index])}
    >
      <h2>{t("community")}</h2>
      <TabList>
        {tabOrder.map((tab) => (
          <Tab key={tab} {...getDraggableTabProps(tab)}>
            {tabs[tab].label}
          </Tab>
        ))}
      </TabList>
      {tabOrder.map((tab) => (
        <TabPanel key={tab}>{tabs[tab].panel}</TabPanel>
      ))}
    </Tabs>
  )
}
