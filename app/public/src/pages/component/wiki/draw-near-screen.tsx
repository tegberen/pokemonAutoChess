import { type ReactElement, useEffect, useRef, useState } from "react"

const DRAWN_AHEAD_PX = 1000

const drawCardByPlaceholder = new WeakMap<Element, () => void>()
const observerByScrollPanel = new WeakMap<Element, IntersectionObserver>()
const scrollPanelByList = new WeakMap<Element, Element>()

function findScrollPanel(list: Element): Element {
  const knownPanel = scrollPanelByList.get(list)
  if (knownPanel) return knownPanel
  let panel: Element = list
  while (
    panel.parentElement &&
    !/auto|scroll/.test(getComputedStyle(panel).overflowY)
  ) {
    panel = panel.parentElement
  }
  scrollPanelByList.set(list, panel)
  return panel
}

// the margin only works from the panel that scrolls, not from the window
function getObserver(scrollPanel: Element): IntersectionObserver {
  let observer = observerByScrollPanel.get(scrollPanel)
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ isIntersecting, target }) => {
          if (isIntersecting) drawCardByPlaceholder.get(target)?.()
        }),
      { root: scrollPanel, rootMargin: `${DRAWN_AHEAD_PX}px 0px` }
    )
    observerByScrollPanel.set(scrollPanel, observer)
  }
  return observer
}

// a wiki list holds hundreds of cards: each one stays an empty box until it
// comes near the screen, so opening the tab never freezes the game
export function DrawNearScreen(props: {
  isDrawnAtOnce?: boolean
  children: ReactElement
}) {
  const [isDrawn, setIsDrawn] = useState(props.isDrawnAtOnce === true)
  const placeholderRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const placeholder = placeholderRef.current
    if (isDrawn || !placeholder?.parentElement) return
    const observer = getObserver(findScrollPanel(placeholder.parentElement))
    drawCardByPlaceholder.set(placeholder, () => setIsDrawn(true))
    observer.observe(placeholder)
    return () => observer.unobserve(placeholder)
  }, [isDrawn])

  if (isDrawn) return props.children
  return (
    <li ref={placeholderRef} className="my-box" style={{ minHeight: "9em" }} />
  )
}
