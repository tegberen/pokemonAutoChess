import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { ArmoryOptionsPrice } from "../../../../../types/enum/ArmoryOptions"
import { BundleDetailTooltip } from "../../../game/components/bundle-detail"
import {
  fetchWishReport,
  type IDuoGiftReport,
  type IDuoGiftReportRow
} from "../../../models/wish-report"
import { cc } from "../../utils/jsx"
import { SearchInput } from "../search-input/search-input"
import "./wish-report.css"

type SortKey = "averagePlace" | "pickRate" | "firstRate"

const SORTED_COLUMNS: { label: string; sortKey: SortKey }[] = [
  { label: "Pick rate", sortKey: "pickRate" },
  { label: "Top", sortKey: "averagePlace" },
  { label: "Winrate", sortKey: "firstRate" }
]

function percent(value: number) {
  return `${(value * 100).toFixed(1)}%`
}

export function DuoGiftReport() {
  const { t } = useTranslation()
  const [report, setReport] = useState<IDuoGiftReport | null>(null)
  const [error, setError] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("averagePlace")
  const [query, setQuery] = useState("")
  const deferredQuery = useDeferredValue(query)

  useEffect(() => {
    fetchWishReport()
      .then((wishReport) => setReport(wishReport.duoGifts ?? null))
      .catch((err: Error) => setError(err.message))
  }, [])

  const rows = useMemo(() => {
    if (!report) return []
    const search = deferredQuery.trim().toLowerCase()
    // a bundle offered but never picked has no place, so it trails the sort
    const placeOf = (row: IDuoGiftReportRow) =>
      row.picks > 0 ? row.averagePlace : Number.POSITIVE_INFINITY
    return report.rows
      .filter(
        (row) =>
          search === "" ||
          t(`armory.${row.gift}` as any)
            .toLowerCase()
            .includes(search)
      )
      .sort((a, b) =>
        sortKey === "averagePlace"
          ? placeOf(a) - placeOf(b)
          : b[sortKey] - a[sortKey]
      )
  }, [report, sortKey, deferredQuery, t])

  return (
    <div id="wish-report">
      <header>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
        >
          <option value="averagePlace">
            {t("rank")} {t("by_average_place")}
          </option>
          <option value="pickRate">
            {t("rank")} {t("by_popularity")}
          </option>
          <option value="firstRate">
            {t("rank")} {t("by_winrate")}
          </option>
        </select>
        {report && (
          <span className="wish-report-count">
            {report.players} players, {Math.round(report.lostGifts)} gifts lost
          </span>
        )}
        <SearchInput value={query} onChange={setQuery} />
      </header>

      <div className="wish-report-body">
        {error && <p className="error">{error}</p>}
        {!report && !error && <p>Loading</p>}
        {report && report.players === 0 && <p>No data available</p>}
        {report && report.players > 0 && (
          <table>
            <thead>
              <tr>
                <th>{t("stage_type.gift")}</th>
                <th>Price</th>
                <th>Offered</th>
                <th>Count</th>
                {SORTED_COLUMNS.map((column) => (
                  <th
                    key={column.label}
                    className={cc({ sorted: column.sortKey === sortKey })}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <DuoGiftRow key={row.gift} row={row} sortKey={sortKey} />
              ))}
            </tbody>
          </table>
        )}
        {report && (
          <ul className="wish-report-notes">
            <li>{t("pokemon_report_footer")}</li>
            <li>
              <b>Offered</b>: how many times the bundle was one of the 3
              options
            </li>
            <li>
              <b>Pick rate</b>: Count divided by Offered
            </li>
            <li>
              <b>Top</b> and <b>Winrate</b>: the place of the team that gave
              it
            </li>
            <li>
              <b>Gifts lost</b>: rounds where the timer ran out before a pick
            </li>
          </ul>
        )}
      </div>
      <BundleDetailTooltip />
    </div>
  )
}

function DuoGiftRow({
  row,
  sortKey
}: {
  row: IDuoGiftReportRow
  sortKey: SortKey
}) {
  const { t } = useTranslation()
  const isPicked = row.picks > 0
  return (
    <tr>
      <td>
        <span
          className="wish-report-name"
          data-tooltip-id="bundle-detail-tooltip"
          data-tooltip-content={row.gift}
        >
          <img
            src={`assets/item/${row.gift}.png`}
            width={24}
            height={24}
            alt=""
          />
          <span>{t(`armory.${row.gift}` as any)}</span>
        </span>
      </td>
      <td>{ArmoryOptionsPrice[row.gift]}</td>
      <td>{row.offers}</td>
      <td>{row.picks}</td>
      <td className={cc({ sorted: sortKey === "pickRate" })}>
        {percent(row.pickRate)}
      </td>
      <td className={cc({ sorted: sortKey === "averagePlace" })}>
        {isPicked ? row.averagePlace.toFixed(2) : "–"}
      </td>
      <td className={cc({ sorted: sortKey === "firstRate" })}>
        {isPicked ? percent(row.firstRate) : "–"}
      </td>
    </tr>
  )
}
