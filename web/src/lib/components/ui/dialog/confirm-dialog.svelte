<script lang="ts">
  import Button from '$lib/components/ui/button/button.svelte'
  import { dialogs, resolveConfirm } from '$lib/stores/dialog.svelte'

  const request = $derived(dialogs.confirm)
</script>

{#if request}
  <div
    class="fixed inset-0 z-overlay flex items-center justify-center bg-foreground/15 backdrop-blur-[2px]"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget) resolveConfirm(false)
    }}
    onkeydown={(event) => event.key === 'Escape' && resolveConfirm(false)}
  >
    <div
      class="w-[340px] rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/10"
      role="alertdialog"
      aria-label={request.title}
      aria-describedby="confirm-message"
    >
      <p class="text-[13px] font-semibold text-foreground">{request.title}</p>
      <p id="confirm-message" class="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        {request.message}
      </p>

      <div class="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="md" class="min-w-[68px]" onclick={() => resolveConfirm(false)}>
          取消
        </Button>
        <Button
          variant={request.danger ? 'destructive' : 'solid'}
          size="md"
          class="min-w-[68px]"
          onclick={() => resolveConfirm(true)}
        >
          {request.confirmText ?? '确定'}
        </Button>
      </div>
    </div>
  </div>
{/if}
