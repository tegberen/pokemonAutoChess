import { useTranslation } from "react-i18next"
import type { Pkm } from "../../../../../types/enum/Pokemon"
import type {
  ILeaderboardBotInfo,
  ILeaderboardInfo
} from "../../../../../types/interfaces/LeaderboardInfo"
import { searchById } from "../../../network"
import { usePreference } from "../../../preferences"
import PokemonPortrait from "../pokemon-portrait"
import { DuoEloBadge } from "../profile/duo-elo-badge"

export default function LeaderboardItem(props: {
  item: ILeaderboardInfo | ILeaderboardBotInfo
  isBot: boolean
  isElo?: boolean
}) {
  const { t } = useTranslation()
  const [hideElo] = usePreference("hideEloNumbers")
  const player = props.item as ILeaderboardInfo
  const twitchUrl = player.twitchLogin
    ? `https://www.twitch.tv/${player.twitchLogin}`
    : null

  return (
    <div
      className="player my-box clickable"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}
      onClick={() => {
        if (!props.isBot && "id" in props.item) {
          searchById(props.item.id)
        }
      }}
    >
      <div style={{ display: "flex", gap: "5px" }}>
        <span className="player-rank">{props.item.rank}</span>
        <PokemonPortrait avatar={props.item.avatar} />
      </div>
      <span
        style={{
          overflow: "hidden",
          whiteSpace: "nowrap",
          textOverflow: "ellipsis",
          padding: "0 0.5em"
        }}
      >
        {props.isBot ? (
          <>
            {t(`pkm.${props.item.name as Pkm}`)} {t("by")} @
            {(props.item as ILeaderboardBotInfo).author}
          </>
        ) : (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4em"
            }}
          >
            <span>{props.item.name}</span>
            {twitchUrl && (
              <a
                className="twitch-badge-link"
                href={twitchUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => {
                  event.stopPropagation()
                }}
                title={`Watch ${player.twitchDisplayName ?? player.twitchLogin} on Twitch`}
                aria-label={`Watch ${player.twitchDisplayName ?? player.twitchLogin} on Twitch`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "var(--cursor-hover)"
                }}
              >
                <img
                  src="/assets/ui/twitch.png"
                  width={16}
                  height={16}
                  alt=""
                  aria-hidden="true"
                />
              </a>
            )}
          </span>
        )}
      </span>
      {props.isElo ? (
        !hideElo && (
          <div className="leaderboard-elo">
            <DuoEloBadge elo={props.item.value} rank={props.item.rank} />
            <span>{props.item.value}</span>
          </div>
        )
      ) : (
        <div style={{ width: "8ch", textAlign: "end" }}>
          {props.item.value}
        </div>
      )}
    </div>
  )
}
