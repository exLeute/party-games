<script lang="ts">
  import { onMount } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import HowTo from '../components/HowTo.svelte'
  import Icon from '../components/Icon.svelte'
  import Players from '../components/Players.svelte'
  import Podium from '../components/Podium.svelte'
  import { themesFor } from '../lib/game'
  import { t } from '../lib/i18n'
  import { nav } from '../lib/nav'
  import { fresh, pairs, seat } from '../lib/party'
  import { sfx } from '../lib/sound'
  import { keepParty, load, resumeParty, save, settings } from '../lib/store.svelte'
  import { popIn } from '../lib/ui'
  import { WORDS } from '../words'

  let { onBack, resume = false }: { onBack: () => void; resume?: boolean } = $props()

  type Phase = 'setup' | 'pair' | 'count' | 'judge' | 'won' | 'end'
  type Result = { name: string; tries: number | null }
  // Continue on Home: the game kept below (a countdown that was running starts again).
  type Snap = { players: string[]; phase: Phase; order: [number, number][]; pi: number; tries: number; starters: string[]; results: Result[]; used: string[] }
  const was = resume ? resumeParty<Snap>('meld') : null

  let players = $state(was?.players ?? load<string[]>('players', []))
  let draft = $state('')
  const GIVE_UP = 8 // tries before "give up" is offered

  let phase = $state<Phase>(was ? (was.phase === 'count' ? 'pair' : was.phase) : 'setup')
  let order = $state<[number, number][]>(was?.order ?? [])
  let pi = $state(was?.pi ?? 0)
  let tries = $state(was?.tries ?? 1)
  let starters = $state<string[]>(was?.starters ?? [])
  let count = $state(3)
  let results = $state<Result[]>(was?.results ?? [])
  let askQuit = $state(false)
  let used: string[] = was?.used ?? []
  keepParty('meld', () => (phase === 'setup' || phase === 'end' ? null : { players, phase, order, pi, tries, starters, results, used }))

  const pair = $derived(order[pi] ? `${players[order[pi][0]]} & ${players[order[pi][1]]}` : '')

  // Two easy, everyday starting words, never the same pair twice in a session.
  function deal() {
    const all = themesFor('alias').flatMap((th) => WORDS[settings.lang][th]?.easy ?? [])
    const a = fresh(all, used)
    const b = fresh(all, [...used, a])
    used.push(a, b)
    starters = [a, b]
  }
  function start() {
    players = seat(players, draft, 10)
    draft = ''
    save('players', players)
    order = pairs(players.length)
    pi = 0
    results = []
    used = []
    newPair()
  }
  function newPair() {
    tries = 1
    deal()
    phase = 'pair'
  }
  let iv: ReturnType<typeof setInterval> | undefined
  function countdown() {
    count = 3
    phase = 'count'
    sfx.count()
    clearInterval(iv)
    iv = setInterval(() => {
      if (count > 1) { count--; sfx.count() }
      else if (count === 1) { count = 0; sfx.go() }
      else { clearInterval(iv); phase = 'judge' }
    }, 700)
  }
  function judge(same: boolean) {
    if (same) {
      results.push({ name: pair, tries })
      sfx.win()
      phase = 'won'
    } else {
      sfx.miss()
      tries++
      phase = 'pair'
    }
  }
  function giveUp() {
    results.push({ name: pair, tries: null })
    sfx.timeUp()
    next()
  }
  function next() {
    if (pi < order.length - 1) { pi++; newPair() }
    else phase = 'end'
  }
  const rows = $derived(
    [...results].sort((a, b) => (a.tries ?? Infinity) - (b.tries ?? Infinity)).map((r) => ({ name: r.name, score: r.tries === null ? t('gaveUp') : t('triesN', { n: r.tries }) })),
  )

  onMount(() => {
    nav.back = () => { if (phase === 'setup' || phase === 'end') onBack(); else askQuit = true }
    return () => { nav.back = null; clearInterval(iv) }
  })
</script>

<main class="screen fixed">
  {#if phase === 'setup'}
    <header class="row">
      <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
      <h1 class="h1 grow ellipsis title">{t('meld')}</h1>
      <HowTo id="meld" />
    </header>
    <div class="scroll">
      <Players bind:players bind:draft min={2} max={10} hint={t('meldPlayersHint')} />
      <section class="box p-sec rise" style="--i: 1">
        <p class="tip">{t('meldRule')}</p>
      </section>
    </div>
    <footer class="p-foot">
      <button type="button" class="btn huge wide go" disabled={seat(players, draft).length < 2} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
    </footer>

  {:else if phase === 'end'}
    <Podium {rows} onAgain={start} onMenu={onBack} />

  {:else}
    <header class="row between">
      <button type="button" class="btn icon" aria-label={t('quit')} onclick={() => (askQuit = true)}><Icon name="close" stroke={3} /></button>
      <span class="label">{t('pairN', { n: pi + 1, total: order.length })}</span>
      <span class="tag">{t('tryN2', { n: tries })}</span>
    </header>

    {#if phase === 'pair'}
      <div class="scroll">
        <section class="box card pop" style="background: var(--purple)">
          <span class="label ink">{t('nowPlaying')}</span>
          <h1 class="display p-big">{pair}</h1>
          <p class="ink strong">{tries === 1 ? t('meldFirst') : t('meldAgain')}</p>
        </section>
        {#if tries === 1}
          <section class="box words rise" style="--i: 1">
            <span class="display w">{starters[0]}</span>
            <span class="plus"><Icon name="plus" size={22} stroke={3.2} /></span>
            <span class="display w">{starters[1]}</span>
          </section>
        {/if}
        <p class="p-hint rise" style="--i: 2">{t('meldNoRepeat')}</p>
      </div>
      <div class="p-foot">
        {#if tries > GIVE_UP}<button type="button" class="btn big wide" onclick={giveUp}>{t('giveUp')}</button>{/if}
        <button type="button" class="btn huge wide go" onclick={countdown}>3 · 2 · 1</button>
      </div>

    {:else if phase === 'count'}
      <div class="stage">
        {#key count}
          <span class="display big" class:say={count === 0} in:popIn>{count || t('sayIt')}</span>
        {/key}
      </div>

    {:else if phase === 'judge'}
      <div class="stage">
        <h1 class="h1 center">{t('sameWord')}</h1>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={() => judge(true)}><Icon name="check" stroke={3} />{t('match')}</button>
        <button type="button" class="btn huge wide danger" onclick={() => judge(false)}><Icon name="close" stroke={3} />{t('noMatch')}</button>
      </div>

    {:else if phase === 'won'}
      <div class="stage">
        <section class="box card pop won">
          <span class="meld"><Icon name="meld" size={60} stroke={2.4} /></span>
          <h1 class="display p-big">{t('melded')}</h1>
          <p class="ink strong">{t('meldedIn', { name: pair, n: tries })}</p>
        </section>
      </div>
      <div class="p-foot">
        {#if pi < order.length - 1}
          <button type="button" class="btn huge wide go" onclick={next}>{t('nextPair')}</button>
          <button type="button" class="btn big wide" onclick={() => (phase = 'end')}>{t('endGame')}</button>
        {:else}
          <button type="button" class="btn huge wide go" onclick={next}>{t('seeResults')}</button>
        {/if}
      </div>
    {/if}
  {/if}
</main>

{#if askQuit}
  <GameMenu kind="quit" title={t('quitTitle')} hint={t('quitHint')} primary={t('keepPlaying')} onPrimary={() => (askQuit = false)} onQuit={() => { askQuit = false; clearInterval(iv); phase = 'setup' }} />
{/if}

<style>
  .title { text-align: center; font-size: clamp(17px, 5.4vw, 24px); }
  .card { padding: 22px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .ink { color: var(--ink); }
  .strong { font-size: 16px; font-weight: 800; }
  .tip { font-size: 15px; font-weight: 700; line-height: 1.35; }
  .center { text-align: center; }
  .words { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px; text-align: center; }
  .w { font-size: clamp(22px, 7vw, 30px); overflow-wrap: anywhere; }
  .plus { color: var(--muted); }
  .stage { flex: 1; display: grid; place-items: center; }
  .big { font-size: clamp(110px, 40vw, 180px); line-height: 1; }
  .big.say { font-size: clamp(40px, 15vw, 72px); color: var(--red-text); text-align: center; }
  .won { background: var(--green); align-items: center; text-align: center; width: 100%; }
  .meld { animation: float 2s ease-in-out infinite; }
</style>
