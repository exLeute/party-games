import { parseWords, type WordData } from '../lib/game'
import { parseClues, parseList, type Clue } from '../lib/puzzles'
import type { Lang } from '../lib/store.svelte'

// One file per theme: src/words/<lang>/<theme>.txt
const files = (glob: Record<string, unknown>) => parseWords(glob as Record<string, string>)

export const WORDS: Record<Lang, WordData> = {
  en: files(import.meta.glob('./en/*.txt', { query: '?raw', import: 'default', eager: true })),
  uk: files(import.meta.glob('./uk/*.txt', { query: '?raw', import: 'default', eager: true })),
}

// Five Letters answers and crossword clues: src/words/five/<lang>.txt, src/words/cross/<lang>.txt
const five = import.meta.glob<string>('./five/*.txt', { query: '?raw', import: 'default', eager: true })
const cross = import.meta.glob<string>('./cross/*.txt', { query: '?raw', import: 'default', eager: true })
export const FIVE: Record<Lang, string[]> = { en: parseList(five['./five/en.txt']), uk: parseList(five['./five/uk.txt']) }
export const CLUES: Record<Lang, Clue[]> = { en: parseClues(cross['./cross/en.txt']), uk: parseClues(cross['./cross/uk.txt']) }
