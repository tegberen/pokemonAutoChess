import { Fragment } from "react"
import { Trans, useTranslation } from "react-i18next"
import { RarityColor, SYNERGY_COLORS } from "../../../../../config"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import type { IPokemon } from "../../../../../types"
import { type Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { Synergy } from "../../../../../types/enum/Synergy"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { getTideGuardianCountedSynergies } from "../../../../../utils/board"
import { addIconsToDescription } from "../../utils/descriptions"
import "./tide-wave-name.css"

export { getTideGuardianCountedSynergies }

// Steel and Artificial are both near white in SYNERGY_COLORS
export const WAVE_PREFIX_COLORS: Record<Synergy, string> = {
  ...SYNERGY_COLORS,
  [Synergy.STEEL]: "#8FA9C0"
}

export type TideGuardianCandidate = Pick<IPokemon, "types" | "passive">

// a {PKM} marker in a wave effect, like {SEISMITOAD}, shows that Pokémon's
// framed portrait
export function TideWaveEffect({ synergy }: { synergy: Synergy }) {
  const { t } = useTranslation()
  const text: string = t(`tide_guardian.effect.${synergy}`)
  return (
    <>
      {text.split(/\{([A-Z_]+)\}/).map((part, i) => {
        if (i % 2 === 0) {
          return <Fragment key={i}>{addIconsToDescription(part)}</Fragment>
        }
        const pkm = part as Pkm
        const rarityColor = RarityColor[getPokemonData(pkm).rarity]
        return (
          <img
            key={i}
            className="tide-wave-portrait"
            src={getPortraitSrc(PkmIndex[pkm])}
            alt={t(`pkm.${pkm}`)}
            title={t(`pkm.${pkm}`)}
            width={24}
            height={24}
            style={{ borderColor: rarityColor }}
          />
        )
      })}
    </>
  )
}

export function TideWaveName({
  guardian
}: {
  guardian: TideGuardianCandidate | undefined
}) {
  return (
    <WaveNameFromSynergies
      waveSynergies={getTideGuardianCountedSynergies(guardian)}
    />
  )
}

export function WaveNameFromSynergies({
  waveSynergies
}: {
  waveSynergies: Synergy[]
}) {
  const { t } = useTranslation()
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
