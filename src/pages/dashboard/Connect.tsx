import { useCallback, useEffect, useRef, useState } from 'react';
import { announceChange, useAccess } from '../../shared/access.ts';
import { Brand } from '../../components/Brand.tsx';
import { Loading } from '../../ui/feedback.tsx';
import { time } from '../../shared/time.ts';
import type {
  Account,
  ConnectionRequest,
  List,
  Server,
} from '../../shared/contracts.ts';
import { HttpError, machineProof, type Request } from '../../shared/http.ts';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { useResource } from '../../shared/useResource.ts';
import { CoverageResult, Endpoint } from './monitors/Coverage.tsx';
import {
  validEndpoint,
  checkEnrollment,
  enrollmentID,
  validID,
} from '../../shared/connection.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { AccessState } from '../../components/AccessState.tsx';
import { Input, NativeSelect } from '../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../ui/shadcn/alert.tsx';
import { Card } from '../../ui/shadcn/card.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../ui/shadcn/toggle-group.tsx';

const progress = {
  approved: 'Approved. Waiting for your installer…',
  installing: 'Registering your machine…',
  claimed: 'Starting the monitoring service…',
  running: 'Service running. Waiting for the first report…',
};

// A failed installer can have a different request ID from the original agent.
// Only select an unambiguous matching server in the current workspace.
const detail =
  'grid gap-[.4rem] [align-content:start] min-w-0 text-[.8rem] text-muted';

function FindServer({ api, name }: { api: Request; name: string }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const result = await api<List<Server>>(
        '/app/api/servers',
        'GET',
        undefined,
        signal,
      );
      const matches = result.items.filter(
        (item) =>
          item.name.toLowerCase() === name.toLowerCase() && validID(item.id),
      );
      return matches.length === 1 ? matches[0] : null;
    },
    [api, name],
  );
  const { data } = useResource(load, 0);
  return (
    <Button asChild variant="secondary">
      <a
        href={
          data ? '/app#infrastructure?server=' + data.id : '/app#infrastructure'
        }
      >
        {data ? 'View existing server · ' + data.name : 'View servers'}
      </a>
    </Button>
  );
}

export default function Connect({
  account,
  request,
}: {
  account: Account;
  request: Request;
}) {
  const [id, setID] = useState(() => enrollmentID(location.hash));
  useEffect(() => {
    function follow() {
      setID(enrollmentID(location.hash));
    }
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return (
    <main className="machine-connect">
      <div className="auth-heading">
        <Brand />
        <ThemeButton />
      </div>
      <Card>
        {id ? (
          <Review key={id} id={id} account={account} request={request} />
        ) : (
          <Alert variant="destructive" role="alert">
            <AlertDescription>
              Invalid setup link. Open the complete link from your own
              installer.
            </AlertDescription>
          </Alert>
        )}
      </Card>
    </main>
  );
}

function Review({
  id,
  account,
  request,
}: {
  id: string;
  account: Account;
  request: Request;
}) {
  const workspace = account.workspace.slug;
  const { request: api, retire, message } = useAccess(undefined, workspace);
  const path = '/app/api/developers/requests/' + id;
  const load = useCallback(
    async (signal: AbortSignal) => {
      const data = await api<ConnectionRequest>(path, 'GET', undefined, signal);
      return checkEnrollment(data, id, workspace);
    },
    [api, id, path, workspace],
  );
  const { data, error, refresh, updatedAt } = useResource(load, 0);
  const [decision, setDecision] = useState<'approve' | 'deny'>();
  const [reconfirm, requestChoice] = useState(() => {
    try {
      return sessionStorage.getItem('downbad.coverage-reset') === 'yes';
    } catch {
      return false;
    }
  });
  function confirmChoice() {
    requestChoice(false);
    try {
      sessionStorage.removeItem('downbad.coverage-reset');
    } catch {
      /* Temporary browser preference only. */
    }
  }
  const [both, setBoth] = useState(false);
  const [custom, setCustom] = useState('');
  const target = data?.monitorTarget ?? (both ? custom : '');
  const combined = !!data?.monitorTarget || both;
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [expired, setExpired] = useState(false);
  const code = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const stage =
    data?.stage ?? (decision === 'approve' ? 'approved' : undefined);
  const automatic = data?.port !== undefined && !manual;
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (
      !data ||
      stage === 'reported' ||
      stage === 'failed' ||
      decision === 'deny'
    )
      return;
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, data.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [data, stage, decision]);
  const waitingForCheck =
    stage === 'reported' &&
    !!data?.monitorTarget &&
    !!data.coverage &&
    (data.coverage.state === 'waiting' ||
      (data.coverage.state === 'linked' && !data.coverage.checkedAt));
  useEffect(() => {
    if (
      !stage ||
      (stage === 'reported' &&
        (!waitingForCheck || Date.now() >= (data?.expires ?? 0))) ||
      stage === 'failed' ||
      expired ||
      error ||
      message !== undefined
    )
      return;
    const timer = setTimeout(refresh, waitingForCheck ? 5000 : 2000);
    return () => clearTimeout(timer);
  }, [
    stage,
    expired,
    error,
    message,
    refresh,
    updatedAt,
    waitingForCheck,
    data?.expires,
  ]);

  async function select(slug: string) {
    if (slug === workspace || pending.current) return;
    if (
      !window.confirm(
        'Switch project? This clears your coverage selection, typed endpoint and code. You will need to review setup again.',
      )
    )
      return;
    if (!retire()) return;
    try {
      sessionStorage.setItem('downbad.coverage-reset', 'yes');
    } catch {
      /* Switch warning already shown. */
    }
    try {
      await request('/app/auth/workspace/select', 'POST', { slug });
      announceChange('session');
    } catch {
      location.reload();
      return;
    }
    location.reload();
  }
  async function decide(choice: 'approve' | 'deny') {
    if (!data || pending.current || stage || enrollmentID(location.hash) !== id)
      return;
    if (
      choice === 'approve' &&
      (reconfirm || (combined && !validEndpoint(target)))
    )
      return;
    if (data.expires <= Date.now()) {
      setExpired(true);
      return;
    }
    const { signal } = (pending.current = new AbortController());
    const value = code.current?.value.toUpperCase();
    if (code.current) code.current.value = '';
    setBusy(true);
    setFailure('');
    try {
      let verification: { code?: string; proof?: string } = {};
      if (choice === 'approve') {
        if (automatic) {
          try {
            verification = {
              proof: await machineProof(id, data.port!, signal),
            };
          } catch {
            setManual(true);
            setFailure(
              'Couldn’t reach the local installer. Use your private code below or retry local access.',
            );
            return;
          }
        } else verification = { code: value };
      }
      if (enrollmentID(location.hash) !== id) return;
      await api(
        path,
        'POST',
        {
          decision: choice,
          workspace,
          ...verification,
          ...(choice === 'approve' && combined
            ? { monitorTarget: target }
            : {}),
        },
        signal,
      );
      setDecision(choice);
    } catch (err) {
      if (err instanceof HttpError && err.status === 410) setExpired(true);
      else if (err instanceof HttpError && err.status === 409 && combined) {
        setFailure(
          'Unable to approve this combination. Review the server and existing checks for this endpoint. Check project limits and look for paused, public or duplicate monitors.',
        );
      } else if (err instanceof HttpError && err.status === 400 && combined) {
        setFailure(
          'Check the public endpoint and your verification. Five incorrect codes deny the request.',
        );
      } else if (err instanceof HttpError && err.status === 400) {
        setManual(true);
        setFailure(
          'Verification failed. Check your private code. Five incorrect attempts deny the request.',
        );
      } else {
        setFailure(
          'Couldn’t confirm your decision. Checking the request again.',
        );
        refresh();
      }
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  const destination =
    data?.serverId && validID(data.serverId)
      ? '/app#infrastructure?server=' + data.serverId
      : '/app#infrastructure';
  const lastStage =
    stage && stage !== 'failed' && stage !== 'reported'
      ? progress[stage]
      : undefined;
  if (message !== undefined) return <AccessState message={message} />;
  if (decision === 'deny')
    return (
      <>
        <h1>Installation denied.</h1>
        <Button asChild variant="secondary" className="justify-self-start">
          <a href="/app">Return to dashboard</a>
        </Button>
      </>
    );
  if (expired || error)
    return (
      <>
        <h1>{expired ? 'Setup expired.' : 'Setup unavailable.'}</h1>
        {lastStage && <p>Last update · {lastStage}</p>}
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {stage
              ? 'Check this machine in Servers. Restart setup only if the registration expired before it was claimed.'
              : 'Check Servers in the selected project before retrying on the intended host. An existing URL check alone does not confirm installation.'}
          </AlertDescription>
        </Alert>
        <div className="actions">
          {data?.name && !data.serverId ? (
            <FindServer api={api} name={data.name} />
          ) : (
            <Button asChild variant="secondary">
              <a href={destination}>View servers</a>
            </Button>
          )}
          {!expired && (
            <Button variant="ghost" onClick={refresh}>
              Retry
            </Button>
          )}
        </div>
      </>
    );
  if (!data) return <Loading inline label="Checking machine request…" />;
  if (stage === 'failed')
    return (
      <>
        <h1>Setup failed.</h1>
        <p>
          Registration did not finish for <strong>{data.name}</strong> in{' '}
          {account.workspace.name}.
        </p>
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            Check for an existing server with this machine name in Servers. If
            registered, check its service and keep the existing history.
          </AlertDescription>
        </Alert>
        {data.name && <FindServer api={api} name={data.name} />}
      </>
    );
  if (stage === 'reported') {
    const c = data.coverage;
    const failed = data.monitorTarget && (!c || c.state === 'failed');
    const pendingCheck =
      data.monitorTarget && !failed && (!c?.checkedAt || c.state !== 'linked');
    const issue =
      data.monitorTarget &&
      !failed &&
      !pendingCheck &&
      !['up', 'operational'].includes(c?.status ?? '');
    return (
      <>
        <small>FIRST REPORT RECEIVED</small>
        <h1>
          {failed
            ? 'Finish uptime setup'
            : pendingCheck
              ? 'Waiting for uptime'
              : issue
                ? 'Review the uptime result'
                : 'Your machine is monitored.'}
        </h1>
        <p role="status">
          <strong>{data.name}</strong> sent its first report to{' '}
          {account.workspace.name}. The agent runs in the background.
        </p>
        {data.monitorTarget && (
          <>
            <strong dir="ltr">{data.monitorTarget}</strong>
            {c ? (
              <CoverageResult coverage={c} review={!!issue} />
            ) : (
              <Alert variant="attention" role="alert">
                <AlertDescription>
                  Uptime setup unconfirmed. Review linked monitors on the
                  server.
                </AlertDescription>
              </Alert>
            )}
          </>
        )}
        <div className="actions">
          {failed && data.serverId && validID(data.serverId) && (
            <Button asChild variant="primary">
              <a href={destination + '&uptime=1'}>Finish uptime setup</a>
            </Button>
          )}
          <Button asChild variant={failed || issue ? 'secondary' : 'primary'}>
            <a href={destination}>View server</a>
          </Button>
          {data.serverId && validID(data.serverId) && (
            <Button asChild variant="secondary">
              <a href={'/app#alerts?server=' + data.serverId}>Set up alerts</a>
            </Button>
          )}
        </div>
        {!data.monitorTarget && (
          <p className="hint">
            Server health only. To check an endpoint too, open the server and
            choose Add uptime check.
          </p>
        )}
      </>
    );
  }
  if (stage)
    return (
      <>
        <small>
          {account.workspace.name} / {data.name}
        </small>
        <h1>Connecting your machine…</h1>
        <Loading inline label={progress[stage]} />
        {target && (
          <p>
            Uptime setup for <strong dir="ltr">{target}</strong> will start
            after the first report.
          </p>
        )}
        <p>
          Keep the installer open until the first report arrives. If
          interrupted, check the existing server before starting again.
        </p>
        <Button asChild variant="secondary" className="justify-self-start">
          <a href={destination}>Check Servers</a>
        </Button>
      </>
    );
  return (
    <>
      <small>MACHINE SETUP · Expires {time(data.expires)}</small>
      <h1>Connect {data.name}?</h1>
      <div className="machine-details grid gap-4 p-4 border border-solid border-line bg-background above-38rem:grid-cols-[2fr_3fr]">
        <div className={detail}>
          Operating system
          <strong className="text-[1.1rem] text-text">
            {data.platform === 'darwin'
              ? 'macOS'
              : data.platform === 'windows'
                ? 'Windows'
                : 'Linux'}
          </strong>
        </div>
        <div className={detail}>
          Workspace
          <NativeSelect
            aria-label="Workspace"
            value={workspace}
            disabled={busy}
            onChange={(event) => void select(event.target.value)}
          >
            {account.workspaces.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name} · {item.slug}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <p>
        Approve only your own request. Confirm the hostname on your server. The
        agent privately reports device uptime, CPU, memory, disk, network and
        system details. Signed updates install automatically. No AI or MCP
        access.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void decide('approve');
        }}
      >
        {reconfirm && (
          <Alert variant="attention" role="status">
            <AlertDescription>
              Project changed. Your previous choices and any typed endpoint were
              cleared. Review the destination and confirm coverage again.
            </AlertDescription>
          </Alert>
        )}
        {reconfirm && data.monitorTarget && (
          <Button type="button" variant="secondary" onClick={confirmChoice}>
            Confirm server and public check for {account.workspace.name}
          </Button>
        )}
        {!data.monitorTarget && (
          <ToggleGroup
            type="single"
            aria-label="Monitoring coverage"
            disabled={busy}
            value={both ? 'both' : reconfirm ? '' : 'server'}
            onValueChange={(next) => {
              if (!next) return;
              confirmChoice();
              setBoth(next === 'both');
              setFailure('');
            }}
          >
            <ToggleGroupItem value="server" className="whitespace-normal">
              Server only
            </ToggleGroupItem>
            <ToggleGroupItem value="both" className="whitespace-normal">
              Server + public check
            </ToggleGroupItem>
          </ToggleGroup>
        )}
        {combined && (
          <Endpoint
            value={target}
            change={data.monitorTarget ? undefined : setCustom}
            busy={busy}
            pilot={!!account.workspace.pilot}
          />
        )}
        {failure && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        {automatic ? (
          <p className="hint">
            Your browser may request local network access to verify this
            machine. You can use a code instead.
          </p>
        ) : (
          <>
            <label>
              8-character code
              <Input
                ref={code}
                type="password"
                pattern="[A-Fa-f0-9]{8}"
                maxLength={8}
                required
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
            </label>
            <p className="hint">
              Use only the code from your installer. Keep it private.
            </p>
          </>
        )}
        <div className="actions">
          <Button
            variant="primary"
            disabled={busy || reconfirm || (combined && !validEndpoint(target))}
          >
            {busy
              ? 'Please wait…'
              : combined
                ? 'Connect & monitor'
                : 'Connect machine'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void decide('deny')}
          >
            Deny
          </Button>
          {data.port !== undefined && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setManual(!manual);
                setFailure('');
              }}
            >
              {automatic ? 'Use a code' : 'Use local access'}
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
