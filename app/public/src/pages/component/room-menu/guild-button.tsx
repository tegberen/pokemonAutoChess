import { useMemo } from "react"
import { useAppSelector } from "../../../hooks"
import { openGuild } from "../season/guild-modal-events"
import { getSeasonView } from "../season/season-view"

export function GuildButton() {
  const profile = useAppSelector((state) => state.network.profile)
  const season = useMemo(
    () => (profile ? getSeasonView(profile, Date.now()) : null),
    [profile]
  )
  const lastStep = season?.steps.length ?? 0
  const hasRewardToClaim =
    season !== null &&
    (season.steps.some(
      (step) =>
        step.index <= season.stepsReached &&
        !season.claimedSteps.includes(step.index)
    ) ||
      (season.stepsReached >= lastStep && !season.isWonderPickGiftClaimed))

  return (
    <div className="guild-half">
      <div className="split-shape guild-shape">
        <button
          type="button"
          className="bubbly guild-button"
          onClick={openGuild}
        >
          <img src="assets/ui/guild_crest.png" alt="" width={50} height={41} />
          Guild
        </button>
      </div>
      {hasRewardToClaim && <span className="guild-claim-marker">!</span>}
    </div>
  )
}
