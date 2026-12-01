<script lang="ts">
  import { onMount } from 'svelte'
  import LevelFilter from '$lib/components/logs/LevelFilter.svelte'
  import LogStream from '$lib/components/logs/LogStream.svelte'
  import { bindLogFeed, logFeed } from '$lib/stores/log-feed.svelte'

  // 订阅随页面建立与销毁：离开页面就停收推送，回来时用快照补齐缺口
  onMount(() => bindLogFeed())

  const visible = $derived(logFeed.visible)
</script>

<section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="日志监控">
  <!-- 控制区：左侧筛选等级，右侧功能区待接入导出与检索 -->
  <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-3">
    <LevelFilter />
    <div class="flex items-center gap-1.5" aria-hidden="true"></div>
  </header>

  <LogStream entries={visible} />
</section>
