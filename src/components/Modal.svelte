<script lang="ts">
  import type { Snippet } from 'svelte'
  import { fade } from 'svelte/transition'
  import { popIn } from '../lib/ui'
  let { title, hint = '', children }: { title: string; hint?: string; children: Snippet } = $props()
</script>

<div class="backdrop" transition:fade={{ duration: 120 }}>
  <div class="box dialog" role="dialog" aria-modal="true" aria-label={title} in:popIn>
    <h2 class="h1">{title}</h2>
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
  .actions { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
</style>
