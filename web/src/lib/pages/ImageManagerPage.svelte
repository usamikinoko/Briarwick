<script lang="ts">
  import { onMount } from 'svelte'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import ImageUp from '@lucide/svelte/icons/image-up'
  import Images from '@lucide/svelte/icons/images'
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open'
  import Button from '$lib/components/ui/button/button.svelte'
  import FolderCard from '$lib/components/library/FolderCard.svelte'
  import ImageCard from '$lib/components/library/ImageCard.svelte'
  import LibraryBreadcrumb from '$lib/components/library/LibraryBreadcrumb.svelte'
  import LibraryTree from '$lib/components/library/LibraryTree.svelte'
  import NewFolderDialog from '$lib/components/library/NewFolderDialog.svelte'
  import { route } from '$lib/stores/route.svelte'
  import {
    createFolder,
    library,
    navigate,
    openLibrary,
    pasteImage,
    toggleTree,
    uploadImages
  } from '$lib/stores/library.svelte'
  import { cn } from '$lib/utils/cn'

  // 进入页面才读目录：图库扫描是有成本的，不该跟着启动一起做
  onMount(() => void openLibrary())

  let dialogOpen = $state(false)
  let viewport = $state<HTMLDivElement | null>(null)

  // 换目录后回到顶部，否则会停在上一个目录的滚动位置
  $effect(() => {
    library.currentPath
    viewport?.scrollTo({ top: 0 })
  })

  const reasonText = $derived(
    library.reason === 'missing-root'
      ? '图像资源目录不存在或无法访问'
      : library.reason === 'outside-root'
        ? '该目录不在图像资源目录内'
        : '读取目录失败，请稍后重试'
  )
</script>

<section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="图像管理">
  <div class="flex min-h-0 flex-1">
    <!-- 收起时把整列宽度收掉，右侧内容跟着让位 -->
    <div
      class={cn(
        'min-h-0 overflow-hidden transition-[width] duration-200 ease-out',
        library.treeOpen ? 'w-[232px]' : 'w-0'
      )}
    >
      <LibraryTree onNewFolder={() => (dialogOpen = true)} />
    </div>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <header class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-3">
        <div class="flex min-w-0 items-center gap-1">
          {#if !library.treeOpen}
            <Button
              size="icon"
              class="shrink-0 text-muted-foreground"
              tooltip="展开文件树"
              onclick={toggleTree}
            >
              <PanelLeftOpen class="size-[15px]" strokeWidth={1.9} />
            </Button>
          {/if}
          <LibraryBreadcrumb />
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="md"
            disabled={!library.listing}
            tooltip="选择本地图片，复制到当前目录"
            onclick={() => void uploadImages()}
          >
            <ImageUp class="size-[14px]" strokeWidth={1.9} />
            上传图片
          </Button>
          <Button
            variant="outline"
            size="md"
            disabled={!library.listing}
            tooltip="把剪贴板里的图像保存到当前目录"
            onclick={() => void pasteImage()}
          >
            <ClipboardPaste class="size-[14px]" strokeWidth={1.9} />
            粘贴图片
          </Button>
        </div>
      </header>

      <div bind:this={viewport} class="min-h-0 flex-1 overflow-y-auto p-4">
        {#if library.phase === 'error'}
          <div class="flex h-full flex-col items-center justify-center gap-3 text-center">
            <Images class="size-8 text-muted-foreground/40" strokeWidth={1.4} />
            <p class="text-[12.5px] text-muted-foreground">
              {library.reason === 'no-root' ? '还没有设置图像资源目录' : reasonText}
            </p>
            {#if library.reason === 'no-root'}
              <Button variant="outline" size="md" onclick={() => route.go('settings')}>
                前往设置
              </Button>
            {/if}
          </div>
        {:else if !library.listing}
          <div class="flex h-full items-center justify-center">
            <p class="text-[12.5px] text-muted-foreground">正在读取目录…</p>
          </div>
        {:else}
          <div
            class="grid gap-3"
            style="grid-template-columns: repeat(auto-fill, minmax(150px, 1fr))"
          >
            {#each library.folders as folder (folder.path)}
              <FolderCard {folder} onOpen={(path) => void navigate(path)} />
            {/each}

            {#each library.images as image (image.path)}
              <ImageCard {image} />
            {/each}
          </div>

          {#if library.isEmpty}
            <div class="flex h-full min-h-[200px] items-center justify-center">
              <p class="text-[12.5px] text-muted-foreground">这个目录还是空的</p>
            </div>
          {/if}
        {/if}
      </div>
    </div>
  </div>

  {#if library.notice}
    <div
      class="pointer-events-none fixed bottom-12 left-1/2 z-overlay -translate-x-1/2 rounded-full bg-tip px-3 py-1.5 text-[11.5px] text-tip-foreground shadow-lg shadow-black/15"
      role="status"
      aria-live="polite"
    >
      {library.notice}
    </div>
  {/if}

  <NewFolderDialog
    open={dialogOpen}
    onClose={() => (dialogOpen = false)}
    onCreate={(name) => createFolder(name)}
  />
</section>
