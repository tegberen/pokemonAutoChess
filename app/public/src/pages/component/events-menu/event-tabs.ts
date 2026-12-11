export const EVENT_TABS = [
  "calendar",
  "victory-road",
  "expeditions",
  "tournaments",
  "streams",
  "feedback"
] as const

export type EventTab = (typeof EVENT_TABS)[number]

// tabs the player never sorted, such as a newer one, go last
export function completeEventTabOrder(savedOrder: EventTab[]): EventTab[] {
  return [
    ...savedOrder.filter((tab) => EVENT_TABS.includes(tab)),
    ...EVENT_TABS.filter((tab) => !savedOrder.includes(tab))
  ]
}

// hidden tabs keep their place, since the order holds every tab
export function moveEventTab(
  order: EventTab[],
  movedTab: EventTab,
  targetTab: EventTab
): EventTab[] {
  const targetIndex = order.indexOf(targetTab)
  const newOrder = order.filter((tab) => tab !== movedTab)
  newOrder.splice(targetIndex, 0, movedTab)
  return newOrder
}
