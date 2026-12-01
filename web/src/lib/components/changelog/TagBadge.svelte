<script lang="ts">
  import { cn } from '$lib/utils/cn'
  import { tagTone } from './tag-tone'

  let { tag }: { tag: string } = $props()
</script>

{#if tag}
  <span
    class={cn(
      'inline-flex h-[18px] shrink-0 items-center rounded border px-1.5 text-[11px] leading-none',
      tagTone(tag)
    )}
  >
    {tag}
  </span>
{/if}
