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
      <Suspense
        fallback={
          <ProbePage title="sign in">
            <p>Loading sign-in…</p>
          </ProbePage>
        }
      >
        <Login
          request={communityRequest}
          announceSession={resource.refresh}
          complete={() => setSignIn(false)}
          admin={false}
          initialLogin
          passkeyOnly
        />
      </Suspense>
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
  if (atCapacity)
    return (
      <ProbePage title="review queue is full">
        <p>
          Try again later. If your pairing window has ended, reopen the probe
          for a fresh code.
        </p>
        <button className="w-fit" type="button" onClick={resource.refresh}>
          Check availability
        </button>
      </ProbePage>
    );
  if ((locator || viewStatus) && !signedIn)
    return (
      <ProbePage title={locator ? 'confirm this machine' : 'your probe'}>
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
          A maintainer reviews your application first. Your probe will only
          check <code>pninefive.xyz/health</code> from your public IP. The trial
          lasts up to 24 hours from pairing.
        </p>
        <button
          type="button"
          className="primary w-fit"
          disabled={busy}
          onClick={() => void send({ action: 'connect', locator })}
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

function ProbeSignIn({
  label,
  signIn,
  refresh,
}: {
  label: string;
  signIn(): void;
  refresh(): void;
}) {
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

function ProbePage({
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
        ? 'review queue is full'
        : 'connecting your probe'
      : state === 'pending'
        ? 'waiting for review'
        : 'your probe';
  const labels = {
    connecting: 'Connecting',
    pending: 'Pending review',
    running: lastCheck ? 'Approved' : 'Approved · waiting for first check',
    paused: 'Paused',
    expired: 'Trial ended',
  };
  const active = state === 'running' || state === 'paused';
  const awaiting = state === 'connecting' || state === 'pending';
  return (
    <ProbePage
      title={title}
      description={
        state === 'connecting'
          ? atCapacity
            ? 'Keep the probe open while your code is valid. If it expires, reopen the probe for a fresh code.'
            : 'Keep the probe open to finish pairing.'
          : state === 'pending'
            ? 'Checks start after review. If you close the probe, reopen it on the same computer before the trial ends.'
            : state === 'expired'
              ? 'Remove this pairing to start over. On the computer, stop the verified worker, run it with the remove command, then reopen it.'
              : 'See what your probe has reported and manage its access.'
      }
    >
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
          <dt>Accepted checks</dt>
          <dd>{checks}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 py-2">
          <dt>Check target</dt>
          <dd>pninefive health</dd>
        </div>
        {trialEnds > 0 && (
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt>Trial ends</dt>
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
      {state === 'paused' && (
        <p>Resume here and keep the probe running on the computer.</p>
      )}
      {active &&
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
