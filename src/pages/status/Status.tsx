import {
  affectedService,
  serviceIncident,
  summary,
} from '../../shared/statusSummary.ts';
import { useCallback, useEffect, useState } from 'react';
import { History } from '../../components/StatusHistory.tsx';
import { Ranges } from '../../components/Chart.tsx';
import { useResource } from '../../shared/useResource.ts';
import { HttpError, makeRequest } from '../../shared/http.ts';
import type { StatusSnapshot, Incident } from '../../shared/contracts.ts';
import { stateNames } from '../../shared/statusSummary.ts';

const dayMs = 86400000;
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const request = makeRequest();

function Timestamp({ time }: { time: number }) {
  const iso = new Date(time).toISOString();
  return (
    <time dateTime={iso}>
      {dateLabel.format(time)}, {iso.slice(0, 4)} · {iso.slice(11, 16)} UTC
    </time>
  );
}

function Notice({ item, affected }: { item: Incident; affected?: string }) {
  const updates = [...item.updates].sort((a, b) => b.time - a.time);
  const id = item.id && 'incident-' + encodeURIComponent(item.id);
  const resolved = item.state === 'resolved';
  const timeline = (list: typeof updates) => (
    <ol>
      {list.map((update, index) => (
        <li key={index}>
          <div className="update">
            <strong>{stateNames[update.state] ?? update.state}</strong>
            <Timestamp time={update.time} />
          </div>
          <p>{update.message}</p>
        </li>
      ))}
    </ol>
  );
  return (
    <article className="incident" id={id}>
      <div className="row">
        <h3>{id ? <a href={'#' + id}>{item.title}</a> : item.title}</h3>
        <span className={'pill ' + item.state}>
          {stateNames[item.state] ?? item.state}
        </span>
      </div>
      <div className="meta">
        {affected && <span>{'Affected service · ' + affected}</span>}
        {item.opened != null && (
          <span>
            Opened <Timestamp time={item.opened} />
          </span>
        )}
      </div>
      {updates.length > 0 &&
        (resolved ? (
          <details>
            <summary>
              {updates.length} {updates.length === 1 ? 'update' : 'updates'}
            </summary>
            {timeline(updates)}
          </details>
        ) : (
          <>
            {timeline(updates.slice(0, 1))}
            {updates.length > 1 && (
              <details>
                <summary>Earlier updates</summary>
                {timeline(updates.slice(1))}
              </details>
            )}
          </>
        ))}
    </article>
  );
}

export function Status({
  page: initial,
  slug,
}: {
  page: StatusSnapshot;
  slug: string;
}) {
  const [days, setDays] = useState(90);
  const load = useCallback(
    (signal: AbortSignal) =>
      request<StatusSnapshot>(
        '/status/' + encodeURIComponent(slug) + '/data?history=1',
        'GET',
        undefined,
        AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      ).catch((error) => {
        if (error instanceof HttpError && error.status === 404) return null;
        throw error;
      }),
    [slug],
  );
  const { data, error, updatedAt, hasSnapshot } = useResource(load, 0, 30000);
  const snapshot = data ?? initial;
  const tick = updatedAt || Date.parse(snapshot.updatedAt);
  const page = {
    ...snapshot,
    components: snapshot.components.map((item) => {
      if (
        item.source === 'manual' ||
        item.state === 'down' ||
        item.state === 'paused'
      )
        return item;
      const stale =
        item.freshness === 'stale' ||
        (item.checkedAt &&
          item.intervalSeconds &&
          tick - item.checkedAt > (item.intervalSeconds + 90) * 1000);
      return stale ? { ...item, state: 'stale', freshness: 'stale' } : item;
    }),
  };
  useEffect(() => {
    document.documentElement.dataset.theme = page.theme;
    document.title = page.title + ' · Service status';
  }, [page.theme, page.title]);
  if (hasSnapshot && data === null)
    return (
      <main>
        <h1>Page unavailable</h1>
      </main>
    );
  const timestamp = Date.parse(page.updatedAt);
  const today = Math.floor(timestamp / dayMs);
  const services = page.components.filter((item) => !item.external);
  const external = page.components.filter((item) => item.external);
  const isExternal = (item: Incident) =>
    external.some((ref) => ref.id === affectedService(item));
  const incidents = page.incidents.filter((item) => !isExternal(item));
  const [tone, headline] = summary({ components: services, incidents });
  const names = new Map(page.components.map((item) => [item.id, item.name]));
  const active = page.incidents.filter((item) => item.state !== 'resolved');
  const past = page.incidents.filter((item) => item.state === 'resolved');
  const reported = active.filter((item) => !isExternal(item));
  const posted = reported.length;
  const healthy = services.filter(
    (item) => item.state === 'operational',
  ).length;
  const notice = (item: Incident, index: number) => (
    <Notice
      key={item.id ?? index}
      item={item}
      affected={names.get(affectedService(item) ?? '') ?? 'Page-wide'}
    />
  );
  const service = (item: StatusSnapshot['components'][number]) => (
    // Off-screen services skip layout and paint until scrolled near, so a page
    // with many services switches ranges and scrolls without long frames.
    <li
      className="component [content-visibility:auto] [contain-intrinsic-size:auto_10rem]"
      key={item.id}
    >
      <div className="row">
        <strong>{item.name}</strong>
        <span className={'pill ' + item.state}>
          {item.state === 'down'
            ? 'Unavailable'
            : (stateNames[item.state] ?? item.state)}
        </span>
      </div>
      {serviceIncident(item, active) && (
        <p>
          Reported incident · {serviceIncident(item, active)?.title}.{' '}
          {item.source === 'manual'
            ? 'The badge shows the last manual status.'
            : 'The badge shows the measured check result.'}
        </p>
      )}
      {item.state === 'degraded' && !serviceIncident(item, active) && (
        <p>
          {item.source === 'manual'
            ? 'Manually marked degraded.'
            : 'Performance degraded. The reason is unavailable.'}
        </p>
      )}
      {item.source !== 'manual' && item.checkedAt && (
        <small>
          Last check · <Timestamp time={item.checkedAt} />
          {item.freshness === 'stale' ? ' · Overdue' : ''}
        </small>
      )}
      {item.source !== 'manual' && (
        <History item={item} today={today} days={days} />
      )}
    </li>
  );
  return (
    <main>
      <header>
        <div className="row eyebrow">
          <span>Service status</span>
          <div>
            {error ? 'Last snapshot' : data ? 'Page refreshed' : 'Snapshot'}{' '}
            <Timestamp time={timestamp} />
          </div>
        </div>
        <h1 className="page-heading">{page.title}</h1>
        {page.description && <p>{page.description}</p>}
      </header>
      {error && (
        <p role="alert" className="snapshot-warning">
          Couldn’t refresh. Showing the last known status while we retry.
        </p>
      )}
      <div className={'summary ' + (error ? 'snapshot' : tone)}>
        <svg aria-hidden="true" viewBox="0 0 32 32" width="32" height="32">
          <path
            d="M0 17H8L12 5L18 27L23 13L26 17H32"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
        </svg>
        <div>
          <strong>
            {error && 'Last known · '}
            {headline}
          </strong>
          <div className="counts">
            {services.length > 0 && !posted && (
              <span>
                {healthy} of {services.length} operational
              </span>
            )}
            <span>
              {posted
                ? posted +
                  ' active ' +
                  (posted === 1 ? 'incident' : 'incidents')
                : 'No active incident posted'}
            </span>
          </div>
        </div>
      </div>
      {posted > 0 && (
        <section>
          <h2 className="card-title">Active incidents</h2>
          {reported.map(notice)}
        </section>
      )}
      <section>
        <h2 className="card-title row">
          Services
          {page.components.some((item) => item.source !== 'manual') && (
            <small>{days === 1 ? '24 hours' : days + ' days'} · UTC</small>
          )}
        </h2>
        {page.components.some((i) => i.source !== 'manual') && (
          <Ranges
            options={[
              [1, '24h'],
              [7, '7d'],
              [30, '30d'],
              [90, '90d'],
            ]}
            value={days}
            onChange={setDays}
          />
        )}
        {services.length ? (
          <ul>{services.map(service)}</ul>
        ) : (
          <p>No services published.</p>
        )}
      </section>
      {!!external.length && (
        <section>
          <h2 className="card-title">External references</h2>
          <p>
            Tracked separately from pninefive availability.{' '}
            <a href="/radar">View radar →</a>
          </p>
          <ul>{external.map(service)}</ul>
          {active.filter(isExternal).map(notice)}
        </section>
      )}
      <section>
        <h2 className="card-title">Incident history</h2>
        {past.length ? past.map(notice) : <p>No resolved incidents to show.</p>}
      </section>
      <footer>
        <span className="signature">Powered by pninefive</span>
        <a href={'/status/' + encodeURIComponent(slug) + '/data'}>
          Status API ↗
        </a>
      </footer>
    </main>
  );
}
