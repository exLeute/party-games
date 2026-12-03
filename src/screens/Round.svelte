<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { backOut } from 'svelte/easing'
  import GameMenu from '../components/GameMenu.svelte'
  import Icon from '../components/Icon.svelte'
  import { explainer, roundPoints, wordPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { settings } from '../lib/store.svelte'
  import { popIn, toss } from '../lib/ui'

  let {
    game, drawWord, paused = $bindable(false), onEnd, onQuit,
  }: {
    game: GameState
    drawWord: (played: Played[]) => Word | null // null: the hat is empty
    paused?: boolean
    onEnd: (played: Played[], last: { word: Word; guessed: boolean } | null) => void
    onQuit: () => void
  } = $props()

  const unlimited = !!game.o.unlimited
  const total = game.o.roundSeconds * 1000
  const stage = game.hat?.stage ?? 0
  let phase = $state<'count' | 'play' | 'last' | 'done'>('count')
  let count = $state(3)
  let elapsed = $state(0) // ms of play, pauses excluded
  const remaining = $derived(Math.max(0, total - elapsed))
  let empty = $state(false) // the hat ran out of words mid-turn
  let shownAt = 0 // elapsed when the current word appeared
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

  const sec = $derived(unlimited ? Math.floor(elapsed / 1000) : Math.ceil(remaining / 1000))
  const clock = $derived(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
  const hurry = $derived(!unlimited && sec <= 10 && phase === 'play')
  const totalClock = `${Math.floor(game.o.roundSeconds / 60)}:${String(game.o.roundSeconds % 60).padStart(2, '0')}`
  const score = $derived(game.scores[game.team] + roundPoints(played, game.o))
  const guessed = $derived(played.filter((p) => p.got).length)

  // The clock runs every frame, so the bar glides instead of stepping (short rounds made the steps obvious).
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
    if (remaining <= 0) timeUp()
  }
  function startClock() {
    base = performance.now() - elapsed
    frame = requestAnimationFrame(tick)
  }
  function stopClock() {
    cancelAnimationFrame(frame)
    frame = 0
    elapsed = performance.now() - base
  }

  // The clock runs only while playing and not paused.
  $effect(() => {
    if (phase !== 'play' || paused) return
    untrack(startClock)
    return () => untrack(stopClock)
  })

  function next() {
    veiled = false
    word = drawWord($state.snapshot(played))
    shownAt = elapsed
    n++
    if (!word) hatEmpty()
  }
  function answer(got: boolean, x = 0) {
    if (phase !== 'play' || paused || !word) return
    dir = got ? 1 : -1
    flingX = x
    played.push({ word, got, ms: Math.round(elapsed - shownAt) })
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
  function hatEmpty() {
    cancelAnimationFrame(frame)
    phase = 'done'
    empty = true
    sfx.win()
    endTimer = setTimeout(() => onEnd($state.snapshot(played), null), 1300)
  }
  function endTurn() {
    if (phase !== 'play' || paused) return
    cancelAnimationFrame(frame)
    phase = 'done'
    sfx.timeUp()
    onEnd($state.snapshot(played), null)
  }
  function timeUp() {
    cancelAnimationFrame(frame)
    phase = game.o.lastWord && !game.hat ? 'last' : 'done'
    shake = true
    sfx.timeUp()
    // Let the shake and buzzer land before leaving the screen.
    if (phase === 'done') endTimer = setTimeout(() => onEnd($state.snapshot(played), null), 600)
  }
  // Swipe the card (optional, in Settings): right for "got it", left for "skip".
  let dragX = $state(0)
  let dragging = $state(false)
  let snap = $state(false) // springs back only when let go short of a swipe
  let flingX = 0 // where a swiped card was let go, so it flies on from there
  let startX = 0
  let pointer = -1
  const SWIPE = 80
  // A short tap on the card (no drag) blurs the word, so the clock runs but nobody can read it.
  let veiled = $state(false)
  let moved = false
  function down(e: PointerEvent) {
    if ((phase !== 'play' && phase !== 'last') || paused) return
    pointer = e.pointerId
    startX = e.clientX
    moved = false
    dragging = true
    snap = false
    ;(e.currentTarget as Element).setPointerCapture(pointer)
  }
  function move(e: PointerEvent) {
    if (!dragging || e.pointerId !== pointer) return
    const dx = e.clientX - startX
    if (Math.abs(dx) > 8) moved = true
    if (settings.swipe && phase === 'play') dragX = dx
  }
  function up(e: PointerEvent) {
    if (!dragging || e.pointerId !== pointer) return
    dragging = false
    if (e.type === 'pointerup' && !moved) veiled = !veiled
    else if (Math.abs(dragX) >= SWIPE) answer(dragX > 0, dragX)
    else snap = true
    dragX = 0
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
      <span class="label">{game.hat ? t('hatStage', { n: stage + 1 }) : t('round', { n: Math.min(...game.turns) + 1 })}</span>
      <span class="ellipsis team">{who ? `${who} · ${game.o.teams[game.team]}` : game.o.teams[game.team]}</span>
    </div>
    {#key score}<span class="score display bump">{score}</span>{/key}
  </header>

  <div class="row between time" class:hurry>
    {#key hurry ? sec : 0}<span class="display clock" class:beat={hurry}>{clock}</span>{/key}
    {#if unlimited}
      <button type="button" class="btn end" disabled={phase !== 'play'} onclick={endTurn}>{t('endTurn')}</button>
    {:else}
      <span class="muted of">/ {totalClock}</span>
    {/if}
  </div>
  {#if !unlimited}<div class="bar"><div class="fill" style="width: {(remaining / total) * 100}%"></div></div>{/if}

  <div class="stage" class:hidden={paused}>
    <!-- Dragging moves this whole layer, so the streak flames stay attached to the card. -->
    <div class="drag" class:snap style:transform={dragX ? `translateX(${dragX}px) rotate(${dragX / 18}deg)` : undefined}>
    {#if phase === 'count'}
      {#key count}<div class="count display" in:popIn>{count}</div>{/key}
    {:else if empty}
      <div class="box card empty" in:popIn><span class="hat-ico"><Icon name="hat" size={44} stroke={2.4} /></span><span class="display word">{t('hatEmpty')}</span></div>
    {:else if word}
      {#key n}
        <!-- One layer per card: the streak flames pop in, sit and fly off together with their card. -->
        <div class="cardwrap" in:popIn out:toss={{ dir, x: flingX }}>
        {#if fire && phase === 'play'}
          <!-- Tips peek out from behind the card's top edge; the card paints over the rest. -->
          <div class="flames" style="--heat: {heat}" in:rise out:sink aria-hidden="true">
            {#each FLAMES as f, i}
              <svg class="layer l{i}" viewBox="0 0 400 200" preserveAspectRatio="none"><path d={f.d} fill={f.fill} /></svg>
            {/each}
            {#each [20, 55, 82] as x, i}<span class="ember" style="left: {x}%; --i: {i}"></span>{/each}
          </div>
        {/if}
        <!-- svelte-ignore a11y_no_static_element_interactions (tapping and swiping are extras; the buttons below do the same) -->
        <div
          class="box card" class:last={phase === 'last'} class:swipe={settings.swipe}
          class:will-got={dragX >= SWIPE} class:will-skip={dragX <= -SWIPE} class:veiled class:fire={fire && phase !== 'last'}
          onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
        >
          {#if veiled}<span class="veil pop"><Icon name="eyeOff" size={16} stroke={2.6} />{t('tapToShow')}</span>{/if}
          {#if phase === 'last'}
            <span class="tag pop">{t('lastWordTitle')}</span>
          {:else}
            {#if fire}
              <!-- Re-keyed on every word so the number stamps in again. -->
              <span class="combo" style="--heat: {heat}" aria-label="×{streak}">
                <span class="spark"><Icon name="flame" stroke={2.2} /></span>
                {#key streak}<span class="display n">×{streak}</span>{/key}
              </span>
            {/if}
            <span class="tag" style="background: var(--yellow)">{game.hat ? t(`stage${stage}` as Key) : `${t(word.d as Key)} · ${t(`t_${word.theme}` as Key)}`}</span>
          {/if}
          <span class="display word" class:long={word.w.length > 11}>{word.w}</span>
          <span class="muted hint">{phase === 'last' ? t('lastWordSub') : game.hat ? t(`rule${stage}` as Key) : t(game.id === 'alias' ? 'aliasDesc' : 'charadesDesc')}</span>
        </div>
        </div>
      {/key}
      {#if delta}
        {#key n}<span class="delta display" class:minus={delta < 0}>{delta > 0 ? `+${delta}` : '−1'}</span>{/key}
      {/if}
    {/if}
    </div>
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
  .bar { height: 18px; border: var(--bw) solid var(--line); border-radius: 9px; overflow: hidden; background: var(--surface); flex: none; }
  .fill { height: 100%; background: var(--red); border-right: var(--bw) solid var(--line); }
  .stage { flex: 1; min-height: 180px; display: grid; margin: 8px 6px 10px 0; }
  .stage > :global(*), .drag > :global(*), .cardwrap > :global(*) { grid-area: 1 / 1; }
  .cardwrap { display: grid; min-width: 0; min-height: 0; }
  .drag { display: grid; min-width: 0; min-height: 0; }
  .drag.snap { transition: transform .25s var(--bounce); }
  /* Blur, not just dim, so nobody can peek at the word behind the pause dialog. */
  .stage { transition: filter .15s; }
  .stage.hidden { filter: blur(22px); }
  .card {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
    padding: 20px; text-align: center; box-shadow: 6px 6px 0 var(--line); min-width: 0;
  }
  .card { position: relative; z-index: 1; }
  .card { touch-action: pan-y; transition: box-shadow .15s; }
  .card.swipe { touch-action: none; }
  .card.fire { padding-top: 64px; }
  /* Tapped away: only the word, its tag and the hint blur; the card itself stays put. */
  .card .tag, .card .word, .card .hint { transition: filter .18s; }
  .veiled .tag, .veiled .word, .veiled .hint { filter: blur(12px); }
  .veil {
    position: absolute; z-index: 2; top: 14px; left: 50%; translate: -50% 0;
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
    background: var(--surface); color: var(--text); border: 2px solid var(--line); border-radius: 8px;
    font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap;
  }
  .card.will-got { box-shadow: 6px 6px 0 var(--green); }
  .card.will-skip { box-shadow: 6px 6px 0 var(--red); }
  .card.empty { background: var(--green); color: var(--ink); }
  .hat-ico { display: grid; animation: wiggle .5s ease-in-out 2; }
  .end { height: 40px; padding: 0 14px; font-size: 14px; }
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
  /* Streak counter: no chip, just an outlined flame and a stamped number hanging at the top of the card. */
  .combo {
    position: absolute; top: 10px; left: 50%; translate: -50% 0; rotate: -7deg; z-index: 1;
    display: flex; align-items: center; pointer-events: none;
    animation: combo-in .5s var(--bounce) backwards, sway 1.4s ease-in-out .5s infinite alternate;
  }
  .veiled .combo { filter: blur(12px); }
  .spark { display: grid; transform-origin: 50% 90%; animation: flicker .3s ease-in-out infinite alternate; }
  .spark :global(svg) {
    width: calc(40px + var(--heat) * 2px); height: calc(40px + var(--heat) * 2px);
    fill: var(--red); color: var(--line); filter: drop-shadow(2px 2px 0 var(--line));
  }
  .n {
    margin-left: -3px; font-size: calc(30px + var(--heat) * 1.5px); line-height: 1; letter-spacing: -.02em;
    color: var(--yellow); -webkit-text-stroke: 2.5px var(--line); paint-order: stroke fill;
    text-shadow: 3px 3px 0 var(--line); animation: stamp .38s var(--bounce) backwards;
  }
  @keyframes combo-in { from { transform: translateY(-14px) scale(.4); opacity: 0; } }
  @keyframes sway { from { transform: rotate(-3deg); } to { transform: rotate(4deg) translateY(-2px); } }
  @keyframes flicker { from { transform: scale(.94, 1.04) skewX(-4deg); } to { transform: scale(1.04, .96) skewX(4deg); } }
  @keyframes stamp { from { transform: scale(1.9) rotate(10deg); opacity: 0; } 60% { opacity: 1; } }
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
