<script lang="ts">
  import { onMount } from 'svelte'
  import { registerSW } from 'virtual:pwa-register'
  import GameMenu from './components/GameMenu.svelte'
  import { applyTurn, buildDeck, draw, drawHat, isAdult, newGame, pickLetter, pool, shuffle, winner, type GameId, type GameState, type Options, type Played, type Word } from './lib/game'
  import { t } from './lib/i18n'
  import { load, markSeen, save, savedParty, seenWords, settings } from './lib/store.svelte'
  import { screenIn, scrollbars, TEAM_COLORS } from './lib/ui'
  import Crossword from './screens/Crossword.svelte'
  import FiveLetters from './screens/FiveLetters.svelte'
  import Fill from './screens/Fill.svelte'
  import Home from './screens/Home.svelte'
  import LetterRound from './screens/LetterRound.svelte'
  import WordSnake from './screens/WordSnake.svelte'
  import ForeheadRound from './screens/ForeheadRound.svelte'
  import LaughRound from './screens/LaughRound.svelte'
  import Impostor from './screens/Impostor.svelte'
  import MindMeld from './screens/MindMeld.svelte'
  import ThreeInFive from './screens/ThreeInFive.svelte'
  import TruthOrDare from './screens/TruthOrDare.svelte'
  import WordBomb from './screens/WordBomb.svelte'
  import { nav } from './lib/nav'
  import Review from './screens/Review.svelte'
  import Round from './screens/Round.svelte'
  import Settings from './screens/Settings.svelte'
  import Setup from './screens/Setup.svelte'
  import Turn from './screens/Turn.svelte'
  import Winner from './screens/Winner.svelte'
  import { PROMPTS, WORDS } from './words'

  type Party = 'impostor' | 'bomb' | 'meld' | 'three' | 'truth'
  type Screen = 'home' | 'settings' | 'setup' | 'fill' | 'turn' | 'round' | 'review' | 'winner' | 'five' | 'cross' | 'mini' | 'snake' | Party
  const PARTY: string[] = ['impostor', 'bomb', 'meld', 'three', 'truth']
  const SOLO: string[] = ['five', 'cross', 'mini', 'snake', ...PARTY]

  let screen = $state<Screen>('home')
  let setupId = $state<GameId>('alias')
  // Restored after the phone kills the app in the background; a finished game is not resumable.
  let game = $state<GameState | null>(load<GameState | null>('game', null))
  if (game && winner(game) !== null) game = null
  let played = $state<Played[]>([])
  let last = $state<{ word: Word; guessed: boolean } | null>(null)
  let paused = $state(false)
  let askQuit = $state(false)
  let win = $state(0)
  let resuming = $state(false) // a party game opened from Continue picks up its saved state
  // One Continue per unfinished game: the team game and the party game are saved apart.
  function continues() {
    const id = savedParty()
    return [
      ...(game ? [{ id: game.id, go: resume }] : []),
      ...(id && PARTY.includes(id) ? [{ id, go: () => { resuming = true; screen = id as Party } }] : []),
    ]
  }

  // Don't Laugh deals its prompts like words, so the deck, refills and fresh-first order all work the same.
  const source = (id: GameId, o: Options): Word[] => {
    if (id !== 'laugh') return pool(WORDS[settings.lang], o)
    const p = PROMPTS[settings.lang]
    return [...p.wide, ...(isAdult(o) ? p.adult : [])].map((w) => ({ w, d: 'easy', theme: 'laugh' }))
  }
  const words = $derived(game ? source(game.id, game.o) : [])
  const inGame = $derived(screen === 'fill' || screen === 'turn' || screen === 'round' || screen === 'review' || PARTY.includes(screen))

  function startGame(id: GameId, o: Options) {
    const all = source(id, o)
    game = { ...newGame(id, o, buildDeck(all, seenWords(settings.lang))), lang: settings.lang }
    screen = id === 'hat' ? 'fill' : 'turn'
  }
  // A hat game opens on filling the hat until it is started.
  const resume = () => (screen = game?.hat && !game.hat.ready ? 'fill' : 'turn')

  // Hat: words typed by the players (matched without case), plus random ones from the chosen themes.
  const key = (w: string) => w.trim().toLocaleLowerCase()
  function addToHat(w: string) {
    const h = game!.hat!
    if (!key(w) || h.words.some((x) => key(x.w) === key(w))) return false
    h.words.push({ w: w.trim(), d: 'easy', theme: 'hat' })
    return true
  }
  function randomToHat(n: number) {
    const h = game!.hat!
    const have = new Set(h.words.map((x) => key(x.w)))
    h.words.push(...shuffle(words.filter((x) => !have.has(key(x.w)))).slice(0, n))
  }
  // One Letter: the words and the letter for the coming turn, dealt when the turn starts.
  let deal = $state<{ words: Word[]; letter: string } | null>(null)
  function startRound() {
    // iPhone asks once for the motion sensor, and only from a tap like this one.
    if (game?.id === 'forehead') (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission?.().catch(() => {})
    if (game?.id === 'letter')
      deal = { words: Array.from({ length: game.o.perTurn ?? 5 }, () => draw(game!, words)), letter: pickLetter(settings.lang, deal?.letter ?? null) }
    screen = 'round'
  }

  function startHat() {
    const h = game!.hat!
    h.left = shuffle(h.words)
    h.ready = true
    screen = 'turn'
  }
  // Switching language mid-game switches the words too.
  $effect(() => {
    if (game && game.lang !== settings.lang) {
      game.lang = settings.lang
      game.deck = buildDeck(words, seenWords(settings.lang))
    }
  })
  function endRound(p: Played[], l: typeof last) {
    played = p
    last = l
    markSeen(settings.lang, [...p, ...(l ? [l] : [])].map((x) => x.word).filter((w) => w.theme !== 'hat').map((w) => w.w))
    screen = 'review'
  }
  // Don't Laugh fixes mis-taps on its own end screen, so it skips the word review.
  function laughEnd(p: Played[]) {
    markSeen(settings.lang, [...new Set(p.map((x) => x.word.w))])
    last = null
    nextTurn(p, null)
  }
  function nextTurn(p: Played[], lastTeam: number | null) {
    if (!game) return
    game = applyTurn(game, p, last?.word ?? null, lastTeam)
    const w = winner(game)
    if (w === null) screen = 'turn'
    else {
      win = w
      screen = 'winner'
    }
  }
  function quit() {
    askQuit = false
    paused = false
    game = null
    screen = 'home'
  }

  // Persist the game so a killed app can continue (a round in progress restarts).
  $effect(() => save('game', screen === 'winner' ? null : game))
  $effect(() => save('settings', settings))

  // Theme, language and status-bar colour.
  let sysDark = $state(matchMedia('(prefers-color-scheme: dark)').matches)
  $effect(() => {
    const root = document.documentElement
    if (settings.theme === 'auto') delete root.dataset.theme
    else root.dataset.theme = settings.theme
    root.lang = settings.lang
    const dark = settings.theme === 'dark' || (settings.theme === 'auto' && sysDark)
    // While a popup is open the status bar takes the backdrop's dimmed colour (bg under 55% black).
    const color = paused || askQuit ? (dark ? '#0D0C0B' : '#736C5A') : dark ? '#1C1B19' : '#FFF1C9'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  })

  // Keep the screen on during a game.
  let lock: WakeLockSentinel | null = null
  async function keepAwake() {
    try { lock = (await navigator.wakeLock?.request('screen')) ?? null } catch { /* not supported or denied */ }
  }
  $effect(() => {
    if (inGame) void keepAwake()
    else { void lock?.release(); lock = null }
  })

  // Android back button / gesture: pause or ask instead of leaving the app.
  $effect(() => {
    if (screen !== 'home' && !history.state?.pg) history.pushState({ pg: 1 }, '')
  })
  function onBack() {
    if (nav.skip) nav.skip--
    else if (nav.sheet) { const close = nav.sheet; nav.sheet = null; close() }
    else if (PARTY.includes(screen) && nav.back) nav.back()
    else if (screen === 'winner') quit() // a finished game must not come back as "Continue"
    else if (askQuit) askQuit = false
    else if (screen === 'round') paused = true
    else if (screen === 'fill' || screen === 'turn' || screen === 'review') askQuit = true
    else screen = 'home'
    if (screen !== 'home' && !history.state?.pg) history.pushState({ pg: 1 }, '')
  }

  // App updates install only on the home screen, never mid-game.
  let needRefresh = $state(false)
  const updateSW = registerSW({ onNeedRefresh: () => (needRefresh = true) })
  $effect(() => {
    if (needRefresh && screen === 'home') void updateSW(true)
  })

  onMount(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => (sysDark = mq.matches)
    const onVisible = () => { if (!document.hidden && inGame) void keepAwake() }
    mq.addEventListener('change', onScheme)
    addEventListener('popstate', onBack)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      mq.removeEventListener('change', onScheme)
      removeEventListener('popstate', onBack)
      document.removeEventListener('visibilitychange', onVisible)
    }
  })
</script>

{#key screen}
  <div class="page" in:screenIn use:scrollbars>
    {#if screen === 'home'}
      <Home
        onPlay={(id) => { resuming = false; if (SOLO.includes(id)) screen = id as Screen; else { setupId = id as GameId; screen = 'setup' } }}
        onSettings={() => (screen = 'settings')}
        continues={continues()}
      />
    {:else if screen === 'settings'}
      <Settings onBack={() => (screen = 'home')} />
    {:else if screen === 'five'}
      <FiveLetters onBack={() => (screen = 'home')} />
    {:else if screen === 'cross'}
      <Crossword onBack={() => (screen = 'home')} />
    {:else if screen === 'mini'}
      <Crossword mini onBack={() => (screen = 'home')} />
    {:else if screen === 'snake'}
      <WordSnake onBack={() => (screen = 'home')} />
    {:else if screen === 'impostor'}
      <Impostor resume={resuming} onBack={() => (screen = 'home')} />
    {:else if screen === 'bomb'}
      <WordBomb resume={resuming} onBack={() => (screen = 'home')} />
    {:else if screen === 'meld'}
      <MindMeld resume={resuming} onBack={() => (screen = 'home')} />
    {:else if screen === 'three'}
      <ThreeInFive resume={resuming} onBack={() => (screen = 'home')} />
    {:else if screen === 'truth'}
      <TruthOrDare resume={resuming} onBack={() => (screen = 'home')} />
    {:else if screen === 'setup'}
      <Setup id={setupId} onBack={() => (screen = 'home')} onStart={(o) => startGame(setupId, o)} />
    {:else if game?.hat && screen === 'fill'}
      <Fill count={game.hat.words.length} min={Math.max(4, game.o.teams.length * 2)} onAdd={addToHat} onRandom={randomToHat} onStart={startHat} onQuit={() => (askQuit = true)} />
    {:else if game && screen === 'turn'}
      <Turn {game} onStart={startRound} onQuit={() => (askQuit = true)} />
    {:else if game && deal && game.id === 'letter' && screen === 'round'}
      <LetterRound {game} words={deal.words} letter={deal.letter} bind:paused onEnd={endRound} onQuit={quit} />
    {:else if game && game.id === 'laugh' && screen === 'round'}
      <LaughRound {game} drawWord={() => draw(game!, words)} bind:paused onEnd={laughEnd} onQuit={quit} />
    {:else if game && game.id === 'forehead' && screen === 'round'}
      <ForeheadRound {game} drawWord={() => draw(game!, words)} bind:paused onEnd={endRound} onQuit={quit} />
    {:else if game && screen === 'round'}
      <Round {game} drawWord={(p) => (game!.hat ? drawHat(game!, p) : draw(game!, words))} bind:paused onEnd={endRound} onQuit={quit} />
    {:else if game && screen === 'review'}
      <Review {game} {played} {last} onNext={nextTurn} />
    {:else if game && screen === 'winner'}
      <Winner {game} {win} onAgain={() => startGame(game!.id, game!.o)} onMenu={quit} />
    {/if}
  </div>
{/key}

{#if askQuit && game}
  <GameMenu
    kind="quit"
    title={t('quitTitle')}
    hint={t('quitHint')}
    teams={game.o.teams.map((name, i) => ({ name, score: game!.scores[i], color: TEAM_COLORS[i] }))}
    primary={t('keepPlaying')}
    onPrimary={() => (askQuit = false)}
    onQuit={quit}
  />
{/if}
