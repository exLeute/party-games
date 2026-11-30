// Pure game rules: no DOM, no storage. Covered by game.test.ts.

export type GameId = 'alias' | 'charades'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type DifficultyMode = Difficulty | 'roulette'
export type WordData = Record<string, Partial<Record<Difficulty, string[]>>>

export interface Word { w: string; d: Difficulty; theme: string }

export interface Options {
  teams: string[]
  players?: string[][] // optional names per team; the explainer rotates through them
  roundSeconds: number
  targetScore: number
  difficulty: DifficultyMode
  themes: string[]
  adult: boolean
  skipPenalty: boolean
  lastWord: boolean
  equalTurns: boolean
}

export interface Played { word: Word; got: boolean }

/** Best result so far: `who` is the explainer's name, or the team name when no players are set. */
export interface Best { who: string; team: number; n: number }
export interface Stats { bestRound: Best | null; bestStreak: Best | null; missed: string[] }

export interface GameState {
  id: GameId
  o: Options
  scores: number[]
  turns: number[] // turns played per team
  team: number // whose turn is next
  deck: Word[]
  lang?: string // language the deck was built in
  stats?: Stats // missing in games saved before records existed
}

// `charades: false` themes are too abstract to act out.
export const THEMES = [
  { id: 'animals', charades: true },
  { id: 'food', charades: true },
  { id: 'home', charades: true },
  { id: 'places', charades: true },
  { id: 'professions', charades: true },
  { id: 'nature', charades: true },
  { id: 'sport', charades: true },
  { id: 'actions', charades: true },
  { id: 'body', charades: true },
  { id: 'clothes', charades: true },
  { id: 'transport', charades: true },
  { id: 'tools', charades: true },
  { id: 'tech', charades: true },
  { id: 'arts', charades: true },
  { id: 'school', charades: true },
  { id: 'fantasy', charades: true },
  { id: 'holidays', charades: true },
  { id: 'emotions', charades: true },
  { id: 'hobbies', charades: true },
  { id: 'ideas', charades: false },
] as const

/** Parses word files: lines `easy: a, b, c` (also medium/hard); lines without a label continue the last one. */
export function parseWords(files: Record<string, string>): WordData {
  const data: WordData = {}
  for (const [path, text] of Object.entries(files)) {
    const theme = path.split('/').pop()!.replace(/\.txt$/, '')
    const t: Partial<Record<Difficulty, string[]>> = (data[theme] = {})
    let d: Difficulty | null = null
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*(easy|medium|hard)\s*:(.*)$/)
      if (m) d = m[1] as Difficulty
      if (!d) continue
      for (const w of (m ? m[2] : line).split(',')) {
        const s = w.trim()
        if (s) (t[d] ??= []).push(s)
      }
    }
  }
  return data
}
export const ADULT_THEME = 'adult'

export const POINTS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 }

export function themesFor(id: GameId): string[] {
  return THEMES.filter((t) => id === 'alias' || t.charades).map((t) => t.id)
}

export function defaultOptions(id: GameId, teamNames: string[]): Options {
  return {
    teams: teamNames.slice(0, 2),
    players: [[], []],
    roundSeconds: id === 'alias' ? 60 : 90,
    targetScore: id === 'alias' ? 30 : 20,
    difficulty: 'medium',
    themes: themesFor(id),
    adult: false,
    skipPenalty: id === 'alias',
    lastWord: id === 'alias',
    equalTurns: true,
  }
}

export function pool(data: WordData, o: Pick<Options, 'difficulty' | 'themes' | 'adult'>): Word[] {
  const themes = o.adult ? [...o.themes, ADULT_THEME] : o.themes
  const levels: Difficulty[] = o.difficulty === 'roulette' ? ['easy', 'medium', 'hard'] : [o.difficulty]
  const out: Word[] = []
  const seen = new Set<string>()
  for (const theme of themes)
    for (const d of levels)
      for (const w of data[theme]?.[d] ?? [])
        if (!seen.has(w)) { seen.add(w); out.push({ w, d, theme }) }
  return out
}

export function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const r = a.slice()
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** Deck is drawn with pop(), so words not seen in earlier games go last in the array (drawn first). */
export function buildDeck(words: Word[], seen: Set<string>, rnd = Math.random): Word[] {
  const fresh = words.filter((w) => !seen.has(w.w))
  const old = words.filter((w) => seen.has(w.w))
  return [...shuffle(old, rnd), ...shuffle(fresh, rnd)]
}

export function newGame(id: GameId, o: Options, deck: Word[]): GameState {
  return { id, o, scores: o.teams.map(() => 0), turns: o.teams.map(() => 0), team: 0, deck }
}

export function wordPoints(w: Word, o: Options): number {
  return o.difficulty === 'roulette' ? POINTS[w.d] : 1
}

export function roundPoints(played: Played[], o: Options): number {
  let p = 0
  for (const x of played) p += x.got ? wordPoints(x.word, o) : o.skipPenalty ? -1 : 0
  return p
}

/** Who explains/acts for `team` this turn, or null when the team has no player names. */
export function explainer(g: GameState, team = g.team): string | null {
  const ps = g.o.players?.[team] ?? []
  return ps.length ? ps[g.turns[team] % ps.length] : null
}

/** The rest of the team, who guess while `explainer` explains. */
export function guessers(g: GameState, team = g.team): string[] {
  const ps = g.o.players?.[team] ?? []
  const who = explainer(g, team)
  return ps.filter((p, i) => p !== who || i !== g.turns[team] % ps.length)
}

export function longestStreak(played: Played[]): number {
  let best = 0, run = 0
  for (const p of played) best = Math.max(best, (run = p.got ? run + 1 : 0))
  return best
}

function record(prev: Best | null, who: string, team: number, n: number): Best | null {
  return n > 0 && n > (prev?.n ?? 0) ? { who, team, n } : prev
}

/** Applies a finished turn. `lastWordTeam` is who guessed the shared last word (null = nobody). */
export function applyTurn(g: GameState, played: Played[], last: Word | null, lastWordTeam: number | null): GameState {
  const scores = g.scores.slice()
  scores[g.team] += roundPoints(played, g.o)
  if (last && lastWordTeam !== null) scores[lastWordTeam] += wordPoints(last, g.o)
  const who = explainer(g) ?? g.o.teams[g.team]
  const st = g.stats ?? { bestRound: null, bestStreak: null, missed: [] }
  const stats: Stats = {
    bestRound: record(st.bestRound, who, g.team, played.filter((p) => p.got).length),
    bestStreak: record(st.bestStreak, who, g.team, longestStreak(played)),
    missed: [...st.missed, ...played.filter((p) => !p.got).map((p) => p.word.w)],
  }
  const turns = g.turns.slice()
  turns[g.team]++
  return { ...g, scores, turns, stats, team: (g.team + 1) % g.o.teams.length }
}

/** Winner index, or null to keep playing (nobody at target, unequal turns, or a tie at the top). */
export function winner(g: GameState): number | null {
  const top = Math.max(...g.scores)
  if (top < g.o.targetScore) return null
  if (g.o.equalTurns && g.turns.some((t) => t !== g.turns[0])) return null
  const leaders = g.scores.filter((s) => s === top).length
  return leaders === 1 ? g.scores.indexOf(top) : null
}

/** Draws the next word, refilling from the full pool when the deck runs out. */
export function draw(g: GameState, all: Word[], rnd = Math.random): Word {
  if (g.deck.length === 0) g.deck = shuffle(all, rnd)
  return g.deck.pop()!
}
