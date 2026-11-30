// Five Letters and Crossword: pure logic, no UI.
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
