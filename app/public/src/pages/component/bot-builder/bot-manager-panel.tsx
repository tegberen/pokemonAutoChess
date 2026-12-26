import firebase from "firebase/compat/app"
import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router"
import { AutoSizer } from "react-virtualized-auto-sizer"
import { List } from "react-window"
import type { Pkm } from "../../../../../types/enum/Pokemon"
import type { IBotLight } from "../../../models/bot-v2"
import { authenticateUser } from "../../../network"
import { cc } from "../../utils/jsx"
import PokemonPortrait from "../pokemon-portrait"
import { PokemonTypeahead } from "../typeahead/pokemon-typeahead"
import "./bot-manager-panel.css"

const ROW_HEIGHT = 50

export function BotManagerPanel() {
  const [filterApproved, setFilterApproved] = useState<boolean | undefined>()
  const [filterTesting, setFilterTesting] = useState(false)
  const [filteredPokemon, setFilteredPokemon] = useState<Pkm | "">("")
  const [filteredAuthor, setFilteredAuthor] = useState<string>("")
  const [authors, setAuthors] = useState<string[]>([])
  const navigate = useNavigate()
  const { t } = useTranslation()
  return (
    <div id="bot-manager-panel">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <h1>Bot Management Panel</h1>
        <button onClick={() => navigate("/lobby")} className="bubbly blue">
          {t("back_to_lobby")}
        </button>
      </div>

      <div className="controls">
        <button
          className="bubbly blue"
          onClick={() => {
            setFilterApproved(undefined)
            setFilterTesting(false)
          }}
        >
          All Bots
        </button>
        <button
          className="bubbly green"
          onClick={() => {
            setFilterApproved(true)
            setFilterTesting(false)
          }}
        >
          Approved Bots
        </button>
        <button
          className="bubbly orange"
          onClick={() => {
            setFilterApproved(false)
            setFilterTesting(false)
          }}
        >
          Bots pending approval
        </button>
        <button
          className="bubbly"
          onClick={() => {
            setFilterApproved(undefined)
            setFilterTesting(true)
          }}
        >
          Testing Bots
        </button>
        <div className="spacer"></div>
        <div>
          Filter bots using this Pokémon:&nbsp;
          <PokemonTypeahead
            value={filteredPokemon}
            onChange={setFilteredPokemon}
          />
        </div>
        <div>
          Filter by author:&nbsp;
          <select
            value={filteredAuthor}
            onChange={(e) => setFilteredAuthor(e.target.value)}
            className="author-filter-input"
          >
            <option value="">All authors</option>
            {authors.map((author) => (
              <option key={author} value={author}>
                {author}
              </option>
            ))}
          </select>
        </div>
      </div>
      <BotsList
        approved={filterApproved}
        testingOnly={filterTesting}
        filteredPokemon={filteredPokemon}
        filteredAuthor={filteredAuthor}
        onBotsLoaded={(bots) =>
          setAuthors([...new Set(bots.map((b) => b.author))].sort())
        }
      />
    </div>
  )
}

function BotsList(props: {
  approved?: boolean
  testingOnly: boolean
  filteredPokemon: Pkm | ""
  filteredAuthor: string
  onBotsLoaded: (bots: IBotLight[]) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [bots, setBots] = useState<IBotLight[] | null>(null)
  const [sortColumn, setSortColumn] = useState<string>("")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  useEffect(() => {
    authenticateUser()
    fetch(
      `/bots?${props.filteredPokemon ? `pkm=${props.filteredPokemon}` : ""}&t=${Date.now()}`
    )
      .then((res) => res.json())
      .then((data) => {
        setBots(data)
        props.onBotsLoaded(data)
      })
  }, [props.filteredPokemon])

  async function deleteBot(bot: IBotLight) {
    if (
      !confirm(
        `Are you sure you want to delete bot ${bot.name} of ${bot.author} ?`
      )
    )
      return
    const token = await firebase.auth().currentUser?.getIdToken()
    const res = await fetch(`/bots/${bot.id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
    if (res.ok) {
      setBots((bots) => bots?.filter((b) => b.id !== bot.id) ?? [])
    } else alert(res.statusText)
  }

  async function approveBot(botId: string, approved: boolean) {
    const token = await firebase.auth().currentUser?.getIdToken()
    const res = await fetch(`/bots/${botId}/approve`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ approved })
    })
    if (res.ok) {
      setBots(
        (bots) =>
          bots?.map((bot) => (bot.id === botId ? { ...bot, approved } : bot)) ??
          []
      )
    } else alert(res.statusText)
  }

  async function setBotTesting(botId: string, testing: boolean) {
    const token = await firebase.auth().currentUser?.getIdToken()
    const res = await fetch(`/bots/${botId}/testing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ testing })
    })
    if (res.ok) {
      setBots(
        (bots) =>
          bots?.map((bot) => (bot.id === botId ? { ...bot, testing } : bot)) ??
          []
      )
    } else alert(await res.text())
  }

  async function updateBotElo(botId: string, elo: number) {
    const token = await firebase.auth().currentUser?.getIdToken()
    const res = await fetch(`/bots/${botId}/elo`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ elo })
    })
    if (res.ok) {
      setBots(
        (bots) =>
          bots?.map((bot) => (bot.id === botId ? { ...bot, elo } : bot)) ?? []
      )
    } else alert(await res.text())
  }

  function handleSort(column: string) {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("asc")
    }
  }

  const filteredBots = useMemo(() => {
    if (!bots) return []
    return bots
      .filter(
        (b) => props.approved === undefined || b.approved === props.approved
      )
      .filter((b) => !props.testingOnly || b.testing === true)
      .filter((b) => !props.filteredAuthor || b.author === props.filteredAuthor)
      .sort((a, b) => {
        if (!sortColumn) return 0
        let aValue = a[sortColumn as keyof IBotLight]
        let bValue = b[sortColumn as keyof IBotLight]
        // Special handling for name (translated), elo (number), and avatar (string)
        if (sortColumn === "name") {
          aValue = t(`pkm.${a.name}`)
          bValue = t(`pkm.${b.name}`)
        }
        if (sortColumn === "elo") {
          aValue = Number(a.elo)
          bValue = Number(b.elo)
        }
        if (aValue === undefined || bValue === undefined) return 0
        if (typeof aValue === "string" && typeof bValue === "string") {
          const cmp = aValue.localeCompare(bValue)
          return sortDirection === "asc" ? cmp : -cmp
        }
        if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
        if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
        return 0
      })
  }, [
    bots,
    props.approved,
    props.testingOnly,
    props.filteredAuthor,
    sortColumn,
    sortDirection
  ])

  return (
    <main id="bots-list" className="my-container">
      {bots === null ? (
        <p>Loading...</p>
      ) : (
        <>
          <div className="bots-table-header">
            <span
              onClick={() => handleSort("avatar")}
              style={{ cursor: "pointer" }}
            >
              Avatar{" "}
              {sortColumn === "avatar"
                ? sortDirection === "asc"
                  ? "▲"
                  : "▼"
                : ""}
            </span>
            <span
              onClick={() => handleSort("name")}
              style={{ cursor: "pointer" }}
            >
              Name{" "}
              {sortColumn === "name"
                ? sortDirection === "asc"
                  ? "▲"
                  : "▼"
                : ""}
            </span>
            <span
              onClick={() => handleSort("author")}
              style={{ cursor: "pointer" }}
            >
              Author{" "}
              {sortColumn === "author"
                ? sortDirection === "asc"
                  ? "▲"
                  : "▼"
                : ""}
            </span>
            <span
              onClick={() => handleSort("elo")}
              style={{ cursor: "pointer" }}
            >
              {t("strength")}{" "}
              {sortColumn === "elo"
                ? sortDirection === "asc"
                  ? "▲"
                  : "▼"
                : ""}
            </span>
            <span
              onClick={() => handleSort("id")}
              style={{ cursor: "pointer" }}
            >
              UID{" "}
              {sortColumn === "id" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
            </span>
            <span
              onClick={() => handleSort("approved")}
              style={{ cursor: "pointer" }}
            >
              Approved{" "}
              {sortColumn === "approved"
                ? sortDirection === "asc"
                  ? "▲"
                  : "▼"
                : ""}
            </span>
            <span>Actions</span>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <AutoSizer
              renderProp={({ height, width }) => {
                if (height === undefined || width === undefined) return null
                return (
                  <List<BotRowData>
                    style={{ height, width }}
                    rowCount={filteredBots.length}
                    rowHeight={ROW_HEIGHT}
                    rowComponent={BotRow}
                    rowProps={{
                      filteredBots,
                      navigate,
                      onApprove: approveBot,
                      onTestingChange: setBotTesting,
                      onDelete: deleteBot,
                      onEloChange: updateBotElo
                    }}
                  />
                )
              }}
            />
          </div>
        </>
      )}
    </main>
  )
}

type BotRowData = {
  filteredBots: IBotLight[]
  navigate: (path: string) => void
  onApprove: (botId: string, approved: boolean) => Promise<void>
  onTestingChange: (botId: string, testing: boolean) => Promise<void>
  onDelete: (bot: IBotLight) => Promise<void>
  onEloChange: (botId: string, elo: number) => Promise<void>
}

function BotRow({
  index,
  style,
  filteredBots,
  navigate,
  onApprove,
  onTestingChange,
  onDelete,
  onEloChange
}: {
  ariaAttributes: object
  index: number
  style: React.CSSProperties
} & BotRowData): React.ReactElement | null {
  const { t } = useTranslation()
  const b = filteredBots[index]
  return (
    <div
      className={cc("bots-table-row", { even: index % 2 === 0 })}
      style={style}
    >
      <span>
        <PokemonPortrait avatar={b.avatar} />
      </span>
      <span>{t(`pkm.${b.name}`)}</span>
      <span>{b.author}</span>
      <span>
        <input
          key={`${b.id}-${b.elo}`}
          type="number"
          style={{ width: "80px" }}
          defaultValue={b.elo}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
          }}
          onBlur={(e) => {
            const input = e.currentTarget
            const elo = Number(input.value)
            const isValid =
              input.value !== "" &&
              Number.isInteger(elo) &&
              elo >= 0 &&
              elo <= 5000
            if (!isValid) input.value = String(b.elo)
            else if (elo !== b.elo) onEloChange(b.id, elo)
          }}
        />
      </span>
      <span style={{ color: "#999", fontSize: "80%" }}>{b.id}</span>
      <span>
        {b.approved ? (
          <span style={{ color: "var(--color-fg-positive)" }}>{t("yes")}</span>
        ) : (
          <span style={{ color: "var(--color-fg-negative)" }}>{t("no")}</span>
        )}
      </span>
      <span>
        <button
          onClick={() => navigate(`/bot-builder?bot=${b.id}`)}
          className="bubbly blue"
          style={{ fontSize: "80%" }}
        >
          {t("edit")}
        </button>
        <button
          onClick={() => onApprove(b.id, !b.approved)}
          className={cc("bubbly", b.approved ? "orange" : "green")}
          style={{ fontSize: "80%" }}
        >
          {b.approved ? t("disapprove") : t("approve")}
        </button>
        <button
          onClick={() => onTestingChange(b.id, !b.testing)}
          className={cc("bubbly", { blue: b.testing === true })}
          style={{ fontSize: "80%" }}
          title={t("testing_bot")}
        >
          {t("bot_difficulty_short.TESTING")}
        </button>
        <button
          onClick={() => onDelete(b)}
          className="bubbly red"
          style={{ fontSize: "80%" }}
        >
          {t("delete")}
        </button>
      </span>
    </div>
  )
}
