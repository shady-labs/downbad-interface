import { Chart } from './Chart.tsx';
import type { ChartPoint as Point } from '../shared/contracts.ts';
import type { Service } from '../shared/contracts.ts';

const dayMs = 86400000;
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function percentage(value: number) {
  return value === 100
    ? '100%'
    : value > 99.995
      ? '>99.99%'
      : value.toFixed(2) + '%';
}

/** An interval turns coral once more than a tenth of its checks failed. */
const downBelow = 90;

const utc = (time: number) =>
  new Date(time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

export function History({
  item,
  today,
  days,
}: {
  item: Service;
  today: number;
  days: number;
}) {
  const w = item.windows?.find((entry) => entry.days === days);
  const count = days === 1 ? 24 : days === 7 ? 28 : days;
  const width = (days * dayMs) / count;
  const start = w ? w.until - days * dayMs : (today - days + 1) * dayMs;
  const points = Array.from({ length: count }, (_, slot): Point => {
    const bin = w?.buckets.find((b) => b.slot === slot);
    const legacy = !item.windows && days === 90;
    const value = bin
      ? (100 * bin.passing) / bin.total
      : legacy
        ? item.daily?.[today - 89 + slot]
        : undefined;
    const time = start + slot * width;
    const empty =
      item.monitoringSince == null
        ? 'No checks'
        : time + width <= item.monitoringSince
          ? 'Before monitoring'
          : 'No recorded checks';
    return {
      level:
        value == null
          ? null
          : value === 100
            ? 10
            : Math.max(1, 10 - Math.ceil(10 * Math.sqrt(1 - value / 100))),
      // Coral means most of an interval failed, not that one check did: a
      // day at 99.7% reads as attention, with the failures in its tooltip.
      tone:
        value != null && value < downBelow
          ? 'down'
          : bin?.degraded || (value != null && value < 100)
            ? 'degraded'
            : 'healthy',
      stamp: legacy
        ? dateLabel.format(time) + ' UTC'
        : utc(time) + ' – ' + utc(time + width),
      rows:
        value == null
          ? [['History', empty]]
          : bin
            ? [
                ['Uptime', percentage(value)],
                ['Checks', bin.total],
                ['Failed', bin.total - bin.passing],
                ...(bin.degraded
                  ? [
                      ['Performance', 'Slow responses detected'] as [
                        string,
                        string,
                      ],
                    ]
                  : []),
              ]
            : [['Uptime', percentage(value)]],
    };
  });
  const uptime = w
    ? w.total
      ? (100 * w.passing) / w.total
      : null
    : days === 90
      ? item.uptime
      : null;
  const observed =
    w?.since != null && w.observed != null && w.observed >= w.since
      ? Math.floor((w.observed - w.since) / 60000)
      : undefined;
  const span =
    observed == null
      ? ''
      : observed < 1
        ? '<1m'
        : observed < 60
          ? observed + 'm'
          : (observed >= 1440 ? Math.floor(observed / 1440) + 'd ' : '') +
            Math.floor((observed % 1440) / 60) +
            'h' +
            (observed % 60 ? ' ' + (observed % 60) + 'm' : '');
  const before = points.filter(
    (p) => p.rows[0]?.[1] === 'Before monitoring',
  ).length;
  const missing = points.filter((p) => p.level === null).length - before;
  return (
    <>
      <Chart
        key={days}
        points={points}
        label={item.name + ' uptime'}
        className="history"
      />
      {w && w.total > 0 && (
        <small
          title={span ? utc(w.since!) + ' – ' + utc(w.observed!) : undefined}
        >
          {w.passing} of {w.total} {w.total === 1 ? 'check' : 'checks'} passed
          {w.total === 1
            ? ' · Single reading'
            : span
              ? ' · ' + span + ' history span'
              : ''}
        </small>
      )}
      {item.monitoringSince != null && (
        <small className="block">
          Monitoring started {utc(item.monitoringSince)}
          {before > 0
            ? ' · ' +
              before +
              (before === 1 ? ' interval' : ' intervals') +
              ' before monitoring'
            : ''}
          {missing > 0
            ? ' · ' +
              missing +
              (missing === 1 ? ' interval' : ' intervals') +
              ' without checks'
            : ''}
        </small>
      )}
      <div className="history-scale">
        <span>{dateLabel.format(start)}</span>
        <strong>
          {uptime == null
            ? 'No check history'
            : percentage(uptime) + ' of recorded checks passed'}
        </strong>
        <span>Today</span>
      </div>
    </>
  );
}
