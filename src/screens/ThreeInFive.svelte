<script lang="ts">
  import { onMount } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import HowTo from '../components/HowTo.svelte'
  import Icon from '../components/Icon.svelte'
  import Players from '../components/Players.svelte'
  import Podium from '../components/Podium.svelte'
  import Stepper from '../components/Stepper.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { t } from '../lib/i18n'
  import { nav } from '../lib/nav'
  import { addPoints, fresh, ranking, roundWinner, seat, type Scores } from '../lib/party'
  import { sfx } from '../lib/sound'
  import { keepParty, load, resumeParty, save, settings } from '../lib/store.svelte'
  import { popIn } from '../lib/ui'
  import { TOPICS } from '../words'

  let { onBack, resume = false }: { onBack: () => void; resume?: boolean } = $props()

  // Continue on Home: the game kept below, back at the start of the turn (a running clock can't be resumed).
  type Snap = { o: { seconds: number; target: number; adult: boolean }; players: string[]; turns: number; scores: Scores; used: string[]; last: boolean | null }
  const was = resume ? resumeParty<Snap>('three') : null

  let o = $state(was?.o ?? load('opts-three', { seconds: 5, target: 5, adult: false }))
  let players = $state(was?.players ?? load<string[]>('players', []))
  let draft = $state('')

  type Phase = 'setup' | 'turn' | 'topic' | 'timer' | 'judge' | 'end'
  let phase = $state<Phase>(was ? 'turn' : 'setup')
  let turns = $state(was?.turns ?? 0)
  let scores = $state<Scores>(was?.scores ?? {})
  let topic = $state('')
  let used: string[] = was?.used ?? []
  let left = $state(0) // ms
  let last = $state<boolean | null>(was?.last ?? null) // the previous answer, for a quick flash on the next turn card
  let askQuit = $state(false)
  keepParty('three', () => (phase === 'setup' || phase === 'end' ? null : { o, players, turns, scores, used, last }))

  const who = $derived(players[turns % players.length] ?? '')
  const board = $derived(ranking(players, scores))
  const round = $derived(Math.floor(turns / Math.max(1, players.length)) + 1)

  function start() {
    players = seat(players, draft, 12)
    draft = ''
    save('players', players)
    save('opts-three', o)
    scores = {}
    turns = 0
    used = []
    last = null
    phase = 'turn'
  }
  function newTopic() {
    const tp = TOPICS[settings.lang]
    topic = fresh([...tp.wide, ...tp.narrow, ...(o.adult ? tp.adult : [])], used)
    used.push(topic)
  }
  function show() {
    newTopic()
    phase = 'topic'
  }

  let frame = 0
  let lastSec = 0
  function go() {
    const end = performance.now() + o.seconds * 1000
    left = o.seconds * 1000
    lastSec = o.seconds
    phase = 'timer'
    sfx.go()
    const tick = () => {
      left = Math.max(0, end - performance.now())
      const s = Math.ceil(left / 1000)
      if (s !== lastSec) { lastSec = s; if (s > 0) sfx.tick(s) }
      if (left <= 0) { sfx.timeUp(); phase = 'judge'; return }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  function score(got: boolean) {
    cancelAnimationFrame(frame)
    if (got) { scores = addPoints(scores, [who], 1); sfx.correct() }
    else sfx.miss()
    last = got
    turns++
    if (roundWinner(players, scores, turns, o.target)) phase = 'end'
    else phase = 'turn'
  }

  onMount(() => {
    nav.back = () => { if (phase === 'setup' || phase === 'end') onBack(); else askQuit = true }
    return () => { nav.back = null; cancelAnimationFrame(frame) }
  })
</script>

<main class="screen fixed">
  {#if phase === 'setup'}
    <header class="row">
      <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
      <h1 class="h1 grow ellipsis title">{t('three')}</h1>
      <HowTo id="three" />
    </header>
    <div class="scroll">
      <Players bind:players bind:draft min={2} max={12} hint={t('threePlayersHint')} />
      <section class="box p-sec rise" style="--i: 1">
        <Stepper label={t('threeTime')} bind:value={o.seconds} min={3} max={10} unit={t('sec')} />
        <Stepper label={t('target')} bind:value={o.target} min={3} max={15} />
        <Toggle label={t('t_adult')} hint={t('adultTopics')} bind:checked={o.adult} />
      </section>
    </div>
    <footer class="p-foot">
      <button type="button" class="btn huge wide go" disabled={seat(players, draft).length < 2} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
    </footer>

  {:else if phase === 'end'}
    <Podium rows={board} onAgain={start} onMenu={onBack} />

  {:else}
    <header class="row between">
      <button type="button" class="btn icon" aria-label={t('quit')} onclick={() => (askQuit = true)}><Icon name="close" stroke={3} /></button>
      <span class="label">{t('round', { n: round })}</span>
      <span class="tag">{t('toWin', { n: o.target })}</span>
    </header>

    {#if phase === 'turn'}
      <div class="scroll">
        {#key turns}
          <section class="box card pop" style="background: var(--yellow)">
            <span class="label ink">{t('answers')}</span>
            <h1 class="display p-big">{who}</h1>
            <p class="ink strong">{t('readerTakes', { name: who })}</p>
          </section>
        {/key}
        <section class="box p-sec rise" style="--i: 1">
          {#each board as r, i (r.name)}
            <div class="row line" class:me={r.name === who}>
              <span class="display place">{board.findIndex((x) => x.score === r.score) + 1}</span><span class="grow ellipsis">{r.name}</span><span class="display">{r.score}</span>
            </div>
          {/each}
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={show}><Icon name="eye" />{t('showTopic')}</button>
      </div>

    {:else if phase === 'topic'}
      <div class="stage">
        <section class="box card topic pop">
          <span class="label">{t('nameThree')}</span>
          {#key topic}<span class="display text" in:popIn>{topic}</span>{/key}
          <span class="p-hint">{t('readAloud', { name: who })}</span>
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn big wide" onclick={newTopic}><Icon name="dice" size={20} />{t('newTopic')}</button>
        <button type="button" class="btn huge wide go" onclick={go}><Icon name="timer" />{t('goSeconds', { n: o.seconds })}</button>
      </div>

    {:else if phase === 'timer'}
      <div class="stage">
        <div class="ring" style="--p: {left / (o.seconds * 1000)}">
          <span class="display sec">{#key Math.ceil(left / 1000)}<span class="bump">{Math.ceil(left / 1000)}</span>{/key}</span>
        </div>
        <p class="display topicsmall">{topic}</p>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={() => score(true)}><Icon name="check" stroke={3} />{t('threeDone')}</button>
      </div>

    {:else if phase === 'judge'}
      <div class="stage">
        <section class="box card topic pop">
          <span class="label">{topic}</span>
          <h1 class="h1">{t('didThree', { name: who })}</h1>
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={() => score(true)}><Icon name="check" stroke={3} />{t('yesThree')}</button>
        <button type="button" class="btn huge wide danger" onclick={() => score(false)}><Icon name="close" stroke={3} />{t('noThree')}</button>
      </div>
    {/if}
  {/if}
</main>

{#if askQuit}
  <GameMenu
    kind="quit" title={t('quitTitle')} hint={t('quitHint')}
    teams={board.map((r, i) => ({ name: r.name, score: r.score, color: i === 0 ? 'var(--yellow)' : 'var(--surface)' }))}
    primary={t('keepPlaying')} onPrimary={() => (askQuit = false)} onQuit={() => { askQuit = false; cancelAnimationFrame(frame); phase = 'setup' }}
  />
{/if}

<style>
  .title { text-align: center; font-size: clamp(17px, 5.4vw, 24px); }
  .card { padding: 22px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .ink { color: var(--ink); }
  .strong { font-size: 16px; font-weight: 800; }
  .line { font-size: 16px; font-weight: 800; }
  .line.me .grow { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 4px; }
  .place { width: 22px; color: var(--muted); }
  .stage { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; }
  .topic { color: var(--text); width: 100%; align-items: center; text-align: center; }
  .text { font-size: clamp(26px, 8.5vw, 36px); line-height: 1.15; overflow-wrap: anywhere; }
  /* The ring empties as the seconds run out. */
  .ring {
    width: min(64vw, 260px); aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%;
    border: var(--bw) solid var(--line); box-shadow: 5px 5px 0 var(--line);
    background: conic-gradient(var(--red) calc(var(--p) * 360deg), var(--surface) 0);
  }
  .sec {
    width: 62%; aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%;
    background: var(--surface); border: var(--bw) solid var(--line); font-size: clamp(64px, 22vw, 96px);
  }
  .topicsmall { text-align: center; font-size: 20px; overflow-wrap: anywhere; }
</style>
