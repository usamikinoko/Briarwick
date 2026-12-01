<script lang="ts">
  import Maximize2 from '@lucide/svelte/icons/maximize-2'
  import Minimize2 from '@lucide/svelte/icons/minimize-2'
  import Minus from '@lucide/svelte/icons/minus'
  import X from '@lucide/svelte/icons/x'
  import { bridge } from '$lib/bridge'
  import { windowState } from '$lib/stores/window-state.svelte'
  import WindowControlButton from './WindowControlButton.svelte'

  const minimize = (): void => bridge.window.minimize()
  const close = (): void => bridge.window.close()
  const toggleFullscreen = (): void => void windowState.toggleFullscreen()
</script>

<div class="flex self-stretch items-stretch">
  <WindowControlButton label="隐藏窗口" onclick={minimize}>
    <Minus class="size-[13px]" strokeWidth={2} />
  </WindowControlButton>

  <WindowControlButton
    label={windowState.fullscreen ? '退出全屏' : '进入全屏'}
    onclick={toggleFullscreen}
  >
    {#if windowState.fullscreen}
      <Minimize2 class="size-[12px]" strokeWidth={2} />
    {:else}
      <Maximize2 class="size-[12px]" strokeWidth={2} />
    {/if}
  </WindowControlButton>

  <WindowControlButton label="关闭窗口" variant="close" onclick={close}>
    <X class="size-[14px]" strokeWidth={2} />
  </WindowControlButton>
</div>
