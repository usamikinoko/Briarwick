<script lang="ts">
  import MemoryIndicator from './MemoryIndicator.svelte'
</script>

<!-- 32px 高：与标题栏对称，字体与图标同步收到 12px / 13px 这一档 -->
<footer
  class="statusbar relative z-chrome flex h-8 shrink-0 items-center justify-between gap-4 border-t border-line px-3 text-[12px] text-muted-foreground"
>
  <!-- 服务状态区：接入后台服务后再填充就绪度、同步进度等信息 -->
  <div class="flex items-center gap-3" role="status" aria-live="polite" aria-label="服务状态"></div>

  <div class="flex items-center gap-3">
    <MemoryIndicator />
  </div>
</footer>
