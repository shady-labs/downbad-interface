import { useLayoutEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { brandName } from '../shared/brand.ts';
import { stateNames } from '../shared/statusSummary.ts';
export function Loading({
  label,
  inline = false,
}: {
  label?: string;
  inline?: boolean;
}) {
  return (
    <div
      className={
        'pixel-loader' + (inline ? ' inline-loader' : ' screen-loader')
      }
      role="status"
    >
      <span className="pixel-bot" aria-hidden="true" />
      <span>
        {label ?? (
          <>
            <strong>{brandName}</strong> is loading…
          </>
        )}
      </span>
    </div>
  );
}

export function Pill({
  state,
  children,
}: {
  state: string;
  children?: ReactNode;
}) {
  const tone =
    {
      online: 'operational',
      offline: 'down',
      warning: 'degraded',
      attention: 'degraded',
    }[state] ?? state;
  return (
    <span className={'pill ' + tone}>
      {children ?? stateNames[state] ?? state}
    </span>
  );
}

export function Modal({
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
        <button
          className="icon-button"
          type="button"
          onClick={close}
          aria-label="Close"
        >
          ×
        </button>
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

export function AccessState({
  message,
  admin,
}: {
  message: string;
  admin?: boolean;
}) {
  if (!message) return <Loading label="Updating access…" />;
  return (
    <main className="auth-content">
      <div className="auth-card">
        <h2>Check access</h2>
        <p role="alert">{message}</p>
        <a className="button primary" href={admin ? '/admin' : '/app?login'}>
          Reopen dashboard
        </a>
      </div>
    </main>
  );
}
