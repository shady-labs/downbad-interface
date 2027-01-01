import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn.ts';

// shadcn Alert for notices inside a page. It has no role of its own: pass
// role="alert" only for a failure that needs announcing, role="status" for
// progress. One column unless an icon leads, so bare text keeps its width.
const alertVariants = cva(
  'relative grid w-full grid-cols-1 items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm shadow-pixel has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current [&>svg~*]:col-start-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-card text-text',
        attention:
          'border-transparent bg-accent text-text pixel-tint-accent-edge',
        destructive:
          'border-transparent bg-destructive-surface text-destructive pixel-tint-destructive *:data-[slot=alert-description]:text-destructive',
        info: 'border-transparent bg-teal-surface text-text pixel-tint-teal',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Alert({
  className,
  variant,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export function AlertTitle({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('min-h-4 font-medium', className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'grid justify-items-start gap-1 text-sm text-muted [&_p]:leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}
