import { describe, expect, it } from 'vitest'
import { CLUES, FIVE, GUESSES, MINI } from '../words'
import { buildCrossword, buildMini, byLevel, cellsOf, KEYS, keyMarks, score } from './puzzles'

describe('five letters', () => {
  it('scores greens, yellows and greys', () => {
    expect(score('train', 'brave').join('')).toBe('xggxx')
    expect(score('brave', 'brave').join('')).toBe('ggggg')
  })
  it('marks a repeated letter only as often as the answer has it', () => {
    expect(score('sheep', 'peach').join('')).toBe('xyyxy')
    expect(score('geese', 'sheep').join('')).toBe('xygyx')
    expect(score('llama', 'hello').join('')).toBe('yyxxx')
  })
  it('keeps the best mark per key', () => {
    expect(keyMarks(['train', 'brave'], 'brave')).toMatchObject({ b: 'g', r: 'g', a: 'g', t: 'x', i: 'x' })
  })
})

describe('crossword', () => {
  const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  for (const lang of ['en', 'uk'] as const)
    it(`builds valid ${lang} grids at every level`, () => {
      for (let i = 0; i < 45; i++) {
        const p = buildCrossword(byLevel(CLUES[lang], (['easy', 'medium', 'hard', 'roulette'] as const)[i % 4]), { rand })
        expect(p.words.length).toBeGreaterThanOrEqual(6)
        expect(Math.max(p.rows, p.cols)).toBeLessThanOrEqual(9)
        for (const w of p.words) expect(cellsOf(w).map(([r, c]) => p.grid[r][c]).join('')).toBe(w.w)
        // Every run of 2+ letters on the board is one of the placed words: nothing touches by accident.
        const runs: string[] = []
        const scan = (get: (a: number, b: number) => string | null, A: number, B: number, down: boolean) => {
          for (let a = 0; a < A; a++) {
            let s = ''
            for (let b = 0; b <= B; b++) {
              const ch = b < B ? get(a, b) : null
              if (ch) s += ch
              else { if (s.length > 1) runs.push(`${down ? 'd' : 'a'}:${s}`); s = '' }
            }
          }
        }
        scan((r, c) => p.grid[r][c], p.rows, p.cols, false)
        scan((c, r) => p.grid[r][c], p.cols, p.rows, true)
        expect(runs.sort()).toEqual(p.words.map((w) => `${w.down ? 'd' : 'a'}:${w.w}`).sort())
      }
    })
})

describe('puzzle words', () => {
  for (const lang of ['en', 'uk'] as const) {
    const keys = new Set(KEYS[lang].join(''))
    const typeable = (w: string) => [...w].every((ch) => keys.has(ch))
    it(`${lang}: five-letter answers are typeable and unique`, () => {
      expect(FIVE[lang].length).toBeGreaterThan(100)
      expect(FIVE[lang].filter((w) => [...w].length !== 5 || !typeable(w))).toEqual([])
      expect(FIVE[lang].filter((w, i, a) => a.indexOf(w) !== i)).toEqual([])
    })
    it(`${lang}: accepts real guesses only`, () => {
      expect(GUESSES[lang].size).toBeGreaterThan(800)
      expect(FIVE[lang].every((w) => GUESSES[lang].has(w))).toBe(true)
      expect(GUESSES[lang].has(lang === 'en' ? 'qzxwv' : 'йцукж')).toBe(false)
    })
    it(`${lang}: clue words are typeable, 3-9 letters and unique`, () => {
      const ws = CLUES[lang].map((c) => c.w)
      for (const d of ['easy', 'medium', 'hard'] as const) expect(byLevel(CLUES[lang], d).length, d).toBeGreaterThan(100)
      expect(CLUES[lang].filter((c) => !c.clue || c.w.length < 3 || c.w.length > 9 || !typeable(c.w))).toEqual([])
      expect(ws.filter((w, i) => ws.indexOf(w) !== i)).toEqual([])
    })
  }
})

describe('silly team names', async () => {
  const { RUDE, SILLY, sillyName } = await import('./names')
  for (const lang of ['en', 'uk'] as const)
    it(`${lang}: always fit the name field and avoid taken names`, () => {
      const adj = [...SILLY[lang][0], ...RUDE[lang][0]]
      const noun = [...SILLY[lang][1], ...RUDE[lang][1]]
      expect(Math.max(...adj.map((a) => a.length)) + 1 + Math.max(...noun.map((n) => n.length))).toBeLessThanOrEqual(20)
      expect(sillyName(lang, [], true).length).toBeLessThanOrEqual(20)
      const taken = [sillyName(lang, [])]
      expect(sillyName(lang, taken)).not.toBe(taken[0])
    })
})

describe('word snake', async () => {
  const { buildSnake } = await import('./puzzles')
  for (const lang of ['en', 'uk'] as const)
    it(`${lang}: fills every cell with traceable words`, () => {
      for (let i = 0; i < 30; i++) {
        const s = buildSnake(byLevel(CLUES[lang], (['easy', 'medium', 'hard', 'roulette'] as const)[i % 4]))
        const used = new Set<string>()
        for (const w of s.words) {
          expect(w.path.map(([r, c]) => s.grid[r][c]).join('')).toBe(w.w)
          w.path.forEach(([r, c], k) => {
            used.add(`${r},${c}`)
            if (k) expect(Math.abs(r - w.path[k - 1][0]) + Math.abs(c - w.path[k - 1][1])).toBe(1)
          })
        }
        expect(used.size).toBe(s.rows * s.cols)
        expect(new Set(s.words.map((w) => w.w)).size).toBe(s.words.length)
      }
    })
})

describe('mini crossword', () => {
  for (const lang of ['en', 'uk'] as const)
    it(`${lang}: every row and column is a different clued word`, () => {
      const keys = new Set(KEYS[lang].join(''))
      for (let i = 0; i < 15; i++) {
        const p = buildMini(MINI[lang])
        expect(p.words).toHaveLength(10)
        expect(new Set(p.words.map((w) => w.w)).size).toBe(10)
        for (const w of p.words) {
          expect(w.clue.length).toBeGreaterThan(0)
          expect(cellsOf(w).map(([r, c]) => p.grid[r][c]).join('')).toBe(w.w)
          expect([...w.w].every((ch) => keys.has(ch))).toBe(true)
        }
        // Each open cell is crossed by exactly one across and one down word.
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 5; c++)
            if (p.grid[r][c] !== null)
              for (const down of [false, true]) expect(p.words.filter((w) => w.down === down && cellsOf(w).some(([y, x]) => y === r && x === c))).toHaveLength(1)
      }
    })
})
