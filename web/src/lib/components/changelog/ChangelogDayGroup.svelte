<script lang="ts">
  import type { ChangelogDay } from '@ipc/contract'
  import TagBadge from './TagBadge.svelte'

  let { day }: { day: ChangelogDay } = $props()
</script>

<section class="flex flex-col gap-3">
  <h2 class="flex items-baseline gap-2">
    <span class="font-mono text-[12px] font-medium tabular-nums text-foreground">{day.date}</span>
    <span class="text-[10.5px] text-muted-foreground">{day.items.length} 条</span>
  </h2>

  <!-- 左侧竖线串起当天的条目，圆点压在线上，形成一条可顺着读的时间轴 -->
  <ol class="flex flex-col gap-3 border-l border-line pl-4">
    {#each day.items as item (item.time + item.text)}
      <li class="relative">
        <span
          class="absolute -left-5 top-[5px] size-[7px] rounded-full border border-line-strong bg-surface"
          aria-hidden="true"
        ></span>

        <div class="flex items-center gap-2">
          <time class="font-mono text-[11px] tabular-nums text-muted-foreground">{item.time}</time>
          <TagBadge tag={item.tag} />
        </div>

        <p class="mt-1.5 text-[12.5px] leading-relaxed text-foreground/85">{item.text}</p>
      </li>
    {/each}
  </ol>
</section>
