import type { ComponentProps } from 'react';

// The few glyphs shadcn takes from lucide, drawn on the 16px console grid so
// no icon package is needed.
function Glyph({ d, ...props }: ComponentProps<'svg'> & { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={d} />
    </svg>
  );
}
export const CheckIcon = (props: ComponentProps<'svg'>) => (
  <Glyph d="M3 8.5l3 3 7-7" {...props} />
);
export const ChevronDownIcon = (props: ComponentProps<'svg'>) => (
  <Glyph d="M4 6l4 4 4-4" {...props} />
);
export const ChevronRightIcon = (props: ComponentProps<'svg'>) => (
  <Glyph d="M6 4l4 4-4 4" {...props} />
);
