<script lang="ts">
  import MemoryStick from '@lucide/svelte/icons/memory-stick'
  import { memoryMeter } from '$lib/stores/memory.svelte'
  import { formatMegabytes } from '$lib/utils/format'
</script>

<div class="flex items-center gap-1.5" title="应用当前内存占用">
  <MemoryStick class="size-3 text-muted-foreground/70" strokeWidth={1.9} />
  <span class="font-mono text-[11px] leading-none tabular-nums tracking-tight">
    <span class="text-muted-foreground/80">Mem</span>
    <span class="ml-1 text-foreground/75">{formatMegabytes(memoryMeter.bytes)}</span>
    <span class="ml-1 text-muted-foreground/80">MB</span>
  </span>
</div>
