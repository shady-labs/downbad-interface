import type { ComponentProps } from 'react';
import { ToggleGroup as Primitive } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn ToggleGroup, outline variant, for segmented choices such as time
// ranges and filters. `type="single"` needs its value guarded against the
// empty string Radix sends when the pressed item is pressed again.
export function ToggleGroup({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="toggle-group"
      className={cn('flex w-fit flex-wrap items-center gap-1', className)}
      {...props}
    />
  );
}

export function ToggleGroupItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      data-slot="toggle-group-item"
      className={cn(
        'inline-flex min-h-8.5 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent bg-surface px-3 text-sm font-medium whitespace-nowrap text-text outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-teal-surface data-[state=on]:text-teal-ink data-[state=on]:shadow-pixel-sm data-[state=on]:pixel-tint-teal motion:transition-colors [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        className,
      )}
      {...props}
    />
  );
}
