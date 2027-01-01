import { useCallback, useEffect, useRef, useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { HttpError } from '../../shared/http.ts';
import { Brand } from '../../components/Brand.tsx';
import { CodeSnippet } from '../../components/forms.tsx';
import { DelhiSkyline } from './DelhiSkyline.tsx';
import { Consent, Invite } from './Consent.tsx';
import { Setup } from './Setup.tsx';
import {
  isProbePlatform,
  isReviewEntry,
  probePlatforms,
  probeRelease,
  probeReviewCommand,
  stage,
  type Link,
  type ProbePlatform,
} from './flow.ts';
import { Activity } from './Activity.tsx';
import { updatePilot, type Send } from './pilot.ts';

const unavailable =
  'The pilot is unavailable. No invitation can be accepted right now. If you expect access, check with the coordinator.';
const done = {
  deleted:
    'Device and active readings deleted. Run the verified probe’s remove command on the paired computer to uninstall it locally.',
  signed_out: 'Signed out. Stop the probe locally if still running.',
  denied:
    'Invitation declined. No device was paired. Remove the local identity if you created one.',
};
type Screen =
  PilotSession | { state: 'loading' | 'login' | 'unavailable' | 'finished' };
export function DelhiPilot({
  invitationEntry,
  takeLink,
}: {
  invitationEntry: boolean;
  takeLink: () => Link;
}) {
  const [platform, setPlatform] = useState<ProbePlatform>('windows');
  const [link, setLink] = useState<Link>(takeLink);
  const firstPair = useRef(link.kind === 'pair' ? link.value : null);
  const [screen, show] = useState<Screen>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const request = useRef<AbortController | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const updates = useRef<BroadcastChannel | null>(null);
  const session = 'session' in screen ? screen.session : undefined;
  const reviewOnly = 'session' in screen && screen.customerReviewOnly === true;
  const send: Send = useCallback(
    async (change) => {
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      setBusy(true);
      const { action } = change;
      const fallbackPair = action === 'status' ? firstPair.current : null;
      firstPair.current = null;
      if (action !== 'status') setMessage('');
      if (
        action === 'redeem' ||
        action === 'redeem-review' ||
        action === 'connect'
      )
        setLink({ kind: 'plain' });
      try {
        const data = await updatePilot(change, session, controller.signal);
        if (controller.signal.aborted) return;
        if (action !== 'status')
          updates.current?.postMessage(
            action === 'connect' ? 'connecting' : 'refresh',
          );
        if (!('session' in data)) {
          setMessage(
            reviewOnly && data.state === 'signed_out'
              ? 'Signed out of this review. Refresh to check your original pilot session.'
              : done[data.state],
          );
          show({ state: 'finished' });
          return;
        }
        if (session && session !== data.session && action !== 'redeem-review') {
          setMessage(
            'The active invitation changed in another tab. Reload to review.',
          );
          show({ state: 'unavailable' });
          return;
        }
        show(data);
        if (data.state !== 'setup' && data.state !== 'pairing')
          setLink({ kind: 'plain' });
        if (action === 'status') setMessage('');
        if (action === 'schedule') setMessage('Active hours saved.');
        if (action === 'promote')
          setMessage(
            'Ongoing hosting accepted. Finish installation on your PC.',
          );
        if (action === 'decline-promotion')
          setMessage('Your trial end time is unchanged.');
        if (action === 'accept-customer-scope')
          setMessage('Customer check scope accepted.');
        if (action === 'decline-customer-scope')
          setMessage('Customer check scope declined.');
        if (action === 'withdraw-customer-scope')
          setMessage('Customer check access withdrawn.');
        if (action === 'approve')
          setMessage('Pairing approved. A first result is still required.');
        if (action === 'resume')
          setMessage(
            'Resumed. Check that the program is also running locally.',
          );
        if (action === 'revoke')
          setMessage('Revoked. No new work will be issued.');
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = error instanceof HttpError ? error.status : 0;
        if (
          action === 'redeem-review' &&
          [400, 401, 403, 409, 410].includes(status)
        ) {
          show({ state: 'login' });
          setMessage(
            'The review link is invalid or expired. Open a fresh link from your paired probe.',
          );
        } else if (
          action === 'status' &&
          !session &&
          fallbackPair &&
          [401, 404].includes(status)
        ) {
          // Released workers open this path. A live pilot session always keeps
          // its existing pairing flow; the public flow makes its own auth check.
          location.replace('/community-probes/setup#pair=' + fallbackPair);
        } else if (status === 401) {
          show({ state: 'login' });
          if (session || action !== 'status')
            setMessage(
              'This invitation or session has expired. Ask the coordinator for help.',
            );
        } else if (action === 'status' && (status === 403 || status === 410)) {
          show({ state: 'unavailable' });
          setMessage(
            'This invitation or session is no longer valid. Ask the coordinator for help.',
          );
        } else if (
          action === 'redeem' &&
          [400, 403, 409, 410].includes(status)
        ) {
          show({ state: 'login' });
          setMessage(
            'This invite is invalid, expired or already used. Ask the coordinator for a fresh code.',
          );
        } else if (
          action === 'connect' &&
          [400, 403, 409, 410].includes(status)
        ) {
          setMessage(
            'Connection expired or already used. Stop and reopen the probe, then confirm the new code.',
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
    [session, reviewOnly],
  );
  const onLoad = useRef(send);
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('pninefive-pilot');
      updates.current = channel;
      // Publish no data. A change in another tab must retire stale controls,
      // especially after sign-out, deletion or a change of invite.
      channel.onmessage = (event) => {
        setLink({ kind: 'plain' });
        request.current?.abort();
        request.current = null;
        setBusy(false);
        show({ state: 'unavailable' });
        if (event.data === 'connecting') {
          setMessage('');
          void onLoad.current({ action: 'status' });
        } else {
          setMessage(
            'The pilot changed in another tab. Refresh to check your access.',
          );
        }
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
    const pending =
      screen.guided &&
      (screen.state === 'pairing' || screen.state === 'waiting');
    const timer = window.setInterval(refresh, pending ? 5000 : 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [send, screen]);
  const host = 'session' in screen ? screen : undefined;
  const current = stage(host, link);
  const steps = [
    'Quick test',
    'Accept invitation',
    'Download',
    'Connect this computer',
    'Contribute',
  ];
  const header = (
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
          {theme === 'light' ? 'Night' : 'Light'}
        </button>
      </div>
    </header>
  );
  if (
    reviewOnly ||
    isReviewEntry(
      link,
      invitationEntry,
      ['loading', 'login', 'unavailable'].includes(screen.state),
    )
  ) {
    return (
      <>
        {header}
        <main className="wrap grid gap-5 py-10 max-w-[45rem]">
          <h1 ref={title} tabIndex={-1}>
            Review your probe offer<b>.</b>
          </h1>
          <section className="panel p-6 below-35rem:p-4" aria-busy={busy}>
            {message && (
              <p role="status" className="mb-4">
                {message}
              </p>
            )}
            <fieldset disabled={busy}>
              {screen.state === 'loading' ? (
                <p role="status">Checking access…</p>
              ) : link.kind === 'review' ? (
                <div className="grid gap-3">
                  <p>
                    Continue with the link printed or opened by your paired
                    probe.
                  </p>
                  <button
                    className="primary justify-self-start"
                    onClick={() =>
                      send({ action: 'redeem-review', review: link.value })
                    }
                  >
                    Review offer
                  </button>
                </div>
              ) : host && reviewOnly ? (
                <div className="grid gap-4">
                  <Activity host={host} send={send} platform={platform} />
                  <a
                    href="/community-probes/offers#link"
                    className="w-fit underline"
                  >
                    Link a verified account for future offers
                  </a>
                </div>
              ) : (
                <ReviewAccess />
              )}
            </fieldset>
          </section>
          {!host && link.kind === 'plain' && screen.state !== 'loading' && (
            <a href="/delhi/pilot#invitation">
              Setting up a new probe? Open invitation setup
            </a>
          )}
        </main>
      </>
    );
  }
  return (
    <>
      {header}
      <main className="wrap grid gap-8 py-10 below-40rem:py-6 max-w-[69rem] grid-cols-[minmax(0,2fr)_minmax(0,3fr)] below-58rem:grid-cols-1">
        <div className="min-w-0">
          <div className="eyebrow">
            New Delhi <i /> Invite only
          </div>
          <h1 ref={title} tabIndex={-1}>
            delhi probe<b>.</b>
          </h1>
          <p>
            {host?.ongoing
              ? 'Ongoing hosting · leave at any time.'
              : host
                ? 'One PC. One connection. A trial of up to 24 hours.'
                : 'Your invitation sets the hosting terms.'}
          </p>
          <ol className="pilot-track" aria-label="Setup progress">
            {steps.map((label, i) => {
              const index = i + 1;
              const passed =
                index > 1 &&
                index < current &&
                (!host || host.state !== 'revoked' || !!host.lastAttempt);
              return (
                <li
                  key={label}
                  aria-label={label}
                  aria-current={index === current ? 'step' : undefined}
                  data-complete={passed}
                >
                  <span>{passed ? '✓' : '0' + index}</span>
                  {index === 1 ? (
                    <a href="/delhi" target="_blank" rel="noreferrer">
                      Quick test · optional ↗
                    </a>
                  ) : (
                    <strong>{label}</strong>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="mt-6 below-58rem:hidden">
            <DelhiSkyline />
          </div>
        </div>
        <div className="grid gap-4 min-w-0 self-start">
          <section
            className="panel p-6 below-35rem:p-4 min-w-0"
            aria-label="Pilot controls"
            aria-busy={busy}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
              <span className="eyebrow">Step 0{current} / 05</span>
              <span className="pixel-bot" aria-hidden="true" />
            </div>
            {link.kind === 'invalid' && (
              <p role="alert" className="mb-3">
                Incomplete link. Reopen the original invitation or restart the
                program.
              </p>
            )}
            {message && (
              <p role="status" className="mb-4 text-amber">
                {message}
              </p>
            )}
            <fieldset disabled={busy}>
              <label className="grid gap-2 mb-4">
                Computer running the probe
                <select
                  value={platform}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (isProbePlatform(value)) setPlatform(value);
                  }}
                >
                  {Object.entries(probePlatforms).map(([id, build]) => (
                    <option key={id} value={id}>
                      {build.label}
                    </option>
                  ))}
                </select>
              </label>
              {screen.state === 'loading' ? (
                <p role="status">Checking availability…</p>
              ) : screen.state === 'login' ? (
                <Invite send={send} link={link} platform={platform} />
              ) : screen.state === 'invited' ? (
                <Consent
                  key={screen.ongoing ? 'ongoing' : 'trial'}
                  host={screen}
                  platform={platform}
                  send={send}
                />
              ) : screen.state === 'setup' || screen.state === 'pairing' ? (
                <Setup
                  host={screen}
                  send={send}
                  link={link}
                  platform={platform}
                />
              ) : screen.state === 'unavailable' ? (
                <div className="grid gap-4">
                  <a className="justify-self-start" href="/delhi">
                    Run the optional quick test →
                  </a>
                  <button
                    className="justify-self-start"
                    onClick={() => send({ action: 'status' })}
                  >
                    Refresh
                  </button>
                </div>
              ) : 'session' in screen ? (
                <Activity host={screen} send={send} platform={platform} />
              ) : null}
            </fieldset>
          </section>
          {screen.state === 'login' || screen.state === 'unavailable' ? (
            <details>
              <summary>Already hosting in the background?</summary>
              <a href="/delhi/pilot">Review a probe offer</a>
              <p>
                Reopen the verified program to pause, resume or uninstall. Ask
                the coordinator to revoke access or delete data if you lose this
                session.
              </p>
            </details>
          ) : (
            <p>
              {host
                ? 'Lost access? Stop the program on your PC and ask the coordinator for help.'
                : 'No account needed. Your PC only contributes after you agree and connect it.'}
            </p>
          )}
        </div>
      </main>
    </>
  );
}

function ReviewAccess() {
  const [platform, setPlatform] = useState<ProbePlatform | null>(null);
  const release = platform ? probeRelease(platform) : null;
  return (
    <div className="grid gap-2">
      <p>
        Open this page in the browser you used to pair the probe, or get a fresh
        review link from the paired machine below.
      </p>
      <label className="grid gap-2">
        Paired probe platform
        <select
          value={platform ?? ''}
          onChange={(event) => {
            const value = event.target.value;
            setPlatform(isProbePlatform(value) ? value : null);
          }}
        >
          <option value="">Choose a platform</option>
          {Object.entries(probePlatforms).map(([id, build]) => (
            <option key={id} value={id}>
              {build.label}
            </option>
          ))}
        </select>
      </label>
      {platform && release && (
        <>
          <p>
            On the paired machine, use the account that paired it and run this
            in{' '}
            {release.os === 'Windows'
              ? 'PowerShell'
              : 'an interactive terminal'}
            . It downloads and verifies the review binary for {release.label}.
          </p>
          <CodeSnippet key={platform} code={probeReviewCommand(platform)} />
          <p>
            {release.os === 'Windows'
              ? 'The review opens in your browser.'
              : 'Open the private link printed in your terminal.'}{' '}
            <a href={release.guide} rel="noreferrer">
              Signed release and manual verification
            </a>
          </p>
        </>
      )}
    </div>
  );
}
