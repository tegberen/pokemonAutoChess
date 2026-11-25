import { ToastContainer } from "react-toastify"
import { GameAdditionalPokemonsIcon } from "./game-additional-pokemons"
import GameExperience from "./game-experience"
import { GameFossilUnlockNotifications } from "./game-fossil-unlock-notifications"
import { GameFossilUnlocksIcon } from "./game-fossil-unlocks"
import {
  GamePrismaticQuestNotifications,
  GamePrismaticQuestsButton
} from "./game-prismatic-quests"
import { GameLifeInfo } from "./game-life-info"
import GameLock from "./game-lock"
import GamePartnerChat from "./game-partner-chat"
import { GameMoneyInfo } from "./game-money-info"
import GameRarityPercentage from "./game-rarity-percentage"
import GameRefresh from "./game-refresh"
import { GameRegionalPokemonsIcon } from "./game-regional-pokemons"
import { GameLightShowTab } from "./game-scribble-sketchbook"
import { GameSeedBagIcon } from "./game-seed-bag"
import GameStore from "./game-store"
import { GameStreakInfo } from "./game-streak-info"
import { GameTeamInfo } from "./game-team-info"
import { GameWonderMailInfo } from "./game-wonder-mail"
import "./game-shop.css"
import { DEPTH } from "../../../game/depths"

export default function GameShop() {
  return (
    <>
      <div
        className="game-shop my-container"
        style={{ zIndex: DEPTH.GAME_SHOP }}
      >
        <div id="game-shop-info">
          <GameLifeInfo />
          <GameMoneyInfo />
          <GameStreakInfo variant="shop" />
          <GameWonderMailInfo />
          <div className="spacer"></div>
          <GameLightShowTab />
          <div className="spacer"></div>
          <GameTeamInfo />
          <div className="game-fossil-unlocks-anchor my-container information">
            <GameFossilUnlocksIcon />
          </div>
          <div className="game-quests-anchor my-container information">
            <GamePrismaticQuestsButton />
            <GamePrismaticQuestNotifications />
          </div>
        </div>
        <div className="game-shop-actions">
          <GameRarityPercentage />
          <GameLock />
          <GameRefresh />
        </div>
        <div className="game-additional-pools">
          <GameAdditionalPokemonsIcon />
          <GameRegionalPokemonsIcon />
          <GameSeedBagIcon />
        </div>
        <GameStore />
        <GameExperience />
        <GameFossilUnlockNotifications />
        <GamePartnerChat />
      </div>
      <ToastContainer
        className="toast"
        toastClassName="toast-shop"
        containerId="toast-money"
        position="bottom-center"
        autoClose={2000}
        hideProgressBar
        newestOnTop
        closeOnClick
        limit={1}
        closeButton={false}
        style={{ left: `calc(var(--sidebar-width) + 17.5vw)`, bottom: `9vw` }}
      />
      <ToastContainer
        className="toast"
        toastClassName="toast-shop"
        containerId="toast-life"
        position="bottom-center"
        autoClose={2000}
        hideProgressBar
        newestOnTop
        closeOnClick
        limit={1}
        closeButton={false}
        style={{ left: `calc(var(--sidebar-width) + 11.5vw)`, bottom: `9vw` }}
      />
    </>
  )
}
