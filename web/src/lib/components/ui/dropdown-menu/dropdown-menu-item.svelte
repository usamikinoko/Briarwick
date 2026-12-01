<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui'
  import type { ComponentProps } from 'svelte'
  import { cn } from '$lib/utils/cn'
  import { itemVariants, type ItemVariant } from './variants'

  type Props = ComponentProps<typeof DropdownMenuPrimitive.Item> & {
    variant?: ItemVariant
  }

  let { class: className, variant = 'default', ...rest }: Props = $props()
</script>

<DropdownMenuPrimitive.Item class={cn(itemVariants({ variant }), className)} {...rest} />
