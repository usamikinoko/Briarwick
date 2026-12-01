<script lang="ts">
  import type { ChangelogDay } from '@ipc/contract'
  import ChangelogDayGroup from './ChangelogDayGroup.svelte'

  let { days }: { days: readonly ChangelogDay[] } = $props()
</script>

<!-- 列宽由页面统一约束，这里只负责纵向节奏 -->
<div class="flex flex-col gap-7">
  {#each days as day (day.date)}
    <ChangelogDayGroup {day} />
  {/each}
</div>
