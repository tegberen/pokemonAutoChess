import { t } from "i18next"
import { useEffect, useMemo, useState } from "react"
import type { Synergy } from "../../../../../types/enum/Synergy"
import {
  ALL_GAMES_META_TIER,
  type ITypeStatistics
} from "../../../../../types/meta"
import { fetchMetaTypes } from "../../../models/pokemons-statistic-v2"
import SynergyStatistic from "./synergy-statistic"
import "./synergy-report.css"

export function SynergyReport() {
  const [loading, setLoading] = useState<boolean>(true)
  const [synergyRankingBy, setSynergyRanking] = useState<string>("count")

  const [metaTypes, setMetaTypes] = useState<ITypeStatistics>()
  useEffect(() => {
    fetchMetaTypes().then((res) => {
      setMetaTypes(res)
      setLoading(false)
    })
  }, [])

  const sortedSynergies = useMemo(() => {
    if (!metaTypes || !metaTypes[ALL_GAMES_META_TIER]) {
      return []
    }

    const synergyData = Object.entries(metaTypes[ALL_GAMES_META_TIER]).map(
      ([synergyName, data]) => ({
        name: synergyName as Synergy,
        count: data.count,
        average_rank: data.average_rank
      })
    )

    return synergyData.sort((a, b) => {
      const order = synergyRankingBy === "count" ? -1 : 1
      return (a[synergyRankingBy] - b[synergyRankingBy]) * order
    })
  }, [metaTypes, synergyRankingBy])

  return (
    <div id="synergy-report">
      <header>
        <h2>{t("synergies")}</h2>
        <div className="filters">
          <select
            value={synergyRankingBy}
            onChange={(e) => setSynergyRanking(e.target.value)}
          >
            <option value="count">
              {t("rank")} {t("by_popularity")}
            </option>
            <option value="average_rank">
              {t("rank")} {t("by_average_place")}
            </option>
          </select>
        </div>
      </header>
      {loading && <p>{t("loading")}</p>}
      {!loading && (
        <SynergyStatistic
          synergies={sortedSynergies}
          rankingBy={synergyRankingBy}
        />
      )}
    </div>
  )
}
