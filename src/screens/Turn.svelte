<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { explainer, guessers, type GameState } from '../lib/game'
  import { t, type Key } from '../lib/i18n'
  import { TEAM_COLORS } from '../lib/ui'

  let { game, onStart, onQuit }: { game: GameState; onStart: () => void; onQuit: () => void } = $props()
  const round = $derived(Math.min(...game.turns) + 1)
  const who = $derived(explainer(game))
  const rest = $derived(guessers(game))
  const hat = $derived(game.hat)
  const acting = $derived(hat ? hat.stage === 1 : game.id === 'charades')
  const head = game.id === 'forehead'
  const laugh = game.id === 'laugh'
  const pass = $derived(who ? t('passTo', { name: who }) : t(laugh ? 'passLaugh' : head ? 'passForehead' : acting ? 'passCharades' : 'passAlias'))
  const role = $derived(laugh ? t('laughHolds') : head ? t('wears') : hat?.stage === 2 ? t('saysOne') : t(acting ? 'acts' : 'explains'))
</script>

<main class="screen fixed">
  <header class="row between">
    <button type="button" class="btn icon" aria-label={t('quit')} onclick={onQuit}><Icon name="close" stroke={3} /></button>
    <span class="label">{hat ? t('hatStage', { n: hat.stage + 1 }) : t('round', { n: round })}</span>
    <span class="tag">{hat ? t('leftInHat', { n: hat.left.length }) : laugh ? t('roundsTotal', { n: game.o.rounds ?? 3 }) : t('toWin', { n: game.o.targetScore })}</span>
  </header>

  <div class="scroll">
  {#if hat}
    <section class="box stage rise">
      <span class="hat-ico"><Icon name="hat" size={26} stroke={2.6} /></span>
      <div class="col"><span class="display sname">{t(`stage${hat.stage}` as Key)}</span><span class="srule">{t(`rule${hat.stage}` as Key)}</span></div>
    </section>
  {/if}
  <section class="box next pop" style="background: {TEAM_COLORS[game.team]}">
    <div class="row between top">
      <span class="label ink">{t('nextUp')}</span>
      {#if who}<span class="tag ellipsis teamtag">{game.o.teams[game.team]}</span>{/if}
    </div>
    {#if who}
      <h1 class="display big">{who}</h1>
      <p class="role">{role}</p>
      {#if laugh}<p class="guess">{t('laughRole')}</p>{:else if rest.length}<p class="guess">{t(head ? 'giveClues' : 'guess', { names: rest.join(', ') })}</p>{/if}
    {:else}
      <h1 class="display big">{game.o.teams[game.team]}</h1>
      {#if laugh}<p class="guess">{t('laughRole')}</p>{/if}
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
 {#if !hat && !laugh}<div class="bar"><div class="fill" style="width: {Math.max(0, Math.min(100, (game.scores[i] / game.o.targetScore) * 100))}%; background: {TEAM_COLORS[i]}"></div></div>{/if}
      </div>
    {/each}
  </section>
  </div>

  <button type="button" class="btn huge wide go start" onclick={onStart}><Icon name="play" />{t('go')}</button>
</main>

<style>
  .stage { display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--surface); }
  .hat-ico { flex: none; width: 44px; height: 44px; display: grid; place-items: center; background: var(--red); color: var(--ink); border: var(--bw) solid var(--line); border-radius: 12px; }
  .col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .sname { font-size: 18px; }
  .srule { font-size: 14px; font-weight: 700; color: var(--muted); }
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
