<script lang="ts">
  import { appConfig } from '$lib/stores/app-config.svelte'
  import { bridge } from '$lib/bridge'
  import Button from '$lib/components/ui/button/button.svelte'
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu'

  const closeWindow = (): void => bridge.window.close()

  /** 关于面板还没做，先把入口挂上，事件留空。 */
  const openAbout = (): void => {
    // 待接入「关于 Briarwick」信息面板
  }
</script>

<DropdownMenu.Root>
  <!-- 触发按钮只有文字，不带下箭头：标题栏要尽量安静 -->
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} class="h-6 px-2 text-[12px]">关于</Button>
    {/snippet}
  </DropdownMenu.Trigger>

  <!-- 下拉宽度由内容决定，菜单项只有一行居中的文字 -->
  <DropdownMenu.Content>
    <DropdownMenu.Item onSelect={openAbout}>关于 {appConfig.name}</DropdownMenu.Item>
    <DropdownMenu.Item variant="destructive" onSelect={closeWindow}>
      关闭 {appConfig.name}
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
