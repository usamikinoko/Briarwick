<script lang="ts">
  import MemoryIndicator from './MemoryIndicator.svelte'
</script>

<footer
  class="statusbar bw-bar-in-up relative z-chrome flex h-[26px] shrink-0 items-center justify-between gap-4 border-t border-line px-3 text-[11.5px] text-muted-foreground"
>
  <!-- 服务状态区：接入后台服务后再填充就绪度、同步进度等信息 -->
  <div class="flex items-center gap-3" role="status" aria-live="polite" aria-label="服务状态"></div>

  <div class="flex items-center gap-3">
    <MemoryIndicator />
  </div>
</footer>
