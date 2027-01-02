import type { ComponentProps } from 'react';
import { cn } from './cn.ts';

// shadcn Card. It keeps the `card` class so the paper grain and page rhythm
// in dashboard.css still apply.
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'card flex flex-col gap-3 rounded-xl border-0 bg-card py-4 text-text',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        // A container so a narrow card (a phone, or large text) drops its action
        // under the title instead of pushing it past the edge.
        'grid auto-rows-min grid-rows-[auto_auto] items-start gap-1 px-4 [container-type:inline-size] has-data-[slot=card-action]:grid-cols-[minmax(0,1fr)_auto]',
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<'h2'>) {
  return (
    <h2
      data-slot="card-title"
      className={cn('text-[.875rem] leading-snug font-semibold', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-sm text-muted', className)}
      {...props}
    />
  );
}

export function CardAction({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        'col-start-2 row-span-2 row-start-1 self-start justify-self-end [@container(max-width:22rem)]:col-start-1 [@container(max-width:22rem)]:row-span-1 [@container(max-width:22rem)]:row-start-3 [@container(max-width:22rem)]:justify-self-start',
        className,
      )}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-content"
      className={cn('px-4', className)}
      {...props}
    />
  );
}

export function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center gap-2 px-4', className)}
      {...props}
    />
  );
}
