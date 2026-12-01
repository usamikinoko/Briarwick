<script lang="ts">
  import BrandMark from './BrandMark.svelte'
  import MenuBar from './MenuBar.svelte'
  import WindowControls from './WindowControls.svelte'
</script>

<header
  class="titlebar bw-bar-in relative z-chrome flex h-10 shrink-0 select-none items-center border-b border-line"
>
  <BrandMark />
  <span class="titlebar__divider" aria-hidden="true"></span>
  <MenuBar />
  <div class="flex-1" aria-hidden="true"></div>
  <WindowControls />
</header>
