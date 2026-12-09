<script lang="ts">
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'
  import RuleList from './RuleList.svelte'
  import { t } from '../lib/i18n'

  // The "?" button and its numbered rules. Back closes them instead of leaving the game.
  let { id, open = $bindable(false) }: { id: string; open?: boolean } = $props()
</script>

<button type="button" class="btn icon" aria-label={t('howTo')} onclick={() => (open = true)}><Icon name="help" /></button>
{#if open}
  <Modal title={t('howTo')} back={() => (open = false)}>
    <RuleList {id} />
    <button type="button" class="btn big wide go" onclick={() => (open = false)}>{t('okay')}</button>
  </Modal>
{/if}
