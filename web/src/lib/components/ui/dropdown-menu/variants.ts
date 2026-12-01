import { tv, type VariantProps } from 'tailwind-variants'

/** 下拉菜单项：单行文字居中，不带图标与快捷键位，宽度随菜单内容自适应。 */
export const itemVariants = tv({
  base: [
    'flex cursor-default select-none items-center justify-center rounded-[5px] px-3 py-1.5',
    'text-[12.5px] leading-none outline-none transition-colors',
    'data-[disabled]:pointer-events-none data-[disabled]:opacity-45'
  ],
  variants: {
    variant: {
      default:
        'text-popover-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground',
      destructive:
        'text-destructive data-[highlighted]:bg-destructive/[0.1] data-[highlighted]:text-destructive'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
})

export type ItemVariant = VariantProps<typeof itemVariants>['variant']
