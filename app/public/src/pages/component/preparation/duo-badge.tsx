import { getAvatarSrc } from "../../../../../utils/avatar"
import "./duo-badge.css"

export function DuoBadge(props: { leftAvatar?: string; rightAvatar?: string }) {
  return (
    <div className="duo-badge" aria-hidden="true">
      <img alt="" src="assets/ui/duo_badge.png" width={458} height={301} />
      <div className="duo-badge-mirror">
        {[props.leftAvatar, props.rightAvatar].map((avatar, side) =>
          avatar ? (
            <span
              key={side}
              className={side === 0 ? "left" : "right"}
              style={{ backgroundImage: `url("${getAvatarSrc(avatar)}")` }}
            />
          ) : null
        )}
      </div>
    </div>
  )
}
