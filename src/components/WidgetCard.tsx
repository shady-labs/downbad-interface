import { useMemo } from 'react';
import { Chart } from './Chart.tsx';
import { usageTone } from '../ui/BlockGraph.tsx';
import { brandName, publicOrigin } from '../shared/brand.ts';
import {
  metricValues,
  specsLine,
  widgetMetricNames,
} from '../shared/widget.ts';
import type {
  ChartPoint,
  WidgetMetric,
  WidgetSnapshot,
} from '../shared/contracts.ts';

const percent = (n: number) => Math.round(n) + '%';
const traffic = (n: number) =>
  n >= 1000 ? Math.round(n / 100) / 10 + ' MB/s' : Math.round(n) + ' kB/s';
const blank = '—';

/**
 * One server's chosen readings, as the embed page and the dashboard preview
 * show them. A missing or stale reading stays blank and says so in words.
 */
export function WidgetCard({
  snapshot,
  refreshFailed = false,
  linkOut = true,
}: {
  snapshot: WidgetSnapshot;
  refreshFailed?: boolean;
  linkOut?: boolean;
}) {
  const { current, history, metrics, range } = snapshot;
  const slots = useMemo(
    () =>
      Array.from(
        { length: history.slots },
        (_, i) => history.until - (history.slots - i) * history.width,
      ),
    [history.until, history.slots, history.width],
  );
  const stamp = useMemo(() => {
    const format = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return (time: number) => format.format(new Date(time));
  }, []);
  const live = current !== null && !refreshFailed;
  return (
    <article
      aria-label={snapshot.name}
      className="flex flex-col gap-[.55rem] p-[.75rem_.85rem] bg-panel text-text border border-line min-w-0 text-[.8rem]"
    >
      <header className="flex items-baseline justify-between gap-3 min-w-0">
        <strong className="font-bold [overflow-wrap:anywhere] min-w-0">
          {snapshot.name}
        </strong>
        <span
          className="shrink-0 text-[.72rem]"
          data-tone={live ? 'healthy' : 'neutral'}
        >
          <span
            aria-hidden="true"
            className="inline-block w-[.5rem] h-[.5rem] mr-[.35rem] bg-(--plot) light:bg-(--plot-ink)"
          />
          {live
            ? 'Live'
            : refreshFailed
              ? 'Refresh failed'
              : 'No recent report'}
        </span>
      </header>
      {snapshot.specs && specsLine(snapshot.specs) && (
        <p className="m-0 text-muted text-[.68rem] [overflow-wrap:anywhere]">
          {specsLine(snapshot.specs)}
        </p>
      )}
      {metrics.map((metric) => (
        <MetricRow
          key={metric}
          metric={metric}
          snapshot={snapshot}
          slots={slots}
          stamp={stamp}
          live={live}
        />
      ))}
      <footer className="flex justify-between gap-3 text-muted text-[.68rem]">
        <span>{range === '7d' ? 'Last 7 days' : 'Last ' + range}</span>
        {linkOut ? (
          <a
            className="text-muted hover:text-text"
            href={publicOrigin}
            target="_blank"
            rel="noopener noreferrer"
          >
            Monitored by {brandName}
          </a>
        ) : (
          <span>Monitored by {brandName}</span>
        )}
      </footer>
    </article>
  );
}

function MetricRow({
  metric,
  snapshot,
  slots,
  stamp,
  live,
}: {
  metric: WidgetMetric;
  snapshot: WidgetSnapshot;
  slots: number[];
  stamp(time: number): string;
  live: boolean;
}) {
  const name = widgetMetricNames[metric];
  const network = metric === 'network';
  const latest =
    live && snapshot.current ? metricValues(snapshot.current, metric) : [];
  const points = useMemo((): ChartPoint[] => {
    const rows = new Map(snapshot.history.items.map((i) => [i.time, i]));
    const total = (values: (number | null)[]) =>
      values.some((v) => v !== null)
        ? values.reduce<number>((sum, v) => sum + (v ?? 0), 0)
        : null;
    const peak = Math.max(
      1,
      ...snapshot.history.items.map((i) => total(metricValues(i, metric)) ?? 0),
    );
    return slots.map((time) => {
      const row = rows.get(time);
      const values = row ? metricValues(row, metric) : [];
      const value = total(values);
      return {
        key: time,
        stamp: stamp(time),
        tone: value === null || network ? 'neutral' : usageTone(value),
        level:
          value === null ? null : (network ? value / peak : value / 100) * 10,
        rows:
          value === null
            ? [[name, 'No reading']]
            : network
              ? [
                  ['In', traffic(values[0] ?? 0)],
                  ['Out', traffic(values[1] ?? 0)],
                ]
              : [[name, percent(value)]],
      };
    });
  }, [snapshot.history.items, slots, stamp, metric, name, network]);
  const value = latest[0] ?? null;
  return (
    <section className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-[.3rem] items-baseline">
      <h3 className="m-0 text-[.72rem] font-[550] text-muted">{name}</h3>
      <strong
        className="tabular-nums font-bold text-right"
        data-tone={value === null || network ? 'neutral' : usageTone(value)}
      >
        {network
          ? latest.some((v) => v !== null)
            ? '↓ ' + traffic(latest[0] ?? 0) + ' · ↑ ' + traffic(latest[1] ?? 0)
            : blank
          : value === null
            ? blank
            : percent(value)}
      </strong>
      <Chart
        points={points}
        label={name + ' · ' + snapshot.range}
        className="col-span-2 h-[2.4rem]"
        line
      />
    </section>
  );
}
