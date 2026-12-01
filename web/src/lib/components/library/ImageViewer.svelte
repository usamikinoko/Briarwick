<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
  import Button from '$lib/components/ui/button/button.svelte'
  import { copyImage } from '$lib/stores/library.svelte'
  import { imageViewer } from '$lib/stores/image-viewer.svelte'
  import { formatFileSize } from '$lib/utils/format'
  import { mediaUrl } from '$lib/utils/media'

  const image = $derived(imageViewer.image)

  // 原图地址与模糊背景地址：查看区要的是清晰度，背景要的是柔焦
  const full = $derived(image ? mediaUrl(image.path, 2048, image.modifiedAt) : '')
  const backdrop = $derived(image ? mediaUrl(image.path, 96, image.modifiedAt) : '')

  /** 缩放：25% 步长，默认 100%，最大 200%。 */
  const SCALE_MIN = 0.25
  const SCALE_MAX = 2
  const SCALE_STEP = 0.25

  let scale = $state(1)
  let offset = $state({ x: 0, y: 0 })

  // 拖拽平移的现场：按下时的落点与当时的偏移
  let drag = $state<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null)

  // 每次打开都回到默认 100%，避免上一次的缩放残留到下一张
  $effect(() => {
    image
    scale = 1
    offset = { x: 0, y: 0 }
  })

  function reset(): void {
    scale = 1
    offset = { x: 0, y: 0 }
  }

  /** 滚轮缩放：往上放大、往下缩小，步长 25%，不越界。 */
  function onWheel(event: WheelEvent): void {
    const direction = event.deltaY < 0 ? 1 : -1
    const next = Math.min(Math.max(scale + direction * SCALE_STEP, SCALE_MIN), SCALE_MAX)
    scale = next
  }

  function onPointerDown(event: PointerEvent): void {
    drag = {
      startX: event.clientX,
      startY: event.clientY,
      baseX: offset.x,
      baseY: offset.y
    }
  }

  function onPointerMove(event: PointerEvent): void {
    if (!drag) return
    offset = {
      x: drag.baseX + (event.clientX - drag.startX),
      y: drag.baseY + (event.clientY - drag.startY)
    }
  }

  function onPointerUp(): void {
    drag = null
  }

  /** 拖拽/缩放的辅助文案，随缩放档位变化。 */
  const scalePercent = $derived(Math.round(scale * 100))

  const canGoSmaller = $derived(scale > SCALE_MIN)
  const canGoLarger = $derived(scale < SCALE_MAX)

  function nudge(delta: number): void {
    scale = Math.min(Math.max(scale + delta, SCALE_MIN), SCALE_MAX)
  }

  /** 打开图片所在目录；复制直接走图库已有的复制逻辑。 */
  async function revealInFolder(): Promise<void> {
    if (!image) return
    const { bridge } = await import('$lib/bridge')
    await bridge.library.showInFolder(image.path)
  }

  async function copy(): Promise<void> {
    if (!image) return
    await copyImage(image.path)
  }
</script>

{#if image}
  <div
    class="fixed inset-0 z-viewer flex items-center justify-center bg-black/55 backdrop-blur-md"
    role="dialog"
    aria-modal="true"
    aria-label={`查看 ${image.name}`}
    tabindex="-1"
    onclick={(event) => {
      if (event.target === event.currentTarget) imageViewer.close()
    }}
    onkeydown={(event) => event.key === 'Escape' && imageViewer.close()}
  >
    <!--
      子窗口容器：主图像查看区 + 底部信息栏。
      不做顶部控制栏，关闭全靠点外部或 Esc，界面因此更干净。
    -->
    <div
      class="flex h-[82vh] w-[min(860px,88vw)] flex-col overflow-hidden rounded-xl border border-white/10 bg-surface shadow-2xl shadow-black/40"
    >
      <!-- 主图像查看区：模糊背景铺满，原图按缩放与平移居中 -->
      <div
        class="relative min-h-0 flex-1 overflow-hidden bg-neutral-950"
        style="background-image: url('{backdrop}'); background-size: cover; background-position: center; filter: blur(24px) saturate(1.1);"
        role="img"
        aria-label={`${image.name} 预览`}
        onwheel={onWheel}
        onpointerdown={onPointerDown}
        onpointermove={onPointerMove}
        onpointerup={onPointerUp}
        onpointerleave={onPointerUp}
      >
        <img
          src={full}
          alt={image.name}
          draggable="false"
          class="absolute left-1/2 top-1/2 max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] select-none object-contain transition-transform duration-75"
          style="transform: translate(-50%, -50%) translate({offset.x}px, {offset.y}px) scale({scale});"
        />
      </div>

      <!-- 底部信息栏：名称、体积、按钮区、缩放滑条 -->
      <div class="flex shrink-0 flex-col gap-2.5 border-t border-line bg-surface px-4 py-3">
        <div class="flex items-center gap-3">
          <p class="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">{image.name}</p>
          <span class="shrink-0 font-mono text-[11.5px] tabular-nums text-muted-foreground">
            {formatFileSize(image.size)}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <Button variant="outline" size="sm" onclick={() => void revealInFolder()}>
            <FolderOpen class="size-[13px]" strokeWidth={1.9} />
            打开图片位置
          </Button>
          <Button variant="outline" size="sm" onclick={() => void copy()}>
            <Copy class="size-[13px]" strokeWidth={1.9} />
            复制图像
          </Button>
          <Button variant="outline" size="sm" onclick={reset}>
            <RotateCcw class="size-[13px]" strokeWidth={1.9} />
            图像复位
          </Button>

          <!-- 缩放滑条：25% 步长，默认 100%，最大 200% -->
          <div class="ml-auto flex items-center gap-2">
            <button
              class="grid size-6 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-40"
              aria-label="缩小"
              disabled={!canGoSmaller}
              onclick={() => nudge(-SCALE_STEP)}
            >
              −
            </button>
            <input
              type="range"
              min={SCALE_MIN * 100}
              max={SCALE_MAX * 100}
              step={SCALE_STEP * 100}
              value={scalePercent}
              class="h-1 w-32 cursor-pointer accent-[hsl(var(--primary))]"
              aria-label="图像缩放"
              oninput={(event) => {
                scale = Number(event.currentTarget.value) / 100
              }}
            />
            <button
              class="grid size-6 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-40"
              aria-label="放大"
              disabled={!canGoLarger}
              onclick={() => nudge(SCALE_STEP)}
            >
              +
            </button>
            <span class="w-10 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
              {scalePercent}%
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
