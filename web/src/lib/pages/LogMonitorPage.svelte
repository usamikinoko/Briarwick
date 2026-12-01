<script lang="ts">
  import { onMount } from 'svelte'
  import ChangelogTimeline from '$lib/components/changelog/ChangelogTimeline.svelte'
  import { changelog, loadChangelog } from '$lib/stores/changelog.svelte'

  // 每次进入该页都重读一次，改完 update.yaml 切回来就能看到
  onMount(() => void loadChangelog())

  const isEmpty = $derived(changelog.status === 'ready' && changelog.days.length === 0)
</script>

<!-- 整页滚动而不是局部滚动：滚动条留在窗口右缘，内容仍是居中的阅读列 -->
<section class="min-h-0 flex-1 overflow-y-auto" aria-label="日志监控">
  <div class="mx-auto w-full max-w-[880px] px-8">
    <header
      class="sticky top-0 z-10 -mx-8 flex items-baseline gap-2.5 border-b border-line bg-background/92 px-8 py-3 backdrop-blur-sm"
    >
      <h1 class="text-[14px] font-semibold leading-none text-foreground">日志监控</h1>
      <p class="text-[11.5px] text-muted-foreground">
        {#if changelog.status === 'ready'}
          {changelog.total} 条记录 · 读取自 update.yaml
        {:else}
          update.yaml
        {/if}
      </p>
    </header>

    <div class="py-5">
      {#if changelog.status === 'loading' && changelog.days.length === 0}
        <p class="text-[12px] text-muted-foreground">正在读取开发日志…</p>
      {:else if changelog.status === 'error'}
        <p class="text-[12px] text-destructive">读取 update.yaml 失败，请检查文件是否存在且格式正确。</p>
      {:else if isEmpty}
        <p class="text-[12px] text-muted-foreground">还没有开发日志，先往 update.yaml 里补几条吧。</p>
      {:else}
        <ChangelogTimeline days={changelog.days} />
      {/if}
    </div>
  </div>
</section>
