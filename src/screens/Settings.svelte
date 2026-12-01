<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Toggle from '../components/Toggle.svelte'
  import { t } from '../lib/i18n'
  import { resetSeen, settings } from '../lib/store.svelte'

  let { onBack }: { onBack: () => void } = $props()
  let reset = $state(false)
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 grow ellipsis">{t('settings')}</h1>
  </header>

  <div class="scroll">
  <section class="box sec rise" style="--i: 0">
    <h2 class="label">{t('language')}</h2>
    <div class="chips">
      <button type="button" class="chip" aria-pressed={settings.lang === 'en'} onclick={() => (settings.lang = 'en')}>English</button>
      <button type="button" class="chip" aria-pressed={settings.lang === 'uk'} onclick={() => (settings.lang = 'uk')}>Українська</button>
    </div>
  </section>

  <section class="box sec rise" style="--i: 1">
    <h2 class="label">{t('themeMode')}</h2>
    <div class="chips">
      {#each ['auto', 'light', 'dark'] as const as m (m)}
        <button type="button" class="chip" aria-pressed={settings.theme === m} onclick={() => (settings.theme = m)}>{t(m)}</button>
      {/each}
    </div>
  </section>

  <section class="box sec rise" style="--i: 2">
    <Toggle label={t('sound')} bind:checked={settings.sound} />
    <Toggle label={t('vibration')} hint={t('vibrationHint')} bind:checked={settings.vibration} />
    <Toggle label={t('swipe')} hint={t('swipeHint')} bind:checked={settings.swipe} />
  </section>

  <section class="box sec rise" style="--i: 3">
    <p class="muted hint">{t('resetSeenHint')}</p>
    <button type="button" class="btn wide" class:yellow={reset} onclick={() => { resetSeen(); reset = true }}>
      {#key reset}<span class="bump">{reset ? t('resetDone') : t('resetSeen')}</span>{/key}
    </button>
  </section>
  </div>
</main>

<style>
  .sec { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .hint { font-size: 14px; font-weight: 600; }
</style>
