import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  decodeGhostIncantation,
  IncantationKind
} from "../../../../../config/game/ghost-incantations"
import type { PlayerChoice } from "../../../../../models/colyseus-models/player-choice"
import { Blessing } from "../../../../../types/enum/Blessing"
import { useAppSelector } from "../../../hooks"
import { writeIncantation } from "../../../network"
import { playSound, SOUNDS } from "../../utils/audio"
import { getIncantationIcon } from "./ghost-incantation-text"
import { IncantationPicker } from "./incantation-picker"
import "./game-incantation-choice.css"

export function GameIncantationChoice({
  choice,
  pendingChoices
}: {
  choice: PlayerChoice
  pendingChoices: number
}) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const kind = choice.incantationKind as IncantationKind
  const columns = [
    [...choice.incantationCauses],
    [...choice.incantationEffects],
    [...choice.incantationBonuses]
  ].filter((options) => options.length > 0)
  const writtenIncantations = useAppSelector(
    (state) => state.game.ghostIncantationsByPlayerId[state.network.uid] ?? []
  )
  const hasPeekaboo = useAppSelector(
    (state) =>
      state.game.blessingsByPlayerId[state.network.uid]?.includes(
        Blessing.VANISHING_ACT
      ) ?? false
  )
  const [selected, setSelected] = useState<(string | null)[]>(
    columns.map(() => null)
  )

  const select = (column: number, option: string) =>
    setSelected((current) =>
      current.map((value, index) => (index === column ? option : value))
    )

  const isComplete = selected.every((option) => option !== null)

  return (
    <div className="game-incantation-choice">
      <header className="draggable-window-header">
        <span className="game-incantation-title">
          <img
            className="game-incantation-kind-icon"
            src={getIncantationIcon(kind)}
            alt=""
          />
          <h3 className="draggable-window-title">
            {t(`ghost_incantations.${kind}.title`)}
          </h3>
        </span>
        {pendingChoices > 0 && (
          <span className="game-incantation-pending">
            {t("player_choices.more_choices", { count: pendingChoices })}
          </span>
        )}
      </header>
      <IncantationPicker
        kind={kind}
        columns={columns}
        strength={choice.incantationStrength}
        context={choice.incantationContext}
        writtenIncantations={writtenIncantations.map(decodeGhostIncantation)}
        selected={selected}
        onSelect={select}
        hasPeekaboo={hasPeekaboo}
      >
        <button
          className="bubbly green game-incantation-write"
          disabled={!isComplete}
          onClick={() => {
            playSound(
              kind === IncantationKind.FATED
                ? SOUNDS.GHOST_CHOICE_FATED
                : kind === IncantationKind.RITUAL
                  ? SOUNDS.GHOST_CHOICE_RITUAL
                  : SOUNDS.GHOST_CHOICE_HEX
            )
            writeIncantation(
              choice.id,
              selected.map((option) => option ?? "")
            )
          }}
        >
          {t("ghost_incantations.write")}
        </button>
      </IncantationPicker>
    </div>
  )
}
