import { useLayoutEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { brandName } from '../shared/brand.ts';
import { stateNames } from '../shared/statusSummary.ts';
/* One heartbeat on a handheld screen: a stepped trace a short yellow blip runs along. */
const pulseTrace = 'M0 14H30V10H36V20H42V4H48V14H56V12H62V14H96';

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
      <svg
        className="pixel-pulse"
        viewBox="0 0 96 24"
        width="96"
        height="24"
        aria-hidden="true"
      >
        <path d={pulseTrace} pathLength="100" />
        <path d={pulseTrace} pathLength="100" />
      </svg>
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

// A word only when something is wrong. Healthy items carry no pill, as on
// Monitors; screen readers still hear the state.
export function ProblemPill({
  state,
  children,
}: {
  state: string;
  children?: ReactNode;
}) {
  return state === 'operational' || state === 'online' ? (
    <span className="sr-only">{children ?? stateNames[state] ?? state}</span>
  ) : (
    <Pill state={state}>{children}</Pill>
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
