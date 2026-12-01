<script lang="ts">
  import Button from '$lib/components/ui/button/button.svelte'

  let {
    open,
    onClose,
    onCreate
  }: {
    open: boolean
    onClose: () => void
    onCreate: (name: string) => Promise<boolean>
  } = $props()

  let name = $state('')
  let input = $state<HTMLInputElement | null>(null)
  let pending = $state(false)

  // 每次打开都清空并自动聚焦，键盘直接可用
  $effect(() => {
    if (!open) return
    name = ''
    pending = false
    requestAnimationFrame(() => input?.focus())
  })

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    if (pending || !name.trim()) return

    pending = true
    const created = await onCreate(name)
    pending = false
    if (created) onClose()
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-overlay flex items-center justify-center bg-foreground/15 backdrop-blur-[2px]"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}
    onkeydown={(event) => event.key === 'Escape' && onClose()}
  >
    <form
      class="w-[320px] rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/10"
      aria-label="新建目录"
      onsubmit={(event) => void submit(event)}
    >
      <p class="text-[13px] font-semibold text-foreground">新建目录</p>

      <input
        bind:this={input}
        bind:value={name}
        class="mt-3 h-8 w-full rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-foreground outline-none transition focus:border-line-strong focus:ring-2 focus:ring-ring/30"
        placeholder="目录名称"
        spellcheck="false"
        autocomplete="off"
        maxlength="64"
      />

      <div class="mt-4 flex justify-end gap-2">
        <Button variant="ghost" size="md" onclick={onClose}>取消</Button>
        <Button variant="solid" size="md" type="submit" disabled={pending || !name.trim()}>
          创建
        </Button>
      </div>
    </form>
  </div>
{/if}
