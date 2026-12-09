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
  import { addPoints, fresh, ranking, roundWinner, seat, withSomeone, type Scores } from '../lib/party'
  import { sfx } from '../lib/sound'
  import { keepParty, load, resumeParty, save, settings } from '../lib/store.svelte'
  import { DARES, TRUTHS } from '../words'

  let { onBack, resume = false }: { onBack: () => void; resume?: boolean } = $props()

  type Kind = 'truth' | 'dare'
  type Phase = 'setup' | 'turn' | 'card' | 'end'
  // Continue on Home: the game kept below, as it was.
  type Snap = { o: { target: number; adult: boolean }; players: string[]; phase: Phase; turns: number; scores: Scores; kind: Kind; card: string; swapped: boolean; used: Record<Kind, string[]> }
  const was = resume ? resumeParty<Snap>('truth') : null

  let o = $state(was?.o ?? load('opts-truth', { target: 5, adult: false }))
  let players = $state(was?.players ?? load<string[]>('players', []))
  let draft = $state('')

  let phase = $state<Phase>(was?.phase ?? 'setup')
  let turns = $state(was?.turns ?? 0)
  let scores = $state<Scores>(was?.scores ?? {})
  let kind = $state<Kind>(was?.kind ?? 'truth')
  let card = $state(was?.card ?? '')
  let swapped = $state(was?.swapped ?? false) // one free new card per turn, for a dare that can't be done here
  const used: Record<Kind, string[]> = was?.used ?? { truth: [], dare: [] }
  let askQuit = $state(false)
  keepParty('truth', () => (phase === 'setup' || phase === 'end' ? null : { o, players, phase, turns, scores, kind, card, swapped, used }))

  const who = $derived(players[turns % players.length] ?? '')
  const board = $derived(ranking(players, scores))
  const round = $derived(Math.floor(turns / Math.max(1, players.length)) + 1)

  function start() {
    players = seat(players, draft, 16)
    draft = ''
    save('players', players)
    save('opts-truth', o)
    scores = {}
    turns = 0
    used.truth = []
    used.dare = []
    phase = 'turn'
  }
  function choose(k: Kind | 'random') {
    kind = k === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : k
    swapped = false
    deal()
    phase = 'card'
  }
  function deal() {
    const deck = (kind === 'truth' ? TRUTHS : DARES)[settings.lang]
    const raw = fresh([...deck.wide, ...(o.adult ? deck.adult : [])], used[kind])
    used[kind].push(raw)
    card = withSomeone(raw, players, who)
  }
  function swap() {
    if (swapped) return
    swapped = true
    deal()
  }
  function finish(done: boolean) {
    if (done) { scores = addPoints(scores, [who], 1); sfx.correct() }
    else sfx.miss()
    turns++
    phase = roundWinner(players, scores, turns, o.target) ? 'end' : 'turn'
  }

  onMount(() => {
    nav.back = () => { if (phase === 'setup' || phase === 'end') onBack(); else askQuit = true }
    return () => { nav.back = null }
  })
</script>

<main class="screen fixed">
  {#if phase === 'setup'}
    <header class="row">
      <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
      <h1 class="h1 grow ellipsis title">{t('truth')}</h1>
      <HowTo id="truth" />
    </header>
    <div class="scroll">
      <Players bind:players bind:draft min={2} max={16} hint={t('truthPlayersHint')} />
      <section class="box p-sec rise" style="--i: 1">
        <Stepper label={t('target')} bind:value={o.target} min={3} max={15} />
        <Toggle label={t('t_adult')} hint={t('adultCards')} bind:checked={o.adult} />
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
          <section class="box card pop" style="background: var(--red)">
            <span class="label ink">{t('todTurn')}</span>
            <h1 class="display p-big">{who}</h1>
            <p class="ink strong">{t('todAsk')}</p>
          </section>
        {/key}
        <section class="box p-sec rise" style="--i: 1">
          {#each board as r (r.name)}
            <div class="row line" class:me={r.name === who}>
              <span class="display place">{board.findIndex((x) => x.score === r.score) + 1}</span><span class="grow ellipsis">{r.name}</span><span class="display">{r.score}</span>
            </div>
          {/each}
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn big wide" onclick={() => choose('random')}><Icon name="dice" size={20} />{t('todRandom')}</button>
        <div class="row pair">
          <button type="button" class="btn huge grow pick truth" onclick={() => choose('truth')}>{t('truthBtn')}</button>
          <button type="button" class="btn huge grow pick dare" onclick={() => choose('dare')}>{t('dareBtn')}</button>
        </div>
      </div>

    {:else if phase === 'card'}
      <div class="scroll">
        <div class="stage">
          {#key card}
            <section class="box card shown pop" style="background: {kind === 'truth' ? 'var(--blue)' : 'var(--orange)'}">
              <span class="label ink">{who} · {t(kind === 'truth' ? 'truthBtn' : 'dareBtn')}</span>
              <span class="display text">{card}</span>
              <span class="ink hint">{t(kind === 'truth' ? 'truthHint' : 'dareHint')}</span>
            </section>
          {/key}
          <button type="button" class="btn swap" disabled={swapped} onclick={swap}><Icon name="dice" size={18} />{t('todSwap')}</button>
        </div>
      </div>
      <div class="p-foot">
        <button type="button" class="btn big wide" data-quiet onclick={() => finish(false)}><Icon name="skipicon" size={20} />{t('todPass')}</button>
        <button type="button" class="btn huge wide go" data-quiet onclick={() => finish(true)}><Icon name="check" stroke={3} />{t('todDone')}</button>
      </div>
    {/if}
  {/if}
</main>

{#if askQuit}
  <GameMenu
    kind="quit" title={t('quitTitle')} hint={t('quitHint')}
    teams={board.map((r, i) => ({ name: r.name, score: r.score, color: i === 0 ? 'var(--yellow)' : 'var(--surface)' }))}
    primary={t('keepPlaying')} onPrimary={() => (askQuit = false)} onQuit={() => { askQuit = false; phase = 'setup' }}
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
  .pair { gap: 12px; }
  .pick { color: var(--ink); }
  .truth { background: var(--blue); }
  .dare { background: var(--orange); }
  .stage { min-height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 14px; padding: 4px 0; }
  .swap { align-self: center; min-height: 40px; font-size: 13px; gap: 6px; }
  .shown { margin-top: 0; }
  .text { font-size: clamp(22px, 7vw, 30px); line-height: 1.2; overflow-wrap: break-word; }
  .hint { font-size: 14px; font-weight: 700; opacity: .8; }
</style>
