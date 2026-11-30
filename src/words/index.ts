import type { WordData } from '../lib/game'
import type { Lang } from '../lib/store.svelte'
import en from './en.json'
import uk from './uk.json'

export const WORDS: Record<Lang, WordData> = { en, uk }
