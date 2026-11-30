<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import type { GameState } from '../lib/game'
  import { t } from '../lib/i18n'
  import { TEAM_COLORS } from '../lib/ui'

  let { game, onStart, onQuit }: { game: GameState; onStart: () => void; onQuit: () => void } = $props()
  const round = $derived(Math.min(...game.turns) + 1)
</script>

<main class="screen">
  <header class="row between">
    <button type="button" class="btn icon" aria-label={t('quit')} onclick={onQuit}><Icon name="close" stroke={3} /></button>
    <span class="label">{t('round', { n: round })}</span>
    <span class="tag">{t('toWin', { n: game.o.targetScore })}</span>
  </header>

  <section class="box next pop" style="background: {TEAM_COLORS[game.team]}">
    <span class="label ink">{t('nextUp')}</span>
    <h1 class="display team">{game.o.teams[game.team]}</h1>
    <p class="pass">{t(game.id === 'alias' ? 'passAlias' : 'passCharades')}</p>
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
  .team { font-size: clamp(26px, 9vw, 38px); line-height: 1.05; overflow-wrap: anywhere; }
  .pass { font-size: 15px; font-weight: 800; }
  .board { padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
  .line { display: flex; flex-direction: column; gap: 6px; font-size: 16px; font-weight: 800; }
  .line.current .grow { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 4px; }
  .dot { flex: none; width: 18px; height: 18px; border: var(--bw) solid var(--line); border-radius: 5px; }
  .bar { height: 12px; border: 2px solid var(--line); border-radius: 6px; overflow: hidden; background: var(--bg); }
  .fill { height: 100%; border-right: 2px solid var(--line); transition: width .6s var(--bounce); }
  .start { margin-top: auto; animation: wiggle .5s .6s 2; }
</style>
