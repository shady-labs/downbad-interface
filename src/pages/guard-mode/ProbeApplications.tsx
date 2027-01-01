import { useCallback, useRef, useState } from 'react';
import { type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { Loading, Modal } from '../../ui/feedback.tsx';

type Probe = {
  id: string;
  state:
    'connecting' | 'pending' | 'running' | 'paused' | 'expired' | 'declined';
  checks: number;
  ongoing?: boolean;
  wantsOngoing?: boolean;
};
type Action = 'approve' | 'decline' | 'revoke' | 'promote';
type Applications = { probes: Probe[] };
type Confirmation = { id: string; action: 'decline' | 'revoke' };

const path = '/admin/community-applications';
const labels: Record<Probe['state'], string> = {
  connecting: 'Connecting',
  pending: 'Pending review',
  running: 'Approved',
  paused: 'Paused by host',
  expired: 'Expired',
  declined: 'Declined',
};
const notices: Record<Action, string> = {
  approve: 'Trial approved.',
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
    (signal: AbortSignal) =>
      request<Applications>(
        path,
        'GET',
        undefined,
        AbortSignal.any([signal, AbortSignal.timeout(10000)]),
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
      await request<Applications>(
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
    <section
      className="card card-body grid gap-3"
      aria-labelledby="probe-applications"
    >
      <h2 className="card-title" id="probe-applications">
        Contributor applications
      </h2>
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <p role="alert">
          Applications unavailable.{' '}
          <button className="link-inline" onClick={refresh}>
            Retry
          </button>
        </p>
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
                {probe.checks > 0 && ' · ' + probe.checks + ' checks'}
              </span>
              <div className="flex flex-wrap gap-2">
                {probe.state === 'pending' && (
                  <>
                    <button
                      type="button"
                      className="button primary"
                      disabled={busy}
                      onClick={() => void apply(probe.id, 'approve')}
                    >
                      Approve trial
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() =>
                        setConfirmation({ id: probe.id, action: 'decline' })
                      }
                    >
                      Decline
                    </button>
                  </>
                )}
                {(probe.state === 'running' || probe.state === 'paused') &&
                  probe.wantsOngoing &&
                  !probe.ongoing && (
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => void apply(probe.id, 'promote')}
                    >
                      Approve ongoing
                    </button>
                  )}
                {probe.state !== 'pending' && probe.state !== 'declined' && (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      setConfirmation({ id: probe.id, action: 'revoke' })
                    }
                  >
                    Revoke
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmation && (
        <Modal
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
            <button
              data-initial-focus
              className="button secondary"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Cancel
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() => void apply(confirmation.id, confirmation.action)}
            >
              {confirmation.action === 'decline'
                ? 'Decline application'
                : 'Revoke probe'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
