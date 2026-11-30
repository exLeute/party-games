<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import Modal from '../components/Modal.svelte'
  import { roundPoints, wordPoints, type GameState, type Played, type Word } from '../lib/game'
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
      <span class="ellipsis team">{game.o.teams[game.team]}</span>
    </div>
    {#key score}<span class="score display bump">{score}</span>{/key}
  </header>

  <div class="row between time" class:hurry={sec <= 10 && phase === 'play'}>
    {#key sec <= 10 ? sec : 0}<span class="display clock" class:beat={sec <= 10}>{clock}</span>{/key}
    <span class="muted of">/ {totalClock}</span>
  </div>
  <div class="bar"><div class="fill" style="width: {(remaining / total) * 100}%"></div></div>

  <div class="stage">
    {#if phase === 'count'}
      {#key count}<div class="count display" in:popIn>{count}</div>{/key}
    {:else if word}
      {#key n}
        <div class="box card" class:last={phase === 'last'} class:fire={fire && phase === 'play'} in:popIn out:toss={{ dir }}>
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
  <Modal title={t('paused')}>
    <button type="button" class="btn huge wide go" onclick={() => (paused = false)}><Icon name="play" />{t('resume')}</button>
    <button type="button" class="btn big wide danger" onclick={onQuit}>{t('quit')}</button>
  </Modal>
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
  .card {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
    padding: 20px; text-align: center; box-shadow: 6px 6px 0 var(--line); min-width: 0;
  }
  .card.last { background: var(--pink); color: var(--ink); }
  .card.fire { background: var(--orange); color: var(--ink); box-shadow: 6px 6px 0 var(--red); }
  .card.fire .hint { color: var(--ink); }
  .streak { display: inline-flex; align-items: center; gap: 4px; font-size: 16px; background: var(--red); color: var(--ink); animation: wiggle .5s ease-in-out infinite; }
  .streak :global(svg) { width: 18px; height: 18px; }
  .delta {
    place-self: start end; z-index: 1; margin: -10px -4px 0 0; padding: 2px 10px; font-size: 22px;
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
