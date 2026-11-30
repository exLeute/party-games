import { describe, expect, it } from 'vitest'
import { applyTurn, buildDeck, defaultOptions, draw, newGame, pool, roundPoints, winner, type WordData } from './game'

const data: WordData = {
  animals: { easy: ['cat', 'dog'], medium: ['otter'], hard: ['axolotl'] },
  food: { easy: ['bread', 'cat'] },
  adult: { easy: ['hangover'] },
}

const opts = (over = {}) => ({ ...defaultOptions('alias', ['A', 'B']), ...over })

describe('pool', () => {
  it('filters by difficulty and theme, dedupes, hides adult unless enabled', () => {
    expect(pool(data, { difficulty: 'easy', themes: ['animals', 'food'], adult: false }).map((w) => w.w)).toEqual(['cat', 'dog', 'bread'])
    expect(pool(data, { difficulty: 'easy', themes: ['food'], adult: true }).map((w) => w.w)).toEqual(['bread', 'cat', 'hangover'])
    expect(pool(data, { difficulty: 'roulette', themes: ['animals'], adult: false })).toHaveLength(4)
  })
})

describe('deck', () => {
  it('draws unseen words first and refills when empty', () => {
    const words = pool(data, { difficulty: 'easy', themes: ['animals'], adult: false })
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
})
