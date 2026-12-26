import { type DragEvent, useState } from "react"
import { useTranslation } from "react-i18next"
import { cc } from "./jsx"

// tabs the player never sorted, such as a newer one, go last
export function completeTabOrder<T extends string>(
  allTabs: readonly T[],
  savedOrder: T[]
): T[] {
  return [
    ...savedOrder.filter((tab) => allTabs.includes(tab)),
    ...allTabs.filter((tab) => !savedOrder.includes(tab))
  ]
}

// hidden tabs keep their place, since the order holds every tab
function moveTab<T extends string>(order: T[], movedTab: T, targetTab: T): T[] {
  const targetIndex = order.indexOf(targetTab)
  const newOrder = order.filter((tab) => tab !== movedTab)
  newOrder.splice(targetIndex, 0, movedTab)
  return newOrder
}

export function useDraggableTabs<T extends string>(
  tabOrder: T[],
  onReorder: (newOrder: T[]) => void
) {
  const { t } = useTranslation()
  const [draggedTab, setDraggedTab] = useState<T | null>(null)
  const [dropTargetTab, setDropTargetTab] = useState<T | null>(null)

  const stopDragging = () => {
    setDraggedTab(null)
    setDropTargetTab(null)
  }
  const hoverTab = (e: DragEvent, tab: T) => {
    if (!draggedTab) return
    e.preventDefault()
    setDropTargetTab(tab)
  }
  const dropOnTab = (targetTab: T) => {
    if (draggedTab && draggedTab !== targetTab) {
      onReorder(moveTab(tabOrder, draggedTab, targetTab))
    }
    stopDragging()
  }

  return (tab: T) => ({
    className: cc("react-tabs__tab", {
      "is-dragged": tab === draggedTab,
      "is-drop-target": tab === dropTargetTab && tab !== draggedTab
    }),
    title: t("drag_to_reorder"),
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = "move"
      // Firefox only starts a drag that carries data
      e.dataTransfer.setData("application/x-tab", tab)
      setDraggedTab(tab)
    },
    onDragEnter: (e: DragEvent) => hoverTab(e, tab),
    onDragOver: (e: DragEvent) => hoverTab(e, tab),
    onDragLeave: (e: DragEvent) => {
      if (e.currentTarget.contains(e.relatedTarget as Node)) return
      setDropTargetTab((target) => (target === tab ? null : target))
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      dropOnTab(tab)
    },
    onDragEnd: stopDragging
  })
}
