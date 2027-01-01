import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from './button.tsx';

// shadcn's Dialog API on the native <dialog>: showModal gives the top layer,
// focus containment and Escape without Radix Dialog's extra weight. Escape and
// the close button both call `close`, so the owner decides what closing means.
// An element marked data-initial-focus receives focus on open.
// Focus goes back to what opened the dialog. A dialog opened from a menu item
// returns to the menu's trigger, because the item is gone once the menu closes.
function returnTarget(active: Element | null): HTMLElement | null {
  const menu = active?.closest('[role="menu"]');
  const trigger =
    menu?.id && document.querySelector('[aria-controls="' + menu.id + '"]');
  const target = trigger || active;
  return target instanceof HTMLElement ? target : null;
}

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
    const opener = returnTarget(document.activeElement);
    element?.showModal();
    element?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => {
      if (element?.open) element.close();
      if (opener?.isConnected) opener.focus();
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
