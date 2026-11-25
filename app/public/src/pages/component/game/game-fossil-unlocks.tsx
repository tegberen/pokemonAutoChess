import { type CSSProperties, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { RarityColor } from "../../../../../config"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import {
  FossilUnlocks,
  type FossilUnlockDefinition
} from "../../../../../types/enum/FossilUnlock"
import { Synergy } from "../../../../../types/enum/Synergy"
import {
  selectConnectedPlayer,
  selectFossilUnlocks,
  useAppSelector
} from "../../../hooks"
import { FossilUnlockCondition } from "./fossil-unlock-condition"
import SynergyIcon from "../icons/synergy-icon"
import { Modal } from "../modal/modal"
import { GameFossilRestoration } from "./game-fossil-restoration"
import { getCachedPortrait } from "./game-pokemon-portrait"
import "./game-fossil-unlocks.css"

export function GameFossilUnlocksIcon() {
  const [show, setShow] = useState(false)
  const revealed = useAppSelector(selectFossilUnlocks).revealed

  if (!revealed) return null

  return (
    <>
      <button
        className="fossil-unlocks-button"
        onClick={() => setShow(true)}
        aria-label="Open Fossil Unlocks"
        title="Fossil Unlocks"
      >
        <span className="fossil-unlocks-button-label">Unlocks</span>
      </button>
      <FossilUnlocksModal show={show} onClose={() => setShow(false)} />
    </>
  )
}

function FossilUnlocksModal(props: { show: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const connectedPlayer = useAppSelector(selectConnectedPlayer)
  const unlockState = useAppSelector(selectFossilUnlocks)
  const blessings = useAppSelector(
    (state) => state.game.blessingsByPlayerId[connectedPlayer?.id ?? ""] ?? []
  )
  const progressOf = (unlock: FossilUnlockDefinition) =>
    unlockState.progress[unlock.pokemon] ?? 0
  const isUnlocked = (unlock: FossilUnlockDefinition) =>
    unlockState.unlocked.includes(unlock.pokemon)
  const visibleUnlocks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return FossilUnlocks.filter(
      (unlock) =>
        (!unlock.requiresBlessing ||
          blessings.includes(unlock.requiresBlessing)) &&
        `${t(`pkm.${unlock.pokemon}`)} ${t(`fossil_unlocks.conditions.${unlock.conditionKey}`)}`
          .toLowerCase()
          .includes(query)
    ).sort((a, b) => {
      const aUnlocked = isUnlocked(a)
      const bUnlocked = isUnlocked(b)

      if (aUnlocked !== bUnlocked) return aUnlocked ? 1 : -1
      if (!aUnlocked) {
        return progressOf(b) / b.target - progressOf(a) / a.target
      }
      return t(`pkm.${a.pokemon}`).localeCompare(t(`pkm.${b.pokemon}`))
    })
  }, [search, unlockState, blessings, t])

  return (
    <Modal
      show={props.show}
      onClose={props.onClose}
      className="fossil-unlocks-modal"
      header={
        <div className="fossil-unlocks-heading">
          <SynergyIcon type={Synergy.FOSSIL} size="2.75em" />
          <div>
            <h2>{t("fossil_unlocks.title")}</h2>
          </div>
        </div>
      }
    >
      <div className="fossil-unlocks-content">
        <GameFossilRestoration />
        <section className="fossil-unlocks-catalog">
          <div className="fossil-unlocks-toolbar">
            <label>
              <span aria-hidden="true">⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Pokémon or condition..."
                aria-label="Search Fossil Unlocks"
              />
            </label>
          </div>

          {visibleUnlocks.length > 0 ? (
            <div className="fossil-unlocks-grid">
              {visibleUnlocks.map((unlock) => {
                const cardPokemon = getPokemonData(unlock.pokemon)
                const progress = progressOf(unlock)
                const unlocked = isUnlocked(unlock)
                return (
                  <article
                    key={unlock.pokemon}
                    className={`fossil-unlock-card ${unlocked ? "is-unlocked" : ""}`}
                    style={
                      {
                        "--rarity-color": RarityColor[cardPokemon.rarity]
                      } as CSSProperties
                    }
                  >
                    <div
                      className="fossil-unlock-portrait"
                      style={{
                        backgroundImage: `url("${getCachedPortrait(cardPokemon.index, connectedPlayer?.pokemonCustoms)}")`
                      }}
                    >
                      <div className="fossil-unlock-portrait-footer">
                        <span className="fossil-unlock-state">
                          <span
                            className="fossil-unlock-state-icon"
                            aria-hidden="true"
                            style={{
                              maskImage: `url("/assets/icons/${unlocked ? "FOSSIL_OPEN_ICON" : "FOSSIL_CLOSE_ICON"}.svg")`
                            }}
                          />
                          {t(
                            unlocked
                              ? "fossil_unlocks.unlocked"
                              : "fossil_unlocks.locked"
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="fossil-unlock-details">
                      <div className="fossil-unlock-title-row">
                        <div>
                          <h3>{t(`pkm.${unlock.pokemon}`)}</h3>
                        </div>
                        <ul>
                          {Array.from(cardPokemon.types).map((type) => (
                            <li key={type}>
                              <SynergyIcon type={type} />
                            </li>
                          ))}
                        </ul>
                      </div>
                      <p className="fossil-unlock-condition">
                        <FossilUnlockCondition
                          conditionKey={unlock.conditionKey}
                        />
                      </p>
                      <div className="fossil-unlock-progress-label">
                        <strong>
                          {progress} / {unlock.target}
                        </strong>
                      </div>
                      <div className="fossil-unlock-progress">
                        <i
                          style={{
                            width: `${Math.min(100, (progress / unlock.target) * 100)}%`
                          }}
                        />
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="fossil-unlocks-empty">
              No discoveries match “{search}”.
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
