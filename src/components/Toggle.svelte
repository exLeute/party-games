<script lang="ts">
  let { label, hint = '', checked = $bindable(false) }: { label: string; hint?: string; checked?: boolean } = $props()
</script>

<button type="button" class="toggle" role="switch" aria-checked={checked} onclick={() => (checked = !checked)}>
  <span class="text grow">
    <span>{label}</span>
    {#if hint}<span class="hint">{hint}</span>{/if}
  </span>
  <span class="track" class:on={checked}><span class="knob"></span></span>
</button>

<style>
  .toggle {
    display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 6px 0;
    background: none; border: none; text-align: left; font-size: 15px; font-weight: 800;
  }
  .text { display: flex; flex-direction: column; gap: 2px; }
  .hint { font-size: 13px; font-weight: 600; color: var(--muted); }
  .track {
    flex: none; position: relative; width: 56px; height: 32px;
    border: var(--bw) solid var(--line); border-radius: 99px; background: var(--surface);
    transition: background-color .15s;
  }
  .track.on { background: var(--green); }
  .knob {
    position: absolute; top: 3px; left: 3px; width: 21px; height: 21px;
    border: var(--bw) solid var(--ink); border-radius: 50%; background: var(--paper);
    transition: transform .28s var(--bounce);
  }
  .on .knob { transform: translateX(24px); }
  .toggle:active .knob { width: 26px; }
  .toggle:active .on .knob { transform: translateX(19px); }
</style>
