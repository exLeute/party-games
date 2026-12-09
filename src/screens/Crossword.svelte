<script lang="ts">
  import { onDestroy } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import Keyboard from '../components/Keyboard.svelte'
  import LevelPicker from '../components/LevelPicker.svelte'
  import Modal from '../components/Modal.svelte'
  import { t } from '../lib/i18n'
  import { buildCrossword, buildMini, byLevel, cellsOf, type Level, type Placed, type Puzzle } from '../lib/puzzles'
  import { sfx } from '../lib/sound'
  import { load, save, settings } from '../lib/store.svelte'
  import { CLUES, MINI } from '../words'

  // mini: a small, tightly packed grid of short words in a different shape every game.
  let { onBack, mini = false }: { onBack: () => void; mini?: boolean } = $props()
  const key = mini ? 'mini' : 'cross'

  const lang = settings.lang
  const blank = (p: Puzzle) => p.grid.map((row) => row.map(() => ''))

  // The puzzle and what is typed survive the phone killing the app.
  const saved = load<{ lang: string; p: Puzzle; fill: string[][] } | null>(key, null)
  const resume = saved?.lang === lang && saved.p?.words?.length > 0
  let level = $state(load<Level | 'roulette'>('cross-level', 'easy'))
  // The last games' answers sit out for a while, so a new puzzle doesn't bring back the same words.
  const RECENT = mini ? 160 : 120
  function build() {
    const recent = load<string[]>(`recent-${key}-${lang}`, [])
    const avoid = new Set(recent)
    let out: Puzzle
    if (mini) out = buildMini(MINI[lang], { avoid })
    else {
      const all = byLevel(CLUES[lang], level)
      const fresh = all.filter((c) => !avoid.has(c.w))
      out = buildCrossword(fresh.length >= 40 ? fresh : all)
    }
    save(`recent-${key}-${lang}`, [...out.words.map((w) => w.w), ...recent].slice(0, RECENT))
    return out
  }
  let p = $state<Puzzle>(resume ? saved!.p : build())
  let fill = $state<string[][]>(resume ? saved!.fill : blank(p))
  let sel = $state({ r: p.words[0].r, c: p.words[0].c })
  let down = $state(p.words[0].down)
  let help = $state(false)

  $effect(() => save(key, { lang, p, fill }))

  const wordAt = (r: number, c: number, d: boolean) =>
    p.words.find((w) => w.down === d && (d ? w.c === c && r >= w.r && r < w.r + w.w.length : w.r === r && c >= w.c && c < w.c + w.w.length))
  const cur = $derived((wordAt(sel.r, sel.c, down) ?? wordAt(sel.r, sel.c, !down))!)
  const inCur = $derived(new Set(cellsOf(cur).map(([r, c]) => `${r},${c}`)))
  const nums = $derived(new Map(p.words.map((w) => [`${w.r},${w.c}`, w.n])))
  const right = (w: Placed) => cellsOf(w).every(([r, c]) => fill[r][c] === p.grid[r][c])
  const solvedN = $derived(p.words.filter(right).length)
  const solved = $derived(solvedN === p.words.length)

  const solvedCells = $derived(new Set(p.words.filter(right).flatMap((w) => cellsOf(w).map(([r, c]) => `${r},${c}`))))
  // Cells of the word just completed, with each one's delay, so the word jumps as a wave.
  let pop = $state(new Map<string, number>())
  let popTimer: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(popTimer))
  function celebrate(ws: Placed[]) {
    pop = new Map(ws.flatMap((w) => cellsOf(w).map(([r, c], k) => [`${r},${c}`, k * 55] as const)))
    clearTimeout(popTimer)
    popTimer = setTimeout(() => (pop = new Map()), 1200)
    if (solved) sfx.win()
    else sfx.correct(solvedN)
  }

  // Resume on the first word still to solve.
  if (resume) queueMicrotask(() => (right(cur) ? step(1) : go(cur)))

  function tap(r: number, c: number) {
    if (sel.r === r && sel.c === c) {
      if (wordAt(r, c, !down)) down = !down
    } else {
      sel = { r, c }
      if (!wordAt(r, c, down)) down = !down
    }
  }
  // A solved word is known to be right, so its cells are locked: typing and deleting skip over them.
  const locked = (r: number, c: number) => solvedCells.has(`${r},${c}`)
  const here = (cells: (readonly [number, number])[]) => cells.findIndex(([r, c]) => r === sel.r && c === sel.c)
  function go(w: Placed) {
    const cells = cellsOf(w).filter(([r, c]) => !locked(r, c))
    const [r, c] = cells.find(([r, c]) => !fill[r][c]) ?? cells[0] ?? cellsOf(w)[0]
    sel = { r, c }
    down = w.down
  }
  /** Next (or previous) word that is not solved yet. */
  function step(d: number) {
    const n = p.words.length
    const i = p.words.indexOf(cur)
    for (let k = 1; k <= n; k++) {
      const w = p.words[(((i + d * k) % n) + n) % n]
      if (!right(w)) return go(w)
    }
  }
  function set(r: number, c: number, ch: string) {
    const through = [wordAt(r, c, false), wordAt(r, c, true)].filter((w) => !!w)
    const was = through.map(right)
    fill[r][c] = ch
    const done = through.filter((w, i) => !was[i] && right(w))
    if (done.length) celebrate(done)
  }
  /** Types a letter (or, for a hint, the right one) into the first open cell from the cursor. */
  function type(k: string | null) {
    if (solved) return
    const cells = cellsOf(cur)
    let i = Math.max(here(cells), 0)
    while (i < cells.length && locked(...cells[i])) i++
    if (i >= cells.length) {
      step(1)
      if (!right(cur)) type(k)
      return
    }
    const w = cur
    const [r, c] = cells[i]
    set(r, c, k ?? p.grid[r][c]!)
    if (right(w)) return step(1) // finished: on to the next unsolved word
    const nx = cells.slice(i + 1).find(([r, c]) => !locked(r, c))
    sel = nx ? { r: nx[0], c: nx[1] } : { r, c }
  }
  function del() {
    if (solved) return
    if (!locked(sel.r, sel.c) && fill[sel.r][sel.c]) return set(sel.r, sel.c, '')
    const cells = cellsOf(cur)
    for (let j = here(cells) - 1; j >= 0; j--)
      if (!locked(...cells[j])) {
        sel = { r: cells[j][0], c: cells[j][1] }
        return set(sel.r, sel.c, '')
      }
  }
  function hint() {
    type(null)
    if (!pop.size) sfx.tap()
  }
  function fresh() {
    p = build()
    fill = blank(p)
    go(p.words[0])
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 title grow ellipsis">{t(mini ? 'mini' : 'cross')}</h1>
    <button type="button" class="btn icon" aria-label={t('howTo')} onclick={() => (help = true)}><Icon name="help" /></button>
  </header>

  <div class="row chips">
    {#key solvedN}<span class="tag chipish grow" class:bump={solvedN > 0}>{t('wordsOf', { n: solvedN, total: p.words.length })}</span>{/key}
    {#if !mini}<LevelPicker {level} onPick={(l) => { level = l; save('cross-level', l); fresh() }} />{/if}
    <!-- Flat on purpose: the hint is a small helper, How to play is the header button. -->
    <button type="button" class="tag chipish sq bulb" aria-label={t('hint')} disabled={solved} onclick={hint}><Icon name="bulb" size={18} /></button>
  </div>

  <div class="wrap">
    <div class="grid" class:tight={mini} style="--rows: {p.rows}; --cols: {p.cols}">
      {#each p.grid as row, r (r)}
        {#each row as ch, c (c)}
          {#if ch === null}
            <span class="cell block"></span>
          {:else}
            {@const k = `${r},${c}`}
            <button
              type="button"
              class="cell"
              class:word={!solved && inCur.has(k)}
              class:cursor={!solved && sel.r === r && sel.c === c}
              class:ok={solvedCells.has(k)}
              class:hop={pop.has(k)}
              class:done={solved}
              style="--d: {solved ? (r + c) * 40 : (pop.get(k) ?? 0)}ms"
              aria-label={nums.has(k) ? String(nums.get(k)) : undefined}
              onclick={() => tap(r, c)}
            >
              {#if nums.has(k)}<span class="num">{nums.get(k)}</span>{/if}
              {#key fill[r][c]}<span class:bump={!!fill[r][c]}>{fill[r][c]}</span>{/key}
            </button>
          {/if}
        {/each}
      {/each}
    </div>
  </div>

  {#if solved}
    <section class="box result pop">
      <span class="display big">{t('solved')}</span>
      <button type="button" class="btn huge wide yellow" onclick={fresh}>{t('newPuzzle')}<Icon name="arrow" stroke={3} /></button>
    </section>
  {:else}
    <div class="clue">
      <button type="button" class="btn icon small" aria-label={t('back')} onclick={() => step(-1)}><Icon name="prev" size={20} stroke={2.8} /></button>
      {#key cur}
        <div class="grow text pop">
          <span class="label">{cur.n} {t(cur.down ? 'down' : 'across')} · {[...cur.w].length}</span>
          <span class="q">{cur.clue}</span>
        </div>
      {/key}
      <button type="button" class="btn icon small" aria-label={t('next')} onclick={() => step(1)}><Icon name="next" size={20} stroke={2.8} /></button>
    </div>
    <Keyboard {lang} onKey={type} onDelete={del} />
  {/if}
</main>

{#if help}
  <Modal title={t('howTo')} hint={t('crossHow')} back={() => (help = false)}>
    <button type="button" class="btn big wide go" onclick={() => (help = false)}>{t('okay')}</button>
  </Modal>
{/if}

<style>
  .title { font-size: clamp(17px, 5.4vw, 24px); }
  .bulb { background: var(--yellow); color: var(--ink); }
  .bulb:disabled { opacity: .45; }
  .bulb:active:not(:disabled) { transform: scale(.92); }
  .chipish { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 10px; font-size: 13px; }
  .chips { gap: 8px; }
  .chips .grow { flex: 0 1 auto; margin-right: auto; }
  button.chipish { font-family: inherit; cursor: pointer; transition: transform .1s; }
  button.chipish:active { transform: scale(.94); }
  button.chipish:disabled { opacity: .45; }
  .sq { width: 34px; padding: 0; justify-content: center; }
  .wrap { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; container-type: size; }
  /* Square cells, as large as the space allows. */
  /* Letter tiles floating on the page, like Five Letters: no board behind them. */
  .grid {
    --g: clamp(2px, 1cqw, 4px);
    --cell: min(calc((100cqw - 8px - (var(--cols) - 1) * var(--g)) / var(--cols)), calc((100cqh - 8px - (var(--rows) - 1) * var(--g)) / var(--rows)), 50px);
    display: grid; grid-template-columns: repeat(var(--cols), var(--cell)); grid-auto-rows: var(--cell); gap: var(--g);
  }
  .cell {
    position: relative; display: grid; place-items: center; padding: 0;
    background: var(--surface); color: var(--text);
    border: 2px solid var(--line); border-radius: calc(var(--cell) * .2);
    font-family: var(--display); font-weight: 800; font-size: calc(var(--cell) * .5); text-transform: uppercase;
    transition: background-color .15s, transform .15s var(--bounce);
  }
  .block { visibility: hidden; }
  /* Mini: cells joined into one solid board like a printed crossword, with one hard shadow under the staircase shape. */
  .tight { --g: 0px; --cell: min(calc((100cqw - 12px) / var(--cols)), calc((100cqh - 12px) / var(--rows)), 68px); filter: drop-shadow(5px 5px 0 var(--line)); }
  .tight .cell { margin: calc(var(--bw) / -2); border-width: var(--bw); border-radius: 0; font-size: calc(var(--cell) * .46); }
  .tight .cursor { transform: none; box-shadow: inset 0 0 0 3px var(--line); }
  .ok { background: var(--green); color: var(--ink); }
  .word { background: var(--hl); color: var(--ink); }
  .cursor { background: var(--orange); color: var(--ink); transform: scale(1.06); z-index: 1; }
  /* A finished word jumps as a wave and each tile sends out a ring. */
  .hop { z-index: 2; animation: hop .45s var(--bounce) var(--d) both; }
  .hop::after {
    content: ''; position: absolute; inset: -2px; border: 3px solid var(--green); border-radius: inherit;
    animation: ring .6s ease-out var(--d) both; pointer-events: none;
  }
  @keyframes hop { 0% { transform: none; } 40% { transform: translateY(-35%) scale(1.15) rotate(-6deg); background: var(--yellow); } 100% { transform: none; } }
  @keyframes ring { from { transform: scale(1); opacity: 1; } to { transform: scale(1.8); opacity: 0; } }
  .done { animation: glow .5s var(--d) both; }
  @keyframes glow { 0% { background: var(--surface); } 40% { background: var(--yellow); transform: scale(1.12); } 100% { background: var(--green); color: var(--ink); } }
  .num { position: absolute; top: 1px; left: 3px; font-family: var(--body); font-size: clamp(8px, calc(var(--cell) * .26), 11px); font-weight: 800; line-height: 1; }
  .clue {
    display: flex; align-items: center; gap: 10px; min-height: 66px; padding: 8px 10px;
    background: var(--yellow); color: var(--ink);
    border: var(--bw) solid var(--line); border-radius: var(--r); box-shadow: 5px 5px 0 var(--line);
  }
  .small { width: 40px; min-width: 40px; min-height: 40px; height: 40px; box-shadow: 2px 2px 0 var(--line); }
  .text { display: flex; flex-direction: column; gap: 2px; }
  .text .label { color: var(--ink); }
  .q { font-size: 16px; font-weight: 800; line-height: 1.25; }
  .result { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px; background: var(--green); color: var(--ink); }
  .big { font-size: clamp(24px, 8vw, 32px); text-transform: uppercase; }
</style>
