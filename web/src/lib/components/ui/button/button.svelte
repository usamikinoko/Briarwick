<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { cn } from '$lib/utils/cn'
  import { buttonVariants, type ButtonSize, type ButtonVariant } from './variants'

  let {
    class: className,
    variant = 'ghost',
    size = 'sm',
    type = 'button',
    children,
    ...rest
  }: HTMLButtonAttributes & {
    variant?: ButtonVariant
    size?: ButtonSize
    children?: Snippet
  } = $props()
</script>

<button {type} class={cn(buttonVariants({ variant, size }), className)} {...rest}>
  {@render children?.()}
</button>
