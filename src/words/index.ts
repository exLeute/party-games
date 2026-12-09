import { parseWords, type WordData } from '../lib/game'
import { parseTopics, type Topics } from '../lib/party'
import { KEYS, parseClues, parseList, type Clue } from '../lib/puzzles'
import type { Lang } from '../lib/store.svelte'

// One file per theme: src/words/<lang>/<theme>.txt
const files = (glob: Record<string, unknown>) => parseWords(glob as Record<string, string>)

export const WORDS: Record<Lang, WordData> = {
  en: files(import.meta.glob('./en/*.txt', { query: '?raw', import: 'default', eager: true })),
  uk: files(import.meta.glob('./uk/*.txt', { query: '?raw', import: 'default', eager: true })),
}

// Five Letters answers and crossword clues: src/words/five/<lang>.txt, src/words/cross/<lang>.txt
const five = import.meta.glob<string>('./five/*.txt', { query: '?raw', import: 'default', eager: true })
const mini = import.meta.glob<string>('./mini/*.txt', { query: '?raw', import: 'default', eager: true })
const cross = import.meta.glob<string>('./cross/*.txt', { query: '?raw', import: 'default', eager: true })
export const FIVE: Record<Lang, string[]> = { en: parseList(five['./five/en.txt']), uk: parseList(five['./five/uk.txt']) }
export const CLUES: Record<Lang, Clue[]> = { en: parseClues(cross['./cross/en.txt']), uk: parseClues(cross['./cross/uk.txt']) }
// Mini crossword: its own short words plus every short crossword word (src/words/mini/<lang>.txt).
const short = (lang: Lang) => [...parseClues(mini[`./mini/${lang}.txt`]), ...CLUES[lang]]
export const MINI: Record<Lang, Clue[]> = { en: short('en'), uk: short('uk') }
/** Regular plurals count as real guesses too (birds, книги, вікна). A rare wrong form only lets a guess through. */
const plural = (lang: Lang, w: string) => lang === 'en'
  ? (/^[a-z]{4}$/.test(w) && !/[hsxyz]$/.test(w) ? `${w}s` : w)
  : w.replace(/ія$/, 'ії').replace(/([жчшщ])а$/, '$1і').replace(/а$/, 'и').replace(/я$/, 'і').replace(/о$/, 'а').replace(/е$/, 'я')
/** Real words a guess may be: the answers, src/words/five/<lang>-guesses.txt, every Alias word and crossword answer, and their plurals. */
const guesses = (lang: Lang) => {
  const keys = new Set(KEYS[lang].join(''))
  const alias = Object.values(WORDS[lang]).flatMap((levels) => Object.values(levels).flat())
  const words = [...FIVE[lang], ...parseList(five[`./five/${lang}-guesses.txt`]), ...alias, ...MINI[lang].map((c) => c.w)]
  return new Set([...words, ...words.map((w) => plural(lang, w))].filter((w) => [...w].length === 5 && [...w].every((ch) => keys.has(ch))))
}
export const GUESSES: Record<Lang, Set<string>> = { en: guesses('en'), uk: guesses('uk') }
// Topics for Word Bomb and Three in Five: src/words/topics/<lang>.txt
const topics = import.meta.glob<string>('./topics/*.txt', { query: '?raw', import: 'default', eager: true })
export const TOPICS: Record<Lang, Topics> = { en: parseTopics(topics['./topics/en.txt']), uk: parseTopics(topics['./topics/uk.txt']) }
// Don't Laugh prompts: src/words/laugh/<lang>.txt ([wide] = everyday, [adult] = 18+)
const laugh = import.meta.glob<string>('./laugh/*.txt', { query: '?raw', import: 'default', eager: true })
export const PROMPTS: Record<Lang, Topics> = { en: parseTopics(laugh['./laugh/en.txt']), uk: parseTopics(laugh['./laugh/uk.txt']) }
// Truth or Dare cards: src/words/{truth,dare}/<lang>.txt ([wide] = everyday, [adult] = 18+)
const truth = import.meta.glob<string>('./truth/*.txt', { query: '?raw', import: 'default', eager: true })
const dare = import.meta.glob<string>('./dare/*.txt', { query: '?raw', import: 'default', eager: true })
export const TRUTHS: Record<Lang, Topics> = { en: parseTopics(truth['./truth/en.txt']), uk: parseTopics(truth['./truth/uk.txt']) }
export const DARES: Record<Lang, Topics> = { en: parseTopics(dare['./dare/en.txt']), uk: parseTopics(dare['./dare/uk.txt']) }
