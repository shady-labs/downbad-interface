import { StatusBadge } from '../../components/StatusBadge.tsx';
import { DataTable } from '../../components/DataTable.tsx';
import { migrationSummary, passkeyLabel } from './passkeyMigration.ts';
import CommunityProbes from './CommunityProbes.tsx';
import Reports from './Reports.tsx';
import type { AdminOverview } from '../../shared/contracts.ts';
import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { ActionForm, field } from '../../components/forms.tsx';
import { Brand } from '../../components/Brand.tsx';
import { Heading } from '../../components/layout.tsx';
import { Loading } from '../../ui/feedback.tsx';
import { time } from '../../shared/time.ts';
import { errorMessage } from '../../shared/http.ts';
import { useAccess } from '../../shared/access.ts';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { useResource } from '../../shared/useResource.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Dialog } from '../../ui/shadcn/dialog.tsx';
import { AccessState } from '../../components/AccessState.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Checkbox } from '../../ui/shadcn/checkbox.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../ui/shadcn/card.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../ui/shadcn/collapsible.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../ui/shadcn/toggle-group.tsx';

const tabs = {
  overview: 'Overview',
  workspaces: 'Workspaces',
  users: 'Users',
  fleet: 'Infrastructure',
  monitoring: 'Monitoring',
  probes: 'Community probes',
  audit: 'Audit log',
  reports: 'Reports',
};
type Tab = keyof typeof tabs;
type Action =
  | 'policy'
  | 'capacity'
  | 'suspend'
  | 'restore'
  | 'revoke'
  | 'grant-admin'
  | 'revoke-admin';
const labels: Record<Action, string> = {
  policy: 'Save settings',
  capacity: 'Save limit',
  suspend: 'Suspend account',
  restore: 'Restore account',
  revoke: 'Revoke sessions',
  'grant-admin': 'Grant God Mode',
  'revoke-admin': 'Revoke God Mode',
};

type Visit = {
  workspace: string;
  kind?: 'server' | 'monitor' | 'alerts';
  id?: string;
  name?: string;
  created?: number;
};
const filters = [
  '#monitoring?late',
  '#monitoring?failed',
  '#fleet?missing',
  '#workspaces?incidents',
];
function activeFilter() {
  return filters.includes(location.hash) ? location.hash.split('?')[1] : '';
}
const effects: Record<string, string> = {
  'grant-admin': 'This allows entry into every workspace.',
  'revoke-admin': 'This removes platform-wide administration.',
  suspend: 'This blocks sign-in and ends access to the dashboard.',
  restore: 'This lets the account sign in again.',
  revoke:
    'This signs the user out of all sessions. Their account stays active.',
};
function selectedReport() {
  return location.hash.startsWith('#reports?')
    ? location.hash.slice('#reports?'.length)
    : '';
}
function activeTab(): Tab {
  const slug = location.hash.slice(1).split('?')[0] ?? '';
  return Object.hasOwn(tabs, slug) ? (slug as Tab) : 'overview';
}
function percent(used: number, total: number) {
  return total ? Math.floor((100 * used) / total) + '%' : '—';
}

export default function GuardMode() {
  const access = useAccess();
  if (access.message !== undefined)
    return <AccessState message={access.message} admin />;
  return <GuardModeView {...access} />;
}

// Keep only the last matching filter during a confirmed visit, per tab.
// Never put the search in a URL or restore it for a different administrator.
const returnFilter = 'downbad.admin.return-filter';

function AdminTable({
  filtered,
  ...props
}: ComponentProps<typeof DataTable> & { filtered: boolean }) {
  if (!filtered || props.rows.length) return <DataTable {...props} />;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{props.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p role="status">No matching records. Change the filter or clear it.</p>
      </CardContent>
    </Card>
  );
}

// A closed-by-default detail, such as cycle timing or a row's access controls.
function Disclosure({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Collapsible className={className}>
      <DisclosureTrigger>{label}</DisclosureTrigger>
      <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function Attention({
  data,
  failed,
}: {
  data: AdminOverview;
  failed: boolean;
}) {
  const counts = [
    [
      'fleet?missing',
      'missing reports',
      data.servers.filter((s) => !s.seen || data.now - s.seen > 90000).length,
    ],
    ['monitoring?late', 'late checks', data.settings.overdue],
    [
      'monitoring?failed',
      'recent delivery failures',
      data.deliveries?.filter((row) => row.state === 'failed').length,
    ],
    [
      'workspaces?incidents',
      'open incidents',
      data.workspaces.reduce((n, w) => n + Number(w.incidents), 0),
    ],
  ] as const;
  const unknown = counts.filter(([, , n]) => n == null || !Number.isFinite(n));
  const overdue =
    !data.worker ||
    !data.settings.heartbeat ||
    data.now - data.settings.heartbeat > 180000;
  const issues = counts.filter(([, , n]) => n != null && n > 0);
  const unavailable = failed || unknown.length || !data.settings.completed;
  const attention = issues.length || overdue || data.settings.last_failure;
  return (
    <>
      <h2>
        {unavailable
          ? 'Incomplete snapshot'
          : attention
            ? 'Needs attention'
            : 'All clear · ' + time(data.now)}
      </h2>
      {failed && (
        <Alert variant="attention" role="status">
          Refresh failed. Showing the last snapshot.
        </Alert>
      )}
      {!data.settings.completed && <p>Waiting for a completed worker cycle.</p>}
      {unknown.map(([id, label]) => (
        <p key={id}>Unavailable · {label}</p>
      ))}
      {overdue && <p>Worker heartbeat overdue or unavailable</p>}
      <div className="actions">
        {issues.map(([id, label, n]) => (
          <a key={id} href={'#' + id}>
            {n} {label}
          </a>
        ))}
      </div>
    </>
  );
}

function PasskeyMigration({ data }: { data: AdminOverview }) {
  const since = data.settings.passkey_tracking_since;
  const stats = migrationSummary(data.users);
  if (!since)
    return (
      <Alert role="status">
        Passkey tracking unavailable. Refresh to check again.
      </Alert>
    );
  return (
    <Card
      role="region"
      aria-labelledby="migration-heading"
      className="gap-0 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle id="migration-heading">Passkey migration</CardTitle>
        <strong>
          {stats.total ? stats.percent + '% migrated' : 'No accounts'}
        </strong>
      </div>
      <div className="my-3 flex flex-wrap gap-2">
        <StatusBadge state="operational">{stats.migrated} migrated</StatusBadge>
        <StatusBadge state="pending">{stats.pending} pending</StatusBadge>
        <span className="metric">{stats.unknown} unknown</span>
      </div>
      <p className="metric">
        Last old passkey sign-in ·{' '}
        {stats.latest ? time(stats.latest) : 'None recorded'}
      </p>
      <Disclosure
        label="How we count accounts"
        className="mt-3 text-[.8rem] text-muted"
      >
        <p>
          Tracking started {time(since)}. All {stats.total} accounts count, even
          when filtered. A successful sign-in with a pninefive.xyz passkey
          counts as migrated. Saving a key alone stays pending. Unknown means we
          haven’t identified a key yet. Old passkeys still work.
        </p>
      </Disclosure>
    </Card>
  );
}

function Limits({ space }: { space: AdminOverview['workspaces'][number] }) {
  const [limits, setLimits] = useState({
    monitors: space.monitor_limit,
    servers: space.server_limit,
    hooks: space.hook_limit,
  });
  const fields = [
    ['monitors', 'Monitors', 100],
    ['servers', 'Servers', 100],
    ['hooks', 'Webhooks', 25],
  ] as const;
  const over = fields.filter(([key]) => space[key] > limits[key]);
  return (
    <>
      {fields.map(([key, label, max]) => (
        <Label key={key} className="grid items-stretch">
          {label} · {space[key]} in use
          <Input
            type="number"
            name={key}
            min={0}
            max={max}
            required
            defaultValue={limits[key]}
            aria-label={label}
            onChange={(event) =>
              setLimits({ ...limits, [key]: event.target.valueAsNumber })
            }
          />
        </Label>
      ))}
      <p role="status">
        {over.length > 0 && (
          <strong>
            Below current usage · {over.map(([, label]) => label).join(', ')}
            .{' '}
          </strong>
        )}
        Existing resources keep running. New additions are blocked at or above
        each limit.
      </p>
    </>
  );
}

function GuardModeView({ request, retire }: ReturnType<typeof useAccess>) {
  const [tab, setTab] = useState(activeTab);
  const [report, setReport] = useState(selectedReport);
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<{ kind: Action; target: string }>();
  const [visitTarget, setVisit] = useState<Visit>();
  const [filter, setFilter] = useState(activeFilter);
  const [receipt, record] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const load = useCallback(
    (signal: AbortSignal) =>
      request<AdminOverview>('/admin/overview', 'GET', undefined, signal),
    [request],
  );
  const { data, error, refresh } = useResource(
    load,
    0,
    30000,
    tab !== 'reports',
  );
  useEffect(() => {
    if (!data?.handle) return;
    try {
      const cached = sessionStorage.getItem(returnFilter);
      sessionStorage.removeItem(returnFilter);
      if (!cached) return;
      const saved = JSON.parse(cached);
      if (
        saved.actor === data.handle &&
        saved.route === location.hash &&
        saved.expires > Date.now() &&
        typeof saved.query === 'string' &&
        saved.query.length <= 120
      )
        setQuery(saved.query);
    } catch {
      /* Optional per-tab recovery. */
    }
  }, [data?.handle]);
  useEffect(() => {
    function hash() {
      setTab(activeTab());
      setReport(selectedReport());
      setFilter(activeFilter());
      setQuery('');
      record('');
      setVisit(undefined);
      setAction(undefined);
    }
    window.addEventListener('hashchange', hash);
    return () => {
      window.removeEventListener('hashchange', hash);
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    const expiry = setTimeout(
      () => {
        if (retire()) location.replace('/app?admin-login');
      },
      Math.max(0, data.until - data.now),
    );
    return () => clearTimeout(expiry);
  }, [data, retire]);

  async function enter({ workspace: target, kind, id }: Visit) {
    if (!data || error || busy) return;
    setBusy(true);
    setFailure('');
    try {
      const visit = await request<{ id: string }>('/admin/manage', 'POST', {
        action: 'enter',
        target,
      });
      const destination =
        kind === 'server'
          ? '#infrastructure?server='
          : kind === 'monitor'
            ? '#monitors?monitor='
            : '';
      const origin = filters.includes(location.hash)
        ? location.hash
        : '#' + tab;
      try {
        sessionStorage.removeItem(returnFilter);
        if (query.trim())
          sessionStorage.setItem(
            returnFilter,
            JSON.stringify({
              actor: data.handle,
              route: origin,
              query,
              expires: Math.min(data.until, Date.now() + 15 * 60_000),
            }),
          );
      } catch {
        /* Entry remains available with storage disabled. */
      }
      if (retire())
        location.assign(
          '/admin/workspace/' +
            encodeURIComponent(visit.id) +
            '?from=' +
            encodeURIComponent(origin) +
            (kind === 'alerts'
              ? '#alerts'
              : destination && id
                ? destination + encodeURIComponent(id)
                : ''),
        );
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }
  const visit = (
    workspace: string,
    kind?: 'server' | 'monitor',
    row?: { id: string; name: string },
  ) =>
    kind && !row?.id ? (
      <span>Refresh to open</span>
    ) : (
      <Button
        variant="secondary"
        size="sm"
        disabled={busy || !!error}
        onClick={() =>
          setVisit({ workspace, kind, id: row?.id, name: row?.name })
        }
      >
        {kind ? 'Open ' + kind : 'Enter workspace'}
      </Button>
    );
  const chosen =
    !error &&
    visitTarget &&
    data?.workspaces.some((w) => w.slug === visitTarget.workspace) &&
    (!visitTarget.kind ||
      (visitTarget.kind === 'alerts'
        ? data.deliveries.some(
            (d) =>
              d.workspace === visitTarget.workspace &&
              d.event === visitTarget.name &&
              d.created === visitTarget.created &&
              d.state === 'failed',
          )
        : (visitTarget.kind === 'server' ? data.servers : data.monitors).some(
            (r) =>
              r.id === visitTarget.id &&
              r.workspace === visitTarget.workspace &&
              r.name === visitTarget.name,
          )));
  const control = (kind: Action, target: string, label = labels[kind]) => (
    <Button
      variant="ghost"
      size="sm"
      disabled={!!error}
      onClick={() => setAction({ kind, target })}
    >
      {label}
    </Button>
  );
  const selected = data?.workspaces.find(
    (item) => item.slug === action?.target,
  );
  const subject = data?.users.find((item) => item.id === action?.target);
  const workspaceName = (slug: string) =>
    data?.workspaces.find((item) => item.slug === slug)?.name ?? slug;
  const needle = query.trim().toLowerCase();
  const match = (...fields: (string | number | undefined)[]) =>
    !needle ||
    fields.some(
      (value) => value != null && String(value).toLowerCase().includes(needle),
    );
  const close = () => setAction(undefined);
  const missing = (seen?: number) =>
    !seen || Number(data?.now) - Number(seen) > 90000;
  const serverState = (seen?: number) =>
    !seen ? 'pending' : missing(seen) ? 'offline' : 'online';
  const servers =
    data?.servers.filter(
      (r) =>
        match(
          r.name,
          workspaceName(r.workspace),
          serverState(r.seen),
          r.cpu == null ? '—' : r.cpu + '%',
          percent(r.used, r.memory),
          percent(r.disk_used, r.disk),
          time(r.seen),
        ) &&
        (filter !== 'missing' || missing(r.seen)),
    ) ?? [];
  const monitors =
    data?.monitors.filter(
      (r) =>
        match(
          r.name,
          r.kind,
          workspaceName(r.workspace),
          r.paused ? 'paused' : r.state,
          r.failures,
          time(r.checked),
        ) &&
        (filter !== 'late' ||
          (!r.paused && r.due != null && r.due < data.now - 90000)),
    ) ?? [];
  const deliveries =
    data?.deliveries.filter(
      (r) =>
        match(
          workspaceName(r.workspace),
          r.event,
          r.state,
          r.attempts,
          time(r.created),
        ) &&
        (filter !== 'failed' || r.state === 'failed'),
    ) ?? [];
  const spaces =
    data?.workspaces.filter(
      (r) =>
        match(
          r.name,
          r.slug,
          r.handle ? '@' + r.handle : 'Unlinked',
          r.monitors + ' / ' + r.monitor_limit,
          r.servers + ' / ' + r.server_limit,
          r.hooks + ' / ' + r.hook_limit,
          r.incidents,
        ) &&
        (filter !== 'incidents' || r.incidents > 0),
    ) ?? [];
  const userState = (row: AdminOverview['users'][number]) =>
    row.owner
      ? 'Owner'
      : row.admin
        ? 'Admin'
        : row.suspended
          ? 'Suspended'
          : 'Active';
  const customPanel = tab === 'reports' || tab === 'probes';
  const age = data
    ? Math.max(0, Math.round((Date.now() - data.now) / 1000))
    : 0;
  return (
    <>
      <header>
        <Brand href="/app" />
        <strong>God Mode</strong>
        <span id="actor" className="metric">
          {data && '@' + data.handle}
        </span>
        <ThemeButton />
        <Button asChild variant="secondary" size="sm">
          <a href="/app" onClick={() => retire()}>
            Exit admin
          </a>
        </Button>
      </header>
      <main>
        <nav id="tabs" aria-label="Administration">
          {(Object.keys(tabs) as Tab[]).map((key) => (
            <a
              key={key}
              href={'#' + key}
              aria-current={key === tab ? 'page' : undefined}
            >
              {tabs[key]}
            </a>
          ))}
        </nav>
        {!customPanel && (
          <Heading
            title={tabs[tab]}
            description={
              data
                ? (error ? 'Last known · ' + age + 's ago · ' : 'Updated ') +
                  time(data.now) +
                  ' · Access until ' +
                  time(data.until)
                : 'Verifying access…'
            }
          >
            <Button variant="secondary" onClick={refresh}>
              Refresh
            </Button>
          </Heading>
        )}
        {receipt && <Alert role="status">{receipt}</Alert>}
        {(error || failure) && (
          <Alert variant="destructive" role="alert">
            {failure || error}
            {error &&
              data &&
              ' · Refresh failed. Showing the previous snapshot.'}
          </Alert>
        )}
        {!data && !error && <Loading inline label="Loading admin dashboard…" />}
        {tab !== 'overview' && !customPanel && (
          <div className="actions">
            <Label className="grid items-stretch">
              Filter results
              <Input
                id="search"
                type="search"
                value={query}
                maxLength={120}
                onChange={(event) => setQuery(event.target.value)}
              />
            </Label>
            {query && (
              <Button
                variant="plain"
                size="sm"
                onClick={() => {
                  setQuery('');
                  document.getElementById('search')?.focus();
                }}
              >
                Clear filter
              </Button>
            )}
          </div>
        )}
        {customPanel && error && (
          <Button variant="plain" onClick={refresh}>
            Retry access check
          </Button>
        )}
        {data && (
          <section id="results">
            {tab === 'probes' && !error && (
              <CommunityProbes key={data.handle} request={request} />
            )}
            {tab === 'reports' && !error && (
              <Reports key={report} slug={report} request={request} />
            )}
            {tab === 'overview' && (
              <>
                <Card className="gap-3 p-4">
                  <Attention data={data} failed={!!error} />
                  <Disclosure label="Cycle details">
                    <p>
                      Last completed cycle · {time(data.settings.completed)} ·
                      Oldest due notification ·{' '}
                      {data.settings.oldest_due
                        ? time(data.settings.oldest_due)
                        : 'None'}
                    </p>
                  </Disclosure>
                  {!!data.settings.last_failure && (
                    <Alert variant="attention" role="status">
                      Recent processing failure ·{' '}
                      {time(data.settings.last_failure)}
                    </Alert>
                  )}
                </Card>
                <div
                  className={`grid grid-cols-[repeat(5,1fr)] gap-3 [&>div]:p-[1.2rem] [&>div]:rounded-[1rem] [&>div]:bg-surface [&>div]:text-[.875rem] [&>div]:text-muted
            [&_strong]:block [&_strong]:text-[2.25rem] [&_strong]:tracking-[-.05em] [&_strong]:text-text
            below-48rem:grid-cols-[repeat(2,1fr)] below-48rem:[&>:last-child]:col-[1/-1]`}
                >
                  {[
                    ['Users', data.users.length],
                    ['Workspaces', data.workspaces.length],
                    ['Monitors', data.monitors.length],
                    ['Servers', data.servers.length],
                    [
                      'Open incidents',
                      data.workspaces.reduce(
                        (total, row) => total + Number(row.incidents),
                        0,
                      ),
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <a
                        href={
                          '#' +
                          ({
                            Users: 'users',
                            Workspaces: 'workspaces',
                            Monitors: 'monitoring',
                            Servers: 'fleet',
                          }[String(label)] ?? 'workspaces?incidents')
                        }
                      >
                        {label}
                        <strong>{value}</strong>
                      </a>
                    </div>
                  ))}
                </div>
                <Card className="flex-row flex-wrap items-center gap-[.8rem] p-4">
                  {error ? (
                    ['API', 'Database', 'Worker'].map((label) => (
                      <StatusBadge key={label} state="pending">
                        {label} unknown
                      </StatusBadge>
                    ))
                  ) : (
                    <>
                      <StatusBadge state="operational">API online</StatusBadge>
                      <StatusBadge state="operational">
                        Database online
                      </StatusBadge>
                      <StatusBadge state={data.worker ? 'operational' : 'down'}>
                        {data.worker ? 'Worker online' : 'Worker overdue'}
                      </StatusBadge>
                    </>
                  )}
                  <span className="metric">
                    Worker heartbeat · {time(data.settings.heartbeat)}
                  </span>
                  <Disclosure label="Capacity settings" className="ms-auto">
                    {control(
                      'capacity',
                      '',
                      'Account cap · ' + data.settings.capacity,
                    )}
                  </Disclosure>
                </Card>
              </>
            )}
            {filter && tab !== 'fleet' && (
              <p>
                <a href={'#' + tab}>Show all {tabs[tab].toLowerCase()} →</a>
              </p>
            )}
            {tab === 'workspaces' && (
              <AdminTable
                filtered={!!needle}
                title={
                  filter === 'incidents'
                    ? 'Open incidents by workspace · ' +
                      spaces.reduce((n, w) => n + Number(w.incidents), 0)
                    : 'Workspaces'
                }
                columns={[
                  'Workspace',
                  'Owner',
                  'Monitors',
                  'Servers',
                  'Hooks',
                  'Open incidents',
                  'Manage',
                ]}
                rows={spaces.map((row) => ({
                  id: row.slug,
                  cells: [
                    <>
                      <strong>{row.name}</strong>
                      <small>{row.slug}</small>
                    </>,
                    row.handle ? '@' + row.handle : 'Unlinked',
                    row.monitors + ' / ' + row.monitor_limit,
                    row.servers + ' / ' + row.server_limit,
                    row.hooks + ' / ' + row.hook_limit,
                    row.incidents,
                    <div className="actions">
                      {control('policy', row.slug, 'Settings')}
                      {visit(row.slug)}
                    </div>,
                  ],
                }))}
              />
            )}
            {tab === 'users' && <PasskeyMigration data={data} />}
            {tab === 'users' && (
              <AdminTable
                filtered={!!needle}
                title="Accounts"
                columns={[
                  'User',
                  'Created',
                  'Sessions',
                  'Passkey',
                  'Access',
                  'Manage',
                ]}
                rows={data.users
                  .filter((row) =>
                    match(
                      '@' + row.handle,
                      row.name,
                      time(row.created),
                      row.sessions,
                      userState(row),
                      passkeyLabel(row),
                      row.legacy_login ? time(row.legacy_login) : '',
                    ),
                  )
                  .map((row) => ({
                    id: row.id,
                    cells: [
                      <>
                        <strong>@{row.handle}</strong>
                        <small>{row.name}</small>
                      </>,
                      time(row.created),
                      row.sessions,
                      <>
                        {passkeyLabel(row)}
                        {row.passkey_status === 'pending' &&
                          row.native_saved && (
                            <small>Saved · sign in to confirm</small>
                          )}
                        {row.legacy_login && (
                          <small>Old key · {time(row.legacy_login)}</small>
                        )}
                      </>,
                      <StatusBadge
                        state={row.suspended ? 'down' : 'operational'}
                      >
                        {userState(row)}
                      </StatusBadge>,
                      row.owner ? (
                        'Protected'
                      ) : row.admin ? (
                        data.canManageAdmins ? (
                          control('revoke-admin', row.id)
                        ) : (
                          'Protected'
                        )
                      ) : (
                        <Disclosure label="Manage access">
                          <div className="actions">
                            {data.canManageAdmins &&
                              !row.suspended &&
                              control('grant-admin', row.id)}
                            {control('revoke', row.id)}
                            {control(
                              row.suspended ? 'restore' : 'suspend',
                              row.id,
                            )}
                          </div>
                        </Disclosure>
                      ),
                    ],
                  }))}
              />
            )}
            {tab === 'fleet' && (
              <ToggleGroup
                type="single"
                aria-label="Server filter"
                value={filter === 'missing' ? 'missing' : filter ? '' : 'all'}
                onValueChange={(value) => {
                  if (value === 'missing') location.hash = 'fleet?missing';
                  else if (value === 'all') location.hash = 'fleet';
                }}
              >
                <ToggleGroupItem value="missing">
                  Needs attention
                </ToggleGroupItem>
                <ToggleGroupItem value="all">All servers</ToggleGroupItem>
              </ToggleGroup>
            )}
            {tab === 'fleet' && (
              <AdminTable
                filtered={!!needle}
                title="Servers"
                columns={[
                  'Server',
                  'Workspace',
                  'Agent',
                  'CPU',
                  'Memory',
                  'Disk',
                  'Last report',
                  'Manage',
                ]}
                rows={servers
                  .sort((a, b) => (a.seen || 0) - (b.seen || 0))
                  .map((row, index) => ({
                    id: row.id ?? String(index),
                    cells: [
                      row.name,
                      workspaceName(row.workspace),
                      <StatusBadge state={serverState(row.seen)} />,
                      row.cpu == null ? '—' : row.cpu + '%',
                      percent(row.used, row.memory),
                      percent(row.disk_used, row.disk),
                      time(row.seen),
                      visit(row.workspace, 'server', row),
                    ],
                  }))}
              />
            )}
            {tab === 'monitoring' && (
              <>
                {filter !== 'failed' && (
                  <AdminTable
                    filtered={!!needle}
                    title={filter === 'late' ? 'Late checks' : 'Monitor health'}
                    columns={[
                      'Monitor',
                      'Workspace',
                      'Status',
                      'Failures',
                      'Last check',
                      'Manage',
                    ]}
                    rows={monitors.map((row, index) => ({
                      id: row.id ?? String(index),
                      cells: [
                        <>
                          <strong>{row.name}</strong>
                          <small>{row.kind}</small>
                        </>,
                        workspaceName(row.workspace),
                        <StatusBadge
                          state={row.paused ? 'paused' : row.state}
                        />,
                        row.failures,
                        time(row.checked),
                        visit(row.workspace, 'monitor', row),
                      ],
                    }))}
                  />
                )}
                {filter !== 'late' && (
                  <AdminTable
                    filtered={!!needle}
                    title={
                      filter === 'failed'
                        ? 'Recent delivery failures'
                        : 'Latest deliveries'
                    }
                    columns={[
                      'Workspace',
                      'Event',
                      'State',
                      'Attempts',
                      'Created',
                      'Manage',
                    ]}
                    rows={deliveries.map((row, index) => ({
                      id: row.id ?? String(index),
                      cells: [
                        workspaceName(row.workspace),
                        row.event,
                        <StatusBadge state={row.state} />,
                        row.attempts,
                        time(row.created),
                        row.state === 'failed' ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy || !!error}
                            onClick={() =>
                              setVisit({
                                workspace: row.workspace,
                                kind: 'alerts',
                                name: row.event,
                                created: row.created,
                              })
                            }
                          >
                            Review alerts
                          </Button>
                        ) : (
                          '—'
                        ),
                      ],
                    }))}
                  />
                )}
              </>
            )}
            {tab === 'audit' && (
              <AdminTable
                filtered={!!needle}
                title="Admin activity"
                columns={['When', 'Actor', 'Action', 'Target', 'Details']}
                rows={data.audit
                  .filter((row) =>
                    match(
                      time(row.created),
                      row.handle ?? 'Former admin',
                      row.action,
                      row.target,
                      row.detail,
                    ),
                  )
                  .slice(0, 100)
                  .map((row, index) => ({
                    id: row.id ?? String(index),
                    cells: [
                      time(row.created),
                      row.handle ?? 'Former admin',
                      row.action,
                      row.target,
                      <Disclosure label="Event details">
                        {row.id} · {row.detail}
                      </Disclosure>,
                    ],
                  }))}
              />
            )}
          </section>
        )}
        {visitTarget && (
          <Dialog title="Enter workspace?" close={() => setVisit(undefined)}>
            <p>
              Visit {workspaceName(visitTarget.workspace)} (
              {visitTarget.workspace}) as a platform administrator. This visit
              is recorded.
            </p>
            {visitTarget.kind === 'alerts' ? (
              <p>
                Review alerts · {visitTarget.name} · {time(visitTarget.created)}
              </p>
            ) : (
              visitTarget.kind && (
                <p>
                  Open {visitTarget.kind} <strong>{visitTarget.name}</strong> ·
                  #{visitTarget.id?.slice(0, 8)}
                </p>
              )
            )}
            {!chosen && (
              <Alert variant="destructive" role="alert">
                Selection unavailable or changed. Refresh and select again.
              </Alert>
            )}
            <Button
              variant="primary"
              disabled={busy || !chosen}
              onClick={() => {
                setVisit(undefined);
                void enter(visitTarget);
              }}
            >
              Enter workspace
            </Button>
          </Dialog>
        )}
      </main>
      {action && data && (
        <Dialog
          title={
            (action.kind === 'policy'
              ? selected?.name + ' settings'
              : labels[action.kind]) + (subject ? ' · @' + subject.handle : '')
          }
          close={close}
        >
          <ActionForm
            disabled={
              !!error ||
              (action.kind === 'policy' && !selected) ||
              (!['capacity', 'policy'].includes(action.kind) && !subject)
            }
            label={labels[action.kind]}
            close={close}
            submit={async (form) => {
              const payload =
                action.kind === 'policy'
                  ? {
                      monitors: Number(field(form, 'monitors')),
                      servers: Number(field(form, 'servers')),
                      hooks: Number(field(form, 'hooks')),
                      agentSignup: form.has('agentSignup'),
                      webhookSignup: form.has('webhookSignup'),
                    }
                  : action.kind === 'capacity'
                    ? { value: Number(field(form, 'value')) }
                    : {};
              await request('/admin/manage', 'POST', {
                action: action.kind,
                target: action.target,
                ...payload,
              });
              record(
                labels[action.kind] +
                  ' · ' +
                  (subject
                    ? '@' + subject.handle
                    : (selected?.name ?? 'Platform')) +
                  ' · Completed',
              );
              close();
              refresh();
            }}
          >
            {action.kind === 'policy' && selected && (
              <>
                <Limits space={selected} />
                <Label>
                  <Checkbox
                    name="agentSignup"
                    defaultChecked={selected.agent_signup}
                  />
                  Allow new agents
                </Label>
                <Label>
                  <Checkbox
                    name="webhookSignup"
                    defaultChecked={selected.webhook_signup}
                  />
                  Allow new webhooks
                </Label>
              </>
            )}
            {action.kind === 'capacity' && (
              <Label className="grid items-stretch">
                Maximum accounts
                <Input
                  type="number"
                  name="value"
                  min={0}
                  max={10000}
                  required
                  defaultValue={data.settings.capacity}
                />
              </Label>
            )}
            {subject && (
              <p>
                Current role · {subject.admin ? 'Admin' : 'Member'}.{' '}
                {effects[action.kind]} This change will appear in the audit log.
              </p>
            )}
          </ActionForm>
        </Dialog>
      )}
    </>
  );
}
