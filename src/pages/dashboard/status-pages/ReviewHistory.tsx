import { useCallback, useState } from 'react';
import { Ranges } from '../../../components/Chart.tsx';
import type {
  Check,
  List,
  MonitorAnalytics,
  Service,
} from '../../../shared/contracts.ts';
import { History } from '../../../components/StatusHistory.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import type { Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

const ranges = [
  [1, '24h'],
  [7, '7d'],
  [30, '30d'],
  [90, '90d'],
] as const;
type Days = (typeof ranges)[number][0];
type Window = NonNullable<Service['windows']>[number];

function simulated(days: Days, checks: Check[]): Window {
  const slots = days === 1 ? 24 : days === 7 ? 28 : days;
  const until = Date.now(),
    width = (days * 86400000) / slots;
  const points = checks.filter(
    (c) =>
      c.state !== 'pending' &&
      c.time >= until - width * slots &&
      c.time <= until,
  );
  const buckets: Window['buckets'] = [];
  for (const point of points) {
    const slot = Math.max(
      0,
      slots - 1 - Math.floor((until - point.time) / width),
    );
    let b = buckets.find((b) => b.slot === slot);
    if (!b) {
      b = { slot, total: 0, passing: 0, degraded: false };
      buckets.push(b);
    }
    b.total++;
    if (point.state !== 'down') b.passing++;
    if (point.state === 'degraded') b.degraded = true;
  }
  const times = points.map((p) => p.time).sort((a, b) => a - b);
  return {
    days,
    until,
    since: times.at(0),
    observed: times.at(-1),
    passing: points.filter((c) => c.state !== 'down').length,
    total: points.length,
    buckets,
  };
}

async function readWindow(
  api: Request,
  id: string,
  days: Days,
  demo: boolean,
  signal: AbortSignal,
): Promise<Window> {
  const base = '/monitors/' + encodeURIComponent(id);
  if (demo)
    return simulated(
      days,
      (
        await api<List<Check>>(
          base + '/checks?limit=24',
          'GET',
          undefined,
          signal,
        )
      ).items,
    );
  const result = await api<MonitorAnalytics>(
    base + '/analytics?range=' + (days === 1 ? '24h' : days + 'd'),
    'GET',
    undefined,
    signal,
  );
  return {
    days,
    since: result.since,
    observed: result.observed,
    total: result.total,
    passing: result.passing,
    until: result.until,
    buckets: result.buckets.map((b) => ({
      slot: b.slot,
      total: b.total,
      passing: b.passing,
      degraded: b.state === 'degraded',
    })),
  };
}

// The private draft cannot use the public endpoint. Read only listed monitors, three at a time.
export function ReviewHistory({
  api,
  monitors,
  demo,
}: {
  api: Request;
  monitors: Service[];
  demo: boolean;
}) {
  const [days, setDays] = useState<Days>(90);
  const key = JSON.stringify(monitors.map((m) => m.id));
  const load = useCallback(
    async (signal: AbortSignal) => {
      const ids = JSON.parse(key) as string[];
      const windows = new Map<string, Window>();
      async function next() {
        while (ids.length && !signal.aborted) {
          const id = ids.shift()!;
          windows.set(id, await readWindow(api, id, days, demo, signal));
        }
      }
      await Promise.all([next(), next(), next()]);
      return { days, key, windows };
    },
    [api, key, days, demo],
  );
  const { data, error, refresh } = useResource(load, 0);
  const visible =
    data?.days === days && data.key === key ? data.windows : undefined;
  return (
    <>
      <h3>Uptime history · {days === 1 ? '24 hours' : days + ' days'} · UTC</h3>
      <Ranges options={ranges} value={days} onChange={setDays} />
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            <p>History unavailable.</p>
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : visible ? (
        monitors.map((m) => {
          const window = visible.get(m.id);
          return (
            window && (
              <div key={m.id}>
                <strong>{m.name}</strong>
                <History
                  days={days}
                  today={Math.floor(window.until / 86400000)}
                  item={{ ...m, windows: [window] }}
                />
              </div>
            )
          );
        })
      ) : (
        <Loading inline label="Loading uptime history…" />
      )}
    </>
  );
}
