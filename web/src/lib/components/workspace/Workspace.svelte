<script lang="ts">
  import PageHost from '$lib/routes/PageHost.svelte'
  import { route } from '$lib/stores/route.svelte'
</script>

<main
  class="relative z-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-background"
  aria-label="主区域"
>
  <!-- 以路由为 key：切页时重建页面，入场动效才会重新播放，页面内部状态也不会串 -->
  {#key route.active}
    <div class="bw-page-in flex min-h-0 flex-1 flex-col">
      <PageHost />
    </div>
  {/key}
</main>
