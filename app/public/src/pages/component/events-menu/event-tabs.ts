export const EVENT_TABS = [
  "tournaments",
  "calendar",
  "victory-road",
  "expeditions",
  "streams",
  "feedback"
] as const

export type EventTab = (typeof EVENT_TABS)[number]
