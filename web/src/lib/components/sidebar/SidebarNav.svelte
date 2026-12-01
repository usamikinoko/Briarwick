<script lang="ts">
  import type { NavItem } from '$lib/routes/nav'
  import { route } from '$lib/stores/route.svelte'
  import { cn } from '$lib/utils/cn'
  import SidebarNavItem from './SidebarNavItem.svelte'

  let {
    items,
    label,
    class: className
  }: { items: readonly NavItem[]; label: string; class?: string } = $props()
</script>

<nav class={cn('flex flex-col gap-0.5', className)} aria-label={label}>
  {#each items as item (item.id)}
    <SidebarNavItem {item} active={route.active === item.id} onclick={() => route.go(item.id)} />
  {/each}
</nav>
