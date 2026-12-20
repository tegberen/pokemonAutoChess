import { useTranslation } from "react-i18next"
import {
  type GuildBoard,
  type GuildBounty,
  GuildBountyDetails,
  getGuildBountiesOfBoard
} from "../../../../../config"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { getPortraitSrc } from "../../../../../utils/avatar"
import { useAppSelector } from "../../../hooks"
import { chooseGuildBounty } from "../../../network"
import { addIconsToDescription } from "../../utils/descriptions"
import "./game-guild.css"

const GuildBoardArt: Record<GuildBoard, string> = {
  training: "url(/assets/ui/guild/wood.png)",
  champion: "url(/assets/ui/guild/brick.png)",
  team: "url(/assets/ui/guild/planks.png)",
  treasure: "url(/assets/ui/guild/planks.png)"
}

function GuildBountyStar({ bounty }: { bounty: GuildBounty }) {
  const pkm = GuildBountyDetails[bounty].pkm
  return (
    <span className="guild-bounty-star">
      <img
        src={getPortraitSrc(PkmIndex[pkm])}
        alt=""
        width={120}
        height={120}
      />
    </span>
  )
}

function GuildBountyWords({ bounty }: { bounty: GuildBounty }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="guild-bounty-names">
        <h3>{t(`item.${bounty}`)}</h3>
      </span>
      <p className="guild-bounty-reward">
        {addIconsToDescription(t(`item_description.${bounty}`))}
      </p>
    </>
  )
}

export default function GameGuild() {
  const { t } = useTranslation()
  const isGuildOpen = useAppSelector((state) => state.game.isGuildOpen)
  const boardInFront = useAppSelector((state) => state.game.guildBoardInFront)
  const uid = useAppSelector((state) => state.network.uid)
  const chosenBounty = useAppSelector(
    (state) => state.game.guildBountyByPlayerId[uid]
  )

  if (!isGuildOpen) return null

  if (boardInFront) {
    return (
      <div
        className="game-guild-board"
        style={{ backgroundImage: GuildBoardArt[boardInFront] }}
      >
        {getGuildBountiesOfBoard(boardInFront).map((bounty) => (
          <button
            key={bounty}
            type="button"
            className="guild-poster"
            aria-pressed={chosenBounty === bounty}
            onClick={() => chooseGuildBounty(bounty)}
          >
            <span className="guild-bounty-tag">{t("guild.your_bounty")}</span>
            <GuildBountyWords bounty={bounty} />
            <GuildBountyStar bounty={bounty} />
          </button>
        ))}
      </div>
    )
  }

  if (chosenBounty) {
    return (
      <div className="game-guild-note">
        <span className="guild-bounty-tag">{t("guild.your_bounty")}</span>
        <GuildBountyStar bounty={chosenBounty} />
        <div className="guild-note-words">
          <GuildBountyWords bounty={chosenBounty} />
        </div>
      </div>
    )
  }

  return (
    <div className="game-guild-talk my-container">
      <img
        className="guild-host-portrait"
        src={getPortraitSrc(PkmIndex[Pkm.WIGGLYTUFF])}
        alt=""
        width={48}
        height={48}
      />
      <p>{t("guild.welcome")}</p>
    </div>
  )
}
