<script lang="ts">
  import type { Snippet } from 'svelte'
  import { cn } from '$lib/utils/cn'

  let {
    value,
    oninput,
    onchange,
    ariaLabel,
    placeholder = '',
    type = 'text',
    align = 'left',
    suffix = '',
    trailing
  }: {
    value: string | number
    /** 逐字提交；数值框通常用 onchange，等失焦再夹到合法区间。 */
    oninput?: (next: string) => void
    onchange?: (next: string) => void
    ariaLabel: string
    placeholder?: string
    type?: 'text' | 'password' | 'number'
    align?: 'left' | 'right'
    /** 单位之类的附注贴在输入框内部右侧，不额外占一列。 */
    suffix?: string
    /** 框内的操作按钮（选择目录、显示密钥），与输入框同高不破坏对齐。 */
    trailing?: Snippet
  } = $props()
</script>

<!--
  输入框、右侧附注、框内按钮共用一个边框：光标进入时整块高亮。
  每一行的控件因此都是等宽等高的方块，列与列能对上看齐。
-->
<div
  class={cn(
    'flex h-8 w-full min-w-0 items-center overflow-hidden rounded-md border border-line bg-surface pr-0.5',
    'transition focus-within:border-line-strong focus-within:ring-2 focus-within:ring-ring/25'
  )}
>
  <input
    class={cn(
      'h-full w-full min-w-0 bg-transparent px-2.5 font-mono text-[11.5px] text-foreground outline-none',
      'text-ellipsis placeholder:font-sans placeholder:text-muted-foreground/55',
      align === 'right' && 'text-right',
      type === 'number' &&
        '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
    )}
    {type}
    {value}
    {placeholder}
    spellcheck="false"
    autocomplete="off"
    aria-label={ariaLabel}
    oninput={oninput ? (event) => oninput(event.currentTarget.value) : undefined}
    onchange={onchange ? (event) => onchange(event.currentTarget.value) : undefined}
  />

  {#if suffix}
    <span class="shrink-0 pr-1.5 text-[11px] text-muted-foreground">{suffix}</span>
  {/if}

  {#if trailing}
    <span class="flex shrink-0 items-center">{@render trailing()}</span>
  {/if}
</div>
