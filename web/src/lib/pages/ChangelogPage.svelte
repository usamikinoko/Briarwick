<script lang="ts">
  import { onMount } from 'svelte'
  import ChangelogTimeline from '$lib/components/changelog/ChangelogTimeline.svelte'
  import { tooltip } from '$lib/components/ui/tooltip'
  import { changelog, loadChangelog } from '$lib/stores/changelog.svelte'

  // 每次进入该页都重读一次，改完 update.yaml 切回来就能看到
  onMount(() => void loadChangelog())

  const isEmpty = $derived(changelog.status === 'ready' && changelog.days.length === 0)
</script>

<!-- 表头通栏浮在滚动区之上：内容从它下面穿过，底衬的模糊才看得见 -->
<section class="relative flex min-h-0 flex-1 flex-col" aria-label="开发日志">
  <header
    class="absolute inset-x-0 top-0 z-10 flex h-[42px] items-center gap-2.5 border-b border-line bg-background/75 px-6 backdrop-blur-2xl"
  >
    <h1 class="text-[14px] font-semibold leading-none text-foreground">开发日志</h1>
    {#if changelog.status === 'ready'}
      <span class="text-[11.5px] text-muted-foreground" use:tooltip={'读取自根目录 update.yaml'}>
        {changelog.total} 条
      </span>
    {/if}
  </header>

  <!-- 上内边距让出表头高度，滚到底时最后一条不会被遮住 -->
  <div class="min-h-0 flex-1 overflow-y-auto pt-[42px]">
    <div class="mx-auto w-full max-w-[880px] px-8 py-5">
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
