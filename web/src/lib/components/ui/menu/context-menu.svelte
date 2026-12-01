<script lang="ts">
  import { contextMenu } from '$lib/stores/context-menu.svelte'
  import { cn } from '$lib/utils/cn'

  const GAP = 8

  let panel = $state<HTMLDivElement | null>(null)
  let placed = $state(false)
  let position = $state({ left: 0, top: 0 })

  // 先渲染再量尺寸：菜单高度取决于条目数与是否换行，猜不出来
  $effect(() => {
    if (!contextMenu.open || !panel) return

    const rect = panel.getBoundingClientRect()
    position = {
      left: Math.max(GAP, Math.min(contextMenu.x, window.innerWidth - rect.width - GAP)),
      top: Math.max(GAP, Math.min(contextMenu.y, window.innerHeight - rect.height - GAP))
    }
    placed = true
  })

  $effect(() => {
    if (!contextMenu.open) placed = false
  })

  function run(item: { disabled?: boolean; onSelect: () => void }): void {
    if (item.disabled) return
    contextMenu.hide()
    item.onSelect()
  }
</script>

<svelte:window onresize={() => contextMenu.hide()} />

{#if contextMenu.open}
  <!-- 透明遮罩负责「点别处关闭」，也让右键落在菜单外时直接收起 -->
  <div
    class="fixed inset-0 z-overlay"
    role="presentation"
    onmousedown={() => contextMenu.hide()}
    oncontextmenu={(event) => {
      event.preventDefault()
      contextMenu.hide()
    }}
  ></div>

  <div
    bind:this={panel}
    class="bw-menu-pop fixed z-[51] min-w-[168px] overflow-hidden rounded-lg border border-line bg-popover p-1 shadow-lg shadow-black/[0.12]"
    class:invisible={!placed}
    style="left: {position.left}px; top: {position.top}px"
    role="menu"
    tabindex="-1"
  >
    {#each contextMenu.items as item, index (index)}
      {#if 'separator' in item}
        <div class="my-1 h-px bg-line" role="separator"></div>
      {:else}
        {@const Icon = item.icon}
        <button
          type="button"
          role="menuitem"
          class={cn(
            'flex w-full items-center gap-2 rounded-[5px] px-2 py-1.5 text-left text-[12.5px] leading-none transition-colors',
            item.danger
              ? 'text-destructive hover:bg-destructive/[0.1]'
              : 'text-popover-foreground hover:bg-accent hover:text-accent-foreground',
            item.disabled && 'pointer-events-none opacity-45'
          )}
          onclick={() => run(item)}
        >
          {#if Icon}
            <Icon class="size-[13px] shrink-0 opacity-80" strokeWidth={1.9} />
          {/if}
          <span class="truncate">{item.label}</span>
        </button>
      {/if}
    {/each}
  </div>
{/if}
