import { type ReactNode, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  FatedHexing,
  FatedRitual,
  GHOST_INCANTATION_SLOTS,
  type GhostIncantation,
  getHexingStrength,
  getRitualStrength,
  HexingEffect,
  HexingStatus,
  HexingTarget,
  INCANTATION_COLUMNS,
  IncantationKind,
  RitualEffect,
  RitualTrigger
} from "../../../../../config/game/ghost-incantations"
import {
  RarityColor,
  RarityProbabilityPerLevel
} from "../../../../../config/game/shop"
import { Rarity } from "../../../../../types/enum/Game"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import {
  getIncantationIcon,
  type Translate
} from "../game/ghost-incantation-text"
import { IncantationPicker } from "../game/incantation-picker"
import "./wiki-ghost-incantations.css"

type Selection = (string | null)[]

const RANK_NUMERALS = ["I", "II", "III"]

const NO_WRITTEN_INCANTATIONS: GhostIncantation[] = []

const GHOST_SLOT_LEVELS = GHOST_INCANTATION_SLOTS.map((slot) => slot.ghostLevel)

const HEXING_RANK_COUNT = new Set(GHOST_SLOT_LEVELS.map(getHexingStrength)).size

const RITUAL_LEVELS = GHOST_SLOT_LEVELS.slice(
  GHOST_INCANTATION_SLOTS.findIndex(
    (slot) => slot.kind === IncantationKind.RITUAL
  )
)

const RITUAL_RANK_COUNT = RITUAL_LEVELS.length

const HEXING_EXAMPLE: Selection = [
  HexingTarget.HIGHEST_AP,
  HexingEffect.STAT,
  HexingStatus.FLINCH
]

const RITUAL_EXAMPLE: Selection = [
  RitualTrigger.ENEMY_KOD,
  RitualEffect.GHOST_SPEED
]

const FATED_EXAMPLE: Selection = [FatedHexing.REAP, FatedRitual.ECHO]

const SHOP_RARITIES = [
  Rarity.COMMON,
  Rarity.UNCOMMON,
  Rarity.RARE,
  Rarity.EPIC,
  Rarity.ULTRA
]

const SHOP_LEVELS = Object.keys(RarityProbabilityPerLevel).map(Number)

function replaceSelection(
  selection: Selection,
  column: number,
  option: string
) {
  return selection.map((value, index) => (index === column ? option : value))
}

function toWrittenIncantations(
  kind: IncantationKind,
  selection: Selection
): GhostIncantation[] {
  if (selection.some((option) => option === null)) return []
  const [cause, effect, bonus = ""] = selection as string[]
  return [{ kind, cause, effect, bonus }]
}

const SECOND_HEXING_EXAMPLE: Selection = [
  HexingTarget.HIGHEST_ATK,
  HexingEffect.MAX_PP,
  HexingStatus.PARALYSIS
]

function KindHeading({
  kind,
  title
}: {
  kind: IncantationKind
  title: string
}) {
  return (
    <h3 className="wiki-ghost-kind-heading">
      <img src={getIncantationIcon(kind)} alt="" aria-hidden="true" />
      {title}
    </h3>
  )
}

function WikiNotes({
  t,
  notes,
  children
}: {
  t: Translate
  notes: string[]
  children?: ReactNode
}) {
  return (
    <details className="wiki-ghost-notes">
      <summary>
        {t("wiki.ghost.notes")}
        <span className="wiki-ghost-chevron" />
      </summary>
      {notes.map((note, index) => (
        <p key={index} className="wiki-ghost-example">
          {addIconsToDescription(note)}
        </p>
      ))}
      {children}
    </details>
  )
}

function SpiritCallingOddsTable({ t }: { t: Translate }) {
  return (
    <div className="wiki-ghost-table-wrap">
      <table className="wiki-ghost-spirit-odds">
        <thead>
          <tr>
            <th>{t("level")}</th>
            {SHOP_RARITIES.map((rarity) => (
              <th key={rarity} style={{ color: RarityColor[rarity] }}>
                {t(`rarity.${rarity}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SHOP_LEVELS.map((level) => (
            <tr key={level}>
              <th scope="row">{level}</th>
              {RarityProbabilityPerLevel[level].map((odds, index) => (
                <td key={SHOP_RARITIES[index]}>
                  {odds > 0
                    ? `${Math.round(odds * 100)}%`
                    : t("wiki.ghost.none")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function WikiIncantationPicker({
  t,
  kind,
  tierCount,
  selection,
  onSelectionChange,
  writtenIncantations = NO_WRITTEN_INCANTATIONS,
  context = ""
}: {
  t: Translate
  kind: IncantationKind
  tierCount: number
  selection: Selection
  onSelectionChange: (selection: Selection) => void
  writtenIncantations?: GhostIncantation[]
  context?: string
}) {
  const [strength, setStrength] = useState(0)
  return (
    <div className="wiki-ghost-picker">
      {tierCount > 1 && (
        <div className="wiki-ghost-tier-toggle">
          {Array.from({ length: tierCount }, (_, tier) => (
            <button
              key={tier}
              className={cc("bubbly", { blue: tier === strength })}
              onClick={() => setStrength(tier)}
            >
              {RANK_NUMERALS[tier]}
            </button>
          ))}
        </div>
      )}
      <IncantationPicker
        kind={kind}
        columns={INCANTATION_COLUMNS[kind]}
        strength={strength}
        context={context}
        writtenIncantations={writtenIncantations}
        selected={selection}
        onSelect={(column, option) =>
          onSelectionChange(replaceSelection(selection, column, option))
        }
        reserveSpaceForEveryChoice
      />
    </div>
  )
}

export function WikiGhostIncantations() {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const [hexingSelection, setHexingSelection] = useState(HEXING_EXAMPLE)
  const [ritualSelection, setRitualSelection] = useState(RITUAL_EXAMPLE)
  const [fatedSelection, setFatedSelection] = useState(FATED_EXAMPLE)
  const fatedWrittenIncantations = useMemo(
    () => [
      ...toWrittenIncantations(IncantationKind.HEXING, hexingSelection),
      ...toWrittenIncantations(IncantationKind.HEXING, SECOND_HEXING_EXAMPLE),
      ...toWrittenIncantations(IncantationKind.RITUAL, ritualSelection)
    ],
    [hexingSelection, ritualSelection]
  )

  return (
    <section id="wiki-ghost-incantations">
      <div className="my-box wiki-ghost-card">
        <h2>{t("wiki.ghost.title")}</h2>
        <p className="wiki-ghost-intro">
          {addIconsToDescription(t("wiki.ghost.intro"))}
        </p>
        <div className="wiki-ghost-table-wrap">
          <table className="wiki-ghost-unlocks">
            <thead>
              <tr>
                <th>
                  <span className="wiki-ghost-header-icon">
                    <img
                      src="assets/types/GHOST.svg"
                      alt=""
                      aria-hidden="true"
                    />
                    {t("synergy.GHOST")}
                  </span>
                </th>
                <th>{t("wiki.ghost.writes")}</th>
                <th>
                  <span className="wiki-ghost-header-icon">
                    <img
                      src={getIncantationIcon(IncantationKind.HEXING)}
                      alt=""
                      aria-hidden="true"
                    />
                    {t("wiki.ghost.hexing_tier")}
                  </span>
                </th>
                <th>
                  <span className="wiki-ghost-header-icon">
                    <img
                      src={getIncantationIcon(IncantationKind.RITUAL)}
                      alt=""
                      aria-hidden="true"
                    />
                    {t("wiki.ghost.ritual_tier")}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {GHOST_INCANTATION_SLOTS.map((slot, index) => (
                <tr key={slot.ghostLevel}>
                  <th scope="row">
                    ({slot.ghostLevel})
                  </th>
                  <td>
                    {addIconsToDescription(t(`wiki.ghost.slot.${index}`))}
                  </td>
                  <td>
                    {RANK_NUMERALS[getHexingStrength(slot.ghostLevel)]}
                  </td>
                  <td>
                    {RITUAL_LEVELS.includes(slot.ghostLevel)
                      ? RANK_NUMERALS[getRitualStrength(slot.ghostLevel)]
                      : t("wiki.ghost.none")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="wiki-ghost-step">
          <h4>{addIconsToDescription(t("wiki.ghost.negative_luck_title"))}</h4>
          <p className="wiki-ghost-intro">
            {addIconsToDescription(t("wiki.ghost.negative_luck"))}
          </p>
        </section>
        <WikiNotes t={t} notes={[t("wiki.ghost.negative_luck_example")]} />
      </div>

      <div className="my-box wiki-ghost-card hexing">
        <KindHeading
          kind={IncantationKind.HEXING}
          title={t("wiki.ghost.hexing.title")}
        />
        <p className="wiki-ghost-intro">
          {addIconsToDescription(t("wiki.ghost.hexing.intro"))}
        </p>
        <WikiIncantationPicker
          t={t}
          kind={IncantationKind.HEXING}
          tierCount={HEXING_RANK_COUNT}
          selection={hexingSelection}
          onSelectionChange={setHexingSelection}
        />
        <WikiNotes
          t={t}
          notes={[
            t("wiki.ghost.hexing.timing_note"),
            t("wiki.ghost.hexing.crit_chance_note")
          ]}
        />
      </div>

      <div className="my-box wiki-ghost-card ritual">
        <KindHeading
          kind={IncantationKind.RITUAL}
          title={t("wiki.ghost.ritual.title")}
        />
        <p className="wiki-ghost-intro">
          {addIconsToDescription(t("wiki.ghost.ritual.intro"))}
        </p>
        <WikiIncantationPicker
          t={t}
          kind={IncantationKind.RITUAL}
          tierCount={RITUAL_RANK_COUNT}
          selection={ritualSelection}
          onSelectionChange={setRitualSelection}
        />
      </div>

      <div className="my-box wiki-ghost-card fated">
        <KindHeading
          kind={IncantationKind.FATED}
          title={t("wiki.ghost.fated.title")}
        />
        <p className="wiki-ghost-intro">
          {addIconsToDescription(t("wiki.ghost.fated.intro"))}
        </p>
        <WikiIncantationPicker
          t={t}
          kind={IncantationKind.FATED}
          tierCount={1}
          selection={fatedSelection}
          onSelectionChange={setFatedSelection}
          writtenIncantations={fatedWrittenIncantations}
          context={ritualSelection[0] ?? ""}
        />
        <WikiNotes
          t={t}
          notes={[t("wiki.ghost.fated.spirit_calling_note")]}
        >
          <SpiritCallingOddsTable t={t} />
        </WikiNotes>
      </div>
    </section>
  )
}
