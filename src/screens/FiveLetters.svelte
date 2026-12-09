<script lang="ts">
  import { onDestroy } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import Keyboard from '../components/Keyboard.svelte'
  import Modal from '../components/Modal.svelte'
  import { t } from '../lib/i18n'
  import { keyMarks, score, type Mark } from '../lib/puzzles'
  import { buzz, sfx } from '../lib/sound'
  import { load, save, settings } from '../lib/store.svelte'
  import { FIVE, GUESSES } from '../words'

  let { onBack }: { onBack: () => void } = $props()

  const TRIES = 6
  const FLIP = 110 // ms between tiles turning over
  const lang = settings.lang
  const answers = FIVE[lang]

  // Recent answers are skipped so the same word does not come back soon.
  function pick() {
    const recent = load<string[]>(`five-recent-${lang}`, [])
    const fresh = answers.filter((w) => !recent.includes(w))
    const w = fresh[Math.floor(Math.random() * fresh.length)] ?? answers[0]
    save(`five-recent-${lang}`, [...recent, w].slice(-Math.floor(answers.length / 2)))
    return w
  }

  // The puzzle survives the phone killing the app.
  const saved = load<{ lang: string; answer: string; guesses: string[] } | null>('five', null)
  const resume = saved?.lang === lang && saved.answer.length === 5
  let answer = $state(resume ? saved!.answer : pick())
  let guesses = $state<string[]>(resume ? saved!.guesses : [])
  // The row being typed: five slots and a cursor, so known letters can go straight into their spot.
  let slots = $state(['', '', '', '', ''])
  let at = $state(0)
  const typed = $derived(slots.join(''))
  let flipping = $state(-1) // row turning over right now
  let shown = $state(guesses.length) // rows already reflected on the keyboard and result
  let bad = $state(false)
  let msg = $state('')
  let help = $state(false)
  let streak = $state(load('five-streak', 0))
  let timers: ReturnType<typeof setTimeout>[] = []
  onDestroy(() => timers.forEach(clearTimeout))
  const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))

  $effect(() => save('five', { lang, answer, guesses }))
  $effect(() => save('five-streak', streak))

  const won = $derived(guesses.at(-1) === answer)
  const over = $derived(won || guesses.length >= TRIES)
  const done = $derived(over && shown === guesses.length)
  const marks = $derived(keyMarks(guesses.slice(0, shown), answer))
  const rows = $derived(
    Array.from({ length: TRIES }, (_, r) => {
      const g = r < guesses.length ? [...guesses[r]] : r === guesses.length ? slots : []
      const m: (Mark | '')[] = r < guesses.length ? score(guesses[r], answer) : []
      return [...Array(5)].map((_, i) => ({ ch: g[i] ?? '', m: m[i] ?? '' }))
    }),
  )

  function toast(s: string) {
    msg = s
    later(1400, () => msg === s && (msg = ''))
  }
  function key(k: string) {
    if (over || flipping >= 0) return
    slots[at] = k
    // Jump to the next empty slot to the right, or just one step right.
    const next = slots.findIndex((ch, i) => i > at && !ch)
    at = next >= 0 ? next : Math.min(at + 1, 4)
  }
  function del() {
    if (over || flipping >= 0) return
    if (!slots[at] && at > 0) at--
    slots[at] = ''
  }
  function enter() {
    if (over || flipping >= 0) return
    if (slots.some((ch) => !ch)) {
      bad = true
      toast(t('tooShort'))
      buzz([10, 40, 10])
      return
    }
    if (!GUESSES[lang].has(typed)) {
      bad = true
      toast(t('notWord'))
      buzz([10, 40, 10])
      return
    }
    const row = guesses.length
    guesses.push(typed)
    slots = ['', '', '', '', '']
    at = 0
    flipping = row
    later(FLIP * 4 + 420, () => {
      flipping = -1
      shown = guesses.length
      const g = score(guesses[row], answer).filter((m) => m === 'g').length
      if (guesses[row] === answer) {
        streak++
        sfx.win()
      } else if (guesses.length >= TRIES) {
        streak = 0
        sfx.timeUp()
      } else if (g) sfx.correct(g)
      else sfx.tap()
    })
  }
  function next() {
    answer = pick()
    guesses = []
    shown = 0
    slots = ['', '', '', '', '']
    at = 0
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 title grow ellipsis">{t('five')}</h1>
    <button type="button" class="btn icon" aria-label={t('howTo')} onclick={() => (help = true)}><Icon name="help" /></button>
  </header>

  <div class="row between">
    <span class="tag chipish">{t('tryN', { n: Math.min(guesses.length + (over ? 0 : 1), TRIES) })}</span>
    {#if streak > 0}
      {#key streak}<span class="tag chipish streak bump"><Icon name="flame" size={16} />×{streak}</span>{/key}
    {/if}
  </div>

  <div class="wrap">
    <div class="board">
      {#each rows as row, r (r)}
        <div class="line" class:shake={bad && r === guesses.length} onanimationend={(e) => e.target === e.currentTarget && (bad = false)}>
          {#each row as tile, i (i)}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <span
              class="tile {r < shown || r === flipping ? tile.m : ''}"
              class:cursor={!over && flipping < 0 && r === guesses.length && i === at}
              onclick={() => r === guesses.length && !over && (at = i)}
              class:filled={tile.ch && !tile.m}
              class:flip={r === flipping}
              class:jump={done && won && r === guesses.length - 1}
              style="--d: {i * FLIP}ms"
            >{tile.ch}</span>
          {/each}
        </div>
      {/each}
    </div>
    {#if msg}<div class="toast pop" role="status">{msg}</div>{/if}
  </div>

  {#if done}
    <section class="box result pop" class:won>
      <span class="label">{won ? t('tryN', { n: guesses.length }) : t('wordWas')}</span>
      <span class="display big">{won ? t('gotIt') : answer}</span>
      <button type="button" class="btn huge wide go" onclick={next}>{t('nextWord')}<Icon name="arrow" stroke={3} /></button>
    </section>
  {:else}
    <Keyboard {lang} {marks} onKey={key} onDelete={del} onEnter={enter} />
  {/if}
</main>

{#if help}
  <Modal title={t('howTo')} hint={t('fiveHow')} back={() => (help = false)}>
    <div class="legend">
      <span class="tile mini g">a</span>{t('ruleGreen')}
      <span class="tile mini y">b</span>{t('ruleYellow')}
      <span class="tile mini x">c</span>{t('ruleGrey')}
    </div>
    <button type="button" class="btn big wide go" onclick={() => (help = false)}>{t('okay')}</button>
  </Modal>
{/if}

<style>
  .title { font-size: clamp(17px, 5.4vw, 24px); }
  .chipish { display: inline-flex; align-items: center; gap: 4px; height: 34px; padding: 0 12px; border-radius: 10px; font-size: 13px; }
  .streak { background: var(--orange); }
  /* The board takes whatever height is left and keeps square tiles. */
  .wrap { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; container-type: size; }
  .board {
    --gap: clamp(5px, 2cqw, 8px);
    --t: min(calc((100cqw - 4 * var(--gap)) / 5), calc((100cqh - 5 * var(--gap)) / 6), 62px);
    display: flex; flex-direction: column; gap: var(--gap);
  }
  .line { display: flex; gap: var(--gap); }
  .tile {
    width: var(--t); height: var(--t); display: grid; place-items: center;
    background: var(--surface); color: var(--text);
    border: var(--bw) solid var(--line); border-radius: calc(var(--t) * .2);
    font-family: var(--display); font-weight: 800; font-size: calc(var(--t) * .46); text-transform: uppercase;
    transition: transform .12s var(--bounce), box-shadow .12s;
  }
  .tile.filled { box-shadow: 4px 4px 0 var(--line); transform: translate(-2px, -2px); animation: bump .18s var(--bounce); }
  .cursor { border-color: var(--blue); border-width: 4px; box-shadow: 0 0 0 3px var(--line); }
  .tile.g { background: var(--green); color: var(--ink); }
  .tile.y { background: var(--yellow); color: var(--ink); }
  .tile.x { background: var(--absent); }
  /* Turns over, and only shows its colour once it is edge-on. */
  .flip { animation: flip .42s ease-in-out var(--d) both; }
  @keyframes flip {
    0% { transform: rotateX(0); background: var(--surface); color: var(--text); }
    49% { background: var(--surface); color: var(--text); }
    50% { transform: rotateX(90deg); }
    100% { transform: rotateX(0); }
  }
  .jump { animation: jump .5s var(--bounce) var(--d) both; }
  @keyframes jump { 40% { transform: translateY(-40%) rotate(-6deg); } 100% { transform: none; } }
  .shake { animation: shake .4s; }
  @keyframes shake {
    20%, 60% { transform: translateX(-8px); }
    40%, 80% { transform: translateX(8px); }
  }
  .toast {
    position: absolute; top: 4px; left: 50%; translate: -50% 0; z-index: 5;
    padding: 10px 16px; background: var(--ink); color: #fff;
    border-radius: var(--r-sm); font-size: 15px; font-weight: 800; white-space: nowrap;
  }
  .result { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px; background: var(--yellow); color: var(--ink); }
  .result.won { background: var(--green); }
  .result .label { color: var(--ink); }
  .big { font-size: clamp(24px, 8vw, 32px); text-transform: uppercase; overflow-wrap: anywhere; text-align: center; }
  .legend { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 10px 12px; font-size: 15px; font-weight: 800; }
  .mini { --t: 34px; }
</style>
