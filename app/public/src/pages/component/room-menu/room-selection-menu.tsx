import { useTranslation } from "react-i18next"
import { GameMode, type RoomRequest } from "../../../../../types/enum/Game"
import { cc } from "../../utils/jsx"
import { Modal } from "../modal/modal"
import "./room-selection-menu.css"

export function RoomSelectionMenu(props: {
  show: boolean
  requestedRoom: RoomRequest | null
  onClose: () => void
  onSelectMode: (mode: RoomRequest) => void
}) {
  const { t } = useTranslation()
  const { requestedRoom } = props

  const cardProps = (mode: RoomRequest) => ({
    className: cc("my-box", "room-choice-card", {
      requested: requestedRoom === mode,
      unavailable: requestedRoom !== null && requestedRoom !== mode
    }),
    onClick: () => requestedRoom === null && props.onSelectMode(mode)
  })

  return (
    <Modal
      show={props.show}
      onClose={props.onClose}
      className="room-selection-menu anchor-top"
      header={t("new_game")}
      body={
        <ul>
          <li {...cardProps(GameMode.CUSTOM_LOBBY)}>
            <div
              className="room-choice-art solo-art"
              style={{
                backgroundImage: "url(assets/ui/cards/solo_card_surf.webp)"
              }}
            />
            <div className="room-choice-caption">
              <h2>{t("new_game_solo")}</h2>
              <span className="room-choice-status">
                {t("room_menu.creating_room")}
              </span>
              <p>{t("new_game_solo_description")}</p>
            </div>
          </li>
          <li {...cardProps(GameMode.DOUBLE_UP)}>
            <div
              className="room-choice-art duo-art"
              style={{
                backgroundImage: "url(assets/ui/cards/duo_card_wingull.jpg)"
              }}
            />
            <div className="room-choice-caption">
              <h2>{t("new_game_duo")}</h2>
              <span className="room-choice-status">
                {t("room_menu.creating_room")}
              </span>
              <p>{t("new_game_duo_description")}</p>
            </div>
          </li>
        </ul>
      }
    />
  )
}
