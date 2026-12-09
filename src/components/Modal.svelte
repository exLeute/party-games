<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
  import { fade } from 'svelte/transition'
  import { t } from '../lib/i18n'
  import { sheet } from '../lib/nav'
  import { popIn } from '../lib/ui'
  import Icon from './Icon.svelte'
  // The phone's back button closes the popup through `back`, else `onClose` (the X); with neither, back acts on the screen behind.
  let { title, hint = '', onClose, back, children }: { title: string; hint?: string; onClose?: () => void; back?: () => void; children: Snippet } = $props()
  onMount(() => {
    const close = back ?? onClose
    return close ? sheet(close) : undefined
  })
</script>

<div class="backdrop" transition:fade={{ duration: 120 }}>
  <div class="box dialog" role="dialog" aria-modal="true" aria-label={title} in:popIn>
    <div class="head">
      <h2 class="h1">{title}</h2>
      {#if onClose}<button type="button" class="btn icon x" aria-label={t('close')} onclick={onClose}><Icon name="close" size={18} stroke={3} /></button>{/if}
    </div>
    {#if hint}<p class="muted">{hint}</p>{/if}
    <div class="actions">{@render children()}</div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed; inset: 0; z-index: 50; display: grid; place-items: center;
    padding: var(--pad); background: rgba(0, 0, 0, .55);
  }
  .dialog { width: 100%; min-width: 0; max-width: 400px; max-height: calc(100dvh - 2 * var(--pad)); overflow-y: auto; padding: 24px; display: flex; flex-direction: column; gap: 12px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  /* Sized so the longest single-word title (Самозванець) stays whole next to the close button on a 360px phone. */
  .head .h1 { min-width: 0; overflow-wrap: normal; font-size: clamp(18px, 5.8vw, 28px); margin-top: 5px; }
  /* The margin lowers the capitals 2.5px to the middle of the close button plus its 3px shadow. */
  .x { flex: none; width: 40px; height: 40px; min-width: 40px; min-height: 40px; border-radius: 10px; }
  .actions { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
</style>
