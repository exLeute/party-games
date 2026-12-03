<script lang="ts">
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'
  import { t, type Key } from '../lib/i18n'

  // The "?" button and its numbered rules, from the `how_<id>` string (one step per line).
  let { id, open = $bindable(false) }: { id: string; open?: boolean } = $props()
</script>

<button type="button" class="btn icon" aria-label={t('howTo')} onclick={() => (open = true)}><Icon name="help" /></button>
{#if open}
  <Modal title={t('howTo')}>
    <ol class="how">
      {#each t(`how_${id}` as Key).split('\n') as step, i (i)}<li><span class="num">{i + 1}</span>{step}</li>{/each}
    </ol>
    <button type="button" class="btn big wide go" onclick={() => (open = false)}>{t('okay')}</button>
  </Modal>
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
