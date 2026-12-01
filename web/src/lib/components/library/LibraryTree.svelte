<script lang="ts">
  import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import ChevronsDownUp from '@lucide/svelte/icons/chevrons-down-up'
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down'
  import CloudUpload from '@lucide/svelte/icons/cloud-upload'
  import Folder from '@lucide/svelte/icons/folder'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import FolderPlus from '@lucide/svelte/icons/folder-plus'
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close'
  import type { LibraryFolder } from '@ipc/contract'
  import Button from '$lib/components/ui/button/button.svelte'
  import { askConfirm, askName } from '$lib/stores/dialog.svelte'
  import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
  import {
    createFolderIn,
    cycleSort,
    deleteFolder,
    library,
    moveFolder,
    navigate,
    renameFolder,
    toggleExpand,
    toggleExpandAll,
    toggleTree
  } from '$lib/stores/library.svelte'
  import { startSync, sync } from '$lib/stores/sync.svelte'
  import { cn } from '$lib/utils/cn'

  const expanded = $derived(library.expanded)
  const current = $derived(library.currentPath.toLowerCase())
  const allOpen = $derived(library.anyExpanded)

  /** 正在拖动的目录，和光标当前悬停的目标行。 */
  let dragging = $state<string | null>(null)
  let dropping = $state<string | null>(null)

  const isActive = (path: string): boolean => current === path.toLowerCase()

  const lowered = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

  /** 目标在源之内时不能接收：搬进去等于把箱子装进自己。 */
  function canDrop(target: string): boolean {
    if (!dragging || dragging === target) return false
    return !lowered(target).startsWith(`${lowered(dragging)}\\`) && !lowered(target).startsWith(`${lowered(dragging)}/`)
  }

  function startDrag(event: DragEvent, path: string): void {
    dragging = path
    event.dataTransfer?.setData('text/plain', path)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function hover(event: DragEvent, target: string): void {
    if (!canDrop(target)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    dropping = target
  }

  function leave(target: string): void {
    if (dropping === target) dropping = null
  }

  async function drop(event: DragEvent, target: string): Promise<void> {
    event.preventDefault()
    const source = dragging ?? event.dataTransfer?.getData('text/plain') ?? ''
    dragging = null
    dropping = null
    if (!source || source === target) return

    if (await moveFolder(source, target)) {
      if (!expanded[target]) await toggleExpand(target)
    }
  }

  function endDrag(): void {
    dragging = null
    dropping = null
  }

  async function createInside(dir: string): Promise<void> {
    const name = await askName({ title: '新建目录', placeholder: '目录名称', confirmText: '创建' })
    if (!name) return

    const created = await createFolderIn(dir, name)
    // 新目录多半是接下来要用的，顺手把父级撑开，省一次点击
    if (created && !expanded[dir]) await toggleExpand(dir)
  }

  async function renameItem(folder: LibraryFolder): Promise<void> {
    const name = await askName({
      title: '重命名目录',
      initial: folder.name,
      confirmText: '保存'
    })
    if (!name || name === folder.name) return
    await renameFolder(folder.path, name)
  }

  async function removeItem(folder: LibraryFolder): Promise<void> {
    const confirmed = await askConfirm({
      title: '删除目录',
      message: `「${folder.name}」及其中 ${folder.imageCount} 张图片会移到系统回收站。`,
      confirmText: '移到回收站',
      danger: true
    })
    if (confirmed) await deleteFolder(folder.path)
  }

  const folderMenu = (folder: LibraryFolder): ContextMenuEntry[] => [
    { label: '新建子目录', onSelect: () => void createInside(folder.path) },
    { label: '重命名', onSelect: () => void renameItem(folder) },
    { label: '删除目录', onSelect: () => void removeItem(folder) }
  ]

  const rootMenu = (): ContextMenuEntry[] => [
    { label: '新建目录', onSelect: () => void createInside(library.root) }
  ]
</script>

<aside class="flex h-full w-[232px] shrink-0 flex-col border-r border-line bg-surface" aria-label="文件树">
  <!-- 顶端功能区：四个方形图标键，居中排布，文字说明交给悬浮气泡 -->
  <header class="flex h-11 shrink-0 items-center justify-center gap-1 border-b border-line px-2">
    <Button
      size="icon"
      class="text-muted-foreground"
      tooltip="新建目录"
      onclick={() => void createInside(library.currentPath || library.root)}
    >
      <FolderPlus class="size-[15px]" strokeWidth={1.9} />
    </Button>
    <Button size="icon" class="text-muted-foreground" tooltip={library.sortLabel} onclick={cycleSort}>
      <ArrowUpDown class="size-[15px]" strokeWidth={1.9} />
    </Button>
    <Button
      size="icon"
      class="text-muted-foreground"
      tooltip={allOpen ? '收起全部目录' : '展开全部目录'}
      onclick={() => void toggleExpandAll()}
    >
      {#if allOpen}
        <ChevronsDownUp class="size-[15px]" strokeWidth={1.9} />
      {:else}
        <ChevronsUpDown class="size-[15px]" strokeWidth={1.9} />
      {/if}
    </Button>
    <Button
      size="icon"
      class={cn('text-muted-foreground', sync.running && 'text-primary')}
      tooltip={sync.running ? '正在同步到 COS' : '同步到 COS'}
      disabled={!library.root || sync.running}
      onclick={() => void startSync()}
    >
      <CloudUpload class={cn('size-[15px]', sync.running && 'animate-pulse')} strokeWidth={1.9} />
    </Button>
    <Button size="icon" class="text-muted-foreground" tooltip="收起文件树" onclick={toggleTree}>
      <PanelLeftClose class="size-[15px]" strokeWidth={1.9} />
    </Button>
  </header>

  <div class="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5" role="tree" aria-label="目录树" tabindex="-1">
    {#if !library.root}
      <p class="px-2 py-3 text-[11.5px] text-muted-foreground">未设置图像资源目录</p>
    {:else}
      <!-- 根目录固定在最上方：既是树的锚点，也是拖动时的默认落点 -->
      <div
        role="treeitem"
        aria-label={library.rootName}
        aria-selected={isActive(library.root)}
        aria-level={1}
        tabindex="-1"
        class={cn(
          'flex h-[28px] items-center gap-1 rounded-[5px] pl-1.5 pr-1.5 text-[12px] transition-colors',
          isActive(library.root)
            ? 'bg-primary/[0.09] font-medium text-primary'
            : 'text-foreground hover:bg-foreground/[0.045]',
          dropping === library.root && 'bg-primary/10 ring-1 ring-inset ring-primary/40'
        )}
        oncontextmenu={(event) => contextMenu.show(event, rootMenu())}
        ondragover={(event) => hover(event, library.root)}
        ondragleave={() => leave(library.root)}
        ondrop={(event) => void drop(event, library.root)}
      >
        <span class="grid size-[18px] shrink-0 place-items-center">
          <FolderOpen class="size-[14px]" strokeWidth={1.9} />
        </span>
        <button
          class="min-w-0 flex-1 truncate text-left"
          onclick={() => void navigate(library.root)}
          aria-current={isActive(library.root) ? 'page' : undefined}
        >
          {library.rootName}
        </button>
        <span
          class={cn(
            'min-w-[20px] shrink-0 rounded-[4px] px-1.5 text-center text-[10px] leading-[16px] tabular-nums',
            isActive(library.root)
              ? 'bg-primary/15 text-primary'
              : 'bg-foreground/[0.06] text-muted-foreground'
          )}
        >
          {library.rootImageCount}
        </span>
      </div>

      {#snippet branch(folder: LibraryFolder, depth: number)}
        {@const open = expanded[folder.path] ?? false}
        {@const active = isActive(folder.path)}
        <div
          role="treeitem"
          aria-label={folder.name}
          aria-selected={active}
          aria-expanded={folder.folderCount > 0 ? open : undefined}
          aria-level={depth + 2}
          tabindex="-1"
          class={cn(
            'flex h-[26px] items-center gap-0.5 rounded-[5px] pr-1.5 text-[12px] transition-colors',
            active
              ? 'bg-primary/[0.09] font-medium text-primary'
              : 'text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground',
            dropping === folder.path && 'bg-primary/10 ring-1 ring-inset ring-primary/40'
          )}
          style="padding-left: {3 + depth * 11}px"
          draggable="true"
          ondragstart={(event) => startDrag(event, folder.path)}
          ondragend={endDrag}
          ondragover={(event) => hover(event, folder.path)}
          ondragleave={() => leave(folder.path)}
          ondrop={(event) => void drop(event, folder.path)}
          oncontextmenu={(event) => contextMenu.show(event, folderMenu(folder))}
        >
          {#if folder.folderCount > 0}
            <button
              class="grid size-[18px] shrink-0 place-items-center rounded-[4px] text-muted-foreground/70 transition-colors hover:bg-foreground/[0.07] hover:text-foreground"
              aria-label={open ? `收起 ${folder.name}` : `展开 ${folder.name}`}
              aria-expanded={open}
              onclick={() => void toggleExpand(folder.path)}
            >
              <ChevronRight
                class={cn('size-[11px] transition-transform', open && 'rotate-90')}
                strokeWidth={2.2}
              />
            </button>
          {:else}
            <!-- 没有子目录的节点留一个空位，文字缩进才不会参差 -->
            <span class="size-[18px] shrink-0" aria-hidden="true"></span>
          {/if}

          <button
            class="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            onclick={() => void navigate(folder.path)}
            aria-current={active ? 'page' : undefined}
          >
            {#if open}
              <FolderOpen class="size-[13px] shrink-0" strokeWidth={1.9} />
            {:else}
              <Folder class="size-[13px] shrink-0" strokeWidth={1.9} />
            {/if}
            <span class="truncate">{folder.name}</span>
          </button>

          <span
            class={cn(
              'min-w-[16px] shrink-0 rounded-[4px] px-1 text-center text-[10px] leading-[15px] tabular-nums',
              active
                ? 'bg-primary/15 text-primary'
                : folder.imageCount > 0
                  ? 'bg-foreground/[0.06] text-muted-foreground'
                  : 'text-muted-foreground/40'
            )}
          >
            {folder.imageCount}
          </span>
        </div>

        {#if open}
          {#each library.childrenOf(folder.path) as child (child.path)}
            {@render branch(child, depth + 1)}
          {/each}
        {/if}
      {/snippet}

      {#each library.childrenOf(library.root) as folder (folder.path)}
        {@render branch(folder, 0)}
      {/each}
    {/if}
  </div>
</aside>
