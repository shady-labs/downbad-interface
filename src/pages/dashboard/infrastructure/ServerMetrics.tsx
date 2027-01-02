import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { DataTable } from '../../../components/DataTable.tsx';
import { coverageLabel, reportHealth, reportHelp } from './reportHealth.ts';
import { usageTone } from '../../../ui/BlockGraph.tsx';
import { Chart, Ranges } from '../../../components/Chart.tsx';
import type { ChartPoint as Point } from '../../../shared/contracts.ts';
import { chartTime } from '../../../shared/time.ts';
import { usePreferences } from '../../../shared/preferences.ts';
import { useResource } from '../../../shared/useResource.ts';
import { InterfaceReadings, ServicePanel } from './InterfaceReadings.tsx';
import { systems } from './installation.ts';
import { useCallback, useState } from 'react';
import type { ServerSample, MetricHistory } from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import { Card } from '../../../ui/shadcn/card.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

const ratio = (used: number, total: number) =>
  total > 0 && Number.isFinite(used) ? (100 * used) / total : NaN;
const bytes = (n: number) =>
  !Number.isFinite(n)
    ? 'Unknown'
    : new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'gigabyte',
        maximumFractionDigits: 1,
      }).format(n / 1e9);
// 1, 2 or 5 × 10ⁿ kB/s at or above the peak, never below 1 kB/s.
export function rateCeiling(peak: number) {
  if (!(peak > 1)) return 1;
  const power = 10 ** Math.floor(Math.log10(peak));
  const step = [1, 2, 5, 10].find((m) => m * power >= peak) ?? 10;
  return step * power;
}
const rate = (n: number) => (Number.isFinite(n) && n >= 0 ? n / 1000 : NaN);
const values = (s: ServerSample) => [
  s.cpu,
  ratio(s.memoryUsed, s.memory),
  ratio(s.diskUsed, s.disk),
  rate(s.rx),
  rate(s.tx),
];
const periods: Record<string, [number, number]> = {
  '1m': [30, 2],
  '5m': [30, 10],
  '10m': [30, 20],
  '15m': [30, 30],
  '1h': [120, 30],
  '6h': [600, 36],
  '24h': [3600, 24],
  '7d': [21600, 28],
  '30d': [86400, 30],
  '90d': [86400, 90],
};
const options = ['Live', ...Object.keys(periods)].map((s) => [s, s] as const);

function localHistory(history: ServerSample[], span: string): MetricHistory {
  const period = periods[span];
  if (!period) throw new Error('Unknown history range ' + span + '.');
  const [seconds, slots] = period;
  const width = seconds * 1000;
  const until = (Math.floor(Date.now() / width) + 1) * width;
  const items: MetricHistory['items'] = [];
  for (const s of history) {
    const t = Math.floor(s.time / width) * width;
    if (t < until - slots * width || t >= until) continue;
    const row = items.find((i) => i.time === t);
    const nums = values(s);
    if (!row) items.push({ time: t, count: 1, sums: nums, peaks: [...nums] });
    else {
      row.count++;
      nums.forEach((n, i) => {
        row.sums[i] = (row.sums[i] ?? 0) + n;
        row.peaks[i] = Math.max(row.peaks[i] ?? n, n);
      });
    }
  }
  return { until, width, slots, items };
}

// CPU, memory and disk as percentages of the latest report.
export const latestUsage = (sample: ServerSample) => values(sample).slice(0, 3);

export function ServerMetrics({
  sample,
  history,
  live,
  api,
  server,
}: {
  sample: ServerSample;
  history: ServerSample[];
  live: boolean;
  api?: Request;
  server?: string;
}) {
  const mode = usePreferences((s) => s.graphStyle);
  const setMode = usePreferences((s) => s.setGraphStyle);
  const [span, setSpan] = useState('Live');
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!api || span === 'Live') return null;
      const result = await api<MetricHistory>(
        '/servers/' + server + '/history?range=' + span,
        'GET',
        undefined,
        signal,
      );
      return { result, span, server };
    },
    [api, server, span],
  );
  const { data, error } = useResource(
    load,
    0,
    api && span !== 'Live' ? 30000 : undefined,
  );
  const grouped =
    span === 'Live'
      ? null
      : api
        ? data?.server === server && data?.span === span
          ? data.result
          : null
        : localHistory(history, span);
  const items =
    span === 'Live'
      ? history.slice(-24).map((s) => ({
          time: s.time,
          count: 1,
          sums: values(s),
          peaks: values(s),
        }))
      : (grouped?.items ?? []);
  const slots = grouped
    ? Array.from(
        { length: grouped.slots },
        (_, i) => grouped.until - (grouped.slots - i) * grouped.width,
      )
    : items.map((i) => i.time);
  const { stamp } = chartTime(
    undefined,
    undefined,
    !grouped || grouped.width < 60000 ? 'second' : 'minute',
  );
  const current = values(sample);
  const services = sample.services;
  const docker = services ? reportHealth(services, 'docker', live) : 'unknown';
  const checks = services ? reportHealth(services, 'checks', live) : 'unknown';
  const showDocker =
    services && (services.docker !== 'off' || services.containers.length > 0);
  const showChecks =
    services &&
    (services.checks.length > 0 ||
      services.checksComplete === false ||
      services.config === 'invalid' ||
      (services.checksIssue && services.checksIssue !== 'none'));
  const failed = services?.checks.filter((c) => !c.up) ?? [];
  const uptime = Math.floor(sample.uptime / 3600);
  const details = [
    'Processor utilization',
    bytes(sample.memoryUsed) + ' of ' + bytes(sample.memory),
    bytes(sample.diskUsed) + ' of ' + bytes(sample.disk),
    'Received per second',
    'Sent per second',
  ];
  const waiting = api && span !== 'Live' && !grouped;
  return (
    <>
      <div className="flex flex-wrap justify-between gap-[.7rem] mt-5 [&_h3]:text-[.875rem]">
        <div>
          <h3>Telemetry</h3>
          <p className="hint">
            {systems[sample.os ?? 'linux'].label} {sample.kernel} ·{' '}
            {sample.arch} · Up {uptime}h {Math.floor(sample.uptime / 60) % 60}m
          </p>
        </div>
        <ToggleGroup
          type="single"
          aria-label="Graph style"
          value={mode}
          onValueChange={(value) => {
            if (value === 'blocks' || value === 'line') setMode(value);
          }}
        >
          <ToggleGroupItem value="blocks">Blocks</ToggleGroupItem>
          <ToggleGroupItem value="line">Line</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="telemetry-window flex items-center flex-wrap gap-[.5rem_.85rem] mt-3 mb-4">
        <Ranges options={options} value={span} onChange={setSpan} />
        <small className="hint">
          {live ? 'Latest on the right' : 'Stale · last report shown'} ·{' '}
          {span === 'Live'
            ? 'Last 24 reports'
            : 'Averages colored by peak usage'}
        </small>
      </div>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            History refresh failed. Retrying in 30 seconds.
          </AlertDescription>
        </Alert>
      )}
      {waiting ? (
        !error && <Loading inline label="Loading history…" />
      ) : (
        // Usage on one row of three, traffic on a row of two: every row is
        // filled, so no tile is left hanging at half width.
        <div className="grid grid-cols-6 gap-3 my-3 below-600px:grid-cols-1">
          {['CPU', 'Memory', 'Disk', 'Network in', 'Network out'].map(
            (title, k) => {
              const format = (n: number) =>
                k < 3
                  ? Math.round(n * 10) / 10 + '%'
                  : Math.round(n * 10) / 10 + ' kB/s';
              const tone = (n: number) => (k < 3 ? usageTone(n) : 'neutral');
              // Keep gaps for missing measurements. An actual zero is a valid reading.
              const metric = (list: number[]) => list[k] ?? NaN;
              const readings = items.filter(
                (row) =>
                  row.count > 0 &&
                  Number.isFinite(metric(row.sums)) &&
                  Number.isFinite(metric(row.peaks)),
              );
              const count = readings.reduce((a, b) => a + b.count, 0);
              const latest = metric(current);
              // Percentages use 0–100; rates use a rounded ceiling above the
              // window's peak so a steady rate fills part of the chart.
              const max =
                k < 3
                  ? 100
                  : rateCeiling(
                      Math.max(
                        0,
                        ...readings.map((i) => metric(i.peaks)),
                        Number.isFinite(latest) ? latest : 0,
                      ),
                    );
              const points = slots.map((t): Point => {
                const row = readings.find((i) => i.time === t);
                const value = row ? metric(row.sums) / row.count : 0;
                return {
                  key: t,
                  stamp: stamp(t, grouped ? t + grouped.width : undefined),
                  tone: row ? tone(metric(row.peaks)) : 'neutral',
                  level: row ? (value / max) * 10 : null,
                  rows: !row
                    ? [[title, 'No samples']]
                    : grouped
                      ? [
                          ['Average', format(value)],
                          ['Peak', format(metric(row.peaks))],
                          ['Reports', row.count],
                        ]
                      : [[title, format(value)]],
                };
              });
              const average =
                readings.reduce((n, row) => n + metric(row.sums), 0) / count;
              return (
                <Card
                  className={
                    'metric-tile block ' +
                    (k < 3 ? 'col-span-2' : 'col-span-3') +
                    ' below-600px:col-span-1'
                  }
                  key={title}
                >
                  <header>
                    <h3>{title}</h3>
                    <strong
                      data-tone={
                        Number.isFinite(latest) ? tone(latest) : 'neutral'
                      }
                    >
                      {span !== 'Live' && <small>Latest </small>}
                      {Number.isFinite(latest) ? format(latest) : 'Unavailable'}
                    </strong>
                  </header>
                  <p className="hint">{details[k]}</p>
                  <Chart
                    key={span}
                    points={points}
                    label={title + ' · ' + span}
                    className="metric-plot"
                    animate={live && !grouped}
                    line={mode === 'line'}
                  />
                  <footer>
                    <span>
                      {count} {count === 1 ? 'sample' : 'samples'}
                      {k >= 3 && ' · Scale 0–' + format(max)}
                    </span>
                    <span>
                      {count
                        ? 'Avg ' +
                          format(average) +
                          ' · Peak ' +
                          format(
                            Math.max(...readings.map((i) => metric(i.peaks))),
                          )
                        : 'No reports'}
                    </span>
                  </footer>
                </Card>
              );
            },
          )}
        </div>
      )}
      <Collapsible>
        <DisclosureTrigger className="w-full justify-start">
          Color key
        </DisclosureTrigger>
        <CollapsibleContent>
          <p>
            These visual thresholds are independent of the alert rules you
            configure.
          </p>
          <div className="metric-key" aria-label="Graph colors">
            <span data-tone="healthy">Normal &lt;70%</span>
            <span data-tone="degraded">Warning 70–89.9%</span>
            <span data-tone="down">Critical ≥90%</span>
            <span data-tone="neutral">Traffic only · capacity unknown</span>
          </div>
        </CollapsibleContent>
      </Collapsible>
      <InterfaceReadings
        key={'interfaces-' + server}
        sample={sample}
        live={live}
      />
      {services && (showDocker || showChecks) ? (
        <div key={server}>
          {showDocker && (
            <ServicePanel
              summary={
                <>
                  <strong>Docker</strong>
                  <span>
                    {coverageLabel(
                      docker,
                      services.containers.length,
                      'container',
                    )}
                  </span>
                </>
              }
            >
              <div className="grid gap-3 p-3">
                {docker !== 'complete' && (
                  <p>
                    {reportHelp(docker, 'docker', sample, live)} Missing
                    container results don’t confirm recovery.{' '}
                    <a className="link-inline" href="/docs#private">
                      Docker setup
                    </a>
                  </p>
                )}
                {!!services.dockerLimit && (
                  <p>Container limit · {services.dockerLimit}</p>
                )}
                <p>
                  {services.dockerObservedAt
                    ? 'Observed ' + time(services.dockerObservedAt)
                    : 'Observation time unknown'}
                </p>
                {services.containers.length === 0 && docker === 'complete' ? (
                  <p>No containers found.</p>
                ) : (
                  <DataTable
                    title={
                      docker === 'complete'
                        ? 'Docker containers'
                        : 'Last reported containers'
                    }
                    columns={['Container', 'State', 'Health']}
                    rows={services.containers.map((item) => ({
                      id: item.name,
                      cells: [item.name, item.state, item.health],
                    }))}
                  />
                )}
              </div>
            </ServicePanel>
          )}
          {showChecks && (
            <ServicePanel
              summary={
                <>
                  <strong>Private checks</strong>
                  <span>
                    {coverageLabel(checks, services.checks.length, 'check')}
                  </span>
                  {failed.length > 0 && (
                    <span className="p-4 bg-(--console-purple-panel) [overflow-wrap:anywhere]">
                      {checks === 'complete'
                        ? 'Failing'
                        : 'Last reported failures'}{' '}
                      · {failed.map((c) => c.name).join(', ')}
                    </span>
                  )}
                </>
              }
            >
              <div className="grid gap-3 p-3">
                {(checks !== 'complete' || failed.length > 0) && (
                  <p>
                    {reportHelp(checks, 'checks', sample, live)}
                    {checks !== 'complete' &&
                      ' Missing check results don’t confirm recovery.'}
                  </p>
                )}
                <p>
                  The agent tests these endpoints from its own network. A
                  passing local check does not confirm public uptime.{' '}
                  <a className="link-inline" href="/docs#private">
                    Setup help
                  </a>
                </p>
                <p>
                  {services.checksObservedAt
                    ? 'Observed ' + time(services.checksObservedAt)
                    : 'Observation time unknown'}
                </p>
                <DataTable
                  title={
                    checks === 'complete'
                      ? 'Private checks'
                      : 'Last reported checks'
                  }
                  columns={['Check', 'Protocol', 'Result', 'Latency']}
                  rows={services.checks.map((item) => ({
                    id: item.name,
                    cells: [
                      item.name,
                      item.type.toUpperCase(),
                      <StatusBadge
                        state={
                          checks === 'complete'
                            ? item.up
                              ? 'operational'
                              : 'down'
                            : 'stale'
                        }
                      />,
                      item.latency + ' ms',
                    ],
                  }))}
                />
              </div>
            </ServicePanel>
          )}
        </div>
      ) : (
        <p>
          <a className="link-inline" href="/docs#private">
            Agent setup for Docker and private checks
          </a>
        </p>
      )}
    </>
  );
}
