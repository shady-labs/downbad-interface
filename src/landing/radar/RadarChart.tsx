import { memo } from 'react';
import type { RadarItem } from '../../shared/contracts.ts';
import { Chart, Ranges } from '../../components/Chart.tsx';
import type { ChartPoint as Point } from '../../shared/contracts.ts';
import { chartTime } from '../../shared/time.ts';
import {
  historyPoints,
  ms,
  percent,
  period,
  ranges,
  resolution,
  sameHistory,
} from './radarHistory.ts';

export type Selection = { days: number; setDays: (days: number) => void };

export function RangePicker({ days, setDays }: Selection) {
  return (
    <Ranges
      options={[0, ...ranges].map((d) => [d, period(d)] as const)}
      value={days}
      onChange={setDays}
    />
  );
}

export const History = memo(function History({
  item,
  days,
}: {
  item: RadarItem;
  days: number;
}) {
  return <Series item={item} days={days} time={chartTime()} />;
});

type SeriesProps = {
  item: RadarItem;
  days: number;
  time: ReturnType<typeof chartTime>;
};
const Series = memo(
  function Series({ item, days, time: { stamp } }: SeriesProps) {
    const points = historyPoints(item, days);
    const peak = Math.max(1, ...points.map((p) => p.value?.latency ?? 0));
    const columns = points.map(({ start, end, value: v }, slot): Point => ({
      key: days ? 'bin' + slot : (start ?? 'gap' + slot),
      tone: !v
        ? 'neutral'
        : v.state === 'operational'
          ? 'healthy'
          : v.state === 'down'
            ? 'down'
            : 'degraded',
      level: v ? Math.max(1, ((v.latency ?? 0) * 10) / peak) : 0,
      stamp: start === undefined ? '' : stamp(start, end),
      rows: !v
        ? [['History', 'No checks']]
        : days
          ? [
              ['Avg latency', ms(v.latency)],
              ['Uptime', percent(v.passing, v.total)],
              ['Checks', v.total],
              ['Worst state', v.state],
            ]
          : [
              ['Response', ms(v.latency)],
              ['Status', v.state],
            ],
    }));
    return (
      <Chart
        points={columns}
        label={item.name + ' · ' + resolution(days)}
        className="radar-chart"
      />
    );
  },
  (a, b) =>
    a.days === b.days &&
    a.time.key === b.time.key &&
    sameHistory(a.item, b.item, a.days),
);
