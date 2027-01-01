const OPEN_GUILD = "open-guild"

export function openGuild() {
  window.dispatchEvent(new Event(OPEN_GUILD))
}

export function onOpenGuild(listener: () => void) {
  window.addEventListener(OPEN_GUILD, listener)
  return () => window.removeEventListener(OPEN_GUILD, listener)
}
