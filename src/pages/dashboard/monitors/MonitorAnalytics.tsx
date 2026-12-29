import { utcTime } from '../../../shared/time.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import {
  checkState,
  retryLabel,
  firstCheckLabel,
} from '../../../shared/monitoring.ts';
import { DiagnosticCopy } from '../../../components/DiagnosticCopy.tsx';
import {
  httpTimings,
  locations,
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
  RadarBucket,
} from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Loading, Pill } from '../../../ui/feedback.tsx';
import { Table } from '../../../components/layout.tsx';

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
  return utcTime(start) + (end ? ' – ' + utcTime(end) : '');
}
function readings(checks: Check[], type: Monitor['type']): Point[] {
  const peak = Math.max(1, ...checks.map((c) => c.latency ?? 0));
  return checks
    .slice()
    .reverse()
    .map((c) => ({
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
    }));
}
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

function history(data: MonitorAnalytics, job: boolean): Point[] {
  const max = Math.max(1, ...data.buckets.map((b) => b.latency ?? 0));
  return Array.from({ length: data.slots }, (_, slot): Point => {
    const b = data.buckets.find((b) => b.slot === slot);
    const t = data.until - (data.slots - slot) * data.width;
    return {
      stamp: stamp(t, t + data.width),
      level: b ? (job ? 5 : Math.max(1, ((b.latency ?? 0) * 10) / max)) : null,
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
    <details className="col-span-full min-w-0 border-t border-line px-4 text-[.875rem]">
      <summary>HTTP timings</summary>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3 pb-4">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="m-0 font-[700]">
              {value === null ? 'Unavailable' : ms(value)}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function CheckHistory({
  api,
  item,
  demo,
  outdated,
  children,
}: {
  api: Request;
  item: Monitor;
  demo: boolean;
  outdated: boolean;
  children: ReactNode;
}) {
  const [all, showAll] = useState(false);
  const [span, setSpan] = useState('Live');
  const load = useCallback(
    async (signal: AbortSignal) => {
      const base = '/monitors/' + item.id;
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
        checks: logs.items,
        stats: demo && span !== 'Live' ? demoBins(logs.items, span) : stats,
        span,
      };
    },
    [api, item.id, item.target, item.region, span, demo],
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
    result.span === span
      ? result
      : undefined;
  const loadDeployments = useCallback(
    (signal: AbortSignal) =>
      api<List<Deployment>>('/deployments', 'GET', undefined, signal),
    [api],
  );
  const deployments = useResource(loadDeployments, 0, 30000);
  const checks = data?.checks ?? [],
    stats = data?.stats;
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
  const observations =
    sample && (!checks[0] || sample.time > checks[0].time)
      ? [sample, ...checks]
      : checks;
  const latest = observations[0];
  const retry = retryLabel(item);
  const heartbeat = demo ? item.checkedAt : item.lastHeartbeatAt;
  const due = heartbeat ?? (heartbeat === null ? item.createdAt : undefined);
  const last = probeEvidence(latest);
  const degraded = item.type === 'http' && latest?.state === 'degraded';
  const threshold =
    last.slowMs === null
      ? 'Slow threshold unknown'
      : last.slowMs === 0
        ? 'Slow warning disabled'
        : 'Slow at ' + ms(last.slowMs) + ' or more';
  const failure = checks.find((c) => c.state === 'down');
  const stale =
    !item.paused &&
    checks[0] &&
    Date.now() - checks[0].time > (item.intervalSeconds + 90) * 1000;
  return (
    <>
      {item.type === 'http' && item.coverageGap && (
        <p role="status">
          Coverage gap · {utcTime(item.coverageGap)} · No target result from{' '}
          {locations[item.region ?? 'iad1']}. Previous checks are shown below.
        </p>
      )}
      <section className="card observation" aria-label="Latest observation">
        <div>
          <small>Monitor status</small>
          <strong>
            <Pill state={checkState(item)} />{' '}
            {last.httpStatus ? 'HTTP ' + last.httpStatus : latest?.detail}
          </strong>
          {retry && <small>{retry}</small>}
        </div>
        {job ? (
          <>
            <div>
              <small>Last heartbeat</small>
              <strong>
                {heartbeat
                  ? utcTime(heartbeat)
                  : heartbeat === null
                    ? 'Waiting'
                    : 'Unavailable'}
              </strong>
            </div>
            <div>
              <small>Expected every {item.intervalSeconds}s</small>
              <strong>
                {item.paused
                  ? 'Paused'
                  : due
                    ? 'Next due · ' + utcTime(due + item.intervalSeconds * 1000)
                    : 'Due time unavailable'}
              </strong>
            </div>
          </>
        ) : (
          <>
            <div>
              <small>{tcp ? 'TCP connection time' : 'Response time'}</small>
              <strong>
                {ms(last.durationMs)}{' '}
                {latest && <ObservedAt at={latest.time} />}
              </strong>
            </div>
            <div>
              <small>Check location</small>
              <strong>
                {last.region
                  ? locations[last.region]
                  : tcp
                    ? 'TCP probe'
                    : 'Location unavailable'}
              </strong>
            </div>
          </>
        )}
        {item.type === 'http' && latest && <HttpTimings check={latest} />}
      </section>
      {degraded && (
        <p className="hint">
          {last.reason === 'Unknown'
            ? 'Degradation reason unavailable'
            : last.reason}{' '}
          · {threshold}
        </p>
      )}
      {(outdated || stale) && data && checkState(item) !== 'stale' && (
        <p role="status">History may be out of date.</p>
      )}
      {checkState(item) === 'stale' && !!item.checkedAt && (
        <p role="status">Overdue · Showing the last available observation.</p>
      )}
      <section className="card card-body history-panel">
        <div className="history-heading">
          <div>
            <h2 className="card-title">
              {job
                ? 'Heartbeat history'
                : tcp
                  ? 'Connection history'
                  : 'Response history'}
            </h2>
            <small>
              {demo ? 'Simulated · ' : ''}
              {item.paused ? 'Paused · ' : ''}
              {!data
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
          </div>
          <Ranges
            options={spans.map((s) => [s, s] as const)}
            value={span}
            onChange={setSpan}
          />
        </div>
        {error && (
          <p role="alert">
            {data
              ? 'Showing previous history. Refresh failed.'
              : 'History unavailable.'}{' '}
            <button className="button secondary compact" onClick={refresh}>
              Retry history
            </button>
          </p>
        )}
        {!error && data?.span !== span && (
          <Loading inline label="Loading checks…" />
        )}
        {data?.span === span && (
          <>
            {stats && (
              <p className="hint">
                {stats.total} checks · {span}
                {stats.since && stats.observed
                  ? ' · ' + stamp(stats.since, stats.observed)
                  : ''}
              </p>
            )}
            <Chart
              key={span}
              points={markDeployments(
                stats ? history(stats, job) : readings(checks, item.type),
                groups,
                job ? undefined : checks,
              )}
              label={
                item.name +
                (job ? ' heartbeats' : tcp ? ' connection' : ' response')
              }
              className="metric-plot"
            />
            {visibleEvents.length > 0 && (
              <small className="hint">
                ◆ {visibleEvents.length} workspace deployment
                {visibleEvents.length === 1 ? '' : 's'} · inspect a marker for
                details
              </small>
            )}
            {deployments.error && (
              <small role="alert">
                Deployment history unavailable or stale.
              </small>
            )}
            <small className="history-legend">
              <span>Operational</span>
              <span>Degraded</span>
              <span>Down</span>
            </small>
            <details>
              <summary>Details</summary>
              {item.type === 'http' && latest && !degraded && (
                <p className="hint">{threshold}</p>
              )}
              {failure && (
                <small>
                  Latest failure in these checks · {utcTime(failure.time)}{' '}
                  {failure.detail}
                </small>
              )}
              <div className="actions">
                <DiagnosticCopy
                  label="Copy latest checks for AI"
                  report={monitorReport(item, observations, visibleEvents)}
                />
              </div>
              <small>
                {job ? 'Heartbeat statistics' : 'Statistics & percentiles'} ·{' '}
                {span}
              </small>
              <dl className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-px mx-0 my-4 [border:1px_solid_var(--line)] bg-line below-32rem:grid-cols-[repeat(2,minmax(0,1fr))]">
                {Object.entries({
                  Uptime: uptime(s.passing, s.total),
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
                    <dd className="m-0 font-[700]">{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </>
        )}
      </section>
      <div className="monitor-columns">
        <div>
          {data && span !== 'Live' && (
            <small>
              Latest {checks.length} checks · Independent of chart range
            </small>
          )}
          {data && (
            <Table
              title={
                job ? 'Latest heartbeat results · UTC' : 'Latest checks · UTC'
              }
              columns={['Time', 'Status', 'Result']}
              rows={checks.slice(0, all ? 24 : 3).map((c, i) => ({
                id: c.time + ':' + i,
                cells: [
                  <time title={utcTime(c.time)}>{utcTime(c.time)}</time>,
                  <Pill state={c.state} />,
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
            <button className="button quiet" onClick={() => showAll(!all)}>
              {all ? 'Show fewer' : 'Show all ' + checks.length + ' checks'}
            </button>
          )}
        </div>
        <div className="monitor-side">{children}</div>
      </div>
    </>
  );
}
