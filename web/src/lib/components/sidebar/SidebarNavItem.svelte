<script lang="ts">
  import type { NavItem } from '$lib/routes/nav'
  import { tooltip } from '$lib/components/ui/tooltip'
  import { sidebar } from '$lib/stores/sidebar.svelte'
  import { cn } from '$lib/utils/cn'

  let { item, active, onclick }: { item: NavItem; active: boolean; onclick: () => void } = $props()

  // 用 $derived 而不是直接取值：条目被复用时图标仍会跟随 item 变化
  let Icon = $derived(item.icon)
  let collapsed = $derived(sidebar.collapsed)
</script>

<!-- 收起态只留图标并居中，说明文字改由悬浮气泡承担 -->
<button
  type="button"
  class={cn(
    'flex h-8 w-full items-center gap-2.5 rounded-md text-[12.5px] outline-none transition-colors',
    'focus-visible:ring-2 focus-visible:ring-ring/50',
    collapsed ? 'justify-center px-0' : 'px-2.5',
    active
      ? 'bg-primary/10 font-medium text-primary'
      : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground'
  )}
  aria-label={item.label}
  aria-current={active ? 'page' : undefined}
  use:tooltip={collapsed ? item.label : ''}
  {onclick}
>
  <Icon class="size-[15px] shrink-0" strokeWidth={1.9} />
  {#if !collapsed}
    <span class="truncate">{item.label}</span>
  {/if}
</button>
