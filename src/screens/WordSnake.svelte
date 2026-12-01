<script lang="ts">
  import { onDestroy } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import LevelPicker from '../components/LevelPicker.svelte'
  import Modal from '../components/Modal.svelte'
  import { t } from '../lib/i18n'
  import { buildSnake, byLevel, type Cell, type Level, type Snake } from '../lib/puzzles'
  import { buzz, sfx } from '../lib/sound'
  import { load, save, settings } from '../lib/store.svelte'
  import { CLUES } from '../words'

  let { onBack }: { onBack: () => void } = $props()

  const lang = settings.lang
  let level = $state(load<Level | 'roulette'>('snake-level', 'easy'))
  const build = () => buildSnake(byLevel(CLUES[lang], level))

  // The puzzle and progress survive the phone killing the app.
  type Saved = { lang: string; s: Snake; found: number[]; hints: number[]; ci: number }
  const saved = load<Saved | null>('snake', null)
  const resume = saved?.lang === lang && saved.s?.words?.length > 0
  let s = $state<Snake>(resume ? saved!.s : build())
  let found = $state<number[]>(resume ? saved!.found : [])
  let hints = $state<number[]>(resume ? saved!.hints : s.words.map(() => 0))
  let ci = $state(resume ? saved!.ci : 0) // clue on screen
  let sel = $state<Cell[]>([])
  let bad = $state(false)
  let pop = $state(-1) // word just found, for its wave
  let msg = $state('')
  let help = $state(false)
  let timers: ReturnType<typeof setTimeout>[] = []
  onDestroy(() => timers.forEach(clearTimeout))
  const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))

  $effect(() => save('snake', { lang, s, found, hints, ci }))

  const owner = $derived(new Map(s.words.flatMap((w, i) => w.path.map(([r, c]) => [`${r},${c}` as string, i] as const))))
  const done = $derived(found.length === s.words.length)
  const cur = $derived(s.words[ci])
  const picked = $derived(new Set(sel.map(([r, c]) => `${r},${c}`)))
  const shown = $derived(new Set(cur.path.slice(0, hints[ci]).map(([r, c]) => `${r},${c}`)))
  const longest = $derived(Math.max(0, ...s.words.filter((_, i) => !found.includes(i)).map((w) => w.path.length)))

  function step(d: number) {
    const n = s.words.length
    for (let k = 1; k <= n; k++) {
      const i = (((ci + d * k) % n) + n) % n
      if (!found.includes(i)) return (ci = i)
    }
  }
  function toast(m: string) {
    msg = m
    later(1400, () => msg === m && (msg = ''))
  }

  /** Checks the traced letters: a hit locks the word, a miss flashes red. `final` = the finger was lifted after a swipe. */
  function judge(final: boolean) {
    if (sel.length < 2) return
    const word = sel.map(([r, c]) => s.grid[r][c]).join('')
    // shortcut: only the planned cells count, so the same word traced through other letters is refused; fine while grids are small.
    const i = s.words.findIndex((w, i) => !found.includes(i) && w.path.length === sel.length && w.path.every(([r, c]) => picked.has(`${r},${c}`)) && w.w === word)
    if (i >= 0) {
      found.push(i)
      sel = []
      pop = i
      later(900, () => pop === i && (pop = -1))
      if (done) sfx.win()
      else {
        sfx.correct(found.length)
        if (i === ci) step(1)
      }
      return
    }
    if (final || sel.length >= longest) {
      if (s.words.some((w, i) => !found.includes(i) && w.w === word)) toast(t('otherPath'))
      // A light nudge, not a punishment: the traced letters flash red, wiggle once and clear quickly.
      bad = true
      sfx.miss()
      buzz(12)
      const gone = sel
      later(260, () => sel === gone && ((sel = []), (bad = false))) // a new trace started meanwhile stays
    }
  }

  // Swipe through letters, or tap them one by one.
  let dragging = false
  let moved = false
  const cellAt = (x: number, y: number): Cell | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]')
    if (!el) return null
    const [r, c] = el.dataset.cell!.split(',').map(Number)
    return owner.has(`${r},${c}`) && !found.includes(owner.get(`${r},${c}`)!) ? [r, c] : null
  }
  const near = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1
  const same = (a: Cell | undefined, b: Cell) => !!a && a[0] === b[0] && a[1] === b[1]
  function down(e: PointerEvent) {
    const cell = cellAt(e.clientX, e.clientY)
    if (!cell || done) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    bad = false
    const last = sel.at(-1)
    if (same(last, cell)) sel = sel.slice(0, -1)
    else if (last && near(last, cell) && !picked.has(`${cell[0]},${cell[1]}`)) sel = [...sel, cell]
    else sel = [cell]
    dragging = true
    moved = false
  }
  function move(e: PointerEvent) {
    if (!dragging) return
    const cell = cellAt(e.clientX, e.clientY)
    const last = sel.at(-1)
    if (!cell || !last || same(last, cell)) return
    if (same(sel.at(-2), cell)) sel = sel.slice(0, -1)
    else if (near(last, cell) && !picked.has(`${cell[0]},${cell[1]}`)) sel = [...sel, cell]
    else return
    moved = true
    sfx.tap()
  }
  function up() {
    if (!dragging) return
    dragging = false
    judge(moved)
  }

  function hint() {
    if (done) return
    hints[ci] = Math.min(hints[ci] + 1, cur.path.length - 1)
    sfx.tap()
  }
  function fresh() {
    s = build()
    found = []
    hints = s.words.map(() => 0)
    ci = 0
    sel = []
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('back')} onclick={onBack}><Icon name="back" /></button>
    <h1 class="h1 title grow ellipsis">{t('snake')}</h1>
    <button type="button" class="btn yellow hint" aria-label={t('hint')} disabled={done} onclick={hint}><Icon name="bulb" size={18} /><span class="hint-text">{t('hint')}</span></button>
  </header>

  <div class="row chips">
    {#key found.length}<span class="tag chipish" class:bump={found.length > 0}>{t('wordsOf', { n: found.length, total: s.words.length })}</span>{/key}
    <LevelPicker {level} onPick={(l) => { level = l; save('snake-level', l); fresh() }} />
    <button type="button" class="tag chipish sq" aria-label={t('howTo')} onclick={() => (help = true)}><Icon name="help" size={18} /></button>
  </div>

  <div class="wrap">
    <div
      class="grid"
      style="--rows: {s.rows}; --cols: {s.cols}"
      role="application"
      aria-label={t('snake')}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
    >
      {#each s.grid as row, r (r)}
        {#each row as ch, c (c)}
          {@const k = `${r},${c}`}
          {@const w = owner.get(k)!}
          <span
            class="cell"
            data-cell={k}
            class:found={found.includes(w)}
            class:hop={pop === w}
            class:picked={picked.has(k)}
            class:miss={bad && picked.has(k)}
            class:shown={!done && shown.has(k) && !picked.has(k)}
            class:done
            style="--d: {done ? (r + c) * 40 : s.words[w].path.findIndex((p) => p[0] === r && p[1] === c) * 55}ms"
          >{ch}</span>
        {/each}
      {/each}
      {#if sel.length > 1}
        <svg class="trail" viewBox="0 0 {s.cols} {s.rows}" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={sel.map(([r, c]) => `${c + 0.5},${r + 0.5}`).join(' ')} />
        </svg>
      {/if}
    </div>
    {#if msg}<div class="toast pop" role="status">{msg}</div>{/if}
  </div>

  {#if done}
    <section class="box result pop">
      <span class="display big">{t('solved')}</span>
      <button type="button" class="btn huge wide yellow" onclick={fresh}>{t('newPuzzle')}<Icon name="arrow" stroke={3} /></button>
    </section>
  {:else}
    <div class="clue">
      <button type="button" class="btn icon small" aria-label={t('back')} onclick={() => step(-1)}><Icon name="prev" size={20} stroke={2.8} /></button>
      {#key ci}
        <div class="grow text pop">
          <span class="label">{t('letters', { n: cur.path.length })}{sel.length ? ` · ${sel.map(([r, c]) => s.grid[r][c]).join('').toUpperCase()}` : ''}</span>
          <span class="q">{cur.clue}</span>
        </div>
      {/key}
      <button type="button" class="btn icon small" aria-label={t('next')} onclick={() => step(1)}><Icon name="next" size={20} stroke={2.8} /></button>
    </div>
  {/if}
</main>

{#if help}
  <Modal title={t('howTo')} hint={t('snakeHow')}>
    <button type="button" class="btn big wide go" onclick={() => (help = false)}>{t('okay')}</button>
  </Modal>
{/if}

<style>
  /* Narrow phones: the bulb alone, so the title is not cut off. */
  @media (max-width: 359px) { .hint-text { display: none; } }
  .title { font-size: clamp(17px, 5.4vw, 24px); }
  .hint { padding: 0 12px; gap: 6px; font-size: 13px; box-shadow: 3px 3px 0 var(--line); }
  .chips { gap: 8px; }
  .chipish { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 10px; font-size: 13px; }
  .chips .chipish:first-child { margin-right: auto; }
  .sq { width: 34px; padding: 0; justify-content: center; font-family: inherit; cursor: pointer; }
  .wrap { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; container-type: size; }
  .grid {
    --g: clamp(4px, 1.5cqw, 7px);
    --cell: min(calc((100cqw - 8px - (var(--cols) - 1) * var(--g)) / var(--cols)), calc((100cqh - 8px - (var(--rows) - 1) * var(--g)) / var(--rows)), 64px);
    position: relative; display: grid; grid-template-columns: repeat(var(--cols), var(--cell)); grid-auto-rows: var(--cell); gap: var(--g);
    touch-action: none; /* the finger traces words instead of scrolling */
  }
  .cell {
    display: grid; place-items: center;
    background: var(--surface); color: var(--text);
    border: var(--bw) solid var(--line); border-radius: calc(var(--cell) * .22); box-shadow: 3px 3px 0 var(--line);
    font-family: var(--display); font-weight: 800; font-size: calc(var(--cell) * .48); text-transform: uppercase;
    transition: background-color .12s, transform .12s var(--bounce), box-shadow .12s, opacity .3s;
  }
  .picked { background: var(--yellow); color: var(--ink); transform: translate(2px, 2px) scale(.94); box-shadow: 1px 1px 0 var(--line); }
  .shown { border-style: dashed; border-color: var(--orange); color: var(--red-text); }
  .found { background: var(--green); color: var(--ink); box-shadow: none; opacity: .45; transform: scale(.9); }
  .hop { animation: hop .5s var(--bounce) var(--d) both; }
  @keyframes hop { 0% { opacity: 1; transform: none; } 40% { opacity: 1; transform: translateY(-30%) scale(1.15) rotate(-6deg); } 100% { opacity: .45; transform: scale(.9); } }
  .done { animation: glow .5s var(--d) both; }
  @keyframes glow { 40% { opacity: 1; transform: scale(1.12); background: var(--yellow); } 100% { opacity: 1; transform: none; background: var(--green); } }
  .trail { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .trail polyline { fill: none; stroke: var(--orange); stroke-width: .16; stroke-linecap: round; stroke-linejoin: round; opacity: .65; }
  .picked.miss { background: var(--red); animation: miss .24s ease-out; }
  @keyframes miss { 30% { translate: -3px 0; } 70% { translate: 3px 0; } }
  .toast {
    position: absolute; top: 4px; left: 50%; translate: -50% 0; z-index: 5;
    padding: 10px 16px; background: var(--ink); color: #fff;
    border-radius: var(--r-sm); font-size: 15px; font-weight: 800; white-space: nowrap;
  }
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
