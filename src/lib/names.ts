import type { Lang } from './store.svelte'

// Silly team names: an adjective and a plural noun. Ukrainian plural adjectives do not change with gender,
// so any pair works. Keep each name within 20 characters (the team name field limit, tested).
export const SILLY: Record<Lang, [string[], string[]]> = {
  en: [
    ['Sleepy', 'Sneaky', 'Fluffy', 'Grumpy', 'Wobbly', 'Spicy', 'Soggy', 'Fancy', 'Turbo', 'Cosmic', 'Crispy', 'Jolly',
      'Clumsy', 'Mighty', 'Dizzy', 'Funky', 'Sassy', 'Salty', 'Bouncy', 'Noisy', 'Lazy', 'Shiny', 'Tiny', 'Angry', 'Hungry'],
    ['Potatoes', 'Pickles', 'Llamas', 'Penguins', 'Noodles', 'Waffles', 'Socks', 'Gnomes', 'Ducks', 'Burritos', 'Goblins',
      'Pancakes', 'Hamsters', 'Nuggets', 'Raccoons', 'Muffins', 'Sloths', 'Dumplings', 'Turtles', 'Unicorns', 'Toasters',
      'Walruses', 'Meatballs', 'Cabbages', 'Pigeons'],
  ],
  uk: [
    ['Сонні', 'Хитрі', 'Пухнасті', 'Хиткі', 'Гострі', 'Мокрі', 'Шалені', 'Космічні', 'Хрумкі', 'Веселі', 'Незграбні',
      'Могутні', 'Ліниві', 'Блискучі', 'Дикі', 'Крихітні', 'Сердиті', 'Галасливі', 'Стрибучі', 'Солоні', 'Модні', 'Грізні',
      'Голодні', 'Пузаті', 'Липкі'],
    ['Пельмені', 'Вареники', 'Капці', 'Лами', 'Пінгвіни', 'Вафлі', 'Шкарпетки', 'Гноми', 'Качки', 'Гобліни', 'Млинці',
      'Хом’ячки', 'Єноти', 'Кекси', 'Лінивці', 'Черепахи', 'Кактуси', 'Єдинороги', 'Тостери', 'Моржі', 'Тефтелі', 'Огірки',
      'Бублики', 'Голубці', 'Пампушки'],
  ],
}

// Rude ones, mixed in only when the game has Adult content picked.
export const RUDE: Record<Lang, [string[], string[]]> = {
  en: [
    ['Horny', 'Drunk', 'Naughty', 'Kinky', 'Sweaty', 'Thirsty', 'Filthy', 'Hungover', 'Sloppy', 'Frisky', 'Moist',
      'Shameless', 'Nasty', 'Tipsy', 'Cheeky', 'Saucy', 'Wasted', 'Randy', 'Dirty', 'Greasy', 'Smelly', 'Juicy',
      'Pervy', 'Naked', 'Hairy', 'Sticky', 'Bitchy', 'Trashy', 'Damn', 'Lusty'],
    ['Buttholes', 'Boobies', 'Wankers', 'Bastards', 'Nipples', 'Dickheads', 'Assholes', 'Farts', 'Boners', 'Thongs',
      'Nutsacks', 'Weiners', 'Booties', 'Pricks', 'Douchebags', 'Jackasses', 'Turds', 'Hickeys', 'Dildos', 'Condoms',
      'Pervs', 'Tits', 'Bitches', 'Ballsacks', 'Shitheads', 'Butts', 'Knobs', 'Muffdivers', 'Twats'],
  ],
  uk: [
    ['Бухі', 'Збуджені', 'Пітні', 'Брудні', 'Голі', 'Похмільні', 'Розпусні', 'Хтиві', 'Безсоромні', 'Спраглі',
      'Слизькі', 'Смердючі', 'П’яні', 'Збочені', 'Гарячі', 'Нахабні', 'Волохаті', 'Пристрасні', 'Пукаючі', 'Розв’язні',
      'Сороміцькі', 'Жваві', 'Масні', 'Лапаючі', 'Ласі'],
    ['Дупи', 'Сраки', 'Цицьки', 'Мудаки', 'Засранці', 'Пердуни', 'Члени', 'Пиздюки', 'Курви', 'Гівнюки', 'Козли',
      'Сосиски', 'Труселя', 'Стрінги', 'Хрени', 'Бухарі', 'Збоченці', 'Мудили', 'Сідниці', 'Ліфчики', 'Хтивці',
      'Перегари', 'Засоси', 'Шльондри', 'Яйця'],
  ],
}

const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** A random silly name that no other team has, and that differs from the current one.
 *  With `rude`, the rude words are mixed into the same pool, so you get "Fluffy Dickheads" as well. */
export function sillyName(lang: Lang, taken: string[], rude = false): string {
  const adj = rude ? [...SILLY[lang][0], ...RUDE[lang][0]] : SILLY[lang][0]
  const noun = rude ? [...SILLY[lang][1], ...RUDE[lang][1]] : SILLY[lang][1]
  for (let i = 0; i < 50; i++) {
    const n = `${any(adj)} ${any(noun)}`
    if (!taken.includes(n)) return n
  }
  return `${any(adj)} ${any(noun)}`
}
