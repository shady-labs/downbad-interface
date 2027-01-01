import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Button in the cartridge palette. Three roles, none outlined:
// primary (yellow fill, one per view), secondary (surface fill) and tertiary
// (transparent, teal text). Ghost is for quiet icon and row actions, danger
// for destructive ones, plain for rows that are whole buttons. `size="sm"`
// is the compact control; phones raise it to a 44px target in dashboard.css.
// `asChild` puts the styles on a link. Public pages keep the .button classes in
// layout.css until this chunk fits their budget.
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-sm font-medium whitespace-nowrap cursor-pointer transition-colors motion:active:scale-[0.98] disabled:cursor-default disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:bg-primary-hover active:not-disabled:bg-primary-hover',
        secondary: 'bg-surface text-text hover:bg-hover',
        tertiary:
          'bg-transparent text-teal-ink hover:bg-teal-surface active:not-disabled:bg-teal-surface',
        ghost: 'bg-transparent text-muted hover:bg-surface hover:text-text',
        danger: 'bg-destructive-surface text-destructive',
        plain: 'bg-transparent text-text hover:bg-surface',
      },
      size: {
        default: 'min-h-10 px-4 py-2',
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
