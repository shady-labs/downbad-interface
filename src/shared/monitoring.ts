import type {
  Check,
  Monitor,
  ProbeRegion,
  Region,
  Server,
  Incident,
  ServerSample,
} from './contracts.ts';
import { locations } from './diagnostics.ts';
import { delhiLabel } from './community.ts';

export function targetIdentity(value: string, type: string) {
  if (type === 'tcp') return value.trim().toLowerCase();
  try {
    return new URL(value.trim()).href;
  } catch {
    return value.trim();
  }
}
export function safeTarget(value?: string, type?: Monitor['type']) {
  if (type === 'tcp')
    return value &&
      /^(?:[a-z0-9.-]+|\[[a-f0-9:]+\]):[0-9]{1,5}$/i.test(value.trim())
      ? value.trim()
      : '';
  if (!value) return '';
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    return (
      url.host +
      (url.pathname === '/' ? '' : url.pathname) +
      (url.search ? '?…' : '')
    );
  } catch {
    return '';
  }
}
// Show effective scheme and port without echoing credentials or query strings.
function endpointParts(value: string, type: Monitor['type']) {
  try {
    if (type === 'tcp') {
      const target = safeTarget(value, type);
      if (!target) return;
      const url = new URL('tcp://' + target);
      return {
        scheme: 'tcp',
        host: url.hostname,
        port: url.port,
        path: '',
        query: '',
      };
    }
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return;
    return {
      scheme: url.protocol.slice(0, -1),
      host: url.hostname,
      port: url.port || (url.protocol === 'https:' ? '443' : '80'),
      path: url.pathname,
      query: url.search,
    };
  } catch {
    return;
  }
}
export function compareEndpoint(
  current: string,
  proposed: string,
  type: Monitor['type'],
) {
  const before = endpointParts(current, type),
    after = endpointParts(proposed, type);
  const visible = (endpoint: typeof before) =>
    endpoint && [
      endpoint.scheme + '://',
      endpoint.host,
      ':' + endpoint.port,
      endpoint.path,
    ];
  return {
    before: visible(before),
    after: visible(after),
    queryChanged: !!before && !!after && before.query !== after.query,
    downgrade: before?.scheme === 'https' && after?.scheme === 'http',
  };
}

export function firstCheckLabel(item: Monitor, now = Date.now()) {
  if (item.checkedAt) return '';
  if (item.paused) return 'Paused';
  const event = item.type === 'heartbeat' ? 'heartbeat' : 'check';
  return (
    (checkState(item, now) === 'stale'
      ? 'First ' + event + ' overdue'
      : 'Waiting for first ' + event) +
    ' · Every ' +
    item.intervalSeconds +
    's'
  );
}

export function checkState(item: Monitor, now = Date.now()) {
  if (item.paused) return 'paused';
  const last = item.checkedAt || item.createdAt;
  if (
    item.status !== 'down' &&
    (item.freshness === 'stale' ||
      (last && now - last > (item.intervalSeconds + 90) * 1000))
  )
    return 'stale';
  return item.checkedAt ? item.status : 'pending';
}

export function ageLabel(at: number, now = Date.now()) {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  return (
    (s < 60
      ? s + 's'
      : s < 3600
        ? Math.floor(s / 60) + 'm'
        : s < 86400
          ? Math.floor(s / 3600) + 'h'
          : Math.floor(s / 86400) + 'd') + ' ago'
  );
}

// Use the worker's count only when the observation and decision share a snapshot.
export function retryLabel(item: Monitor) {
  const latest = item.recentChecks?.[0];
  if (
    !latest ||
    latest.time !== item.checkedAt ||
    latest.state !== 'down' ||
    ['paused', 'down', 'stale'].includes(checkState(item)) ||
    item.failureThreshold <= 1
  )
    return '';
  const n = item.consecutiveFailures;
  return n && n < item.failureThreshold
    ? 'Retrying · ' + n + ' of ' + item.failureThreshold + ' checks failed'
    : 'Last check failed · Down after ' +
        item.failureThreshold +
        ' consecutive failures';
}

export type Association = { monitorId: string; serverId: string };
export type Resource = Server | Monitor;
export type Event = Incident & { monitor?: string | null };
export function unchanged(row: Resource, current?: Resource) {
  return (
    current?.id === row.id &&
    current.name === row.name &&
    ('history' in row
      ? 'history' in current
      : !('history' in current) &&
        row.type === current.type &&
        row.target === current.target &&
        row.region === current.region)
  );
}

export function nearbyReading(
  monitor: Monitor,
  server: Server,
  incidents: Event[],
) {
  const incident = incidents
    .filter((i) => (i.monitor ?? i.monitorId) === monitor.id)
    .sort((a, b) => b.opened - a.opened)[0];
  const failure = monitor.recentChecks?.find(
    (c) => c.state === 'down' || c.state === 'degraded',
  );
  const event =
    incident && incident.opened >= (failure?.time ?? 0)
      ? { label: 'Incident opened', time: incident.opened }
      : failure && {
          label: failure.state === 'down' ? 'Failed check' : 'Slow check',
          time: failure.time,
        };
  if (!event) return;
  // Never infer causes or substitute a current reading for a historical gap.
  const age = (r: ServerSample) => Math.abs(event.time - r.time);
  const sample = server.history.reduce<ServerSample | undefined>(
    (best, r) => (age(r) <= 60_000 && (!best || age(r) < age(best)) ? r : best),
    undefined,
  );
  return { event, sample };
}

export const serverRoute = (id: string) =>
  '#infrastructure?server=' + encodeURIComponent(id);
export const monitorRoute = (id: string) =>
  '#monitors?monitor=' + encodeURIComponent(id);
export const createRoute = (server?: string) =>
  '#monitors?new=1' + (server ? '&server=' + encodeURIComponent(server) : '');
/** "every 30 seconds", "every minute", "every 6 hours": how often a check runs or a heartbeat is due. */
export function everyLabel(seconds: number) {
  const units = [
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ] as const;
  const [unit, size] = units.find(([, size]) => seconds % size === 0) ?? [
    'second',
    1,
  ];
  const count = seconds / size;
  return 'every ' + (count === 1 ? unit : count + ' ' + unit + 's');
}

// Scheduled jobs is the Monitors section showing check-in monitors only.
export const scheduledJobsRoute = '#monitors?kind=jobs';
export const isScheduledJobsRoute = (hash: string) =>
  hash.split('?')[0] === '#monitors' &&
  new URLSearchParams(hash.split('?')[1]).get('kind') === 'jobs';
export const query = () => new URLSearchParams(location.hash.split('?')[1]);

// Never put the proposed endpoint or a saved monitor object in history or persistent storage.
let proposal: { workspace: string; server: string; target: string } | undefined;
export function advanced(workspace: string, server: Server, target: string) {
  proposal = { workspace, server: server.id, target };
  location.hash = createRoute(server.id);
}
export function consumeProposal(workspace: string, server?: string) {
  const value = proposal;
  proposal = undefined;
  return value && value.workspace === workspace && value.server === server
    ? value.target
    : '';
}
export function matching(checks: Monitor[], target: string, type: string) {
  return checks.filter(
    (m) =>
      m.type === type &&
      m.target &&
      targetIdentity(m.target, type) === targetIdentity(target, type),
  );
}
export function describeMonitor(m: Monitor) {
  if (m.type === 'heartbeat') return 'Scheduled job';
  return (
    (m.type === 'tcp' ? 'TCP' : locations[m.region ?? 'iad1']) +
    ' · ' +
    safeTarget(m.target, m.type)
  );
}
export const managedRegions: readonly Region[] = ['iad1', 'bom1', 'sin1'];

export function isManagedRegion(value: unknown): value is Region {
  return value === 'iad1' || value === 'bom1' || value === 'sin1';
}

export function isProbeRegion(value: unknown): value is ProbeRegion {
  return value === 'del1' || isManagedRegion(value);
}

export function probeRegionName(value: unknown) {
  if (value === 'del1') return delhiLabel;
  return isManagedRegion(value) ? locations[value] : 'Location unavailable';
}

export function secondaryRegions(item?: Monitor): Region[] {
  const requested = item?.secondaryRegions;
  return Array.isArray(requested)
    ? managedRegions.filter((region) => requested.includes(region))
    : [];
}

export function checkLocationLabel(
  item: Monitor,
  check: Check | undefined,
  now = Date.now(),
) {
  if (item.type !== 'http') return null;
  if (!check || !isManagedRegion(check.region))
    return item.checkedAt || check ? 'Location unavailable' : null;
  const earlier =
    item.paused ||
    item.freshness === 'stale' ||
    (item.coverageGap ?? 0) >= check.time ||
    now - check.time > (item.intervalSeconds + 90) * 1000;
  return (
    (earlier ? 'Last checked from ' : 'Checked from ') + locations[check.region]
  );
}

// Recent regional checks share interval columns. The latest sample within a
// column wins and missing samples remain empty.
export function alignRegionChecks(checks: Check[], width: number, end: number) {
  const newest = new Map<number, Check>();
  const slots = 24;
  const endSlot = Math.floor(end / width);
  for (const check of checks) {
    const slot = Math.floor(check.time / width);
    if (slot > endSlot || slot <= endSlot - slots) continue;
    const previous = newest.get(slot);
    if (!previous || previous.time < check.time) newest.set(slot, check);
  }
  return Array.from({ length: slots }, (_, i) => {
    const slot = endSlot - slots + 1 + i;
    return { start: slot * width, sample: newest.get(slot) ?? null };
  });
}

export function settingsMatch(before: Monitor, now?: Monitor) {
  return (
    !!now &&
    unchanged(
      before.regionMode === 'auto' ? { ...before, region: now.region } : before,
      now,
    ) &&
    (before.regionMode ?? 'pinned') === (now.regionMode ?? 'pinned') &&
    secondaryRegions(before).join() === secondaryRegions(now).join() &&
    !!before.delhiCommunity === !!now.delhiCommunity &&
    before.timeoutSeconds === now.timeoutSeconds &&
    before.paused === now.paused &&
    before.published === now.published &&
    before.visibility === now.visibility &&
    before.intervalSeconds === now.intervalSeconds &&
    before.failureThreshold === now.failureThreshold
  );
}
export function linkNames(
  monitor: string,
  links: { monitorId: string; serverId: string }[],
  hosts: Server[],
) {
  return links
    .filter((l) => l.monitorId === monitor)
    .map(
      (l) => hosts.find((h) => h.id === l.serverId)?.name ?? 'Unknown server',
    );
}
