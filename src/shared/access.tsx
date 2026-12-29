import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loading } from '../ui/feedback.tsx';
import { guardRequest, makeRequest } from './http.ts';
import type { DemoSource } from './contracts.ts';

const channelName = 'downbad-access';
type Change = 'session' | 'keys' | 'proposals';

// No identifiers, cookies or tokens leave this tab. The receiving tab must
// re-check its own authority rather than trusting data from another window.
export function announceChange(change: Change) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage(change);
  channel.close();
}

export function useAccessChanges(
  kind: Change,
  enabled: boolean,
  reset: () => void,
) {
  const listening = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (!enabled || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(channelName);
    listening.current = channel;
    channel.onmessage = (event) => {
      if (event.data === kind) reset();
    };
    return () => {
      listening.current = null;
      channel.close();
    };
  }, [kind, enabled, reset]);
  // Broadcast from the listener itself so this tab keeps the optional
  // passkey step while other tabs immediately re-check the new session.
  return useCallback(() => {
    if (listening.current) listening.current.postMessage(kind);
    else announceChange(kind);
  }, [kind]);
}

export function useAccess(demo?: DemoSource, workspace?: string) {
  const [controller] = useState(() => new AbortController());
  const [message, setMessage] = useState<string>();
  const deny = useCallback(() => {
    controller.abort();
    setMessage(
      'Your access changed. Reopen the dashboard to verify your session and workspace.',
    );
  }, [controller]);
  useAccessChanges('session', !demo, deny);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && !demo) deny();
    };
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pageshow', restore);
      controller.abort();
    };
  }, [controller, demo, deny]);
  const request = useMemo(
    () => guardRequest(makeRequest(demo, workspace), controller.signal, deny),
    [demo, workspace, controller, deny],
  );
  const retire = useCallback(() => {
    if (controller.signal.aborted) return false;
    controller.abort();
    setMessage('');
    return true;
  }, [controller]);
  return { request, retire, deny, message };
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
