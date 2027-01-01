import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from './button.tsx';

// shadcn's Dialog API on the native <dialog>: showModal gives the top layer,
// focus containment and Escape without Radix Dialog's extra weight. Escape and
// the close button both call `close`, so the owner decides what closing means.
// An element marked data-initial-focus receives focus on open.
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const element = ref.current;
    element?.showModal();
    element?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      if (element?.open) element.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog-header">
        <h2 id={id}>{title}</h2>
        <Button
          variant="secondary"
          size="icon"
          type="button"
          onClick={close}
          aria-label="Close"
        >
          ×
        </Button>
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
