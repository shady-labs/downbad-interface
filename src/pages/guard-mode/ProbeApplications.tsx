import { useCallback, useRef, useState } from 'react';
import { type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { Loading, Modal } from '../../ui/feedback.tsx';

type Probe = {
  id: string;
  state: 'connecting' | 'pending' | 'running' | 'paused' | 'expired';
  checks: number;
  ongoing?: boolean;
  wantsOngoing?: boolean;
};
type Action = 'approve' | 'revoke' | 'promote';
type Applications = { probes: Probe[] };

const path = '/admin/community-applications';
const labels: Record<Probe['state'], string> = {
  connecting: 'Connecting',
  pending: 'Pending review',
  running: 'Approved',
  paused: 'Paused by host',
  expired: 'Expired',
};

export function ProbeApplications({ request }: { request: Request }) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [revoke, setRevoke] = useState<string>();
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
      setNotice(
        action === 'approve'
          ? 'Trial approved.'
          : action === 'promote'
            ? 'Ongoing hosting approved.'
            : 'Probe access revoked.',
      );
    } catch {
      setNotice(
        'Couldn’t confirm the change. Check the latest status before retrying.',
      );
    } finally {
      writing.current = false;
      setBusy(false);
      setRevoke(undefined);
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
                  <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={() => void apply(probe.id, 'approve')}
                  >
                    Approve trial
                  </button>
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
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => setRevoke(probe.id)}
                >
                  Revoke
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {revoke && (
        <Modal
          title="Revoke probe access?"
          close={() => !busy && setRevoke(undefined)}
        >
          <p>This stops new checks and removes the probe from the cohort.</p>
          <div className="actions end mt-3">
            <button
              data-initial-focus
              className="button secondary"
              disabled={busy}
              onClick={() => setRevoke(undefined)}
            >
              Cancel
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() => void apply(revoke, 'revoke')}
            >
              Revoke probe
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
