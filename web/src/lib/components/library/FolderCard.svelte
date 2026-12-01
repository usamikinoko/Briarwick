<script lang="ts">
  import Folder from '@lucide/svelte/icons/folder'
  import type { LibraryFolder } from '@ipc/contract'

  let {
    folder,
    onOpen,
    onMenu
  }: {
    folder: LibraryFolder
    onOpen: (path: string) => void
    onMenu: (event: MouseEvent) => void
  } = $props()
</script>

<!-- 目录卡片同样占满一个正方形，与图像卡片保持同一节拍 -->
<button
  type="button"
  data-card="folder"
  class="group relative aspect-square overflow-hidden rounded-lg border border-line bg-muted/40 outline-none transition-colors hover:border-line-strong hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50"
  onclick={() => onOpen(folder.path)}
  oncontextmenu={onMenu}
>
  <span class="flex h-full w-full flex-col items-center justify-center gap-2 px-2">
    <Folder
      class="size-8 text-muted-foreground/55 transition-colors group-hover:text-muted-foreground/80"
      strokeWidth={1.2}
    />
    <span class="w-full truncate text-center text-[11.5px] text-foreground/80">{folder.name}</span>
  </span>

  <span
    class="absolute right-1.5 top-1.5 rounded-[4px] bg-surface/90 px-1 text-[10px] tabular-nums leading-[15px] text-muted-foreground ring-1 ring-line"
  >
    {folder.imageCount}
  </span>
</button>
