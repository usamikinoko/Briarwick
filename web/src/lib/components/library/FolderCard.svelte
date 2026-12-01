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

<!--
  目录卡片同样占满一个正方形，与图像卡片保持同一节拍。
  文件夹图标放大到视觉重心，名称贴着图标下沿，hover 时整套一起抬亮。
-->
<button
  type="button"
  data-card="folder"
  class="group relative aspect-square overflow-hidden rounded-lg border border-line bg-muted/40 outline-none transition-colors hover:border-line-strong hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50"
  onclick={() => onOpen(folder.path)}
  oncontextmenu={onMenu}
>
  <span class="flex h-full w-full flex-col items-center justify-center gap-2.5 px-2">
    <Folder
      class="size-12 text-muted-foreground/60 transition-colors group-hover:text-primary/70"
      strokeWidth={1.2}
    />
    <span
      class="w-full truncate text-center text-[12px] font-medium leading-tight text-foreground/85"
    >
      {folder.name}
    </span>
  </span>

  <span
    class="absolute right-2 top-2 rounded-[5px] bg-surface/90 px-1.5 text-[10.5px] tabular-nums leading-[17px] text-muted-foreground ring-1 ring-line"
  >
    {folder.imageCount}
  </span>
</button>
