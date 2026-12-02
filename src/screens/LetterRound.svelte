<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import Icon from '../components/Icon.svelte'
  import { explainer, wordPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { fade } from 'svelte/transition'
  import { popIn } from '../lib/ui'

  // One Letter: a set of words on screen at once, explained using only words that start with `letter`.
  let {
    game, words, letter, paused = $bindable(false), onEnd, onQuit,
  }: {
    game: GameState
    words: Word[]
    letter: string
    paused?: boolean
    onEnd: (played: Played[], last: null) => void
    onQuit: () => void
  } = $props()

  const unlimited = !!game.o.unlimited
  const total = game.o.roundSeconds * 1000
  const who = explainer(game)
  let phase = $state<'count' | 'play' | 'done'>('count')
  let count = $state(3)
  let elapsed = $state(0)
  const remaining = $derived(Math.max(0, total - elapsed))
  let got = $state(words.map(() => false))
  let ms = words.map(() => 0) // time each word took, from the previous guess (for the awards)
  let lastAt = 0
  let shake = $state(false)
  const guessed = $derived(got.filter(Boolean).length)
  const roulette = game.o.difficulty === 'roulette'
  const score = $derived(game.scores[game.team] + words.reduce((a, w, i) => a + (got[i] ? wordPoints(w, game.o) : 0), 0))

  const sec = $derived(unlimited ? Math.floor(elapsed / 1000) : Math.ceil(remaining / 1000))
  const clock = $derived(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
  const totalClock = `${Math.floor(game.o.roundSeconds / 60)}:${String(game.o.roundSeconds % 60).padStart(2, '0')}`
  const hurry = $derived(!unlimited && sec <= 10 && phase === 'play')

  // Same frame-by-frame clock as the Alias round, so the bar glides.
  let base = 0
  let frame = 0
  let lastSec = Math.ceil(total / 1000)
  let endTimer: ReturnType<typeof setTimeout> | undefined
  function tick() {
    elapsed = performance.now() - base
    frame = requestAnimationFrame(tick)
    if (unlimited) return
    const s = Math.ceil(remaining / 1000)
    if (s !== lastSec) {
      lastSec = s
      if (s > 0 && s <= 5) sfx.tick(s)
    }
    if (remaining <= 0) finish('time')
  }
  $effect(() => {
    if (phase !== 'play' || paused) return
    untrack(() => { base = performance.now() - elapsed; frame = requestAnimationFrame(tick) })
    return () => untrack(() => { cancelAnimationFrame(frame); elapsed = performance.now() - base })
  })

  // A fresh hand-drawn scribble every time a word is crossed out: a wobbly stroke through each line of text,
  // then a quick one back on the last line. Measured in pixels, so wrapped words get a pass per line.
  // shortcut: drawn for the layout at the moment of the tap; a rotation mid-turn leaves it slightly off.
  let scribbles = $state(words.map(() => ({ d: '', w: 0, h: 0 })))
  const r = (a: number, b: number) => a + Math.random() * (b - a)
  const f = (n: number) => n.toFixed(1)
  function scribble(txt: Element) {
    const box = txt.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(txt)
    const lines = [...range.getClientRects()].filter((l) => l.width > 1)
    let d = ''
    for (const [k, l] of lines.entries()) {
      const x0 = l.left - box.left - r(2, 6), x1 = l.right - box.left + r(2, 6), y = l.top - box.top + l.height * r(.48, .58)
      const a = l.height * .14, mid = r(.4, .6)
      d += `M${f(x0)} ${f(y + r(-a, a))} Q${f(x0 + (x1 - x0) * mid / 2)} ${f(y + r(-a, a) * 1.6)} ${f(x0 + (x1 - x0) * mid)} ${f(y + r(-a, a))} T${f(x1)} ${f(y + r(-a, a))} `
      if (k === lines.length - 1) d += `Q${f(x0 + (x1 - x0) * r(.55, .8))} ${f(y + r(-2.2 * a, 2.2 * a))} ${f(x0 + (x1 - x0) * r(.05, .35))} ${f(y + r(-1.5 * a, 1.5 * a))}`
    }
    return { d, w: box.width, h: box.height }
  }

  // Tap the letter to blur every word: the clock keeps going and the phone can go face down.
  let veiled = $state(false)

  const played = (): Played[] => words.map((w, i) => ({ word: $state.snapshot(w), got: got[i], ms: got[i] ? Math.round(ms[i]) : undefined }))

  function toggle(i: number, row: HTMLElement) {
    if (phase !== 'play' || paused) return
    if (veiled) { veiled = false; sfx.tap(); return } // the first tap on a hidden list just shows it again
    got[i] = !got[i]
    if (got[i]) scribbles[i] = scribble(row.querySelector('.txt')!)
    if (got[i]) {
      ms[i] = elapsed - lastAt
      lastAt = elapsed
      if (guessed === words.length) finish('all')
      else sfx.correct(guessed)
    } else {
      ms[i] = 0
      sfx.tap()
    }
  }
  function finish(why: 'all' | 'time' | 'end') {
    if (phase !== 'play') return
    cancelAnimationFrame(frame)
    phase = 'done'
    veiled = false
    if (why === 'all') sfx.fire()
    else { sfx.timeUp(); shake = why === 'time' }
    // Let the last strike-through and the buzzer land before leaving.
    endTimer = setTimeout(() => onEnd(played(), null), why === 'end' ? 0 : 900)
  }

  onMount(() => {
    sfx.count()
    const iv = setInterval(() => {
      if (count > 1) {
        count--
        sfx.count()
      } else {
        clearInterval(iv)
        sfx.go()
        phase = 'play'
      }
    }, 550)
    const onHide = () => { if (document.hidden && phase === 'play') paused = true }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(iv)
      cancelAnimationFrame(frame)
      clearTimeout(endTimer)
      document.removeEventListener('visibilitychange', onHide)
    }
  })
</script>

<main class="screen fixed" class:shake onanimationend={(e) => { if (e.target === e.currentTarget) shake = false }}>
  <header class="row between">
    <button type="button" class="btn icon" aria-label={t('pause')} disabled={phase !== 'play'} onclick={() => (paused = true)}><Icon name="pause" stroke={3} /></button>
    <div class="who">
      <span class="label">{t('round', { n: Math.min(...game.turns) + 1 })}</span>
      <span class="ellipsis team">{who ? `${who} · ${game.o.teams[game.team]}` : game.o.teams[game.team]}</span>
    </div>
    {#key score}<span class="score display bump">{score}</span>{/key}
  </header>

  <div class="row between time" class:hurry>
    {#key hurry ? sec : 0}<span class="display clock" class:beat={hurry}>{clock}</span>{/key}
    {#if unlimited}
      <button type="button" class="btn end" disabled={phase !== 'play'} onclick={() => finish('end')}>{t('endTurn')}</button>
    {:else}
      <span class="muted of">/ {totalClock}</span>
    {/if}
  </div>
  {#if !unlimited}<div class="bar"><div class="fill" style="width: {(remaining / total) * 100}%"></div></div>{/if}

  {#if phase === 'count'}
    {#key count}<div class="count display" in:popIn>{count}</div>{/key}
  {:else}
    <button type="button" class="box letterbox" class:done={guessed === words.length} aria-pressed={veiled} disabled={phase !== 'play'}
      onclick={() => { veiled = !veiled; sfx.tap() }} in:popIn>
      <span class="tile display">{letter}</span>
      <span class="col">
        <span class="rule">{t('onlyLetter')}</span>
        {#key veiled ? -1 : guessed}<span class="label progress bump">{veiled ? t('wordsHidden') : guessed === words.length ? t('allGuessed') : t('guessedOf', { g: guessed, n: words.length })}</span>{/key}
      </span>
      {#if phase === 'play'}<span class="eye"><Icon name={veiled ? 'eye' : 'eyeOff'} size={20} stroke={2.6} /></span>{/if}
    </button>
  {/if}

  <!-- Always present (empty during the countdown) so the screen's scroll styling finds it. -->
  <div class="scroll list" class:hidden={paused}>
    {#if phase !== 'count'}
      {#each words as w, i (i)}
        <button type="button" class="box item rise" class:got={got[i]} class:veiled style="--i: {i}" data-quiet aria-pressed={got[i]} disabled={phase !== 'play'} onclick={(e) => toggle(i, e.currentTarget)}>
          <span class="mark">
            {#if got[i]}<span class="pop" style="display: grid"><Icon name="check" size={18} stroke={3.4} /></span>{:else}{i + 1}{/if}
          </span>
          <span class="word display"><span class="w"><span class="txt">{w.w}</span>
            {#if got[i]}
              <svg class="strike" width={scribbles[i].w} height={scribbles[i].h} aria-hidden="true" out:fade={{ duration: 150 }}>
                <path class="under" d={scribbles[i].d} pathLength="1" /><path class="ink" d={scribbles[i].d} pathLength="1" />
              </svg>
            {/if}
          </span></span>
          {#if roulette}<span class="pts">+{wordPoints(w, game.o)}</span>{/if}
        </button>
      {/each}
    {/if}
  </div>
  <p class="hint muted">{phase === 'count' ? '' : veiled ? t('tapToShow') : guessed ? t('tapToHide') : t('tapWhenGuessed')}</p>
</main>

{#if paused}
  <GameMenu
    kind="pause"
    title={t('paused')}
    stats={[{ v: clock, label: unlimited ? t('elapsed') : t('left') }, { v: guessed, label: t('got') }, { v: score, label: t('points') }]}
    primary={t('resume')}
    onPrimary={() => (paused = false)}
    {onQuit}
  />
{/if}

<style>
  .who { display: flex; flex-direction: column; align-items: center; min-width: 0; flex: 1; padding: 0 8px; }
  .team { font-size: 17px; font-weight: 800; max-width: 100%; }
  .score {
    flex: none; min-width: 44px; height: 44px; padding: 0 10px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 12px; font-size: 18px;
  }
  .time { align-items: baseline; margin-top: 6px; }
  .clock { font-size: clamp(40px, 13vw, 52px); line-height: 1; font-variant-numeric: tabular-nums; transition: color .2s; }
  .hurry .clock { color: var(--red-text); }
  .beat { animation: pulse .35s var(--bounce); }
  .of { font-size: 14px; font-weight: 800; }
  .end { height: 40px; padding: 0 14px; font-size: 14px; }
  .bar { height: 18px; border: var(--bw) solid var(--line); border-radius: 9px; overflow: hidden; background: var(--surface); flex: none; }
  .fill { height: 100%; background: var(--red); border-right: var(--bw) solid var(--line); }
  .count { flex: 1; display: grid; place-items: center; font-size: 120px; color: var(--text); text-shadow: 6px 6px 0 var(--yellow); }

  /* The letter: a big tile like a Five Letters square, with the rule next to it. */
  .letterbox { width: 100%; text-align: left; font: inherit; display: flex; align-items: center; gap: 14px; padding: 12px 14px; background: var(--purple); color: var(--ink); box-shadow: 5px 5px 0 var(--line); }
  .letterbox.done { background: var(--green); transition: background-color .3s; }
  .tile {
    flex: none; width: 64px; height: 64px; display: grid; place-items: center;
    background: var(--paper); color: var(--ink); border: var(--bw) solid var(--ink); border-radius: 14px; box-shadow: 3px 3px 0 var(--ink);
    font-size: 38px; text-transform: uppercase; animation: wiggle .45s .3s ease-in-out 2;
  }
  .eye { flex: none; margin-left: auto; display: grid; place-items: center; width: 36px; height: 36px; border: 2px solid var(--ink); border-radius: 10px; background: var(--paper); }
  .letterbox:active:not(:disabled) { translate: 3px 3px; box-shadow: 2px 2px 0 var(--line); }
  .col { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .rule { font-size: 15px; font-weight: 800; line-height: 1.25; }
  .progress { color: var(--ink); opacity: .75; }

  .list { gap: 10px; transition: filter .15s; }
  /* Blurred while paused, so nobody peeks at the words behind the menu. */
  .list.hidden { filter: blur(18px); }
  .item {
    flex: none; display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 14px 8px 10px;
    text-align: left; box-shadow: 4px 4px 0 var(--line);
    transition: translate .1s, box-shadow .1s, background-color .2s;
  }
  /* translate, not transform: the rise-in animation holds transform. */
  .item:active:not(:disabled) { translate: 4px 4px; box-shadow: 0 0 0 var(--line); }
  .mark {
    flex: none; width: 34px; height: 34px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border: var(--bw) solid var(--ink); border-radius: 9px;
    font-family: var(--display); font-weight: 800; font-size: 15px;
  }
  .word { flex: 1; min-width: 0; font-size: clamp(17px, 5.2vw, 21px); line-height: 1.15; overflow-wrap: anywhere; transition: color .2s; }
  .w { position: relative; display: inline-block; max-width: 100%; }
  /* The scribble sits over the word (only as wide as the text) and draws itself in, outlined like the app's blocks. */
  .strike { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
  .strike path {
    fill: none; stroke-linecap: round; stroke-linejoin: round;
    stroke-dasharray: 1 1; stroke-dashoffset: 1; animation: draw .42s cubic-bezier(.55, 0, .25, 1) forwards;
  }
  .strike .under { stroke: var(--line); stroke-width: 8px; }
  .strike .ink { stroke: var(--red); stroke-width: 4px; }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  /* Hidden words: only the text blurs, the rows and their marks stay put. */
  .txt { display: inline-block; transition: filter .2s; }
  .veiled .txt { filter: blur(9px); }
  .pts { flex: none; font-size: 13px; font-weight: 800; color: var(--muted); }
  .got { background: var(--bg); box-shadow: 2px 2px 0 var(--line); translate: 2px 2px; }
  .got .mark { background: var(--green); }
  .got .word { color: var(--muted); }
  .hint { min-height: 18px; text-align: center; font-size: 13px; font-weight: 800; }
  .shake { animation: shake .45s cubic-bezier(.36, .07, .19, .97); }
  @keyframes shake {
    10%, 90% { transform: translateX(-2px); }
    20%, 80% { transform: translateX(5px) rotate(.4deg); }
    30%, 50%, 70% { transform: translateX(-9px) rotate(-.6deg); }
    40%, 60% { transform: translateX(9px) rotate(.6deg); }
  }
</style>
