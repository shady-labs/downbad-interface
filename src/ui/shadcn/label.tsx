import type { ComponentProps } from 'react';
import { Label as Primitive } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Label: pairs with a control by htmlFor or by wrapping it.
export function Label({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="label"
      className={cn(
        'flex items-center gap-2 text-sm leading-snug font-medium select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
