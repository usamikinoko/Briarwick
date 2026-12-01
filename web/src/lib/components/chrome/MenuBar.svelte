<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import CircleX from '@lucide/svelte/icons/circle-x'
  import { bridge } from '$lib/bridge'
  import Button from '$lib/components/ui/button/button.svelte'
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu'

  const closeWindow = (): void => bridge.window.close()
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} class="pr-1.5">
        关于
        <ChevronDown class="size-3 opacity-60" strokeWidth={2.2} />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>

  <DropdownMenu.Content>
    <DropdownMenu.Item variant="destructive" onSelect={closeWindow}>
      <CircleX class="size-3.5" strokeWidth={2} />
      关闭 Briarwick
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
