<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    label,
    children,
    last = false
  }: { label: string; children: Snippet; last?: boolean } = $props()
</script>

<!-- 一行一个设置项：左侧固定标签，右侧控件自适应，行间用细线分隔 -->
<div class:border-b={!last} class="flex items-center justify-between gap-6 border-line px-4 py-3">
  <span class="shrink-0 text-[12.5px] text-foreground">{label}</span>
  <div class="flex min-w-0 flex-1 items-center justify-end gap-2">
    {@render children()}
  </div>
</div>
