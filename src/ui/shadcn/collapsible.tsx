import type { ComponentProps } from 'react';
import { Collapsible as Primitive } from 'radix-ui';
import { cn } from './cn.ts';
import { ChevronDownIcon } from './icons.tsx';

// shadcn Collapsible: an open/closed region whose trigger carries aria-expanded.
export function Collapsible(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="collapsible" {...props} />;
}

export function CollapsibleTrigger(
  props: ComponentProps<typeof Primitive.CollapsibleTrigger>,
) {
  return (
    <Primitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props} />
  );
}

export function CollapsibleContent(
  props: ComponentProps<typeof Primitive.CollapsibleContent>,
) {
  return (
    <Primitive.CollapsibleContent data-slot="collapsible-content" {...props} />
  );
}

// The one disclosure trigger: a quiet row with a chevron that turns when open.
// Pass className for width or alignment only.
export function DisclosureTrigger({
  className,
  children,
  ...props
}: ComponentProps<'button'>) {
  return (
    <Primitive.CollapsibleTrigger asChild>
      <button
        type="button"
        data-slot="disclosure-trigger"
        className={cn(
          'group inline-flex w-fit min-h-8.5 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-0 text-sm font-medium text-text outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50',
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDownIcon className="size-4 shrink-0 text-muted group-data-[state=open]:rotate-180 motion:transition-transform" />
      </button>
    </Primitive.CollapsibleTrigger>
  );
}
