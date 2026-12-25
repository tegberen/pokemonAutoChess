import type Phaser from "phaser"
import { useState } from "react"
import ReactDOM from "react-dom"
import { useTranslation } from "react-i18next"
import { RarityColor } from "../../../../../config"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import {
  type Blessing,
  getMegaForms,
  getMegaQuestTextKey,
  getOwnedMegaForms,
  hasOneStonePerGoal,
  MEGA_WISHES,
  type MegaForm,
  type MegaWish
} from "../../../../../types/enum/Blessing"
import { Passive } from "../../../../../types/enum/Passive"
import { schemaValues } from "../../../../../utils/schemas"
import { useAppSelector } from "../../../hooks"
import { getGameScene } from "../../game"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { getCachedPortrait } from "../game/game-pokemon-portrait"
import { GameTooltipBar } from "../game/game-tooltip-bar"
import { Tooltip } from "../tooltip/tooltip"

const NO_BLESSINGS: Blessing[] = []

export function MegaSynergy() {
  const { t } = useTranslation()
  const [isHovered, setIsHovered] = useState(false)
  const playerId = useAppSelector((state) => state.game.playerIdSpectated)
  const blessings = useAppSelector(
    (state) => state.game.blessingsByPlayerId[playerId] ?? NO_BLESSINGS
  )

  const megaBlessings = blessings.filter((blessing) => MEGA_WISHES[blessing])
  if (megaBlessings.length === 0) return null

  const megaForms = getOwnedMegaForms(megaBlessings)

  const forEachMegaSprite = (
    callback: (
      scene: NonNullable<ReturnType<typeof getGameScene>>,
      sprite: Phaser.GameObjects.Sprite
    ) => void
  ) => {
    const scene = getGameScene()
    const board = scene?.room?.state.players.get(playerId)?.board
    if (!scene || !board) return
    for (const pokemon of schemaValues(board)) {
      const canBeMega = megaForms.some(
        ({ base, mega }) => pokemon.name === base || pokemon.name === mega
      )
      const sprite = scene.board?.pokemons.get(pokemon.id)?.sprite
      if (canBeMega && sprite) callback(scene, sprite)
    }
  }

  return (
    <>
      <div
        className="synergy-row mega active"
        data-tooltip-id="detail-mega"
        onMouseEnter={() => {
          forEachMegaSprite((scene, sprite) => scene.setHovered(sprite, 4))
          setIsHovered(true)
        }}
        onMouseLeave={() => {
          forEachMegaSprite((scene, sprite) => scene.clearHovered(sprite))
          setIsHovered(false)
        }}
      >
        <img src="assets/types/MEGA.svg" alt="" className="synergy-icon" />
        <div className="synergy-row-info">
          <p className="synergy-row-name">{t("mega.title")}</p>
        </div>
      </div>
      {ReactDOM.createPortal(
        <Tooltip
          id="detail-mega"
          hidden={!isHovered}
          className="custom-theme-tooltip"
          place="right-start"
          delayShow={100}
          delayHide={0}
        >
          {isHovered && (
            <MegaSynergyDetail playerId={playerId} blessings={megaBlessings} />
          )}
        </Tooltip>,
        document.body
      )}
    </>
  )
}

function MegaSynergyDetail(props: { playerId: string; blessings: Blessing[] }) {
  const { t } = useTranslation()
  const player = getGameScene()?.room?.state.players.get(props.playerId)
  const boardPokemons = player
    ? schemaValues(player.board).map(({ name }) => name)
    : []

  return (
    <div className="mega-detail">
      <div className="mega-detail-title">
        <img src="assets/types/MEGA.svg" alt="" width={40} height={40} />
        <h3>{t("mega.title")}</h3>
      </div>
      <p>{addIconsToDescription(t("mega.description"))}</p>
      {props.blessings.flatMap((blessing) => {
        const megaWish = MEGA_WISHES[blessing]!
        const megaForms = getMegaForms(megaWish)
        const chosenMegaForms = megaForms.filter(
          ({ mega }) =>
            hasOneStonePerGoal(megaWish) && boardPokemons.includes(mega)
        )
        const shownMegaForms =
          chosenMegaForms.length > 0 ? chosenMegaForms : megaForms
        return shownMegaForms.map((megaForm) => (
          <MegaDetail
            key={megaForm.mega}
            playerId={props.playerId}
            megaWish={megaWish}
            megaForm={megaForm}
          />
        ))
      })}
    </div>
  )
}

function MegaDetail(props: {
  playerId: string
  megaWish: MegaWish
  megaForm: MegaForm
}) {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const questProgress = useAppSelector(
    (state) => state.game.blessingQuestProgressByPlayerId[props.playerId]
  )
  const { base, mega, stone } = props.megaForm
  const questGoals = props.megaWish.questGoals.filter(
    (goal) => !goal.stone || goal.stone === stone
  )
  const { passive, index, rarity } = getPokemonData(mega)
  const player = getGameScene()?.room?.state.players.get(props.playerId)
  const isUnlocked =
    player !== undefined &&
    schemaValues(player.board).some(({ name }) => name === mega)
  const hasStone = player?.items.includes(stone) === true

  return (
    <div className={cc("mega-detail-box", { locked: !isUnlocked })}>
      <div className="mega-detail-name">
        <div
          className="pokemon-portrait"
          style={{ border: `3px solid ${RarityColor[rarity]}` }}
        >
          <img
            src={getCachedPortrait(index, player?.pokemonCustoms)}
            alt=""
            width={40}
            height={40}
          />
        </div>
        <h4>
          {isUnlocked
            ? t(`pkm.${mega}`)
            : t("mega.quest_title", { pokemon: t(`pkm.${mega}`) })}
        </h4>
      </div>
      {!isUnlocked && hasStone && (
        <p>
          {addIconsToDescription(
            t("mega.drop_stone", { stone, pokemon: t(`pkm.${base}`) })
          )}
        </p>
      )}
      {!isUnlocked && !hasStone && (
        <>
          <p>
            {addIconsToDescription(
              t(getMegaQuestTextKey(props.megaWish, props.megaForm))
            )}
          </p>
          <div className="mega-detail-quest-bars">
            {questGoals.map(({ progressKey, target, tracksBest }) => (
              <GameTooltipBar
                key={progressKey}
                type="XP"
                label={
                  tracksBest
                    ? t("prismatic_quests.best")
                    : questGoals.length > 1
                      ? t(`mega.goal.${progressKey}`)
                      : undefined
                }
                value={Math.floor(questProgress?.[progressKey] ?? 0)}
                maxValue={target}
              />
            ))}
          </div>
        </>
      )}
      {passive !== Passive.NONE && (
        <p className="mega-detail-passive">
          <strong className="mega-detail-passive-label">
            <img src="assets/ui/mega.png" alt="" />
            {t("mega.passive_label")}
          </strong>
          {addIconsToDescription(t(`passive_description.${passive}`))}
        </p>
      )}
    </div>
  )
}
