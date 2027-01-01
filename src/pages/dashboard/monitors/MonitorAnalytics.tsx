import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { exactTime } from '../../../shared/time.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import {
  checkState,
  retryLabel,
  firstCheckLabel,
  alignRegionChecks,
  checkLocationLabel,
  isProbeRegion,
  probeRegionName,
  secondaryRegions,
  everyLabel,
} from '../../../shared/monitoring.ts';
import { DiagnosticCopy } from '../../../components/DiagnosticCopy.tsx';
import {
  httpTimings,
  probeEvidence,
  monitorReport,
  deploymentSlots,
  markDeployments,
} from '../../../shared/diagnostics.ts';
import { useCallback, useState, type ReactNode } from 'react';
import { Chart, Ranges } from '../../../components/Chart.tsx';
import type { ChartPoint as Point } from '../../../shared/contracts.ts';
import type {
  Check,
  Deployment,
  List,
  Monitor,
  MonitorAnalytics,
  MonitorRegions,
  ProbeRegion,
  RegionHistory,
  RadarBucket,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Loading } from '../../../ui/feedback.tsx';

import { Button } from '../../../ui/shadcn/button.tsx';
import { NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card, CardTitle } from '../../../ui/shadcn/card.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

const spans = ['Live', '1h', '6h', '24h', '7d', '30d', '90d'];
const ms = (n?: number | null) => (n == null ? '—' : n + ' ms');
const uptime = (ok: number, n: number) =>
  n ? Math.floor((ok * 10000) / n) / 100 + '%' : '—';
const tone = (state: string) =>
  state === 'operational'
    ? 'healthy'
    : state === 'down'
      ? 'down'
      : state === 'pending'
        ? 'neutral'
        : 'degraded';

function stamp(start: number, end?: number) {
  return exactTime(start) + (end ? ' – ' + exactTime(end) : '');
}
function reading(c: Check, type: Monitor['type'], peak: number): Point {
  return {
    key: c.time,
    stamp: stamp(c.time),
    level:
      c.state === 'pending'
        ? null
        : type === 'heartbeat'
          ? 5
          : Math.max(1, ((c.latency ?? 0) * 10) / peak),
    tone: tone(c.state),
    rows:
      type === 'heartbeat'
        ? [['Status', c.state]]
        : [
            [type === 'tcp' ? 'Connection' : 'Response', ms(c.latency)],
            ['Status', c.state],
          ],
  };
}

function readings(checks: Check[], type: Monitor['type']): Point[] {
  const peak = Math.max(1, ...checks.map((c) => c.latency ?? 0));
  return checks
    .slice()
    .reverse()
    .map((c) => reading(c, type, peak));
}
// A reading in its signal colour; healthy readings keep the text colour.
const stateInk: Record<string, string> = {
  down: 'text-destructive',
  degraded: 'text-attention',
  stale: 'text-attention',
};

export function CheckStrip({
  checks,
  type,
}: {
  checks: Check[];
  type: Monitor['type'];
}) {
  return (
    <Chart
      points={readings(checks, type)}
      className="console-checks"
      label="Recent checks"
    />
  );
}

function summary(checks: Check[]) {
  const data = checks.filter((c) => c.state !== 'pending');
  const values = data
    .flatMap((c) => (c.latency == null ? [] : [c.latency]))
    .sort((a, b) => a - b);
  return {
    total: data.length,
    passing: data.filter((c) => c.state !== 'down').length,
    min: values[0],
    max: values.at(-1),
    average: values.length
      ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
      : null,
    p95: values[Math.ceil(values.length * 0.95) - 1],
    p99: values[Math.ceil(values.length * 0.99) - 1],
  };
}

// Demo uses only readings in the isolated session.
function demoBins(checks: Check[], range: string): MonitorAnalytics {
  const slots = (
    { '1h': 30, '6h': 36, '24h': 24, '7d': 28, '30d': 30, '90d': 90 } as Record<
      string,
      number
    >
  )[range];
  if (slots === undefined)
    throw new Error('Unknown history range ' + range + '.');
  const until = Date.now(),
    width =
      (parseInt(range) * (range.endsWith('h') ? 3600000 : 86400000)) / slots;
  const data = checks.filter(
    (c) => c.time >= until - width * slots && c.state !== 'pending',
  );
  const buckets: RadarBucket[] = [];
  for (let slot = 0; slot < slots; slot++) {
    const group = data.filter(
      (c) =>
        Math.max(0, slots - 1 - Math.floor((until - c.time) / width)) === slot,
    );
    if (!group.length) continue;
    const { passing, total, average } = summary(group);
    buckets.push({
      slot,
      total,
      passing,
      latency: average,
      state:
        passing < total
          ? 'down'
          : group.some((c) => c.state === 'degraded')
            ? 'degraded'
            : 'operational',
    });
  }
  const s = summary(data);
  return {
    ...s,
    slots,
    width,
    until,
    buckets,
    min: s.min ?? null,
    max: s.max ?? null,
    p95: s.p95 ?? null,
    p99: s.p99 ?? null,
  };
}

function history(
  data: MonitorAnalytics,
  job: boolean,
  scale = Math.max(1, ...data.buckets.map((b) => b.latency ?? 0)),
): Point[] {
  return Array.from({ length: data.slots }, (_, slot): Point => {
    const b = data.buckets.find((b) => b.slot === slot);
    const t = data.until - (data.slots - slot) * data.width;
    return {
      stamp: stamp(t, t + data.width),
      level: b
        ? job
          ? 5
          : Math.max(1, ((b.latency ?? 0) * 10) / scale)
        : null,
      tone: b ? tone(b.state) : 'neutral',
      rows: b
        ? job
          ? [
              ['Checks', b.total],
              ['Passing', b.passing],
              ['Worst state', b.state],
            ]
          : [
              ['Avg latency', ms(b.latency)],
              ['Uptime', uptime(b.passing, b.total)],
              ['Checks', b.total],
              ['Worst state', b.state],
            ]
        : [['History', 'No checks']],
    };
  });
}

function HttpTimings({ check }: { check: Check }) {
  const timings = httpTimings(check);
  if (!timings) return null;
  const fields = [
    ['DNS lookup', timings.dnsMs],
    ['TCP connection', timings.connectMs],
    ['TLS handshake', timings.tlsMs],
    ['First byte from start', timings.firstByteMs],
  ] as const;
  return (
    <Collapsible className="col-span-full min-w-0 border-t border-line px-4 text-[.875rem]">
      <DisclosureTrigger>HTTP timings</DisclosureTrigger>
      <CollapsibleContent
        forceMount
        className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3 pb-4 data-[state=closed]:hidden"
        asChild
      >
        <dl>
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="m-0 font-[600]">
                {value === null ? 'Unavailable' : ms(value)}
              </dd>
            </div>
          ))}
        </dl>
      </CollapsibleContent>
    </Collapsible>
  );
}

type RegionView = 'primary' | 'all' | ProbeRegion;

function RegionObservation({
  source,
  item,
}: {
  source: RegionHistory;
  item: Monitor;
}) {
  const latest = source.items[0];
  const interval =
    source.region === 'del1'
      ? source.expectedIntervalSeconds
      : item.intervalSeconds;
  const note = item.paused
    ? 'Paused'
    : source.coverageGap !== null &&
        source.coverageGap >= (source.checkedAt ?? 0)
      ? 'Coverage unavailable'
      : source.checkedAt === null
        ? 'Waiting for first check'
        : interval && Date.now() - source.checkedAt > (interval + 90) * 1000
          ? 'Last result overdue'
          : latest
            ? null
            : 'No recorded checks';
  return (
    <>
      {note ?? (
        <>
          {latest?.latency != null && ms(latest.latency)}{' '}
          {latest && <StatusBadge state={latest.state} />}
        </>
      )}{' '}
      {source.checkedAt !== null && <ObservedAt at={source.checkedAt} />}
    </>
  );
}

function CommunityEvidence({ source }: { source: RegionHistory }) {
  const facts = source.website;
  return (
    <Collapsible className="min-w-0">
      <DisclosureTrigger>Provisional website observations</DisclosureTrigger>
      <CollapsibleContent>
        <p className="hint">
          An invited community probe reported these measurements. Review any
          suspected issue using a managed check.
        </p>
        {facts ? (
          <dl className="grid gap-1 m-0 [&_dd]:m-0">
            <dt>Observed</dt>
            <dd>{exactTime(facts.at)}</dd>
            <dt>Certificate valid until</dt>
            <dd>{exactTime(facts.validUntil)}</dd>
            <dt>Negotiated TLS</dt>
            <dd>{facts.tls}</dd>
            <dt>Headers present</dt>
            <dd>
              {[
                facts.hsts && 'HSTS',
                facts.csp && 'CSP',
                facts.nosniff && 'X-Content-Type-Options',
              ]
                .filter(Boolean)
                .join(', ') || 'None of the sampled headers'}
            </dd>
            <dt>DNS comparison data</dt>
            <dd>
              {!facts.dnsObserved
                ? 'Unavailable'
                : facts.dnsChanged
                  ? 'Changed since the previous Delhi reading'
                  : 'Observed'}
            </dd>
          </dl>
        ) : (
          <p>Waiting for a qualifying HTTPS check.</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function CompareRegions({
  item,
  regions,
  span,
}: {
  item: Monitor;
  regions: MonitorRegions;
  span: string;
}) {
  const width = Math.max(1, item.intervalSeconds * 1000);
  const end = Math.max(
    0,
    ...regions.sources.flatMap((source) => [
      source.checkedAt ?? 0,
      source.coverageGap ?? 0,
      source.items[0]?.time ?? 0,
    ]),
  );
  const scale = Math.max(
    1,
    ...regions.sources.flatMap((source) =>
      span === 'Live'
        ? source.items.map((sample) => sample.latency ?? 0)
        : (source.analytics?.buckets ?? []).map(
            (bucket) => bucket.latency ?? 0,
          ),
    ),
  );
  return (
    <div className="grid min-w-0 gap-4">
      <small className="text-muted">
        Same time scale across locations. Alerts follow the primary.
      </small>
      {regions.sources.map((source) => {
        const location = probeRegionName(source.region);
        const points =
          span === 'Live'
            ? end && source.items.length > 0
              ? alignRegionChecks(source.items, width, end).map(
                  ({ start, sample }): Point =>
                    sample
                      ? reading(sample, 'http', scale)
                      : {
                          key: start,
                          stamp: stamp(start, start + width),
                          level: null,
                          tone: 'neutral',
                          rows: [['History', 'No checks']],
                        },
                )
              : []
            : source.analytics
              ? history(source.analytics, false, scale)
              : [];
        return (
          <section
            key={source.region}
            className="min-w-0 border-t border-line pt-3"
            aria-label={location}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong>
                {location}
                {source.region === regions.primary ? ' · Primary' : ''}
              </strong>
              <small className="text-muted">
                <RegionObservation source={source} item={item} />
              </small>
            </div>
            {source.region === 'del1' && (
              <small className="text-muted">
                Community comparison · Alerts follow the managed primary.
              </small>
            )}
            {points.length > 0 && (
              <Chart
                key={span}
                points={points}
                label={location + ' response history'}
                className={
                  'my-2 h-14' +
                  (source.region === regions.primary ? '' : ' plot-compare')
                }
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

export function CheckHistory({
  api,
  item,
  demo,
  outdated,
  regional,
  children,
}: {
  api: Request;
  item: Monitor;
  demo: boolean;
  outdated: boolean;
  regional: boolean;
  children: ReactNode;
}) {
  const [all, showAll] = useState(false);
  const [span, setSpan] = useState('Live');
  const [requestedView, setView] = useState<RegionView>('primary');
  const regionalHistory = regional && item.type === 'http' && !demo;
  const configured = item.region ?? 'iad1';
  const additional = secondaryRegions(item);
  const sources: ProbeRegion[] = [
    configured,
    ...additional.filter((region) => region !== configured),
    ...(item.delhiCommunity ? (['del1'] as const) : []),
  ];
  const placementKey = sources.join(',');
  const view: RegionView =
    regionalHistory &&
    (requestedView === 'all'
      ? sources.length > 1
      : isProbeRegion(requestedView) && sources.includes(requestedView))
      ? requestedView
      : 'primary';
  const load = useCallback(
    async (signal: AbortSignal) => {
      const base = '/monitors/' + item.id;
      if (regionalHistory) {
        const regions = await api<MonitorRegions>(
          base + '/regions?range=' + encodeURIComponent(span),
          'GET',
          undefined,
          signal,
        );
        return {
          target: item.target,
          region: item.region,
          placementKey,
          checks: [],
          stats: null,
          regions,
          span,
        };
      }
      const [logs, stats] = await Promise.all([
        api<List<Check>>(base + '/checks?limit=24', 'GET', undefined, signal),
        span === 'Live' || demo
          ? null
          : api<MonitorAnalytics>(
              base + '/analytics?range=' + span,
              'GET',
              undefined,
              signal,
            ),
      ]);
      return {
        target: item.target,
        region: item.region,
        placementKey,
        checks: logs.items,
        stats: demo && span !== 'Live' ? demoBins(logs.items, span) : stats,
        regions: null,
        span,
      };
    },
    [
      api,
      item.id,
      item.target,
      item.region,
      span,
      demo,
      regionalHistory,
      placementKey,
    ],
  );
  const {
    data: result,
    error,
    refresh,
  } = useResource(load, 0, demo ? 5000 : 20000);
  const data =
    result &&
    result.target === item.target &&
    result.region === item.region &&
    result.placementKey === placementKey &&
    (result.regions !== null) === regionalHistory &&
    result.span === span
      ? result
      : undefined;
  const loadDeployments = useCallback(
    (signal: AbortSignal) =>
      api<List<Deployment>>('/deployments', 'GET', undefined, signal),
    [api],
  );
  const deployments = useResource(loadDeployments, 0, 30000);
  const regionalData = data?.regions ?? null;
  const sourceRegion =
    view === 'primary' || view === 'all'
      ? (regionalData?.primary ?? configured)
      : view;
  const selected = regionalData?.sources.find(
    (source) => source.region === sourceRegion,
  );
  const delhi = selected?.region === 'del1';
  const compare = view === 'all' && regionalData !== null;
  const checks = selected?.items ?? data?.checks ?? [];
  const stats = selected?.analytics ?? data?.stats;
  const groups = deploymentSlots(
    deployments.data?.items ?? [],
    checks,
    stats ?? undefined,
  );
  const visibleEvents = Array.from(groups.values())
    .flat()
    .sort((a, b) => b.created - a.created);
  const job = item.type === 'heartbeat';
  const tcp = item.type === 'tcp';
  const waiting = firstCheckLabel(item);
  const s = stats ?? summary(checks);
  // The list can refresh before detailed history. Never carry timings over to a newer result.
  const sample = item.recentChecks?.[0];
  const observations = regionalHistory
    ? (item.recentChecks ?? [])
    : sample && (!checks[0] || sample.time > checks[0].time)
      ? [sample, ...checks]
      : checks;
  const latest = observations[0];
  const retry = retryLabel(item);
  const heartbeat = demo ? item.checkedAt : item.lastHeartbeatAt;
  const due = heartbeat ?? (heartbeat === null ? item.createdAt : undefined);
  const nextDue = due ? due + item.intervalSeconds * 1000 : 0;
  const overdue = nextDue > 0 && nextDue < Date.now();
  const last = probeEvidence(latest);
  const degraded = item.type === 'http' && latest?.state === 'degraded';
  const threshold =
    last.slowMs === null
      ? 'Slow threshold unknown'
      : last.slowMs === 0
        ? 'Slow warning disabled'
        : 'Slow at ' + ms(last.slowMs) + ' or more';
  const failure = checks.find((c) => c.state === 'down');
  const location = checkLocationLabel(item, latest);
  const stale =
    !item.paused &&
    !delhi &&
    checks[0] &&
    Date.now() - checks[0].time > (item.intervalSeconds + 90) * 1000;
  return (
    <>
      {item.type === 'http' && item.coverageGap && (
        <Alert variant="attention" role="status">
          <AlertDescription>
            Primary coverage gap · {exactTime(item.coverageGap)}. Showing
            earlier observations.
          </AlertDescription>
        </Alert>
      )}
      <Card
        role="region"
        className="observation gap-0 py-0"
        aria-label="Latest observation"
      >
        <div>
          <small>Monitor status</small>
          <strong>
            <StatusBadge state={checkState(item)} />{' '}
            <span className={stateInk[checkState(item)]}>
              {last.httpStatus ? 'HTTP ' + last.httpStatus : latest?.detail}
            </span>
          </strong>
          {retry && <small>{retry}</small>}
        </div>
        {job ? (
          <>
            <div>
              <small>Last heartbeat</small>
              <strong>
                {heartbeat
                  ? exactTime(heartbeat)
                  : heartbeat === null
                    ? 'Waiting'
                    : 'Unavailable'}
              </strong>
            </div>
            <div>
              <small>Expected {everyLabel(item.intervalSeconds)}</small>
              {/* A due time in the past is a missed heartbeat, not a next one. */}
              <strong className={overdue ? 'text-destructive' : undefined}>
                {item.paused
                  ? 'Paused'
                  : nextDue
                    ? (overdue ? 'Overdue since ' : 'Next due · ') +
                      exactTime(nextDue)
                    : 'Due time unavailable'}
              </strong>
            </div>
          </>
        ) : (
          <>
            <div>
              <small>{tcp ? 'TCP connection time' : 'Response time'}</small>
              <strong>
                {last.durationMs != null ? (
                  ms(last.durationMs)
                ) : !latest ? (
                  'Waiting for first check'
                ) : latest.state === 'down' ? (
                  <span className="text-destructive">No response</span>
                ) : (
                  'Not measured'
                )}{' '}
                {latest && <ObservedAt at={latest.time} />}
              </strong>
            </div>
            <div>
              <small>{tcp ? 'Check location' : 'Latest check location'}</small>
              <strong>
                {tcp
                  ? 'TCP probe'
                  : location === 'Location unavailable'
                    ? probeRegionName(configured)
                    : (location ?? 'Waiting for first check')}
              </strong>
              {location === 'Location unavailable' && (
                <small>Configured · the latest check did not report one</small>
              )}
              {!tcp && regionalHistory && (
                <small>
                  Primary · {probeRegionName(configured)}
                  {item.regionMode === 'auto' ? ' (Auto)' : ' (pinned)'}
                  {last.region && last.region !== configured
                    ? ' · Latest sample used a different source'
                    : ''}
                </small>
              )}
            </div>
          </>
        )}
        {item.type === 'http' && latest && <HttpTimings check={latest} />}
      </Card>
      {degraded && (
        <p className="hint">
          {last.reason === 'Unknown'
            ? 'Degradation reason unavailable'
            : last.reason}{' '}
          · {threshold}
        </p>
      )}
      {checkState(item) === 'stale' && !!item.checkedAt && (
        <Alert variant="attention" role="status">
          <AlertDescription>
            Overdue · Showing the last available observation.
          </AlertDescription>
        </Alert>
      )}
      <Card className="history-panel p-4">
        <div className="history-heading">
          <div>
            <CardTitle>
              {job
                ? 'Heartbeat history'
                : tcp
                  ? 'Connection history'
                  : 'Response history'}
            </CardTitle>
            <small>
              {demo ? 'Simulated · ' : ''}
              {item.paused ? 'Paused · ' : ''}
              {!data || compare
                ? ''
                : stats
                  ? job
                    ? 'Heartbeat results'
                    : tcp
                      ? 'Average connection time'
                      : 'Average response'
                  : !checks.length
                    ? waiting || 'No recorded checks'
                    : 'Latest ' +
                      checks.length +
                      (checks.length === 1 ? ' check' : ' checks')}
            </small>
            {(outdated || stale) && data && checkState(item) !== 'stale' && (
              <small className="block" role="status">
                May be out of date
              </small>
            )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {regionalHistory && sources.length > 1 && (
              <NativeSelect
                className="max-w-full w-auto"
                aria-label="History location"
                value={view}
                onChange={(event) => {
                  const value = event.target.value;
                  if (
                    value === 'primary' ||
                    value === 'all' ||
                    isProbeRegion(value)
                  )
                    setView(value);
                }}
              >
                <option value="primary">
                  Primary · {probeRegionName(configured)}
                </option>
                {sources.map((region) => (
                  <option key={region} value={region}>
                    {probeRegionName(region)}
                  </option>
                ))}
                <option value="all">All enabled</option>
              </NativeSelect>
            )}
            <Ranges
              options={spans.map((s) => [s, s] as const)}
              value={span}
              onChange={setSpan}
            />
          </div>
        </div>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription className="flex flex-wrap items-center gap-2">
              {data
                ? 'Showing previous history. Refresh failed.'
                : 'History unavailable.'}
              <Button variant="secondary" size="sm" onClick={refresh}>
                Retry history
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {!error && data?.span !== span && (
          <Loading inline label="Loading checks…" />
        )}
        {compare && (
          <CompareRegions item={item} regions={regionalData} span={span} />
        )}
        {!compare && data?.span === span && (
          <>
            {selected && (
              <p className="hint">
                {probeRegionName(selected.region)} ·{' '}
                <RegionObservation source={selected} item={item} />
              </p>
            )}
            {delhi && <CommunityEvidence source={selected} />}
            {stats && (
              <p className="hint">
                {stats.total} checks · {span}
                {stats.since && stats.observed
                  ? ' · ' + stamp(stats.since, stats.observed)
                  : ''}
              </p>
            )}
            <Chart
              key={span + ':' + view}
              points={markDeployments(
                stats ? history(stats, job) : readings(checks, item.type),
                groups,
                job ? undefined : checks,
              )}
              label={
                item.name +
                (selected ? ' · ' + probeRegionName(selected.region) : '') +
                (job ? ' heartbeats' : tcp ? ' connection' : ' response')
              }
              className="metric-plot"
            />
            {visibleEvents.length > 0 && (
              <small className="hint">
                ◆ {visibleEvents.length} project deployment
                {visibleEvents.length === 1 ? '' : 's'} · inspect a marker for
                details
              </small>
            )}
            {deployments.error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  Deployment history unavailable or stale.
                </AlertDescription>
              </Alert>
            )}
            <small className="history-legend">
              <span>Operational</span>
              <span>Degraded</span>
              <span>Down</span>
            </small>
            <Collapsible className="border-t border-line">
              <DisclosureTrigger>Details</DisclosureTrigger>
              <CollapsibleContent>
                {!delhi && item.type === 'http' && latest && !degraded && (
                  <p className="hint">{threshold}</p>
                )}
                {failure && (
                  <small>
                    Latest failure in these checks · {exactTime(failure.time)}{' '}
                    {failure.detail}
                  </small>
                )}
                {!delhi && (
                  <div className="actions">
                    <DiagnosticCopy
                      label="Copy latest checks for AI"
                      report={monitorReport(
                        item,
                        view === 'primary' ? observations : checks,
                        visibleEvents,
                      )}
                    />
                  </div>
                )}
                <small>
                  {job ? 'Heartbeat statistics' : 'Statistics & percentiles'} ·{' '}
                  {span}
                </small>
                <dl className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-px mx-0 my-4 [border:1px_solid_var(--line)] bg-line below-32rem:grid-cols-[repeat(2,minmax(0,1fr))]">
                  {Object.entries({
                    [delhi ? 'Success rate' : 'Uptime']: uptime(
                      s.passing,
                      s.total,
                    ),
                    Passing: s.passing,
                    Failed: s.total - s.passing,
                    ...(job
                      ? {}
                      : {
                          Avg: ms(s.average),
                          Min: ms(s.min),
                          Max: ms(s.max),
                          P95: ms(s.p95),
                          P99: ms(s.p99),
                        }),
                  }).map(([label, value]) => (
                    <div key={label} className="p-[.55rem] bg-panel">
                      <dt className="text-[.72rem] text-muted">{label}</dt>
                      <dd className="m-0 font-[600]">{value}</dd>
                    </div>
                  ))}
                </dl>
              </CollapsibleContent>
            </Collapsible>
          </>
        )}
      </Card>
      <div className={compare ? '' : 'monitor-columns'}>
        {!compare && (
          <div>
            {data && span !== 'Live' && (
              <small>
                Latest {checks.length} checks · Independent of chart range
              </small>
            )}
            {data && (
              <DataTable
                title={job ? 'Latest heartbeat results' : 'Latest checks'}
                columns={['Time', 'Status', 'Result']}
                rows={checks.slice(0, all ? 24 : 3).map((c, i) => ({
                  id: c.time + ':' + i,
                  cells: [
                    <time title={exactTime(c.time)}>{exactTime(c.time)}</time>,
                    <StatusBadge state={c.state} />,
                    [
                      c.detail || (c.httpStatus && 'HTTP ' + c.httpStatus),
                      !job &&
                        (c.durationMs ?? c.latency) != null &&
                        ms(c.durationMs ?? c.latency),
                    ]
                      .filter(Boolean)
                      .join(' · ') || '—',
                  ],
                }))}
              />
            )}
            {checks.length > 3 && (
              <Button variant="tertiary" onClick={() => showAll(!all)}>
                {all ? 'Show fewer' : 'Show all ' + checks.length + ' checks'}
              </Button>
            )}
          </div>
        )}
        <div className="monitor-side">{children}</div>
      </div>
    </>
  );
}
