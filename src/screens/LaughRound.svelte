<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import Icon from '../components/Icon.svelte'
  import { explainer, roundPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { popIn, TEAM_COLORS } from '../lib/ui'

  let { game, drawWord, paused = $bindable(false), onEnd, onQuit }: {
    game: GameState
    drawWord: () => Word
    paused?: boolean
    onEnd: (played: Played[]) => void
    onQuit: () => void
  } = $props()

  // Every joke that cracks the other team is a point; the whole room laughing adds one more;
  // with the house rule on, a performer laughing at their own joke costs one. One prompt swap per turn.
  const total = game.o.roundSeconds * 1000
  const corpseRule = game.o.skipPenalty
  let phase = $state<'count' | 'play' | 'done'>('count')
  let count = $state(3)
  let prompt = $state<Word | null>(null)
  let swaps = $state(1)
  let played = $state<Played[]>([])
  let pop = $state<{ n: number; text: string } | null>(null)
  const who = explainer(game)
  const team = game.o.teams[game.team]
  const points = $derived(roundPoints(played, game.o))
  const laughs = $derived(played.filter((p) => p.got && p.word.theme !== 'room').length)
  const rooms = $derived(played.filter((p) => p.word.theme === 'room').length)
  const corpses = $derived(played.filter((p) => !p.got).length)

  // Clock, pauses excluded.
  let elapsed = $state(0)
  let since: number | null = null
  let banked = 0
  let lastSec = Math.ceil(total / 1000)
  const now = () => banked + (since === null ? 0 : performance.now() - since)
  const sec = $derived(Math.max(0, Math.ceil((total - elapsed) / 1000)))
  const clock = $derived(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
  $effect(() => {
    const run = phase === 'play' && !paused
    untrack(() => {
      if (run && since === null) since = performance.now()
      else if (!run && since !== null) { banked = now(); since = null }
    })
  })
  function tick() {
    if (since === null) return
    elapsed = now()
    const s = Math.ceil((total - elapsed) / 1000)
    if (s !== lastSec) { lastSec = s; if (s > 0 && s <= 5) sfx.tick(s) }
    if (elapsed >= total) { since = null; phase = 'done'; sfx.timeUp() }
  }

  let n = 0
  function score(kind: 'laugh' | 'room' | 'corpse') {
    if (phase === 'count' || paused || !prompt) return
    const word = kind === 'laugh' ? prompt : { ...prompt, theme: kind }
    played.push({ word, got: kind !== 'corpse', ms: Math.round(now()) })
    if (kind === 'laugh') sfx.correct(Math.min(laughs, 8))
    else if (kind === 'room') sfx.fire()
    else sfx.miss()
    pop = { n: ++n, text: kind === 'corpse' ? '−1' : '+1' }
  }
  function undo() {
    if (!played.length) return
    played.pop()
    sfx.skip()
  }
  function swap() {
    if (swaps < 1 || phase !== 'play') return
    swaps--
    prompt = drawWord()
    sfx.skip()
  }

  onMount(() => {
    const iv = setInterval(tick, 100)
    sfx.count()
    const c = setInterval(() => {
      if (count > 1) { count--; sfx.count() }
      else { clearInterval(c); sfx.go(); prompt = drawWord(); phase = 'play' }
    }, 700)
    const onHide = () => { if (document.hidden && phase === 'play') paused = true }
    document.addEventListener('visibilitychange', onHide)
    return () => { clearInterval(iv); clearInterval(c); document.removeEventListener('visibilitychange', onHide) }
  })
</script>

<main class="screen fixed">
  <header class="row between">
    <button type="button" class="btn icon" aria-label={t('pause')} disabled={phase !== 'play'} onclick={() => (paused = true)}><Icon name="pause" stroke={3} /></button>
    <div class="who">
      <span class="label">{t('round', { n: Math.min(...game.turns) + 1 })}</span>
      <span class="ellipsis team">{who ? `${who} · ${team}` : team}</span>
    </div>
    {#key points}<span class="score display bump">{points}</span>{/key}
  </header>

  <div class="row between time" class:hurry={sec <= 10 && phase === 'play'}>
    <span class="display clock">{clock}</span>
    <span class="tag">{t('straightFace')}</span>
  </div>
  <div class="bar"><div class="fill" style="width: {Math.max(0, (1 - elapsed / total) * 100)}%"></div></div>

  {#if phase === 'count'}
    <div class="stage">{#key count}<span class="display num" in:popIn>{count}</span>{/key}</div>
  {:else if phase === 'play' && prompt}
    <div class="scroll">
      {#key prompt.w}
        <section class="box card pop" style="background: {TEAM_COLORS[game.team]}">
          <span class="label ink">{t('laughPrompt')}</span>
          <span class="display text">{prompt.w}</span>
        </section>
      {/key}
      <div class="row minor">
        <button type="button" class="btn grow" disabled={!played.length} onclick={undo}><Icon name="back" size={18} />{t('undo')}</button>
        <button type="button" class="btn grow" disabled={swaps < 1} onclick={swap}><Icon name="dice" size={18} />{t('newPrompt')}</button>
      </div>
    </div>
    <div class="actions">
      {#if pop}{#key pop.n}<span class="display delta" class:neg={pop.text !== '+1'}>{pop.text}</span>{/key}{/if}
      <div class="row two">
        <button type="button" class="btn big yellow grow" data-quiet onclick={() => score('room')}>{t('wholeRoom')}</button>
        {#if corpseRule}<button type="button" class="btn big danger grow" data-quiet onclick={() => score('corpse')}>{t('corpsed')}</button>{/if}
      </div>
      <button type="button" class="btn huge wide go gotone" data-quiet onclick={() => score('laugh')}>{t('gotLaugh')}</button>
    </div>
  {:else if phase === 'done'}
    <div class="scroll">
      <section class="box card pop" style="background: {TEAM_COLORS[game.team]}">
        <span class="label ink">{t('timeUp')}</span>
        <span class="display total">{points > 0 ? '+' : ''}{points}</span>
        <div class="stats">
          <span class="tag">{t('laughsN', { n: laughs })}</span>
          {#if rooms}<span class="tag">{t('roomsN', { n: rooms })}</span>{/if}
          {#if corpses}<span class="tag">{t('corpsesN', { n: corpses })}</span>{/if}
        </div>
      </section>
      <p class="p-hint">{t('laughFix')}</p>
    </div>
    <div class="actions">
      <button type="button" class="btn big wide" disabled={!played.length} onclick={undo}><Icon name="back" size={18} />{t('undo')}</button>
      <button type="button" class="btn huge wide go" onclick={() => onEnd($state.snapshot(played))}>{t('next')}<Icon name="arrow" size={24} stroke={3} /></button>
    </div>
  {/if}
</main>

{#if paused}
  <GameMenu
    kind="pause" title={t('paused')}
    stats={[{ v: laughs, label: t('laughsLabel') }, { v: points, label: t('points') }, { v: clock, label: t('left') }]}
    primary={t('resume')} onPrimary={() => (paused = false)} onQuit={onQuit}
  />
{/if}

<style>
  .who { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .team { max-width: 50vw; font-size: 15px; font-weight: 800; }
  .score { min-width: 44px; text-align: right; font-size: 26px; }
  .time { gap: 10px; }
  .clock { font-size: 30px; }
  .hurry .clock { color: var(--red-text); }
  .bar { height: 12px; border: 2px solid var(--line); border-radius: 6px; overflow: hidden; background: var(--surface); margin-top: -8px; }
  .fill { height: 100%; background: var(--yellow); border-right: 2px solid var(--line); }
  .stage { flex: 1; display: grid; place-items: center; }
  .num { font-size: clamp(110px, 40vw, 180px); line-height: 1; }
  .card { padding: 22px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 10px; }
  .ink { color: var(--ink); }
  .text { font-size: clamp(22px, 7vw, 30px); line-height: 1.2; overflow-wrap: break-word; }
  .minor { gap: 10px; margin-top: 14px; }
  .minor .btn { min-height: 48px; font-size: 13px; gap: 6px; }
  .actions { position: relative; display: flex; flex-direction: column; gap: 12px; margin-top: auto; }
  .two { gap: 10px; }
  .two .btn { font-size: clamp(13px, 4vw, 16px); }
  .gotone { min-height: 96px; font-size: clamp(20px, 6.5vw, 28px); }
  .delta {
    position: absolute; right: 18px; top: -40px; font-size: 34px; color: var(--green); -webkit-text-stroke: 1.5px var(--line);
    pointer-events: none; animation: float-up .8s ease-out forwards;
  }
  .delta.neg { color: var(--red); }
  @keyframes float-up { from { transform: translateY(20px) scale(.6); opacity: 0; } 30% { transform: none; opacity: 1; } to { transform: translateY(-30px); opacity: 0; } }
  .total { font-size: clamp(56px, 20vw, 88px); line-height: 1; }
  .stats { display: flex; flex-wrap: wrap; gap: 6px; }
</style>
