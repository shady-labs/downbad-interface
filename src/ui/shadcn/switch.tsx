import type { ComponentProps } from 'react';
import { Switch as Primitive } from 'radix-ui';
import { cn } from './cn.ts';

// shadcn Switch in the cartridge palette. Off: a quiet track with a muted
// thumb. On: the yellow track with a dark thumb. The thumb sits 2px inside the
// track so it never touches the edge; focus draws a thin ring close to it.
const track =
  'inline-flex h-5 w-9 shrink-0 items-center rounded-(--radius-control) border border-line-strong bg-surface p-0.5 data-[state=checked]:border-transparent data-[state=checked]:bg-primary motion:transition-colors';
const thumb =
  'pointer-events-none block size-3.5 rounded-[1px] bg-muted data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:translate-x-0 motion:transition-[transform,background-color] motion:duration-150';

export function Switch({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="switch"
      className={cn(
        track,
        'peer cursor-pointer outline-none hover:bg-hover focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <Primitive.Thumb data-slot="switch-thumb" className={thumb} />
    </Primitive.Root>
  );
}

/** The switch's look without its button, for a control that is already
 *  interactive, such as a menu item with role="menuitemcheckbox". */
export function SwitchIndicator({ checked }: { checked: boolean }) {
  const state = checked ? 'checked' : 'unchecked';
  return (
    <span aria-hidden="true" data-state={state} className={track}>
      <span data-state={state} className={thumb} />
    </span>
  );
}
