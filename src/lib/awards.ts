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
      mvp: ['Word Machine', 'Chief Explainer', 'The Walking Dictionary', 'Professor of Talking', 'Golden Tongue',
        'Captain Vocabulary', 'The Human Thesaurus', 'Explainer of the Year', 'Word Wizard', 'Mouth of Gold'],
      streak: ['On Fire', 'Unstoppable', 'Human Flamethrower', 'Hot Streak Hero', 'Combo King', 'No Brakes',
        'Rolling Thunder', 'The Chain Reaction', 'Can’t Stop, Won’t Stop', 'Heat Wave'],
      turbo: ['Speed Demon', 'Faster Than Wi‑Fi', "Blink and It's Gone", 'Turbo Mouth', 'Lightning Brain', 'The Flash',
        'Zero to Hero', 'Rocket Mouth', 'Instant Noodle', 'Warp Speed'],
      skipper: ['Skip Enthusiast', 'Professional Passer', 'Next, Please', 'Master of Skips', 'The Pass Master',
        'Skip Skip Hooray', 'Not Today', 'Swipe Left Champion', 'Commitment Issues', 'Serial Skipper'],
      snail: ['Still Loading…', 'Slow and Steady', 'Deep Thinker', 'Buffering Champion', 'Dial-Up Brain', 'Sloth Mode',
        'The Long Pause', 'Thinking Face', 'Fashionably Late', 'Turtle Power'],
      mystery: ['The Unguessable', 'Nobody Got This One', 'Mystery of the Night', 'The Riddle', 'Lost in Translation',
        'Word of Doom', 'Stumper of the Night'],
    },
    adult: {
      mvp: ['Big Mouth Energy', 'Talks a Damn Lot', 'Motherfucking Wordsmith', 'Bullshit Artist Supreme', 'Tongue Like a Porn Star',
        'Oral Champion', 'Dirty Talker of the Year', 'Holy Shit, Words', 'Silver-Tongued Bastard', 'Mouth That Never Shuts the Fuck Up'],
      streak: ['Hot as Hell', 'On Fucking Fire', 'Unstoppable Bastard', 'Holy Shit, Again?', 'Can’t Keep It in Their Pants',
        'Multiple Orgasms', 'Banging Them Out', 'Hard and Fast', 'Damn, Son', 'Fucking Relentless'],
      turbo: ['Fast as Fuck', 'Premature Explainer', 'Quickie Champion', 'Speedy Little Shit', 'Done Before Foreplay',
        'Two-Pump Chump', 'Wham Bam, Thank You Ma’am', 'Finished Too Early', 'Shit, That Was Quick', 'Speed Humper'],
      skipper: ["Couldn't Explain Shit", 'Skip-Happy Asshole', 'Fuck It, Next', 'Professional Bail-Out', 'Pulled Out Early',
        'Commitment-Phobic Bastard', 'Swiped Left on Everything', 'Nope, Fuck That', 'Chickenshit Champion', 'Blue Balls Giver'],
      snail: ['Slow as Hell', 'Brain Took a Shit', 'Drunk Turtle', 'Loading… Damn It', 'Whiskey Dick of Words',
        'Took Its Sweet Fucking Time', 'Slower Than a Hangover', 'Lasts All Night (Not in a Good Way)', 'Limp Brain', 'Stoned Sloth'],
      mystery: ['What the Hell Was That', 'Nobody Got This Shit', 'WTF Word of the Night', 'The Fuck Was That?',
        'Unexplainable Bullshit', 'Holy Shit, No Idea', 'Cockblocking Word'],
    },
  },
  uk: {
    clean: {
      mvp: ['Словесна машина', 'Головний пояснювач', 'Ходячий словник', 'Професор балачок', 'Золотий язик',
        'Капітан Словник', 'Людина-тлумач', 'Пояснювач року', 'Чарівник слів', 'Оратор вечора'],
      streak: ['У вогні', 'Не зупинити', 'Людина-вогнемет', 'Гаряча серія', 'Король комбо', 'Без гальм',
        'Ланцюгова реакція', 'Нестримний', 'Хвиля спеки', 'Серійний вгадувач'],
      turbo: ['Швидкісний демон', 'Швидше за Wi‑Fi', 'Кліпнув — і вже', 'Турбо-язик', 'Блискавичний мозок', 'Флеш',
        'Ракета', 'Швидкий, як мівіна', 'Варп-швидкість', 'Реактивний'],
      skipper: ['Любитель пропусків', 'Професійний пасувальник', 'Наступне, будь ласка', 'Майстер пропусків', 'Не сьогодні',
        'Свайп ліворуч', 'Проблеми з відданістю', 'Серійний пропускач', 'Пас, пас, пас', 'Король пасу'],
      snail: ['Ще завантажується…', 'Повільно, але впевнено', 'Глибокий мислитель', 'Чемпіон буферизації', 'Мозок на діалапі',
        'Режим лінивця', 'Довга пауза', 'Філософ', 'Запізнюється красиво', 'Сила черепахи'],
      mystery: ['Невгадуване', 'Ніхто не здогадався', 'Загадка вечора', 'Ребус', 'Слово-пастка', 'Таємниця століття',
        'Головоломка вечора'],
    },
    adult: {
      mvp: ['Язик без кісток', 'Пиздобол року', 'Бляха, геній', 'Король балачок, курва', 'Язик, як у порнозірки',
        'Чемпіон з орального', 'Майстер брудних розмов', 'Срань господня, скільки слів', 'Красномовний засранець', 'Рот, що ніхуя не закривається'],
      streak: ['Горить, як у пеклі', 'Хрін зупиниш', 'Ніхуя собі серія', 'Вогонь, бляха', 'Кінчає раз за разом',
        'Множинний оргазм', 'Довбе без зупинки', 'Жорстко і швидко', 'Ну ти даєш, курва', 'Нестримний сучий син'],
      turbo: ['Швидкий, як понос', 'Скорострільний', 'Шо, вже?!', 'Срака-ракета', 'Скінчив до прелюдії',
        'Два рухи — і все', 'Швидкий перепихон', 'Кінчив зарано', 'Бляха, оце швидко', 'Кролик-скоростріл'],
      skipper: ['Ніхуя не пояснив', 'Пропуск-мен, бляха', 'Та в пизду, наступне', 'Злився, курва', 'Вийшов передчасно',
        'Свайпнув усіх нахуй', 'Не, ну нахуй', 'Сцикун вечора', 'Король обламів', 'Зіскочив, засранець'],
      snail: ['Повільний, як похмілля', 'Мозок на перекурі', 'П’яна черепаха', 'Гальмо, бляха', 'Не стоїть, але думає',
        'Тягнув кота за яйця', 'Повільніше за перегар', 'Мозок у відключці', 'Обкурений лінивець', 'Довго запрягає, курва'],
      mystery: ['Шо це, блять, було?', 'Цього ніхрена не вгадали', 'Слово-загадка, курва', 'Що за хуйня?',
        'Хер поясниш', 'Срань господня, без поняття', 'Обламне слово'],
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
