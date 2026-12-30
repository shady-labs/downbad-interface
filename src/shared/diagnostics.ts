import { formatExact } from './time.ts';
import type {
  Check,
  Deployment,
  Incident,
  Monitor,
  MonitorAnalytics,
  Server,
} from './contracts.ts';
import type { ChartPoint as Point } from './contracts.ts';

type Window = Pick<MonitorAnalytics, 'until' | 'width' | 'slots'>;

export function deploymentSlots(
  events: Deployment[],
  checks: Check[],
  window?: Window,
) {
  const groups = new Map<number, Deployment[]>();
  const times = checks.map((c) => c.time).reverse();
  const firstTime = times[0];
  for (const event of events) {
    // A live marker is attached to the first observation at or after a release.
    if (!window && firstTime !== undefined && event.created < firstTime)
      continue;
    // Match the right-inclusive historical buckets in the Go analytics query.
    if (
      window &&
      (event.created < window.until - window.slots * window.width ||
        event.created > window.until)
    )
      continue;
    const slot = window
      ? Math.max(
          0,
          window.slots -
            1 -
            Math.floor((window.until - event.created) / window.width),
        )
      : times.findIndex((t) => t >= event.created);
    if (slot < 0 || slot >= (window?.slots ?? times.length)) continue;
    const group = groups.get(slot) ?? [];
    group.push(event);
    groups.set(slot, group);
  }
  return groups;
}

function sampleLabel(ms: number | null, n: number) {
  if (ms === null) return 'No readings';
  return ms + ' ms · ' + n + (n === 1 ? ' sample' : ' samples');
}

export function markDeployments(
  points: Point[],
  groups: Map<number, Deployment[]>,
  checks?: Check[],
): Point[] {
  return points.map((point, index) => {
    const group = groups.get(index) ?? [];
    const [event] = group;
    if (!event) return point;
    const count = group.length > 1 ? ' +' + (group.length - 1) : '';
    const comparison = checks && compareLatency(checks, event);
    const detail: Point['rows'] = comparison
      ? [
          ['Before', sampleLabel(comparison.beforeMs, comparison.beforeCount)],
          ['After', sampleLabel(comparison.afterMs, comparison.afterCount)],
          ['Timing alone', 'Does not establish cause'],
        ]
      : checks
        ? [['Comparison', 'Insufficient samples']]
        : [];
    return {
      ...point,
      marker: true,
      rows: [
        ...point.rows,
        [
          'Deploy',
          event.environment.slice(0, 16) +
            ' · ' +
            event.commit.slice(0, 8) +
            count,
        ],
        ['Recorded', formatExact(event.created, 'utc')],
        ...detail,
      ],
    };
  });
}

// Export selected measurements only. Names, targets, probe messages, incident
// prose, container labels and credentials are untrusted or potentially private.
const state = (value: string) =>
  [
    'operational',
    'pending',
    'degraded',
    'down',
    'paused',
    'online',
    'offline',
    'attention',
    'warning',
    'minor',
    'major',
    'maintenance',
    'investigating',
    'identified',
    'monitoring',
    'resolved',
  ].includes(value)
    ? value
    : 'unknown';
const report = (kind: string, observations: object) =>
  [
    'pninefive · ' + kind + ' · UTC',
    JSON.stringify(observations, null, 2),
    'Read-only analysis. Do not make changes. Analyze these observations. Separate evidence from hypotheses and flag missing data.',
  ].join('\n');
const utc = (time: number) => new Date(time).toISOString();
const ratio = (used: number, total: number) =>
  total > 0 ? Math.round((100 * used) / total) : null;

export function compareLatency(checks: Check[], event: Deployment) {
  const timed = checks.filter(
    (c) => c.state !== 'pending' && Number.isFinite(c.latency),
  );
  const mean = (items: Check[]) =>
    items.length
      ? Math.round(
          items.reduce((sum, c) => sum + (c.latency ?? 0), 0) / items.length,
        )
      : null;
  const before = timed.filter((c) => c.time < event.created);
  const after = timed.filter((c) => c.time >= event.created);
  if (!before.length || !after.length) return null;
  return {
    beforeMs: mean(before),
    beforeCount: before.length,
    afterMs: mean(after),
    afterCount: after.length,
  };
}

export const locations = { iad1: 'US East', bom1: 'Mumbai', sin1: 'Singapore' };
const metric = (n?: number) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null;

export function httpTimings(check?: Check) {
  const phases = check?.phases;
  if (!phases) return null;
  const measured = {
    dnsMs: metric(phases.dnsMs),
    connectMs: metric(phases.connectMs),
    tlsMs: metric(phases.tlsMs),
    firstByteMs: metric(phases.firstByteMs),
  };
  return Object.values(measured).some((value) => value !== null)
    ? measured
    : null;
}

export function probeEvidence(c?: Check) {
  const region =
    c?.region === 'iad1' || c?.region === 'bom1' || c?.region === 'sin1'
      ? c.region
      : null;
  const code = metric(c?.httpStatus);
  const historic = c?.detail?.match(/^HTTP ([1-5][0-9]{2})$/);
  const httpStatus =
    code !== null && code >= 100 && code <= 599
      ? code
      : historic
        ? Number(historic[1])
        : null;
  const durationMs = metric(c?.durationMs) ?? metric(c?.latency);
  const slowMs = metric(c?.slowMs);
  const reason =
    c?.state === 'degraded' &&
    slowMs &&
    durationMs !== null &&
    durationMs >= slowMs
      ? 'Slow response'
      : c?.state === 'down'
        ? httpStatus
          ? 'HTTP failure'
          : 'Request failed'
        : c?.state === 'operational'
          ? 'Passed'
          : 'Unknown';
  return { region, httpStatus, durationMs, slowMs, reason };
}

export function monitorReport(
  item: Monitor,
  checks: Check[],
  events: Deployment[],
) {
  const recent = checks.slice(0, 24);
  const http = item.type === 'http';
  return report('Monitor', {
    freshness: ['pending', 'paused', 'fresh', 'stale'].includes(
      item.freshness ?? '',
    )
      ? item.freshness
      : 'unknown',
    type: item.type,
    paused: item.paused,
    intervalSeconds: item.intervalSeconds,
    ...(http
      ? {
          coverageGapAt: item.coverageGap ? utc(item.coverageGap) : null,
          lastProbe: probeEvidence(recent[0]),
          timingNote:
            'firstByteMs includes elapsed time from check start. Missing timings are unavailable or inapplicable.',
        }
      : {}),
    recentCheckWindow: { count: recent.length, timeZone: 'UTC' },
    recentChecks: recent.map((c) => ({
      time: utc(c.time),
      state: state(c.state),
      latencyMs: metric(c.latency),
      ...(http ? { phases: httpTimings(c) } : {}),
    })),
    latencyAroundLatestWorkspaceDeployment:
      item.type !== 'heartbeat' && events[0]
        ? compareLatency(checks, events[0])
        : null,
    workspaceDeploymentTimes: events
      .slice(0, 10)
      .map((event) => utc(event.created)),
  });
}
export function serverReport(server: Server) {
  const sample = server.history.at(-1);
  if (!sample)
    return report('Server', { state: state(server.state), lastReport: null });
  return report('Server', {
    state: state(server.state),
    lastReport: utc(sample.time),
    cpuPercent: sample.cpu,
    memoryPercent: ratio(sample.memoryUsed, sample.memory),
    diskPercent: ratio(sample.diskUsed, sample.disk),
    rxBytesPerSecond: sample.rx,
    txBytesPerSecond: sample.tx,
    dockerComplete: sample.services?.dockerComplete ?? null,
    dockerObservedAt: sample.services?.dockerObservedAt
      ? utc(sample.services.dockerObservedAt)
      : null,
    dockerLimit: sample.services?.dockerLimit ?? null,
    checksComplete: sample.services?.checksComplete ?? null,
    checksObservedAt: sample.services?.checksObservedAt
      ? utc(sample.services.checksObservedAt)
      : null,
    unhealthyContainers:
      sample.services?.containers?.filter((c) => c.health === 'unhealthy')
        .length ?? null,
    failedPrivateChecks:
      sample.services?.checks?.filter((c) => !c.up).length ?? null,
  });
}
export function incidentReport(item: Incident) {
  return report('Incident', {
    opened: utc(item.opened),
    state: state(item.state),
    impact: state(item.impact),
    automatic: Boolean(item.automatic),
    timeline: item.updates.map((update) => ({
      time: utc(update.time),
      state: state(update.state),
    })),
  });
}
