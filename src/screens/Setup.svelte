<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Modal from '../components/Modal.svelte'
  import Stepper from '../components/Stepper.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { ADULT_THEME, defaultOptions, isAdult, pool, themesFor, type DifficultyMode, type GameId, type Options } from '../lib/game'
  import { t, teamNames, type Key } from '../lib/i18n'
  import { sillyName } from '../lib/names'
  import { load, save, settings } from '../lib/store.svelte'
  import { TEAM_COLORS } from '../lib/ui'
  import { WORDS } from '../words'

  let { id, onBack, onStart }: { id: GameId; onBack: () => void; onStart: (o: Options) => void } = $props()

  const allThemes = themesFor(id)
  let help = $state(false)
  const saved = load<Options & { adult?: boolean }>(`opts2-${id}`, defaultOptions(id, teamNames()))
  let o = $state<Options>({
    ...saved,
    // Older saves kept 18+ as a separate switch; it is a theme now.
    themes: [...saved.themes.filter((x) => allThemes.includes(x) || x === ADULT_THEME), ...(saved.adult && !saved.themes.includes(ADULT_THEME) ? [ADULT_THEME] : [])],
    players: saved.teams.map((_, i) => saved.players?.[i] ?? []), // older saves have no players
  })
  let drafts = $state<string[]>([])
  const team = (i: number) => o.players![i] // always padded to one list per team

  const count = $derived(pool(WORDS[settings.lang], o).length)
  const levels: DifficultyMode[] = ['easy', 'medium', 'hard', 'roulette']
  const allOn = $derived(allThemes.every((x) => o.themes.includes(x)))
  const adult = $derived(isAdult(o))
  const hat = id === 'hat'
  const laugh = id === 'laugh' // plays its own prompts: no word themes or difficulty

  function toggleTheme(th: string) {
    o.themes = o.themes.includes(th) ? o.themes.filter((x) => x !== th) : [...o.themes, th]
  }
  function addTeam() {
    const name = teamNames().find((n) => !o.teams.includes(n)) ?? `${t('teams')} ${o.teams.length + 1}`
    o.teams.push(name)
    o.players!.push([])
  }
  function removeTeam(i: number) {
    o.teams.splice(i, 1)
    o.players!.splice(i, 1)
    drafts.splice(i, 1)
  }
  const resettable = $derived(o.teams.length > 2 || o.players!.some((p) => p.length > 0))
  function resetTeams() {
    o.teams = teamNames().slice(0, 2)
    o.players = [[], []]
    drafts = []
  }
  function addPlayer(i: number) {
    const name = (drafts[i] ?? '').trim()
    if (name && !team(i).includes(name)) team(i).push(name)
    drafts[i] = ''
  }
  function start() {
    o.teams = o.teams.map((n, i) => n.trim() || teamNames()[i] || `#${i + 1}`)
    o.players = o.teams.map((_, i) => [...team(i), ...((drafts[i] ?? '').trim() ? [drafts[i].trim()] : [])])
    drafts = []
    save(`opts2-${id}`, o)
    onStart($state.snapshot(o))
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 grow ellipsis title">{t(id)}</h1>
    <button type="button" class="btn icon" aria-label={t('howTo')} onclick={() => (help = true)}><Icon name="help" /></button>
  </header>

  <div class="scroll">
    <section class="box sec rise" style="--i: 0">
      <div class="row between">
        <h2 class="label">{t('teams')}</h2>
        {#if resettable}<button type="button" class="reset pop" aria-label={t('resetTeamsLabel')} onclick={resetTeams}>{t('resetTeams')}</button>{/if}
      </div>
      {#each o.teams as _, i (i)}
        <div class="teambox pop">
          <div class="row team">
            <span class="dot" style="background: {TEAM_COLORS[i]}"></span>
            <input class="grow" bind:value={o.teams[i]} maxlength="20" aria-label="{t('teamName')} {i + 1}" />
            <button type="button" class="btn icon dice" aria-label={t('randomName')} onclick={() => (o.teams[i] = sillyName(settings.lang, o.teams, adult))}><Icon name="dice" size={20} /></button>
            {#if o.teams.length > 2}
              <button type="button" class="btn icon" aria-label="{t('removeTeam')} {o.teams[i]}" onclick={() => removeTeam(i)}><Icon name="close" size={18} stroke={3} /></button>
            {/if}
          </div>
          <div class="players">
            {#each team(i) as p, j (p)}
              <button type="button" class="chip player pop" data-quiet aria-label="{t('removePlayer')} {p}" onclick={() => team(i).splice(j, 1)}>
                <span class="ellipsis">{p}</span><Icon name="close" size={14} stroke={3} />
              </button>
            {/each}
            <form class="add" onsubmit={(e) => { e.preventDefault(); addPlayer(i) }}>
              <input class="grow" bind:value={drafts[i]} placeholder={t('addPlayer')} maxlength="16" enterkeyhint="done" aria-label="{t('addPlayer')} · {o.teams[i]}" />
              <button type="submit" class="btn icon small" aria-label={t('addPlayer')} disabled={!drafts[i]?.trim()}><Icon name="plus" size={18} stroke={3} /></button>
            </form>
          </div>
        </div>
      {/each}
      <p class="hint">{t('playersHint')}</p>
      {#if o.teams.length < TEAM_COLORS.length}
        <button type="button" class="btn wide" onclick={addTeam}><Icon name="plus" size={18} stroke={3} />{t('addTeam')}</button>
      {/if}
    </section>

    <section class="box sec rise" style="--i: 1">
      {#if !o.unlimited}<Stepper label={t('roundTime')} bind:value={o.roundSeconds} min={15} max={180} step={15} unit={t('sec')} />{/if}
      {#if !laugh}<Toggle label={t('unlimited')} hint={t('unlimitedHint')} bind:checked={o.unlimited} />{/if}
      {#if laugh}<Stepper label={t('roundsEach')} bind:value={o.rounds} min={1} max={10} />
      {:else if !hat}<Stepper label={t('target')} bind:value={o.targetScore} min={5} max={150} step={5} />{/if}
      {#if id === 'letter'}<Stepper label={t('perTurn')} bind:value={o.perTurn} min={3} max={10} />{/if}
    </section>

    {#if hat}<p class="hint rise" style="--i: 2"><b>{t('randomThemes')}.</b> {t('randomHint')}</p>{/if}
    {#if !laugh}
    <section class="box sec rise" style="--i: 2">
      <h2 class="label">{t('difficulty')}</h2>
      <div class="chips">
        {#each levels as d (d)}
          <button type="button" class="chip" aria-pressed={o.difficulty === d} onclick={() => (o.difficulty = d)}>{t(d)}</button>
        {/each}
      </div>
      {#if o.difficulty === 'roulette'}<p class="hint pop">{t('rouletteHint')}</p>{/if}
    </section>

    <section class="box sec rise" style="--i: 3">
      <h2 class="label">{t('themes')}</h2>
      <div class="chips">
        <button type="button" class="chip" aria-pressed={allOn} onclick={() => (o.themes = [...(allOn ? [] : allThemes), ...(adult ? [ADULT_THEME] : [])])}>{t('all')}</button>
        {#each allThemes as th (th)}
          <button type="button" class="chip" aria-pressed={o.themes.includes(th)} onclick={() => toggleTheme(th)}>{t(`t_${th}` as Key)}</button>
        {/each}
        <!-- Kept apart from "All": rude words come up only when this is picked, alone or with other themes. -->
        <button type="button" class="chip adult" aria-pressed={adult} onclick={() => toggleTheme(ADULT_THEME)}>{t('t_adult')}</button>
      </div>
    </section>
    {/if}

    <!-- One Letter has no rule switches, so no empty box for it. -->
    {#if id !== 'letter'}
    <section class="box sec rise" style="--i: 4">
      <h2 class="label">{t('rules')}</h2>
      {#if laugh}
        <Toggle label={t('corpseRule')} hint={t('corpseRuleHint')} bind:checked={o.skipPenalty} />
        <Toggle label={t('t_adult')} hint={t('adultPrompts')} bind:checked={() => adult, () => toggleTheme(ADULT_THEME)} />
      {:else}
        <Toggle label={t('skipPenalty')} bind:checked={o.skipPenalty} />
      {/if}
      {#if !hat && !laugh}
        {#if id !== 'forehead'}<Toggle label={t('lastWord')} hint={t('lastWordHint')} bind:checked={o.lastWord} />{/if}
        <Toggle label={t('equalTurns')} hint={t('equalTurnsHint')} bind:checked={o.equalTurns} />
      {/if}
    </section>
    {/if}
  </div>

  <footer class="foot">
    {#if !hat && !laugh}{#key count}<p class="count bump" class:low={count < 30}>{count < 30 ? t('poolLow') : t('poolCount', { n: count })}</p>{/key}{/if}
    <button type="button" class="btn huge wide go" disabled={!hat && !laugh && count === 0} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
  </footer>
</main>

{#if help}
  <Modal title={t('howTo')} back={() => (help = false)}>
    <ol class="how">
      {#each t(`how_${id}` as Key).split('\n') as step, i (i)}<li><span class="num">{i + 1}</span>{step}</li>{/each}
    </ol>
    <button type="button" class="btn big wide go" onclick={() => (help = false)}>{t('okay')}</button>
  </Modal>
{/if}

<style>
  .title { text-align: center; font-size: clamp(17px, 5.4vw, 24px); }
  .how { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; font-size: 15px; font-weight: 700; line-height: 1.35; }
  .how li { display: flex; gap: 10px; align-items: flex-start; }
  .num {
    flex: none; width: 26px; height: 26px; display: grid; place-items: center; margin-top: -2px;
    background: var(--yellow); color: var(--ink); border: 2px solid var(--line); border-radius: 8px;
    font-family: var(--display); font-size: 13px; font-weight: 800;
  }
  .sec { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  /* Deliberately quiet: a small text button, so it is there when needed but never in the way. */
  .reset {
    min-height: 32px; padding: 0 4px; background: none; border: 0; color: var(--muted);
    font-family: var(--body); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase;
    text-decoration: underline dotted; text-underline-offset: 3px;
  }
  .reset:active { color: var(--text); }
  .dice:active :global(svg) { animation: roll .35s var(--bounce); }
  @keyframes roll { from { transform: rotate(-180deg) scale(.6); } }
  .teambox { display: flex; flex-direction: column; gap: 8px; }
  .teambox + .teambox { padding-top: 10px; border-top: 2px dashed var(--line); }
  .team { gap: 10px; }
  .players { display: flex; flex-wrap: wrap; gap: 6px; padding-left: 30px; }
  .player { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-height: 36px; padding: 0 8px 0 12px; text-transform: none; font-size: 15px; letter-spacing: 0; }
  .add { display: flex; gap: 6px; flex: 1 1 140px; min-width: 0; }
  .add input { height: 36px; font-size: 16px; font-weight: 700; border-radius: 9px; }
  .small { width: 36px; height: 36px; flex: none; border-radius: 9px; }
  .dot { flex: none; width: 20px; height: 20px; border: var(--bw) solid var(--line); border-radius: 6px; }
  input {
    min-width: 0; height: 44px; padding: 0 12px;
    border: var(--bw) solid var(--line); border-radius: 10px; background: var(--bg);
    font-size: 16px; font-weight: 800; /* 16px+ stops iOS zooming into the field */
  }
  input:focus { outline: none; box-shadow: 3px 3px 0 var(--line); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .adult[aria-pressed='true'] { background: var(--red); }
  .hint { font-size: 13px; font-weight: 600; color: var(--muted); }
  .foot { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .count { text-align: center; font-size: 13px; font-weight: 800; color: var(--muted); }
  .count.low { color: var(--red-text); }
</style>
