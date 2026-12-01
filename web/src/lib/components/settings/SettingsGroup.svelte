<script lang="ts">
  import type { Snippet } from 'svelte'

  let { title, children }: { title: string; children: Snippet } = $props()
</script>

<section class="flex flex-col gap-2">
  <h2 class="px-1 text-[11px] font-semibold tracking-wide text-muted-foreground">{title}</h2>
  <div class="overflow-hidden rounded-lg border border-line bg-surface">
    {@render children()}
  </div>
</section>
