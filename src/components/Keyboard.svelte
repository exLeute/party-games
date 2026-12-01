<script lang="ts">
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { KEYS, type Mark } from '../lib/puzzles'
  import { buzz } from '../lib/sound'
  import type { Lang } from '../lib/store.svelte'

  let { lang, marks = {}, onKey, onDelete, onEnter }: {
    lang: Lang
    marks?: Record<string, Mark>
    onKey: (k: string) => void
    onDelete: () => void
    onEnter?: () => void
  } = $props()

  const rows = $derived(KEYS[lang].map((r) => [...r]))
  // A light tick on every press, like a phone keyboard (Android only).
  const press = (fn: () => void) => () => { buzz(6); fn() }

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

<!-- Laid out like a phone keyboard: a tray along the bottom edge and letter rows, with Enter and delete
     as the two wide keys at the ends of the last row. -->
<div class="kb" style="--n: {Math.max(...rows.map((r) => r.length))}">
  {#each rows as row, i (i)}
    <div class="kr">
      {#if i === rows.length - 1}
        {#if onEnter}
          <button type="button" class="key wide enter" aria-label={t('enter')} onclick={press(onEnter)}><Icon name="enter" size={22} stroke={2.8} /></button>
        {:else}
          <span class="key wide ghost" aria-hidden="true"></span>
        {/if}
      {/if}
      {#each row as k (k)}
        <button type="button" class="key {marks[k] ?? ''}" data-k={k} onclick={press(() => onKey(k))}>{k}</button>
      {/each}
      {#if i === rows.length - 1}
        <button type="button" class="key wide fn" aria-label={t('deleteLetter')} onclick={press(onDelete)}><Icon name="erase" size={22} stroke={2.4} /></button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .kb {
    display: flex; flex-direction: column; gap: 10px;
    margin: 0 calc(-1 * var(--pad)) calc(-20px - env(safe-area-inset-bottom));
    padding: 12px 5px calc(12px + env(safe-area-inset-bottom));
    background: var(--tray); border-top: var(--bw) solid var(--line);
    --gap: clamp(3px, 1.3vw, 6px);
  }
  .kr { display: flex; justify-content: center; gap: var(--gap); }
  .key {
    /* Every letter key has the same width across rows, so shorter rows sit centred like on a phone. */
    position: relative; flex: 0 1 calc((100% - (var(--n) - 1) * var(--gap)) / var(--n)); min-width: 0;
    height: clamp(40px, 6dvh, 48px); padding: 0; display: grid; place-items: center;
    background: var(--key); color: var(--text); border: 0; border-radius: 10px; box-shadow: 0 3px 0 var(--lip);
    font-family: var(--body); font-weight: 800; font-size: min(22px, calc((100vw - 8px) / var(--n) * .6)); text-transform: uppercase;
    transition: background-color .25s, translate .06s, box-shadow .06s;
  }
  /* Soft caps: a press sinks the key onto its lip. */
  .key:active { translate: 0 2px; box-shadow: 0 1px 0 var(--lip); filter: brightness(.94); }
  /* The pressed letter pops up above the finger. */
  .key[data-k]:active::after {
    content: attr(data-k); position: absolute; z-index: 5; left: 50%; bottom: calc(100% + 6px); translate: -50% 0;
    min-width: 46px; height: 54px; display: grid; place-items: center;
    background: var(--surface); color: var(--text); border: var(--bw) solid var(--line); border-radius: 12px; box-shadow: 3px 3px 0 var(--line);
    font-family: var(--display); font-weight: 800; font-size: 26px; text-transform: uppercase;
  }
  .key.wide { flex: 1.5 1 0; max-width: 64px; }
  .ghost { visibility: hidden; }
  .fn { background: var(--key-fn); }
  .enter { background: var(--green); color: var(--ink); }
  .g { background: var(--green); color: var(--ink); }
  .y { background: var(--yellow); color: var(--ink); }
  .x { background: var(--absent); }
</style>
