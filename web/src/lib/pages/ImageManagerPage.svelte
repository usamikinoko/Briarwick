<script lang="ts">
  import { onMount } from 'svelte'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import Copy from '@lucide/svelte/icons/copy'
  import FolderPlus from '@lucide/svelte/icons/folder-plus'
  import ImageUp from '@lucide/svelte/icons/image-up'
  import Images from '@lucide/svelte/icons/images'
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Scaling from '@lucide/svelte/icons/scaling'
  import Trash from '@lucide/svelte/icons/trash'
  import type { LibraryFolder, LibraryImage } from '@ipc/contract'
  import Button from '$lib/components/ui/button/button.svelte'
  import ConfirmDialog from '$lib/components/ui/dialog/confirm-dialog.svelte'
  import NameDialog from '$lib/components/ui/dialog/name-dialog.svelte'
  import ContextMenu from '$lib/components/ui/menu/context-menu.svelte'
  import FolderCard from '$lib/components/library/FolderCard.svelte'
  import ImageCard from '$lib/components/library/ImageCard.svelte'
  import LibraryBreadcrumb from '$lib/components/library/LibraryBreadcrumb.svelte'
  import LibraryTree from '$lib/components/library/LibraryTree.svelte'
  import { askConfirm, askName } from '$lib/stores/dialog.svelte'
  import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
  import {
    copyImage,
    createFolderIn,
    cycleCardSize,
    deleteFolder,
    deleteImage,
    library,
    openLibrary,
    pasteImage,
    renameFolder,
    renameImage,
    toggleTree,
    uploadImages,
    navigate
  } from '$lib/stores/library.svelte'
  import { route } from '$lib/stores/route.svelte'
  import { cn } from '$lib/utils/cn'

  // 进入页面才读目录：图库扫描是有成本的，不该跟着启动一起做
  onMount(() => void openLibrary())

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

  async function newFolderIn(dir: string): Promise<void> {
    const name = await askName({ title: '新建目录', placeholder: '目录名称', confirmText: '创建' })
    if (!name) return
    await createFolderIn(dir, name)
  }

  async function renameFolderItem(folder: LibraryFolder): Promise<void> {
    const name = await askName({
      title: '重命名目录',
      initial: folder.name,
      confirmText: '保存'
    })
    if (!name || name === folder.name) return
    await renameFolder(folder.path, name)
  }

  async function removeFolderItem(folder: LibraryFolder): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除目录',
      message: `「${folder.name}」及其中 ${folder.imageCount} 张图片会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteFolder(folder.path)
  }

  async function renameImageItem(image: LibraryImage): Promise<void> {
    const name = await askName({
      title: '重命名图片',
      initial: image.name,
      confirmText: '保存'
    })
    if (!name || name === image.name) return
    await renameImage(image.path, name)
  }

  async function removeImageItem(image: LibraryImage): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除图片',
      message: `「${image.name}」会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteImage(image.path)
  }

  const folderMenu = (folder: LibraryFolder): ContextMenuEntry[] => [
    { label: '新建子目录', icon: FolderPlus, onSelect: () => void newFolderIn(folder.path) },
    { label: '重命名', icon: Pencil, onSelect: () => void renameFolderItem(folder) },
    { separator: true },
    { label: '删除目录', icon: Trash, danger: true, onSelect: () => void removeFolderItem(folder) }
  ]

  const imageMenu = (image: LibraryImage): ContextMenuEntry[] => [
    { label: '复制图片', icon: Copy, onSelect: () => void copyImage(image.path) },
    { label: '重命名', icon: Pencil, onSelect: () => void renameImageItem(image) },
    { separator: true },
    { label: '删除图片', icon: Trash, danger: true, onSelect: () => void removeImageItem(image) }
  ]

  const blankMenu = (): ContextMenuEntry[] => [
    { label: '新建目录', icon: FolderPlus, onSelect: () => void newFolderIn(library.currentPath) },
    { separator: true },
    {
      label: '上传图片',
      icon: ImageUp,
      disabled: !library.listing,
      onSelect: () => void uploadImages()
    },
    {
      label: '粘贴图片',
      icon: ClipboardPaste,
      disabled: !library.listing,
      onSelect: () => void pasteImage()
    }
  ]

  /** 空白处的右键菜单：卡片自己会先拦下来，这里只管没点到卡片的情况。 */
  function onBlankMenu(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('[data-card]')) return
    contextMenu.show(event, blankMenu())
  }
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
      <LibraryTree />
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
            size="icon"
            class="size-8"
            tooltip={library.cardSizeLabel}
            onclick={cycleCardSize}
          >
            <Scaling class="size-[15px]" strokeWidth={1.9} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            class="size-8"
            disabled={!library.listing}
            tooltip="上传图片"
            onclick={() => void uploadImages()}
          >
            <ImageUp class="size-[15px]" strokeWidth={1.9} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            class="size-8"
            disabled={!library.listing}
            tooltip="粘贴图片"
            onclick={() => void pasteImage()}
          >
            <ClipboardPaste class="size-[15px]" strokeWidth={1.9} />
          </Button>
        </div>
      </header>

      <div
        bind:this={viewport}
        class="min-h-0 flex-1 overflow-y-auto p-4"
        oncontextmenu={onBlankMenu}
        role="presentation"
      >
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
            style="grid-template-columns: repeat(auto-fill, minmax({library.gridMin}px, 1fr))"
          >
            {#each library.folders as folder (folder.path)}
              <FolderCard
                {folder}
                onOpen={(path) => void navigate(path)}
                onMenu={(event) => contextMenu.show(event, folderMenu(folder))}
              />
            {/each}

            {#each library.images as image (image.path)}
              <ImageCard
                {image}
                onMenu={(event) => contextMenu.show(event, imageMenu(image))}
              />
            {/each}
          </div>

          {#if library.isEmpty}
            <div class="pointer-events-none flex h-full min-h-[200px] items-center justify-center">
              <p class="text-[12.5px] text-muted-foreground">这个目录还是空的，右键可以新建目录</p>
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

  <ContextMenu />
  <NameDialog />
  <ConfirmDialog />
</section>
