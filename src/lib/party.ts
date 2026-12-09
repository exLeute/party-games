// Pure rules for the player games (Impostor, Word Bomb, Mind Meld, Three in Five): no DOM, no storage.
// Covered by party.test.ts.

export type Scores = Record<string, number>

export const pick = <T>(a: readonly T[], rnd = Math.random): T => a[Math.floor(rnd() * a.length)]

/** The players plus a name typed but not added yet, unless it repeats one (case ignored) or the table is full. */
export function seat(players: string[], draft: string, max = Infinity): string[] {
  const name = draft.trim()
  const key = (x: string) => x.trim().toLocaleLowerCase()
  return name && players.length < max && !players.some((p) => key(p) === key(name)) ? [...players, name] : players
}

/** A random item not used yet this session; once all are used, any item again. */
export function fresh<T>(list: readonly T[], used: Iterable<T>, rnd = Math.random): T {
  const u = new Set(used)
  const left = list.filter((x) => !u.has(x))
  return pick(left.length ? left : list, rnd)
}

/** Players sorted by score, best first; ties keep the seating order. */
export function ranking(players: string[], scores: Scores): { name: string; score: number }[] {
  return players.map((name) => ({ name, score: scores[name] ?? 0 })).sort((a, b) => b.score - a.score)
}

export function addPoints(scores: Scores, names: string[], n: number): Scores {
  const s = { ...scores }
  for (const name of names) s[name] = (s[name] ?? 0) + n
  return s
}

// Impostor

/** More impostors only when there are enough players to still catch them. */
export const maxImpostors = (players: number) => (players >= 9 ? 3 : players >= 6 ? 2 : 1)

export function pickImpostors(players: number, count: number, rnd = Math.random): number[] {
  const idx = Array.from({ length: players }, (_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx.slice(0, Math.min(count, maxImpostors(players))).sort((a, b) => a - b)
}

export const CREW_POINTS = 1
export const IMPOSTOR_POINTS = 2

/** Crew win: every crew member scores. Impostors win: every impostor scores more, since they are outnumbered. */
export function impostorRound(players: string[], impostors: number[], crewWon: boolean, scores: Scores): Scores {
  const bad = new Set(impostors)
  return crewWon
    ? addPoints(scores, players.filter((_, i) => !bad.has(i)), CREW_POINTS)
    : addPoints(scores, players.filter((_, i) => bad.has(i)), IMPOSTOR_POINTS)
}

// Word Bomb

export type Fuse = 'short' | 'normal' | 'long'
export const FUSES: Record<Fuse, [number, number]> = { short: [12, 25], normal: [20, 45], long: [35, 70] }

/** Hidden fuse length in ms, anywhere in the range for the chosen setting. */
export const fuseMs = (f: Fuse, rnd = Math.random) => {
  const [a, b] = FUSES[f]
  return Math.round((a + (b - a) * rnd()) * 1000)
}

/** Gap between ticks: calm at first, frantic near the end, so the table hears the danger building. */
export const tickGap = (progress: number) => Math.round(900 - 720 * Math.min(1, Math.max(0, progress)) ** 1.6)

/** Next player still in the game after `from`, going round the circle. */
export function nextAlive(lives: number[], from: number): number {
  for (let k = 1; k <= lives.length; k++) {
    const i = (from + k) % lives.length
    if (lives[i] > 0) return i
  }
  return from
}

/** Two-letter chunks that many words contain, for "a word with …" prompts. */
export function chunks(words: string[], min = 30): string[] {
  const count = new Map<string, number>()
  for (const w of new Set(words.map((x) => x.toLocaleLowerCase()))) {
    if (!/^\p{L}+$/u.test(w)) continue // single words only
    const seen = new Set<string>()
    for (let i = 0; i + 2 <= w.length; i++) seen.add(w.slice(i, i + 2))
    for (const c of seen) count.set(c, (count.get(c) ?? 0) + 1)
  }
  return [...count].filter(([, n]) => n >= min).map(([c]) => c).sort()
}

// Topics: one plain list shared by Word Bomb (broad ones only) and Three in Five.

export interface Topics { wide: string[]; narrow: string[]; adult: string[] }

/** `[wide]` topics have dozens of answers, `[narrow]` ones just enough for three, `[adult]` is 18+. */
export function parseTopics(text: string): Topics {
  const t: Topics = { wide: [], narrow: [], adult: [] }
  let sec: keyof Topics | null = null
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const m = line.match(/^\[(wide|narrow|adult)\]$/)
    if (m) sec = m[1] as keyof Topics
    else if (sec && !t[sec].includes(line)) t[sec].push(line)
  }
  return t
}

// Mind Meld

/** Every pair once; the pair whose players have waited longest goes next, so nobody plays twice in a row when it can be helped. */
export function pairs(n: number): [number, number][] {
  const all: [number, number][] = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) all.push([a, b])
  const last = Array<number>(n).fill(-1) // turn each player last played
  const out: [number, number][] = []
  while (all.length) {
    let best = 0
    const wait = ([a, b]: [number, number]) => Math.max(last[a], last[b]) * n + last[a] + last[b]
    for (let i = 1; i < all.length; i++) if (wait(all[i]) < wait(all[best])) best = i
    const [p] = all.splice(best, 1)
    last[p[0]] = last[p[1]] = out.length
    out.push(p)
  }
  return out
}
// Three in Five

/** Winner once everyone has had the same number of turns: the single leader at or above the target. */
export function roundWinner(players: string[], scores: Scores, turns: number, target: number): string | null {
  if (turns % players.length !== 0) return null
  const [a, b] = ranking(players, scores)
  return a.score >= target && a.score > (b?.score ?? -1) ? a.name : null
}

// Truth or Dare

/** Puts another player's name where a card says {someone}; never the player whose turn it is. */
export function withSomeone(text: string, players: string[], who: string, rnd = Math.random): string {
  if (!text.includes('{someone}')) return text
  const others = players.filter((p) => p !== who)
  return text.replaceAll('{someone}', pick(others.length ? others : players, rnd))
}
