import { describe, expect, it } from 'vitest'
import { ADULT_THEME, THEMES, type Difficulty } from '../lib/game'
import { WORDS } from '.'

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard']
const SHAPE = {
  en: /^[a-z][a-z' -]*[a-z]$/,
  // Ukrainian letters only; ы э ъ ё catch Russian words slipping in, and the apostrophe must be ’.
  uk: /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя][абвгґдеєжзиіїйклмнопрстуфхцчшщьюя’ -]*[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя]$/,
}

for (const lang of ['en', 'uk'] as const) {
  describe(`${lang} words`, () => {
    const data = WORDS[lang]
    const all = Object.entries(data).flatMap(([theme, levels]) =>
      LEVELS.flatMap((d) => (levels[d] ?? []).map((w) => ({ w, theme, d }))),
    )

    it('has every theme with all three levels', () => {
      for (const id of [...THEMES.map((t) => t.id), ADULT_THEME])
        for (const d of LEVELS) expect(data[id]?.[d]?.length ?? 0, `${id}/${d}`).toBeGreaterThan(10)
    })

    it('has no duplicates anywhere', () => {
      const seen = new Map<string, string>()
      const dupes: string[] = []
      for (const x of all) {
        const prev = seen.get(x.w)
        if (prev) dupes.push(`${x.w} (${prev} & ${x.theme}/${x.d})`)
        else seen.set(x.w, `${x.theme}/${x.d}`)
      }
      expect(dupes).toEqual([])
    })

    it('uses clean lowercase words that fit on the card', () => {
      expect(all.filter((x) => !SHAPE[lang].test(x.w) || x.w.length > 24).map((x) => `${x.theme}: ${x.w}`)).toEqual([])
    })

    it('reports size', () => {
      console.log(lang, all.length, Object.fromEntries(Object.entries(data).map(([t, l]) => [t, LEVELS.map((d) => l[d]?.length ?? 0).join('/')])))
    })
  })
}
