<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { t } from '../lib/i18n'
  import { sfx } from '../lib/sound'

  let { count, min, onAdd, onRandom, onStart, onQuit }: {
    count: number
    min: number
    onAdd: (word: string) => boolean // false: already in the hat
    onRandom: (n: number) => void
    onStart: () => void
    onQuit: () => void
  } = $props()

  let draft = $state('')
  let note = $state<'ok' | 'dup' | null>(null)
  let n = $state(0) // re-runs the note's pop
  let field: HTMLInputElement

  function add(e: SubmitEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    const ok = onAdd(draft)
    note = ok ? 'ok' : 'dup'
    n++
    if (ok) { draft = ''; sfx.correct() } else sfx.miss()
    field.focus() // keep the phone keyboard up for the next word
  }
</script>

<main class="screen fixed">
  <header class="row">
    <button type="button" class="btn icon" aria-label={t('quit')} onclick={onQuit}><Icon name="close" stroke={3} /></button>
    <h1 class="h1 grow ellipsis">{t('fillTitle')}</h1>
  </header>

  <div class="scroll">
    <section class="box hatbox pop">
      <span class="hat-ico"><Icon name="hat" size={40} stroke={2.4} /></span>
      {#key count}<span class="display num bump">{count}</span>{/key}
      <span class="label ink">{t('inHat')}</span>
    </section>
    <p class="muted hint">{t('fillHint')}</p>

    <form class="add" onsubmit={add}>
      <input bind:this={field} bind:value={draft} placeholder={t('addWord')} maxlength="30" autocomplete="off" enterkeyhint="done" aria-label={t('addWord')} />
      <button type="submit" class="btn icon" data-quiet aria-label={t('addWord')} disabled={!draft.trim()}><Icon name="plus" size={20} stroke={3} /></button>
    </form>
    {#if note}
      {#key n}<p class="note pop" class:dup={note === 'dup'}><Icon name={note === 'ok' ? 'check' : 'close'} size={16} stroke={3} />{note === 'ok' ? t('wordAdded') : t('dupWord')}</p>{/key}
    {/if}

    <button type="button" class="btn wide" onclick={() => onRandom(5)}><Icon name="dice" size={20} />{t('addRandom', { n: 5 })}</button>
  </div>

  <footer class="foot">
    {#if count < min}<p class="need">{t('needWords', { n: min })}</p>{/if}
    <button type="button" class="btn huge wide go" disabled={count < min} onclick={onStart}>{t('start')}<Icon name="arrow" size={24} stroke={3} /></button>
  </footer>
</main>

<style>
  .hatbox {
    display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 22px 16px 18px;
    background: var(--red); color: var(--ink); box-shadow: 6px 6px 0 var(--line);
  }
  .ink { color: var(--ink); }
  .hat-ico { display: grid; animation: float 2.4s ease-in-out infinite; }
  .num { font-size: 56px; line-height: 1; }
  .hint { font-size: 14px; font-weight: 700; }
  .add { display: flex; gap: 10px; }
  input {
    flex: 1; min-width: 0; height: 52px; padding: 0 14px;
    background: var(--surface); color: var(--text); border: var(--bw) solid var(--line); border-radius: 12px;
    font-size: 18px; font-weight: 800; /* 16px+ stops iOS zooming into the field */
  }
  input:focus { outline: none; box-shadow: 3px 3px 0 var(--line); }
  .add .btn { width: 52px; height: 52px; flex: none; }
  .note { display: inline-flex; align-self: flex-start; align-items: center; gap: 6px; margin-top: -6px; padding: 4px 10px; background: var(--green); color: var(--ink); border: 2px solid var(--line); border-radius: 8px; font-size: 13px; font-weight: 800; }
  .note.dup { background: var(--yellow); }
  .foot { display: flex; flex-direction: column; gap: 10px; }
  .need { text-align: center; font-size: 13px; font-weight: 800; color: var(--muted); }
</style>
