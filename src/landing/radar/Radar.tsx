import { useEffect, useState } from 'react';
import { History, RangePicker, type Selection } from './RadarChart.tsx';
import {
  ms,
  percent,
  period,
  ranges,
  resolution,
  slots,
  validBuckets,
} from './radarHistory.ts';
import { refreshSeconds, stateOf, timing } from './radarTime.ts';
import { Loading } from '../../ui/feedback.tsx';

import type { RadarFeed, RadarItem } from '../../shared/contracts.ts';
import { useResource } from '../../shared/useResource.ts';
import { makeRequest } from '../../shared/http.ts';

const request = makeRequest();
const regionNames = { iad1: 'US East', bom1: 'Mumbai', sin1: 'Singapore' };
function locationLabel(item: RadarItem) {
  return item.region && Object.hasOwn(regionNames, item.region)
    ? regionNames[item.region]
    : 'Region unavailable';
}
function coverage(since: number, now: number) {
  const minutes = Math.max(0, Math.floor((now - since) / 60000));
  if (minutes < 1) return '<1m';
  if (minutes < 60) return minutes + 'm';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h';
  return Math.floor(minutes / 1440) + 'd';
}
const date = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function valid(item: RadarItem) {
  return (
    item &&
    /^[a-z0-9-]+$/.test(item.slug) &&
    typeof item.name === 'string' &&
    typeof item.state === 'string' &&
    Number.isFinite(item.period) &&
    item.period > 0 &&
    (item.nextDue === undefined || Number.isFinite(item.nextDue)) &&
    (item.checked === null || Number.isFinite(item.checked)) &&
    (item.samples === null ||
      (Array.isArray(item.samples) &&
        item.samples.every(
          (s) =>
            Number.isFinite(s.time) &&
            typeof s.state === 'string' &&
            (s.latency === null || Number.isFinite(s.latency)),
        ))) &&
    (item.windows === null ||
      (Array.isArray(item.windows) &&
        item.windows.every(
          (w) =>
            ranges.includes(w.days) &&
            Number.isFinite(w.since) &&
            w.total > 0 &&
            w.passing >= 0 &&
            w.passing <= w.total &&
            validBuckets(w.days, w.until, w.buckets),
        ))) &&
    (item.incidents === null ||
      (Array.isArray(item.incidents) &&
        item.incidents.every(
          (i) =>
            Number.isFinite(i.opened) &&
            (i.resolved === null || Number.isFinite(i.resolved)),
        )))
  );
}

async function loadRadar(signal: AbortSignal) {
  const data = await request<RadarFeed>(
    '/v1/radar',
    'GET',
    undefined,
    AbortSignal.any([signal, AbortSignal.timeout(9000)]),
  );
  if (!Array.isArray(data?.items) || !data.items.every(valid))
    throw new Error('Invalid radar response');
  // The edge may serve a snapshot a few seconds old, so its server time lags
  // by that much. Correct only a clock that is clearly wrong, not that lag.
  const skew = Number.isFinite(data.serverTime)
    ? Number(data.serverTime) - Date.now()
    : 0;
  return {
    items: data.items,
    offset: Math.abs(skew) > 15_000 ? skew : 0,
  };
}

export function useRadar() {
  const { data, error } = useResource(loadRadar, 0, refreshSeconds * 1000);
  const [days, select] = useState(0);
  useEffect(() => {
    const query = new URLSearchParams(location.search).get('range');
    select(ranges.find((d) => period(d) === query) ?? 0);
  }, []);
  const setDays = (next: number) => {
    select(next);
    const url = new URL(location.href);
    if (next) url.searchParams.set('range', period(next));
    else url.searchParams.delete('range');
    history.replaceState(history.state, '', url);
  };
  return {
    days,
    setDays,
    items: data?.items,
    offset: data?.offset ?? 0,
    error,
  };
}
type Feed = ReturnType<typeof useRadar>;
function radarHref(days: number, slug?: string) {
  if (slug === 'down-bad') slug = 'pninefive';
  return (
    '/radar' + (slug ? '/' + slug : '') + (days ? '?range=' + period(days) : '')
  );
}

// Update clocks locally, independently of the shared network request.
function useNow(offset: number) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const tick = () => setTime(Date.now());
    let timer: number | undefined;
    function resume() {
      window.clearInterval(timer);
      if (!document.hidden) {
        tick();
        timer = window.setInterval(tick, 1000);
      }
    }
    resume();
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);
  return time + offset;
}

function uptime(item: RadarItem, days: number) {
  const window = item.windows?.find((w) => w.days === (days || 1));
  if (!window) return '';
  return percent(window.passing, window.total);
}

function intervalCoverage(item: RadarItem, days: number) {
  if (!days) return '';
  const count =
    item.windows?.find((w) => w.days === days)?.buckets?.length ?? 0;
  return ' · ' + count + '/' + slots(days) + ' intervals with data';
}

export function RadarHero({ feed }: { feed: Feed }) {
  const now = useNow(feed.offset);

  const item = feed.items?.find((row) => row.slug === 'down-bad');
  const state = item ? stateOf(item, now) : 'pending';
  const label = feed.error
    ? item
      ? 'Last snapshot'
      : 'Offline'
    : !feed.items
      ? 'Connecting'
      : !item
        ? 'Unavailable'
        : state === 'stale'
          ? 'Stale'
          : state === 'pending'
            ? 'Pending'
            : 'Live';
  const samples = item?.samples ?? [];
  const { days } = feed;
  const windowStats = item?.windows?.find((w) => w.days === (days || 1));
  const visible = days
    ? (item?.windows?.find((w) => w.days === days)?.buckets ?? [])
    : samples;
  const times = visible
    .flatMap((s) => (s.latency == null ? [] : [s.latency]))
    .sort((a, b) => a - b);
  const statCell =
    'py-4 px-2 text-center text-[.74rem] text-muted below-40rem:py-3 below-40rem:px-[.15rem] below-40rem:text-[.65rem]';
  const statValue = 'block text-[1rem] text-text below-40rem:text-[.82rem]';
  const readoutNote =
    'inline-block ml-[.4rem] text-muted below-40rem:block below-40rem:m-0';
  return (
    <section
      className="showcase relative isolate"
      aria-label="Live gateway monitor"
    >
      <div className="stage relative [border:1px_solid_var(--line-strong)] rounded-(--radius-panel) bg-panel [box-shadow:var(--glass-shadow)] tabular-nums">
        <div className="flex items-center justify-between gap-2 py-[.82rem] px-[1.3rem] [border-bottom:1px_solid_var(--line)] text-[.78rem] text-muted below-40rem:px-[.8rem] below-40rem:text-[.69rem]">
          <span className="text-text" data-live={label === 'Live'}>
            <i className="mr-[.4rem] bg-(--graph)" />
            {label} / HTTPS
          </span>
          <a href={radarHref(days)}>Full radar ↗</a>
        </div>
        <div className="flex items-center justify-between gap-[.6rem] pt-[1.22rem] px-[1.35rem] pb-2 text-[.88rem] below-40rem:px-[.8rem] below-40rem:text-[.69rem]">
          <div>
            pninefive gateway{' '}
            {item && (
              <small
                className={readoutNote + ' data-[state=down]:text-red'}
                data-state={state}
              >
                {state} · {locationLabel(item)}
              </small>
            )}
          </div>
          <strong
            id="latency"
            className="text-[1.3rem] tracking-[-.05em] whitespace-nowrap below-40rem:text-[1rem]"
          >
            {days > 0 && <small className={readoutNote}>Latest </small>}
            {ms(samples.at(-1)?.latency)}
          </strong>
        </div>
        <div className="graph grid place-items-center [grid-template:minmax(0,1fr)/minmax(0,1fr)] h-28 mx-[1.35rem] my-0 text-muted below-40rem:h-20 below-40rem:mx-[.8rem]">
          {item ? (
            <History key={days} item={item} days={days} />
          ) : label === 'Connecting' ? (
            <Loading inline label="Loading live checks…" />
          ) : (
            <span>Gateway data unavailable</span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-[.3rem] mt-[.42rem] mx-[1.35rem] mb-4 text-[.68rem] text-muted below-40rem:mx-[.8rem] below-40rem:text-[.65rem]">
          <span>
            {resolution(days)}
            {item && intervalCoverage(item, days)}
          </span>
          <span>{item && timing(item, now)}</span>
        </div>
        <RangePicker {...feed} />
        <div className="grid grid-cols-[repeat(3,1fr)] [border-top:1px_solid_var(--line)] bg-surface">
          <div className={statCell}>
            {period(days || 1)} uptime
            <strong className={statValue}>
              {item && uptime(item, days || 1)}
            </strong>
          </div>
          <div className={statCell + ' [border-left:1px_solid_var(--line)]'}>
            {days ? 'Low avg' : 'Fastest'}
            <strong className={statValue}>{ms(times[0])}</strong>
          </div>
          <div className={statCell + ' [border-left:1px_solid_var(--line)]'}>
            {days ? 'High avg' : 'Slowest'}
            <strong className={statValue}>{ms(times.at(-1))}</strong>
          </div>
        </div>
        {windowStats && item && (
          <small className="block my-[.65rem] mx-[1.35rem] text-muted below-40rem:mx-[.8rem]">
            {period(days || 1)} uptime based on {windowStats.total} checks ·{' '}
            {coverage(
              windowStats.since,
              windowStats.observed ?? item.checked ?? windowStats.since,
            )}{' '}
            observed
          </small>
        )}
        <div className="flex flex-wrap items-center justify-between gap-[.3rem] [border-top:1px_solid_var(--line)] py-[.85rem] px-[1.35rem] text-[.8rem] below-40rem:px-[.8rem] below-40rem:text-[.69rem] [&_a:hover]:underline [&_a:hover]:underline-offset-[.3em]">
          <a href={radarHref(days, 'down-bad')}>Check history ↗</a>
          <a href="/demo?outage=1">Simulate outage in demo ↗</a>
        </div>
      </div>
    </section>
  );
}

const radarTitle =
  'mt-[1.1rem] mx-0 mb-6 text-[length:clamp(2.4rem,5.5vw,4.8rem)] below-44rem:text-[8vw]';

function Detail({
  item,
  now,
  days,
  setDays,
}: { item: RadarItem; now: number } & Selection) {
  const samples = item.samples ?? [];
  const latest = samples.at(-1);
  const selected = days || 1;
  const current = item.windows?.find((w) => w.days === selected);
  const measured =
    item.slug === 'down-bad'
      ? '/'
      : item.slug === 'api'
        ? '/health'
        : item.slug === 'status'
          ? '/status/pilot'
          : undefined;
  return (
    <>
      <a
        className="radar-back inline-flex items-center gap-[.65rem] mb-[.6rem] font-[650]"
        href={radarHref(days)}
      >
        ← all monitors
      </a>
      <h1 className={radarTitle}>
        {item.name}
        <span />
      </h1>
      {measured && (
        <p className="text-sm break-all">
          {measured === item.measuredPath ? (
            <a href={'https://pninefive.xyz' + measured}>
              pninefive.xyz{measured} ↗
            </a>
          ) : (
            'Original pilot host · separate from pninefive.xyz'
          )}
        </p>
      )}
      <div className="radar-detail">
        <div className="radar-bar">
          <strong>
            {stateOf(item, now)} · Latest {ms(latest?.latency)}
          </strong>
          <small>
            {locationLabel(item)} · {timing(item, now)}
          </small>
        </div>
        <RangePicker days={days} setDays={setDays} />
        <History key={days} item={item} days={days} />
        <div className="radar-bar">
          <small>
            {resolution(days)}
            {intervalCoverage(item, days)}
          </small>
          <small>Every {item.period}s</small>
        </div>
      </div>
      <div className="radar-bar">
        <strong>
          {period(selected)} uptime{current && ' · ' + uptime(item, selected)}
        </strong>
        <small>
          {current
            ? current.passing +
              ' / ' +
              current.total +
              ' passing · ' +
              coverage(
                current.since,
                current.observed ?? item.checked ?? current.since,
              ) +
              ' observed'
            : 'No checks'}
        </small>
      </div>
      <details>
        <summary>Compare periods</summary>
        <div className="radar-stats">
          {ranges.map((days) => {
            const w = item.windows?.find((w) => w.days === days);
            return (
              <div key={days}>
                <small>{period(days)} uptime</small>
                <strong>{uptime(item, days)}</strong>
                <small>
                  {w
                    ? w.passing +
                      ' / ' +
                      w.total +
                      ' passing · ' +
                      coverage(w.since, w.observed ?? item.checked ?? w.since) +
                      ' observed'
                    : 'No data'}
                </small>
              </div>
            );
          })}
        </div>
      </details>
      <h3>Outages and recoveries · 90d</h3>
      {item.incidents?.length ? (
        item.incidents.map((i) => (
          <div className="radar-bar" key={i.opened}>
            <span>Down · {date(i.opened)}</span>
            <span>
              {i.resolved ? 'Recovered · ' + date(i.resolved) : 'Ongoing'}
            </span>
          </div>
        ))
      ) : (
        <p>No automatic outages recorded in the available history.</p>
      )}
      <details>
        <summary>Recent checks ({samples.length})</summary>
        {samples
          .slice()
          .reverse()
          .map((s) => (
            <div className="radar-bar" key={s.time}>
              <time>{date(s.time)}</time>
              <span>
                {s.state} · {ms(s.latency)}
              </span>
            </div>
          ))}
      </details>
    </>
  );
}

// One sweep takes this long; each blip pings as the beam crosses it.
const sweepSeconds = 14;
// The beam is drawn pointing 30° above the x axis before it turns.
const sweepStart = -Math.PI / 6;

// The trail fades behind the beam in pixel steps, so it has one edge: the beam.
const trailSlices = Array.from({ length: 10 }, (_, k) => {
  const from = sweepStart - ((10 - k) * Math.PI) / 30;
  const to = from + Math.PI / 30;
  const point = (angle: number) =>
    (88 * Math.cos(angle)).toFixed(2) + ' ' + (88 * Math.sin(angle)).toFixed(2);
  return {
    d: `M0 0L${point(from)}A88 88 0 0 1 ${point(to)}Z`,
    opacity: (0.015 + 0.02 * k).toFixed(3),
  };
});
const beamEnd = { x: 88 * Math.cos(sweepStart), y: 88 * Math.sin(sweepStart) };

interface Blip {
  slug: string;
  label: string;
  /** What floats up when the beam crosses it; blank when there is no reading. */
  reading: string | null;
  x: number;
  y: number;
  delay: number;
  tone: 'healthy' | 'degraded' | 'down' | 'neutral';
}

/** Places each monitor on its own bearing; nearer the centre answered faster. */
function scopeBlips(items: RadarItem[], now: number): Blip[] {
  const latency = (item: RadarItem) => item.samples?.at(-1)?.latency ?? null;
  const timed = items
    .filter((item) => latency(item) !== null)
    .sort((a, b) => (latency(a) ?? 0) - (latency(b) ?? 0));
  return items.map((item, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / items.length;
    const rank = timed.indexOf(item);
    const radius = rank < 0 ? 90 : 20 + (64 * (rank + 1)) / (timed.length + 1);
    const turn =
      (((angle - sweepStart) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const state = stateOf(item, now);
    const reading = latency(item);
    return {
      slug: item.slug,
      label: item.name + ' · ' + (reading === null ? state : ms(reading)),
      reading:
        state === 'down'
          ? 'down'
          : state === 'pending' || state === 'stale' || reading === null
            ? null
            : ms(reading),
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      delay: (turn / (2 * Math.PI)) * sweepSeconds,
      tone:
        state === 'operational'
          ? 'healthy'
          : state === 'down'
            ? 'down'
            : state === 'pending' || state === 'stale'
              ? 'neutral'
              : 'degraded',
    };
  });
}

function Scope({ items, now }: { items: RadarItem[]; now: number }) {
  return (
    <svg
      className="scope mr-[6%] shrink-0 rounded-[50%] bg-panel below-58rem:mr-0"
      viewBox="-105 -105 210 210"
      aria-hidden="true"
    >
      {[22, 44, 66, 88, 98].map((r) => (
        <circle
          key={r}
          r={r}
          fill="none"
          stroke="var(--line-strong)"
          strokeDasharray={r === 98 ? '1 4' : undefined}
        />
      ))}
      <path d="M-100 0H100M0 -100V100" stroke="var(--line-strong)" />
      <g className="sweep">
        {trailSlices.map((slice) => (
          <path
            key={slice.d}
            d={slice.d}
            fill="var(--graph)"
            opacity={slice.opacity}
          />
        ))}
        <path
          d={`M0 0L${beamEnd.x.toFixed(2)} ${beamEnd.y.toFixed(2)}`}
          stroke="var(--graph)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
      {scopeBlips(items, now).map((blip) => (
        <g
          key={blip.slug}
          className="blip"
          data-tone={blip.tone}
          style={{ animationDelay: blip.delay.toFixed(2) + 's' }}
        >
          <title>{blip.label}</title>
          <circle className="blip-ring" cx={blip.x} cy={blip.y} r="3.5" />
          <circle className="blip-dot" cx={blip.x} cy={blip.y} r="3.5" />
          {blip.reading && (
            <text
              className="blip-reading"
              x={blip.x}
              y={blip.y - 8}
              textAnchor="middle"
            >
              {blip.reading}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function Radar({ path, feed }: { path: string; feed: Feed }) {
  const { items, error } = feed;
  const now = useNow(feed.offset);
  const live =
    items?.some((i) => !['pending', 'stale'].includes(stateOf(i, now))) &&
    !error;
  const { days } = feed;
  const slug = path.split('/')[2];
  const selected = items?.find(
    (i) => i.slug === (slug === 'pninefive' ? 'down-bad' : slug),
  );
  const healthy = items?.filter(
    (i) => stateOf(i, now) === 'operational',
  ).length;
  const latest = Math.max(0, ...(items ?? []).map((i) => i.checked ?? 0));
  return (
    <section
      className="wrap radar py-[clamp(2rem,5vw,4.5rem)] px-0 border-b border-line tabular-nums radar-page min-h-svh"
      aria-label="pninefive radar"
    >
      {!slug && (
        <div className="flex items-center justify-between gap-4 mb-[1.8rem] border-b border-line pb-[2.3rem] below-44rem:mb-0 below-44rem:pb-[1.2rem]">
          <div className="min-w-0">
            <h1 className={radarTitle}>
              what’s down
              <br />
              right now?
              <span />
            </h1>
            {items?.length ? (
              <p>
                {live && (
                  <span
                    className="inline-flex items-center gap-[.5rem] me-[.4rem] text-text font-[650]"
                    data-live
                  >
                    <i className="bg-action [box-shadow:0_0_0_1px_var(--line-strong)]" />
                    Live ·
                  </span>
                )}
                {healthy} of {items.length} operational · One region per check ·{' '}
                {latest
                  ? 'Last check ' + new Date(latest).toLocaleTimeString()
                  : 'Pending'}
              </p>
            ) : null}
            <a
              className="radar-back mt-3 inline-flex text-[.8rem] font-[650]"
              href="/community-probes"
            >
              Contribute a probe <span aria-hidden="true">↗</span>
            </a>
          </div>
          <Scope items={items ?? []} now={now} />
        </div>
      )}
      {error && (
        <p role="alert">
          radar unavailable. {items ? 'Showing the last snapshot. ' : ''}
          Retrying in {refreshSeconds} seconds.
        </p>
      )}
      {!items && !error && <Loading inline label="Loading live checks…" />}
      {items &&
        (slug ? (
          selected ? (
            <Detail item={selected} now={now} {...feed} />
          ) : (
            <p>
              Monitor unavailable. <a href={radarHref(days)}>View radar →</a>
            </p>
          )
        ) : !items.length ? (
          <p>No active radar monitors.</p>
        ) : (
          <>
            <div className="radar-bar">
              <strong>
                {resolution(days)}
                {days > 0 && <small> · Blank intervals have no checks</small>}
              </strong>
              <RangePicker {...feed} />
            </div>
            <p>
              Each graph has its own scale. Compare response times in
              milliseconds.
            </p>
            <div className="radar-list">
              <div className="radar-row radar-labels">
                <span>Service</span>
                <span>Response history</span>
                <span>Latest</span>
                <span>{period(days || 1)} uptime</span>
                <span />
              </div>
              {items.map((item) => {
                const status = stateOf(item, now);
                const window = item.windows?.find(
                  (w) => w.days === (days || 1),
                );
                return (
                  <div className="radar-row radar-service" key={item.slug}>
                    <div>
                      <a
                        className="service-link"
                        href={radarHref(days, item.slug)}
                      >
                        <strong>{item.name}</strong>
                      </a>
                      <small data-state={status}>
                        <i />
                        {status}
                      </small>
                    </div>
                    <History key={days} item={item} days={days} />
                    <b>{ms(item.samples?.at(-1)?.latency)}</b>
                    <div>
                      {window && (
                        <>
                          <strong>
                            {uptime(item, days)} · {period(days || 1)}
                          </strong>
                          <small>
                            {window.total +
                              (window.total === 1 ? ' check' : ' checks') +
                              ' · ' +
                              coverage(
                                window.since,
                                window.observed ?? item.checked ?? window.since,
                              ) +
                              ' observed'}
                          </small>
                        </>
                      )}
                    </div>
                    <span>↗</span>
                    <small className="check-clock">
                      {locationLabel(item)} · {timing(item, now)}
                      {intervalCoverage(item, days)}
                    </small>
                  </div>
                );
              })}
            </div>
          </>
        ))}
      {items && (
        <div className="mt-4 text-[.78rem]">
          <p>Refreshes every {refreshSeconds}s</p>
          <details>
            <summary>How to read the chart</summary>
            <p>
              {selected?.windows?.at(-1) &&
                'First available check ' +
                  date(selected.windows.at(-1)!.since) +
                  '. '}
              Hover, tap or use arrow keys to inspect checks. Yellow means
              healthy, purple means degraded and coral marks an outage. Empty
              slots have no checks. Uptime uses observed checks only. Observed
              spans run from the first to the last available check. Each graph
              scales to its own peak.
            </p>
          </details>
        </div>
      )}
    </section>
  );
}
