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

const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** A random silly name that no other team has, and that differs from the current one. */
export function sillyName(lang: Lang, taken: string[]): string {
  const [adj, noun] = SILLY[lang]
  for (let i = 0; i < 50; i++) {
    const n = `${any(adj)} ${any(noun)}`
    if (!taken.includes(n)) return n
  }
  return `${any(adj)} ${any(noun)}`
}
