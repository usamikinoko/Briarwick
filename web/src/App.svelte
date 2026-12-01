<script lang="ts">
  import { onMount } from 'svelte'
  import TitleBar from '$lib/components/chrome/TitleBar.svelte'
  import Sidebar from '$lib/components/sidebar/Sidebar.svelte'
  import StatusBar from '$lib/components/status/StatusBar.svelte'
  import Workspace from '$lib/components/workspace/Workspace.svelte'
  import ConfirmDialog from '$lib/components/ui/dialog/confirm-dialog.svelte'
  import NameDialog from '$lib/components/ui/dialog/name-dialog.svelte'
  import CompressDialog from '$lib/components/ui/dialog/compress-dialog.svelte'
  import ContextMenu from '$lib/components/ui/menu/context-menu.svelte'
  import MessageStack from '$lib/components/ui/message/message-stack.svelte'
  import ImageViewer from '$lib/components/library/ImageViewer.svelte'
  import { prefetchPages } from '$lib/routes/PageHost.svelte'
  import { attachLogReporter } from '$lib/bridge/reporter'
  import { bridge } from '$lib/bridge'
  import { bindMemoryMeter } from '$lib/stores/memory.svelte'
  import { bindWindowState } from '$lib/stores/window-state.svelte'

  // 订阅在挂载时建立、卸载时释放，避免开发期热更新叠加定时器与监听
  onMount(() => {
    const releaseWindowState = bindWindowState()
    const releaseMemoryMeter = bindMemoryMeter()
    const releaseReporter = attachLogReporter()

    prefetchPages()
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

  <!--
    浮层挂在根部而不是页面里：页面容器带入场动画，动画结束仍留着 transform，
    会成为 fixed 子元素的包含块，右键菜单的坐标就会整体偏移一个标题栏加侧栏。
  -->
  <ContextMenu />
  <NameDialog />
  <ConfirmDialog />
  <CompressDialog />
  <MessageStack />
  <ImageViewer />
</div>
