<script lang="ts">
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { KEYS, type Mark } from '../lib/puzzles'
  import { buzz, sfx } from '../lib/sound'
  import type { Lang } from '../lib/store.svelte'

  let { lang, marks = {}, onKey, onDelete, onEnter }: {
    lang: Lang
    marks?: Record<string, Mark>
    onKey: (k: string) => void
    onDelete: () => void
    onEnter?: () => void
  } = $props()

  const rows = $derived(KEYS[lang].map((r) => [...r]))

  // Phone-keyboard touch handling: a key fires the moment a finger lands (not on release), every finger
  // is tracked on its own so fast two-thumb typing never drops a letter, the gaps between keys belong
  // to the nearest key, and holding delete keeps deleting.
  let kb: HTMLDivElement
  let held = $state<Record<number, string>>({}) // pointer id → key id
  const pressed = $derived(new Set(Object.values(held)))
  let repeat: ReturnType<typeof setTimeout> | undefined

  function fire(id: string) {
    buzz(6)
    sfx.tap()
    if (id === 'enter') onEnter?.()
    else if (id === 'del') onDelete()
    else onKey(id)
  }
  function keyAt(x: number, y: number) {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-id]')
    if (hit && kb.contains(hit)) return hit
    let best: HTMLElement | null = null
    let bd = Infinity
    for (const k of kb.querySelectorAll<HTMLElement>('[data-id]')) {
      const r = k.getBoundingClientRect()
      const d = Math.max(r.left - x, 0, x - r.right) ** 2 + Math.max(r.top - y, 0, y - r.bottom) ** 2
      if (d < bd) { bd = d; best = k }
    }
    return best
  }
  function down(e: PointerEvent) {
    if (e.button > 0) return
    e.preventDefault()
    const id = keyAt(e.clientX, e.clientY)?.dataset.id
    if (!id) return
    held[e.pointerId] = id
    fire(id)
    if (id === 'del') {
      clearTimeout(repeat)
      const again = (ms: number) => { repeat = setTimeout(() => { if (pressed.has('del')) { onDelete(); buzz(4); again(70) } }, ms) }
      again(420)
    }
  }
  function up(e: PointerEvent) {
    if (!(e.pointerId in held)) return
    delete held[e.pointerId]
    if (!pressed.has('del')) clearTimeout(repeat)
  }
  // Tab + Enter/Space still works; pointer taps are handled on touch-down above (their click has detail ≥ 1).
  $effect(() => () => clearTimeout(repeat))
  const keyClick = (id: string) => (e: MouseEvent) => { if (e.detail === 0) fire(id) }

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

<svelte:window {onkeydown} onpointerup={up} onpointercancel={up} />

<!-- Laid out like a phone keyboard: a tray along the bottom edge and letter rows, with Enter and delete
     as the two wide keys at the ends of the last row. -->
<div class="kb" bind:this={kb} onpointerdown={down} role="group" aria-label={t('keyboard')} style="--n: {Math.max(...rows.map((r) => r.length))}">
  {#each rows as row, i (i)}
    <div class="kr">
      {#if i === rows.length - 1}
        {#if onEnter}
          <button type="button" class="key wide enter" class:on={pressed.has('enter')} data-id="enter" data-quiet aria-label={t('enter')} onclick={keyClick('enter')}><Icon name="enter" size={22} stroke={2.8} /></button>
        {:else}
          <span class="key wide ghost" aria-hidden="true"></span>
        {/if}
      {/if}
      {#each row as k (k)}
        <button type="button" class="key {marks[k] ?? ''}" class:on={pressed.has(k)} data-id={k} data-k={k} data-quiet onclick={keyClick(k)}>{k}</button>
      {/each}
      {#if i === rows.length - 1}
        <button type="button" class="key wide fn" class:on={pressed.has('del')} data-id="del" data-quiet aria-label={t('deleteLetter')} onclick={keyClick('del')}><Icon name="erase" size={22} stroke={2.4} /></button>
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
    touch-action: none; /* no scrolling or zoom gestures stealing a fast second tap */
  }
  .kr { display: flex; justify-content: center; gap: var(--gap); }
  .key {
    /* Every letter key has the same width across rows, so shorter rows sit centred like on a phone. */
    position: relative; flex: 0 1 calc((100% - (var(--n) - 1) * var(--gap)) / var(--n)); min-width: 0;
    height: clamp(40px, 6dvh, 48px); padding: 0; display: grid; place-items: center;
    background: var(--key); color: var(--text); border: 0; border-radius: 10px; box-shadow: 0 3px 0 var(--lip);
    font-family: var(--body); font-weight: 800; font-size: min(22px, calc((100vw - 8px) / var(--n) * .6)); text-transform: uppercase;
    transition: background-color .25s;
  }
  /* Soft caps: a press sinks the key onto its lip. */
  .key.on { translate: 0 2px; box-shadow: 0 1px 0 var(--lip); filter: brightness(.94); }
  /* The pressed letter pops up above the finger. */
  .key.on[data-k]::after {
    content: attr(data-k); position: absolute; z-index: 5; pointer-events: none; /* never catches another finger's tap */ left: 50%; bottom: calc(100% + 6px); translate: -50% 0;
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
