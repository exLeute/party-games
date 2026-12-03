<script lang="ts">
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { shuffle } from '../lib/game'

  // Named players in seating order. The draft is bindable so Start can take a name that was typed but not added.
  let { players = $bindable([]), draft = $bindable(''), min, max, hint }: { players?: string[]; draft?: string; min: number; max: number; hint: string } = $props()
  const key = (s: string) => s.trim().toLocaleLowerCase()
  const dup = $derived(!!draft.trim() && players.some((p) => key(p) === key(draft)))

  function add() {
    const name = draft.trim()
    if (!name || dup || players.length >= max) return
    players.push(name)
    draft = ''
  }
</script>

<section class="box p-sec">
  <div class="row between">
    <h2 class="label">{t('players')}</h2>
    <span class="label">{players.length} / {max}</span>
  </div>
  {#if players.length}
    <ol class="list">
      {#each players as p, i (p)}
        <li class="row item pop">
          <span class="display num">{i + 1}</span>
          <span class="grow ellipsis name">{p}</span>
          <button type="button" class="btn icon small" data-quiet aria-label="{t('removePlayer')} {p}" onclick={() => players.splice(i, 1)}><Icon name="close" size={16} stroke={3} /></button>
        </li>
      {/each}
    </ol>
  {/if}
  {#if players.length < max}
    <form class="row add" onsubmit={(e) => { e.preventDefault(); add() }}>
      <input class="grow" bind:value={draft} placeholder={t('addPlayer')} maxlength="16" enterkeyhint="done" aria-label={t('addPlayer')} />
      <button type="submit" class="btn icon" aria-label={t('addPlayer')} disabled={!draft.trim() || dup}><Icon name="plus" size={20} stroke={3} /></button>
    </form>
  {/if}
  {#if dup}<p class="p-hint warn">{t('dupPlayer')}</p>{/if}
  <p class="p-hint">{players.length < min ? t('needPlayers', { n: min }) : hint}</p>
  {#if players.length > 2}
    <button type="button" class="link" onclick={() => (players = shuffle(players))}><Icon name="dice" size={16} />{t('shuffleOrder')}</button>
  {/if}
</section>

<style>
  .list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  .item { gap: 10px; min-height: 40px; padding: 0 0 0 10px; border: 2px solid var(--line); border-radius: 10px; background: var(--bg); }
  .num { width: 20px; font-size: 13px; color: var(--muted); }
  .name { font-size: 16px; font-weight: 800; }
  .small { width: 36px; height: 36px; min-height: 0; margin: 2px; box-shadow: none; border-width: 2px; border-radius: 8px; }
  .add { gap: 8px; }
  input {
    min-width: 0; height: 44px; padding: 0 12px;
    border: var(--bw) solid var(--line); border-radius: 10px; background: var(--bg);
    font-size: 16px; font-weight: 800; /* 16px+ stops iOS zooming into the field */
  }
  input:focus { outline: none; box-shadow: 3px 3px 0 var(--line); }
  .warn { color: var(--red-text); }
  .link {
    align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 2px;
    background: none; border: 0; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase;
  }
</style>
