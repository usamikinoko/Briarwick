<script lang="ts">
  import type { NavItem } from '$lib/routes/nav'
  import { cn } from '$lib/utils/cn'

  let { item, active, onclick }: { item: NavItem; active: boolean; onclick: () => void } = $props()

  // 用 $derived 而不是直接取值：条目被复用时图标仍会跟随 item 变化
  let Icon = $derived(item.icon)
</script>

<button
  type="button"
  class={cn(
    'flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[12.5px] outline-none transition-colors',
    'focus-visible:ring-2 focus-visible:ring-ring/50',
    active
      ? 'bg-primary/10 font-medium text-primary'
      : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground'
  )}
  aria-current={active ? 'page' : undefined}
  {onclick}
>
  <Icon class="size-[15px] shrink-0" strokeWidth={1.9} />
  <span class="truncate">{item.label}</span>
</button>
