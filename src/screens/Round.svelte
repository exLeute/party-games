<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { backOut } from 'svelte/easing'
  import { fade } from 'svelte/transition'
  import Icon from '../components/Icon.svelte'
  import { explainer, roundPoints, wordPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { popIn, toss } from '../lib/ui'

  let {
    game, drawWord, paused = $bindable(false), onEnd, onQuit,
  }: {
    game: GameState
    drawWord: () => Word
    paused?: boolean
    onEnd: (played: Played[], last: { word: Word; guessed: boolean } | null) => void
    onQuit: () => void
  } = $props()

  const total = game.o.roundSeconds * 1000
  let phase = $state<'count' | 'play' | 'last' | 'done'>('count')
  let count = $state(3)
  let remaining = $state(total)
  let word = $state<Word | null>(null)
  let n = $state(0) // bumps on every new word, keys the card animation
  let dir = $state(1)
  let played = $state<Played[]>([])
  let streak = $state(0)
  let delta = $state<number | null>(null) // floating +N / −1 after each answer
  let shake = $state(false)
  const fire = $derived(streak >= 3)
  const who = explainer(game) // fixed for the whole round
  const heat = $derived(Math.min(streak - 3, 6)) // flames grow with every extra word

  /** A row of outlined flame tongues in a 400×200 box; overshoots the sides so no edge stroke shows. */
  function tongues(peaks: number[], base: number) {
    const w = 420 / peaks.length
    const v = 200 - base
    let d = `M-10 210L-10 ${v}`
    peaks.forEach((h, i) => {
      const x = -10 + i * w, p = 200 - h
      d += `C${x + w * 0.35} ${v - 10} ${x + w * 0.3} ${p + 30} ${x + w * 0.55} ${p}`
      d += `C${x + w * 0.6} ${p + 35} ${x + w * 0.8} ${v - 15} ${x + w} ${v}`
    })
    return d + 'L410 210Z'
  }
  const FLAMES = [
    { d: tongues([170, 140, 190, 150, 175], 95), fill: 'var(--red)' },
    { d: tongues([120, 145, 105, 150, 115, 135], 60), fill: 'var(--orange)' },
    { d: tongues([75, 95, 65, 90, 70, 100, 80], 32), fill: 'var(--yellow)' },
  ]
  const rise = (_: Element) => ({ duration: 320, easing: backOut, css: (t: number) => `transform: translateY(${(1 - t) * 100}%)` })
  const sink = (_: Element) => ({ duration: 220, css: (t: number) => `transform: translateY(${(1 - t) * 100}%)` })

  const sec = $derived(Math.ceil(remaining / 1000))
  const clock = $derived(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
  const totalClock = `${Math.floor(game.o.roundSeconds / 60)}:${String(game.o.roundSeconds % 60).padStart(2, '0')}`
  const score = $derived(game.scores[game.team] + roundPoints(played, game.o))
  const guessed = $derived(played.filter((p) => p.got).length)

  let deadline = 0
  let timer: ReturnType<typeof setInterval> | undefined
  let lastSec = Math.ceil(total / 1000)
  let endTimer: ReturnType<typeof setTimeout> | undefined

  function tick() {
    remaining = Math.max(0, deadline - performance.now())
    const s = Math.ceil(remaining / 1000)
    if (s !== lastSec) {
      lastSec = s
      if (s > 0 && s <= 5) sfx.tick(s)
    }
    if (remaining <= 0) timeUp()
  }
  function startClock() {
    deadline = performance.now() + remaining
    timer = setInterval(tick, 100)
  }
  function stopClock() {
    clearInterval(timer)
    timer = undefined
    remaining = Math.max(0, deadline - performance.now())
  }

  // The clock runs only while playing and not paused.
  $effect(() => {
    if (phase !== 'play' || paused) return
    untrack(startClock)
    return () => untrack(stopClock)
  })

  function next() {
    word = drawWord()
    n++
  }
  function answer(got: boolean) {
    if (phase !== 'play' || paused || !word) return
    dir = got ? 1 : -1
    played.push({ word, got })
    delta = got ? wordPoints(word, game.o) : game.o.skipPenalty ? -1 : 0
    if (got) {
      streak++
      streak === 3 ? sfx.fire() : sfx.correct(streak)
    } else {
      streak = 0
      sfx.skip()
    }
    next()
  }
  function timeUp() {
    clearInterval(timer)
    phase = game.o.lastWord ? 'last' : 'done'
    shake = true
    sfx.timeUp()
    // Let the shake and buzzer land before leaving the screen.
    if (phase === 'done') endTimer = setTimeout(() => onEnd($state.snapshot(played), null), 600)
  }
  function finishLast(guessedIt: boolean) {
    onEnd($state.snapshot(played), word ? { word: $state.snapshot(word), guessed: guessedIt } : null)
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
        next()
        phase = 'play'
      }
    }, 550)
    const onHide = () => { if (document.hidden && phase === 'play') paused = true }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(iv)
      clearInterval(timer)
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

  <div class="row between time" class:hurry={sec <= 10 && phase === 'play'}>
    {#key sec <= 10 ? sec : 0}<span class="display clock" class:beat={sec <= 10}>{clock}</span>{/key}
    <span class="muted of">/ {totalClock}</span>
  </div>
  <div class="bar"><div class="fill" style="width: {(remaining / total) * 100}%"></div></div>

  <div class="stage" class:hidden={paused}>
    {#if fire && phase === 'play'}
      <!-- Tips peek out from behind the card's top edge; the card paints over the rest. -->
      <div class="flames" style="--heat: {heat}" in:rise out:sink aria-hidden="true">
        {#each FLAMES as f, i}
          <svg class="layer l{i}" viewBox="0 0 400 200" preserveAspectRatio="none"><path d={f.d} fill={f.fill} /></svg>
        {/each}
        {#each [20, 55, 82] as x, i}<span class="ember" style="left: {x}%; --i: {i}"></span>{/each}
      </div>
    {/if}
    {#if phase === 'count'}
      {#key count}<div class="count display" in:popIn>{count}</div>{/key}
    {:else if word}
      {#key n}
        <div class="box card" class:last={phase === 'last'} in:popIn out:toss={{ dir }}>
          {#if phase === 'last'}
            <span class="tag pop">{t('lastWordTitle')}</span>
          {:else if fire}
            <span class="tag streak"><Icon name="flame" stroke={2.5} />×{streak}</span>
          {:else}
            <span class="tag" style="background: var(--yellow)">{t(word.d as Key)} · {t(`t_${word.theme}` as Key)}</span>
          {/if}
          <span class="display word" class:long={word.w.length > 11}>{word.w}</span>
          <span class="muted hint">{phase === 'last' ? t('lastWordSub') : t(game.id === 'alias' ? 'aliasDesc' : 'charadesDesc')}</span>
        </div>
      {/key}
      {#if delta}
        {#key n}<span class="delta display" class:minus={delta < 0}>{delta > 0 ? `+${delta}` : '−1'}</span>{/key}
      {/if}
    {/if}
  </div>

  {#if phase === 'last'}
    <div class="row actions pop">
      <button type="button" class="btn big" data-quiet onclick={() => finishLast(false)}>{t('nobody')}</button>
      <button type="button" class="btn big go wide2" data-quiet onclick={() => finishLast(true)}>{t('guessed')}</button>
    </div>
  {:else}
    <div class="row actions">
      <button type="button" class="btn big" data-quiet disabled={phase !== 'play'} onclick={() => answer(false)}>{t('skip')}</button>
      <button type="button" class="btn big go wide2" data-quiet disabled={phase !== 'play'} onclick={() => answer(true)}>{t('got')}</button>
    </div>
  {/if}
  <p class="stats muted">{t('stats', { g: guessed, s: played.length - guessed })}</p>
</main>

{#if paused}
  <div class="backdrop" transition:fade={{ duration: 120 }}>
    <div class="box pausebox" role="dialog" aria-modal="true" aria-label={t('paused')} in:popIn>
      <span class="badge"><Icon name="pause" size={30} stroke={3.4} /></span>
      <h2 class="h1 ptitle">{t('paused')}</h2>
      <div class="pstats">
        <span class="pstat"><span class="display">{clock}</span><span class="label">{t('left')}</span></span>
        <span class="pstat"><span class="display">{guessed}</span><span class="label">{t('got')}</span></span>
      </div>
      <button type="button" class="resume" onclick={() => (paused = false)}>
        <span class="play"><Icon name="play" size={22} stroke={3} /></span>{t('resume')}
      </button>
      <button type="button" class="pquit" onclick={onQuit}><Icon name="close" size={18} stroke={3} />{t('quit')}</button>
    </div>
  </div>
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
  .bar { height: 18px; border: var(--bw) solid var(--line); border-radius: 9px; overflow: hidden; background: var(--surface); flex: none; }
  .fill { height: 100%; background: var(--red); border-right: var(--bw) solid var(--line); }
  .stage { flex: 1; min-height: 180px; display: grid; margin: 8px 6px 10px 0; }
  .stage > :global(*) { grid-area: 1 / 1; }
  /* Blur, not just dim, so nobody can peek at the word behind the pause dialog. */
  .stage { transition: filter .15s; }
  .stage.hidden { filter: blur(22px); }
  /* Pause: a centred card with a floating badge, the round so far, and two clearly different buttons. */
  .backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: var(--pad); background: rgba(0, 0, 0, .55); }
  .pausebox {
    position: relative; width: 100%; max-width: 360px; padding: 44px 22px 22px;
    display: flex; flex-direction: column; align-items: center; gap: 16px; box-shadow: 8px 8px 0 var(--line);
  }
  .badge {
    position: absolute; top: -32px; width: 64px; height: 64px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 18px;
    box-shadow: 4px 4px 0 var(--line); transform: rotate(-6deg); animation: float 2.4s ease-in-out infinite;
  }
  .ptitle { text-align: center; font-size: clamp(30px, 10vw, 40px); }
  .pstats { display: flex; gap: 10px; width: 100%; }
  .pstat {
    flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 6px;
    background: var(--bg); border: var(--bw) solid var(--line); border-radius: var(--r-sm);
  }
  .pstat .display { font-size: 24px; }
  .resume {
    width: 100%; min-height: 72px; display: flex; align-items: center; justify-content: center; gap: 14px;
    background: var(--green); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 20px;
    box-shadow: 6px 6px 0 var(--line); font-family: var(--display); font-weight: 800; font-size: clamp(18px, 6vw, 22px); text-transform: uppercase;
    transition: transform .08s, box-shadow .08s;
  }
  .resume:active { transform: translate(6px, 6px); box-shadow: 0 0 0 var(--line); }
  .play {
    width: 42px; height: 42px; display: grid; place-items: center; padding-left: 3px;
    background: #fff; border: var(--bw) solid var(--ink); border-radius: 50%; animation: pulse 1.2s ease-out infinite alternate;
  }
  .pquit {
    display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 18px;
    background: none; color: var(--red-text); border: var(--bw) dashed currentColor; border-radius: 99px;
    font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: .04em;
    transition: transform .1s, background-color .15s;
  }
  .pquit:active { transform: scale(.94); background: var(--red); color: var(--ink); }
  .card {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
    padding: 20px; text-align: center; box-shadow: 6px 6px 0 var(--line); min-width: 0;
  }
  .card { position: relative; z-index: 1; }
  .card.last { background: var(--pink); color: var(--ink); }
  .flames {
    position: relative; z-index: 0; align-self: start; height: 64px; margin: calc(-18px - var(--heat) * 1px) 22px 0 16px;
    pointer-events: none; transition: margin .35s var(--bounce);
  }
  .layer { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; transform-origin: 50% 100%; }
  .layer path { stroke: var(--line); stroke-width: 3; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .l0 { animation: flick .55s ease-in-out infinite alternate; }
  .l1 { animation: flick .42s ease-in-out -.2s infinite alternate-reverse; }
  .l2 { animation: flick .36s ease-in-out -.1s infinite alternate; }
  @keyframes flick {
    from { transform: scaleY(.9) skewX(-3deg); }
    to { transform: scaleY(1.07) skewX(3deg); }
  }
  .ember {
    position: absolute; top: 14px; width: 6px; height: 6px; background: var(--yellow);
    border: 2px solid var(--line); border-radius: 2px;
    animation: ember 1.3s ease-out infinite both; animation-delay: calc(var(--i) * -0.45s);
  }
  @keyframes ember {
    from { transform: translateY(0) rotate(0) scale(1); opacity: 1; }
    to { transform: translateY(-34px) rotate(200deg) scale(.4); opacity: 0; }
  }
  .streak { display: inline-flex; align-items: center; gap: 4px; font-size: 16px; background: var(--red); color: var(--ink); animation: wiggle .5s ease-in-out infinite; }
  .streak :global(svg) { width: 18px; height: 18px; }
  .delta {
    place-self: start end; z-index: 2; margin: -10px -4px 0 0; padding: 2px 10px; font-size: 22px;
    background: var(--green); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 12px;
    pointer-events: none; animation: delta .7s ease-out both;
  }
  .delta.minus { background: var(--red); }
  @keyframes delta {
    0% { transform: translateY(10px) scale(.5) rotate(-8deg); opacity: 0; }
    20% { transform: translateY(0) scale(1.15) rotate(4deg); opacity: 1; }
    70% { opacity: 1; }
    100% { transform: translateY(-34px) scale(.9) rotate(0); opacity: 0; }
  }
  .shake { animation: shake .45s cubic-bezier(.36, .07, .19, .97); }
  @keyframes shake {
    10%, 90% { transform: translateX(-2px); }
    20%, 80% { transform: translateX(5px) rotate(.4deg); }
    30%, 50%, 70% { transform: translateX(-9px) rotate(-.6deg); }
    40%, 60% { transform: translateX(9px) rotate(.6deg); }
  }
  .card.last .hint { color: var(--ink); }
  .word { font-size: clamp(26px, 9vw, 34px); line-height: 1.1; overflow-wrap: anywhere; hyphens: auto; max-width: 100%; }
  .word.long { font-size: clamp(20px, 7vw, 28px); }
  .hint { font-size: 14px; font-weight: 700; }
  .count { place-self: center; font-size: 120px; color: var(--text); text-shadow: 6px 6px 0 var(--yellow); }
  .actions { gap: 12px; }
  /* Content-sized so long labels (ПРОПУСТИТИ) keep their padding on narrow phones. */
  .actions .btn { flex: 1 1 auto; min-width: 0; padding: 0 12px; font-size: clamp(14px, 4.4vw, 17px); letter-spacing: 0; }
  .actions .wide2 { flex-grow: 1.4; }
  .stats { text-align: center; font-size: 13px; font-weight: 800; }
</style>
