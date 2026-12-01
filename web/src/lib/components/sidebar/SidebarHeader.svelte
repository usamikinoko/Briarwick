<script lang="ts">
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close'
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open'
  import AppLogo from '$lib/components/brand/AppLogo.svelte'
  import Button from '$lib/components/ui/button/button.svelte'
  import { appConfig } from '$lib/stores/app-config.svelte'
  import { sidebar } from '$lib/stores/sidebar.svelte'
  import { cn } from '$lib/utils/cn'
</script>

<!-- 展开时是「图标 + 名称 + 版本 + 收起键」，收起时只留那个正方形按钮 -->
<div
  class={cn(
    'flex h-[52px] shrink-0 items-center border-b border-line',
    sidebar.collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
  )}
>
  {#if !sidebar.collapsed}
    <AppLogo class="size-7" />

    <div class="min-w-0 flex-1">
      <p class="truncate text-[13px] font-semibold leading-tight text-foreground">
        {appConfig.name}
      </p>
      <p class="mt-[3px] truncate font-mono text-[10px] leading-none tracking-tight text-muted-foreground">
        v{appConfig.version}
      </p>
    </div>
  {/if}

  <Button
    variant="ghost"
    size="icon"
    class="shrink-0 text-muted-foreground"
    aria-label={sidebar.collapsed ? '展开侧边栏' : '收起侧边栏'}
    title={sidebar.collapsed ? '展开侧边栏' : '收起侧边栏'}
    aria-expanded={!sidebar.collapsed}
    onclick={() => sidebar.toggle()}
  >
    {#if sidebar.collapsed}
      <PanelLeftOpen class="size-[15px]" strokeWidth={1.9} />
    {:else}
      <PanelLeftClose class="size-[15px]" strokeWidth={1.9} />
    {/if}
  </Button>
</div>
