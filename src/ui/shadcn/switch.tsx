import type { ComponentProps } from 'react';
import { Switch as Primitive } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Switch in the cartridge palette. Off: a quiet track with a muted
// thumb. On: the yellow track with a dark thumb. The thumb sits 2px inside the
// track so it never touches the edge; focus draws a thin ring close to it.
export function Switch({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-line-strong bg-surface p-0.5 outline-none hover:border-muted focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-[color:color-mix(in_srgb,var(--action-fill)_70%,var(--text))] data-[state=checked]:bg-primary motion:transition-colors',
        className,
      )}
      {...props}
    >
      <Primitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-3.5 rounded-full bg-muted data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:translate-x-0 motion:transition-[transform,background-color] motion:duration-150"
      />
    </Primitive.Root>
  );
}
