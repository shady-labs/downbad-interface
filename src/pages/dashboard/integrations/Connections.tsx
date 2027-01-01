import { Switch } from '../../../ui/shadcn/switch.tsx';
import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  ConnectionRequest,
  DeveloperKey,
} from '../../../shared/contracts.ts';
import { HttpError, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { checkGrant, validID } from '../../../shared/connection.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input } from '../../../ui/shadcn/input.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import { Card, CardTitle } from '../../../ui/shadcn/card.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

export const scopeList =
  'flex flex-wrap gap-1 [&_code]:[font:500_.75rem_var(--mono)] [&_code]:bg-surface [&_code]:border [&_code]:border-line [&_code]:p-[.15rem_.35rem]';

export function LastTool({ item }: { item: DeveloperKey }) {
  return (
    <small>
      {item.lastTool && item.lastToolAt ? (
        <>
          Last successful MCP call · <bdi>{item.lastTool}</bdi> ·{' '}
          {time(item.lastToolAt)}
        </>
      ) : (
        'No recent successful MCP call shown'
      )}
    </small>
  );
}

// Assistants (MCP) show under AI agents and CLI logins under API & CLI; both
// are browser grants that count toward the same 25 active credentials.
const clientCopy = {
  mcp: {
    title: 'Connected assistants',
    login: 'downbad login --mcp',
    what: 'an assistant',
    empty: 'No assistant is connected yet.',
  },
  cli: {
    title: 'Signed-in CLIs',
    login: 'downbad login',
    what: 'the CLI',
    empty: 'No CLI is signed in yet.',
  },
};

export function Connections({
  keys,
  client,
  revoke,
}: {
  keys: DeveloperKey[];
  client: 'mcp' | 'cli';
  revoke(key: DeveloperKey): void;
}) {
  const [history, showHistory] = useState(false);
  const now = Date.now();
  const copy = clientCopy[client];
  const clients = keys.filter((k) => k.client === client);
  const active = (k: DeveloperKey) => !k.revoked && k.expires > now;
  return (
    <>
      <DataTable
        title={copy.title}
        empty={copy.empty}
        description={
          <p>
            Run{' '}
            <code className="rounded-(--radius-control) bg-surface px-1.5 py-0.5 text-text">
              {copy.login}
            </code>{' '}
            to connect {copy.what}, then open the link from your own terminal.
            Active credentials{' '}
            <span className="text-text tabular-nums">
              {keys.filter(active).length} / 25
            </span>
            , shared with{' '}
            <a className="link-inline" href="#developers?api">
              script keys
            </a>
            .
          </p>
        }
        action={
          clients.some((k) => !active(k)) && (
            <Label className="w-fit cursor-pointer font-normal text-muted">
              <Switch checked={history} onCheckedChange={showHistory} />
              Show inactive
            </Label>
          )
        }
        columns={['Client', 'Permissions', 'Last used', 'Expires', 'Actions']}
        rows={clients
          .filter((k) => history || active(k))
          .map((k) => ({
            id: k.id,
            cells: [
              <>
                <strong>{k.client?.toUpperCase()}</strong>
                <small>
                  {k.name} · #{k.id.slice(0, 8)}
                </small>
              </>,
              <div className={scopeList + ' max-w-[20rem]'}>
                {k.scopes.map((scope) => (
                  <code key={scope}>{scope}</code>
                ))}
              </div>,
              <>
                {time(k.lastUsed)}
                {k.client === 'mcp' && <LastTool item={k} />}
              </>,
              time(k.expires),
              k.revoked || k.expires <= Date.now() ? (
                <StatusBadge state="paused">
                  {k.revoked ? 'Revoked' : 'Expired'}
                </StatusBadge>
              ) : (
                <Button variant="danger" size="sm" onClick={() => revoke(k)}>
                  Revoke grant
                </Button>
              ),
            ],
          }))}
      />
    </>
  );
}

export function Consent({
  api,
  workspace,
  workspaceName,
  id,
  complete,
}: {
  api: Request;
  workspace: string;
  workspaceName: string;
  id: string;
  complete(message: string, machine: boolean): void;
}) {
  const path = '/developers/requests/' + id;
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!validID(id)) return null;
      try {
        return checkGrant(
          await api<ConnectionRequest>(path, 'GET', undefined, signal),
          id,
          workspace,
        );
      } catch (error) {
        if (error instanceof HttpError && [404, 410].includes(error.status))
          return null;
        throw error;
      }
    },
    [api, id, path, workspace],
  );
  const { data, error, refresh: retry, hasSnapshot } = useResource(load, 0);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const code = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, data.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [data]);

  async function decide(decision: 'approve' | 'deny') {
    if (pending.current || !data) return;
    if (data.expires <= Date.now()) {
      setExpired(true);
      return;
    }
    const value =
      decision === 'approve' ? code.current?.value.toUpperCase() : '';
    if (code.current) code.current.value = '';
    pending.current = true;
    setBusy(true);
    setFailure('');
    try {
      await api(path, 'POST', { decision, workspace, code: value });
      complete(
        decision === 'deny'
          ? 'Request denied.'
          : 'Approved. Return to your terminal to finish connecting.',
        decision === 'approve' && data.client === 'machine',
      );
    } catch (err) {
      if (err instanceof HttpError && err.status === 410) setExpired(true);
      else if (err instanceof HttpError && err.status === 400)
        setFailure(
          'Check your terminal code. Five incorrect entries deny the request.',
        );
      else
        setFailure(
          'Could not confirm the decision. Check your terminal and connected clients before retrying.',
        );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  if (expired || (hasSnapshot && data === null))
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>
          This link expired or is unavailable. Start a new request in your
          terminal and open the new link.
        </AlertDescription>
      </Alert>
    );
  if (error)
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          Couldn’t load this request.
          <Button variant="secondary" size="sm" onClick={retry}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (!data) return <Loading inline label="Checking connection request…" />;
  if (data.client === 'machine' && data.monitorTarget)
    return (
      <Button asChild variant="primary">
        <a href={'/connect#request=' + id}>Review server and uptime check</a>
      </Button>
    );
  const elevated = data.scopes.filter((s) => !s.endsWith(':read'));
  return (
    <Card className="dev-tools px-5">
      {data.client === 'machine' ? (
        <>
          <CardTitle>
            Connect {data.name} to <bdi>{workspaceName}</bdi>?
          </CardTitle>
          <small>
            Workspace ID · <bdi>{workspace}</bdi>
          </small>
          <p>
            {data.platform === 'darwin'
              ? 'macOS'
              : data.platform === 'windows'
                ? 'Windows'
                : 'Linux'}{' '}
            · {data.environment} · Request expires {time(data.expires)}
          </p>
          <p>
            Approve one installation. The agent will send CPU, memory, disk,
            network and system details to this private project until you remove
            the server in Servers.
          </p>
          <p>
            New agents install signed stable updates automatically. Change this
            in Servers → Agent updates.
          </p>
          <p>
            This gives the installer no project read access or MCP key. Check
            the machine name and use only the code from your own terminal.
          </p>
        </>
      ) : (
        <>
          <CardTitle>
            Connect {data.client.toUpperCase()} to <bdi>{workspaceName}</bdi>?
          </CardTitle>
          <small>
            Workspace ID · <bdi>{workspace}</bdi>
          </small>
          <div>
            Environment · <strong>{data.environment}</strong>
            <br />
            Request expires · {time(data.expires)}
          </div>
          <strong>Access after approval · {data.grantMinutes} minutes</strong>
          <div className="grid justify-items-start gap-2">
            Read access
            <div className={scopeList + ' max-w-none'}>
              {data.scopes
                .filter((s) => s.endsWith(':read'))
                .map((s) => (
                  <code key={s}>{s}</code>
                ))}
            </div>
          </div>
          {elevated.length > 0 && (
            <div className="grid justify-items-start gap-2">
              <StatusBadge state="attention">
                Additional permissions
              </StatusBadge>
              <div className={scopeList + ' max-w-none'}>
                {elevated.map((s) => (
                  <code key={s}>{s}</code>
                ))}
              </div>
              <p>
                {elevated.includes('changes:propose')
                  ? 'Review and approve each proposed change separately.'
                  : 'This client can make changes directly with these permissions.'}
              </p>
            </div>
          )}
        </>
      )}
      <p>
        Use the project switcher before approving. Deny this request if you
        didn’t start it. Never enter a code sent by another person or an
        assistant.
      </p>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void decide('approve');
        }}
      >
        <Label className="grid">
          8-character code from your terminal
          <Input
            ref={code}
            required
            pattern="[A-Fa-f0-9]{8}"
            maxLength={8}
            type="password"
            autoComplete="one-time-code"
            spellCheck={false}
            disabled={busy}
          />
        </Label>
        {failure && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <div className="actions">
          <Button variant="primary" disabled={busy}>
            {data.client === 'machine'
              ? 'Approve installation'
              : 'Approve connection'}
          </Button>
          <Button
            variant="secondary"
            type="button"
            disabled={busy}
            onClick={() => void decide('deny')}
          >
            Deny
          </Button>
        </div>
      </form>
    </Card>
  );
}
