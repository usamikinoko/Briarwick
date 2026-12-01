import { tv, type VariantProps } from 'tailwind-variants'

/** 按钮的形态由变体决定，尺寸只描述高度与内边距。 */
export const buttonVariants = tv({
  base: [
    'inline-flex select-none items-center justify-center whitespace-nowrap rounded-md outline-none',
    'text-[12.5px] font-medium transition-colors',
    'focus-visible:ring-2 focus-visible:ring-ring/60',
    'disabled:pointer-events-none disabled:opacity-45'
  ],
  variants: {
    variant: {
      ghost: [
        'text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
        'data-[state=open]:bg-foreground/5 data-[state=open]:text-foreground'
      ],
      outline: 'border border-line text-foreground hover:border-line-strong hover:bg-foreground/5',
      solid: 'bg-primary text-primary-foreground hover:bg-primary/90',
      destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
    },
    size: {
      sm: 'h-7 gap-1 px-2',
      md: 'h-8 gap-1.5 px-3',
      icon: 'size-7'
    }
  },
  defaultVariants: {
    variant: 'ghost',
    size: 'sm'
  }
})

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant']
export type ButtonSize = VariantProps<typeof buttonVariants>['size']
