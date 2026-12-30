import Phaser from "phaser"
import { useCallback, useEffect, useState } from "react"
import { getSeasonById } from "../../config/game/season"
import { isChristmasThemeSeason, THEMES } from "../../config/game/theme"
import { isHalloweenGhostSeason } from "../../config/game/town-encounters"
import { removeInArray } from "../../utils/array"
import type { AvatarCosmeticId } from "./cosmetics/avatar-cosmetics"
import type { EventTab } from "./pages/component/events-menu/event-tabs"
import type { CommunityTab } from "./pages/component/leaderboard/community-tabs"
import { LocalStoreKeys, localStore } from "./pages/utils/store"

export type Keybindings = {
  sell: string
  buy_xp: string
  refresh: string
  lock: string
  camera_lock: string
  switch: string
  emote: string
  prev_player: string
  next_player: string
  board_return: string
  wiki: string
  team_planner: string
  meta_report: string
  chat: string
}
// changing it switches every player to it once, then they can pick again
const SUNNY_SHORES_STARTS_AT = getSeasonById("2026-12")?.startsAt ?? 0
const FORCED_THEME = isHalloweenGhostSeason()
  ? "halloween"
  : isChristmasThemeSeason()
    ? "christmas"
    : Date.now() >= SUNNY_SHORES_STARTS_AT
      ? "sunnyshores"
      : "newjourney"

export interface IPreferencesState {
  musicVolume: number
  sfxVolume: number
  playInBackground: boolean
  showDpsMeter: boolean
  dpsMeterPosition: { x: number; y: number }
  synergiesPosition: { x: number; y: number }
  expeditionsPosition: { x: number; y: number }
  showDetailsOnHover: boolean
  outlineShopUpgrades: boolean
  showBlessingGlow: boolean
  showDamageNumbers: boolean
  showEvolutions: boolean
  showWeatherRocks: boolean
  showAltForms: boolean
  showMegaEvolutions: boolean
  showRegularPool: boolean
  showAdditionalPool: boolean
  showRegionalPool: boolean
  showSpecialPool: boolean
  filterAvailableAddsAndRegionals: boolean
  disableAnimatedTilemap: boolean
  disableCameraShake: boolean
  cameraLocked: boolean
  walkingAvatar: boolean
  avatarCosmetic: AvatarCosmeticId
  keybindings: Keybindings
  renderer: number
  antialiasing: boolean
  fpsLimit: number
  colorblindMode: boolean
  hideEloNumbers: boolean
  theme: string
  lastForcedTheme: string
  eventTabOrder: EventTab[]
  openedEventTab: EventTab | null
  communityTabOrder: CommunityTab[]
  openedCommunityTab: CommunityTab | null
  victoryRoadShowsDuo: boolean
}

export type PreferenceKey = keyof IPreferencesState

// 0 is no limit
export const FPS_LIMITS = [0, 120, 60, 30] as const

const defaultPreferences: IPreferencesState = {
  musicVolume: 30,
  sfxVolume: 30,
  playInBackground: false,
  showDpsMeter: false,
  dpsMeterPosition: { x: 0, y: 0 },
  synergiesPosition: { x: 0, y: 0 },
  expeditionsPosition: { x: 0, y: 0 },
  showDetailsOnHover: false,
  outlineShopUpgrades: false,
  showBlessingGlow: true,
  showDamageNumbers: true,
  showEvolutions: true,
  showWeatherRocks: true,
  showAltForms: true,
  showMegaEvolutions: false,
  showRegularPool: true,
  showAdditionalPool: true,
  showRegionalPool: true,
  showSpecialPool: true,
  filterAvailableAddsAndRegionals: false,
  disableAnimatedTilemap: false,
  disableCameraShake: true,
  cameraLocked: false,
  walkingAvatar: false,
  avatarCosmetic: "none",
  renderer: Phaser.AUTO,
  antialiasing: true,
  fpsLimit: 0,
  colorblindMode: false,
  hideEloNumbers: false,
  theme: FORCED_THEME,
  lastForcedTheme: FORCED_THEME,
  eventTabOrder: [],
  openedEventTab: null,
  communityTabOrder: [],
  openedCommunityTab: null,
  victoryRoadShowsDuo: false,
  keybindings: {
    sell: "E",
    buy_xp: "F",
    refresh: "D",
    lock: "R",
    camera_lock: "L",
    switch: "SPACE",
    emote: "A",
    prev_player: "PAGE_UP",
    next_player: "PAGE_DOWN",
    board_return: "HOME",
    wiki: "W",
    meta_report: "M",
    team_planner: "T",
    chat: "C"
  }
}

const LEGACY_DOM_TO_PHASER: Record<string, string> = {
  ARROWUP: "UP",
  ARROWDOWN: "DOWN",
  ARROWLEFT: "LEFT",
  ARROWRIGHT: "RIGHT"
}

function migrateLegacyKeybindings(stored: any): {
  migrated: any
  changed: boolean
} {
  const keybindings = stored?.keybindings
  if (!keybindings || typeof keybindings !== "object") {
    return { migrated: stored, changed: false }
  }

  let changed = false
  const migratedKeybindings: Record<string, string> = { ...keybindings }

  for (const [action, key] of Object.entries(migratedKeybindings)) {
    if (typeof key !== "string") continue
    const mapped = LEGACY_DOM_TO_PHASER[key] ?? key
    if (mapped !== key) {
      migratedKeybindings[action] = mapped
      changed = true
    }
  }

  if (!changed) return { migrated: stored, changed: false }
  return {
    migrated: { ...stored, keybindings: migratedKeybindings },
    changed: true
  }
}

function loadPreferences(): IPreferencesState {
  if (localStore.has(LocalStoreKeys.PREFERENCES)) {
    const stored = localStore.get(LocalStoreKeys.PREFERENCES)

    const { migrated, changed } = migrateLegacyKeybindings(stored)
    // a theme that was removed would load no stylesheet
    const mustForceTheme =
      migrated?.lastForcedTheme !== FORCED_THEME ||
      !(THEMES as readonly string[]).includes(migrated?.theme) ||
      (migrated?.theme === "christmas" && !isChristmasThemeSeason())
    if (mustForceTheme) {
      migrated.theme = FORCED_THEME
      migrated.lastForcedTheme = FORCED_THEME
    }
    if (changed || mustForceTheme) {
      localStore.put(LocalStoreKeys.PREFERENCES, migrated, Infinity)
    }

    return {
      ...defaultPreferences,
      ...migrated,
      keybindings: {
        ...defaultPreferences.keybindings,
        ...migrated?.keybindings
      }
    }
  } else {
    return defaultPreferences
  }
}

type Subscription = (newPreferences: IPreferencesState) => void
let preferences: IPreferencesState = Object.freeze(loadPreferences())
const subscriptions: Subscription[] = []

// returns a method that unsubscribes
export function subscribeToPreferences(fn: Subscription, runInitially = false) {
  subscriptions.push(fn)
  if (runInitially) fn(preferences)
  return unsubscribeToPreferences.bind(undefined, fn)
}

export function subscribeToPreference<T extends keyof IPreferencesState>(
  key: T,
  fn: (newValue: IPreferencesState[T]) => void,
  runInitially = false
) {
  let previousValue = preferences[key]
  const subscription: Subscription = (newPreferences) => {
    if (newPreferences[key] === previousValue) return
    previousValue = newPreferences[key]
    fn(newPreferences[key])
  }
  subscriptions.push(subscription)
  if (runInitially) fn(preferences[key])
  return unsubscribeToPreferences.bind(undefined, subscription)
}

export function unsubscribeToPreferences(fn: Subscription) {
  removeInArray(subscriptions, fn)
}

export function preference<T extends keyof IPreferencesState>(
  key: T
): IPreferencesState[T] {
  return preferences[key]
}

// save preferences and notify subscribers
export function savePreferences(
  modified:
    | Partial<IPreferencesState>
    | ((old: IPreferencesState) => Partial<IPreferencesState>)
) {
  const resolved: Partial<IPreferencesState> =
    typeof modified === "function" ? modified(preferences) : modified
  localStore.put(LocalStoreKeys.PREFERENCES, resolved, Infinity)
  preferences = Object.freeze({ ...preferences, ...resolved })
  subscriptions.forEach((s) => s(preferences))
}

// react hooks
export function usePreferences(): [IPreferencesState, typeof savePreferences] {
  const [preferenceState, setPreferenceState] = useState(preferences)

  // unsubscribes on unmount since `subscribeToPreferences` returns an unsubscribe fn
  useEffect(() => subscribeToPreferences(setPreferenceState), [])

  return [preferenceState, savePreferences]
}

export function usePreference<T extends keyof IPreferencesState>(
  key: T
): [
  IPreferencesState[T],
  (
    set:
      | IPreferencesState[T]
      | ((old: IPreferencesState[T]) => IPreferencesState[T])
  ) => void
] {
  const [preferenceState, setPreferenceState] = useState<IPreferencesState[T]>(
    preferences[key]
  )

  // unsubscribes on unmount since `subscribeToPreferences` returns an unsubscribe fn
  useEffect(
    () =>
      subscribeToPreferences((newPreferences: IPreferencesState) => {
        setPreferenceState(newPreferences[key])
      }),
    [key]
  )

  const update = useCallback(
    (value: IPreferencesState[T] | ((old: IPreferencesState[T]) => void)) => {
      savePreferences({ [key]: value })
    },
    [key]
  )

  return [preferenceState, update]
}
