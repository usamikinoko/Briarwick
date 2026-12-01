<script lang="ts">
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { library, navigate } from '$lib/stores/library.svelte'
  import { cn } from '$lib/utils/cn'

  const crumbs = $derived(library.crumbs)
</script>

<!-- 完整路径从根目录铺到当前层，每一段都可点，长路径逐段截断而不是撑破表头 -->
<nav class="flex min-w-0 items-center gap-0.5" aria-label="当前目录">
  {#each crumbs as crumb, index (crumb.path)}
    {#if index > 0}
      <ChevronRight class="size-3 shrink-0 text-muted-foreground/45" strokeWidth={2} />
    {/if}

    {@const last = index === crumbs.length - 1}
    <button
      class={cn(
        'max-w-[168px] truncate rounded px-1.5 py-0.5 text-[12px] transition-colors',
        last
          ? 'font-medium text-foreground'
          : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
      )}
      aria-current={last ? 'page' : undefined}
      onclick={() => void navigate(crumb.path)}
    >
      {crumb.name}
    </button>
  {/each}
</nav>
