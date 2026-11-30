<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { explainer, guessers, type GameState } from '../lib/game'
  import { t } from '../lib/i18n'
  import { TEAM_COLORS } from '../lib/ui'

  let { game, onStart, onQuit }: { game: GameState; onStart: () => void; onQuit: () => void } = $props()
  const round = $derived(Math.min(...game.turns) + 1)
  const who = $derived(explainer(game))
  const rest = $derived(guessers(game))
  const pass = $derived(who ? t('passTo', { name: who }) : t(game.id === 'alias' ? 'passAlias' : 'passCharades'))
</script>

<main class="screen">
  <header class="row between">
    <button type="button" class="btn icon" aria-label={t('quit')} onclick={onQuit}><Icon name="close" stroke={3} /></button>
    <span class="label">{t('round', { n: round })}</span>
    <span class="tag">{t('toWin', { n: game.o.targetScore })}</span>
  </header>

  <section class="box next pop" style="background: {TEAM_COLORS[game.team]}">
    <div class="row between top">
      <span class="label ink">{t('nextUp')}</span>
      {#if who}<span class="tag ellipsis teamtag">{game.o.teams[game.team]}</span>{/if}
    </div>
    {#if who}
      <h1 class="display big">{who}</h1>
      <p class="role">{t(game.id === 'alias' ? 'explains' : 'acts')}</p>
      {#if rest.length}<p class="guess">{t('guess', { names: rest.join(', ') })}</p>{/if}
    {:else}
      <h1 class="display big">{game.o.teams[game.team]}</h1>
    {/if}
    <div class="pass rise" style="--i: 2"><span class="phone"><Icon name="phone" size={22} stroke={2.6} /></span>{pass}</div>
  </section>

  <section class="box board">
    {#each game.o.teams as name, i (i)}
      <div class="line rise" style="--i: {i}" class:current={i === game.team}>
        <div class="row">
          <span class="dot" style="background: {TEAM_COLORS[i]}"></span>
          <span class="grow ellipsis">{name}</span>
          <span class="display">{game.scores[i]}</span>
        </div>
        <div class="bar"><div class="fill" style="width: {Math.max(0, Math.min(100, (game.scores[i] / game.o.targetScore) * 100))}%; background: {TEAM_COLORS[i]}"></div></div>
      </div>
    {/each}
  </section>

  <button type="button" class="btn huge wide go start" onclick={onStart}><Icon name="play" />{t('go')}</button>
</main>

<style>
  .next { padding: 24px 20px; color: var(--ink); display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
  .ink { color: var(--ink); }
  .top { gap: 10px; }
  .teamtag { min-width: 0; max-width: 55%; background: var(--surface); color: var(--text); }
  .big { font-size: clamp(30px, 11vw, 46px); line-height: 1.05; overflow-wrap: anywhere; }
  .role { margin-top: -4px; font-size: 16px; font-weight: 800; }
  .guess { font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }
  .pass {
    display: flex; align-items: center; gap: 10px; margin-top: 8px; padding: 10px 12px;
    background: var(--surface); color: var(--text); border: var(--bw) solid var(--line); border-radius: 12px;
    box-shadow: 3px 3px 0 var(--line); font-size: 15px; font-weight: 800; overflow-wrap: anywhere;
  }
  .phone { flex: none; display: grid; animation: wiggle .45s .5s ease-in-out 3; }
  .board { padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
  .line { display: flex; flex-direction: column; gap: 6px; font-size: 16px; font-weight: 800; }
  .line.current .grow { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 4px; }
  .dot { flex: none; width: 18px; height: 18px; border: var(--bw) solid var(--line); border-radius: 5px; }
  .bar { height: 12px; border: 2px solid var(--line); border-radius: 6px; overflow: hidden; background: var(--bg); }
  .fill { height: 100%; border-right: 2px solid var(--line); transition: width .6s var(--bounce); }
  .start { margin-top: auto; animation: wiggle .5s .6s 2; }
</style>
