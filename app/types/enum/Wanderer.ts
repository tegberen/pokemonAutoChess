export enum WandererBehavior {
  RUN_THROUGH = "RUN_THROUGH",
  SPECTATE = "SPECTATE"
}

// how long the Lapras spectate animation runs before the region actually changes
export const LAPRAS_TRAVEL_DURATION = 10000

// Tinkaton's data counts the stages left until the next copy
export const TINKATON_READY = "0"

export enum WandererType {
  CATCHABLE = "CATCHABLE",
  UNOWN = "UNOWN",
  UNOWN_SPELL = "UNOWN_SPELL",
  DIALOG = "DIALOG",
  OUTLAW = "OUTLAW",
  CROAGUNK_TRADE = "CROAGUNK_TRADE",
  TINKATON_COPY = "TINKATON_COPY",
  HALLOWEEN_GHOST = "HALLOWEEN_GHOST",
  KECLEON_ARMORY_ASSIST = "KECLEON_ARMORY_ASSIST",
  GUILD_REWARD = "GUILD_REWARD"
}
