<script lang="ts">
  import { cn } from '$lib/utils/cn'

  let { class: className = 'size-4' }: { class?: string } = $props()

  // 标题栏与侧边栏各有一个 logo，渐变 id 必须唯一，否则后者会引用到前者的定义
  const uid = $props.id()
</script>

<span class={cn('brand-mark', className)} aria-hidden="true">
  <svg viewBox="0 0 64 64" class="size-full">
    <defs>
      <linearGradient id="{uid}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#2c3157" />
        <stop offset="1" stop-color="#12121f" />
      </linearGradient>
      <linearGradient id="{uid}-flame" x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0" stop-color="#ffe9bb" />
        <stop offset="1" stop-color="#e8a45c" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" fill="url(#{uid}-bg)" />
    <path
      d="M32 11.5c7.7 8.4 11.5 14.4 11.5 19.9C43.5 40 38.4 45.2 32 45.2s-11.5-5.2-11.5-13.8c0-5.5 3.8-11.5 11.5-19.9Z"
      fill="url(#{uid}-flame)"
    />
  </svg>
</span>
