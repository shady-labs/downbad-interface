import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { shareOrigin } from '../../../shared/brand.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import {
  consumeProposal,
  createRoute,
  isScheduledJobsRoute,
  scheduledJobsRoute,
  describeMonitor,
  checkLocationLabel,
  isManagedRegion,
  managedRegions,
  secondaryRegions,
  linkNames,
  matching,
  monitorRoute,
  serverRoute,
  settingsMatch,
  everyLabel,
} from '../../../shared/monitoring.ts';
import type { Association } from '../../../shared/monitoring.ts';
import { locations } from '../../../shared/diagnostics.ts';
import { canSelectDelhi, delhiLabel } from '../../../shared/community.ts';
import { stateNames } from '../../../shared/statusSummary.ts';
import { Linked } from './Linked.tsx';
import { unchanged } from '../../../shared/monitoring.ts';
import { FirstSteps } from './FirstSteps.tsx';
import { emailAlertsPath } from '../alerts/emailRule.ts';
import { HttpError, type Request } from '../../../shared/http.ts';
import {
  targetIdentity,
  safeTarget,
  checkState,
  retryLabel,
  compareEndpoint,
  firstCheckLabel,
} from '../../../shared/monitoring.ts';
import { CheckHistory, CheckStrip } from './MonitorAnalytics.tsx';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import type {
  DelhiBeta,
  EmailAlerts,
  EmailRule,
  List,
  Monitor,
  Server,
  Region,
  Webhook,
} from '../../../shared/contracts.ts';
import type { FeatureProps } from '../contracts.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Input, NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card, CardContent } from '../../../ui/shadcn/card.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';

const visibilityLabels = {
  private: 'Project only',
  radar: 'Public radar',
  status: 'Status page',
  both: 'Status page + public radar',
};
// The list names visibility only when it differs from the private default.
function listVisibility(item: Monitor) {
  if (item.visibility)
    return item.visibility === 'private'
      ? null
      : visibilityLabels[item.visibility];
  return item.published ? 'Listed on status page' : null;
}
function visibilityLabel(item: Monitor) {
  if (item.visibility) return visibilityLabels[item.visibility];
  // Older APIs only report the status-page setting.
  return item.published ? 'Listed on status page' : 'Off status page';
}
// What needs attention first: down, then slow, then overdue.
const problemOrder = ['down', 'degraded', 'stale'];
// The list and its summary read worst first; anything unlisted sorts before healthy.
const listOrder = [
  'down',
  'degraded',
  'stale',
  'pending',
  'paused',
  'operational',
];
const listRank = (state: string) => {
  const rank = listOrder.indexOf(state);
  return rank < 0 ? listOrder.length - 1.5 : rank;
};
const summaryWords: Record<string, string> = { stale: 'overdue' };
function monitorSummary(monitors: Monitor[], jobs: boolean) {
  const counts = new Map<string, number>();
  for (const m of monitors) {
    const state = checkState(m);
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  const parts = [...counts]
    .sort(([a], [b]) => listRank(a) - listRank(b))
    .map(([state, n]) => (
      <span key={state} className={summaryInk[state]}>
        {n +
          ' ' +
          (summaryWords[state] ?? (stateNames[state] ?? state).toLowerCase())}
      </span>
    ));
  return (
    <>
      {monitors.length +
        (jobs ? ' job' : ' monitor') +
        (monitors.length === 1 ? '' : 's')}
      {parts.map((part) => (
        <Fragment key={part.key}> · {part}</Fragment>
      ))}
    </>
  );
}
// Each count reads in its signal colour; the words carry the meaning too.
const summaryInk: Record<string, string> = {
  down: 'text-destructive',
  degraded: 'text-attention',
  stale: 'text-attention',
  operational: 'text-healthy-ink',
};
const problemWords: Record<string, string> = {
  down: 'is down',
  degraded: 'is slow',
  stale: 'is overdue',
};
// The callout takes its problem's signal: coral for down, purple for slow,
// the plain panel for overdue, each with the matching pixel shade.
const problemSurfaces: Record<string, string> = {
  down: 'bg-destructive-surface pixel-tint-destructive',
  degraded: 'bg-accent pixel-tint-attention',
  stale: 'bg-panel',
};
const problemTones: Record<string, string> = {
  down: 'down',
  degraded: 'degraded',
  stale: 'neutral',
};

function ProblemCallout({
  monitors,
  api,
  route,
}: {
  monitors: Monitor[];
  api: Request;
  /** Opens a monitor, keeping the Scheduled jobs context when it applies. */
  route(id: string): string;
}) {
  const problems = monitors
    .filter((m) => problemOrder.includes(checkState(m)))
    .sort(
      (a, b) =>
        problemOrder.indexOf(checkState(a)) -
        problemOrder.indexOf(checkState(b)),
    );
  const first = problems[0];
  if (!first) return null;
  const state = checkState(first);
  const latest = first.recentChecks?.[0];
  const facts = [
    latest?.httpStatus ? 'HTTP ' + latest.httpStatus : null,
    first.type !== 'heartbeat' && latest?.latency != null
      ? latest.latency + ' ms'
      : null,
    checkLocationLabel(first, latest) === 'Location unavailable'
      ? null
      : checkLocationLabel(first, latest),
    latest?.detail ?? null,
  ].filter((fact, i, all) => fact !== null && all.indexOf(fact) === i);
  return (
    <section
      className={
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4 shadow-pixel-lg [overflow-wrap:anywhere] ' +
        problemSurfaces[state]
      }
      data-tone={problemTones[state]}
      aria-label="Needs attention"
    >
      <div className="min-w-0">
        <strong className="block">
          {first.name}{' '}
          <span className={summaryInk[state]}>{problemWords[state]}</span>
        </strong>
        <small className="block mt-1 text-muted">
          {[
            ...facts,
            problems.length > 1
              ? problems.length - 1 + ' more need attention'
              : null,
          ]
            .filter((fact) => fact !== null)
            .join(' · ') || stateNames[state]}
        </small>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <AlertCoverage api={api} monitor={first.id} />
        <Button asChild variant="secondary" size="sm">
          <a href={route(first.id)}>Inspect check</a>
        </Button>
      </div>
    </section>
  );
}

// Whether an enabled rule tells someone when this monitor goes down.
export function alertCovers(
  hooks: Webhook[],
  email: EmailRule[],
  monitor: string,
) {
  return (
    hooks.some(
      (rule) =>
        rule.enabled &&
        (rule.event === 'down' || rule.event === 'both') &&
        (!rule.monitor || rule.monitor === monitor),
    ) ||
    email.some(
      (rule) =>
        rule.enabled &&
        rule.source === 'monitors' &&
        (!rule.targetId || rule.targetId === monitor),
    )
  );
}

// Mounted only while a monitor needs attention, so the alert read is skipped otherwise.
function AlertCoverage({ api, monitor }: { api: Request; monitor: string }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [hooks, email] = await Promise.all([
        api<List<Webhook>>('/webhooks', 'GET', undefined, signal),
        api<EmailAlerts>(emailAlertsPath, 'GET', undefined, signal),
      ]);
      return { hooks: hooks.items, email: email.rules };
    },
    [api],
  );
  const { data } = useResource(load, 0);
  if (!data || !Array.isArray(data.hooks) || !Array.isArray(data.email))
    return null;
  const covered = alertCovers(data.hooks, data.email, monitor);
  if (covered) return null;
  return (
    <>
      <small className="text-muted">
        No alert rule covers it, so no one is notified.
      </small>
      <Button asChild variant="secondary" size="sm">
        <a href={'#alerts?monitor=' + encodeURIComponent(monitor) + '&new=1'}>
          Create alert
        </a>
      </Button>
    </>
  );
}

const monitorTypes = {
  http: 'Website',
  tcp: 'TCP port',
  heartbeat: 'Scheduled job',
};
type Mode =
  | { kind: 'edit'; item: Monitor }
  | { kind: 'delete'; item: Monitor }
  | {
      kind: 'new';
      seed?: Monitor;
      server?: string;
      target?: string;
      job?: boolean;
    }
  | { kind: 'heartbeat'; id: string; url: string };

function EndpointChange({
  current,
  proposed,
  type,
}: {
  current: string;
  proposed: string;
  type: Monitor['type'];
}) {
  const { before, after, queryChanged, downgrade } = compareEndpoint(
    current,
    proposed,
    type,
  );
  return (
    <>
      <p>
        Current <bdi dir="ltr">{before?.join('') || 'Unavailable'}</bdi>
      </p>
      <p>
        Proposed{' '}
        <bdi dir="ltr">
          {after?.map((part, index) =>
            part === before?.[index] ? (
              part
            ) : (
              <strong key={index} className="underline">
                {part}
              </strong>
            ),
          ) ?? 'Enter a valid target'}
        </bdi>
      </p>
      {queryChanged && <p>Query changed · Values hidden</p>}
      {downgrade && <p>The new URL uses an unencrypted connection.</p>}
    </>
  );
}

function MonitorForm({
  regions,
  regional,
  delhiBeta,
  proposal,
  job,
  dirty,
  stale,
  reload,
  api,
  server,
  item,
  seed,
  separate,
  pilot,
  demo,
  close,
  save,
}: {
  regions: Region[];
  regional: boolean;
  delhiBeta: DelhiBeta | null;
  proposal?: string;
  job?: boolean;
  dirty(): void;
  stale?: boolean;
  reload(): void;
  api: Request;
  server?: string;
  item?: Monitor;
  seed?: Monitor;
  separate(item: Monitor): void;
  pilot: boolean;
  demo: boolean;
  close(): void;
  save(data: object, server?: Server): Promise<void>;
}) {
  const [type, setType] = useState<Monitor['type']>(
    item?.type ??
      seed?.type ??
      (job
        ? 'heartbeat'
        : proposal && !proposal.includes('://')
          ? 'tcp'
          : 'http'),
  );
  const [targets, changeTargets] = useState({
    http: '',
    tcp: '',
    heartbeat: '',
    [type]: item?.target ?? seed?.target ?? proposal ?? '',
  });
  const target = targets[type];
  const [published, publish] = useState(item?.published ?? false);
  const [paused, pause] = useState(item?.paused ?? false);
  const [failures, setFailures] = useState(String(item?.failureThreshold ?? 2));
  const radar = item?.visibility === 'both' || item?.visibility === 'radar';
  const custom = useRef<HTMLDivElement>(null);
  const [customOpen, showCustom] = useState(!!server);
  useEffect(() => {
    if (item) document.getElementById('monitor-editor')?.focus();
  }, [item]);
  const load = useCallback(
    (signal: AbortSignal) =>
      item
        ? Promise.resolve({ items: [] as Server[] })
        : api<List<Server>>('/servers', 'GET', undefined, signal),
    [item, api],
  );
  const { data, error, refresh } = useResource(load, 0);
  const [serverId, setServerId] = useState(server ?? '');
  const host = data?.items.find((s) => s.id === serverId);
  const [placement, setPlacement] = useState<{
    primary: Region | 'auto';
    extra: Region[];
  }>(() => ({
    primary:
      regional && (item?.regionMode === 'auto' || !item)
        ? 'auto'
        : (item?.region ?? 'iad1'),
    extra: secondaryRegions(item),
  }));
  const { primary, extra } = placement;
  const region = primary === 'auto' ? (item?.region ?? 'iad1') : primary;
  const available = (candidate: Region) =>
    candidate === 'iad1' || regions.includes(candidate);
  const remote =
    type === 'http' && (primary !== 'iad1' || extra.some((r) => r !== 'iad1'));
  const min = remote ? 300 : pilot ? 120 : 30;
  // New monitors check once a day; a shorter interval is a choice, which keeps
  // the scheduler from running checks nobody asked to be that frequent.
  const dailyCheckSeconds = 86400;
  const [periods, setPeriods] = useState<
    Partial<Record<Monitor['type'], string>>
  >({});
  const requested =
    periods[type] ?? String(item?.intervalSeconds ?? dailyCheckSeconds);
  const [editedRemote, edited] = useState(false);
  const limited = remote && !editedRemote && Number(requested) < min;
  const interval = limited ? String(min) : requested;
  const [name, setName] = useState(item?.name ?? '');
  const [delhi, setDelhi] = useState(!!item?.delhiCommunity);
  const changed =
    item &&
    type !== 'heartbeat' &&
    targetIdentity(target, type) !== targetIdentity(item.target ?? '', type);
  const canAddDelhi = canSelectDelhi(delhiBeta, target);
  const compareDelhi =
    delhi && (canAddDelhi || (!changed && !!item?.delhiCommunity));
  const fromServer = !!server && !!serverId && type !== 'heartbeat';
  const defaultName = fromServer
    ? (host?.name ?? '')
    : type === 'heartbeat'
      ? ''
      : (safeTarget(target, type).split(/[/?]/)[0] ?? '').slice(0, 80);
  const audience =
    [
      published ? 'Status page' : '',
      radar ? (paused ? 'radar paused' : 'Public radar') : '',
    ]
      .filter(Boolean)
      .join(' + ') || 'Project only';
  return (
    <div
      id="monitor-editor"
      className="monitor-editor min-w-0 [overflow-wrap:anywhere]"
      tabIndex={-1}
      onChange={dirty}
      onInvalid={(e) => {
        // Open synchronously so the browser can focus the invalid field.
        if (e.target instanceof Node && custom.current?.contains(e.target))
          flushSync(() => showCustom(true));
      }}
    >
      <ActionForm
        close={close}
        disabled={stale}
        label={
          changed
            ? 'Replace target'
            : item
              ? 'Save monitor'
              : host
                ? 'Create & link to ' + host.name
                : 'Create monitor'
        }
        submit={async (data) => {
          if (serverId && (!host || error))
            throw new Error(
              'Review the linked server before creating the monitor.',
            );
          await save(
            {
              name: fromServer
                ? defaultName
                : field(data, 'name') || defaultName,
              type,
              ...(type === 'http'
                ? {
                    ...(primary === 'auto' ? {} : { region }),
                    ...(regional
                      ? {
                          regionMode: primary === 'auto' ? 'auto' : 'pinned',
                          secondaryRegions: extra,
                          ...(delhiBeta?.canManage &&
                          compareDelhi !== !!item?.delhiCommunity
                            ? { delhiCommunity: compareDelhi }
                            : {}),
                        }
                      : {}),
                    ...(remote && (item?.timeoutSeconds ?? 8) > 8
                      ? { timeoutSeconds: 8 }
                      : {}),
                  }
                : {}),
              ...(changed
                ? { replaceTarget: true, expectedTarget: item.target }
                : {}),
              intervalSeconds: Number(field(data, 'intervalSeconds')),
              failureThreshold: Number(field(data, 'failureThreshold')),
              published: data.has('published'),
              paused: data.has('paused'),
              ...(type === 'heartbeat' || (item && !changed)
                ? {}
                : { target: field(data, 'target') }),
            },
            host,
          );
        }}
      >
        {!item && (
          <label>
            Monitor type
            <NativeSelect
              value={type}
              onChange={(e) => {
                const value = e.target.value;
                if (
                  value === 'http' ||
                  value === 'tcp' ||
                  value === 'heartbeat'
                )
                  setType(value);
              }}
            >
              {Object.entries(monitorTypes).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        {type !== 'heartbeat' && (
          <label>
            {' '}
            {type === 'http' ? 'Website URL' : 'Host and port'}
            <Input
              name="target"
              required
              maxLength={400}
              value={target}
              onChange={(e) =>
                changeTargets({ ...targets, [type]: e.target.value })
              }
              placeholder={
                type === 'tcp'
                  ? 'example.com:443'
                  : 'https://example.com/health'
              }
            />
          </label>
        )}
        {!fromServer && (
          <label>
            {item || type === 'heartbeat' ? 'Name' : 'Name (optional)'}
            <Input
              name="name"
              required={!defaultName || !!item}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                defaultName ||
                (type === 'heartbeat' ? 'Nightly backup' : 'Use the host name')
              }
            />
          </label>
        )}
        {!item && (serverId || !!data?.items.length) && (
          <label>
            Link to server
            <NativeSelect
              value={serverId}
              onChange={(e) => setServerId(e.target.value)}
            >
              <option value="">No linked server</option>
              {serverId && !host && (
                <option value={serverId} disabled>
                  {data ? 'Server unavailable' : 'Checking server…'}
                </option>
              )}
              {data?.items.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name} · {s.id.slice(-8)}
                </option>
              ))}
            </NativeSelect>
            {host && (
              <small>
                Only use an externally reachable endpoint for a public probe.
                Private checks stay on {host.name}.
              </small>
            )}
            {serverId && data && !host && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  Check the intended server and project. No selection was
                  substituted.
                </AlertDescription>
              </Alert>
            )}
          </label>
        )}
        {!item && error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="flex flex-wrap items-center gap-2">
              Servers unavailable.
              <Button type="button" variant="ghost" size="sm" onClick={refresh}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {changed && (
          <section
            key={target}
            className="p-4 bg-(--console-purple-panel) [overflow-wrap:anywhere]"
            aria-live="polite"
          >
            <strong>Replace this endpoint?</strong>
            <EndpointChange
              current={item.target ?? ''}
              proposed={target}
              type={type}
            />
            <p>
              Previous checks and server links will be cleared. Wait for
              recovery if there’s an active automatic incident, or keep its
              history by creating another monitor.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => separate({ ...item, target })}
            >
              Create separate monitor
            </Button>
            <Label>
              <Checkbox required onCheckedChange={dirty} />I understand the
              history will be lost
            </Label>
          </section>
        )}
        {demo && <p className="hint">Demo checks use sample data.</p>}
        <Collapsible
          ref={custom}
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
          open={customOpen}
          onOpenChange={showCustom}
        >
          <DisclosureTrigger>
            {type === 'http'
              ? 'Location, timing & visibility'
              : 'Timing & visibility'}
          </DisclosureTrigger>
          <CollapsibleContent
            forceMount
            className="grid grid-cols-[minmax(0,1fr)] gap-4 data-[state=closed]:hidden"
          >
            {type === 'http' && (
              <>
                <label>
                  {regional ? 'Primary location' : 'Check from'}
                  <NativeSelect
                    value={primary}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (next !== 'auto' && !isManagedRegion(next)) return;
                      if (next !== primary) edited(false);
                      const nextRegion =
                        next === 'auto' ? (item?.region ?? 'iad1') : next;
                      setPlacement({
                        primary: next,
                        extra: extra.filter((r) => r !== nextRegion),
                      });
                    }}
                  >
                    {regional && <option value="auto">Auto</option>}
                    {managedRegions.map((r) =>
                      available(r) || item?.region === r ? (
                        <option key={r} value={r} disabled={!available(r)}>
                          {locations[r]}
                          {!available(r) ? ' · unavailable' : ''}
                        </option>
                      ) : null,
                    )}
                  </NativeSelect>
                  {regional && primary === 'auto' && (
                    <small>
                      pninefive chooses a managed primary based on probe
                      availability and measured response. You can pin a location
                      at any time.
                    </small>
                  )}
                  {limited && (
                    <small>
                      Adjusted from {requested}s to 300s. Choose only US East to
                      restore {requested}s.
                    </small>
                  )}
                  {remote && (
                    <small>
                      Minimum interval 300 seconds · Timeout up to 8 seconds.
                      Remote manual checks are unavailable.
                    </small>
                  )}
                </label>
                {regional && (
                  <fieldset className="min-w-0">
                    <legend>Additional locations</legend>
                    <small className="text-muted">
                      Compare checks here. The primary location drives alerts.
                    </small>
                    {managedRegions
                      .filter((r) => r !== region)
                      .map((r) => {
                        const selected = extra.includes(r);
                        return (
                          <Label key={r}>
                            <Checkbox
                              checked={selected}
                              disabled={!available(r) && !selected}
                              onCheckedChange={(value) => {
                                const checked = value === true;
                                dirty();
                                edited(false);
                                setPlacement({
                                  ...placement,
                                  extra: checked
                                    ? [...extra, r]
                                    : extra.filter((value) => value !== r),
                                });
                              }}
                            />
                            {locations[r]}
                            {!available(r) ? ' · unavailable' : ''}
                          </Label>
                        );
                      })}
                    {delhiBeta?.canManage && (
                      <>
                        <Label>
                          <Checkbox
                            checked={compareDelhi}
                            disabled={!canAddDelhi && !compareDelhi}
                            onCheckedChange={(value) => {
                              dirty();
                              setDelhi(value === true);
                            }}
                          />
                          {delhiLabel}
                        </Label>
                        <small className="text-muted">
                          {changed && item?.delhiCommunity && !canAddDelhi
                            ? 'Changing the target removes its Delhi comparison.'
                            : canAddDelhi
                              ? 'Compare a public check from the volunteer connection. Your primary still drives alerts.'
                              : delhiBeta.enabled
                                ? 'Available for the project’s approved endpoint.'
                                : 'Enable project opt-in under Monitors first.'}
                        </small>
                      </>
                    )}
                  </fieldset>
                )}
              </>
            )}
            <div className="two-fields">
              <label>
                <span>
                  Interval in seconds
                  {Number(interval) > 0 && (
                    <span className="text-muted">
                      {' · ' + everyLabel(Number(interval))}
                    </span>
                  )}
                </span>
                <Input
                  name="intervalSeconds"
                  type="number"
                  min={min}
                  max={86400}
                  required
                  value={interval}
                  onChange={(e) => {
                    if (remote) edited(true);
                    setPeriods({ ...periods, [type]: e.target.value });
                  }}
                />
              </label>
              <label>
                Mark down after (failures)
                <Input
                  name="failureThreshold"
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={failures}
                  onChange={(e) => setFailures(e.target.value)}
                />
              </label>
            </div>
            <Label>
              <Checkbox
                name="published"
                checked={published}
                onCheckedChange={(value) => {
                  dirty();
                  publish(value === true);
                }}
              />
              Show on the public status page
            </Label>
            {(item?.visibility === 'both' || item?.visibility === 'radar') && (
              <p className="hint">
                Public radar is managed separately. Ask a platform operator to
                unlist it while checks continue. Pausing stops monitoring and
                hides the radar entry until checks resume.
              </p>
            )}
            {item && (
              <Label>
                <Checkbox
                  name="paused"
                  checked={paused}
                  onCheckedChange={(value) => {
                    dirty();
                    pause(value === true);
                  }}
                />
                Pause checks
              </Label>
            )}
          </CollapsibleContent>
        </Collapsible>
        <aside
          className="monitor-review grid grid-cols-[minmax(0,1fr)] gap-[.6rem] min-w-0 p-4 bg-background text-[.875rem] leading-[1.5] [overflow-wrap:anywhere]"
          aria-label="Review settings"
        >
          <strong>
            {(!fromServer && name) || defaultName || 'Review settings'}
          </strong>
          <span>
            {paused
              ? 'Paused'
              : Number(interval) > 0
                ? 'Checks ' + everyLabel(Number(interval))
                : 'No interval'}{' '}
            · Mark down after {failures || '—'} failure
            {failures === '1' ? '' : 's'}
          </span>
          <span>
            {audience === 'Project only'
              ? 'Visible to this project'
              : 'Listed on ' + audience}
          </span>
          {published && (
            <small>
              Visible to visitors when the project’s status page is published.
            </small>
          )}
          {type !== 'heartbeat' && (
            <span>
              {type === 'tcp'
                ? 'External TCP check'
                : primary === 'auto'
                  ? 'Auto primary'
                  : 'Primary · ' + locations[region]}
              {type === 'http' &&
                extra.length > 0 &&
                ' · Also check from ' +
                  extra.map((r) => locations[r]).join(', ')}
              {type === 'http' && compareDelhi && ' · ' + delhiLabel}
            </span>
          )}
          {host && <span>Linked server · {host.name}</span>}
          <small>
            Existing alert rules may apply. Manage notifications separately in
            Alerts.
          </small>
        </aside>
        {stale && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="flex flex-wrap items-center gap-2">
              Settings changed or unavailable.
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={reload}
              >
                Reload settings
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </ActionForm>
    </div>
  );
}

export default function Monitors({
  api,
  workspace,
  workspaceName = workspace,
  demo,
  visit,
  pilot,
  revision,
  command,
  consumeCommand,
}: FeatureProps) {
  // The sidebar's Scheduled jobs entry opens this section for check-in monitors
  // only. Its links keep `kind=jobs`, so a job's page returns to the jobs list
  // and the sidebar keeps Scheduled jobs marked.
  const [jobs] = useState(() => isScheduledJobsRoute(location.hash));
  const home = jobs ? scheduledJobsRoute : '#monitors';
  const openRoute = (id: string) =>
    monitorRoute(id) + (jobs ? '&kind=jobs' : '');
  const load = useCallback(
    (signal: AbortSignal) =>
      api<
        List<Monitor> & {
          remoteRegions?: Region[];
          regionalMonitoring?: boolean;
          delhiBeta?: DelhiBeta;
        }
      >('/monitors?recentChecks=24', 'GET', undefined, signal),
    [api],
  );
  const { data, error, refresh } = useResource(
    load,
    revision,
    demo ? 5000 : 20000,
    true,
  );
  const [mode, setMode] = useState<Mode>();
  const [notice, notify] = useState('');
  // The monitor just created, so its page can name the first check and the next step.
  const [created, setCreated] = useState<string | null>(null);
  const dirty = useRef(false);
  const seed = useRef<Monitor>(undefined);
  const [editID, edit] = useState('');
  // The monitor whose settings panel the person opened.
  const [settingsFor, showSettings] = useState('');
  const [reloadID, reloadForm] = useState(0);
  const [duplicate, setDuplicate] = useState<{
    host: Server;
    checks: Monitor[];
    links: Association[];
    hosts: Server[];
  }>();
  const [linkVersion, refreshLinks] = useState(0);
  const markClean = () => {
    dirty.current = false;
    setDuplicate(undefined);
  };
  function leave(to: string) {
    markClean();
    setMode(undefined);
    edit('');
    location.hash = to;
  }
  useEffect(() => {
    let previous = location.hash;
    const guard = (e: HashChangeEvent) => {
      if (
        dirty.current &&
        location.hash !== previous &&
        !window.confirm('Discard unsaved monitor changes?')
      ) {
        e.stopImmediatePropagation();
        history.replaceState(history.state, '', previous);
        return;
      }
      previous = location.hash;
      markClean();
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('hashchange', guard, true);
    return () => {
      window.removeEventListener('hashchange', guard, true);
      window.removeEventListener('beforeunload', unload);
    };
  }, []);
  useEffect(() => {
    const open = () => {
      if (location.hash.split('?')[0] !== '#monitors') return;
      const query = new URLSearchParams(location.hash.split('?')[1]);
      setMode(undefined);
      setRequested(query.get('monitor'));
      reloadForm((i) => i + 1);
      edit(query.get('edit') === '1' ? (query.get('monitor') ?? '') : '');
      if (query.get('new') === '1') {
        const server = query.get('server') ?? undefined;
        setMode({
          kind: 'new',
          server,
          seed: seed.current,
          target: consumeProposal(workspace, server),
          job: query.get('type') === 'heartbeat',
        });
        seed.current = undefined;
        setRequested(null);
      }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  useEffect(() => {
    if (command === 'new-monitor') {
      if (location.hash !== createRoute()) location.hash = createRoute();
      consumeCommand?.();
    }
  }, [command, consumeCommand]);
  const close = () => {
    if (mode?.kind === 'new' || mode?.kind === 'edit') {
      if (dirty.current && !window.confirm('Discard unsaved monitor changes?'))
        return;
      leave(
        mode.kind === 'edit'
          ? openRoute(mode.item.id)
          : mode.server
            ? serverRoute(mode.server)
            : mode.seed
              ? openRoute(mode.seed.id)
              : home,
      );
    } else if (mode?.kind === 'heartbeat') leave(openRoute(mode.id));
    else setMode(undefined);
  };
  const monitors = useMemo(
    () =>
      (data?.items ?? [])
        .filter((m) => !jobs || m.type === 'heartbeat')
        .sort(
          (a, b) =>
            listRank(checkState(a)) - listRank(checkState(b)) ||
            a.name.localeCompare(b.name),
        ),
    [data, jobs],
  );
  const [filter, setFilter] = useState('all');
  const counts = monitors.reduce<Record<string, number>>((all, m) => {
    const state = checkState(m);
    return { ...all, [state]: (all[state] ?? 0) + 1 };
  }, {});
  const shown =
    filter === 'all' || !counts[filter]
      ? monitors
      : monitors.filter((m) => checkState(m) === filter);
  const [requested, setRequested] = useState(() =>
    new URLSearchParams(location.hash.split('?')[1]).get('monitor'),
  );
  const selected = monitors.find((m) => m.id === requested);
  useEffect(() => {
    if (editID && selected?.id === editID && !mode)
      setMode({ kind: 'edit', item: { ...selected } });
  }, [selected, editID, mode]);
  const destination =
    mode?.kind === 'new' ? 'new' : requested ? 'detail:' + requested : 'list';
  const previousRoute = useRef('list');
  const trigger = useRef('');
  useEffect(() => {
    if (
      destination === previousRoute.current ||
      (requested && !selected && !error)
    )
      return;
    const back = destination === 'list';
    const source = back ? document.getElementById(trigger.current) : null;
    const node =
      source ??
      document.querySelector<HTMLElement>(back ? 'main h1' : '.detail-view h1');
    if (!node) return;
    previousRoute.current = destination;
    if (node.tagName === 'H1') node.tabIndex = -1;
    if (!editID) node.focus();
    if (back) trigger.current = '';
  }, [destination, requested, selected, error, editID]);
  const current =
    mode && 'item' in mode
      ? monitors.find((m) => m.id === mode.item.id)
      : undefined;
  const stale =
    mode && 'item' in mode && (!settingsMatch(mode.item, current) || !!error);
  const editor =
    mode?.kind === 'new' || mode?.kind === 'edit' ? (
      <MonitorForm
        regions={data?.remoteRegions ?? []}
        regional={data?.regionalMonitoring === true}
        delhiBeta={!demo && !visit ? (data?.delhiBeta ?? null) : null}
        stale={!!stale}
        dirty={() => {
          dirty.current = true;
          setDuplicate(undefined);
        }}
        reload={() => {
          if (!dirty.current || window.confirm('Discard changes and reload?')) {
            markClean();
            refresh();
            reloadForm((i) => i + 1);
            if (selected) setMode({ kind: 'edit', item: { ...selected } });
          }
        }}
        proposal={mode.kind === 'new' ? mode.target : undefined}
        job={mode.kind === 'new' && mode.job}
        api={api}
        server={mode.kind === 'new' ? mode.server : undefined}
        key={mode.kind + reloadID}
        seed={mode.kind === 'new' ? mode.seed : undefined}
        separate={(item) => {
          seed.current = item;
          leave(createRoute());
        }}
        item={mode.kind === 'edit' ? mode.item : undefined}
        pilot={pilot}
        demo={demo}
        close={close}
        save={async (payload, host) => {
          notify('');
          if (host) {
            const [servers, checks] = await Promise.all([
              api<List<Server>>('/servers'),
              api<List<Monitor>>('/monitors'),
            ]);
            if (
              !unchanged(
                host,
                servers.items.find((s) => s.id === host.id),
              )
            )
              throw new Error(
                'Server changed. Close this form and select the server again.',
              );
            const { target, type } = payload as {
              target?: string;
              type: string;
            };
            const matches = target ? matching(checks.items, target, type) : [];
            if (matches.length) {
              const links = await api<List<Association>>('/links');
              setDuplicate({
                host,
                checks: matches,
                links: links.items,
                hosts: servers.items,
              });
              return;
            }
          }
          if (mode.kind === 'edit') {
            const latest = await api<List<Monitor>>('/monitors');
            if (
              !settingsMatch(
                mode.item,
                latest.items.find((m) => m.id === mode.item.id),
              )
            ) {
              refresh();
              throw new Error(
                'Settings changed. Review the latest monitor before saving.',
              );
            }
          }
          const saved = await api<Monitor>(
            mode.kind === 'edit' ? '/monitors/' + mode.item.id : '/monitors',
            mode.kind === 'edit' ? 'PATCH' : 'POST',
            payload,
          ).catch((error) => {
            if (error instanceof HttpError && error.status === 409) {
              refresh();
              throw new Error(
                error.message +
                  ' Close and reopen the monitor to review its latest settings.',
              );
            }
            throw error;
          });
          if (host) {
            try {
              await api('/links', 'POST', {
                serverId: host.id,
                monitorId: saved.id,
                target: saved.target ?? '',
                linked: true,
              });
              notify(
                saved.name === host.name
                  ? 'Monitor created and linked to ' + host.name + '.'
                  : saved.name +
                      ' linked to ' +
                      host.name +
                      '. Review the next check and server report.',
              );
            } catch {
              notify(
                saved.name +
                  ' was created. Link not confirmed. Open this monitor to review its linked servers before retrying.',
              );
            }
          }
          markClean();
          edit('');
          if (mode.kind === 'new') setCreated(saved.id);
          if (saved.heartbeatPath)
            setMode({
              kind: 'heartbeat',
              id: saved.id,
              url: new URL(saved.heartbeatPath, shareOrigin(location.origin))
                .href,
            });
          else leave(openRoute(saved.id));
          refresh();
        }}
      />
    ) : null;
  return (
    <>
      {notice && (
        <Alert role="status">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {data
              ? 'Couldn’t refresh monitors. Showing the last results.'
              : error}
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {mode?.kind === 'new' ? (
        <section className="detail-view">
          <Button
            variant="ghost"
            size="sm"
            className="[justify-self:start]"
            onClick={close}
          >
            ←{' '}
            {mode.server
              ? 'Back to server'
              : mode.seed
                ? 'Back to monitor'
                : 'Back to Monitors'}
          </Button>
          <Heading
            title="New monitor"
            description={
              'Workspace · ' +
              workspaceName +
              ' · ' +
              (mode.server
                ? 'Add uptime to a server'
                : 'Set up an uptime check or scheduled job')
            }
          />
          <Card>
            <CardContent>
              <div hidden={!!duplicate}>{editor}</div>
              {duplicate && (
                <DuplicateReview
                  change={() => {
                    setDuplicate(undefined);
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLInputElement>(
                          '#monitor-editor input[name=target]',
                        )
                        ?.focus(),
                    );
                  }}
                  api={api}
                  {...duplicate}
                  done={(id) => {
                    notify('Linked to ' + duplicate.host.name + '.');
                    refreshLinks((n) => n + 1);
                    leave(openRoute(id));
                  }}
                />
              )}
            </CardContent>
          </Card>
        </section>
      ) : requested !== null ? (
        <div className="detail-view">
          <a className="link-inline" href={home}>
            ← Back to {jobs ? 'Scheduled jobs' : 'Monitors'}
          </a>
          {!data ? (
            !error && <Loading inline label="Loading monitor…" />
          ) : !selected ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>
                That monitor is unavailable in this project.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <Heading
                title={selected.name}
                description={
                  safeTarget(selected.target, selected.type) ||
                  monitorTypes[selected.type]
                }
              />
              {created === selected.id && (
                <Card
                  role="region"
                  className="flex-row flex-wrap items-center justify-between gap-3 p-4"
                  aria-label="Monitor created"
                >
                  <p className="m-0" role="status">
                    <strong>Monitor created.</strong>{' '}
                    {selected.type === 'heartbeat'
                      ? 'It turns down when no heartbeat arrives within ' +
                        selected.intervalSeconds +
                        ' seconds.'
                      : 'The first check runs within ' +
                        selected.intervalSeconds +
                        ' seconds.'}
                  </p>
                  <Button asChild variant="primary" size="sm">
                    <a
                      href={
                        '#alerts?monitor=' +
                        encodeURIComponent(selected.id) +
                        '&new=1'
                      }
                    >
                      Create alert
                    </a>
                  </Button>
                </Card>
              )}
              <CheckHistory
                key={selected.id}
                api={api}
                item={selected}
                demo={demo}
                outdated={!!error}
                regional={data?.regionalMonitoring === true}
              >
                <Linked
                  workspace={workspace}
                  servers={null}
                  api={api}
                  source={selected}
                  revision={revision + linkVersion}
                  disabled={!!error}
                />
                <Card className="monitor-settings gap-3">
                  <Collapsible
                    className="grid gap-3"
                    open={
                      mode?.kind === 'edit' ||
                      editID === selected.id ||
                      settingsFor === selected.id
                    }
                    onOpenChange={(open) =>
                      showSettings(open ? selected.id : '')
                    }
                  >
                    <DisclosureTrigger>
                      Monitor settings{' '}
                      <small>
                        {everyLabel(selected.intervalSeconds)} ·{' '}
                        {visibilityLabel(selected)}
                      </small>
                    </DisclosureTrigger>
                    <CollapsibleContent className="grid gap-3">
                      <div className="actions">
                        {mode?.kind !== 'edit' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!!error}
                            onClick={() =>
                              (location.hash =
                                openRoute(selected.id) + '&edit=1')
                            }
                          >
                            Edit monitor
                          </Button>
                        )}
                        <a
                          className="link-inline"
                          href={
                            '#alerts?monitor=' + encodeURIComponent(selected.id)
                          }
                        >
                          Review alerts
                        </a>
                        {mode?.kind !== 'edit' && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={!!error}
                            onClick={() =>
                              setMode({ kind: 'delete', item: { ...selected } })
                            }
                          >
                            Delete monitor
                          </Button>
                        )}
                      </div>
                      {editor}
                    </CollapsibleContent>
                  </Collapsible>
                </Card>
              </CheckHistory>
            </>
          )}
        </div>
      ) : (
        <>
          {(!data || !!monitors.length) && (
            <Heading
              title={jobs ? 'Scheduled jobs' : 'Monitors'}
              description={
                !data
                  ? error
                    ? 'Couldn’t load monitors'
                    : ''
                  : monitorSummary(monitors, jobs)
              }
            >
              <Button
                variant="primary"
                id="new-monitor"
                onClick={() => {
                  trigger.current = 'new-monitor';
                  location.hash = jobs
                    ? createRoute() + '&type=heartbeat'
                    : createRoute();
                }}
              >
                {jobs ? 'New scheduled job' : 'New monitor'}
              </Button>
            </Heading>
          )}
          {!data && !error && <Loading inline label="Loading monitors…" />}
          {!demo && !visit && data?.delhiBeta?.canManage && (
            <Card className="min-w-0 p-4">
              <Collapsible>
                <DisclosureTrigger>{delhiLabel}</DisclosureTrigger>
                <CollapsibleContent>
                  <ActionForm
                    label={
                      data.delhiBeta.enabled
                        ? 'Withdraw project opt-in'
                        : 'Opt in to Delhi comparisons'
                    }
                    disabled={!!error}
                    submit={async () => {
                      const enabled = !data.delhiBeta?.enabled;
                      await api('/community-opt-in', 'POST', { enabled });
                      notify(
                        enabled
                          ? 'Project opted in. Choose Delhi on the approved monitor.'
                          : 'Project opt-in withdrawn.',
                      );
                      refresh();
                    }}
                  >
                    <p>
                      Opt in to make Delhi available for the verified public
                      endpoint. Add it from that monitor’s Additional locations.
                      The volunteer device can see the endpoint you select.
                    </p>
                    <p className="hint [overflow-wrap:anywhere]">
                      {data.delhiBeta.endpoint}
                    </p>
                  </ActionForm>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          )}
          {data && !monitors.length && (
            <FirstSteps start={() => (location.hash = createRoute())} />
          )}
          {!!monitors.length && (
            <ProblemCallout monitors={monitors} api={api} route={openRoute} />
          )}
          {!!monitors.length && (
            <Card
              role="region"
              className="grid grid-cols-[minmax(0,1fr)] gap-2 p-4 [container-type:inline-size]"
              aria-label="Check activity"
            >
              {(Object.keys(counts).length > 1 || !demo) && (
                <div className="actions [@container(max-width:16rem)]:[overflow-wrap:anywhere] [@container(max-width:16rem)]:min-w-0">
                  {Object.keys(counts).length > 1 && (
                    <ToggleGroup
                      type="single"
                      className="gap-2 below-600px:flex-nowrap below-600px:overflow-x-auto below-600px:max-w-full below-600px:pb-1 below-600px:*:flex-none"
                      aria-label="Show checks by status"
                      value={counts[filter] ? filter : 'all'}
                      onValueChange={(state) => {
                        if (state) setFilter(state);
                      }}
                    >
                      {[
                        'all',
                        ...Object.keys(counts).sort(
                          (a, b) => listRank(a) - listRank(b),
                        ),
                      ].map((state) => (
                        <ToggleGroupItem key={state} value={state}>
                          {state === 'all' ? 'All' : stateNames[state]}{' '}
                          <span className={summaryInk[state]}>
                            {state === 'all' ? monitors.length : counts[state]}
                          </span>
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  )}
                  {!demo && (
                    <small className="ml-auto text-muted">
                      {error
                        ? 'Showing the last snapshot'
                        : 'Refreshes automatically'}
                    </small>
                  )}
                </div>
              )}
              <div className="monitor-line monitor-labels" aria-hidden="true">
                <span>Service</span>
                <span>Last 24 checks</span>
                <span className="text-right">Latest</span>
              </div>
              {shown.map((item) => {
                const state = checkState(item);
                const duplicateName = monitors.some(
                  (m) => m.name === item.name && m.id !== item.id,
                );
                const descriptor =
                  item.type === 'http'
                    ? 'Primary ' +
                      locations[item.region ?? 'iad1'] +
                      ' · ' +
                      safeTarget(item.target, item.type)
                    : describeMonitor(item);
                const suffix = duplicateName ? ' · ' + descriptor : '';
                const retry = retryLabel(item);
                const sample = item.recentChecks?.[0];
                const latency = sample?.latency;
                const location = checkLocationLabel(item, sample);
                const from =
                  location === 'Location unavailable' ? null : location;
                const audience = listVisibility(item);
                return (
                  <article
                    className="monitor-line group relative"
                    key={item.id}
                  >
                    <div>
                      <h3 className="m-0 text-[.875rem] leading-[normal]">
                        <a
                          className="text-left font-mono font-[600] text-[.875rem] leading-[normal] text-text [overflow-wrap:anywhere] cursor-pointer [border:0] p-0 [background:none] group-hover:text-(--console-purple) after:absolute after:inset-0 after:content-['']"
                          id={'open-' + item.id}
                          aria-label={item.name + suffix}
                          onClick={(e) => {
                            trigger.current = e.currentTarget.id;
                          }}
                          href={openRoute(item.id)}
                        >
                          {item.name}
                        </a>
                      </h3>
                      <small>
                        <span
                          className={
                            duplicateName
                              ? 'block [overflow-wrap:anywhere]'
                              : 'block whitespace-nowrap overflow-hidden text-ellipsis'
                          }
                        >
                          {duplicateName
                            ? descriptor
                            : safeTarget(item.target, item.type) ||
                              monitorTypes[item.type]}
                        </span>
                        {audience}
                      </small>
                    </div>
                    <CheckStrip
                      type={item.type}
                      checks={item.recentChecks ?? []}
                    />
                    <div className="monitor-reading text-right tabular-nums [&_button]:relative [&_button]:z-1">
                      {state === 'operational' ? (
                        <span className="sr-only">{stateNames[state]}</span>
                      ) : (
                        <span className="monitor-state">
                          <StatusBadge state={state} />
                        </span>
                      )}
                      {item.type !== 'heartbeat' && latency != null && (
                        <strong>{latency} ms</strong>
                      )}
                      <small>
                        {item.checkedAt ? (
                          <ObservedAt at={item.checkedAt} />
                        ) : (
                          firstCheckLabel(item)
                        )}
                      </small>
                      {from && <small className="text-muted">{from}</small>}
                      {retry && (
                        <small>
                          {retry}
                          {item.recentChecks?.[0]?.detail &&
                            ' · ' + item.recentChecks[0].detail}
                        </small>
                      )}
                      {state === 'stale' && !!item.checkedAt && (
                        <small>Overdue · Last known result</small>
                      )}
                    </div>
                  </article>
                );
              })}
            </Card>
          )}
        </>
      )}
      {stale && mode?.kind === 'delete' && (
        <Dialog title="Monitor unavailable" close={close}>
          <p>Review the latest monitor list before continuing.</p>
        </Dialog>
      )}
      {!stale && mode?.kind === 'delete' && (
        <Dialog title="Delete monitor?" close={close}>
          <ActionForm
            label="Delete monitor"
            danger
            close={close}
            submit={async () => {
              const latest = await api<List<Monitor>>('/monitors');
              if (
                !unchanged(
                  mode.item,
                  latest.items.find((m) => m.id === mode.item.id),
                )
              ) {
                refresh();
                throw new Error(
                  'Monitor changed. Review the target before deleting it.',
                );
              }
              await api('/monitors/' + mode.item.id, 'DELETE');
              close();
              refresh();
              if (location.hash === openRoute(mode.item.id))
                location.hash = home;
            }}
          >
            <p>
              This removes {mode.item.name} and its links. Connected servers
              keep reporting.
            </p>
          </ActionForm>
        </Dialog>
      )}
      {mode?.kind === 'heartbeat' && (
        <Dialog title="Heartbeat endpoint" close={close}>
          <p>
            Keep this URL private. Send a POST when your scheduled job
            completes.
          </p>
          <CopyValue label="Heartbeat URL" value={mode.url} />
        </Dialog>
      )}
    </>
  );
}

function DuplicateReview({
  api,
  host,
  checks,
  hosts,
  links,
  done,
  change,
}: {
  api: Request;
  host: Server;
  checks: Monitor[];
  hosts: Server[];
  links: Association[];
  done(id: string): void;
  change(): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [checks]);
  return (
    <div className="link-review" ref={box} tabIndex={-1}>
      <h3>Already monitored</h3>
      <Button variant="secondary" size="sm" onClick={change}>
        Change address
      </Button>
      <p>
        Review the existing check. Reusing it keeps its settings, endpoint,
        history and all existing connections.
      </p>
      {checks.map((m) => {
        const linked = links.some(
          (x) => x.monitorId === m.id && x.serverId === host.id,
        );
        const other = linkNames(m.id, links, hosts);
        return (
          <ActionForm
            key={m.id}
            label={linked ? null : 'Link ' + m.name + ' to ' + host.name}
            submit={async () => {
              const [monitorRows, serverRows, edges] = await Promise.all([
                api<List<Monitor>>('/monitors'),
                api<List<Server>>('/servers'),
                api<List<Association>>('/links'),
              ]);
              if (
                !settingsMatch(
                  m,
                  monitorRows.items.find((x) => x.id === m.id),
                ) ||
                !unchanged(
                  host,
                  serverRows.items.find((x) => x.id === host.id),
                ) ||
                edges.items
                  .filter((x) => x.monitorId === m.id)
                  .map((x) => x.serverId)
                  .sort()
                  .join() !==
                  links
                    .filter((x) => x.monitorId === m.id)
                    .map((x) => x.serverId)
                    .sort()
                    .join() ||
                linkNames(m.id, edges.items, serverRows.items)
                  .sort()
                  .join('\n') !== other.sort().join('\n')
              ) {
                throw new Error(
                  'The connection changed. Review the endpoint again.',
                );
              }
              await api('/links', 'POST', {
                monitorId: m.id,
                serverId: host.id,
                linked: true,
                target: m.target,
              });
              done(m.id);
            }}
          >
            <a className="link-inline" href={monitorRoute(m.id)}>
              {linked ? 'Already linked · ' : ''}Open {m.name}
            </a>
            <small>
              {describeMonitor(m)} · {visibilityLabel(m)} ·{' '}
              {m.paused ? 'Paused' : everyLabel(m.intervalSeconds)}
            </small>
            {other.length > 0 && <p>Already linked to {other.join(', ')}</p>}
          </ActionForm>
        );
      })}
    </div>
  );
}
