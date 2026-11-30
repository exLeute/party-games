<script lang="ts">
  import Icon from './Icon.svelte'
  let {
    label, value = $bindable(0), min, max, step = 1, unit = '',
  }: { label: string; value?: number; min: number; max: number; step?: number; unit?: string } = $props()
  const set = (v: number) => (value = Math.min(max, Math.max(min, v)))
</script>

<div class="row between stepper">
  <span class="grow">{label}</span>
  <div class="row ctrl">
    <button type="button" class="btn icon" aria-label="{label} −{step}" disabled={value <= min} onclick={() => set(value - step)}>
      <Icon name="minus" size={20} stroke={3} />
    </button>
    {#key value}<output class="display bump">{value}{unit}</output>{/key}
    <button type="button" class="btn icon" aria-label="{label} +{step}" disabled={value >= max} onclick={() => set(value + step)}>
      <Icon name="plus" size={20} stroke={3} />
    </button>
  </div>
</div>

<style>
  .stepper { font-size: 15px; font-weight: 800; min-height: 52px; }
  .ctrl { gap: 10px; flex: none; }
  output { min-width: 58px; text-align: center; font-size: 17px; }
</style>
