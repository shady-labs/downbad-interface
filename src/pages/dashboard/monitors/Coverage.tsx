import { useCallback, useEffect, useRef, useState } from 'react';
import { time } from '../../../shared/time.ts';
import type {
  Coverage,
  Server,
  Monitor,
  List,
} from '../../../shared/contracts.ts';
import { errorMessage, type Request } from '../../../shared/http.ts';
import { validEndpoint } from '../../../shared/connection.ts';

import { useResource } from '../../../shared/useResource.ts';
import { advanced, matching } from '../../../shared/monitoring.ts';
import { Button, buttonVariants } from '../../../ui/shadcn/button.tsx';
import { Input, NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';

interface EndpointProps {
  value: string;
  change?: (value: string) => void;
  busy: boolean;
  pilot: boolean;
}

export function Endpoint({ value, change, busy, pilot }: EndpointProps) {
  return (
    <div className="coverage-plan">
      {change ? (
        <label>
          Public URL or host:port
          <Input
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="https://api.example.com/health"
            maxLength={300}
            value={value}
            onChange={(e) => change(e.target.value)}
            disabled={busy}
          />
        </label>
      ) : (
        <>
          <small>UPTIME CHECK</small>
          <strong dir="ltr">{value}</strong>
        </>
      )}
      {value && !validEndpoint(value) && (
        <small role="alert">
          Use a clean public HTTP(S) URL or host:port. Remove credentials,
          queries, fragments and spaces.
        </small>
      )}
      <p>
        After the first report, we’ll link a matching active project-only
        monitor or create one. New monitors check this endpoint every{' '}
        {pilot ? '120' : '60'} seconds.
      </p>
      <p className="hint">
        Use an endpoint you control. Existing alert rules may apply.
      </p>
    </div>
  );
}

export function CoverageResult({
  coverage,
  review = false,
}: {
  coverage: Coverage;
  review?: boolean;
}) {
  if (coverage.state === 'failed')
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>
          Uptime setup needs attention. {coverage.error} Review the server’s
          linked monitors before retrying.
        </AlertDescription>
      </Alert>
    );
  if (coverage.state === 'waiting')
    return (
      <Alert role="status">
        <AlertDescription>
          Waiting for the server and uptime link…
        </AlertDescription>
      </Alert>
    );
  return (
    <div role="status" className="coverage-plan">
      <strong>
        {coverage.created
          ? 'Uptime monitor created'
          : 'Existing monitor reused'}{' '}
        and linked
      </strong>
      {coverage.checkedAt ? (
        <p>
          Last check · {coverage.status || 'Recorded'} ·{' '}
          {time(coverage.checkedAt)}
        </p>
      ) : (
        <p>Waiting for the first uptime result…</p>
      )}
      <a
        className={
          review ? buttonVariants({ variant: 'primary' }) : 'link-inline'
        }
        href={
          '/app#monitors?monitor=' + encodeURIComponent(coverage.monitorId!)
        }
      >
        {!review
          ? 'View uptime check'
          : coverage.status === 'down'
            ? 'Review failed check'
            : 'Review uptime check'}
      </a>
    </div>
  );
}

type CoverageProps = {
  reset(): void;
  busy: boolean;
  wait(value: boolean): void;
  locked: boolean;
  workspace: string;
  review(matches: Monitor[]): void;
  server: Server;
  api: Request;
  pilot: boolean;
  disabled: boolean;
  refresh: (notice: string) => void;
  demo: boolean;
};

type Draft = { host?: string; protocol: string; port?: string; path: string };
const initialDraft: Draft = { protocol: 'https', path: '/' };

export function AddCoverage(props: CoverageProps) {
  // Keep each draft only for the lifetime of this server's open form.
  const [website, setWebsite] = useState(initialDraft);
  const [port, setPort] = useState(initialDraft);
  const [mode, select] = useState<'website' | 'port'>();
  return (
    <>
      <ToggleGroup
        type="single"
        className="actions coverage-options"
        aria-label="External uptime check"
        disabled={props.locked || props.busy}
        value={mode ?? ''}
        onValueChange={(kind) => {
          if (kind === 'website' || kind === 'port') {
            props.reset();
            select(kind);
          }
        }}
      >
        <ToggleGroupItem value="website">Website uptime</ToggleGroupItem>
        <ToggleGroupItem value="port">Port uptime</ToggleGroupItem>
      </ToggleGroup>
      {mode && (
        <ExternalCheck
          key={mode}
          {...props}
          tcp={mode === 'port'}
          draft={mode === 'port' ? port : website}
          update={mode === 'port' ? setPort : setWebsite}
        />
      )}
    </>
  );
}

function ExternalCheck({
  server,
  api,
  pilot,
  disabled,
  refresh,
  demo,
  workspace,
  review,
  reset,
  busy,
  wait,
  locked,
  tcp,
  draft,
  update,
}: CoverageProps & { tcp: boolean; draft: Draft; update(draft: Draft): void }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      tcp
        ? api<{ suggestedIP: string }>(
            '/servers/' + encodeURIComponent(server.id) + '/uptime-hint',
            'GET',
            undefined,
            signal,
          )
        : Promise.resolve({ suggestedIP: '' }),
    [api, server.id, tcp],
  );
  const hint = useResource(load, 0);
  const { host: typed, protocol, path } = draft;
  // Only an implicit port follows protocol changes. Even a typed 443 is explicit.
  const standard = protocol === 'https' ? '443' : '80';
  const port = draft.port ?? (tcp ? '' : standard);
  const observed = hint.data?.suggestedIP;
  const detected =
    typed === undefined && !!observed && server.state !== 'offline';
  const host = typed ?? (detected ? observed : '');
  const address =
    host.includes(':') && !host.startsWith('[') ? '[' + host + ']' : host;
  const endpoint = tcp
    ? address + ':' + port
    : protocol + '://' + address + (port === standard ? '' : ':' + port) + path;
  const valid =
    /^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/.test(address) &&
    /^[1-9]\d{0,4}$/.test(port) &&
    (tcp || path.startsWith('/')) &&
    validEndpoint(endpoint);
  function edit(value: string, complete: boolean) {
    const raw = value.trim();
    // Split a complete paste immediately. When typing a port or path, wait
    // for blur so a partial port (or the first dot in a URL) cannot consume it.
    // URL strips explicit default ports. Validate its canonical form while
    // retaining the supplied port separately for future protocol edits.
    const canonical = raw.replace(
      /^(https?:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:]+\])):(443|80)(?=\/|$)/,
      (match, origin, port) =>
        port === (origin.startsWith('https:') ? '443' : '80') ? origin : match,
    );
    if (
      complete &&
      validEndpoint(canonical) &&
      (tcp ? !raw.includes('://') : raw.includes('://'))
    ) {
      const url = new URL(tcp ? 'tcp://' + raw : raw);
      update({
        protocol: url.protocol.slice(0, -1),
        host: url.hostname.replace(/^\[|\]$/g, ''),
        path: url.pathname || '/',
        port:
          url.port ||
          (canonical === raw
            ? undefined
            : url.protocol === 'https:'
              ? '443'
              : '80'),
      });
    } else
      update({
        ...draft,
        host: raw.includes('/') ? raw : raw.toLowerCase(),
        path: raw ? path : '/',
      });
  }
  const [error, fail] = useState('');

  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), [api]);
  async function submit() {
    if (pending.current || locked || disabled || !valid) return;
    const controller = (pending.current = new AbortController());
    wait(true);
    fail('');
    try {
      const checks = await api<List<Monitor>>(
        '/monitors',
        'GET',
        undefined,
        controller.signal,
      );
      const existing = matching(
        checks.items,
        endpoint,
        endpoint.includes('://') ? 'http' : 'tcp',
      );
      controller.signal.throwIfAborted();
      if (existing.length) {
        review(existing);
        return;
      }
      const result = await api<Coverage>(
        '/links',
        'POST',
        {
          serverId: server.id,
          expectedName: server.name,
          monitorTarget: endpoint,
          createOnly: true,
          ...(detected ? { useReportIP: true } : {}),
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (result?.state !== 'linked' || !result.monitorId)
        throw new Error(
          result?.error || 'Check linked monitors before retrying.',
        );
      refresh(
        result.created
          ? 'Uptime monitor created and linked.'
          : 'Existing monitor linked.',
      );
    } catch (e) {
      if (!controller.signal.aborted) fail(errorMessage(e));
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        wait(false);
      }
    }
  }
  const blocked = busy || locked;
  return (
    <form
      className="coverage-add"
      onChange={() => {
        fail('');
        reset();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className={tcp ? 'uptime-fields tcp-fields' : 'uptime-fields'}>
        <label>
          <span>
            Host{' '}
            {detected && (
              <small className="uptime-detected">
                {demo ? 'Sample IP' : 'Detected IP'}
              </small>
            )}
          </span>
          <Input
            aria-label="Host"
            value={host}
            onChange={(e) =>
              edit(
                e.target.value,
                (e.nativeEvent as InputEvent).data?.length !== 1,
              )
            }
            onBlur={() => {
              if (typed !== undefined) edit(typed, true);
            }}
            required
            disabled={blocked}
            autoComplete="off"
            spellCheck={false}
            maxLength={300}
            placeholder={
              !tcp
                ? 'example.com or https://example.com/health'
                : hint.data || hint.error
                  ? 'Domain or public IP'
                  : 'Detecting IP…'
            }
          />
        </label>
        {!tcp && (
          <label>
            Protocol
            <NativeSelect
              value={protocol}
              disabled={blocked}
              onChange={(e) => update({ ...draft, protocol: e.target.value })}
            >
              <option value="https">HTTPS</option>
              <option value="http">HTTP</option>
            </NativeSelect>
          </label>
        )}
        <label>
          Port
          <Input
            inputMode="numeric"
            required
            maxLength={5}
            disabled={blocked}
            value={port}
            placeholder="Port"
            onChange={(e) => update({ ...draft, port: e.target.value })}
          />
        </label>
      </div>
      {!tcp && (
        <div className="uptime-path">
          <label>
            Path
            <Input
              value={path}
              onChange={(e) => update({ ...draft, path: e.target.value })}
              autoComplete="off"
              disabled={blocked}
              maxLength={300}
            />
          </label>
          {path !== '/' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={blocked}
              onClick={() => {
                update({ ...draft, path: '/' });
                fail('');
                reset();
              }}
            >
              Reset to /
            </Button>
          )}
        </div>
      )}
      <small>
        {tcp
          ? detected
            ? 'This outgoing IP may be shared. Confirm it accepts public TCP connections on this port.'
            : 'Enter a publicly reachable TCP service.'
          : 'Use a public website or API. For HTTPS, use the domain on its certificate.'}
      </small>
      {host && !valid && (!tcp || port) && (
        <small role="status">
          {tcp
            ? 'Use a public host and port.'
            : 'Check the host, port and path. Leave out credentials and query strings.'}
        </small>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-fit"
        disabled={blocked || disabled || ((tcp || !!host) && !valid)}
        onClick={() => advanced(workspace, server, valid ? endpoint : '')}
      >
        {tcp ? 'Timing & visibility' : 'Location, timing & visibility'}
      </Button>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="actions">
        <Button
          variant="primary"
          size="sm"
          disabled={blocked || disabled || !valid}
        >
          {busy ? 'Checking…' : 'Create & link to ' + server.name}
        </Button>
        <small>
          {demo ? 'Simulation' : 'Project only'} · {server.name} ·{' '}
          {valid ? endpoint + ' · ' : ''}Every {pilot ? '120' : '60'}s
        </small>
      </div>
    </form>
  );
}
