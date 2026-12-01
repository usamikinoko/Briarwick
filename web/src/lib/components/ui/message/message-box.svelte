<script lang="ts">
  import CircleAlert from '@lucide/svelte/icons/circle-alert'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import Info from '@lucide/svelte/icons/info'
  import X from '@lucide/svelte/icons/x'
  import { dismissMessage, type MessageItem } from '$lib/stores/message.svelte'
  import { cn } from '$lib/utils/cn'

  let { item }: { item: MessageItem } = $props()

  const Icon = $derived(
    item.tone === 'success' ? CircleCheck : item.tone === 'error' ? CircleAlert : Info
  )

  /**
   * 入场靠的是一帧之后再摊开高度。
   *
   * 首帧必须停在 0fr，否则浏览器会把「已经摊开」当成初始值，动画无从播起；
   * 用 rAF 而不是 setTimeout，是为了和真正绘制对齐。
   */
  let open = $state(false)
  $effect(() => {
    const frame = requestAnimationFrame(() => {
      open = true
    })
    return () => cancelAnimationFrame(frame)
  })

  const shown = $derived(open && !item.leaving)

  /**
   * 计时：一分钟内读到十分之一秒，同步这种活儿常常一两秒就结束，
   * 只显示 mm:ss 会一直是 00:00，看起来像没在计时。
   */
  const elapsedText = $derived.by(() => {
    if (item.elapsed < 60_000) return `${(item.elapsed / 1000).toFixed(1)}s`
    const total = Math.floor(item.elapsed / 1000)
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  })

  const determinate = $derived(item.progress !== null)
  const width = $derived(`${Math.round(Math.min(Math.max(item.progress ?? 0, 0), 1) * 1000) / 10}%`)
</script>

<!--
  外层只负责高度：0fr → 1fr 是一段可插值的高度过渡，卡片进场时把上面的
  逐条推上去，退场时再把位置让回来，堆叠因此是连贯的而不是跳变的。
-->
<div
  class="grid transition-[grid-template-rows] duration-200 ease-out"
  style="grid-template-rows: {shown ? '1fr' : '0fr'}"
>
  <div class="min-h-0 overflow-hidden">
    <div
      class={cn(
        'relative mb-2 overflow-hidden rounded-lg border border-line bg-surface',
        'shadow-[0_1px_3px_rgba(0,0,0,0.06),0_4px_12px_-2px_rgba(0,0,0,0.08)]',
        'transition-[opacity,transform] duration-200 ease-out',
        shown ? 'translate-y-0 opacity-100' : 'translate-y-[6px] opacity-0'
      )}
    >
      <div class="flex items-start gap-2.5 py-2.5 pl-3 pr-2">
        <span class="mt-[1px] shrink-0">
          <Icon
            class={cn(
              'size-[14px]',
              item.tone === 'error'
                ? 'text-destructive'
                : item.tone === 'success'
                  ? 'text-primary'
                  : 'text-muted-foreground'
            )}
            strokeWidth={2}
          />
        </span>

        <div class="min-w-0 flex-1">
          <div class="flex items-baseline gap-2">
            <p class="min-w-0 truncate text-[12.5px] font-medium text-foreground">{item.title}</p>
            {#if item.timing || item.elapsed > 0}
              <span
                class="ml-auto shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground"
              >
                {elapsedText}
              </span>
            {/if}
          </div>

          {#if item.description}
            <p
              class="mt-1 whitespace-pre-line break-words text-[11.5px] leading-[17px] text-muted-foreground"
            >
              {item.description}
            </p>
          {/if}
        </div>

        <button
          class="grid size-5 shrink-0 place-items-center rounded-[4px] text-muted-foreground/60 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          aria-label="关闭提示"
          onclick={() => dismissMessage(item.id)}
        >
          <X class="size-[12px]" strokeWidth={2.2} />
        </button>
      </div>

      <!-- 进度条与停留时长同源：确定进度走宽度，倒计时走缩放 -->
      {#if determinate || item.duration > 0}
        <div class="absolute inset-x-0 bottom-0 h-[2px] bg-foreground/[0.07]">
          {#if determinate}
            <div
              class="h-full bg-primary/80 transition-[width] duration-200 ease-out"
              style="width: {width}"
            ></div>
          {:else}
            <div
              class="bw-msg-countdown h-full w-full bg-primary/60"
              style="animation-duration: {item.duration}ms"
            ></div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>
