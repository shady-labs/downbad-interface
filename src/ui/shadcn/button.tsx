import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Button in the cartridge palette. Variants: primary (yellow, one per
// view), secondary, ghost for quiet row actions, danger, and plain. `size="sm"`
// is the compact control; phones raise it to a 44px target in dashboard.css.
// `asChild` puts the styles on a link. Public pages keep the .button classes in
// layout.css until this chunk fits their budget.
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-sm font-medium whitespace-nowrap cursor-pointer transition-colors active:not-disabled:border-current motion:active:scale-[0.98] disabled:cursor-default disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'border-[color:color-mix(in_srgb,var(--action-fill)_78%,var(--text))] bg-primary text-primary-foreground shadow-[2px_2px_0_var(--background)] hover:bg-primary-hover active:not-disabled:bg-primary-hover',
        secondary:
          'border-input bg-secondary text-secondary-foreground hover:border-line-strong hover:bg-hover',
        ghost: 'bg-transparent text-muted hover:bg-surface hover:text-text',
        danger: 'bg-destructive-surface text-destructive',
        plain: 'bg-transparent text-text hover:bg-surface',
      },
      size: {
        default: 'min-h-11 px-3.5 py-2',
        sm: 'min-h-8.5 px-2.5 py-1.5',
        icon: 'size-11 p-0 text-xl',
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
      data-variant={variant ?? 'secondary'}
      data-size={size ?? 'default'}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
