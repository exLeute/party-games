<script lang="ts">
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'

  // End of a player game: confetti, the winner(s), the full ranking, then play again or leave.
  let { rows, unit = '', ordered = false, onAgain, onMenu }: {
    rows: { name: string; score: number | string; sub?: string }[] // best first
    unit?: string
    ordered?: boolean // the order itself is the result (last one standing), so no ties
    onAgain: () => void
    onMenu: () => void
  } = $props()

  const top = rows[0]?.score
  const tied = ordered ? rows.slice(0, 1) : rows.filter((r) => r.score === top)
  const colors = ['var(--yellow)', 'var(--blue)', 'var(--green)', 'var(--pink)', 'var(--red)', 'var(--purple)']
  const confetti = Array.from({ length: 36 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.5, dur: 1.3 + Math.random() * 0.9,
    rot: Math.random() * 720 - 360, color: colors[i % colors.length], w: 8 + Math.random() * 8,
  }))
  // Places share a number on a tie (1, 1, 3).
  const place = (i: number) => (ordered ? i : rows.findIndex((r) => r.score === rows[i].score)) + 1
  onMount(() => sfx.win())
</script>

<div class="confetti" aria-hidden="true">
  {#each confetti as c, i (i)}
    <span style="left: {c.left}%; width: {c.w}px; background: {c.color}; animation-delay: {c.delay}s; animation-duration: {c.dur}s; --rot: {c.rot}deg"></span>
  {/each}
</div>

<div class="scroll">
  <div class="hero">
    <span class="trophy box pop"><Icon name="trophy" size={56} stroke={2.4} /></span>
    <span class="label">{tied.length > 1 ? t('tie') : t('winner')}</span>
    <h1 class="display name pop" style="animation-delay: .12s">{tied.map((r) => r.name).join(' & ')}</h1>
  </div>
  <section class="box board">
    {#each rows as r, i (i)}
      <div class="row line rise" style="--i: {i + 3}">
        <span class="display place">{place(i)}</span>
        <span class="grow col"><span class="ellipsis">{r.name}</span>{#if r.sub}<span class="sub">{r.sub}</span>{/if}</span>
        <span class="display">{r.score}{unit}</span>
      </div>
    {/each}
  </section>
</div>
<div class="p-foot">
  <button type="button" class="btn huge wide go" onclick={onAgain}>{t('playAgain')}</button>
  <button type="button" class="btn big wide" onclick={onMenu}>{t('menu')}</button>
</div>

<style>
  .hero { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 24px; text-align: center; }
  .trophy {
    width: 112px; height: 112px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border-radius: 28px; box-shadow: 6px 6px 0 var(--line);
    animation: pop-in .4s var(--bounce) both, float 2.2s .4s ease-in-out infinite;
  }
  .name { font-size: clamp(28px, 9vw, 42px); line-height: 1.05; overflow-wrap: anywhere; }
  .board { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  .line { font-size: 17px; font-weight: 800; }
  .place { width: 24px; flex: none; color: var(--muted); }
  .col { display: flex; flex-direction: column; }
  .sub { font-size: 13px; font-weight: 700; color: var(--muted); }
  .confetti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 10; }
  .confetti span { position: absolute; top: -20px; height: 14px; border: 2px solid var(--ink); border-radius: 3px; animation: fall linear both; }
  @keyframes fall { to { transform: translateY(110vh) rotate(var(--rot)); } }
</style>
