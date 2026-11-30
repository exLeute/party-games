<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Stepper from '../components/Stepper.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { defaultOptions, pool, themesFor, type DifficultyMode, type GameId, type Options } from '../lib/game'
  import { t, teamNames, type Key } from '../lib/i18n'
  import { load, save, settings } from '../lib/store.svelte'
  import { TEAM_COLORS } from '../lib/ui'
  import { WORDS } from '../words'

  let { id, onBack, onStart }: { id: GameId; onBack: () => void; onStart: (o: Options) => void } = $props()

  const allThemes = themesFor(id)
  const saved = load<Options>(`opts2-${id}`, defaultOptions(id, teamNames()))
  let o = $state<Options>({ ...saved, themes: saved.themes.filter((x) => allThemes.includes(x)) })

  const count = $derived(pool(WORDS[settings.lang], o).length)
  const levels: DifficultyMode[] = ['easy', 'medium', 'hard', 'roulette']
  const allOn = $derived(o.themes.length === allThemes.length)

  function toggleTheme(th: string) {
    o.themes = o.themes.includes(th) ? o.themes.filter((x) => x !== th) : [...o.themes, th]
  }
  function addTeam() {
    const name = teamNames().find((n) => !o.teams.includes(n)) ?? `${t('teams')} ${o.teams.length + 1}`
    o.teams.push(name)
  }
  function start() {
    o.teams = o.teams.map((n, i) => n.trim() || teamNames()[i] || `#${i + 1}`)
    save(`opts2-${id}`, o)
    onStart($state.snapshot(o))
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 grow ellipsis">{t(id)}</h1>
  </header>

  <div class="scroll">
    <section class="box sec rise" style="--i: 0">
      <h2 class="label">{t('teams')}</h2>
      {#each o.teams as _, i (i)}
        <div class="row team pop">
          <span class="dot" style="background: {TEAM_COLORS[i]}"></span>
          <input class="grow" bind:value={o.teams[i]} maxlength="20" aria-label="{t('teamName')} {i + 1}" />
          {#if o.teams.length > 2}
            <button type="button" class="btn icon" aria-label="{t('removeTeam')} {o.teams[i]}" onclick={() => o.teams.splice(i, 1)}><Icon name="close" size={18} stroke={3} /></button>
          {/if}
        </div>
      {/each}
      {#if o.teams.length < TEAM_COLORS.length}
        <button type="button" class="btn wide" onclick={addTeam}><Icon name="plus" size={18} stroke={3} />{t('addTeam')}</button>
      {/if}
    </section>

    <section class="box sec rise" style="--i: 1">
      <Stepper label={t('roundTime')} bind:value={o.roundSeconds} min={15} max={180} step={15} unit={t('sec')} />
      <Stepper label={t('target')} bind:value={o.targetScore} min={5} max={150} step={5} />
    </section>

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
        <button type="button" class="chip" aria-pressed={allOn} onclick={() => (o.themes = allOn ? [] : [...allThemes])}>{t('all')}</button>
        {#each allThemes as th (th)}
          <button type="button" class="chip" aria-pressed={o.themes.includes(th)} onclick={() => toggleTheme(th)}>{t(`t_${th}` as Key)}</button>
        {/each}
      </div>
    </section>

    <section class="box sec rise" style="--i: 4">
      <h2 class="label">{t('rules')}</h2>
      <Toggle label={t('skipPenalty')} bind:checked={o.skipPenalty} />
      <Toggle label={t('lastWord')} hint={t('lastWordHint')} bind:checked={o.lastWord} />
      <Toggle label={t('equalTurns')} hint={t('equalTurnsHint')} bind:checked={o.equalTurns} />
      <Toggle label={t('adult')} bind:checked={o.adult} />
    </section>
  </div>

  <footer class="foot">
    {#key count}<p class="count bump" class:low={count < 30}>{count < 30 ? t('poolLow') : t('poolCount', { n: count })}</p>{/key}
    <button type="button" class="btn huge wide go" disabled={count === 0} onclick={start}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
  </footer>
</main>

<style>
  .sec { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .team { gap: 10px; }
  .dot { flex: none; width: 20px; height: 20px; border: var(--bw) solid var(--line); border-radius: 6px; }
  input {
    min-width: 0; height: 44px; padding: 0 12px;
    border: var(--bw) solid var(--line); border-radius: 10px; background: var(--bg);
    font-size: 16px; font-weight: 800; /* 16px+ stops iOS zooming into the field */
  }
  input:focus { outline: none; box-shadow: 3px 3px 0 var(--line); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .hint { font-size: 13px; font-weight: 600; color: var(--muted); }
  .foot { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .count { text-align: center; font-size: 13px; font-weight: 800; color: var(--muted); }
  .count.low { color: var(--red-text); }
</style>
