<script lang="ts">
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { KEYS, type Mark } from '../lib/puzzles'
  import type { Lang } from '../lib/store.svelte'

  let { lang, marks = {}, onKey, onDelete, onEnter }: {
    lang: Lang
    marks?: Record<string, Mark>
    onKey: (k: string) => void
    onDelete: () => void
    onEnter?: () => void
  } = $props()

  const rows = $derived(KEYS[lang].map((r) => [...r]))

  // A hardware keyboard works too (handy on a tablet or laptop).
  function onkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const k = e.key.toLowerCase()
    if (k === 'enter' && onEnter) onEnter()
    else if (k === 'backspace') onDelete()
    else if (k.length === 1 && rows.some((r) => r.includes(k))) onKey(k)
    else return
    e.preventDefault()
  }
</script>

<svelte:window {onkeydown} />

<div class="kb" style="--n: {Math.max(...rows.map((r) => r.length))}">
  {#each rows as row, i (i)}
    <div class="kr">
      {#if i === rows.length - 1 && onEnter}
        <button type="button" class="key wide enter" onclick={onEnter}>{t('enter')}</button>
      {/if}
      {#each row as k (k)}
        <button type="button" class="key {marks[k] ?? ''}" onclick={() => onKey(k)}>{k}</button>
      {/each}
      {#if i === rows.length - 1}
        <button type="button" class="key wide" aria-label={t('deleteLetter')} onclick={onDelete}><Icon name="erase" size={20} stroke={2.4} /></button>
      {/if}
    </div>
  {/each}
</div>

<style>
  /* Runs nearly edge to edge and drops the hard shadows so every key gets as much width as possible. */
  .kb { display: flex; flex-direction: column; gap: 7px; margin: 0 calc(6px - var(--pad)); }
  .kr { display: flex; justify-content: center; gap: 3px; }
  .key {
    /* Same width for every letter key across rows, so rows line up like a real keyboard. */
    flex: 0 1 calc((100% - (var(--n) - 1) * 3px) / var(--n)); min-width: 0; max-width: 48px;
    height: clamp(42px, 6.6dvh, 54px); padding: 0;
    display: grid; place-items: center;
    background: var(--surface); color: var(--text);
    border: 2px solid var(--line); border-radius: 7px; overflow: hidden;
    /* Scales with the key width, so wide letters like Щ and Ж fit the 12-key Ukrainian rows. */
    font-family: var(--display); font-size: min(19px, calc((100vw - 12px) / var(--n) * .5)); font-weight: 800; text-transform: uppercase;
    transition: transform .06s, background-color .25s;
  }
  .key:active { transform: scale(.9); filter: brightness(.9); }
  .key.wide { flex: 1.5 1 0; max-width: 72px; }
  .enter { background: var(--green); color: var(--ink); font-family: var(--body); font-size: 12px; }
  .g { background: var(--green); color: var(--ink); }
  .y { background: var(--yellow); color: var(--ink); }
  .x { background: var(--absent); }
</style>
