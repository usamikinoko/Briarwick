<script lang="ts">
  import { onMount } from 'svelte'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import Button from '$lib/components/ui/button/button.svelte'
  import SettingsGroup from '$lib/components/settings/SettingsGroup.svelte'
  import SettingsRow from '$lib/components/settings/SettingsRow.svelte'
  import {
    cancelDraft,
    commitDraft,
    pickImageRoot,
    resetDraft,
    setImageRoot,
    settingsDraft
  } from '$lib/stores/settings-draft.svelte'

  // 每次进来都以生效值为准，上次没保存的临时输入不该跨页面残留
  onMount(() => resetDraft())

  const dirty = $derived(settingsDraft.dirty)
  const state = $derived(settingsDraft.state)

  const confirm = async (): Promise<void> => {
    await commitDraft()
  }
</script>

<section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="设置">
  <header class="flex h-11 shrink-0 items-center border-b border-line px-4">
    <h1 class="text-[13px] font-semibold text-foreground">设置</h1>
  </header>

  <div class="min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto w-full max-w-[720px] px-6 py-6">
      <SettingsGroup title="图像管理">
        <SettingsRow label="图像资源目录" last>
          <input
            class="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 font-mono text-[11.5px] text-foreground outline-none transition focus:border-line-strong focus:ring-2 focus:ring-ring/25"
            value={settingsDraft.imageRoot}
            spellcheck="false"
            autocomplete="off"
            aria-label="图像资源目录"
            oninput={(event) => setImageRoot(event.currentTarget.value)}
          />
          <Button
            variant="outline"
            size="md"
            class="shrink-0"
            tooltip="浏览目录"
            onclick={() => void pickImageRoot()}
          >
            <FolderOpen class="size-[14px]" strokeWidth={1.9} />
            选择
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </div>
  </div>

  <!-- 底部控制栏：左侧只回报保存结果，右侧才是操作 -->
  <footer class="flex h-14 shrink-0 items-center justify-between gap-4 border-t border-line px-4">
    <p
      class="text-[11.5px]"
      class:text-destructive={state === 'error'}
      class:text-muted-foreground={state !== 'error'}
      aria-live="polite"
    >
      {#if state === 'saving'}
        正在保存…
      {:else if state === 'saved'}
        已保存
      {:else if state === 'error'}
        保存失败，请检查配置文件是否可写
      {/if}
    </p>

    <div class="flex items-center gap-2">
      <Button
        variant="outline"
        size="md"
        class="min-w-[68px]"
        disabled={!dirty}
        onclick={cancelDraft}
      >
        取消
      </Button>
      <Button
        variant="solid"
        size="md"
        class="min-w-[68px]"
        disabled={!dirty || state === 'saving'}
        onclick={() => void confirm()}
      >
        确认
      </Button>
    </div>
  </footer>
</section>
