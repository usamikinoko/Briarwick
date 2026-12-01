<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tooltip } from '$lib/components/ui/tooltip'
  import { cn } from '$lib/utils/cn'

  let {
    label,
    variant = 'default',
    onclick,
    children
  }: {
    label: string
    variant?: 'default' | 'close'
    onclick: () => void
    children?: Snippet
  } = $props()
</script>

<!-- 标题栏里没有上方空间，气泡固定朝下 -->
<button
  type="button"
  class={cn('win-control', variant === 'close' && 'win-control--close')}
  aria-label={label}
  use:tooltip={{ label, placement: 'bottom' }}
  {onclick}
>
  {@render children?.()}
</button>
