import type { ComponentProps } from 'react';
import { Checkbox as Primitive } from 'radix-ui';
import { cn } from './cn.ts';
import { CheckIcon } from './icons.tsx';

// shadcn Checkbox. Radix adds a hidden input inside a form, so FormData still
// carries `name` ("on" when checked) like a native checkbox.
export function Checkbox({
  className,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="checkbox"
      className={cn(
        'peer size-4 shrink-0 cursor-pointer rounded-[4px] border border-input bg-panel outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground motion:transition-colors',
        className,
      )}
      {...props}
    >
      <Primitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current"
      >
        <CheckIcon className="size-3.5" />
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
