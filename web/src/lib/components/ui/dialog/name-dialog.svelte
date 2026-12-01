<script lang="ts">
  import Button from '$lib/components/ui/button/button.svelte'
  import { dialogs, resolveName } from '$lib/stores/dialog.svelte'

  const request = $derived(dialogs.name)

  let value = $state('')
  let input = $state<HTMLInputElement | null>(null)
  let seeded = $state<string | null>(null)

  // 每次换请求都重置输入并聚焦：重命名要把原名选中，直接打字就能覆盖
  $effect(() => {
    if (!request) {
      seeded = null
      return
    }
    if (seeded === request.title + (request.initial ?? '')) return

    seeded = request.title + (request.initial ?? '')
    value = request.initial ?? ''
    requestAnimationFrame(() => {
      input?.focus()
      input?.select()
    })
  })

  const submit = (event: SubmitEvent): void => {
    event.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) return
    resolveName(trimmed)
  }
</script>

{#if request}
  <div
    class="fixed inset-0 z-overlay flex items-center justify-center bg-foreground/15 backdrop-blur-[2px]"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget) resolveName(null)
    }}
    onkeydown={(event) => event.key === 'Escape' && resolveName(null)}
  >
    <form
      class="w-[320px] rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/10"
      aria-label={request.title}
      onsubmit={submit}
    >
      <p class="text-[13px] font-semibold text-foreground">{request.title}</p>

      <input
        bind:this={input}
        bind:value
        class="mt-3 h-8 w-full rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-foreground outline-none transition focus:border-line-strong focus:ring-2 focus:ring-ring/30"
        placeholder={request.placeholder ?? '名称'}
        spellcheck="false"
        autocomplete="off"
        maxlength="64"
      />

      <div class="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="md" class="min-w-[68px]" onclick={() => resolveName(null)}>
          取消
        </Button>
        <Button
          variant="solid"
          size="md"
          class="min-w-[68px]"
          type="submit"
          disabled={!value.trim()}
        >
          {request.confirmText ?? '确定'}
        </Button>
      </div>
    </form>
  </div>
{/if}
