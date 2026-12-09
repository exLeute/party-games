<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import HowTo from '../components/HowTo.svelte'
  import Icon from '../components/Icon.svelte'
  import Players from '../components/Players.svelte'
  import Podium from '../components/Podium.svelte'
  import Stepper from '../components/Stepper.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { t } from '../lib/i18n'
  import { nav } from '../lib/nav'
  import { chunks, fresh, fuseMs, nextAlive, pick, seat, tickGap, type Fuse } from '../lib/party'
  import { buzz, sfx } from '../lib/sound'
  import { keepParty, load, resumeParty, save, settings } from '../lib/store.svelte'
  import { TOPICS, WORDS } from '../words'

  let { onBack, resume = false }: { onBack: () => void; resume?: boolean } = $props()

  type Mode = 'mix' | 'topics' | 'letters'
  type Opts = { lives: number; fuse: Fuse; mode: Mode; adult: boolean }
  type Phase = 'setup' | 'ready' | 'live' | 'boom' | 'end'
  type Out = { name: string; bomb: number }
  // Continue on Home: the game kept below. A bomb that was burning is kept as the moment before it was lit.
  type Prompt = { chunk: boolean; text: string }
  type Snap = { o: Opts; players: string[]; phase: Phase; lives: number[]; holder: number; bombs: number; out: Out[]; prompt: Prompt; used: string[] }
  const was = resume ? resumeParty<Snap>('bomb') : null

  let o = $state<Opts>(was?.o ?? load('opts-bomb', { lives: 2, fuse: 'normal' as Fuse, mode: 'mix' as Mode, adult: false }))
  let players = $state(was?.players ?? load<string[]>('players', []))
  let draft = $state('')

  let phase = $state<Phase>(was?.phase ?? 'setup')
  let lives = $state<number[]>(was?.lives ?? [])
  let holder = $state(was?.holder ?? 0)
  let bombs = $state(was?.bombs ?? 0)
  let out = $state<Out[]>(was?.out ?? []) // in the order they were knocked out
  let prompt = $state<Prompt>(was?.prompt ?? { chunk: false, text: '' }) // still shown after the boom
  let used: string[] = was?.used ?? []
  keepParty('bomb', () => phase === 'setup' || phase === 'end' ? null
    : { o, players, lives, holder, out, prompt, used, phase: phase === 'live' ? 'ready' : phase, bombs: phase === 'live' ? bombs - 1 : bombs })
  let paused = $state(false)
  let askQuit = $state(false)
  let cooling = $state(false) // a short lock after each pass, so one tap never passes twice
  let settle = $state(false) // after the boom, so the explosion is seen before anyone taps on
  let shake = $state(false)
  let heat = $state(0) // 0..1, how far the fuse has burnt: drives the wobble, never shown as a number

  const alive = $derived(lives.filter((l) => l > 0).length)

  // Letter chunks come from the Alias words, so every one has plenty of real answers.
  const chunkCache: Partial<Record<string, string[]>> = {}
  const chunkList = () => (chunkCache[settings.lang] ??= chunks(Object.values(WORDS[settings.lang]).flatMap((l) => Object.values(l).flat())))
  function newPrompt() {
    const chunk = o.mode === 'letters' || (o.mode === 'mix' && Math.random() < 0.5)
    const list = chunk ? chunkList() : [...TOPICS[settings.lang].wide, ...(o.adult ? TOPICS[settings.lang].adult : [])]
    const text = fresh(list, used)
    used.push(text)
    prompt = { chunk, text }
  }

  function start() {
    players = seat(players, draft, 12)
    draft = ''
    save('players', players)
    save('opts-bomb', o)
    lives = players.map(() => o.lives)
    out = []
    bombs = 0
    used = []
    holder = Math.floor(Math.random() * players.length)
    phase = 'ready'
  }

  // The fuse: hidden length, ticks that speed up as it burns. Paused time does not count.
  let fuse = 0
  let burnt = 0
  let since: number | null = null // when the fuse last started burning; null while stopped
  let timer: ReturnType<typeof setTimeout> | undefined
  let tock = false
  const elapsed = () => burnt + (since === null ? 0 : performance.now() - since)
  function light() {
    newPrompt()
    bombs++
    fuse = fuseMs(o.fuse)
    burnt = 0
    since = performance.now()
    heat = 0
    phase = 'live'
    sfx.go()
    schedule()
  }
  function schedule() {
    clearTimeout(timer)
    const e = elapsed()
    const h = Math.min(1, e / fuse)
    heat = h
    if (e >= fuse) return explode()
    timer = setTimeout(() => {
      if (since === null) return
      if (elapsed() < fuse) { tock = !tock; sfx.bomb(tock) }
      schedule()
    }, Math.min(tickGap(h), fuse - e))
  }
  // Pausing banks the burnt time; resuming lights it again from there.
  $effect(() => {
    const stop = phase !== 'live' || paused || askQuit
    untrack(() => {
      if (stop && since !== null) { burnt = elapsed(); since = null; clearTimeout(timer) }
      else if (!stop && since === null) { since = performance.now(); schedule() }
    })
  })
  function pass() {
    if (phase !== 'live' || paused || cooling) return
    holder = nextAlive(lives, holder)
    buzz(20)
    cooling = true
    setTimeout(() => (cooling = false), 600)
  }
  function explode() {
    clearTimeout(timer)
    since = null
    sfx.boom()
    shake = true
    settle = true
    lives[holder]--
    if (lives[holder] === 0) out.push({ name: players[holder], bomb: bombs })
    phase = 'boom'
    setTimeout(() => (settle = false), 1200)
  }
  function nextBomb() {
    if (alive <= 1) { phase = 'end'; return }
    // Whoever blew up starts the next bomb; if they are out, the next player does.
    if (lives[holder] === 0) holder = nextAlive(lives, holder)
    phase = 'ready'
  }

  const rows = $derived([
    ...players.map((name, i) => ({ name, i })).filter((p) => lives[p.i] > 0).map((p) => ({ name: p.name, score: '♥'.repeat(lives[p.i]) })),
    ...[...out].reverse().map((x) => ({ name: x.name, score: '', sub: t('outOn', { n: x.bomb }) })),
  ])

  onMount(() => {
    nav.back = () => { if (phase === 'setup' || phase === 'end') onBack(); else if (phase === 'live') paused = true; else askQuit = true }
    const onHide = () => { if (document.hidden && phase === 'live') paused = true }
    document.addEventListener('visibilitychange', onHide)
    return () => { nav.back = null; clearTimeout(timer); document.removeEventListener('visibilitychange', onHide) }
  })
</script>

<main class="screen fixed" class:shake onanimationend={(e) => { if (e.target === e.currentTarget) shake = false }}>
  {#if phase === 'setup'}
    <header class="row">
      <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
      <h1 class="h1 grow ellipsis title">{t('bomb')}</h1>
      <HowTo id="bomb" />
    </header>
    <div class="scroll">
      <Players bind:players bind:draft min={2} max={12} hint={t('seatHint')} />
      <section class="box p-sec rise" style="--i: 1">
        <Stepper label={t('lives')} bind:value={o.lives} min={1} max={3} />
        <h2 class="label">{t('fuse')}</h2>
        <div class="p-chips">
          {#each ['short', 'normal', 'long'] as const as f (f)}<button type="button" class="chip" aria-pressed={o.fuse === f} onclick={() => (o.fuse = f)}>{t(`fuse_${f}`)}</button>{/each}
        </div>
        <p class="p-hint">{t('fuseHint')}</p>
      </section>
      <section class="box p-sec rise" style="--i: 2">
        <h2 class="label">{t('prompts')}</h2>
        <div class="p-chips">
          {#each ['mix', 'topics', 'letters'] as const as m (m)}<button type="button" class="chip" aria-pressed={o.mode === m} onclick={() => (o.mode = m)}>{t(`pm_${m}`)}</button>{/each}
        </div>
        <p class="p-hint">{t(`pmHint_${o.mode}`)}</p>
        {#if o.mode !== 'letters'}<Toggle label={t('t_adult')} hint={t('adultTopics')} bind:checked={o.adult} />{/if}
      </section>
    </div>
    <footer class="p-foot">
      <button type="button" class="btn huge wide go" disabled={seat(players, draft).length < 2} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
    </footer>

  {:else if phase === 'end'}
    <Podium {rows} ordered onAgain={start} onMenu={onBack} />

  {:else}
    <header class="row between">
      {#if phase === 'live'}
        <button type="button" class="btn icon" aria-label={t('pause')} onclick={() => (paused = true)}><Icon name="pause" stroke={3} /></button>
      {:else}
        <button type="button" class="btn icon" aria-label={t('quit')} onclick={() => (askQuit = true)}><Icon name="close" stroke={3} /></button>
      {/if}
      <span class="label">{t('bombN', { n: phase === 'ready' ? bombs + 1 : bombs })}</span>
      <span class="tag">{t('aliveN', { n: alive })}</span>
    </header>

    {#if phase === 'ready'}
      <div class="scroll">
        <section class="box card pop" style="background: var(--orange)">
          <span class="label ink">{t('holdsBomb')}</span>
          <h1 class="display p-big">{players[holder]}</h1>
          <p class="ink strong">{t('bombReady')}</p>
        </section>
        <section class="box p-sec rise" style="--i: 1">
          {#each players as p, i (p)}
            <div class="row line" class:gone={lives[i] === 0}>
              <span class="grow ellipsis">{p}</span>
              <span class="hearts" aria-label={t('livesN', { n: lives[i] })}>
                {#each Array(o.lives) as _, k (k)}<span class:spent={k >= lives[i]}><Icon name="heart" size={18} stroke={2.4} /></span>{/each}
              </span>
            </div>
          {/each}
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide danger" onclick={light}><Icon name="bomb" />{t('lightFuse')}</button>
      </div>

    {:else if phase === 'live'}
      <section class="box card prompt" class:hidden={paused}>
        <span class="label">{prompt.chunk ? t('wordWith') : t('nameA')}</span>
        {#key prompt.text}<span class="display text pop" class:chunk={prompt.chunk}>{prompt.chunk ? prompt.text.toLocaleUpperCase() : prompt.text}</span>{/key}
        <span class="p-hint">{prompt.chunk ? t('chunkHint') : t('noRepeats')}</span>
      </section>
      <div class="bombwrap" aria-hidden="true">
        <span class="bomb" style="--speed: {(0.9 - heat * 0.75).toFixed(2)}s"><Icon name="bomb" size={128} stroke={1.8} /></span>
      </div>
      <p class="label center">{t('holding')}</p>
      {#key holder}<h1 class="display holder pop">{players[holder]}</h1>{/key}
      <div class="p-foot">
        <button type="button" class="btn huge wide yellow passbtn" disabled={cooling} onclick={pass}>{t('passIt')}<Icon name="arrow" size={26} stroke={3} /></button>
      </div>

    {:else if phase === 'boom'}
      <div class="scroll">
      <section class="box card boom pop">
        <span class="display bang">{t('boomTitle')}</span>
        <h1 class="display p-big">{players[holder]}</h1>
        <p class="ink strong">{lives[holder] === 0 ? t('isOut') : t('loseLife', { n: lives[holder] })}</p>
      </section>
      <section class="box p-sec">
        <span class="label">{prompt.chunk ? t('wordWith') : t('nameA')}</span>
        <span class="display">{prompt.chunk ? prompt.text.toLocaleUpperCase() : prompt.text}</span>
      </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" disabled={settle} onclick={nextBomb}>{alive <= 1 ? t('seeWinner') : t('nextBomb')}</button>
      </div>
    {/if}
  {/if}
</main>

{#if paused && phase === 'live'}
  <GameMenu kind="pause" title={t('paused')} hint={t('bombPaused')} primary={t('resume')} onPrimary={() => (paused = false)} onQuit={() => { paused = false; askQuit = false; clearTimeout(timer); phase = 'setup' }} />
{:else if askQuit}
  <GameMenu kind="quit" title={t('quitTitle')} hint={t('quitHint')} primary={t('keepPlaying')} onPrimary={() => (askQuit = false)} onQuit={() => { askQuit = false; clearTimeout(timer); phase = 'setup' }} />
{/if}

<style>
  .title { text-align: center; font-size: clamp(17px, 5.4vw, 24px); }
  .card { padding: 22px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .ink { color: var(--ink); }
  .strong { font-size: 16px; font-weight: 800; }
  .center { text-align: center; }
  .line { font-size: 16px; font-weight: 800; }
  .gone .grow { text-decoration: line-through; color: var(--muted); }
  .hearts { display: flex; gap: 2px; color: var(--line); }
  .hearts :global(svg) { fill: var(--red); }
  .hearts .spent :global(svg) { fill: none; opacity: .35; }
  .prompt { color: var(--text); align-items: center; text-align: center; min-height: 150px; justify-content: center; }
  .prompt.hidden { visibility: hidden; }
  .text { font-size: clamp(24px, 8vw, 34px); line-height: 1.15; overflow-wrap: anywhere; }
  .text.chunk { font-size: clamp(54px, 20vw, 84px); letter-spacing: .06em; }
  .bombwrap { flex: 1; min-height: 90px; display: grid; place-items: center; }
  .bomb { display: grid; color: var(--text); animation: wobble var(--speed) ease-in-out infinite alternate; }
  .bomb :global(svg) { fill: var(--surface); }
  @keyframes wobble { from { transform: rotate(-7deg) scale(.97); } to { transform: rotate(7deg) scale(1.04); } }
  .holder { text-align: center; font-size: clamp(30px, 11vw, 48px); line-height: 1.05; overflow-wrap: anywhere; }
  .passbtn { min-height: 96px; font-size: clamp(22px, 7vw, 30px); }
  .boom { background: var(--red); align-items: center; text-align: center; }
  .bang { font-size: clamp(48px, 18vw, 76px); line-height: 1; animation: bang .5s var(--bounce); }
  @keyframes bang { from { transform: scale(2.2) rotate(-10deg); opacity: 0; } }
  .shake { animation: shake .45s; }
  @keyframes shake { 0%, 100% { transform: none; } 20% { transform: translate(-10px, 4px) rotate(-1deg); } 40% { transform: translate(9px, -4px) rotate(1deg); } 60% { transform: translate(-6px, 2px); } 80% { transform: translate(4px, -2px); } }
</style>
