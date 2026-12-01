<script lang="ts">
  import { contextMenu } from '$lib/stores/context-menu.svelte'
  import { cn } from '$lib/utils/cn'

  /** 菜单与窗口边缘之间留的呼吸位，只在真的贴边时才用得上。 */
  const GAP = 6

  let panel = $state<HTMLDivElement | null>(null)
  let placed = $state(false)
  let position = $state({ left: 0, top: 0 })

  // 先渲染再量尺寸：菜单高度取决于条目数，猜不出来
  $effect(() => {
    if (!contextMenu.open || !panel) return

    const { width, height } = panel.getBoundingClientRect()
    const x = contextMenu.x
    const y = contextMenu.y

    // 默认让点击点落在菜单左上角；右侧或下方放不下时翻到另一侧，
    // 点击点仍旧贴着菜单边角，而不是被推着漂走。
    position = {
      left: x + width + GAP > window.innerWidth ? Math.max(GAP, x - width) : x,
      top: y + height + GAP > window.innerHeight ? Math.max(GAP, y - height) : y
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
    class="bw-menu-pop fixed z-[51] min-w-[148px] overflow-hidden rounded-md border border-line bg-popover p-1 shadow-lg shadow-black/[0.12]"
    class:invisible={!placed}
    style="left: {position.left}px; top: {position.top}px"
    data-state="open"
    role="menu"
    tabindex="-1"
  >
    {#each contextMenu.items as item, index (index)}
      <button
        type="button"
        role="menuitem"
        class={cn(
          'flex h-7 w-full items-center rounded-[5px] px-2 text-left text-[12.5px] leading-none text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
          item.disabled && 'pointer-events-none opacity-45'
        )}
        onclick={() => run(item)}
      >
        <span class="truncate">{item.label}</span>
      </button>
    {/each}
  </div>
{/if}
