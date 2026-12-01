<script lang="ts">
  import type { LibraryImage } from '@ipc/contract'
  import { mediaUrl } from '$lib/utils/media'

  let {
    image,
    onMenu,
    onOpen
  }: {
    image: LibraryImage
    onMenu: (event: MouseEvent) => void
    onOpen: (image: LibraryImage) => void
  } = $props()

  let card = $state<HTMLDivElement | null>(null)
  let visible = $state(false)
  let loaded = $state(false)

  // 预览取 400px：卡片最宽也就两百出头，2x 屏刚好够清晰
  const preview = $derived(mediaUrl(image.path, 400, image.modifiedAt))
  // 底衬用同一张图的 48px 缩略图直接拉伸铺满：放大后的插值本身就是柔焦
  const backdrop = $derived(mediaUrl(image.path, 48, image.modifiedAt))

  /**
   * 自己判断是否进入视野，而不是交给 loading="lazy"。
   *
   * 原生懒加载遇到透明度的过渡会一直挂在待加载队列里，图永远不出来。
   * 这里先按几何位置直接判定一次（窗口被遮挡时 Chromium 不绘制，
   * IntersectionObserver 的回调也就不会来，只靠它首屏会空着），
   * 首屏之外的卡片再交给观察器，滚动到附近才给 src 赋值。
   */
  $effect(() => {
    const element = card
    if (!element || visible) return

    const rect = element.getBoundingClientRect()
    const margin = 480
    if (rect.height > 0 && rect.bottom > -margin && rect.top < window.innerHeight + margin) {
      visible = true
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        visible = true
        observer.disconnect()
      },
      { rootMargin: `${margin}px` }
    )

    observer.observe(element)
    return () => observer.disconnect()
  })

  /** 首屏内的卡片错峰淡入：视口内本就随机，逐个从透明浮现显得生动而不呆板。 */
  let enter = $state(false)
  $effect(() => {
    if (!visible) return
    const delay = Math.random() * 420
    const timer = setTimeout(() => (enter = true), delay)
    return () => clearTimeout(timer)
  })
</script>

<!--
  图像卡片：原图按比例缩放居中，四周留白用同一张图的模糊放大版填满。
  hover 时原图放大到 105%，底衬同步放大，让卡片像轻轻「浮」起来。
-->
<div
  bind:this={card}
  data-card="image"
  role="button"
  tabindex="0"
  aria-label={`查看 ${image.name}`}
  class="group relative aspect-square cursor-pointer overflow-hidden rounded-lg border border-line bg-muted/30 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50"
  onclick={() => onOpen(image)}
  onkeydown={(event) => event.key === 'Enter' && onOpen(image)}
  oncontextmenu={onMenu}
>
  {#if visible}
    <!-- 直接拉伸缩略图做底衬：拉伸后的插值天然柔化，不必再挂 filter 层 -->
    <div
      class="absolute inset-0 bg-cover bg-center opacity-45 transition-transform duration-300 ease-out group-hover:scale-[1.05]"
      style="background-image: url('{backdrop}')"
      aria-hidden="true"
    ></div>

    <img
      src={preview}
      alt={image.name}
      draggable="false"
      decoding="async"
      class="relative size-full object-contain transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.05]"
      class:opacity-0={!loaded || !enter}
      onload={() => (loaded = true)}
    />
  {/if}

  <!-- 文件名常驻底部，悬停时一并淡入深色底衬 -->
  <div
    class="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent px-2 pb-1.5 pt-6 transition-opacity duration-200 group-hover:from-black/65"
  >
    <p class="truncate text-[10.5px] leading-tight text-white/90">{image.name}</p>
  </div>
</div>
