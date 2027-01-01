import { DataTable } from '../../../components/DataTable.tsx';
import { announceChange } from '../../../shared/access.ts';
import {
  approvalsHash,
  useActivity,
  usePending,
  type Feed,
} from './ActivityFeed.tsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loading } from '../../../ui/feedback.tsx';
import { time } from '../../../shared/time.ts';
import type {
  AssistantActivity as History,
  AssistantPlan,
  List,
  Monitor,
  Webhook,
} from '../../../shared/contracts.ts';
import { HttpError, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { validID } from '../../../shared/connection.ts';

import { describeChange } from './proposal.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

type Props = {
  api: Request;
  workspace: string;
  workspaceName: string;
  revision: number;
};

type PageProps = Props & { cursor: string; move(cursor: string): void };

function OlderPage(props: PageProps) {
  const { api, cursor, revision } = props;
  const load = useCallback(
    (signal: AbortSignal) =>
      api<History>(
        '/developers/activity?cursor=' + encodeURIComponent(cursor),
        'GET',
        undefined,
        signal,
      ),
    [api, cursor],
  );
  const feed = useResource(load, revision, 30000, true);
  return <ActivityPage {...props} feed={feed} />;
}

function ActivityPage({
  api,
  workspace,
  workspaceName,
  cursor,
  move,
  feed,
}: PageProps & { feed: Feed }) {
  const latest = useActivity();
  const { data, error, updatedAt } = feed;
  const proposals = usePending(feed);
  const list = useRef<HTMLDivElement>(null);
  const focusReview = useRef(location.hash === approvalsHash && !cursor);
  useEffect(() => {
    if (!data || !focusReview.current) return;
    focusReview.current = false;
    list.current?.focus();
    list.current?.scrollIntoView({ block: 'nearest' });
  }, [data]);
  function refresh() {
    feed.refresh();
    if (cursor) latest.refresh();
  }
  const [plan, setPlan] = useState<AssistantPlan>();
  const needsMonitor = data?.plans?.some((p) => p.action === 'monitor.slowMs');
  const needsWebhook = data?.plans?.some((p) => p.action === 'alert.enabled');
  const resources = useCallback(
    async (signal: AbortSignal) => {
      const [monitors, hooks] = await Promise.all([
        needsMonitor
          ? api<List<Monitor>>('/monitors', 'GET', undefined, signal)
          : undefined,
        needsWebhook
          ? api<List<Webhook>>('/webhooks', 'GET', undefined, signal)
          : undefined,
      ]);
      return { monitors: monitors?.items ?? [], hooks: hooks?.items ?? [] };
    },
    [api, needsMonitor, needsWebhook],
  );
  const lookup = useResource(resources, updatedAt);
  const describe = (item: AssistantPlan) =>
    describeChange(item, lookup.error ? null : lookup.data);
  const change = plan && describe(plan);
  const current =
    plan &&
    data?.plans?.some(
      (p) =>
        p.id === plan.id && p.state === 'pending' && p.digest === plan.digest,
    );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [locked, setLocked] = useState<number>();
  const pending = useRef(false);
  function close() {
    if (!pending.current) setPlan(undefined);
  }
  async function decide(decision: 'approve' | 'cancel') {
    if (
      !plan ||
      pending.current ||
      !validID(plan.id) ||
      !plan.digest ||
      locked === updatedAt ||
      !current ||
      (decision === 'approve' && (!data?.writesEnabled || !change?.name))
    )
      return;
    if (!(plan.expires > Date.now())) {
      setNotice('This proposal expired. Request a new plan.');
      setPlan(undefined);
      refresh();
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const result = await api<{ state: string }>(
        '/developers/plans/' + plan.id,
        'POST',
        { decision, workspace, digest: plan.digest },
      );
      setNotice(
        result.state === 'applied'
          ? 'Proposal applied. ' + change?.title + ' · ' + change?.after
          : 'Proposal rejected. No change applied.',
      );
    } catch (err) {
      setNotice(
        err instanceof HttpError && err.status === 409
          ? 'The proposal changed or is no longer pending. Ask for a fresh plan.'
          : 'Could not confirm the result. Check the activity log before retrying.',
      );
    } finally {
      pending.current = false;
      announceChange('proposals');
      setLocked(updatedAt);
      setBusy(false);
      setPlan(undefined);
      refresh();
    }
  }
  if (error)
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          Activity unavailable.
          <Button variant="secondary" size="sm" onClick={refresh}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (!data) return <Loading inline label="Loading assistant activity…" />;
  const plans = data.plans ?? [];
  const outcome = (item: AssistantPlan) =>
    ({
      pending:
        item.expires > Date.now()
          ? 'Waiting for approval'
          : 'Expired · No change applied',
      applied: 'Change applied',
      cancelled: 'Rejected · No change applied',
      expired: 'Expired · No change applied',
      stale: 'Superseded · No change applied',
      revoked: 'Revoked · No change applied',
    })[item.state];
  const review = (item: AssistantPlan) => (
    <Button
      variant="secondary"
      size="sm"
      disabled={locked === updatedAt}
      onClick={() => setPlan(item)}
    >
      {item.state === 'pending' ? 'Review' : 'View'} plan
    </Button>
  );
  return (
    <>
      <div className="actions">
        {!cursor && (
          <h2>
            {proposals.length
              ? proposals.length +
                ' approval' +
                (proposals.length === 1 ? '' : 's') +
                ' waiting'
              : 'No approvals waiting'}
          </h2>
        )}
        <span className="hint">
          Policy ·{' '}
          {data.writesEnabled
            ? 'Only you can apply your proposals'
            : 'Changes disabled'}
        </span>
        <span className="hint">
          Workspace · <bdi>{workspaceName}</bdi> · <bdi>{workspace}</bdi>
        </span>
        <Button variant="secondary" size="sm" onClick={refresh}>
          Refresh
        </Button>
      </div>
      {notice && (
        <Alert role="status">
          <AlertDescription className="text-text">{notice}</AlertDescription>
        </Alert>
      )}
      {proposals.length > 0 && (
        <div id="pending-approvals" ref={list} tabIndex={-1}>
          <DataTable
            title="Pending proposals"
            columns={['Action', 'Resource', 'Expires', 'Decision']}
            rows={proposals.map((p) => ({
              id: p.id,
              cells: [
                describe(p).title,
                <>
                  {describe(p).name || 'Checking resource…'}
                  <small>#{p.target.slice(0, 8)}</small>
                </>,
                time(p.expires),
                review(p),
              ],
            }))}
          />
        </div>
      )}
      <Collapsible
        className="my-4"
        key={proposals.length ? 'pending' : 'settled'}
        defaultOpen={!proposals.length}
      >
        <DisclosureTrigger>
          Activity history · {data.events?.length ?? 0} events on this page
        </DisclosureTrigger>
        <CollapsibleContent>
          <DataTable
            title="Assistant activity"
            columns={['Result', 'Time', 'Client', 'Tool', 'Details']}
            rows={(data.events ?? []).map((item) => {
              const linked = plans.find((p) => p.id === item.planId);
              return {
                id: item.id,
                cells: [
                  linked ? (
                    <>
                      <strong>{outcome(linked)}</strong>
                      {linked.state !== 'pending' && review(linked)}
                    </>
                  ) : item.planId ? (
                    'Plan unavailable'
                  ) : (
                    item.outcome
                  ),
                  time(item.created),
                  <>
                    {item.client}
                    <small>{item.actor}</small>
                  </>,
                  item.tool,
                  <Collapsible>
                    <DisclosureTrigger>Tool details</DisclosureTrigger>
                    <CollapsibleContent>
                      <small>
                        Tool decision · {item.decision}
                        <br />
                        Tool result · {item.outcome}
                        <br />
                        ID · {item.id}
                      </small>
                    </CollapsibleContent>
                  </Collapsible>,
                ],
              };
            })}
          />
        </CollapsibleContent>
      </Collapsible>
      <div className="actions">
        {cursor && (
          <Button variant="plain" size="sm" onClick={() => move('')}>
            Newest
          </Button>
        )}
        {data.nextCursor && (
          <Button
            variant="plain"
            size="sm"
            onClick={() => move(data.nextCursor)}
          >
            Older events
          </Button>
        )}
      </div>
      {plan && change && (
        <Dialog close={close} title={change.title}>
          <div className="dev-tools">
            <p>
              Workspace · <bdi>{workspaceName}</bdi>
              <small>
                ID · <bdi>{workspace}</bdi>
              </small>
            </p>
            <strong>
              <bdi>{change.name || 'Resource unavailable'}</bdi>
            </strong>
            <Collapsible>
              <DisclosureTrigger>
                Resource ID · #{plan.target.slice(0, 8)}
              </DisclosureTrigger>
              <CollapsibleContent>
                <bdi>{plan.target}</bdi>
              </CollapsibleContent>
            </Collapsible>
            <div className="two-fields">
              <div>
                {plan.state === 'pending' ? 'Current' : 'Before'}
                <pre className="p-[.8rem] m-0 bg-background border border-line [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] whitespace-pre-wrap max-h-[24rem] overflow-auto">
                  {change.before}
                </pre>
              </div>
              <div>
                Proposed
                <pre className="p-[.8rem] m-0 bg-background border border-line [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] whitespace-pre-wrap max-h-[24rem] overflow-auto">
                  {change.after}
                </pre>
              </div>
            </div>
            <p>
              {change.effect} <bdi>{plan.visibility}</bdi>
            </p>
            {plan.state === 'pending' && (!current || !change.name) && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>
                  Couldn’t confirm this resource. Close this review and refresh
                  before trying again.
                </AlertDescription>
              </Alert>
            )}
            <p>
              {outcome(plan)}
              {current && ' · Expires ' + time(plan.expires)}
            </p>
            {current && (
              <Alert variant="attention" role="status">
                <AlertDescription className="text-text">
                  {data.writesEnabled
                    ? 'Only you can approve this proposal. Approval applies the change immediately.'
                    : 'Changes disabled by policy. You can still reject this proposal.'}
                </AlertDescription>
              </Alert>
            )}
            {current &&
              plan.expires > Date.now() &&
              validID(plan.id) &&
              plan.digest && (
                <div className="actions">
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void decide('cancel')}
                  >
                    Reject proposal
                  </Button>
                  <Button
                    variant="primary"
                    disabled={busy || !data.writesEnabled || !change.name}
                    onClick={() => void decide('approve')}
                  >
                    Approve and apply
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={close}>
                    Close review
                  </Button>
                </div>
              )}
          </div>
        </Dialog>
      )}
    </>
  );
}

export function AssistantActivity(props: Props) {
  const [cursor, move] = useState('');
  const latest = useActivity();
  useEffect(() => {
    latest.refresh();
  }, [latest.refresh]);
  return cursor ? (
    <OlderPage key={cursor} {...props} cursor={cursor} move={move} />
  ) : (
    <ActivityPage {...props} cursor="" move={move} feed={latest} />
  );
}
