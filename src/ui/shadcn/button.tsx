import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Button in the cartridge palette: yellow primary, tinted secondary,
// quiet text rows. `asChild` renders the styles on a link instead.
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-sm font-medium whitespace-nowrap cursor-pointer transition-colors outline-none focus-visible:ring-[2px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        secondary:
          'border-input bg-secondary text-secondary-foreground hover:bg-hover',
        ghost: 'bg-transparent text-muted hover:bg-surface hover:text-text',
        danger: 'bg-destructive-surface text-destructive',
      },
      size: {
        default: 'min-h-11 px-3.5',
        sm: 'min-h-8.5 px-2.5',
        icon: 'size-8',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'default' },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'button';
  return (
    <Component
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
