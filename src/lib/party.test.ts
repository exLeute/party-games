import { describe, expect, it } from 'vitest'
import { addPoints, chunks, fresh, fuseMs, impostorRound, maxImpostors, nextAlive, pairs, parseTopics, pickImpostors, ranking, roundWinner, seat, tickGap, withSomeone } from './party'
import { DARES, PROMPTS, TOPICS, TRUTHS, WORDS } from '../words'

const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length] }

describe('impostor', () => {
  it('caps impostors by table size and never repeats a player', () => {
    expect([3, 5, 6, 8, 9, 12].map(maxImpostors)).toEqual([1, 1, 2, 2, 3, 3])
    for (let n = 3; n <= 12; n++) {
      const p = pickImpostors(n, 3)
      expect(p.length).toBe(maxImpostors(n))
      expect(new Set(p).size).toBe(p.length)
      expect(p.every((i) => i >= 0 && i < n)).toBe(true)
    }
  })
  it('scores the winning side only', () => {
    const ps = ['a', 'b', 'c', 'd']
    expect(impostorRound(ps, [1], true, {})).toEqual({ a: 1, c: 1, d: 1 })
    expect(impostorRound(ps, [1, 3], false, { a: 1 })).toEqual({ a: 1, b: 2, d: 2 })
  })
  it('ranks by score, ties in seating order', () => {
    expect(ranking(['a', 'b', 'c'], addPoints({}, ['c', 'b'], 2)).map((r) => r.name)).toEqual(['b', 'c', 'a'])
  })
})

describe('word bomb', () => {
  it('fuse stays in range and ticks speed up', () => {
    expect(fuseMs('short', () => 0)).toBe(12000)
    expect(fuseMs('long', () => 1)).toBe(70000)
    expect(tickGap(0)).toBeGreaterThan(tickGap(0.5))
    expect(tickGap(0.5)).toBeGreaterThan(tickGap(1))
    expect(tickGap(1)).toBeGreaterThanOrEqual(150)
  })
  it('skips players who are out', () => {
    expect(nextAlive([1, 0, 2, 0], 0)).toBe(2)
    expect(nextAlive([1, 0, 2, 0], 2)).toBe(0)
    expect(nextAlive([0, 0, 2, 0], 2)).toBe(2)
  })
  it('finds common letter chunks in both languages', () => {
    for (const lang of ['en', 'uk'] as const) {
      const words = Object.values(WORDS[lang]).flatMap((l) => Object.values(l).flat())
      const c = chunks(words)
      expect(c.length).toBeGreaterThan(40)
      expect(c.every((x) => [...x].length === 2)).toBe(true)
    }
  })
})

describe('topics', () => {
  it('parses sections and skips comments and repeats', () => {
    expect(parseTopics('# x\n[wide]\nFruits\nFruits\n[narrow]\nExcuses\n[adult]\nHangover cures')).toEqual({ wide: ['Fruits'], narrow: ['Excuses'], adult: ['Hangover cures'] })
  })
  it('has plenty of topics in both languages', () => {
    for (const lang of ['en', 'uk'] as const) {
      expect(TOPICS[lang].wide.length).toBeGreaterThanOrEqual(220)
      expect(TOPICS[lang].narrow.length).toBeGreaterThanOrEqual(140)
      expect(TOPICS[lang].adult.length).toBeGreaterThanOrEqual(50)
    }
  })
  it("has plenty of Don't Laugh prompts in both languages", () => {
    for (const lang of ['en', 'uk'] as const) {
      expect(PROMPTS[lang].wide.length).toBeGreaterThanOrEqual(220)
      expect(PROMPTS[lang].adult.length).toBeGreaterThanOrEqual(65)
    }
  })
  it('fresh picks unused items first', () => {
    expect(fresh(['a', 'b', 'c'], ['a', 'b'], seq(0.9))).toBe('c')
    expect(fresh(['a', 'b'], ['a', 'b'], seq(0))).toBe('a')
  })
})

describe('mind meld pairs', () => {
  it('covers every pair once and avoids back-to-back players', () => {
    for (let n = 2; n <= 8; n++) {
      const p = pairs(n)
      expect(p.length).toBe((n * (n - 1)) / 2)
      expect(new Set(p.map((x) => x.join())).size).toBe(p.length)
    }
    for (const n of [6, 8, 9, 10]) {
      const p = pairs(n)
      for (let i = 1; i < p.length; i++) expect(p[i].some((x) => p[i - 1].includes(x))).toBe(false)
    }
  })
})

describe('three in five', () => {
  it('waits for a full round and a single leader', () => {
    const ps = ['a', 'b', 'c']
    expect(roundWinner(ps, { a: 5 }, 2, 5)).toBe(null)
    expect(roundWinner(ps, { a: 5 }, 3, 5)).toBe('a')
    expect(roundWinner(ps, { a: 5, c: 5 }, 3, 5)).toBe(null)
    expect(roundWinner(ps, { a: 4 }, 3, 5)).toBe(null)
  })
})

describe('truth or dare', () => {
  it('has enough cards and no placeholder but {someone}', () => {
    for (const lang of ['en', 'uk'] as const) {
      for (const deck of [TRUTHS[lang], DARES[lang]]) {
        expect(deck.wide.length).toBeGreaterThanOrEqual(175)
        expect(deck.adult.length).toBeGreaterThanOrEqual(65)
        for (const c of [...deck.wide, ...deck.adult]) expect(c.replaceAll('{someone}', '')).not.toMatch(/[{}]/)
      }
    }
  })
  it('names another player, never the one whose turn it is', () => {
    const ps = ['Ann', 'Bo', 'Cy']
    for (const r of [0, 0.5, 0.99]) expect(withSomeone('Kiss {someone}', ps, 'Bo', () => r)).not.toContain('Bo')
    expect(withSomeone('Hug {someone}', ['Ann', 'Bo'], 'Ann')).toBe('Hug Bo')
    expect(withSomeone('No name here', ps, 'Ann')).toBe('No name here')
  })
})

describe('seating', () => {
  it('adds a typed name only when it is new and there is room', () => {
    expect(seat(['Ann', 'Bo'], ' Cy ')).toEqual(['Ann', 'Bo', 'Cy'])
    expect(seat(['Ann', 'Bo'], 'ann')).toEqual(['Ann', 'Bo']) // a repeat must not count as a third player
    expect(seat(['Ann', 'Bo'], '  ')).toEqual(['Ann', 'Bo'])
    expect(seat(['Ann', 'Bo'], 'Cy', 2)).toEqual(['Ann', 'Bo'])
  })
})
