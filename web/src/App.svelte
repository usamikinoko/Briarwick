<script lang="ts">
  import { onMount } from 'svelte'
  import TitleBar from '$lib/components/chrome/TitleBar.svelte'
  import StatusBar from '$lib/components/status/StatusBar.svelte'
  import Workspace from '$lib/components/workspace/Workspace.svelte'
  import { bindMemoryMeter } from '$lib/stores/memory.svelte'
  import { bindWindowState } from '$lib/stores/window-state.svelte'

  // 订阅在挂载时建立、卸载时释放，避免开发期热更新叠加定时器与监听
  onMount(() => {
    const releaseWindowState = bindWindowState()
    const releaseMemoryMeter = bindMemoryMeter()

    return () => {
      releaseWindowState()
      releaseMemoryMeter()
    }
  })
</script>

<div class="flex h-full w-full flex-col overflow-hidden bg-background">
  <TitleBar />
  <Workspace />
  <StatusBar />
</div>
