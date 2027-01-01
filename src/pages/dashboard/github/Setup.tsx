import { useState } from 'react';
import type {
  GitHubDiscovery,
  GitHubJob,
  GitHubPlan,
  GitHubService,
} from '../../../shared/contracts.ts';
import { exactTime } from '../../../shared/time.ts';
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
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input, NativeSelect } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import { Card } from '../../../ui/shadcn/card.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';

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
    <Card>
      <form
        className="grid grid-cols-[minmax(0,1fr)] gap-4 px-5"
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
            Read-only access. Use a live endpoint or ask a maintainer to add
            one.
          </p>
        )}
        {(proposal || service.kind === 'existing') && (
          <ToggleGroup
            type="single"
            aria-label="Endpoint"
            disabled={busy}
            value={manual ? 'manual' : 'route'}
            onValueChange={(next) => {
              if (next) setManual(next === 'manual');
            }}
          >
            <ToggleGroupItem value="route">
              {proposal ? 'Propose' : 'Use'} {service.route}
            </ToggleGroupItem>
            <ToggleGroupItem value="manual">
              Use another endpoint
            </ToggleGroupItem>
          </ToggleGroup>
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
            <NativeSelect
              required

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
            </NativeSelect>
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
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => edit(true)}
                >
                  Edit
                </Button>
              </div>
            </div>
          )
        )}
        {invalid ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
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
          <Button
            variant="primary"
            disabled={busy || invalid || !target.trim()}
          >
            Review setup
          </Button>
        </div>
      </form>
    </Card>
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
    <Card className="grid gap-4 grid-cols-[minmax(0,1fr)] px-5">
      <h3>
        {service.root === '.' ? 'Root service' : service.root} ·{' '}
        {service.framework}
      </h3>
      <b>{plan.target}</b>
      <p>
        GET every {plan.interval} seconds · {region(plan.region)} · HTTP 2xx ·
        Project only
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
        <Button
          variant="primary"
          disabled={busy || (pr && !plan.diff) || (reuse && !plan.monitor)}
          onClick={commit}
        >
          {pr ? 'Open setup PR' : reuse ? 'Use existing' : 'Start monitoring'}
        </Button>
        {plan.monitor && (
          <Button asChild variant="ghost">
            <a href={monitorHref(plan.monitor)}>View monitor</a>
          </Button>
        )}
      </div>
    </Card>
  );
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
                      : 'text-(--console-purple) font-[600]'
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
    <Card
      className="grid gap-3 grid-cols-[minmax(0,1fr)] px-5"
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
      <small aria-live="off">Updated {exactTime(job.updated)}</small>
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
            {exactTime(result.time)} · {region(result.region)}
          </p>
        </div>
      )}
      <div className="actions">
        {pr && (
          <Button asChild variant="secondary">
            <a href={pr} target="_blank" rel="noopener noreferrer">
              View PR ↗
            </a>
          </Button>
        )}
        {job.monitor && (
          <Button asChild variant="primary">
            <a href={monitorHref(job.monitor)}>View monitor</a>
          </Button>
        )}
        {paused && pending && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => update('refresh')}
          >
            Resume updates
          </Button>
        )}
        {job.state === 'failed' && (
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => update('retry')}
          >
            Retry after redeploy
          </Button>
        )}
        {job.state === 'manual' && (
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => update('verify')}
          >
            Verify live endpoint
          </Button>
        )}
        {!pending && job.state !== 'ready' && (
          <Button variant="secondary" onClick={back}>
            Choose repository
          </Button>
        )}
        {job.monitor && result && (
          <Button asChild variant="ghost">
            <a href={'#alerts?monitor=' + encodeURIComponent(job.monitor)}>
              Set up alerts
            </a>
          </Button>
        )}
      </div>
      {(pending || job.state === 'failed') && !job.monitor && (
        <Collapsible key={job.state} className="grid gap-2">
          <DisclosureTrigger>Cancel setup</DisclosureTrigger>
          <CollapsibleContent className="grid gap-2">
            <p>
              Stop pending setup. Existing GitHub changes and monitors remain.
            </p>
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => update('cancel')}
            >
              Confirm cancellation
            </Button>
          </CollapsibleContent>
        </Collapsible>
      )}
    </Card>
  );
}
