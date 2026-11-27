import { useTranslation } from "react-i18next"
import { Tooltip } from "../tooltip/tooltip"
import { RarityColor } from "../../../../../config"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import type { Pkm } from "../../../../../types/enum/Pokemon"
import { RulesWithAllPokemonsAvailable } from "../../../../../types/enum/SpecialGameRule"
import { selectConnectedPlayer, useAppSelector } from "../../../hooks"
import SynergyIcon from "../icons/synergy-icon"
import { getCachedPortrait } from "./game-pokemon-portrait"

export function GameAdditionalPokemonsIcon() {
  return (
    <div className="my-box" style={{ padding: "5px" }}>
      <img
        src="assets/ui/addpicks.png"
        style={{ width: "2em", height: "2em" }}
        data-tooltip-id={"game-additional-pokemons"}
      />
      <Tooltip
        id="game-additional-pokemons"
        float
        place="top"
        className="custom-theme-tooltip"
      >
        <GameAdditionalPokemons />
      </Tooltip>
    </div>
  )
}

function PokemonPortraitGrid({
  pokemons,
  compact = false
}: {
  pokemons: Pkm[]
  compact?: boolean
}) {
  const currentPlayer = useAppSelector(selectConnectedPlayer)
  return (
    <div className={compact ? "grid grid-compact" : "grid"}>
      {pokemons.map((p, index) => {
        const pokemon = getPokemonData(p)
        const rarityColor = RarityColor[pokemon.rarity]
        return (
          <div
            className="my-box clickable game-pokemon-portrait"
            key={"game-additional-pokemons-" + index}
            style={{
              backgroundColor: rarityColor,
              borderColor: rarityColor,
              backgroundImage: `url("${getCachedPortrait(pokemon.index, currentPlayer?.pokemonCustoms)}")`
            }}
          >
            <ul className="game-pokemon-portrait-types">
              {Array.from(pokemon.types.values()).map((type) => {
                return (
                  <li key={type}>
                    <SynergyIcon type={type} />
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

export function GameAdditionalPokemons() {
  const { t } = useTranslation()

  const specialGameRule = useAppSelector((state) => state.game.specialGameRule)
  const additionalPokemons = useAppSelector(
    (state) => state.game.additionalPokemons
  )
  const wishAdditionalPokemons = useAppSelector(
    (state) => state.game.wishAdditionalPokemons
  )
  const wonderPickAdditionalPokemons = useAppSelector(
    (state) => state.game.wonderPickAdditionalPokemons
  )
  const carouselPokemons = additionalPokemons.filter(
    (pokemon) =>
      !wishAdditionalPokemons.includes(pokemon) &&
      !wonderPickAdditionalPokemons.includes(pokemon)
  )

  if (
    specialGameRule != null &&
    RulesWithAllPokemonsAvailable.includes(specialGameRule)
  ) {
    return (
      <div className="game-additional-pokemons">
        <p>{t("all_additional_picks_available")}</p>
      </div>
    )
  } else if (!additionalPokemons || additionalPokemons.length === 0) {
    return (
      <div className="game-additional-pokemons">
        <p className="help">{t("additional_pokemon_hint")}</p>
      </div>
    )
  } else {
    return (
      <div className="game-additional-pokemons">
        {carouselPokemons.length > 0 && (
          <>
            <h2>{t("additional_picks")}</h2>
            <p className="help">{t("additional_pokemon_hint")}</p>
            <PokemonPortraitGrid pokemons={carouselPokemons} />
          </>
        )}
        {wishAdditionalPokemons.length > 0 && (
          <>
            <h2>{t("wish_picks")}</h2>
            <PokemonPortraitGrid pokemons={wishAdditionalPokemons} compact />
          </>
        )}
        {wonderPickAdditionalPokemons.length > 0 && (
          <>
            <h2>{t("wonder_pick_picks")}</h2>
            <PokemonPortraitGrid
              pokemons={wonderPickAdditionalPokemons}
              compact
            />
          </>
        )}
      </div>
    )
  }
}
