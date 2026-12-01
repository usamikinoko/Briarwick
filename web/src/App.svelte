<script lang="ts">
  import { onMount } from 'svelte'
  import TitleBar from '$lib/components/chrome/TitleBar.svelte'
  import Sidebar from '$lib/components/sidebar/Sidebar.svelte'
  import StatusBar from '$lib/components/status/StatusBar.svelte'
  import Workspace from '$lib/components/workspace/Workspace.svelte'
  import { attachLogReporter } from '$lib/bridge/reporter'
  import { bridge } from '$lib/bridge'
  import { bindAppConfig } from '$lib/stores/app-config.svelte'
  import { bindMemoryMeter } from '$lib/stores/memory.svelte'
  import { bindWindowState } from '$lib/stores/window-state.svelte'

  // 订阅在挂载时建立、卸载时释放，避免开发期热更新叠加定时器与监听
  onMount(() => {
    void bindAppConfig()
    const releaseWindowState = bindWindowState()
    const releaseMemoryMeter = bindMemoryMeter()
    const releaseReporter = attachLogReporter()

    bridge.logs.report({ level: 'info', scope: 'renderer', message: '界面已就绪，桥接能力可用' })

    return () => {
      releaseWindowState()
      releaseMemoryMeter()
      releaseReporter()
    }
  })
</script>

<div class="flex h-full w-full flex-col overflow-hidden bg-background">
  <TitleBar />

  <!-- 侧边栏与主区域共用中间这一层，状态栏横跨整个窗口宽度 -->
  <div class="flex min-h-0 flex-1">
    <Sidebar />
    <Workspace />
  </div>

  <StatusBar />
</div>
