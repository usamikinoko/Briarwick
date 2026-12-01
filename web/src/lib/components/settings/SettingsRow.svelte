<script lang="ts">
  import Info from '@lucide/svelte/icons/info'
  import type { Snippet } from 'svelte'
  import { tooltip } from '$lib/components/ui/tooltip'

  let {
    label,
    hint = '',
    children,
    last = false
  }: { label: string; hint?: string; children: Snippet; last?: boolean } = $props()
</script>

<!--
  两列网格：左列定宽标签，右列是等宽的控件列。
  控件列宽由容器决定、每行一致，输入框与开关因此左右对齐，
  不会因为文案长短参差不齐；标签也紧挨着控件，中间不留大片空白。
  说明文字不进正文，收进标签旁的信息图标，悬停才展开。
-->
<div
  class:border-b={!last}
  class="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-5 border-line px-4 py-2.5"
>
  <div class="flex min-w-0 items-center gap-1">
    <span class="truncate text-[12.5px] text-foreground">{label}</span>
    {#if hint}
      <button
        type="button"
        class="grid size-4 shrink-0 cursor-help place-items-center rounded-[4px] text-muted-foreground/45 outline-none transition-colors hover:text-muted-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={hint}
        use:tooltip={{ label: hint }}
      >
        <Info class="size-[12px]" strokeWidth={2} />
      </button>
    {/if}
  </div>

  <!-- 控件列定高：开关这类矮控件不会把整行压扁，每行高度因此齐平 -->
  <div class="flex min-h-8 min-w-0 items-center justify-end gap-2">
    {@render children()}
  </div>
</div>
