import { tv, type VariantProps } from 'tailwind-variants'

export const itemVariants = tv({
  base: [
    'flex cursor-default select-none items-center gap-2 rounded-[5px] px-2 py-1.5',
    'text-[13px] leading-none outline-none transition-colors',
    'data-[disabled]:pointer-events-none data-[disabled]:opacity-45'
  ],
  variants: {
    variant: {
      default: 'text-popover-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground',
      destructive:
        'text-destructive data-[highlighted]:bg-destructive/[0.14] data-[highlighted]:text-destructive'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
})

export type ItemVariant = VariantProps<typeof itemVariants>['variant']
