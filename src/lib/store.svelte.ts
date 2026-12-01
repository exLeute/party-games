// Everything persisted on the phone. localStorage can throw (private mode, full), so all access is guarded.

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const v = JSON.parse(raw)
    return fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? { ...fallback, ...v } : v
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable: the app still works, it just forgets */
  }
}

export type Lang = 'en' | 'uk'

export const settings = $state(
  load('settings', {
    lang: (navigator.language?.toLowerCase().startsWith('uk') ? 'uk' : 'en') as Lang,
    theme: 'auto' as 'auto' | 'light' | 'dark',
    sound: true,
    vibration: true,
    swipe: false, // swipe the word card instead of (as well as) the buttons
  }),
)

// Words already shown, per language, so the next games show fresh words first.
export function seenWords(lang: Lang): Set<string> {
  return new Set(load<string[]>(`seen-${lang}`, []))
}
export function markSeen(lang: Lang, words: string[]) {
  const s = seenWords(lang)
  for (const w of words) s.add(w)
  save(`seen-${lang}`, [...s])
}
export function resetSeen() {
  save('seen-en', null)
  save('seen-uk', null)
}
