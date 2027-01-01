import type { ComponentProps } from 'react';
import { RadioGroup as Primitive } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn RadioGroup: arrow keys move between items; `name` submits with a form.
export function RadioGroup({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="radio-group"
      className={cn('grid gap-3', className)}
      {...props}
    />
  );
}

export function RadioGroupItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      data-slot="radio-group-item"
      className={cn(
        'grid aspect-square size-4 shrink-0 cursor-pointer place-items-center p-0 rounded-full border border-input bg-panel text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary',
        className,
      )}
      {...props}
    >
      <Primitive.Indicator
        data-slot="radio-group-indicator"
        className="flex size-full items-center justify-center after:block after:size-2 after:rounded-full after:bg-primary after:content-['']"
      />
    </Primitive.Item>
  );
}
