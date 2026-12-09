/** Back button / gesture for the player games: the open game decides (leave its setup, or ask before quitting). */
export const nav: { back: (() => void) | null; sheet: (() => void) | null; skip: number } = { back: null, sheet: null, skip: 0 }

/** An open popup closes on back before anything else. Call `sheet(close)` as it opens; run what it returns when it closes. */
export function sheet(close: () => void): () => void {
  history.pushState({ pg: 1 }, '')
  nav.sheet = close
  return () => {
    if (nav.sheet !== close) return // back closed it and used up its history entry
    nav.sheet = null
    nav.skip++ // closed by its own button: drop its entry without the screen behind reacting
    history.back()
  }
}
