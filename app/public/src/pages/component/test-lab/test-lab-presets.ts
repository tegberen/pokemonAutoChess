import type { IChampionRunStage } from "../../../../../models/mongo-models/champion-run"
import type { Pkm } from "../../../../../types/enum/Pokemon"
import type { IDetailledPokemon } from "../../../../../types/models/bot-v2"
import type { TestLabSetup } from "../../../../../types/test-lab"

export type TestLabPreset =
  | { name: string; board: IDetailledPokemon[] }
  | { name: string; saved: IChampionRunStage }
  | { name: string; setup: TestLabSetup }

export function getPresetUnits(preset: TestLabPreset): Pkm[] {
  const units =
    "board" in preset
      ? preset.board
      : "saved" in preset
        ? preset.saved.board
        : preset.setup.you.board
  return units.filter(({ y }) => y > 0).map(({ name }) => name)
}
