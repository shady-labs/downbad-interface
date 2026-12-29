import { useState } from 'react';
import type {
  GitHubDiscovery,
  GitHubJob,
  GitHubPlan,
  GitHubService,
} from '../../../shared/contracts.ts';
import { Input } from '../../../ui/controls.tsx';
import {
  active,
  domainChoices,
  githubLink,
  milestones,
  monitorHref,
  productionTarget,
  region,
  safeTarget,
  steps,
  temporaryVercel,
} from './model.ts';

const sources = {
  homepage: 'GitHub homepage',
  deployment: 'GitHub deployment',
  package: 'package.json',
};

export function Target({
  project,
  service,
  target,
  enter,
  manual,
  setManual,
  busy,
  review,
}: {
  project: GitHubDiscovery;
  service: GitHubService;
  target: string;
  enter(value: string): void;
  manual: boolean;
  setManual(value: boolean): void;
  busy: boolean;
  review(): void;
}) {
  const choices = domainChoices(project, service.root);
  const selected = choices.find((item) => item.origin === target);
  const [editing, edit] = useState(!!target && !selected);
  if (service.kind === 'worker')
    return (
      <p>
        Worker without HTTP?{' '}
        <a className="link-inline" href="#monitors?new=1&type=heartbeat">
          Use a heartbeat
        </a>{' '}
        or{' '}
        <a className="link-inline" href="#infrastructure">
          monitor the server
        </a>
        .
      </p>
    );
  const proposal = service.kind === 'pr' && project.repo.write;
  const route = manual ? undefined : service.route;
  const resolved = productionTarget(target, route);
  const custom =
    editing ||
    !choices.length ||
    (choices.length === 1 && (manual || !selected));
  const invalid = target.length > 0 && !resolved;
  const message = temporaryVercel(target)
    ? 'Use your permanent production domain here.'
    : safeTarget(target.trim())
      ? 'Use the site address or ' + route + '.'
      : 'Use a public HTTPS URL without credentials, queries or fragments.';
  return (
    <form
      className="card card-body grid grid-cols-[minmax(0,1fr)] gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid && target.trim()) review();
      }}
    >
      <h3>
        {service.root === '.' ? 'Root service' : service.root} ·{' '}
        {service.framework}
      </h3>
      {service.kind === 'existing' && (
        <p>Found {service.route} in the repository. Check that it’s live.</p>
      )}
      {service.kind === 'manual' && (
        <p>Check that this URL serves a live endpoint.</p>
      )}
      {service.kind === 'pr' && !proposal && (
        <p>
          Read-only access. Use a live endpoint or ask a maintainer to add one.
        </p>
      )}
      {(proposal || service.kind === 'existing') && (
        <div className="actions">
          <button
            type="button"
            className="button secondary compact"
            disabled={busy}
            aria-pressed={!manual}
            onClick={() => setManual(false)}
          >
            {proposal ? 'Propose' : 'Use'} {service.route}
          </button>
          <button
            type="button"
            className="button secondary compact"
            disabled={busy}
            aria-pressed={manual}
            onClick={() => setManual(true)}
          >
            Use another endpoint
          </button>
        </div>
      )}
      {custom ? (
        <label>
          Public production URL
          <Input
            type="url"
            required
            maxLength={400}
            autoComplete="off"
            spellCheck={false}
            autoFocus={editing}
            placeholder={
              route ? 'https://example.com' : 'https://example.com/health'
            }
            value={target}
            onChange={(event) => enter(event.target.value)}
            disabled={busy}
          />
        </label>
      ) : choices.length > 1 ? (
        <label>
          Production domain
          <select
            required
            className="console-input"
            value={target}
            disabled={busy}
            onChange={(event) => {
              if (event.target.value === 'custom') {
                edit(true);
                return;
              }
              enter(event.target.value);
            }}
          >
            <option value="">Choose a domain</option>
            {choices.map((choice) => (
              <option key={choice.origin} value={choice.origin}>
                {choice.origin} · {sources[choice.source]}
              </option>
            ))}
            <option value="custom">Enter another URL</option>
          </select>
        </label>
      ) : (
        selected && (
          <div className="grid gap-1">
            <small>Suggested from {sources[selected.source]}</small>
            <div className="actions">
              <strong>
                {selected.origin}
                <wbr />
                {route}
              </strong>
              <button
                type="button"
                className="button secondary compact"
                disabled={busy}
                onClick={() => edit(true)}
              >
                Edit
              </button>
            </div>
          </div>
        )
      )}
      {invalid ? (
        <p role="alert">{message}</p>
      ) : (
        (custom || (choices.length > 1 && resolved)) && (
          <small className="[overflow-wrap:anywhere]">
            {resolved && route
              ? resolved
              : route
                ? 'Enter your live site URL. We’ll add ' + route + '.'
                : 'Use a live endpoint you control.'}
          </small>
        )
      )}
      <div>
        <button
          className="button primary"
          disabled={busy || invalid || !target.trim()}
        >
          Review setup
        </button>
      </div>
    </form>
  );
}

export function Review({
  plan,
  service,
  busy,
  commit,
}: {
  plan: GitHubPlan;
  service: GitHubService;
  busy: boolean;
  commit(): void;
}) {
  const pr = plan.kind === 'pr',
    reuse = plan.kind === 'reuse';
  return (
    <section className="card card-body grid gap-4 grid-cols-[minmax(0,1fr)]">
      <h3>
        {service.root === '.' ? 'Root service' : service.root} ·{' '}
        {service.framework}
      </h3>
      <b>{plan.target}</b>
      <p>
        GET every {plan.interval} seconds · {region(plan.region)} · HTTP 2xx ·
        Workspace only
      </p>
      <small>
        {plan.alerts} matching alert {plan.alerts === 1 ? 'rule' : 'rules'} ·
        Checks basic availability.
      </small>
      {reuse && (
        <p>
          Link this service to the existing check. Keep its settings, alerts and
          history.
        </p>
      )}
      {pr && (
        <>
          <p>
            Review and merge the health route and tests. Monitoring starts once
            we verify the production release.
          </p>
          <pre className="whitespace-pre-wrap text-[.8rem] bg-surface p-3 [overflow-wrap:anywhere]">
            {plan.diff}
          </pre>
        </>
      )}
      <div className="actions">
        <button
          className="button primary"
          disabled={busy || (pr && !plan.diff) || (reuse && !plan.monitor)}
          onClick={commit}
        >
          {pr ? 'Open setup PR' : reuse ? 'Use existing' : 'Start monitoring'}
        </button>
        {plan.monitor && (
          <a href={monitorHref(plan.monitor)} className="link-inline">
            View monitor
          </a>
        )}
      </div>
    </section>
  );
}

function stamp(time: number) {
  return new Date(time).toLocaleString('en-GB', { timeZone: 'UTC' }) + ' UTC';
}

function MilestoneBar({ job, paused }: { job: GitHubJob; paused: boolean }) {
  const track = milestones(job);
  if (!track) return <h3>{steps[job.state]}</h3>;
  const { labels, index, completed, stopped, title } = track;
  const count = 'Step ' + (index + 1) + ' of ' + labels.length;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={stopped ? 'text-red' : ''}>{title}</h3>
        <small className="text-muted tabular-nums">{count}</small>
      </div>
      <div
        role="progressbar"
        aria-label="Setup milestones"
        aria-valuemin={0}
        aria-valuemax={labels.length}
        aria-valuenow={completed}
        aria-valuetext={count + ' · ' + title}
        className="flex gap-[4px]"
      >
        {labels.map((label, i) => {
          const current = i === index && i >= completed;
          const tone =
            i < completed
              ? 'bg-action border-(--graph)'
              : !current
                ? 'bg-surface border-line'
                : stopped
                  ? 'bg-red border-red'
                  : 'border-(--console-purple) setup-stripes' +
                    (paused ? ' setup-paused' : '');
          return (
            <div key={label} className="flex-1 grid gap-1">
              <span
                className={
                  'block h-[9px] border border-solid motion:transition-colors motion:duration-300 ' +
                  tone
                }
              />
              <span
                className={
                  'below-40rem:hidden text-[.8rem] ' +
                  (current
                    ? stopped
                      ? 'text-red'
                      : 'text-(--console-purple) font-[700]'
                    : 'text-muted')
                }
              >
                {i < completed ? '✓ ' : current ? (stopped ? '× ' : '› ') : ''}
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Progress({
  job,
  busy,
  update,
  back,
  paused = false,
}: {
  job: GitHubJob;
  paused?: boolean;
  busy: boolean;
  update(action: 'cancel' | 'refresh' | 'verify' | 'retry'): void;
  back(): void;
}) {
  const pr = githubLink(job.pr, 'pr');
  const result = job.result;
  const pending = active(job);
  const path = job.target.indexOf('/', 'https://'.length);
  return (
    <section
      className="card card-body grid gap-3 grid-cols-[minmax(0,1fr)]"
      aria-live="polite"
    >
      <MilestoneBar job={job} paused={paused} />
      <b>
        {job.root === '.' ? 'Root service' : job.root} ·{' '}
        {path < 0 ? (
          job.target
        ) : (
          <>
            {job.target.slice(0, path)}
            <wbr />
            {job.target.slice(path)}
          </>
        )}
      </b>
      <small aria-live="off">Updated {stamp(job.updated)}</small>
      {job.state === 'review' && (
        <p>Review the changes in GitHub. Merge only after tests pass.</p>
      )}
      {job.state === 'deployment' && (
        <p>
          We’ll check the production URL automatically. Previews don’t count.
        </p>
      )}
      {job.state === 'manual' && (
        <p>
          Still watching for deployment. Verify manually only if the merged
          route is live.
        </p>
      )}
      {job.state === 'checking' && !paused && (
        <p>Waiting for the first reading. This updates automatically.</p>
      )}
      {job.state === 'failed' && (
        <p>
          The production deployment failed. Redeploy the same revision, then
          retry.
        </p>
      )}
      {job.state === 'changed' && (
        <p>
          Open the repository again and review the latest service and target.
        </p>
      )}
      {job.state === 'ready' && result && (
        <div>
          <strong>
            {result.status}
            {result.code ? ' · HTTP ' + result.code : ''}
            {result.error && ' · ' + result.error}
          </strong>
          <p>
            {stamp(result.time)} · {region(result.region)}
          </p>
        </div>
      )}
      <div className="actions">
        {pr && (
          <a
            className="button secondary"
            href={pr}
            target="_blank"
            rel="noopener noreferrer"
          >
            View PR ↗
          </a>
        )}
        {job.monitor && (
          <a className="button primary" href={monitorHref(job.monitor)}>
            View monitor
          </a>
        )}
        {paused && pending && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => update('refresh')}
          >
            Resume updates
          </button>
        )}
        {job.state === 'failed' && (
          <button
            className="button primary"
            disabled={busy}
            onClick={() => update('retry')}
          >
            Retry after redeploy
          </button>
        )}
        {job.state === 'manual' && (
          <button
            className="button primary"
            disabled={busy}
            onClick={() => update('verify')}
          >
            Verify live endpoint
          </button>
        )}
        {!pending && job.state !== 'ready' && (
          <button className="button secondary" onClick={back}>
            Choose repository
          </button>
        )}
        {job.monitor && result && (
          <a
            href={'#alerts?monitor=' + encodeURIComponent(job.monitor)}
            className="link-inline"
          >
            Set up alerts
          </a>
        )}
      </div>
      {(pending || job.state === 'failed') && !job.monitor && (
        <details key={job.state}>
          <summary>Cancel setup</summary>
          <p>
            Stop pending setup. Existing GitHub changes and monitors remain.
          </p>
          <button
            className="button danger compact"
            disabled={busy}
            onClick={() => update('cancel')}
          >
            Confirm cancellation
          </button>
        </details>
      )}
    </section>
  );
}
