// Pure game rules: no DOM, no storage. Covered by game.test.ts.

export type GameId = 'alias' | 'charades' | 'letter' | 'hat' | 'forehead' | 'laugh'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type DifficultyMode = Difficulty | 'roulette'
export type WordData = Record<string, Partial<Record<Difficulty, string[]>>>

export interface Word { w: string; d: Difficulty; theme: string }

export interface Options {
  teams: string[]
  players?: string[][] // optional names per team; the explainer rotates through them
  roundSeconds: number
  unlimited?: boolean // no clock: the explainer ends the turn
  perTurn?: number // One Letter: words to explain each turn
  targetScore: number
  rounds?: number // Don't Laugh: turns per team, then the most points wins
  difficulty: DifficultyMode
  themes: string[] // may include ADULT_THEME, which is off unless picked
  skipPenalty: boolean
  lastWord: boolean
  equalTurns: boolean
}

export interface Played { word: Word; got: boolean; ms?: number } // ms: how long the word took

/** Best result so far: `who` is the explainer's name, or the team name when no players are set. */
export interface Best { who: string; team: number; n: number }
/** Totals per explainer (or per team when no names are set), for the awards. `fast` is the quickest word in ms, 0 = none. */
export interface Person { who: string; team: number; got: number; skip: number; time: number; fast: number }
export interface Stats { bestRound: Best | null; bestStreak: Best | null; missed: string[]; people?: Record<string, Person> }

/** Hat: everyone's words go in once, then come out three times (explain, act, one word). */
export interface Hat { words: Word[]; left: Word[]; stage: number; ready: boolean }
export const HAT_STAGES = 3

export interface GameState {
  id: GameId
  o: Options
  scores: number[]
  turns: number[] // turns played per team
  team: number // whose turn is next
  deck: Word[]
  lang?: string // language the deck was built in
  stats?: Stats // missing in games saved before records existed
  hat?: Hat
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
export const isAdult = (o: Pick<Options, 'themes'>) => o.themes.includes(ADULT_THEME)

export const POINTS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 }

export function themesFor(id: GameId): string[] {
  if (id === 'laugh') return [] // plays its own prompts, not the word themes
  return THEMES.filter((t) => id !== 'charades' || t.charades).map((t) => t.id)
}

export function defaultOptions(id: GameId, teamNames: string[]): Options {
  return {
    teams: teamNames.slice(0, 2),
    players: [[], []],
    roundSeconds: id === 'charades' ? 90 : 60,
    rounds: 3,
    targetScore: id === 'alias' || id === 'hat' ? 30 : 20,
    difficulty: 'medium',
    themes: themesFor(id),
    skipPenalty: id === 'alias',
    unlimited: false,
    perTurn: 5,
    lastWord: id === 'alias',
    equalTurns: true,
  }
}

export function pool(data: WordData, o: Pick<Options, 'difficulty' | 'themes'>): Word[] {
  const themes = o.themes
  const levels: Difficulty[] = o.difficulty === 'roulette' ? ['easy', 'medium', 'hard'] : [o.difficulty]
  const out: Word[] = []
  const seen = new Set<string>()
  for (const theme of themes)
    for (const d of levels)
      for (const w of data[theme]?.[d] ?? [])
        if (!seen.has(w)) { seen.add(w); out.push({ w, d, theme }) }
  return out
}

/** One Letter: starting letters with plenty of everyday words, so explaining stays possible. */
export const LETTERS: Record<string, string> = { en: 'abcdfghlmnoprstw', uk: 'абвгдзклмнопрсту' }
export function pickLetter(lang: string, prev: string | null, rnd = Math.random): string {
  const ls = [...LETTERS[lang]].filter((l) => l !== prev)
  return ls[Math.floor(rnd() * ls.length)]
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
  const g: GameState = { id, o, scores: o.teams.map(() => 0), turns: o.teams.map(() => 0), team: 0, deck }
  if (id === 'hat') g.hat = { words: [], left: [], stage: 0, ready: false }
  return g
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

function tally(people: Record<string, Person> = {}, who: string, team: number, played: Played[]) {
  const key = `${team}:${who}`
  const p = people[key] ?? { who, team, got: 0, skip: 0, time: 0, fast: 0 }
  const got = played.filter((x) => x.got)
  const times = got.map((x) => x.ms ?? 0).filter((ms) => ms > 0)
  const fast = Math.min(p.fast || Infinity, ...times)
  return {
    ...people,
    [key]: {
      ...p,
      got: p.got + got.length,
      skip: p.skip + played.length - got.length,
      time: p.time + times.reduce((a, b) => a + b, 0),
      fast: Number.isFinite(fast) ? fast : 0,
    },
  }
}

/** Applies a finished turn. `lastWordTeam` is who guessed the shared last word (null = nobody). */
export function applyTurn(g: GameState, played: Played[], last: Word | null, lastWordTeam: number | null, rnd = Math.random): GameState {
  const scores = g.scores.slice()
  scores[g.team] += roundPoints(played, g.o)
  if (last && lastWordTeam !== null) scores[lastWordTeam] += wordPoints(last, g.o)
  const who = explainer(g) ?? g.o.teams[g.team]
  const st = g.stats ?? { bestRound: null, bestStreak: null, missed: [] }
  const stats: Stats = {
    bestRound: record(st.bestRound, who, g.team, played.filter((p) => p.got).length),
    bestStreak: record(st.bestStreak, who, g.team, longestStreak(played)),
    missed: [...st.missed, ...played.filter((p) => !p.got).map((p) => p.word.w)],
    people: tally(st.people, who, g.team, played),
  }
  const turns = g.turns.slice()
  turns[g.team]++
  let hat = g.hat
  if (hat) {
    // Guessed words leave the hat; when it is empty, every word goes back in for the next stage.
    const got = new Set(played.filter((p) => p.got).map((p) => p.word.w))
    const left = hat.left.filter((w) => !got.has(w.w))
    hat = left.length ? { ...hat, left } : { ...hat, left: shuffle(hat.words, rnd), stage: hat.stage + 1 }
  }
  return { ...g, scores, turns, stats, hat, team: (g.team + 1) % g.o.teams.length }
}

/** Next word from the hat: one not shown yet this turn, else a skipped one again; null when the hat is empty. */
export function drawHat(g: GameState, played: Played[], rnd = Math.random): Word | null {
  const got = new Set(played.filter((p) => p.got).map((p) => p.word.w))
  const left = (g.hat?.left ?? []).filter((w) => !got.has(w.w))
  if (!left.length) return null
  const shown = new Set(played.map((p) => p.word.w))
  const fresh = left.filter((w) => !shown.has(w.w))
  const from = fresh.length ? fresh : left
  return from[Math.floor(rnd() * from.length)]
}

/** Winner index, or null to keep playing (nobody at target, unequal turns, or a tie at the top). */
export function winner(g: GameState): number | null {
  const top = Math.max(...g.scores)
  // The hat ends after its last stage, whatever the scores (a tie is shown as a draw).
  if (g.hat) return g.hat.stage >= HAT_STAGES ? g.scores.indexOf(top) : null
  // Don't Laugh ends after a set number of turns each, so every team performs equally often (a tie is a draw).
  if (g.id === 'laugh') return Math.min(...g.turns) >= (g.o.rounds ?? 3) ? g.scores.indexOf(top) : null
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
