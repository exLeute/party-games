import { describe, expect, it } from 'vitest'
import { awards } from './awards'
import type { Stats } from './game'

const stats: Stats = {
  bestRound: null,
  bestStreak: { who: 'Ann', team: 0, n: 4 },
  missed: ['otter'],
  people: {
    '0:Ann': { who: 'Ann', team: 0, got: 9, skip: 1, time: 18000, fast: 700 },
    '1:Bob': { who: 'Bob', team: 1, got: 4, skip: 5, time: 26000, fast: 3100 },
  },
}

describe('awards', () => {
  it('gives each award to the right player', () => {
    const a = Object.fromEntries(awards(stats, false, 'en').map((x) => [x.id, x]))
    expect(a.mvp).toMatchObject({ who: 'Ann', n: 9 })
    expect(a.streak).toMatchObject({ who: 'Ann', n: 4 })
    expect(a.turbo).toMatchObject({ who: 'Ann', n: 0.7 })
    expect(a.skipper).toMatchObject({ who: 'Bob', n: 5 })
    expect(a.snail).toMatchObject({ who: 'Bob', n: 6.5 })
    expect(a.mystery).toMatchObject({ who: 'otter' })
  })

  it('uses the rude titles only in 18+ games', () => {
    const clean = awards(stats, false, 'en', () => 0.99).map((x) => x.title).join(' ')
    const rude = awards(stats, true, 'en', () => 0.99).map((x) => x.title).join(' ')
    expect(clean).not.toMatch(/fuck|shit/i)
    expect(rude).toMatch(/fuck|shit/i)
  })
})
