import { Trans, useTranslation } from "react-i18next"
import { SYNERGY_COLORS } from "../../../../../config"
import type { IPokemon } from "../../../../../types"
import { Synergy } from "../../../../../types/enum/Synergy"

const TIDE_GUARDIAN_COUNTED_SYNERGIES = 3

// Steel and Artificial are both near white in SYNERGY_COLORS
export const WAVE_PREFIX_COLORS: Record<Synergy, string> = {
  ...SYNERGY_COLORS,
  [Synergy.STEEL]: "#8FA9C0"
}

export type TideGuardianCandidate = Pick<IPokemon, "types">

export type WaveSynergy = Exclude<Synergy, Synergy.FOSSIL>
export const hasWaveEffect = (synergy: Synergy): synergy is WaveSynergy =>
  synergy !== Synergy.FOSSIL

export function getTideGuardianCountedSynergies(
  guardian: TideGuardianCandidate | undefined
): Synergy[] {
  return guardian
    ? [...guardian.types.values()].slice(0, TIDE_GUARDIAN_COUNTED_SYNERGIES)
    : []
}

export function TideWaveName({
  guardian
}: {
  guardian: TideGuardianCandidate | undefined
}) {
  const { t } = useTranslation()
  const waveSynergies =
    getTideGuardianCountedSynergies(guardian).filter(hasWaveEffect)
  if (waveSynergies.length === 0) return <>{t("tide_guardian.title")}</>
  const coloredPrefixes = waveSynergies.map((synergy, i) => (
    <span key={synergy}>
      {i > 0 && " "}
      <span
        className="tide-wave-prefix"
        style={{ color: WAVE_PREFIX_COLORS[synergy] }}
      >
        {t(`tide_guardian.prefix.${synergy}`)}
      </span>
    </span>
  ))
  return (
    <Trans
      i18nKey="tide_guardian.wave_name"
      components={{ prefixes: <span>{coloredPrefixes}</span> }}
    />
  )
}
