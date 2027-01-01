import type { ComponentPropsWithRef } from 'react';
import { cn } from './cn.ts';

// shadcn's form fields, kept native so forms, validation and autofill behave
// as the browser intends. Size, padding and the phone font size come from the
// element rules in layout.css; these add the console's inset field.
const field =
  'min-h-11 appearance-none rounded-[2px] border-line-strong bg-background text-text shadow-[inset_2px_2px_0_var(--surface)] focus-visible:outline-(color:--console-purple)';

export function Input({
  className,
  type,
  ...props
}: ComponentPropsWithRef<'input'>) {
  if (type === 'checkbox')
    return (
      <input
        data-slot="checkbox"
        type="checkbox"
        className={cn(
          "inline-grid flex-none appearance-none place-content-center rounded-[1px] bg-background p-0 checked:before:size-[0.55rem] checked:before:bg-primary light:checked:before:bg-(--console-purple) checked:before:content-[''] checked:before:[clip-path:polygon(0_48%,35%_76%,100%_0,100%_34%,36%_100%,0_75%)] focus-visible:outline-(color:--console-purple)",
          className,
        )}
        {...props}
      />
    );
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        field,
        type === 'number' &&
          'appearance-[textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: ComponentPropsWithRef<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(field, className)}
      {...props}
    />
  );
}

// A native select with the browser's own arrow and keyboard behaviour; the
// styled listbox for short option sets is Dropdown in controls.tsx.
export function NativeSelect({
  className,
  ...props
}: ComponentPropsWithRef<'select'>) {
  return (
    <select
      data-slot="select"
      className={cn(field, 'appearance-auto truncate', className)}
      {...props}
    />
  );
}
