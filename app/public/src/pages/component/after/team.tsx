import type { ArraySchema } from "@colyseus/schema"
import type React from "react"
import type { IPokemonRecord } from "../../../../../models/colyseus-models/game-record"
import PokemonPortrait from "../pokemon-portrait"
import "./team.css"

export default function Team(props: {
  team: IPokemonRecord[] | ArraySchema<IPokemonRecord>
  afterTeam?: React.ReactNode
  showPokemonDetail?: boolean
}) {
  const showPokemonDetail = props.showPokemonDetail ?? true
  return (
    <ul className="player-team-pokemons">
      {props.team.map((p, index) => {
        return (
          <li key={index}>
            <PokemonPortrait
              avatar={p.avatar}
              data-tooltip-id={
                showPokemonDetail ? "game-pokemon-detail-tooltip" : undefined
              }
              data-tooltip-content={showPokemonDetail ? p.name : undefined}
            />
            <div className="pokemon-items">
              {p.items.map((item, i) => (
                <img
                  key={i}
                  src={"/assets/item/" + item + ".png"}
                  data-tooltip-id="item-detail-tooltip"
                  data-tooltip-content={item}
                />
              ))}
            </div>
          </li>
        )
      })}
      {props.afterTeam && (
        <li className="player-team-after">{props.afterTeam}</li>
      )}
    </ul>
  )
}
