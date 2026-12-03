<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import type { GameId } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { settings } from '../lib/store.svelte'

  let { onPlay, onSettings, onContinue }: { onPlay: (id: GameId | 'impostor' | 'bomb' | 'meld' | 'three' | 'five' | 'cross' | 'mini' | 'snake') => void; onSettings: () => void; onContinue?: () => void } = $props()

  const games = [
    { id: 'alias', icon: 'bubble', color: 'var(--yellow)' },
    { id: 'charades', icon: 'person', color: 'var(--blue)' },
    { id: 'letter', icon: 'letter', color: 'var(--purple)' },
    { id: 'hat', icon: 'hat', color: 'var(--red)' },
    { id: 'forehead', icon: 'forehead', color: 'var(--blue)' },
    { id: 'impostor', icon: 'mask', color: 'var(--pink)' },
    { id: 'bomb', icon: 'bomb', color: 'var(--orange)' },
    { id: 'meld', icon: 'meld', color: 'var(--purple)' },
    { id: 'three', icon: 'timer', color: 'var(--yellow)' },
    { id: 'five', icon: 'tiles', color: 'var(--green)' },
    { id: 'cross', icon: 'crossword', color: 'var(--purple)' },
    { id: 'mini', icon: 'mini', color: 'var(--pink)' },
    { id: 'snake', icon: 'snake', color: 'var(--orange)' },
  ] as const
</script>

<main class="screen fixed">
  <header class="row between">
    <span class="display app ellipsis">{t('app')}</span>
    <div class="row" style="gap: 8px">
      <button type="button" class="btn icon" aria-label={t('language')} onclick={() => (settings.lang = settings.lang === 'en' ? 'uk' : 'en')}>
        {#key settings.lang}<span class="bump">{settings.lang === 'en' ? 'EN' : 'UA'}</span>{/key}
      </button>
      <button type="button" class="btn icon spin" aria-label={t('settings')} onclick={onSettings}><Icon name="settings" size={20} /></button>
    </div>
  </header>

  <div class="title rise">
    <h1 class="h1">{t('choose')}</h1>
    <p class="muted">{t('tagline')}</p>
  </div>

  {#if onContinue}
    <button type="button" class="btn big wide go rise" style="--i: 1" onclick={onContinue}><Icon name="play" size={18} />{t('continue')}</button>
  {/if}

  <div class="scroll">
  {#each games as g, i (g.id)}
    <button type="button" class="box card rise" style="--i: {i + 2}; background: {g.color}" onclick={() => onPlay(g.id)}>
      <span class="row">
        <span class="icon-tile"><Icon name={g.icon} /></span>
        <span class="display name grow ellipsis">{t(g.id)}</span>
        <span class="go-arrow"><Icon name="arrow" size={24} stroke={3} /></span>
      </span>
      <span class="desc">{t(`${g.id}Desc` as Key)}</span>
      <span class="tag">{t(`${g.id}Meta` as Key)}</span>
    </button>
  {/each}

  <div class="more rise" style="--i: {games.length + 2}"><Icon name="plus" size={20} stroke={3} />{t('more')}</div>
  </div>
</main>

<style>
  .app { font-size: 15px; }
  .title { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; font-size: 15px; }
  .card {
    display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: 100%;
    padding: 16px 18px; text-align: left; color: var(--ink);
    transition: transform .1s, box-shadow .1s;
  }
  .card:active { transform: translate(5px, 5px); box-shadow: 0 0 0 var(--line); }
  .card .row { width: 100%; }
  .icon-tile {
    flex: none; width: 44px; height: 44px; display: grid; place-items: center;
    background: var(--paper); border: var(--bw) solid var(--ink); border-radius: 10px;
    animation: float 2.4s ease-in-out infinite;
  }
  .card:nth-of-type(even) .icon-tile { animation-delay: -1.2s; }
  .name { font-size: clamp(18px, 5.5vw, 22px); }
  .go-arrow { transition: transform .2s var(--bounce); }
  .card:active .go-arrow { transform: translateX(6px); }
  .desc { font-size: 15px; font-weight: 800; }
  .more {
    display: flex; align-items: center; gap: 10px; padding: 14px 18px;
    border: var(--bw) dashed var(--muted); border-radius: var(--r);
    color: var(--muted); font-size: 15px; font-weight: 800;
  }
  .spin :global(svg) { transition: transform .35s var(--bounce); }
  .spin:active :global(svg) { transform: rotate(90deg); }
</style>
