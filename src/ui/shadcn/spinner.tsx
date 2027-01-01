import type { ComponentProps } from 'react';
import { cn } from './cn.ts';

// shadcn Spinner, drawn inline instead of lucide's Loader2. Reduced motion
// keeps it still; the label beside it carries the meaning.
export function Spinner({ className, ...props }: ComponentProps<'svg'>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      role="status"
      aria-label="Loading"
      className={cn('size-4 motion:animate-spin', className)}
      {...props}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}
