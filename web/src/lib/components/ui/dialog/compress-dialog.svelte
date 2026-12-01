<script lang="ts">
  import FileDown from '@lucide/svelte/icons/file-down'
  import Button from '$lib/components/ui/button/button.svelte'
  import { dialogs, resolveCompress } from '$lib/stores/dialog.svelte'

  const request = $derived(dialogs.compress)
</script>

{#if request}
  <div
    class="fixed inset-0 z-overlay flex items-center justify-center bg-foreground/15 backdrop-blur-[2px]"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget) resolveCompress('abort')
    }}
    onkeydown={(event) => event.key === 'Escape' && resolveCompress('abort')}
  >
    <div
      class="w-[360px] rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/10"
      role="alertdialog"
      aria-label={request.title}
      aria-describedby="compress-message"
    >
      <p class="text-[13px] font-semibold text-foreground">{request.title}</p>
      <p id="compress-message" class="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        {request.message}
      </p>

      <div class="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="md" class="min-w-[68px]" onclick={() => resolveCompress('abort')}>
          放弃
        </Button>
        <Button variant="solid" size="md" onclick={() => resolveCompress('compress')}>
          <FileDown class="size-[14px]" strokeWidth={1.9} />
          压缩后添加
        </Button>
      </div>
    </div>
  </div>
{/if}
