<script lang="ts">
  import { onMount } from 'svelte'
  import GameMenu from '../components/GameMenu.svelte'
  import HowTo from '../components/HowTo.svelte'
  import Icon from '../components/Icon.svelte'
  import Players from '../components/Players.svelte'
  import Podium from '../components/Podium.svelte'
  import Stepper from '../components/Stepper.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { ADULT_THEME, buildDeck, pool, themesFor, type DifficultyMode, type Word } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { nav } from '../lib/nav'
  import { CREW_POINTS, IMPOSTOR_POINTS, impostorRound, maxImpostors, pickImpostors, ranking, seat, type Scores } from '../lib/party'
  import { buzz, sfx } from '../lib/sound'
  import { keepParty, load, markSeen, resumeParty, save, seenWords, settings } from '../lib/store.svelte'
  import { WORDS } from '../words'

  let { onBack, resume = false }: { onBack: () => void; resume?: boolean } = $props()

  type Phase = 'setup' | 'pass' | 'peek' | 'clues' | 'talk' | 'vote' | 'guess' | 'result' | 'end'
  type Opts = { impostors: number; hint: boolean; rounds: number; talk: number; difficulty: DifficultyMode; themes: string[] }
  // Continue on Home: the game kept below. Roles stay; a card being peeked at or a running discussion clock starts that step again.
  type Snap = { o: Opts; players: string[]; phase: Phase; scores: Scores; round: number; word: Word; bad: number[]; who: number; starter: number; accused: number | null; shown: boolean; crewWon: boolean; why: string }
  const was = resume ? resumeParty<Snap>('impostor') : null

  // Concrete themes by default: abstract words are too hard to hint at in one word.
  const allThemes = themesFor('alias')
  const CONCRETE = ['animals', 'food', 'home', 'places', 'professions', 'nature', 'sport', 'clothes', 'transport', 'tools', 'fantasy', 'holidays']
  let o = $state<Opts>(was?.o ?? load('opts-impostor', { impostors: 1, hint: true, rounds: 2, talk: 120, difficulty: 'easy' as DifficultyMode, themes: CONCRETE }))
  let players = $state(was?.players ?? load<string[]>('players', []))
  let draft = $state('')
  const levels: DifficultyMode[] = ['easy', 'medium', 'hard', 'roulette']
  const count = $derived(pool(WORDS[settings.lang], o).length)
  const allOn = $derived(allThemes.every((x) => o.themes.includes(x)))
  const adult = $derived(o.themes.includes(ADULT_THEME))
  const toggleTheme = (th: string) => (o.themes = o.themes.includes(th) ? o.themes.filter((x) => x !== th) : [...o.themes, th])
  // Fewer players than before: keep the impostor count legal.
  $effect(() => { if (o.impostors > maxImpostors(Math.max(3, players.length))) o.impostors = maxImpostors(Math.max(3, players.length)) })

  let phase = $state<Phase>(was ? (was.phase === 'peek' ? 'pass' : was.phase === 'talk' ? 'clues' : was.phase) : 'setup')
  let scores = $state<Scores>(was?.scores ?? {})
  let round = $state(was?.round ?? 0)
  let deck: Word[] = was ? buildDeck(pool(WORDS[settings.lang], was.o), seenWords(settings.lang)) : []
  let word = $state<Word>(was?.word ?? { w: '', d: 'easy', theme: '' })
  // The adult chip's label reads like a setting, so the hint just says 18+.
  const theme = $derived(word.theme === ADULT_THEME ? '18+' : t(`t_${word.theme}` as Key))
  let bad = $state<number[]>(was?.bad ?? [])
  let who = $state(was?.who ?? 0) // whose card is being shown
  let holding = $state(false)
  let looked = $state(false)
  let starter = $state(was?.starter ?? 0)
  let accused = $state<number | null>(was?.accused ?? null)
  let shown = $state(was?.shown ?? false) // the word, after the caught impostor's last guess
  let crewWon = $state(was?.crewWon ?? false)
  let why = $state(was?.why ?? '')
  let askQuit = $state(false)
  keepParty('impostor', () => (phase === 'setup' || phase === 'end' ? null : { o, players, phase, scores, round, word, bad, who, starter, accused, shown, crewWon, why }))

  function start() {
    players = seat(players, draft, 12)
    draft = ''
    save('players', players)
    save('opts-impostor', o)
    scores = {}
    round = 0
    deck = buildDeck(pool(WORDS[settings.lang], o), seenWords(settings.lang))
    nextRound()
  }
  function nextRound() {
    if (!deck.length) deck = buildDeck(pool(WORDS[settings.lang], o), new Set())
    word = deck.pop()!
    markSeen(settings.lang, [word.w])
    bad = pickImpostors(players.length, o.impostors)
    starter = round % players.length // everyone gets to start in turn
    round++
    who = 0
    looked = false
    accused = null
    shown = false
    phase = 'pass'
  }
  // Same sound, buzz and card size for everyone, so nobody gives their role away.
  function hold(on: boolean) {
    if (on === holding) return
    holding = on
    if (on) { looked = true; buzz(15) }
  }
  function passOn() {
    holding = false
    looked = false
    if (who < players.length - 1) { who++; phase = 'pass' }
    else phase = 'clues'
  }

  // Discussion clock
  let left = $state(0)
  let paused = $state(false)
  let iv: ReturnType<typeof setInterval> | undefined
  function talk() {
    if (!o.talk) return (phase = 'vote')
    left = o.talk
    paused = false
    phase = 'talk'
    clearInterval(iv)
    iv = setInterval(() => {
      if (paused || askQuit) return
      left--
      if (left > 0 && left <= 5) sfx.tick(left)
      if (left <= 0) { clearInterval(iv); sfx.timeUp(); phase = 'vote' }
    }, 1000)
  }
  function vote() {
    clearInterval(iv)
    phase = 'vote'
  }

  function reveal() {
    if (accused === null) return
    if (bad.includes(accused)) { sfx.fire(); phase = 'guess' }
    else finish(false, t('whyInnocent', { name: players[accused] }))
  }
  function finish(crew: boolean, reason: string) {
    crewWon = crew
    why = reason
    scores = impostorRound(players, bad, crew, scores)
    crew ? sfx.win() : sfx.timeUp()
    phase = 'result'
  }

  const board = $derived(ranking(players, scores))
  const clock = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)

  onMount(() => {
    nav.back = () => { if (phase === 'setup') onBack(); else if (phase === 'end') onBack(); else askQuit = true }
    return () => { nav.back = null; clearInterval(iv) }
  })
</script>

<main class="screen fixed">
  {#if phase === 'setup'}
    <header class="row">
      <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
      <h1 class="h1 grow ellipsis title">{t('impostor')}</h1>
      <HowTo id="impostor" />
    </header>
    <div class="scroll">
      <Players bind:players bind:draft min={3} max={12} hint={t('seatHint')} />
      <section class="box p-sec rise" style="--i: 1">
        <Stepper label={t('impostors')} bind:value={o.impostors} min={1} max={maxImpostors(Math.max(3, players.length))} />
        <Toggle label={t('impHint')} hint={t('impHintHint')} bind:checked={o.hint} />
        <Stepper label={t('clueRounds')} bind:value={o.rounds} min={1} max={3} />
        <Stepper label={t('talkTime')} bind:value={o.talk} min={0} max={300} step={30} unit={t('sec')} />
        {#if !o.talk}<p class="p-hint">{t('talkOff')}</p>{/if}
      </section>
      <section class="box p-sec rise" style="--i: 2">
        <h2 class="label">{t('difficulty')}</h2>
        <div class="p-chips">
          {#each levels as d (d)}<button type="button" class="chip" aria-pressed={o.difficulty === d} onclick={() => (o.difficulty = d)}>{t(d)}</button>{/each}
        </div>
      </section>
      <section class="box p-sec rise" style="--i: 3">
        <h2 class="label">{t('themes')}</h2>
        <div class="p-chips">
          <button type="button" class="chip" aria-pressed={allOn} onclick={() => (o.themes = [...(allOn ? [] : allThemes), ...(adult ? [ADULT_THEME] : [])])}>{t('all')}</button>
          {#each allThemes as th (th)}
            <button type="button" class="chip" aria-pressed={o.themes.includes(th)} onclick={() => toggleTheme(th)}>{t(`t_${th}` as Key)}</button>
          {/each}
          <button type="button" class="chip p-chip-adult" aria-pressed={adult} onclick={() => toggleTheme(ADULT_THEME)}>{t('t_adult')}</button>
        </div>
      </section>
    </div>
    <footer class="p-foot">
      {#if count < 20}<p class="p-hint low">{t('poolLow')}</p>{/if}
      <button type="button" class="btn huge wide go" disabled={seat(players, draft).length < 3 || count < 20} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
    </footer>

  {:else if phase === 'end'}
    <Podium rows={board} onAgain={start} onMenu={onBack} />

  {:else}
    <header class="row between">
      <button type="button" class="btn icon" aria-label={t('quit')} onclick={() => (askQuit = true)}><Icon name="close" stroke={3} /></button>
      <span class="label">{t('round', { n: round })}</span>
      <span class="tag">{t('impostorsN', { n: bad.length })}</span>
    </header>

    {#if phase === 'pass'}
      {#key who}
        <section class="box card pop" style="background: var(--pink)">
          <span class="label ink">{t('passPhone')}</span>
          <h1 class="display p-big">{players[who]}</h1>
          <p class="ink strong">{t('peekPrivately')}</p>
          <span class="label ink">{who + 1} / {players.length}</span>
        </section>
      {/key}
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={() => (phase = 'peek')}>{t('itsMe', { name: players[who] })}</button>
      </div>

    {:else if phase === 'peek'}
      <p class="label center">{players[who]}</p>
      <button
        type="button" class="box card secret" class:open={holding} data-quiet
        aria-label={t('holdToSee')}
        onpointerdown={(e) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId) } catch { /* keeps working without capture */ } hold(true) }}
        onpointerup={() => hold(false)} onpointercancel={() => hold(false)} onlostpointercapture={() => hold(false)}
        onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true) } }}
        onkeyup={() => hold(false)} onblur={() => hold(false)}
        oncontextmenu={(e) => e.preventDefault()}
      >
        {#if !holding}
          <span class="eye"><Icon name="eye" size={44} stroke={2.4} /></span>
          <span class="display hold">{t('holdToSee')}</span>
        {:else if bad.includes(who)}
          <span class="label">{t('youAre')}</span>
          <span class="display p-big">{t('impostorWord')}</span>
          <span class="role">{o.hint ? t('themeIs', { theme }) : t('noHint')}</span>
          <span class="role muted">{t('blendIn')}</span>
        {:else}
          <span class="label">{t('secretWord')}</span>
          <span class="display p-big">{word.w}</span>
          <span class="role">{t('themeIs', { theme })}</span>
          <span class="role muted">{t('findImpostor')}</span>
        {/if}
      </button>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" disabled={!looked || holding} onclick={passOn}>{who < players.length - 1 ? t('hidePass') : t('allSeen')}</button>
      </div>

    {:else if phase === 'clues'}
      <div class="scroll">
        <section class="box card pop" style="background: var(--yellow)">
          <span class="label ink">{t('startsFirst')}</span>
          <h1 class="display p-big">{players[starter]}</h1>
          <p class="ink strong">{t('clueRule', { n: o.rounds })}</p>
        </section>
        <section class="box p-sec rise" style="--i: 1">
          <p class="tip">{t('clueTip')}</p>
          <p class="tip">{t('clueNoRepeat')}</p>
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={talk}>{o.talk ? t('startTalk') : t('voteNow')}</button>
      </div>

    {:else if phase === 'talk'}
      <section class="box card pop" style="background: var(--blue)">
        <span class="label ink">{t('talkTitle')}</span>
        {#key left <= 10 ? left : 0}<span class="display clock" class:bump={left <= 10}>{clock}</span>{/key}
        <p class="ink strong">{t('talkHint')}</p>
      </section>
      <div class="p-foot">
        <button type="button" class="btn big wide" onclick={() => (paused = !paused)}><Icon name={paused ? 'play' : 'pause'} size={20} stroke={3} />{paused ? t('resume') : t('pause')}</button>
        <button type="button" class="btn huge wide go" onclick={vote}>{t('voteNow')}</button>
      </div>

    {:else if phase === 'vote'}
      <div class="p-head">
        <h1 class="h1">{t('voteTitle')}</h1>
        <p class="p-hint">{t('voteHint')}</p>
      </div>
      <div class="scroll">
        <div class="grid">
          {#each players as p, i (p)}
            <button type="button" class="chip pick" aria-pressed={accused === i} onclick={() => (accused = i)}>{p}</button>
          {/each}
        </div>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide danger" disabled={accused === null} onclick={reveal}>{t('revealTruth')}</button>
      </div>

    {:else if phase === 'guess' && accused !== null}
      <div class="scroll">
      <section class="box card pop" style="background: var(--orange)">
        <span class="label ink">{t('caught')}</span>
        <h1 class="display p-big">{players[accused]}</h1>
        <p class="ink strong">{t('lastChance')}</p>
      </section>
      {#if shown}
        <section class="box card pop">
          <span class="label">{t('wordWas')}</span>
          <span class="display p-big">{word.w}</span>
        </section>
      {/if}
      </div>
      <div class="p-foot">
        {#if !shown}
          <button type="button" class="btn huge wide yellow" onclick={() => (shown = true)}>{t('showWord')}</button>
        {:else}
          <button type="button" class="btn huge wide danger" onclick={() => finish(false, t('whyGuessed', { name: players[accused!] }))}>{t('guessedWord')}</button>
          <button type="button" class="btn huge wide go" onclick={() => finish(true, t('whyCaught', { name: players[accused!] }))}>{t('wrongWord')}</button>
        {/if}
      </div>

    {:else if phase === 'result'}
      <div class="scroll">
        <section class="box card pop" style="background: {crewWon ? 'var(--green)' : 'var(--red)'}">
          <h1 class="display p-big">{crewWon ? t('crewWins') : t('impWins')}</h1>
          <p class="ink strong">{why}</p>
        </section>
        <section class="box p-sec rise" style="--i: 1">
          <div class="row between"><span class="label">{t('wordWas')}</span><span class="display">{word.w}</span></div>
          <div class="row between"><span class="label">{t('impostorsWere')}</span><span class="display right">{bad.map((i) => players[i]).join(', ')}</span></div>
          <p class="p-hint">{t('impPoints', { crew: CREW_POINTS, imp: IMPOSTOR_POINTS })}</p>
        </section>
        <section class="box p-sec rise" style="--i: 2">
          <h2 class="label">{t('scores')}</h2>
          {#each board as r, i (r.name)}
            <div class="row line"><span class="display place">{board.findIndex((x) => x.score === r.score) + 1}</span><span class="grow ellipsis">{r.name}</span><span class="display">{r.score}</span></div>
          {/each}
        </section>
      </div>
      <div class="p-foot">
        <button type="button" class="btn huge wide go" onclick={nextRound}>{t('nextRound')}</button>
        <button type="button" class="btn big wide" onclick={() => (phase = 'end')}>{t('endGame')}</button>
      </div>
    {/if}
  {/if}
</main>

{#if askQuit}
  <GameMenu
    kind="quit" title={t('quitTitle')} hint={t('quitHint')}
    teams={board.map((r, i) => ({ name: r.name, score: r.score, color: i === 0 ? 'var(--yellow)' : 'var(--surface)' }))}
    primary={t('keepPlaying')} onPrimary={() => (askQuit = false)} onQuit={() => { askQuit = false; clearInterval(iv); phase = 'setup' }}
  />
{/if}

<style>
  .title { text-align: center; font-size: clamp(17px, 5.4vw, 24px); }
  .low { color: var(--red-text); text-align: center; }
  .card { padding: 24px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .ink { color: var(--ink); }
  .strong { font-size: 16px; font-weight: 800; }
  .center { text-align: center; }
  /* One size and colour for every role: the table must not be able to tell from a glance. */
  .secret {
    flex: 1; min-height: 280px; align-items: center; justify-content: center; text-align: center;
    color: var(--text); background: var(--surface); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none;
  }
  .secret.open { box-shadow: 2px 2px 0 var(--line); transform: translate(3px, 3px); }
  .eye { animation: float 2.4s ease-in-out infinite; }
  .hold { font-size: 18px; }
  .role { font-size: 16px; font-weight: 800; }
  .tip { font-size: 15px; font-weight: 700; line-height: 1.35; }
  .clock { font-size: clamp(56px, 20vw, 88px); line-height: 1; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
  .pick { min-height: 56px; font-size: 16px; text-transform: none; letter-spacing: 0; overflow-wrap: anywhere; }
  .pick[aria-pressed='true'] { background: var(--red); }
  .line { font-size: 16px; font-weight: 800; }
  .place { width: 22px; color: var(--muted); }
  .right { text-align: right; overflow-wrap: anywhere; }
</style>
