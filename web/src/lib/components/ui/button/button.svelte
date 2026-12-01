<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { tooltip as tip, type TooltipOptions } from '$lib/components/ui/tooltip'
  import { cn } from '$lib/utils/cn'
  import { buttonVariants, type ButtonSize, type ButtonVariant } from './variants'

  let {
    class: className,
    variant = 'ghost',
    size = 'sm',
    type = 'button',
    tooltip,
    children,
    ...rest
  }: HTMLButtonAttributes & {
    variant?: ButtonVariant
    size?: ButtonSize
    /** 悬浮气泡文案；按钮自带提示，调用处不必再包一层节点。 */
    tooltip?: string | TooltipOptions
    children?: Snippet
  } = $props()

  /** 只有图标的按钮没有可读名称，气泡文案正好可以充当它。 */
  const label = $derived(
    rest['aria-label'] ?? (typeof tooltip === 'string' ? tooltip : tooltip?.label)
  )
</script>

<button {type} class={cn(buttonVariants({ variant, size }), className)} use:tip={tooltip} {...rest} aria-label={label}>
  {@render children?.()}
</button>
