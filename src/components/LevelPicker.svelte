<script lang="ts">
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'
  import { t } from '../lib/i18n'
  import type { Level } from '../lib/puzzles'

  // Difficulty chip for the puzzle games; picking a level starts a new puzzle.
  let { level, onPick }: { level: Level | 'roulette'; onPick: (l: Level | 'roulette') => void } = $props()
  let open = $state(false)
  const LEVELS = ['easy', 'medium', 'hard', 'roulette'] as const
</script>

<button type="button" class="tag lvl" onclick={() => (open = true)}>{t(level)}<Icon name="next" size={14} stroke={3} /></button>

{#if open}
  <Modal title={t('difficulty')} hint={t('levelHint')} back={() => (open = false)}>
    <div class="opts">
      {#each LEVELS as l (l)}
        <button type="button" class="chip" aria-pressed={l === level} onclick={() => { open = false; onPick(l) }}>{t(l)}</button>
      {/each}
    </div>
    <button type="button" class="btn big wide" onclick={() => (open = false)}>{t('back')}</button>
  </Modal>
{/if}

<style>
  .lvl {
    display: inline-flex; align-items: center; gap: 4px; height: 34px; padding: 0 10px 0 12px; border-radius: 10px;
    background: var(--purple); font-family: inherit; font-size: 13px; cursor: pointer; transition: transform .1s;
  }
  .lvl:active { transform: scale(.94); }
  .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .opts .chip { min-height: 52px; font-size: 14px; }
</style>
