import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn.ts';

// shadcn Badge with the signal variants: healthy yellow, attention purple,
// down coral and info teal. Pair every badge with its text.
export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-(--radius-control) border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'bg-hover text-muted',
        healthy: 'bg-healthy-surface text-healthy-ink',
        attention: 'bg-accent text-accent-edge',
        destructive: 'bg-destructive-surface text-destructive',
        info: 'bg-teal-surface text-teal-ink',
        outline: 'border-border text-text',
      },
      dot: {
        true: "before:size-1.5 before:shrink-0 before:rounded-full before:bg-current before:content-['']",
        false: '',
      },
    },
    defaultVariants: { variant: 'default', dot: false },
  },
);

export function Badge({
  className,
  variant,
  dot,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, dot }), className)}
      {...props}
    />
  );
}
