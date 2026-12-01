<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui'
  import type { ComponentProps } from 'svelte'
  import { cn } from '$lib/utils/cn'

  type Props = ComponentProps<typeof DropdownMenuPrimitive.Content>

  let { class: className, sideOffset = 6, ...rest }: Props = $props()
</script>

<DropdownMenuPrimitive.Portal>
  <DropdownMenuPrimitive.Content
    {sideOffset}
    class={cn(
      'bw-menu-pop z-overlay w-fit overflow-hidden rounded-lg border border-line bg-popover p-1 text-popover-foreground shadow-lg shadow-black/[0.12] outline-none',
      className
    )}
    {...rest}
  />
</DropdownMenuPrimitive.Portal>
