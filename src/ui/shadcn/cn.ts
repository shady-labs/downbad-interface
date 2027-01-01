import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// shadcn's class joiner: later utilities win over earlier ones they conflict with.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
