<script lang="ts">
  import { cn } from '$lib/utils/cn'

  let {
    checked,
    label,
    onchange
  }: { checked: boolean; label: string; onchange: (next: boolean) => void } = $props()
</script>

<!-- 开关比复选框更贴近「开/关」这层语义，点击整块都能切 -->
<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={label}
  class={cn(
    'relative h-[18px] w-[32px] shrink-0 rounded-full outline-none transition-colors',
    'focus-visible:ring-2 focus-visible:ring-ring/50',
    checked ? 'bg-primary' : 'bg-foreground/20'
  )}
  onclick={() => onchange(!checked)}
>
  <span
    class={cn(
      'absolute top-[2px] size-[14px] rounded-full bg-white shadow-sm transition-[left] duration-150 ease-out',
      checked ? 'left-[16px]' : 'left-[2px]'
    )}
  ></span>
</button>
