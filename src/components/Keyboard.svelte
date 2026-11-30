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
  .kb { display: flex; flex-direction: column; gap: 8px; }
  .kr { display: flex; justify-content: center; gap: clamp(3px, 1.2vw, 5px); }
  .key {
    /* Same width for every letter key across rows, so rows line up like a real keyboard. */
    flex: 0 1 calc((100% - (var(--n) - 1) * 5px) / var(--n)); min-width: 0; max-width: 42px;
    height: clamp(40px, 6.4dvh, 52px); padding: 0;
    display: grid; place-items: center;
    background: var(--surface); color: var(--text);
    border: var(--bw) solid var(--line); border-radius: 9px; box-shadow: 2px 2px 0 var(--line);
    font-size: clamp(14px, 4.2vw, 17px); font-weight: 800; text-transform: uppercase;
    transition: transform .06s, box-shadow .06s, background-color .25s;
  }
  .key:active { transform: translate(2px, 2px); box-shadow: 0 0 0 var(--line); }
  .key.wide { flex: 1.5 1 0; max-width: 64px; }
  .enter { background: var(--green); color: var(--ink); font-size: 11px; }
  .g { background: var(--green); color: var(--ink); }
  .y { background: var(--yellow); color: var(--ink); }
  .x { background: var(--absent); }
</style>
