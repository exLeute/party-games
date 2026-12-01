// End-of-game awards, picked from the game's stats. Every award has a few titles that mean the same
// thing, so the screen reads a little different each game; 18+ games get the rude set.
import type { Person, Stats } from './game'
import type { Lang } from './store.svelte'

export type AwardId = 'mvp' | 'streak' | 'turbo' | 'skipper' | 'snail' | 'mystery'
export interface Award { id: AwardId; title: string; who: string | null; team: number | null; n: number }

type Titles = Record<AwardId, string[]>
const TITLES: Record<Lang, { clean: Titles; adult: Titles }> = {
  en: {
    clean: {
      mvp: ['Word Machine', 'Chief Explainer', 'The Walking Dictionary', 'Professor of Talking'],
      streak: ['On Fire', 'Unstoppable', 'Human Flamethrower', 'Hot Streak Hero'],
      turbo: ['Speed Demon', 'Faster Than Wi‑Fi', "Blink and It's Gone", 'Turbo Mouth'],
      skipper: ['Skip Enthusiast', 'Professional Passer', 'Next, Please', 'Master of Skips'],
      snail: ['Still Loading…', 'Slow and Steady', 'Deep Thinker', 'Buffering Champion'],
      mystery: ['The Unguessable', 'Nobody Got This One', 'Mystery of the Night'],
    },
    adult: {
      mvp: ['Big Mouth Energy', 'Talks a Damn Lot', 'Motherfucking Wordsmith', 'Bullshit Artist Supreme'],
      streak: ['Hot as Hell', 'On Fucking Fire', 'Unstoppable Bastard', 'Holy Shit, Again?'],
      turbo: ['Fast as Fuck', 'Premature Explainer', 'Quickie Champion', 'Speedy Little Shit'],
      skipper: ["Couldn't Explain Shit", 'Skip-Happy Asshole', 'Fuck It, Next', 'Professional Bail-Out'],
      snail: ['Slow as Hell', 'Brain Took a Shit', 'Drunk Turtle', 'Loading… Damn It'],
      mystery: ['What the Hell Was That', 'Nobody Got This Shit', 'WTF Word of the Night'],
    },
  },
  uk: {
    clean: {
      mvp: ['Словесна машина', 'Головний пояснювач', 'Ходячий словник', 'Професор балачок'],
      streak: ['У вогні', 'Не зупинити', 'Людина-вогнемет', 'Гаряча серія'],
      turbo: ['Швидкісний демон', 'Швидше за Wi‑Fi', 'Кліпнув — і вже', 'Турбо-язик'],
      skipper: ['Любитель пропусків', 'Професійний пасувальник', 'Наступне, будь ласка', 'Майстер пропусків'],
      snail: ['Ще завантажується…', 'Повільно, але впевнено', 'Глибокий мислитель', 'Чемпіон буферизації'],
      mystery: ['Невгадуване', 'Ніхто не здогадався', 'Загадка вечора'],
    },
    adult: {
      mvp: ['Язик без кісток', 'Пиздобол року', 'Бляха, геній', 'Король балачок, курва'],
      streak: ['Горить, як у пеклі', 'Хрін зупиниш', 'Ніхуя собі серія', 'Вогонь, бляха'],
      turbo: ['Швидкий, як понос', 'Скорострільний', 'Шо, вже?!', 'Срака-ракета'],
      skipper: ['Ніхуя не пояснив', 'Пропуск-мен, бляха', 'Та в пизду, наступне', 'Злився, курва'],
      snail: ['Повільний, як похмілля', 'Мозок на перекурі', 'П’яна черепаха', 'Гальмо, бляха'],
      mystery: ['Шо це, блять, було?', 'Цього ніхрена не вгадали', 'Слово-загадка, курва'],
    },
  },
}

const pick = <T>(a: T[], rnd: () => number) => a[Math.floor(rnd() * a.length)]
const top = (ps: Person[], score: (p: Person) => number) =>
  ps.reduce<Person | null>((best, p) => (best === null || score(p) > score(best) ? p : best), null)

/** `n` is the number the award is for: words, a streak, skips, or seconds (one decimal). */
export function awards(stats: Stats | undefined, adult: boolean, lang: Lang, rnd = Math.random): Award[] {
  if (!stats) return []
  const titles = TITLES[lang][adult ? 'adult' : 'clean']
  const people = Object.values(stats.people ?? {})
  const out: Award[] = []
  const add = (id: AwardId, p: { who: string; team: number } | null, n: number) =>
    out.push({ id, title: pick(titles[id], rnd), who: p?.who ?? null, team: p?.team ?? null, n })
  const secs = (ms: number) => Math.round(ms / 100) / 10

  const mvp = top(people, (p) => p.got)
  if (mvp && mvp.got > 0) add('mvp', mvp, mvp.got)
  if (stats.bestStreak && stats.bestStreak.n >= 3) add('streak', stats.bestStreak, stats.bestStreak.n)
  const turbo = top(people.filter((p) => p.fast > 0), (p) => -p.fast)
  if (turbo && turbo.fast < 4000) add('turbo', turbo, secs(turbo.fast))
  const skipper = top(people, (p) => p.skip)
  if (skipper && skipper.skip >= 2) add('skipper', skipper, skipper.skip)
  // Slowest on average, only with enough words to be fair, and never the same person as the fastest.
  const snail = top(people.filter((p) => p.got >= 3 && p !== turbo), (p) => p.time / p.got)
  if (snail && snail.time / snail.got >= 4000) add('snail', snail, secs(snail.time / snail.got))
  if (stats.missed.length) out.push({ id: 'mystery', title: pick(titles.mystery, rnd), who: pick(stats.missed, rnd), team: null, n: 0 })
  return out
}
