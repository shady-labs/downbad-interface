import { ProblemBadge } from '../../../components/StatusBadge.tsx';
import { AddCoverage } from './Coverage.tsx';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  List,
  Monitor,
  Server,
  ServerSample,
} from '../../../shared/contracts.ts';

import { errorMessage, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import {
  describeMonitor,
  linkNames,
  monitorRoute,
} from '../../../shared/monitoring.ts';
import { exactTime } from '../../../shared/time.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import {
  needsUptime,
  rememberUptime,
} from '../infrastructure/pendingUptime.ts';
import {
  checkState,
  retryLabel,
  firstCheckLabel,
} from '../../../shared/monitoring.ts';
import {
  nearbyReading,
  unchanged,
  type Association,
  type Resource,
  type Event,
} from '../../../shared/monitoring.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

// The shadcn Collapsible trigger shared by the monitor disclosures. Linked
// holds it because Monitors, its analytics and Infrastructure all load it.

function Failure({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

function caption(item: Resource) {
  if ('history' in item) return item.name + ' · ' + item.id.slice(-8);
  return item.name + ' · ' + describeMonitor(item) + ' · ' + item.id.slice(-8);
}
function stats(s: ServerSample) {
  return (
    'CPU ' +
    s.cpu +
    '%' +
    (s.memory > 0
      ? ' · RAM ' + Math.round((s.memoryUsed / s.memory) * 100) + '%'
      : '')
  );
}
function LinkedRow({
  monitor,
  server,
  view,
  events,
}: {
  monitor: Monitor;
  server: Server;
  view: Resource;
  events: Event[];
}) {
  const fromServer = 'history' in view;
  const last = server.history.at(-1);
  const overlap = nearbyReading(monitor, server, events);
  const retrying = fromServer && retryLabel(monitor);
  const latency =
    monitor.type === 'heartbeat' ? null : monitor.recentChecks?.[0]?.latency;
  return (
    <div className="grid gap-[.375rem] flex-[1_1_14rem] min-w-0">
      <div className="actions">
        {fromServer ? (
          <a
            className="link-inline"
            href={'#monitors?monitor=' + encodeURIComponent(monitor.id)}
          >
            {monitor.name}
          </a>
        ) : (
          <a
            className="link-inline"
            href={'#infrastructure?server=' + encodeURIComponent(server.id)}
          >
            {server.name}
          </a>
        )}
        <ProblemBadge state={fromServer ? checkState(monitor) : server.state} />
        <small>
          {fromServer ? (
            monitor.checkedAt ? (
              <>
                {latency != null ? latency + ' ms · ' : ''}
                <ObservedAt at={monitor.checkedAt} />
              </>
            ) : (
              firstCheckLabel(monitor)
            )
          ) : last ? (
            <>
              {stats(last)} · Reported{' '}
              <ObservedAt at={last.time} label="Last agent report" />
            </>
          ) : (
            'No reports yet'
          )}
        </small>
      </div>
      {fromServer && <small>{describeMonitor(monitor)}</small>}
      {retrying && (
        <small>
          {retrying}
          {monitor.recentChecks?.[0]?.detail &&
            ' · ' + monitor.recentChecks[0].detail}
        </small>
      )}
      {!retrying && overlap && (
        <Collapsible className="[&_small]:block [&_small]:leading-[1.6]">
          <DisclosureTrigger>
            {overlap.event.label === 'Failed check'
              ? 'Last failure'
              : overlap.event.label === 'Slow check'
                ? 'Last slow check'
                : 'Last incident'}
          </DisclosureTrigger>
          <CollapsibleContent>
            <small>
              {overlap.event.label} · {exactTime(overlap.event.time)}
            </small>
            <small>
              {overlap.sample
                ? 'Nearby reading · ' +
                  stats(overlap.sample) +
                  ' at ' +
                  exactTime(overlap.sample.time)
                : 'No host reading within 60s'}
            </small>
          </CollapsibleContent>
        </Collapsible>
      )}
      {fromServer && monitor.status === 'down' && (
        <a href={'#alerts?monitor=' + encodeURIComponent(monitor.id)}>
          Review alerts
        </a>
      )}
    </div>
  );
}

function associationSnapshot(
  id: string,
  links: Association[],
  hosts: Server[],
) {
  return JSON.stringify(
    links
      .filter((l) => l.monitorId === id)
      .map((l) => [l.serverId, hosts.find((h) => h.id === l.serverId)?.name])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );
}

type Choice = { target: Resource; linked: boolean };
export function Linked({
  api,
  source,
  revision,
  disabled,
  pilot = false,
  demo = false,
  workspace,
  initial = false,
  servers,
}: {
  workspace: string;
  /** The parent's server list, when it already has one; names come from it. */
  servers: Server[] | null;
  initial?: boolean;
  pilot?: boolean;
  demo?: boolean;
  api: Request;
  source: Resource;
  revision: number;
  disabled: boolean;
}) {
  const fromServer = 'history' in source;
  const group = fromServer ? 'monitors' : 'servers';
  // A server page already holds every server, so this panel only reads the
  // list itself when nobody passed it in.
  const known = servers !== null;
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [links, others, hosts] = await Promise.all([
        api<List<Association>>('/links', 'GET', undefined, signal),
        api<List<Resource>>(
          fromServer ? '/monitors?recentChecks=24' : '/servers',
          'GET',
          undefined,
          signal,
        ),
        fromServer && !known
          ? api<List<Server>>('/servers', 'GET', undefined, signal)
          : undefined,
      ]);
      const selected = new Set(
        links.items
          .filter((l) =>
            fromServer ? l.serverId === source.id : l.monitorId === source.id,
          )
          .map((l) => (fromServer ? l.monitorId : l.serverId)),
      );
      const events = selected.size
        ? await api<List<Event>>('/incidents', 'GET', undefined, signal).catch(
            () => undefined,
          )
        : undefined;
      return {
        selected,
        links: links.items,
        hosts: hosts?.items ?? (fromServer ? [] : (others.items as Server[])),
        items: others.items,
        events: events?.items ?? [],
      };
    },
    [api, fromServer, known, source.id],
  );
  const { data, error, refresh } = useResource(load, revision, 20000);
  const knownHosts = servers ?? data?.hosts ?? [];
  const [open, show] = useState(initial);
  const [existing, setExisting] = useState(false);
  useEffect(() => {
    if (initial) show(true);
  }, [initial]);
  const [notice, notify] = useState('');
  const [checking, check] = useState(false);
  const [duplicate, setDuplicate] = useState<Monitor[]>();
  function finish(message: string) {
    notify(message);
    show(false);
    choose(undefined);
    setDuplicate(undefined);
    refresh();
  }
  const [choice, choose] = useState<Choice>();
  const [failure, fail] = useState('');
  const [pending, wait] = useState(false);
  const lifetime = useRef<AbortController>(undefined);
  useEffect(() => {
    const c = new AbortController();
    lifetime.current = c;
    return () => c.abort();
  }, [api]);
  const linked = data?.items.filter((x) => data.selected.has(x.id)) ?? [];
  const publicCheck =
    fromServer && linked.some((x) => 'type' in x && x.type !== 'heartbeat');
  const pendingCheck =
    fromServer &&
    data &&
    !error &&
    !disabled &&
    !publicCheck &&
    needsUptime(workspace, source.id);
  useEffect(() => {
    if (publicCheck && needsUptime(workspace, source.id))
      rememberUptime(workspace, source.id, false);
  }, [publicCheck, source.id, workspace]);
  const target = choice?.target;
  const valid =
    target &&
    data &&
    !disabled &&
    !error &&
    unchanged(
      target,
      data.items.find((x) => x.id === target.id),
    ) &&
    data.selected.has(target.id) !== choice.linked;
  async function change() {
    if (!valid || pending || !lifetime.current) return;
    const { signal } = lifetime.current;
    wait(true);
    fail('');
    try {
      const monitor = fromServer ? target : source,
        server = fromServer ? source : target;
      const [checks, hosts, links] = await Promise.all([
        api<List<Monitor>>('/monitors', 'GET', undefined, signal),
        api<List<Server>>('/servers', 'GET', undefined, signal),
        api<List<Association>>('/links', 'GET', undefined, signal),
      ]);
      if (
        !unchanged(
          monitor,
          checks.items.find((x) => x.id === monitor.id),
        ) ||
        !unchanged(
          server,
          hosts.items.find((x) => x.id === server.id),
        )
      )
        throw new Error('Selection changed. Review the connection again.');
      if (
        links.items.some(
          (l) => l.monitorId === monitor.id && l.serverId === server.id,
        ) === choice.linked ||
        associationSnapshot(monitor.id, data!.links, knownHosts) !==
          associationSnapshot(monitor.id, links.items, hosts.items)
      )
        throw new Error(
          'Links changed. Review the current connections before continuing.',
        );
      signal.throwIfAborted();
      await api(
        '/links',
        'POST',
        {
          monitorId: monitor.id,
          serverId: server.id,
          linked: choice.linked,
          target: choice.linked
            ? ((monitor as Monitor).target ?? '')
            : undefined,
        },
        signal,
      );
      finish(
        monitor.name +
          (choice.linked ? ' linked to ' : ' unlinked from ') +
          server.name +
          '.',
      );
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      wait(false);
      refresh();
    }
  }
  const candidates = data?.items.filter((x) => !data.selected.has(x.id)) ?? [];
  const canWrite = !checking && !pending && !disabled && !!data && !error;
  const connections = (id: string) =>
    data ? linkNames(id, data.links, knownHosts) : [];
  function review(checks: Monitor[]) {
    setDuplicate(checks);
    const [only] = checks;
    choose(
      checks.length === 1 && only && !data?.selected.has(only.id)
        ? { target: only, linked: true }
        : undefined,
    );
    refresh();
  }
  const setup = useRef<HTMLDivElement>(null);
  const reviewBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (duplicate) reviewBox.current?.focus();
  }, [duplicate]);
  function backToDraft() {
    choose(undefined);
    setDuplicate(undefined);
    fail('');
    if (duplicate)
      requestAnimationFrame(() =>
        setup.current?.querySelector<HTMLInputElement>('input')?.focus(),
      );
  }
  const changeAddress = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={backToDraft}
    >
      Change address
    </Button>
  );
  const already = duplicate?.filter((m) => data?.selected.has(m.id)) ?? [];
  const matches = duplicate?.filter((m) => !data?.selected.has(m.id)) ?? [];
  const candidate =
    choice?.linked && target
      ? (('history' in target ? source : target) as Monitor)
      : undefined;
  const others = candidate ? connections(candidate.id) : [];
  const confirm = choice && (
    <div className="link-review">
      {valid && candidate && (
        <>
          <strong>
            {candidate.name} · {describeMonitor(candidate)}
          </strong>
          {others.length > 0 && (
            <p
              className={
                duplicate
                  ? undefined
                  : 'p-4 bg-(--console-purple-panel) [overflow-wrap:anywhere]'
              }
            >
              Already linked to {others.join(', ')}. Those links stay in place.
            </p>
          )}
          <p>
            {!duplicate && (
              <>
                This shows the same check on{' '}
                {fromServer ? source.name : target!.name}.{' '}
              </>
            )}
            The endpoint, access, history and alerts stay unchanged.
          </p>
        </>
      )}
      {!choice.linked && (
        <p>
          Unlink {target!.name} from {source.name}? Both keep running. This only
          removes the connection.
        </p>
      )}
      {!valid && <Failure>Selection changed. Choose again.</Failure>}
      <div className="actions">
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!valid || pending}
          onClick={change}
        >
          {!choice.linked
            ? 'Confirm unlink'
            : 'Link existing check to ' +
              (fromServer ? source.name : target!.name)}
        </Button>
        {duplicate ? (
          changeAddress
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={backToDraft}
          >
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
  return (
    <section className="linked-panel" aria-label={'Linked ' + group}>
      <div className="actions">
        <h3 className={fromServer ? 'uptime-heading' : undefined}>
          {!fromServer
            ? 'Linked servers'
            : source.history.length
              ? 'Device uptime'
              : 'Public uptime'}
        </h3>
        {fromServer && source.history.length > 0 && (
          <ProblemBadge
            state={
              disabled
                ? 'pending'
                : source.state === 'offline'
                  ? source.state
                  : 'online'
            }
          >
            {disabled
              ? 'Status unavailable'
              : source.state === 'offline'
                ? 'Agent offline'
                : 'Agent online'}
          </ProblemBadge>
        )}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={(!canWrite && !open) || pending || checking}
          aria-expanded={open}
          onClick={() => {
            show(!open);
            setExisting(false);
            choose(undefined);
            setDuplicate(undefined);
            fail('');
            notify('');
          }}
        >
          {open
            ? 'Close setup'
            : fromServer
              ? 'Add uptime check'
              : 'Link server'}
        </Button>
      </div>
      {fromServer && !source.history.length && (
        <small>Website and port checks work without the agent.</small>
      )}
      {pendingCheck && (
        <strong role="status">Website or port check still needed</strong>
      )}
      {fromServer &&
        !disabled &&
        !pendingCheck &&
        source.history.length > 0 &&
        !linked.length &&
        data &&
        !error && <small>Website and port checks are optional.</small>}
      {notice && (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Links unavailable.
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <p className="hint">Loading links…</p>
      ) : (
        !fromServer &&
        !linked.length &&
        !open && (
          <p className="hint">
            Link a server to see CPU and RAM next to this check.
          </p>
        )
      )}
      {open && data && (
        <div className="linked-choices">
          {fromServer && (
            <div
              ref={setup}
              hidden={existing || !!duplicate}
              className="uptime-setup"
            >
              {source.history.length > 0 ? (
                <AddCoverage
                  key={source.id + ':' + source.name}
                  server={source}
                  api={api}
                  workspace={workspace}
                  pilot={pilot}
                  busy={checking}
                  wait={check}
                  locked={pending}
                  reset={() => {
                    choose(undefined);
                    setDuplicate(undefined);
                    fail('');
                  }}
                  disabled={!canWrite || !!choice || existing}
                  demo={demo}
                  refresh={finish}
                  review={review}
                />
              ) : (
                <a
                  className="link-inline"
                  href={
                    '#monitors?new=1&server=' + encodeURIComponent(source.id)
                  }
                >
                  Create a monitor for {source.name}
                </a>
              )}
            </div>
          )}
          {duplicate && (
            <div className="match-review" tabIndex={-1} ref={reviewBox}>
              {already.map((m) => (
                <a key={m.id} className="link-inline" href={monitorRoute(m.id)}>
                  Already linked · Open {m.name}
                </a>
              ))}
              {duplicate.length > 1 && matches.length > 0 && (
                <label>
                  Choose a matching monitor
                  <NativeSelect
                    disabled={!canWrite}
                    value={choice?.target.id ?? ''}
                    onChange={(event) => {
                      const target = matches.find(
                        (m) => m.id === event.target.value,
                      );
                      choose(target ? { target, linked: true } : undefined);
                      fail('');
                    }}
                  >
                    <option value="">Select a match</option>
                    {matches.map((m) => (
                      <option key={m.id} value={m.id}>
                        {caption(m)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
              {choice?.linked ? confirm : changeAddress}
            </div>
          )}
          {fromServer && candidates.length > 0 && !duplicate && (
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-start max-w-full"
              type="button"
              disabled={!canWrite}
              aria-expanded={existing}
              onClick={() => {
                setExisting(!existing);
                choose(undefined);
                setDuplicate(undefined);
                fail('');
              }}
            >
              {existing ? '← Create a new monitor' : 'Link an existing monitor'}
            </Button>
          )}
          {(!fromServer || existing) && candidates.length > 0 && (
            <label>
              Choose existing {fromServer ? 'monitor' : 'server'}
              <NativeSelect
                aria-label={fromServer ? 'Existing monitor' : 'Existing server'}
                disabled={!canWrite}
                value={choice?.linked && valid ? choice.target.id : ''}
                onChange={(e) => {
                  const target = data.items.find(
                    (x) => x.id === e.target.value,
                  );
                  choose(target ? { target, linked: true } : undefined);
                  setDuplicate(undefined);
                  fail('');
                }}
              >
                <option value="">
                  Select {fromServer ? 'a monitor' : 'a server'}
                </option>
                {candidates.map((x) => (
                  <option key={x.id} value={x.id}>
                    {caption(x)}
                    {fromServer && connections(x.id).length
                      ? ' · Linked to ' + connections(x.id).join(', ')
                      : ''}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          {choice?.linked && !duplicate && confirm}
          {!fromServer && (
            <a
              className="link-inline"
              href={
                '#infrastructure?new=1&monitor=' + encodeURIComponent(source.id)
              }
            >
              Connect a server
            </a>
          )}
        </div>
      )}
      {fromServer && linked.length > 0 && (
        <h3 className="w-full pt-3 [border-top:1px_solid_var(--line)]">
          Linked checks
        </h3>
      )}
      {linked.map((other) => {
        const server =
          'history' in source ? source : 'history' in other ? other : undefined;
        const monitor = !('history' in source)
          ? source
          : !('history' in other)
            ? other
            : undefined;
        return (
          server &&
          monitor && (
            <div className="flex flex-wrap items-center gap-2" key={other.id}>
              <LinkedRow
                view={source}
                server={server}
                monitor={monitor}
                events={data!.events}
              />
              {choice && !choice.linked && choice.target.id === other.id ? (
                confirm
              ) : (
                <Collapsible>
                  <DisclosureTrigger>Manage link</DisclosureTrigger>
                  <CollapsibleContent className="actions">
                    {fromServer && (
                      <a
                        className="link-inline"
                        href={monitorRoute(monitor.id) + '&edit=1'}
                      >
                        Manage monitor
                      </a>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={'Unlink only ' + other.name}
                      disabled={!canWrite}
                      onClick={() => {
                        show(false);
                        choose({ target: other, linked: false });
                        fail('');
                        notify('');
                      }}
                    >
                      Unlink only
                    </Button>
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          )
        );
      })}
      {failure && <Failure>{failure}</Failure>}
    </section>
  );
}
