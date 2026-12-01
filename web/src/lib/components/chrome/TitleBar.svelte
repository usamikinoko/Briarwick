<script lang="ts">
  import BrandMark from '$lib/components/brand/BrandMark.svelte'
  import MenuBar from './MenuBar.svelte'
  import WindowControls from './WindowControls.svelte'
</script>

<!-- 32px 高：与底部状态栏对称，也给内容区让出更多纵向空间 -->
<header
  class="titlebar bw-bar-in relative z-chrome flex h-8 shrink-0 select-none items-center border-b border-line"
>
  <BrandMark />
  <span class="titlebar__divider" aria-hidden="true"></span>
  <MenuBar />
  <div class="flex-1" aria-hidden="true"></div>
  <WindowControls />
</header>
