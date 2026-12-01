<script lang="ts">
  import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Folder from '@lucide/svelte/icons/folder'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import FolderPlus from '@lucide/svelte/icons/folder-plus'
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close'
  import type { LibraryFolder } from '@ipc/contract'
  import Button from '$lib/components/ui/button/button.svelte'
  import {
    library,
    navigate,
    toggleExpand,
    toggleSort,
    toggleTree
  } from '$lib/stores/library.svelte'
  import { cn } from '$lib/utils/cn'

  let { onNewFolder }: { onNewFolder: () => void } = $props()

  const expanded = $derived(library.expanded)
  const children = $derived(library.children)
  const current = $derived(library.currentPath.toLowerCase())
  const sortLabel = $derived(library.sort === 'name' ? '按名称排序' : '按修改时间排序')

  const isActive = (path: string): boolean => current === path.toLowerCase()
</script>

<aside class="flex h-full w-[232px] shrink-0 flex-col border-r border-line bg-surface" aria-label="文件树">
  <!-- 顶端功能区：三个方形图标键，居中排布，文字说明交给悬浮气泡 -->
  <header class="flex h-11 shrink-0 items-center justify-center gap-1 border-b border-line px-2">
    <Button size="icon" class="text-muted-foreground" tooltip="新建目录" onclick={onNewFolder}>
      <FolderPlus class="size-[15px]" strokeWidth={1.9} />
    </Button>
    <Button size="icon" class="text-muted-foreground" tooltip={sortLabel} onclick={toggleSort}>
      <ArrowUpDown class="size-[15px]" strokeWidth={1.9} />
    </Button>
    <Button size="icon" class="text-muted-foreground" tooltip="收起文件树" onclick={toggleTree}>
      <PanelLeftClose class="size-[15px]" strokeWidth={1.9} />
    </Button>
  </header>

  <div class="min-h-0 flex-1 overflow-y-auto p-1.5">
    {#if !library.root}
      <p class="px-2 py-3 text-[11.5px] text-muted-foreground">未设置图像资源目录</p>
    {:else}
      <!-- 根目录固定在最上方，是整棵树的锚点 -->
      <div
        class={cn(
          'flex h-7 items-center gap-1 rounded-md pr-1.5 text-[12px]',
          isActive(library.root) ? 'bg-primary/10 text-primary' : 'text-foreground'
        )}
      >
        <span class="grid size-5 shrink-0 place-items-center text-muted-foreground/70">
          <FolderOpen class="size-[13px]" strokeWidth={1.9} />
        </span>
        <button
          class="min-w-0 flex-1 truncate text-left font-medium"
          onclick={() => void navigate(library.root)}
          aria-current={isActive(library.root) ? 'page' : undefined}
        >
          {library.rootName}
        </button>
      </div>

      {#snippet branch(folder: LibraryFolder, depth: number)}
        {@const open = expanded[folder.path] ?? false}
        {@const active = isActive(folder.path)}
        <div
          class={cn(
            'flex h-7 items-center gap-1 rounded-md pr-1.5 text-[12px]',
            active
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
          )}
          style="padding-left: {depth * 10}px"
        >
          {#if folder.folderCount > 0}
            <button
              class="grid size-5 shrink-0 place-items-center rounded transition-transform hover:bg-foreground/5"
              aria-label={open ? `收起 ${folder.name}` : `展开 ${folder.name}`}
              aria-expanded={open}
              onclick={() => void toggleExpand(folder.path)}
            >
              <ChevronRight
                class={cn('size-3 transition-transform', open && 'rotate-90')}
                strokeWidth={2}
              />
            </button>
          {:else}
            <!-- 没有子目录的节点留一个空位，文字缩进才不会参差 -->
            <span class="size-5 shrink-0" aria-hidden="true"></span>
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
            class="shrink-0 rounded-full bg-foreground/[0.06] px-1.5 py-px text-[10px] tabular-nums leading-[14px] text-muted-foreground"
          >
            {folder.imageCount}
          </span>
        </div>

        {#if open}
          {#each children[folder.path] ?? [] as child (child.path)}
            {@render branch(child, depth + 1)}
          {/each}
        {/if}
      {/snippet}

      {#each children[library.root] ?? [] as folder (folder.path)}
        {@render branch(folder, 0)}
      {/each}
    {/if}
  </div>
</aside>
