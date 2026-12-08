import { Fragment, type ReactNode, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { Blessings } from "../../../../../config/game/blessings"
import {
  FatedRitual,
  type GhostIncantation,
  getHexingStrength,
  getRitualStrength,
  GHOST_INCANTATION_SLOTS,
  IncantationKind
} from "../../../../../config/game/ghost-incantations"
import { Blessing } from "../../../../../types/enum/Blessing"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import {
  describeFatedRitualSummary,
  describeHexingSummaryParts,
  describeIncantationLines,
  describeIncantationOption,
  describeIncantationSentence,
  getIncantationIcon
} from "./ghost-incantation-text"
import "./game-incantation-choice.css"

const FATED_GHOST_LEVEL =
  GHOST_INCANTATION_SLOTS.find((slot) => slot.kind === IncantationKind.FATED)
    ?.ghostLevel ?? 0

const HEXING_NUMERALS = ["I", "II"]

function getEverySelection(columns: string[][]) {
  return columns.reduce<string[][]>(
    (selections, options) =>
      selections.flatMap((selection) =>
        options.map((option) => [...selection, option])
      ),
    [[]]
  )
}

// every version is laid out in the same cell and only the shown one is
// visible, so the box keeps the size of its longest version
function StableText({
  shown,
  reserved
}: {
  shown: ReactNode
  reserved: ReactNode[]
}) {
  if (reserved.length === 0) return <span>{shown}</span>
  return (
    <span className="game-incantation-stable-text">
      <span>{shown}</span>
      {reserved.map((version, index) => (
        <span
          key={index}
          className="game-incantation-reserved-text"
          aria-hidden="true"
        >
          {version}
        </span>
      ))}
    </span>
  )
}

export function IncantationPicker({
  kind,
  columns,
  strength,
  context,
  writtenIncantations,
  selected,
  onSelect,
  reserveSpaceForEveryChoice = false,
  hasPeekaboo = false,
  children
}: {
  kind: IncantationKind
  columns: string[][]
  strength: number
  context: string
  writtenIncantations: GhostIncantation[]
  selected: (string | null)[]
  onSelect: (column: number, option: string) => void
  reserveSpaceForEveryChoice?: boolean
  hasPeekaboo?: boolean
  children?: ReactNode
}) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const writtenHexings = writtenIncantations.filter(
    (written) => written.kind === IncantationKind.HEXING
  )
  const writtenRitual = writtenIncantations.find(
    (written) => written.kind === IncantationKind.RITUAL
  )
  const cause = selected[0]
  const tierParams = {
    ap: 0,
    luck: 0,
    stars: strength + 1,
    showAbilityTiers: true
  }
  const isSequence = kind !== IncantationKind.FATED

  const renderPeekabooIcon = (option: string | null) =>
    hasPeekaboo &&
    option === FatedRitual.SPAWN_GHOST && (
      <img
        className="game-incantation-wish-icon"
        src={`/assets/blessings/${Blessings[Blessing.VANISHING_ACT].icon}.svg`}
        alt={t(`blessing.${Blessing.VANISHING_ACT}.name`)}
        title={t(`blessing.${Blessing.VANISHING_ACT}.name`)}
      />
    )

  const renderOption = (
    column: number,
    option: string,
    optionCause: string | null
  ) =>
    addIconsToDescription(
      describeIncantationOption(t, kind, column, option, optionCause, context),
      tierParams
    )

  const renderSentence = (selection: (string | null)[]) =>
    describeIncantationLines(t, kind, selection, context).map(
      (line, index) => (
        <span key={index} className="game-incantation-sentence-line">
          {addIconsToDescription(line, tierParams)}
        </span>
      )
    )

  const ritualTierParams = {
    ...tierParams,
    stars: getRitualStrength(FATED_GHOST_LEVEL) + 1
  }

  const renderEmpoweredLine = (
    key: number,
    lineKind: IncantationKind,
    label: string,
    text: ReactNode,
    fatedPart: ReactNode | null,
    wishIcon?: ReactNode
  ) => (
    <span key={key} className="game-incantation-empowered-line">
      <span
        className={`game-incantation-empowered-label ${lineKind.toLowerCase()}`}
      >
        <img src={getIncantationIcon(lineKind)} alt="" aria-hidden="true" />
        {label}
      </span>
      <span>
        {text}
        {fatedPart && (
          <span className="game-incantation-empowered-bonus">
            <img
              src={getIncantationIcon(IncantationKind.FATED)}
              alt=""
              aria-hidden="true"
            />
            {fatedPart}
            {wishIcon}
          </span>
        )}
      </span>
    </span>
  )

  const renderEmpoweredLines = (selection: (string | null)[]) => {
    const ritualFatedPart = writtenRitual
      ? describeFatedRitualSummary(t, selection[1], writtenRitual.cause)
      : ""
    return (
      <span className="game-incantation-empowered-lines">
        {writtenHexings.map((hexing, index) => {
          const { summary, fatedPart } = describeHexingSummaryParts(
            t,
            hexing,
            getHexingStrength(FATED_GHOST_LEVEL),
            selection[0]
          )
          return renderEmpoweredLine(
            index,
            IncantationKind.HEXING,
            t("ghost_incantations.empowered_hexing", {
              index: HEXING_NUMERALS[index]
            }),
            addIconsToDescription(summary),
            fatedPart ? addIconsToDescription(fatedPart) : null
          )
        })}
        {writtenRitual &&
          renderEmpoweredLine(
            writtenHexings.length,
            IncantationKind.RITUAL,
            t("ghost_incantations.empowered_ritual"),
            addIconsToDescription(
              describeIncantationSentence(
                t,
                IncantationKind.RITUAL,
                [
                  writtenRitual.cause,
                  writtenRitual.effect,
                  writtenRitual.bonus
                ],
                "",
                selection[1] === FatedRitual.DOUBLE_REWARDS ? 2 : 1
              ),
              ritualTierParams
            ),
            ritualFatedPart
              ? addIconsToDescription(ritualFatedPart, ritualTierParams)
              : null,
            renderPeekabooIcon(selection[1])
          )}
      </span>
    )
  }

  const renderResult: (selection: (string | null)[]) => ReactNode = isSequence
    ? renderSentence
    : renderEmpoweredLines

  const hasResult = isSequence || writtenIncantations.length > 0

  const reservedResults = useMemo(
    () =>
      reserveSpaceForEveryChoice && hasResult
        ? getEverySelection(columns).map(renderResult)
        : [],
    [
      reserveSpaceForEveryChoice,
      hasResult,
      columns,
      context,
      strength,
      writtenIncantations,
      t
    ]
  )

  const reservedFor = <T,>(options: T[], render: (option: T) => ReactNode) =>
    reserveSpaceForEveryChoice ? options.map(render) : []

  return (
    <div className={`game-incantation-body ${kind.toLowerCase()}`}>
      <div className="game-incantation-panels">
        {columns.map((options, column) => (
          <Fragment key={column}>
            {column > 0 && (
              <span
                className={
                  isSequence
                    ? "game-incantation-chevron"
                    : "game-incantation-gap"
                }
              />
            )}
            <section className="game-incantation-panel">
              <h3>
                {addIconsToDescription(
                  t(`ghost_incantations.${kind}.columns.${column}`)
                )}
              </h3>
              <div className="game-incantation-options">
                {options.map((option) => (
                  <button
                    key={option}
                    className={cc("game-incantation-option", {
                      selected: selected[column] === option
                    })}
                    onClick={() => onSelect(column, option)}
                  >
                    <StableText
                      shown={renderOption(column, option, cause)}
                      reserved={
                        isSequence && column > 0
                          ? reservedFor(columns[0], (optionCause) =>
                              renderOption(column, option, optionCause)
                            )
                          : []
                      }
                    />
                    {renderPeekabooIcon(option)}
                  </button>
                ))}
              </div>
            </section>
          </Fragment>
        ))}
      </div>
      {hasResult && (
        <section className="game-incantation-result">
          <h3 className="game-incantation-result-title">
            <img src={getIncantationIcon(kind)} alt="" aria-hidden="true" />
            {t(`ghost_incantations.${kind}.title`)}
          </h3>
          <p className="game-incantation-sentence">
            <StableText
              shown={renderResult(selected)}
              reserved={reservedResults}
            />
          </p>
        </section>
      )}
      {children}
    </div>
  )
}
