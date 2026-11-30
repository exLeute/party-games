<script lang="ts">
  import { onMount } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import type { GameState } from '../lib/game'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'
  import { TEAM_COLORS } from '../lib/ui'

  let { game, win, onAgain, onMenu }: { game: GameState; win: number; onAgain: () => void; onMenu: () => void } = $props()

  const ranking = $derived(game.o.teams.map((name, i) => ({ name, i, score: game.scores[i] })).sort((a, b) => b.score - a.score))
  const colors = ['var(--yellow)', 'var(--blue)', 'var(--green)', 'var(--pink)', 'var(--red)', 'var(--purple)']
  const confetti = Array.from({ length: 36 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.5,
    dur: 1.3 + Math.random() * 0.9,
    rot: Math.random() * 720 - 360,
    color: colors[i % colors.length],
    w: 8 + Math.random() * 8,
  }))
  const st = game.stats
  // Picked once so the word doesn't change on re-render.
  const missed = st?.missed.length ? st.missed[Math.floor(Math.random() * st.missed.length)] : null
  onMount(() => sfx.win())
</script>

<div class="confetti" aria-hidden="true">
  {#each confetti as c, i (i)}
    <span style="left: {c.left}%; width: {c.w}px; background: {c.color}; animation-delay: {c.delay}s; animation-duration: {c.dur}s; --rot: {c.rot}deg"></span>
  {/each}
</div>

<main class="screen">
  <div class="hero">
    <span class="trophy box pop"><Icon name="trophy" size={56} stroke={2.4} /></span>
    <span class="label">{t('winner')}</span>
    <h1 class="display name pop" style="animation-delay: .12s">{game.o.teams[win]}</h1>
  </div>

  <section class="box board">
    {#each ranking as r, k (r.i)}
      <div class="row line rise" style="--i: {k + 3}">
        <span class="display place">{k + 1}</span>
        <span class="dot" style="background: {TEAM_COLORS[r.i]}"></span>
        <span class="grow ellipsis">{r.name}</span>
        <span class="display">{r.score}</span>
      </div>
    {/each}
  </section>

  {#if st?.bestStreak || st?.bestRound || missed}
    <section class="box recs">
      <h2 class="label">{t('records')}</h2>
      {#if st?.bestStreak}
        <div class="row rec rise" style="--i: 6">
          <span class="ricon" style="background: var(--orange)"><Icon name="flame" size={20} stroke={2.6} /></span>
          <div class="grow col"><span class="label">{t('bestStreak')}</span><span class="ellipsis val"><span class="mini" style="background: {TEAM_COLORS[st.bestStreak.team]}"></span>{st.bestStreak.who}</span></div>
          <span class="display n">{st.bestStreak.n}</span>
        </div>
      {/if}
      {#if st?.bestRound}
        <div class="row rec rise" style="--i: 7">
          <span class="ricon" style="background: var(--green)"><Icon name="check" size={20} stroke={3} /></span>
          <div class="grow col"><span class="label">{t('bestRound')}</span><span class="ellipsis val"><span class="mini" style="background: {TEAM_COLORS[st.bestRound.team]}"></span>{st.bestRound.who}</span></div>
          <span class="display n">{st.bestRound.n}</span>
        </div>
      {/if}
      {#if missed}
        <div class="row rec rise" style="--i: 8">
          <span class="ricon" style="background: var(--pink)"><Icon name="close" size={20} stroke={3} /></span>
          <div class="grow col"><span class="label">{t('missed')}</span><span class="val word">{missed}</span></div>
        </div>
      {/if}
    </section>
  {/if}

  <div class="buttons">
    <button type="button" class="btn huge wide go" onclick={onAgain}>{t('playAgain')}</button>
    <button type="button" class="btn big wide" onclick={onMenu}>{t('menu')}</button>
  </div>
</main>

<style>
  .hero { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 24px; text-align: center; }
  .trophy {
    width: 112px; height: 112px; display: grid; place-items: center;
    background: var(--yellow); color: var(--ink); border-radius: 28px; box-shadow: 6px 6px 0 var(--line);
    animation: pop-in .4s var(--bounce) both, float 2.2s .4s ease-in-out infinite;
  }
  .name { font-size: clamp(30px, 10vw, 44px); line-height: 1.05; overflow-wrap: anywhere; }
  .board { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .line { font-size: 17px; font-weight: 800; }
  .place { width: 24px; color: var(--muted); }
  .dot { flex: none; width: 18px; height: 18px; border: var(--bw) solid var(--line); border-radius: 5px; }
  .recs { padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
  .rec { gap: 12px; min-width: 0; }
  .ricon {
    flex: none; width: 40px; height: 40px; display: grid; place-items: center; color: var(--ink);
    border: var(--bw) solid var(--line); border-radius: 11px; box-shadow: 2px 2px 0 var(--line);
  }
  .col { display: flex; flex-direction: column; min-width: 0; gap: 2px; }
  .val { display: flex; align-items: center; gap: 6px; font-size: 16px; font-weight: 800; }
  .val.word { font-family: var(--display, inherit); overflow-wrap: anywhere; }
  .mini { flex: none; width: 12px; height: 12px; border: 2px solid var(--line); border-radius: 4px; }
  .n { font-size: 22px; flex: none; }
  .buttons { margin-top: auto; display: flex; flex-direction: column; gap: 14px; }
  .confetti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 10; }
  .confetti span {
    position: absolute; top: -20px; height: 14px; border: 2px solid var(--ink); border-radius: 3px;
    animation: fall linear both;
  }
  @keyframes fall {
    to { transform: translateY(110vh) rotate(var(--rot)); }
  }
</style>
