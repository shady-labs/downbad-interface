import { useCallback, useRef, useState } from 'react';
import { type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { Loading } from '../../ui/feedback.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import { Dialog } from '../../ui/shadcn/dialog.tsx';
import { Alert, AlertDescription } from '../../ui/shadcn/alert.tsx';
import { Card, CardTitle } from '../../ui/shadcn/card.tsx';

import { applications, type Application as Probe } from './trials.ts';
type Action = 'approve' | 'decline' | 'revoke' | 'promote' | 'retest';
type Confirmation = { id: string; action: 'decline' | 'revoke' };

const path = '/admin/community-applications';
const labels: Record<Probe['state'], string> = {
  connecting: 'Connecting',
  trial: 'Trial in progress',
  'awaiting-review': 'Awaiting review',
  approved: 'Waiting for host confirmation',
  retest: 'Another trial requested',
  pending: 'Pending review',
  running: 'Approved',
  paused: 'Paused by host',
  expired: 'Expired',
  declined: 'Declined',
};
const notices: Record<Action, string> = {
  approve: 'Application approved.',
  retest: 'Another trial requested. The host must confirm before it starts.',
  decline: 'Application declined.',
  revoke: 'Probe access revoked.',
  promote: 'Ongoing hosting approved.',
};

export function ProbeApplications({ request }: { request: Request }) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const writing = useRef(false);
  const load = useCallback(
    async (signal: AbortSignal) =>
      applications(
        await request<unknown>(
          path,
          'GET',
          undefined,
          AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        ),
      ),
    [request],
  );
  const { data, error, refresh } = useResource(load, 0, 15000, true);

  async function apply(id: string, action: Action) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setNotice('');
    try {
      await request<unknown>(
        path,
        'POST',
        { id, action },
        AbortSignal.timeout(10000),
      );
      setNotice(notices[action]);
    } catch {
      setNotice(
        'Couldn’t confirm the change. Check the latest status before retrying.',
      );
    } finally {
      writing.current = false;
      setBusy(false);
      setConfirmation(null);
      refresh();
    }
  }

  return (
    <Card
      role="region"
      className="grid gap-3 p-4"
      aria-labelledby="probe-applications"
    >
      <CardTitle id="probe-applications">Contributor applications</CardTitle>
      {notice && <Alert role="status">{notice}</Alert>}
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Applications unavailable.
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <Loading inline label="Checking applications…" />
      ) : !data.probes.length ? (
        <p>No applications yet.</p>
      ) : (
        <ul className="grid gap-3">
          {data.probes.map((probe) => (
            <li
              key={probe.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"
            >
              <span>
                Probe {probe.id.slice(0, 8)} · {labels[probe.state]}
                {probe.ongoing && ' · ongoing'}
                {!probe.trialSummary &&
                  probe.checks > 0 &&
                  ' · ' + probe.checks + ' checks'}
              </span>
              {probe.trialSummary && <TrialResults probe={probe} />}
              <div className="flex min-w-0 max-w-full flex-wrap gap-2">
                {(probe.state === 'pending' ||
                  probe.state === 'awaiting-review') && (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={busy}
                      onClick={() => void apply(probe.id, 'approve')}
                    >
                      {probe.state === 'pending' ? 'Approve trial' : 'Approve'}
                    </Button>
                    {probe.state === 'awaiting-review' && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void apply(probe.id, 'retest')}
                      >
                        Ask for another trial
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        setConfirmation({ id: probe.id, action: 'decline' })
                      }
                    >
                      Decline
                    </Button>
                  </>
                )}
                {(probe.state === 'running' || probe.state === 'paused') &&
                  !probe.trialSummary &&
                  probe.wantsOngoing &&
                  !probe.ongoing && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void apply(probe.id, 'promote')}
                    >
                      Approve ongoing
                    </Button>
                  )}
                {probe.state !== 'pending' &&
                  probe.state !== 'awaiting-review' &&
                  probe.state !== 'declined' && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        setConfirmation({ id: probe.id, action: 'revoke' })
                      }
                    >
                      Revoke
                    </Button>
                  )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmation && (
        <Dialog
          title={
            confirmation.action === 'decline'
              ? 'Decline application?'
              : 'Revoke probe access?'
          }
          close={() => !busy && setConfirmation(null)}
        >
          <p>
            {confirmation.action === 'decline'
              ? 'The applicant sees the decision on their probe page.'
              : 'This stops new checks and removes the probe from the cohort.'}
          </p>
          <div className="actions end mt-3">
            <Button
              data-initial-focus
              variant="secondary"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void apply(confirmation.id, confirmation.action)}
            >
              {confirmation.action === 'decline'
                ? 'Decline application'
                : 'Revoke probe'}
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

function TrialResults({ probe }: { probe: Probe }) {
  const trial = probe.trialSummary;
  if (!trial) return null;
  const latency = trial.latencyMs;
  return (
    <div className="grid w-full gap-1">
      <p>
        {new Date(trial.startedAt * 1000).toLocaleString()} –{' '}
        {new Date(trial.endsAt * 1000).toLocaleString()} (local)
      </p>
      <p>
        {trial.expected} expected · {trial.attempted} attempted ·{' '}
        {trial.succeeded} successful · {trial.failed} failed · {trial.missing}{' '}
        missing
      </p>
      <p>
        {latency
          ? 'Total time (min / median / max) · ' +
            [latency.min, latency.median, latency.max].join(' / ') +
            ' ms'
          : 'Comparable latency unavailable'}
      </p>
      <p className="text-muted">
        Probe build and actual transfer unavailable.
        {trial.reservedKiB !== null &&
          ' Reserved ' + trial.reservedKiB + ' KiB.'}
      </p>
      {probe.state === 'awaiting-review' && (
        <p>
          {probe.paused && 'The host has paused the probe. '}
          {probe.wantsOngoing
            ? 'Approval allows ongoing first-party checks on this pairing.'
            : 'After approval the host must confirm ongoing checks.'}
        </p>
      )}
    </div>
  );
}
