<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import Icon from '../components/Icon.svelte'
  import { explainer, roundPoints, wordPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { TEAM_COLORS } from '../lib/ui'

  let { game, drawWord, paused = $bindable(false), onEnd, onQuit }: {
    game: GameState
    drawWord: () => Word
    paused?: boolean
    onEnd: (played: Played[], last: null) => void
    onQuit: () => void
  } = $props()

  // The guesser holds the phone sideways on their forehead, screen to the team.
  // Tip it down (screen to the floor) for a guess, up (screen to the ceiling) to skip.
  const TILT = 0.7 // |up| past ~45° from upright counts as a tilt
  const LEVEL = 0.35 // back within ~20° of upright before the next tilt can count

  const total = game.o.roundSeconds * 1000
  const unlimited = !!game.o.unlimited
  let phase = $state<'ready' | 'count' | 'play' | 'flash' | 'done'>('ready')
  let count = $state(3)
  let word = $state<Word | null>(null)
  let played = $state<Played[]>([])
  let flash = $state<boolean | null>(null) // the last answer, shown big for a moment
  let streak = 0
  let shownAt = 0
  const who = explainer(game)
  const score = $derived(game.scores[game.team] + roundPoints(played, game.o))

  // Clock, pauses excluded.
  let elapsed = $state(0)
  let since: number | null = null
  let banked = 0
  let iv: ReturnType<typeof setInterval> | undefined
  let lastSec = 0
  const now = () => banked + (since === null ? 0 : performance.now() - since)
  const sec = $derived(unlimited ? Math.floor(elapsed / 1000) : Math.max(0, Math.ceil((total - elapsed) / 1000)))
  const clock = $derived(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
  $effect(() => {
    const run = (phase === 'play' || phase === 'flash') && !paused
    untrack(() => {
      if (run && since === null) since = performance.now()
      else if (!run && since !== null) { banked = now(); since = null }
    })
  })
  function tick() {
    if (since === null) return
    elapsed = now()
    if (unlimited) return
    const s = Math.ceil((total - elapsed) / 1000)
    if (s !== lastSec) { lastSec = s; if (s > 0 && s <= 5) sfx.tick(s) }
    if (elapsed >= total) timeUp()
  }

  // Motion: the screen's tilt from the device orientation angles, the same on Android and iPhone.
  let sensor = $state(false)
  let armed = false
  let turn = $state(90) // rotate the page so the word reads the right way up for the team
  const portrait = () => innerHeight > innerWidth
  let tall = $state(portrait())
  function orient(e: DeviceOrientationEvent) {
    if (e.beta === null || e.gamma === null) return
    sensor = true
    const b = (e.beta * Math.PI) / 180
    const g = (e.gamma * Math.PI) / 180
    const up = Math.cos(b) * Math.cos(g) // +1 screen to the ceiling, -1 screen to the floor
    const side = -Math.cos(b) * Math.sin(g) // > 0 when the phone's right edge points up
    if (Math.abs(side) > 0.5) turn = side > 0 ? 90 : -90
    if (Math.abs(up) < LEVEL) armed = true
    else if (armed && Math.abs(up) > TILT && phase === 'play' && !paused) {
      armed = false
      answer(up < 0)
    }
  }

  function ready() {
    if (phase !== 'ready') return
    phase = 'count'
    count = 3
    sfx.count()
    const c = setInterval(() => {
      if (count > 1) { count--; sfx.count() }
      else {
        clearInterval(c)
        sfx.go()
        armed = false // must come back upright first, so a phone still lying flat counts nothing
        next()
        phase = 'play'
        lastSec = Math.ceil(total / 1000)
      }
    }, 1000)
  }
  function next() {
    word = drawWord()
    shownAt = now()
  }
  let flashTimer: ReturnType<typeof setTimeout> | undefined
  function answer(got: boolean) {
    if (phase !== 'play' || !word || paused) return
    played.push({ word, got, ms: Math.round(now() - shownAt) })
    if (got) { streak++; streak === 3 ? sfx.fire() : sfx.correct(streak) }
    else { streak = 0; sfx.skip() }
    flash = got
    phase = 'flash'
    flashTimer = setTimeout(() => {
      if (phase !== 'flash') return
      next()
      phase = 'play'
    }, 700)
  }
  function timeUp() {
    clearTimeout(flashTimer)
    phase = 'done'
    sfx.timeUp()
    setTimeout(() => onEnd($state.snapshot(played), null), 1400)
  }
  function endTurn() {
    if (phase !== 'play') return
    timeUp()
  }

  onMount(() => {
    iv = setInterval(tick, 100)
    addEventListener('deviceorientation', orient)
    const onResize = () => (tall = portrait())
    addEventListener('resize', onResize)
    const onHide = () => { if (document.hidden && (phase === 'play' || phase === 'flash')) paused = true }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(iv)
      clearTimeout(flashTimer)
      removeEventListener('deviceorientation', orient)
      removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onHide)
    }
  })
</script>

<div class="stage" class:tall={tall && phase !== 'ready'} style="--turn: {turn}deg; background: {TEAM_COLORS[game.team]}">
  <header class="top">
    <button type="button" class="btn icon" aria-label={t('pause')} disabled={phase !== 'play' && phase !== 'flash'} onclick={() => (paused = true)}><Icon name="pause" stroke={3} /></button>
    <span class="display clock">{clock}</span>
    {#if unlimited}<button type="button" class="btn end" disabled={phase !== 'play'} onclick={endTurn}>{t('endTurn')}</button>{/if}
    {#key score}<span class="display pts bump">{score}</span>{/key}
  </header>

  {#if phase === 'ready'}
    <button type="button" class="middle readybtn" onclick={ready}>
      <span class="phone"><Icon name="forehead" size={64} stroke={2.2} /></span>
      <span class="display msg">{who ?? game.o.teams[game.team]}</span>
      <span class="sub">{t('onForehead')}</span>
      <span class="sub">{t('tiltHow')}</span>
      <span class="btn huge go fake">{t('imReady')}</span>
    </button>
  {:else if phase === 'count'}
    <div class="middle">
      {#key count}<span class="display num bump">{count}</span>{/key}
      <span class="sub">{t('onForehead')}</span>
    </div>
  {:else if phase === 'play' && word}
    <div class="middle">
      {#key word.w}<span class="display word bump">{word.w}</span>{/key}
    </div>
    {#if !sensor}
      <!-- No motion sensor (or it was not allowed): the team taps for the guesser. -->
      <div class="taps">
        <button type="button" class="tap skip" onclick={() => answer(false)}><Icon name="skipicon" size={28} stroke={3} />{t('skip')}</button>
        <button type="button" class="tap got" onclick={() => answer(true)}><Icon name="check" size={28} stroke={3} />{t('got')}</button>
      </div>
    {/if}
  {:else if phase === 'flash'}
    <div class="middle result" class:yes={flash} class:no={!flash}>
      <span class="display big bump">{flash ? `+${word ? wordPoints(word, game.o) : 1}` : t('skip')}</span>
      <span class="sub">{word?.w}</span>
    </div>
  {:else if phase === 'done'}
    <div class="middle result no">
      <span class="display big bump">{t('timeUp')}</span>
    </div>
  {/if}
  {#if phase === 'play' && sensor}<p class="hint">{t('tiltHint')}</p>{/if}
</div>

{#if paused}
  <GameMenu
    kind="pause" title={t('paused')}
    stats={[{ v: played.filter((p) => p.got).length, label: t('got') }, { v: played.filter((p) => !p.got).length, label: t('skip') }, { v: clock, label: t('left') }]}
    primary={t('resume')} onPrimary={() => (paused = false)} onQuit={onQuit}
  />
{/if}

<style>
  .stage {
    position: fixed; inset: 0; display: flex; flex-direction: column; color: var(--ink);
    padding: calc(env(safe-area-inset-top) + 14px) 20px calc(env(safe-area-inset-bottom) + 14px);
    user-select: none; -webkit-user-select: none;
  }
  /* The app is locked to portrait, so sideways play turns the page itself. */
  .stage.tall {
    inset: auto; top: 50%; left: 50%; width: 100vh; width: 100dvh; height: 100vw;
    transform: translate(-50%, -50%) rotate(var(--turn)); transition: transform .3s;
    padding: 14px calc(env(safe-area-inset-top) + 20px);
  }
  .top { display: flex; align-items: center; gap: 12px; }
  .clock { flex: 1; text-align: center; font-size: 24px; }
  .pts { min-width: 44px; text-align: right; font-size: 24px; }
  .end { min-height: 44px; padding: 0 12px; font-size: 13px; }
  .middle { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; min-height: 0; }
  .readybtn { background: none; border: 0; color: var(--ink); }
  .phone { animation: float 2.2s ease-in-out infinite; }
  .msg { font-size: clamp(24px, 7vmax, 40px); overflow-wrap: anywhere; }
  .sub { font-size: 16px; font-weight: 800; max-width: 34em; }
  .fake { margin-top: 8px; padding: 0 32px; pointer-events: none; }
  .num { font-size: clamp(80px, 30vmin, 160px); line-height: 1; }
  .word { font-size: clamp(44px, 18vmin, 120px); line-height: 1.05; overflow-wrap: anywhere; hyphens: auto; }
  .result { margin: 0 -20px; border-radius: 0; }
  .result.yes { background: var(--green); }
  .result.no { background: var(--orange); }
  .big { font-size: clamp(56px, 20vmin, 120px); line-height: 1; }
  .hint { text-align: center; font-size: 13px; font-weight: 800; opacity: .7; }
  .taps { display: flex; gap: 12px; }
  .tap {
    flex: 1; min-height: 64px; display: flex; align-items: center; justify-content: center; gap: 8px;
    border: var(--bw) solid var(--line); border-radius: 14px; box-shadow: 4px 4px 0 var(--line);
    font-family: var(--display); font-size: 18px; color: var(--ink);
  }
  .tap:active { transform: translate(4px, 4px); box-shadow: none; }
  .skip { background: var(--orange); }
  .got { background: var(--green); }
</style>
