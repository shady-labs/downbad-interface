import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useDocumentTheme } from '../../shared/preferences.ts';
import { useResource } from '../../shared/useResource.ts';
import { errorMessage, HttpError } from '../../shared/http.ts';
import { CommunityHeader, probeSupport } from './CommunityLanding.tsx';
import {
  changeProbe,
  hasFreshSuccess,
  communityRequest,
  readProbe,
  setupPath,
  statusPath,
  type Change,
  type Probe,
} from './communityEnrollment.ts';
import {
  isProbePlatform,
  probePlatforms,
  probeRelease,
  type ProbePlatform,
} from './flow.ts';
import { localTime } from './pilot.ts';

const Login = lazy(() => import('../login/Login.tsx'));

export function CommunityProbe({
  locator: initialLocator,
  showsStatus,
  invalidLink,
}: {
  locator: string | null;
  showsStatus: boolean;
  invalidLink: boolean;
}) {
  useDocumentTheme();
  const [locator, setLocator] = useState(initialLocator);
  const [wantsOngoing, setWantsOngoing] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [viewStatus, setViewStatus] = useState(showsStatus);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [poll, setPoll] = useState(0);
  const change = useRef<AbortController | null>(null);
  const load = useCallback(async (signal: AbortSignal) => {
    const view = await readProbe(signal);
    signal.throwIfAborted();
    const state = view.probe?.state;
    setPoll(
      state === 'connecting'
        ? 5000
        : state && state !== 'expired' && state !== 'declined'
          ? 30000
          : 0,
    );
    return view;
  }, []);
  const resource = useResource(load, 0, poll);
  useEffect(() => () => change.current?.abort(), []);

  async function send(command: Change) {
    if (change.current) return;
    const controller = new AbortController();
    change.current = controller;
    setBusy(true);
    setMessage('');
    const state = resource.data?.probe?.state;
    try {
      await changeProbe(command, controller.signal);
      if (controller.signal.aborted) return;
      if (command.action === 'connect') {
        setLocator(null);
        setViewStatus(true);
        history.replaceState(null, '', statusPath);
      }
      if (command.action === 'remove') {
        setLocator(null);
        setViewStatus(true);
        history.replaceState(null, '', statusPath);
        setMessage(
          state === 'pending' || state === 'connecting'
            ? 'Application withdrawn. Stop the probe on the computer.'
            : state === 'declined'
              ? 'Decision cleared.'
              : 'Pairing removed. Stop or uninstall the probe on the computer.',
        );
      }
      resource.refresh();
    } catch (error) {
      if (controller.signal.aborted) return;
      if (
        command.action === 'connect' &&
        error instanceof HttpError &&
        error.status === 410
      )
        setLocator(null);
      setMessage(errorMessage(error));
      resource.refresh();
    } finally {
      if (!controller.signal.aborted) {
        change.current = null;
        setBusy(false);
      }
    }
  }

  if (signIn)
    return (
      <ProbeLogin
        refresh={resource.refresh}
        complete={() => setSignIn(false)}
      />
    );
  if (resource.status === 'loading')
    return (
      <ProbePage title="connect a probe">
        <p role="status">Loading…</p>
      </ProbePage>
    );
  if (resource.status === 'failed')
    return (
      <ProbePage title="community probes">
        <p role="alert">Couldn’t load your probe. Try again in a moment.</p>
        <button className="w-fit" type="button" onClick={resource.refresh}>
          Try again
        </button>
      </ProbePage>
    );

  const { applicationsOpen, atCapacity, signedIn, probe } = resource.data;
  if (probe)
    return (
      <ProbeStatus
        probe={probe}
        atCapacity={atCapacity}
        send={send}
        busy={busy}
        message={message}
      />
    );
  if (!applicationsOpen && !viewStatus)
    return (
      <ProbePage title="applications are closed">
        {!signedIn && (
          <ProbeSignIn
            label="Sign in to check pilot access"
            signIn={() => setSignIn(true)}
            refresh={resource.refresh}
          />
        )}
        <a className="w-fit underline" href="/delhi#p1">
          Try a quick test
        </a>
      </ProbePage>
    );
  if (atCapacity && !viewStatus)
    return (
      <ProbePage title="trial capacity reached">
        <p>
          Try again later. If your pairing window has ended, reopen the probe
          for a fresh code.
        </p>
        <button className="w-fit" type="button" onClick={resource.refresh}>
          Check availability
        </button>
      </ProbePage>
    );
  if (!signedIn)
    return (
      <ProbePage
        title={
          locator
            ? 'confirm this machine'
            : viewStatus
              ? 'your probe'
              : 'connect a probe'
        }
      >
        <p>Sign in or create an account to continue.</p>
        <ProbeSignIn
          label="Continue with a passkey"
          signIn={() => setSignIn(true)}
          refresh={resource.refresh}
        />
      </ProbePage>
    );
  if (locator)
    return (
      <ProbePage
        title="confirm this machine"
        description="Confirm only if you opened the probe yourself and both codes match."
      >
        <code className="w-fit break-all border border-(--line-strong) px-4 py-2 text-lg text-(--console-purple)">
          {locator.slice(0, 8)}
        </code>
        <p>
          Your probe will check <code>pninefive.xyz/health</code> from your
          public IP at most once every five minutes for 24 hours after pairing.
          The trial reserves up to 128 MiB including polls. Metered charges may
          apply.
        </p>
        <p>
          Pause or remove it on your probe page, or stop the program locally.
          Checks pause at the cutoff for review. Customer checks need separate
          consent.
        </p>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={wantsOngoing}
            onChange={(event) => setWantsOngoing(event.currentTarget.checked)}
          />
          <span>
            Keep hosting this health check if approved. I can stop at any time.
            Background setup still needs my permission on this computer.
          </span>
        </label>
        <button
          type="button"
          className="primary w-fit"
          disabled={busy}
          onClick={() =>
            void send({ action: 'connect', locator, wantsOngoing })
          }
        >
          {busy ? 'Connecting…' : 'Connect this machine'}
        </button>
        {message && <p role="alert">{message}</p>}
      </ProbePage>
    );
  if (viewStatus)
    return (
      <ProbePage title="your probe">
        <p role="status">
          {message ||
            'No probe connected. If your pairing window ended, reopen the probe for a fresh code.'}
        </p>
        {applicationsOpen && (
          <a className="w-fit underline" href={setupPath}>
            Connect a probe
          </a>
        )}
      </ProbePage>
    );
  return <Download expired={invalidLink} message={message} />;
}

export function ProbeLogin({
  refresh,
  complete,
}: {
  refresh: () => void;
  complete: () => void;
}) {
  return (
    <Suspense
      fallback={
        <ProbePage title="sign in">
          <p>Loading sign-in…</p>
        </ProbePage>
      }
    >
      <Login
        request={communityRequest}
        announceSession={refresh}
        complete={complete}
        admin={false}
        initialLogin
        passkeyOnly
      />
    </Suspense>
  );
}
export function ProbeSignIn({
  label,
  signIn,
  refresh,
}: {
  label: string;
  signIn(): void;
  refresh(): void;
}) {
  useEffect(() => {
    const resume = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, [refresh]);
  return (
    <div className="grid gap-4">
      <button type="button" className="primary w-fit" onClick={signIn}>
        {label}
      </button>
      <details>
        <summary>Sign in with email or GitHub</summary>
        <div className="mt-3 grid gap-3">
          <p>Return here once you’re signed in.</p>
          <a
            className="w-fit underline"
            href="/app?login"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open sign-in in a new tab
          </a>
          <button type="button" className="w-fit" onClick={refresh}>
            Check sign-in
          </button>
        </div>
      </details>
    </div>
  );
}

export function ProbePage({
  title,
  description = '',
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [title]);
  return (
    <>
      <CommunityHeader />
      <main className="wrap grid grid-cols-1 items-start gap-[clamp(1.5rem,6vw,5.6rem)] py-[clamp(2.1rem,8vw,7.25rem)] md:grid-cols-2">
        <div className="min-w-0">
          <a className="text-muted underline" href="/community-probes">
            ← Community probes
          </a>
          <h1
            ref={heading}
            tabIndex={-1}
            className="[overflow-wrap:anywhere] font-[850] text-[length:clamp(2.4rem,5.2vw,5.4rem)] focus:outline-none"
          >
            {title}
            <b>.</b>
          </h1>
          {description && (
            <p className="max-w-[33em] text-base">{description}</p>
          )}
        </div>
        <section className="panel grid min-w-0 gap-4 break-words p-[clamp(1rem,3vw,2.4rem)]">
          {children}
        </section>
      </main>
    </>
  );
}

function Download({ expired, message }: { expired: boolean; message: string }) {
  const [platform, setPlatform] = useState<ProbePlatform | null>(null);
  const release = platform && probeRelease(platform);
  return (
    <ProbePage
      title="connect a probe"
      description="Use the computer that will run your probe. It opens your browser to confirm pairing."
    >
      {(expired || message) && (
        <p role="alert">
          {message ||
            'That link is invalid. Open the probe again for a new code.'}
        </p>
      )}
      <label htmlFor="probe-platform" className="font-semibold">
        Computer running the probe
      </label>
      <select
        id="probe-platform"
        value={platform ?? ''}
        className="min-h-10 min-w-0 rounded-(--radius-control) border border-(--line-strong) bg-background px-2"
        onChange={(event) => {
          const value = event.currentTarget.value;
          setPlatform(isProbePlatform(value) ? value : null);
        }}
      >
        <option value="">Choose your platform</option>
        {Object.entries(probePlatforms).map(([key, item]) => (
          <option key={key} value={key}>
            {item.label}
          </option>
        ))}
      </select>
      {release ? (
        <>
          <a
            className="button primary w-fit max-w-full"
            href={release.directory + release.filename}
            rel="noreferrer"
          >
            Download for {release.label}
          </a>
          {platform === 'windows' ? (
            <p>
              Open the <code>.exe</code> as a standard user. Keep its window
              open.
            </p>
          ) : (
            <div className="min-w-0">
              <p>
                In Terminal, open the folder containing the download and run:
              </p>
              <code className="mt-2 block break-all">
                chmod 700 ./{release.filename}
              </code>
              <code className="block break-all">
                ./{release.filename} connect
              </code>
            </div>
          )}
          <a
            className="w-fit text-muted underline"
            href={release.guide}
            rel="noreferrer"
          >
            Verify the signature before opening
          </a>
          {platform !== 'windows' && (
            <details className="border-t pt-3">
              <summary>Installing over SSH?</summary>
              <p className="mt-2">
                Add <code>--headless</code> to <code>connect</code>. Open the
                displayed link in your browser.
              </p>
            </details>
          )}
        </>
      ) : (
        <button className="primary w-fit opacity-50" type="button" disabled>
          Download probe
        </button>
      )}
    </ProbePage>
  );
}

function ProbeStatus({
  probe,
  atCapacity,
  busy,
  message,
  send,
}: {
  probe: Probe;
  atCapacity: boolean;
  busy: boolean;
  message: string;
  send: (change: Change) => Promise<void>;
}) {
  const { id, state, checks, lastCheck, trialEnds, ongoing, wantsOngoing } =
    probe;
  if (state === 'declined')
    return (
      <ProbePage title="application declined">
        <p>
          For help or an appeal,{' '}
          <a className="underline" href={probeSupport}>
            contact a maintainer privately
          </a>
          .
        </p>
        <button
          className="w-fit"
          type="button"
          disabled={busy}
          onClick={() => void send({ action: 'remove', id })}
        >
          Clear decision
        </button>
        {message && <p role="alert">{message}</p>}
      </ProbePage>
    );

  const title =
    state === 'connecting'
      ? atCapacity
        ? 'trial capacity reached'
        : 'connecting your probe'
      : state === 'pending'
        ? 'waiting for review'
        : 'your probe';
  const labels = {
    connecting: 'Connecting',
    pending: 'Pending review',
    trial: '24-hour trial',
    'awaiting-review': 'Awaiting review',
    approved: 'Approved · confirmation needed',
    retest: 'Another trial requested',
    running: hasFreshSuccess(probe, Math.floor(Date.now() / 1000))
      ? 'Online'
      : lastCheck
        ? 'Waiting for a fresh check'
        : 'Approved · waiting for first check',
    paused: 'Paused',
    expired: 'Trial ended',
  };
  const active = state === 'running' || state === 'paused' || state === 'trial';
  const awaiting =
    state === 'connecting' ||
    state === 'pending' ||
    state === 'awaiting-review';
  const descriptions = {
    connecting: atCapacity
      ? 'Keep the probe open while your code is valid. If it expires, reopen the probe for a fresh code.'
      : 'Keep the probe open to finish pairing.',
    trial:
      'Leave the probe open to collect readings. Checks pause automatically at the cutoff.',
    'awaiting-review':
      'Checks are paused. A maintainer can review your results for up to 24 hours after the trial ends.',
    approved:
      'Keep checking pninefive health from this computer until you pause or remove it. Customer checks need a separate decision.',
    retest:
      'Checks are paused. You can try the same 24-hour health check again with this pairing or remove it.',
    pending:
      'Checks start after review. If you close the probe, reopen it on the same computer before the trial ends.',
    expired:
      'Remove this pairing to start over. Stop the worker, run its remove command, then reopen it.',
    running: 'See what your probe has reported and manage its access.',
    paused: 'Resume here and keep the probe running on the computer.',
  };
  return (
    <ProbePage title={title} description={descriptions[state]}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base">My probe</h2>
        <span className="border border-(--line-strong) px-2 py-1" role="status">
          {labels[state]}
        </span>
      </div>
      <dl className="m-0 divide-y divide-(--line) border-t border-(--line)">
        <div className="flex flex-wrap justify-between gap-2 py-2">
          <dt>Last accepted check</dt>
          <dd>{lastCheck ? localTime(lastCheck) : 'None yet'}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 py-2">
          <dt>Accepted checks · 24h</dt>
          <dd>{checks}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 py-2">
          <dt>Check target</dt>
          <dd>pninefive health</dd>
        </div>
        {lastCheck > 0 && (
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt>Last successful check</dt>
            <dd>
              {probe.lastSuccess
                ? localTime(probe.lastSuccess)
                : 'None recorded'}
            </dd>
          </div>
        )}
        {trialEnds > 0 && state !== 'connecting' && (
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt>
              {state === 'trial' || state === 'paused' || state === 'running'
                ? 'Trial ends'
                : 'Trial cutoff'}
            </dt>
            <dd>{localTime(trialEnds)}</dd>
          </div>
        )}
      </dl>
      {active && (
        <button
          className="w-fit"
          type="button"
          disabled={busy}
          onClick={() =>
            void send({ action: state === 'paused' ? 'resume' : 'pause', id })
          }
        >
          {state === 'paused' ? 'Resume probe' : 'Pause probe'}
        </button>
      )}
      {state === 'awaiting-review' && (
        <>
          <p>
            {probe.paused
              ? 'Your pause stays in effect after approval.'
              : 'You can keep the probe paused even if approved.'}
          </p>
          <button
            className="w-fit"
            disabled={busy}
            onClick={() =>
              void send({ action: probe.paused ? 'resume' : 'pause', id })
            }
          >
            {probe.paused ? 'Clear pause' : 'Pause ongoing checks'}
          </button>
        </>
      )}
      {(state === 'retest' || state === 'approved') && (
        <>
          <button
            className="primary w-fit"
            disabled={busy}
            onClick={() =>
              void send({
                action: state === 'retest' ? 'start-retest' : 'request-ongoing',
                id,
              })
            }
          >
            {state === 'retest'
              ? 'Start another 24-hour trial'
              : 'Confirm ongoing hosting'}
          </button>
          <p>
            Reopen the latest signed probe on the same computer. Keep your
            existing pairing.
          </p>
        </>
      )}
      {(state === 'trial' ||
        state === 'awaiting-review' ||
        state === 'retest' ||
        (state === 'paused' && trialEnds > 0)) && (
        <p>
          {wantsOngoing
            ? 'You chose to keep hosting if approved.'
            : 'Ongoing hosting needs your confirmation after approval.'}
        </p>
      )}
      {(state === 'running' || (state === 'paused' && !trialEnds)) &&
        !ongoing &&
        (wantsOngoing ? (
          <p>Ongoing access requested.</p>
        ) : (
          <details className="border-t pt-3">
            <summary>Keep running after the trial</summary>
            <p className="my-3">
              Request ongoing access for the same check. If approved, confirm
              background setup on your computer.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void send({ action: 'request-ongoing', id })}
            >
              Request ongoing access
            </button>
          </details>
        ))}
      {ongoing && (
        <p>
          Ongoing access approved. Finish background setup on your computer when
          prompted.
        </p>
      )}
      <details className="border-t pt-3">
        <summary>
          {awaiting ? 'Withdraw this request' : 'Remove this probe'}
        </summary>
        <p className="my-3">
          Remove access for this machine. Stop or uninstall the program on the
          computer separately.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void send({ action: 'remove', id })}
        >
          {awaiting ? 'Withdraw request' : 'Remove pairing'}
        </button>
      </details>
      {message && <p role="alert">{message}</p>}
    </ProbePage>
  );
}
