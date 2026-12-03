<script lang="ts">
  import { t, type Key } from '../lib/i18n'

  // A game's rules as numbered steps: `how_<id>` (one step per line), or the single paragraph the puzzles have.
  const SOLO: Record<string, Key> = { five: 'fiveHow', cross: 'crossHow', mini: 'crossHow', snake: 'snakeHow' }
  let { id }: { id: string } = $props()
  const steps = $derived(t(SOLO[id] ?? (`how_${id}` as Key)).split('\n'))
</script>

{#if steps.length === 1}
  <p class="how">{steps[0]}</p>
{:else}
  <ol class="how">
    {#each steps as step, i (i)}<li><span class="num">{i + 1}</span>{step}</li>{/each}
  </ol>
{/if}

<style>
  .how { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; font-size: 15px; font-weight: 700; line-height: 1.35; }
  .how li { display: flex; gap: 10px; align-items: flex-start; }
  .num {
    flex: none; width: 26px; height: 26px; display: grid; place-items: center; margin-top: -2px;
    background: var(--yellow); color: var(--ink); border: 2px solid var(--line); border-radius: 8px;
    font-family: var(--display); font-size: 13px; font-weight: 800;
  }
</style>
