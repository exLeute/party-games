<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { roundPoints, wordPoints, type GameState, type Played, type Word } from '../lib/game'
  import { t } from '../lib/i18n'
  import { TEAM_COLORS } from '../lib/ui'

  let {
    game, played: initial, last, onNext,
  }: {
    game: GameState
    played: Played[]
    last: { word: Word; guessed: boolean } | null
    onNext: (played: Played[], lastTeam: number | null) => void
  } = $props()

  let played = $state(initial.map((p) => ({ ...p })))
  let lastTeam = $state<number | null>(last?.guessed ? game.team : null)
  const pts = $derived(roundPoints(played, game.o) + (last && lastTeam === game.team ? wordPoints(last.word, game.o) : 0))
  const value = (p: Played) => (p.got ? `+${wordPoints(p.word, game.o)}` : game.o.skipPenalty ? '−1' : '0')
</script>

<main class="screen fixed">
  <header class="head pop">
    <span class="label">{t('review')}</span>
    <div class="row between">
      <h1 class="h1 grow ellipsis">{game.o.teams[game.team]}</h1>
      {#key pts}<span class="pts display bump" class:neg={pts < 0}>{pts > 0 ? '+' : ''}{pts}</span>{/key}
    </div>
    {#if played.length}<p class="muted small">{t('tapToFix')}</p>{/if}
  </header>

  <div class="scroll">
    {#if !played.length}<p class="muted">{t('noWords')}</p>{/if}
    {#each played as p, i (i)}
      <button type="button" class="box item rise" class:got={p.got} style="--i: {Math.min(i, 10)}" aria-pressed={p.got} onclick={() => (p.got = !p.got)}>
        <span class="mark">{#key p.got}<span class="pop" style="display: grid"><Icon name={p.got ? 'check' : 'close'} size={18} stroke={3.4} /></span>{/key}</span>
        <span class="grow w">{p.word.w}</span>
        <span class="display val">{value(p)}</span>
      </button>
    {/each}

    {#if last}
      <section class="box lastbox rise" style="--i: {Math.min(played.length, 10)}">
        <span class="label ink">{t('lastWordFor')}</span>
        <span class="display lw">{last.word.w}</span>
        <div class="chips">
          {#each game.o.teams as name, i (i)}
            <button type="button" class="chip" aria-pressed={lastTeam === i} onclick={() => (lastTeam = i)}>
              <span class="dot" style="background: {TEAM_COLORS[i]}"></span>{name}
            </button>
          {/each}
          <button type="button" class="chip" aria-pressed={lastTeam === null} onclick={() => (lastTeam = null)}>{t('nobody')}</button>
        </div>
      </section>
    {/if}
  </div>

  <button type="button" class="btn huge wide go" onclick={() => onNext($state.snapshot(played), lastTeam)}>{t('next')}<Icon name="arrow" size={24} stroke={3} /></button>
</main>

<style>
  .head { display: flex; flex-direction: column; gap: 6px; }
  .small { font-size: 13px; }
  .pts {
    flex: none; padding: 6px 12px; border: var(--bw) solid var(--line); border-radius: 12px;
    background: var(--green); color: var(--ink); font-size: 22px;
  }
  .pts.neg { background: var(--red); }
  .item {
    display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 8px 14px;
    text-align: left; box-shadow: 3px 3px 0 var(--line); font-size: 16px; font-weight: 800;
    transition: transform .1s, box-shadow .1s, background-color .15s;
  }
  .item:active { transform: translate(3px, 3px); box-shadow: 0 0 0 var(--line); }
  .item:not(.got) .w { text-decoration: line-through; text-decoration-thickness: 2px; color: var(--muted); }
  .w { overflow-wrap: anywhere; }
  .mark {
    flex: none; width: 30px; height: 30px; display: grid; place-items: center;
    border: var(--bw) solid var(--ink); border-radius: 8px; background: var(--red); color: var(--ink);
  }
  .got .mark { background: var(--green); }
  .val { flex: none; font-size: 15px; }
  .lastbox { padding: 16px; display: flex; flex-direction: column; gap: 10px; background: var(--pink); color: var(--ink); }
  .ink { color: var(--ink); }
  .lw { font-size: 22px; overflow-wrap: anywhere; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
  .dot { flex: none; width: 12px; height: 12px; border: 2px solid var(--line); border-radius: 4px; }
</style>
