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
      expect(FIVE[lang].length).toBeGreaterThan(350)
      expect(FIVE[lang].filter((w) => [...w].length !== 5 || !typeable(w))).toEqual([])
      expect(FIVE[lang].filter((w, i, a) => a.indexOf(w) !== i)).toEqual([])
    })
    it(`${lang}: accepts real guesses only`, () => {
      expect(GUESSES[lang].size).toBeGreaterThan(1500)
      expect(FIVE[lang].every((w) => GUESSES[lang].has(w))).toBe(true)
      expect(GUESSES[lang].has(lang === 'en' ? 'qzxwv' : 'йцукж')).toBe(false)
      // regular plurals of known words
      for (const w of lang === 'en' ? ['birds', 'cards', 'trees'] : ['книги', 'вікна', 'землі', 'груші']) expect(GUESSES[lang].has(w), w).toBe(true)
    })
    it(`${lang}: clue words are typeable, 3-9 letters and unique`, () => {
      const ws = CLUES[lang].map((c) => c.w)
      for (const d of ['easy', 'medium', 'hard'] as const) expect(byLevel(CLUES[lang], d).length, d).toBeGreaterThan(100)
      expect(CLUES[lang].filter((c) => !c.clue || c.w.length < 3 || c.w.length > 9 || !typeable(c.w))).toEqual([])
      expect(ws.filter((w, i) => ws.indexOf(w) !== i)).toEqual([])
    })
    it(`${lang}: no clue gives its answer away`, () => {
      const words = (clue: string) => clue.toLowerCase().split(/[^\p{L}]+/u)
      expect([...CLUES[lang], ...MINI[lang]].filter((c) => words(c.clue).includes(c.w)).map((c) => `${c.w}: ${c.clue}`)).toEqual([])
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
  it('accepts only tight shapes', async () => {
    const { slotsOf } = await import('./puzzles')
    expect(slotsOf(['##...', '#....', '.....', '....#', '...##'])).toHaveLength(10)
    expect(slotsOf(['.....', '.....', '.....', '.....', '.....'])).toBeNull() // a word square
    expect(slotsOf(['#####', '.....', '.....', '.....', '.....', '.....'])).toBeNull() // really 5 × 5
    expect(slotsOf(['...#...', '...#...', '.......', '...#...', '...#...'])).toBeNull() // seven across
    expect(slotsOf(['..#..', '.....', '.....', '.....', '.....'])).toBeNull() // two-letter runs
    expect(slotsOf(['......', '......', '......', '......', '......'])).toBeNull() // six letters across
    expect(slotsOf(['...#.', '...#.', '...#.', '#####', '.....'])).toBeNull() // two pieces
  })
  it('ships only legal shapes, in many sizes, some with gaps inside', async () => {
    const { SHAPES } = await import('./shapes')
    const { slotsOf } = await import('./puzzles')
    expect(SHAPES.filter((s) => !slotsOf(s.split('/')))).toEqual([])
    expect(new Set(SHAPES).size).toBe(SHAPES.length)
    expect(new Set(SHAPES.map((s) => `${s.split('/').length}x${s.indexOf('/')}`)).size).toBeGreaterThanOrEqual(8)
    const inner = (s: string) => { const g = s.split('/'); return g.some((row, r) => [...row].some((ch, c) => ch === '#' && g[r - 1]?.[c] === '.' && g[r + 1]?.[c] === '.' && row[c - 1] === '.' && row[c + 1] === '.')) }
    expect(SHAPES.filter(inner).length).toBeGreaterThan(5)
  })
  for (const lang of ['en', 'uk'] as const)
    it(`${lang}: varied shapes filled with different clued words`, () => {
      const keys = new Set(KEYS[lang].join(''))
      const shapes = new Set<string>()
      const t0 = performance.now()
      for (let i = 0; i < 40; i++) {
        const p = buildMini(MINI[lang])
        shapes.add(p.grid.map((row) => row.map((ch) => (ch === null ? '#' : '.')).join('')).join('/'))
        expect(new Set(p.words.map((w) => w.w)).size).toBe(p.words.length)
        for (const w of p.words) {
          expect(w.clue.length).toBeGreaterThan(0)
          expect(w.w.length).toBeGreaterThanOrEqual(3)
          expect(cellsOf(w).map(([r, c]) => p.grid[r][c]).join('')).toBe(w.w)
          expect([...w.w].every((ch) => keys.has(ch))).toBe(true)
        }
        // Every open cell is in a word, and in at most one word each way.
        for (let r = 0; r < p.rows; r++)
          for (let c = 0; c < p.cols; c++) {
            if (p.grid[r][c] === null) continue
            const hits = p.words.filter((w) => cellsOf(w).some(([y, x]) => y === r && x === c))
            expect(hits.length, `${r},${c}`).toBeGreaterThan(0)
            for (const down of [false, true]) expect(hits.filter((w) => w.down === down).length).toBeLessThanOrEqual(1)
          }
      }
      console.log(lang, 'mini: avg ms', ((performance.now() - t0) / 40).toFixed(1), 'distinct shapes', shapes.size, [...shapes].slice(0, 6))
      expect(shapes.size).toBeGreaterThan(25)
    })
})
