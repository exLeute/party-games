<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import Modal from '../components/Modal.svelte'
  import RuleList from '../components/RuleList.svelte'
  import type { GameId } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { buzz } from '../lib/sound'
  import { settings } from '../lib/store.svelte'

  type Id = GameId | 'impostor' | 'bomb' | 'meld' | 'three' | 'truth' | 'five' | 'cross' | 'mini' | 'snake'
  let { onPlay, onSettings, continues = [] }: { onPlay: (id: Id) => void; onSettings: () => void; continues?: { id: string; go: () => void }[] } = $props()

  type Game = { id: Id; icon: ComponentProps<typeof Icon>['name']; color: string }
  const groups: { title: Key; games: Game[] }[] = [
    { title: 'g_teams', games: [
      { id: 'alias', icon: 'bubble', color: 'var(--yellow)' },
      { id: 'charades', icon: 'person', color: 'var(--blue)' },
      { id: 'letter', icon: 'letter', color: 'var(--purple)' },
      { id: 'hat', icon: 'hat', color: 'var(--red)' },
      { id: 'forehead', icon: 'forehead', color: 'var(--green)' },
      { id: 'laugh', icon: 'laugh', color: 'var(--pink)' },
    ] },
    { title: 'g_party', games: [
      { id: 'impostor', icon: 'mask', color: 'var(--pink)' },
      { id: 'bomb', icon: 'bomb', color: 'var(--orange)' },
      { id: 'meld', icon: 'meld', color: 'var(--purple)' },
      { id: 'three', icon: 'timer', color: 'var(--yellow)' },
      { id: 'truth', icon: 'truth', color: 'var(--red)' },
    ] },
    { title: 'g_puzzles', games: [
      { id: 'five', icon: 'tiles', color: 'var(--green)' },
      { id: 'cross', icon: 'crossword', color: 'var(--blue)' },
      { id: 'mini', icon: 'mini', color: 'var(--pink)' },
      { id: 'snake', icon: 'snake', color: 'var(--orange)' },
    ] },
  ]

  // Tap plays; holding a tile opens its description and rules instead.
  const HOLD = 450
  let info = $state<Game | null>(null)
  let pressing = $state<Id | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let held = false
  let x0 = 0
  let y0 = 0
  function down(e: PointerEvent, g: Game) {
    held = false
    x0 = e.clientX
    y0 = e.clientY
    pressing = g.id
    clearTimeout(timer)
    timer = setTimeout(() => open(g), HOLD)
  }
  function move(e: PointerEvent) {
    // A finger that moves is scrolling, not holding.
    if (pressing && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel()
  }
  function cancel() {
    clearTimeout(timer)
    pressing = null
  }
  function open(g: Game) {
    cancel()
    held = true
    buzz(15)
    info = g
  }
  function tap(g: Game) {
    if (held) { held = false; return } // the click that ends a hold
    onPlay(g.id)
  }
  function play(g: Game) {
    info = null
    onPlay(g.id)
  }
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
    <p class="muted">{t('holdHint')}</p>
  </div>

  {#each continues as c, i (c.id)}
    <button type="button" class="btn big wide go rise cont" style="--i: {i + 1}" aria-label="{t('continue')}: {t(c.id as Key)}" onclick={c.go}><Icon name="play" size={18} /><span class="what">{t('continue')} <small>{t(c.id as Key)}</small></span></button>
  {/each}

  <div class="scroll">
    {#each groups as gr, k (gr.title)}
      <section class="group">
        <h2 class="label rise" style="--i: {k * 5 + 2}">{t(gr.title)}</h2>
        <div class="grid">
          {#each gr.games as g, i (g.id)}
            <button
              type="button" class="box tile rise" class:pressing={pressing === g.id}
              style="--i: {k * 5 + i + 3}; background: {g.color}"
              aria-label="{t(g.id)}. {t(`${g.id}Desc` as Key)}"
              onpointerdown={(e) => down(e, g)} onpointermove={move} onpointerup={cancel} onpointercancel={cancel} onpointerleave={cancel}
              oncontextmenu={(e) => { e.preventDefault(); if (!info) open(g) }}
              onclick={() => tap(g)}
            >
              <span class="mark" aria-hidden="true"><Icon name={g.icon} size={64} stroke={2} /></span>
              <span class="display name">{t(g.id)}</span>
            </button>
          {/each}
        </div>
      </section>
    {/each}
  </div>
</main>

{#if info}
  {@const g = info}
  <Modal title={t(g.id)} onClose={() => (info = null)}>
    <div class="about" style="background: {g.color}">
      <div class="row top">
        <span class="icon-tile"><Icon name={g.icon} /></span>
        <span class="desc">{t(`${g.id}Desc` as Key)}</span>
      </div>
      <button type="button" class="btn playbtn" onclick={() => play(g)}><Icon name="play" size={14} stroke={3} />{t('playGame')}</button>
    </div>
    <RuleList id={g.id} />
  </Modal>
{/if}

<style>
  /* Which game Continue picks up, under the label: long names would wrap the label itself. */
  .cont .what { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; }
  .cont small { font-size: 12px; font-weight: 700; text-transform: none; letter-spacing: 0; }
  .app { font-size: 15px; }
  .title { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; font-size: 15px; }
  .group { display: flex; flex-direction: column; gap: 10px; }
  .group + .group { margin-top: 18px; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .tile {
    position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between;
    min-height: 64px; padding: 10px 12px 12px; justify-content: flex-end;
    text-align: left; color: var(--ink); box-shadow: 4px 4px 0 var(--line);
    transition: transform .1s, box-shadow .1s;
    -webkit-touch-callout: none; user-select: none; -webkit-user-select: none;
  }
  .tile:active { transform: translate(4px, 4px); box-shadow: 0 0 0 var(--line); }
  /* While held, a bar fills along the bottom: let go early to play, keep holding for the rules. */
  .tile::after {
    content: ''; position: absolute; left: 0; bottom: 0; height: 5px; width: 0;
    background: var(--ink); opacity: .35;
  }
  .tile.pressing::after { animation: charge .45s linear .1s forwards; }
  @keyframes charge { from { width: 0; } to { width: 100%; } }
  .icon-tile {
    flex: none; width: 32px; height: 32px; display: grid; place-items: center;
    background: var(--paper); border: var(--bw) solid var(--ink); border-radius: 9px;
  }
  /* Sized so the longest single word (Самозванець) still fits a 360px phone: names wrap only between words. */
  .name { position: relative; max-width: 100%; font-size: clamp(12px, 3.7vw, 15px); line-height: 1.15; }
  /* An oversized icon fills the right of the tile, cut off by its edge, behind the name. */
  .mark { position: absolute; right: -10px; top: -8px; opacity: .25; pointer-events: none; }
  .about { display: flex; flex-direction: column; gap: 12px; padding: 12px; color: var(--ink); border: var(--bw) solid var(--line); border-radius: 12px; }
  .top { gap: 12px; align-items: flex-start; }
  .about .icon-tile { width: 44px; height: 44px; border-radius: 11px; }
  .desc { min-width: 0; font-size: 14px; font-weight: 800; line-height: 1.35; }
  /* A deeper green than --green so the label stays readable on white (about 4.9:1). */
  .playbtn { background: var(--paper); color: #12804A; align-self: flex-end; min-height: 40px; padding: 0 18px; gap: 6px; font-family: var(--display); font-size: 13px; border-color: var(--ink); box-shadow: 3px 3px 0 var(--ink); }
  .playbtn:active { transform: translate(3px, 3px); box-shadow: none; }
  .spin :global(svg) { transition: transform .35s var(--bounce); }
  .spin:active :global(svg) { transform: rotate(90deg); }
</style>
