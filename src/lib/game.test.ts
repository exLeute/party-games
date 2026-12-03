import { describe, expect, it } from 'vitest'
import { applyTurn, buildDeck, defaultOptions, draw, drawHat, explainer, LETTERS, pickLetter, guessers, longestStreak, newGame, pool, roundPoints, winner, type Played, type WordData } from './game'

const data: WordData = {
  animals: { easy: ['cat', 'dog'], medium: ['otter'], hard: ['axolotl'] },
  food: { easy: ['bread', 'cat'] },
  adult: { easy: ['hangover'] },
}

const opts = (over = {}) => ({ ...defaultOptions('alias', ['A', 'B']), ...over })

describe('pool', () => {
  it('filters by difficulty and theme, dedupes; adult words only as a picked theme', () => {
    expect(pool(data, { difficulty: 'easy', themes: ['animals', 'food'] }).map((w) => w.w)).toEqual(['cat', 'dog', 'bread'])
    expect(pool(data, { difficulty: 'easy', themes: ['food', 'adult'] }).map((w) => w.w)).toEqual(['bread', 'cat', 'hangover'])
    expect(pool(data, { difficulty: 'roulette', themes: ['animals'] })).toHaveLength(4)
  })
})

describe('deck', () => {
  it('draws unseen words first and refills when empty', () => {
    const words = pool(data, { difficulty: 'easy', themes: ['animals'] })
    const g = newGame('alias', opts(), buildDeck(words, new Set(['cat'])))
    expect(draw(g, words).w).toBe('dog')
    expect(draw(g, words).w).toBe('cat')
    expect(['cat', 'dog']).toContain(draw(g, words).w) // refilled
  })
})

describe('scoring', () => {
  const w = (d: 'easy' | 'hard') => ({ w: 'x', d, theme: 'animals' })
  it('skip penalty and roulette points', () => {
    const played = [{ word: w('hard'), got: true }, { word: w('easy'), got: false }]
    expect(roundPoints(played, opts())).toBe(0)
    expect(roundPoints(played, opts({ skipPenalty: false }))).toBe(1)
    expect(roundPoints(played, opts({ difficulty: 'roulette' }))).toBe(2)
  })

  it('last word can go to another team; turn passes on', () => {
    const g = applyTurn(newGame('alias', opts(), []), [{ word: w('easy'), got: true }], w('easy'), 1)
    expect(g.scores).toEqual([1, 1])
    expect(g.turns).toEqual([1, 0])
    expect(g.team).toBe(1)
  })
})

describe('winner', () => {
  const g = (scores: number[], turns: number[], over = {}) => ({ ...newGame('alias', opts({ targetScore: 10, ...over }), []), scores, turns })
  it('waits for equal turns and breaks no ties', () => {
    expect(winner(g([10, 3], [1, 0]))).toBeNull()
    expect(winner(g([10, 3], [1, 1]))).toBe(0)
    expect(winner(g([10, 3], [1, 0], { equalTurns: false }))).toBe(0)
    expect(winner(g([12, 12], [2, 2]))).toBeNull()
    expect(winner(g([9, 3], [2, 2]))).toBeNull()
  })
  it("ends Don't Laugh after the set rounds, whatever the scores", () => {
    const l = (scores: number[], turns: number[]) => ({ ...newGame('laugh', opts({ rounds: 2 }), []), scores, turns })
    expect(winner(l([9, 3], [2, 1]))).toBeNull()
    expect(winner(l([3, 9], [2, 2]))).toBe(1)
    expect(winner(l([0, 0], [2, 2]))).toBe(0) // a draw: the winner screen shows the tie
  })
})

describe('players and records', () => {
  const w = (got: boolean): Played => ({ word: { w: got ? 'yes' : 'no', d: 'easy', theme: 'animals' }, got })

  it('rotates the explainer each turn of that team', () => {
    let g = newGame('alias', opts({ players: [['Ann', 'Bob', 'Cat'], []] }), [])
    expect([explainer(g), guessers(g)]).toEqual(['Ann', ['Bob', 'Cat']])
    g = applyTurn(g, [], null, null) // team A done
    expect(explainer(g)).toBeNull() // team B has no names
    g = applyTurn(g, [], null, null)
    expect(explainer(g)).toBe('Bob')
  })

  it('tracks best round, longest streak and missed words', () => {
    expect(longestStreak([w(true), w(true), w(false), w(true), w(true), w(true)])).toBe(3)
    let g = newGame('alias', opts({ players: [['Ann'], []] }), [])
    g = applyTurn(g, [w(true), w(true), w(false)], null, null)
    g = applyTurn(g, [w(true)], null, null)
    expect(g.stats).toMatchObject({ bestRound: { who: 'Ann', team: 0, n: 2 }, bestStreak: { who: 'Ann', team: 0, n: 2 }, missed: ['no'] })
  })
})

describe('hat', () => {
  const W = (w: string) => ({ w, d: 'easy' as const, theme: 'hat' })
  const start = () => {
    const g = newGame('hat', { ...defaultOptions('hat', ['A', 'B']) }, [])
    g.hat!.words = [W('a'), W('b'), W('c')]
    g.hat!.left = g.hat!.words.slice()
    g.hat!.ready = true
    return g
  }

  it('draws unshown words first, then skipped ones, then runs dry', () => {
    const g = start()
    const played: Played[] = []
    for (let i = 0; i < 3; i++) played.push({ word: drawHat(g, played)!, got: i !== 1 })
    expect(new Set(played.map((p) => p.word.w)).size).toBe(3) // all three once before any repeat
    expect(drawHat(g, played)!.w).toBe(played[1].word.w) // only the skipped one is left
    played.push({ word: played[1].word, got: true })
    expect(drawHat(g, played)).toBeNull()
  })

  it('guessed words leave; an empty hat refills for the next stage; three stages end it', () => {
    let g = start()
    g = applyTurn(g, [{ word: W('a'), got: true }, { word: W('b'), got: false }], null, null)
    expect(g.hat!.left.map((w) => w.w).sort()).toEqual(['b', 'c'])
    expect(g.hat!.stage).toBe(0)
    for (let stage = 1; stage <= 3; stage++) {
      g = applyTurn(g, g.hat!.left.map((word) => ({ word, got: true })), null, null)
      expect(g.hat!.stage).toBe(stage)
      expect(g.hat!.left).toHaveLength(3)
    }
    expect(winner(g)).not.toBeNull()
  })

  it('keeps per-explainer totals for the awards', () => {
    let g = start()
    g = applyTurn(g, [{ word: W('a'), got: true, ms: 1500 }, { word: W('b'), got: true, ms: 900 }, { word: W('c'), got: false }], null, null)
    expect(g.stats!.people!['0:A']).toEqual({ who: 'A', team: 0, got: 2, skip: 1, time: 2400, fast: 900 })
  })
})

describe('one letter', () => {
  it('never repeats the previous letter and stays in the list', () => {
    for (const lang of ['en', 'uk']) {
      let prev: string | null = null
      for (let i = 0; i < 50; i++) {
        const l = pickLetter(lang, prev)
        expect(LETTERS[lang]).toContain(l)
        expect(l).not.toBe(prev)
        prev = l
      }
    }
  })
})
