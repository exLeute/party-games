import { parseWords, type WordData } from '../lib/game'
import type { Lang } from '../lib/store.svelte'

// One file per theme: src/words/<lang>/<theme>.txt
const files = (glob: Record<string, unknown>) => parseWords(glob as Record<string, string>)

export const WORDS: Record<Lang, WordData> = {
  en: files(import.meta.glob('./en/*.txt', { query: '?raw', import: 'default', eager: true })),
  uk: files(import.meta.glob('./uk/*.txt', { query: '?raw', import: 'default', eager: true })),
}
