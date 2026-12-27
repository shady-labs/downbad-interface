import { useCallback, useEffect, useRef, useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { HttpError } from '../../shared/http.ts';
import { Brand } from '../../shared/Wordmark.tsx';
import { DelhiSkyline } from '../DelhiSkyline.tsx';
import { Consent, Invite } from './Consent.tsx';
import { Activity } from './Activity.tsx';
import { updatePilot, type Send } from './pilot.ts';

const unavailable = 'The pilot is unavailable. You can still run the three manual checks.';
const done = {
  deleted:
    'Device and active readings deleted. Stop the program and run .\\pninefive-probe-windows-amd64.exe remove on the PC.',
  signed_out: 'Signed out. Stop the probe locally if still running.',
  denied: 'Invitation declined. No device was paired. Remove the local identity if you created one.',
};
type Screen = PilotSession | { state: 'loading' | 'login' | 'unavailable' | 'finished' };
export function DelhiPilot() {
  const [screen, show] = useState<Screen>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const request = useRef<AbortController | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const updates = useRef<BroadcastChannel | null>(null);
  const session = 'session' in screen ? screen.session : undefined;
  const send: Send = useCallback(
    async (change) => {
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      setBusy(true);
      setMessage('');
      const { action } = change;
      try {
        const data = await updatePilot(change, session, controller.signal);
        if (controller.signal.aborted) return;
        if (action !== 'status') updates.current?.postMessage('refresh');
        if (!('session' in data)) {
          setMessage(done[data.state]);
          show({ state: 'finished' });
          return;
        }
        if (session && session !== data.session) {
          setMessage('The active invitation changed in another tab. Reload to review.');
          show({ state: 'unavailable' });
          return;
        }
        show(data);
        if (action === 'schedule') setMessage('Active hours saved.');
        if (action === 'approve') setMessage('Pairing approved. A first result is still required.');
        if (action === 'resume') setMessage('Resumed. Check that the program is also running locally.');
        if (action === 'revoke') setMessage('Revoked. No new work will be issued.');
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = error instanceof HttpError ? error.status : 0;
        if (status === 401) {
          show({ state: 'login' });
          if (session || action !== 'status')
            setMessage('This invitation or session has expired. Ask the coordinator for help.');
        } else if (action === 'status' && (status === 403 || status === 410)) {
          show({ state: 'unavailable' });
          setMessage('This invitation or session is no longer valid. Ask the coordinator for help.');
        } else if (action === 'redeem' && [400, 403, 409, 410].includes(status)) {
          show({ state: 'login' });
          setMessage(
            'This invite is invalid, expired or already used. Ask the coordinator for a fresh code.',
          );
        } else if (action === 'approve' && [400, 403].includes(status)) {
          setMessage(
            'Pairing wasn’t approved. Check the public ID on the invited PC or reload to verify access.',
          );
        } else {
          show({ state: 'unavailable' });
          setMessage(
            action === 'status'
              ? unavailable
              : 'Unable to confirm this change. Stop the program locally if necessary, then refresh to check the current state.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          request.current = null;
          setBusy(false);
          if (action !== 'status') title.current?.focus();
        }
      }
    },
    [session],
  );
  const onLoad = useRef(send);
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('pninefive-pilot');
      updates.current = channel;
      // Publish no data. A change in another tab must retire stale controls,
      // especially after sign-out, deletion or a change of invite.
      channel.onmessage = () => {
        request.current?.abort();
        request.current = null;
        setBusy(false);
        show({ state: 'unavailable' });
        setMessage('The pilot changed in another tab. Refresh to check your access.');
      };
    }
    onLoad.current({ action: 'status' });
    return () => {
      updates.current?.close();
      request.current?.abort();
      request.current = null;
    };
  }, []);
  useEffect(() => {
    if (!('session' in screen)) return;
    // Do not keep a timed-out invitation or an old tab's activity on screen.
    const refresh = () => {
      if (document.visibilityState === 'visible') send({ action: 'status' });
    };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [send, screen]);
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between gap-3 py-4 flex-wrap">
          <Brand />
          <button
            onClick={() => {
              const t = theme === 'light' ? 'graphite' : 'light';
              document.documentElement.dataset.theme = t;
              setTheme(t);
            }}
          >
            {theme === 'light' ? 'Graphite' : 'Light'}
          </button>
        </div>
      </header>
      <main className="wrap grid gap-8 py-10 below-40rem:py-6 max-w-[69rem] grid-cols-[minmax(0,2fr)_minmax(0,3fr)] below-58rem:grid-cols-1">
        <div className="min-w-0">
          <div className="eyebrow">
            New Delhi <i /> Invite only
          </div>
          <h1 ref={title} tabIndex={-1}>
            private pilot<b>.</b>
          </h1>
          <p>
            Volunteer one PC for a time-limited network test. This never connects a workspace, monitoring
            agent or AI assistant.
          </p>
          <div className="my-6 below-58rem:hidden">
            <DelhiSkyline />
          </div>
          <a className="inline-block mt-4" href="/delhi">
            ← Manual checks
          </a>
        </div>
        <div className="grid gap-4 min-w-0 self-start">
          <section className="panel p-6 below-35rem:p-4 min-w-0" aria-label="Pilot controls" aria-busy={busy}>
            {message && (
              <p role="status" className="mb-4 text-amber">
                {message}
              </p>
            )}
            <fieldset disabled={busy}>
              {screen.state === 'loading' ? (
                <p role="status">Checking availability…</p>
              ) : screen.state === 'login' ? (
                <Invite send={send} />
              ) : screen.state === 'invited' ? (
                <Consent host={screen} send={send} />
              ) : screen.state === 'unavailable' ? (
                <button onClick={() => send({ action: 'status' })}>Refresh</button>
              ) : 'session' in screen ? (
                <Activity host={screen} send={send} />
              ) : null}
            </fieldset>
          </section>
          <p>
            Lost access? Stop the program on the PC and ask the coordinator to revoke or delete the device.
            Never send them an invite code or private key.
          </p>
        </div>
      </main>
    </>
  );
}
