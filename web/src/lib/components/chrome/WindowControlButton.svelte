<script lang="ts">
  import type { Snippet } from 'svelte'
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

<button
  type="button"
  class={cn('win-control', variant === 'close' && 'win-control--close')}
  aria-label={label}
  title={label}
  {onclick}
>
  {@render children?.()}
</button>
