<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import { appConfig } from '$lib/stores/app-config.svelte'
  import { bridge } from '$lib/bridge'
  import Button from '$lib/components/ui/button/button.svelte'
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu'

  const closeWindow = (): void => bridge.window.close()
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} class="h-6 gap-1 px-2 text-[12px]">
        关于
        <ChevronDown class="size-3 opacity-55" strokeWidth={2.2} />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>

  <!-- 下拉宽度由内容决定，菜单项只有一行居中的文字 -->
  <DropdownMenu.Content>
    <DropdownMenu.Item variant="destructive" onSelect={closeWindow}>
      关闭 {appConfig.name}
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
