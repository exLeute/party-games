// Five Letters and Crossword: pure logic, no UI.
import { SHAPES } from './shapes'
import type { Lang } from './store.svelte'

/** On-screen keyboard rows. Every letter used in the word files must be on here (tested). */
export const KEYS: Record<Lang, string[]> = {
  en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  uk: ['йцукенгшщзхї', 'фівапролджє', 'ячсмитьбю'],
}

// ---- data files ----

const lines = (raw: string) => raw.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))

/** Words separated by commas or line breaks. */
export const parseList = (raw: string) => lines(raw).flatMap((l) => l.split(',')).map((w) => w.trim().toLowerCase()).filter(Boolean)

export type Level = 'easy' | 'medium' | 'hard'
export type Clue = { w: string; clue: string; d?: Level }
/** One `word: clue` per line, grouped under [easy], [medium] and [hard]. */
export function parseClues(raw: string): Clue[] {
  let d: Level = 'easy'
  return lines(raw).flatMap((l) => {
    const sec = l.match(/^\[(easy|medium|hard)\]$/)
    if (sec) {
      d = sec[1] as Level
      return []
    }
    const i = l.indexOf(':')
    return i > 0 ? [{ w: l.slice(0, i).trim().toLowerCase(), clue: l.slice(i + 1).trim(), d }] : []
  })
}
/** Roulette mixes every level. */
export const byLevel = (clues: Clue[], level: Level | 'roulette') => (level === 'roulette' ? clues : clues.filter((c) => c.d === level))

// ---- Five Letters ----

export type Mark = 'g' | 'y' | 'x'

/** Green = right spot, yellow = elsewhere in the word, grey = not in it.
 *  Two passes, so a repeated letter is marked only as many times as the answer has it. */
export function score(guess: string, answer: string): Mark[] {
  const g = [...guess]
  const a = [...answer]
  const marks: Mark[] = g.map((ch, i) => (ch === a[i] ? 'g' : 'x'))
  const left = new Map<string, number>()
  a.forEach((ch, i) => marks[i] !== 'g' && left.set(ch, (left.get(ch) ?? 0) + 1))
  g.forEach((ch, i) => {
    const n = left.get(ch) ?? 0
    if (marks[i] === 'x' && n > 0) {
      marks[i] = 'y'
      left.set(ch, n - 1)
    }
  })
  return marks
}

const RANK: Record<Mark, number> = { x: 0, y: 1, g: 2 }
/** Best mark seen per letter, for colouring the keyboard. */
export function keyMarks(guesses: string[], answer: string) {
  const out: Record<string, Mark> = {}
  for (const g of guesses)
    score(g, answer).forEach((m, i) => {
      const ch = [...g][i]
      if (!out[ch] || RANK[m] > RANK[out[ch]]) out[ch] = m
    })
  return out
}

// ---- Crossword ----

export type Placed = Clue & { r: number; c: number; down: boolean; n: number }
export type Puzzle = { rows: number; cols: number; grid: (string | null)[][]; words: Placed[] }

export const cellsOf = (w: Placed) => [...w.w].map((_, k) => [w.r + (w.down ? k : 0), w.c + (w.down ? 0 : k)] as const)

function shuffle<T>(a: T[], rand: () => number) {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** One random attempt: words are added where they cross the most letters already on the board,
 *  never side by side, never running into another word, and the board stays within max × max. */
function attempt(clues: Clue[], count: number, max: number, rand: () => number) {
  const cells = new Map<string, { ch: string; across: boolean; down: boolean }>()
  const at = (r: number, c: number) => cells.get(`${r},${c}`)
  const placed: Omit<Placed, 'n'>[] = []
  let box = { r0: 0, r1: 0, c0: 0, c1: 0 }

  const fits = (w: string[], r: number, c: number, down: boolean) => {
    const [dr, dc] = down ? [1, 0] : [0, 1]
    const L = w.length
    if (at(r - dr, c - dc) || at(r + dr * L, c + dc * L)) return -1
    if (Math.max(box.r1, r + dr * (L - 1)) - Math.min(box.r0, r) >= max) return -1
    if (Math.max(box.c1, c + dc * (L - 1)) - Math.min(box.c0, c) >= max) return -1
    let cross = 0
    for (let k = 0; k < L; k++) {
      const rr = r + dr * k
      const cc = c + dc * k
      const cell = at(rr, cc)
      if (cell) {
        if (cell.ch !== w[k] || (down ? cell.down : cell.across)) return -1
        cross++
      } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1
    }
    return cross
  }
  const put = (e: Clue, w: string[], r: number, c: number, down: boolean) => {
    w.forEach((ch, k) => {
      const key = `${r + (down ? k : 0)},${c + (down ? 0 : k)}`
      const cell = cells.get(key) ?? { ch, across: false, down: false }
      cell[down ? 'down' : 'across'] = true
      cells.set(key, cell)
    })
    const r1 = r + (down ? w.length - 1 : 0)
    const c1 = c + (down ? 0 : w.length - 1)
    box = placed.length
      ? { r0: Math.min(box.r0, r), r1: Math.max(box.r1, r1), c0: Math.min(box.c0, c), c1: Math.max(box.c1, c1) }
      : { r0: r, r1, c0: c, c1 }
    placed.push({ ...e, r, c, down })
  }

  for (const e of shuffle(clues, rand)) {
    if (placed.length >= count) break
    const w = [...e.w]
    if (w.length > max) continue
    if (!placed.length) {
      put(e, w, 0, 0, rand() < 0.5)
      continue
    }
    let best: [number, number, boolean][] = []
    let most = 0
    for (const [key, cell] of cells)
      w.forEach((ch, k) => {
        if (ch !== cell.ch) return
        const [r, c] = key.split(',').map(Number)
        for (const down of [true, false]) {
          const sr = down ? r - k : r
          const sc = down ? c : c - k
          const n = fits(w, sr, sc, down)
          if (n > most) [most, best] = [n, []]
          if (n > 0 && n === most) best.push([sr, sc, down])
        }
      })
    if (best.length) put(e, w, ...best[Math.floor(rand() * best.length)])
  }
  return { placed, box }
}

/** Builds a fresh crossword from the clue list: several random attempts, keeping the fullest, most compact one. */
export function buildCrossword(clues: Clue[], { count = 8, max = 9, tries = 40, rand = Math.random } = {}): Puzzle {
  let best = attempt(clues, count, max, rand)
  const area = (b: typeof best.box) => (b.r1 - b.r0 + 1) * (b.c1 - b.c0 + 1)
  for (let i = 1; i < tries && best.placed.length < count; i++) {
    const a = attempt(clues, count, max, rand)
    if (a.placed.length > best.placed.length || (a.placed.length === best.placed.length && area(a.box) < area(best.box))) best = a
  }
  const { placed, box } = best
  const rows = box.r1 - box.r0 + 1
  const cols = box.c1 - box.c0 + 1
  const grid: (string | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null))
  const moved = placed.map((p) => ({ ...p, r: p.r - box.r0, c: p.c - box.c0, n: 0 }))
  for (const p of moved) cellsOf(p).forEach(([r, c], k) => (grid[r][c] = [...p.w][k]))
  // Numbers go left to right, top to bottom; an across and a down word starting on one cell share it.
  const starts = [...new Set(moved.map((p) => p.r * cols + p.c))].sort((a, b) => a - b)
  for (const p of moved) p.n = starts.indexOf(p.r * cols + p.c) + 1
  const words = moved.sort((a, b) => Number(a.down) - Number(b.down) || a.n - b.n)
  return { rows, cols, grid, words }
}

// ---- Word Snake: a grid completely filled by hidden words, each one a path of neighbouring cells ----

export type Cell = readonly [number, number]
export type Snake = { rows: number; cols: number; grid: string[][]; words: (Clue & { path: Cell[] })[] }

/** A random path through every cell once: always step to the neighbour with the fewest free exits
 *  (random tie-break), backtracking when stuck. */
function tour(rows: number, cols: number, rand: () => number): Cell[] | null {
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false))
  const path: Cell[] = []
  let budget = 5000
  const free = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols && !seen[r][c]
  const exits = (r: number, c: number): Cell[] => ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as Cell[]).filter(([a, b]) => free(a, b))
  const walk = (r: number, c: number): boolean => {
    seen[r][c] = true
    path.push([r, c])
    if (path.length === rows * cols) return true
    if (--budget > 0)
      for (const [a, b] of shuffle(exits(r, c), rand).sort((x, y) => exits(...x).length - exits(...y).length))
        if (walk(a, b)) return true
    seen[r][c] = false
    path.pop()
    return false
  }
  return walk(Math.floor(rand() * rows), Math.floor(rand() * cols)) ? path : null
}

/** Words whose lengths add up to exactly n letters. */
function fillWith(clues: Clue[], n: number, rand: () => number): Clue[] | null {
  const pool = shuffle(clues.filter((c) => c.w.length >= 3 && c.w.length <= 8), rand)
  const out: Clue[] = []
  let left = n
  for (const c of pool) {
    const L = [...c.w].length
    if (L === left || left - L >= 3) {
      out.push(c)
      left -= L
      if (!left) return out
    }
  }
  return null
}

export function buildSnake(clues: Clue[], { rows = 7, cols = 6, rand = Math.random } = {}): Snake {
  for (;;) {
    const path = tour(rows, cols, rand)
    const picked = path && fillWith(clues, rows * cols, rand)
    if (!path || !picked) continue
    const grid = Array.from({ length: rows }, () => Array<string>(cols).fill(''))
    let i = 0
    const words = picked.map((c) => {
      const p = path.slice(i, (i += [...c.w].length))
      p.forEach(([r, col], k) => (grid[r][col] = [...c.w][k]))
      return { ...c, path: p }
    })
    return { rows, cols, grid, words }
  }
}

// Mini crossword: a small, tightly packed grid in a different shape every game, 4 to 7 cells a side,
// with black squares at the edges or in the middle. The shapes (shapes.ts) were picked offline from every
// legal shape: only the ones both word lists fill quickly made the cut.
// Every run of white cells is a 3–5 letter word, or a single cell that the other direction covers.
type Slot = { r: number; c: number; down: boolean; len: number }
const STAIRS = ['##...', '#....', '.....', '....#', '...##']

/** The across and down words of a shape ('#' black, '.' white), or null if it breaks the rules above. */
export function slotsOf(shape: string[]): Slot[] | null {
  const R = shape.length, C = shape[0].length
  const white = (r: number, c: number) => r >= 0 && c >= 0 && r < R && c < C && shape[r][c] === '.'
  const slots: Slot[] = []
  const inWord = new Set<string>()
  let unchecked = 0
  for (const down of [false, true])
    for (let i = 0; i < (down ? C : R); i++)
      for (let k = 0; k < (down ? R : C); ) {
        const [r, c] = down ? [k, i] : [i, k]
        if (!white(r, c)) { k++; continue }
        let len = 0
        while (down ? white(r + len, c) : white(r, c + len)) len++
        if (len === 2 || len > 5) return null
        if (len >= 3) {
          slots.push({ r, c, down, len })
          for (let j = 0; j < len; j++) inWord.add(down ? `${r + j},${c}` : `${r},${c + j}`)
        } else unchecked++
        k += len
      }
  let whites = 0
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (white(r, c)) whites++
  // No row or column all black (the grid would really be smaller), and never all white: that's a
  // word square, which a list of everyday words almost never fills.
  if (whites === R * C || shape.some((row) => !row.includes('.')) || [...shape[0]].some((_, c) => shape.every((row) => row[c] === '#'))) return null
  // Every white cell in a word, few cells checked only one way, and enough letters to be a puzzle.
  if (inWord.size !== whites || unchecked > (R * C > 36 ? 4 : 2) || whites < Math.max(R * C * 0.62, Math.min(14, R * C - 4))) return null
  // Every row and every column holds a word, so the grid reads as one tight block.
  for (let r = 0; r < R; r++) if (!slots.some((s) => !s.down && s.r === r)) return null
  for (let c = 0; c < C; c++) if (!slots.some((s) => s.down && s.c === c)) return null
  // All in one piece.
  const first = [...inWord][0], seen = new Set([first]), todo = [first]
  while (todo.length) {
    const [r, c] = todo.pop()!.split(',').map(Number)
    for (const [a, b] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]])
      if (white(a, b) && !seen.has(`${a},${b}`)) { seen.add(`${a},${b}`); todo.push(`${a},${b}`) }
  }
  return seen.size === whites ? slots : null
}

const memos = new WeakMap<Clue[], Map<string, { list: string[]; letters: Set<string>[] }>>()

/** Fills a tight grid by backtracking: always the slot with the fewest fitting words first. */
/** `avoid`: words to leave out this time (the last few games' answers), so grids don't repeat. */
export function buildMini(clues: Clue[], { rand = Math.random, tries = 40, budget = 300, avoid = new Set<string>(), fixed = undefined as string[] | undefined } = {}): Puzzle {
  const pool = new Map<string, Clue>()
  for (const c of clues) if (c.w.length >= 3 && c.w.length <= 5 && !pool.has(c.w)) pool.set(c.w, c)
  const byLen = new Map<number, string[]>()
  for (const w of pool.keys()) byLen.set(w.length, [...(byLen.get(w.length) ?? []), w])

  // Pattern lookups are kept between games for the same word list, so later builds start warm.
  let memo = memos.get(clues)
  if (!memo) memos.set(clues, (memo = new Map()))
  for (let t = 0; t < tries; t++) {
    const rows = fixed ?? SHAPES[Math.floor(rand() * SHAPES.length)].split('/')
    const slots = slotsOf(rows)!
    const R = rows.length, C = rows[0].length
    const g: string[][] = rows.map((r) => [...r].map(() => ''))
    const at = (s: Slot, k: number) => (s.down ? [s.r + k, s.c] : [s.r, s.c + k]) as [number, number]
    // Where each letter of a slot is crossed: [other slot, its position], or null for a cell checked one way.
    const cross = slots.map((s) => [...Array(s.len)].map((_, k) => {
      const [r, c] = at(s, k)
      const j = slots.findIndex((o) => o.down !== s.down && (o.down ? o.c === c && r >= o.r && r < o.r + o.len : o.r === r && c >= o.c && c < o.c + o.len))
      return j < 0 ? null : ([j, slots[j].down ? r - slots[j].r : c - slots[j].c] as const)
    }))
    // Words matching a slot's current letters, and which letters each position can still take.
    const fits = (s: Slot) => {
      const pat = [...Array(s.len)].map((_, k) => { const [r, c] = at(s, k); return g[r][c] || '.' }).join('')
      let hit = memo.get(pat)
      if (!hit) {
        const list = (byLen.get(s.len) ?? []).filter((w) => [...w].every((ch, k) => pat[k] === '.' || pat[k] === ch))
        hit = { list, letters: [...Array(s.len)].map((_, k) => new Set(list.map((w) => w[k]))) }
        memo.set(pat, hit)
      }
      return hit
    }
    const used = new Set(avoid)
    const chosen = new Map<number, string>()
    let steps = 0
    const solve = (): boolean => {
      if (chosen.size === slots.length) return true
      if (++steps > budget) return false
      const open = slots.map((s, i) => (chosen.has(i) ? null : fits(s)))
      let best = -1
      for (let i = 0; i < slots.length; i++) {
        const f = open[i]
        if (!f) continue
        if (!f.list.length) return false
        // A cell where the across and down words have no letter in common is a dead end already.
        for (const [k, x] of cross[i].entries()) {
          const o = x && open[x[0]]
          if (o && ![...f.letters[k]].some((ch) => o.letters[x[1]].has(ch))) return false
        }
        if (best < 0 || f.list.length < open[best]!.list.length) best = i
      }
      const s = slots[best]
      const ok = (w: string) => !used.has(w) && cross[best].every((x, k) => !x || !open[x[0]] || open[x[0]]!.letters[x[1]].has(w[k]))
      // A dozen random fitting candidates is plenty; checking a thousand-word list at every step is not.
      const all = open[best]!.list
      const some = all.length <= 60 ? shuffle(all.filter(ok), rand).slice(0, 12)
        : [...new Set(Array.from({ length: 60 }, () => all[Math.floor(rand() * all.length)]))].filter(ok).slice(0, 12)
      for (const w of some) {
        const before = [...w].map((_, k) => { const [r, c] = at(s, k); return g[r][c] })
        ;[...w].forEach((ch, k) => { const [r, c] = at(s, k); g[r][c] = ch })
        used.add(w); chosen.set(best, w)
        if (solve()) return true
        used.delete(w); chosen.delete(best)
        before.forEach((ch, k) => { const [r, c] = at(s, k); g[r][c] = ch })
      }
      return false
    }
    if (!solve()) continue

    // Number cells the usual way: left to right, top to bottom; across words first, then down.
    const starts = [...new Set(slots.map((s) => s.r * C + s.c))].sort((a, b) => a - b)
    const words = slots
      .map((s, i) => ({ ...pool.get(chosen.get(i)!)!, r: s.r, c: s.c, down: s.down, n: starts.indexOf(s.r * C + s.c) + 1 }))
      .sort((a, b) => +a.down - +b.down || a.n - b.n)
    return { rows: R, cols: C, grid: g.map((row, r) => row.map((ch, c) => (rows[r][c] === '#' ? null : ch))), words }
  }
  // Out of luck: allow recent words again, and last of all the classic staircase, which always fills.
  if (avoid.size) return buildMini(clues, { rand, tries: 30, budget })
  if (!fixed) return buildMini(clues, { rand, tries: 40, budget: 3000, fixed: rand() < 0.5 ? STAIRS : STAIRS.map((r) => [...r].reverse().join('')) })
  throw new Error('no mini crossword fits these words')
}
