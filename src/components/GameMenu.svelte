<script lang="ts">
  import { fade } from 'svelte/transition'
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { popIn } from '../lib/ui'

  // Pause and quit share one card: floating badge, big title, a compact info strip, then a breathing
  // primary button that nudges you back into the game and a plain red Quit.
  let { kind, title, hint = '', stats = [], teams = [], primary, onPrimary, onQuit }: {
    kind: 'pause' | 'quit'
    title: string
    hint?: string
    stats?: { v: string | number; label: string }[]
    teams?: { name: string; score: number; color: string }[]
    primary: string
    onPrimary: () => void
    onQuit: () => void
  } = $props()
</script>

<div class="backdrop" transition:fade={{ duration: 120 }}>
  <div class="box card" role="dialog" aria-modal="true" aria-label={title} in:popIn>
    <span class="badge b-{kind}" aria-hidden="true"><Icon name={kind === 'pause' ? 'pause' : 'exit'} size={30} stroke={3.2} /></span>
    <h2 class="h1 title">{title}</h2>
    {#if hint}<p class="hint">{hint}</p>{/if}

    {#if stats.length}
      <div class="strip">
        {#each stats as s (s.label)}
          <span class="stat"><span class="display v">{s.v}</span><span class="k">{s.label}</span></span>
        {/each}
      </div>
    {/if}
    {#if teams.length}
      <ul class="teams">
        {#each teams as tm, i (i)}
          <li><span class="dot" style="background: {tm.color}"></span><span class="grow ellipsis">{tm.name}</span><span class="display">{tm.score}</span></li>
        {/each}
      </ul>
    {/if}

    <button type="button" class="primary" onclick={onPrimary}><span class="breathe">{primary}</span></button>
    <button type="button" class="quit" onclick={onQuit}>{t('quit')}</button>
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: var(--pad); background: rgba(0, 0, 0, .55); }
  .card {
    position: relative; width: 100%; max-width: 360px; padding: 46px 20px 20px;
    display: flex; flex-direction: column; align-items: center; gap: 14px; border-radius: 22px; box-shadow: 8px 8px 0 var(--line);
  }
  .badge {
    position: absolute; top: -33px; width: 64px; height: 64px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 18px;
    box-shadow: 4px 4px 0 var(--line); transform: rotate(-6deg); animation: float 2.4s ease-in-out infinite;
  }
  .b-quit { background: var(--red); transform: rotate(6deg); }
  .title { text-align: center; font-size: clamp(26px, 9vw, 36px); }
  .hint { margin-top: -8px; font-size: 14px; font-weight: 700; color: var(--muted); text-align: center; }

  /* Compact info: one ruled strip for the round, a tight ruled list for the teams. */
  .strip {
    align-self: stretch; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr);
    border: var(--bw) solid var(--line); border-radius: 14px; background: var(--bg); overflow: hidden;
  }
  .stat { display: flex; flex-direction: column; align-items: center; padding: 7px 4px 6px; }
  .stat + .stat { border-left: 2px dashed var(--line); }
  .v { font-size: 18px; line-height: 1.2; }
  .k { font-size: 10px; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; color: var(--muted); }
  .teams {
    align-self: stretch; margin: 0; padding: 0 12px; list-style: none;
    border: var(--bw) solid var(--line); border-radius: 14px; background: var(--bg);
  }
  .teams li { display: flex; align-items: center; gap: 10px; min-height: 36px; font-size: 14px; font-weight: 800; }
  .teams li + li { border-top: 2px dashed var(--line); }
  .teams .display { font-size: 16px; }
  .dot { flex: none; width: 12px; height: 12px; border: 2px solid var(--ink); border-radius: 4px; }

  .primary, .quit {
    align-self: stretch; border: var(--bw) solid var(--line); color: var(--ink); text-transform: uppercase;
    transition: transform .08s, box-shadow .08s;
  }
  .primary {
    height: 72px; background: var(--green); border-radius: 20px; box-shadow: 6px 6px 0 var(--line);
    font-family: var(--display); font-weight: 800; font-size: clamp(17px, 5.6vw, 21px);
  }
  .primary:active { transform: translate(6px, 6px); box-shadow: 0 0 0 var(--line); }
  .quit {
    height: 52px; background: var(--red); border-radius: 16px; box-shadow: 4px 4px 0 var(--line);
    font-weight: 800; font-size: 15px; letter-spacing: .08em;
  }
  .quit:active { transform: translate(4px, 4px); box-shadow: 0 0 0 var(--line); }
  /* The way back in breathes; Quit stays still. */
  .breathe { display: inline-block; animation: breathe 1.8s ease-in-out infinite; }
  @keyframes breathe {
    0%, 100% { transform: scale(1); letter-spacing: .02em; }
    50% { transform: scale(1.09); letter-spacing: .06em; }
  }
</style>
