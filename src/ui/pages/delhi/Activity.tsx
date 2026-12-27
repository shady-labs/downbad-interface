import { useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { validHours, localTime, type Send } from './pilot.ts';

const labels = {
  waiting: 'Waiting for first reading',
  fresh: 'Fresh reading',
  stale: 'Stale reading',
  paused: 'Paused',
  revoked: 'Revoked',
  quarantined: 'Quarantined',
  invited: 'Awaiting approval',
};
const instructions = {
  waiting: 'Waiting for a first accepted result.',
  fresh:
    'The server accepted a recent result. See the outcome below. A failed check can still produce a fresh reading.',
  stale:
    'There’s a gap in coverage. Check the PC, its connection and its active hours. A gap doesn’t mean an outage.',
  paused: 'No new jobs will be assigned while paused. Stop the program locally to stop all traffic.',
  quarantined: 'The pilot team suspended this device. Stop the program and contact the coordinator.',
  revoked:
    'This identity cannot receive new jobs. Stop the program, remove it locally and delete remaining data below.',
  invited: '',
};
const hour = (n: number) => String(n).padStart(2, '0') + ':00';
function Hours({ host, send }: { host: PilotSession; send: Send }) {
  const [start, setStart] = useState(host.start),
    [end, setEnd] = useState(host.end);
  return (
    <details>
      <summary>
        Active hours · {hour(host.start)}–{hour(host.end)} IST
      </summary>
      <p>
        Checks may start from the first hour until the end hour, Indian Standard Time. Local quiet hours still
        apply.
      </p>
      <div className="grid gap-3 mt-3 grid-cols-2 below-28rem:grid-cols-1">
        <label>
          Start (IST)
          <select value={start} onChange={(e) => setStart(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, n) => (
              <option key={n} value={n}>
                {hour(n)}
              </option>
            ))}
          </select>
        </label>
        <label>
          End (IST)
          <select value={end} onChange={(e) => setEnd(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, n) => (
              <option key={n} value={n + 1}>
                {hour(n + 1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!validHours(start, end) && <p role="alert">Choose an end later than the start on the same day.</p>}
      <button
        className="mt-3"
        disabled={!validHours(start, end) || (start === host.start && end === host.end)}
        onClick={() => send({ action: 'schedule', start, end })}
      >
        Save hours
      </button>
    </details>
  );
}

export function Activity({ host, send }: { host: PilotSession; send: Send }) {
  const [confirm, setConfirm] = useState<'delete' | 'revoke' | 'logout'>();
  const stopped = Date.now() >= host.stop * 1000;
  const available = !stopped && ['waiting', 'fresh', 'paused', 'stale'].includes(host.state);
  const ended = stopped && host.state !== 'revoked' && host.state !== 'quarantined';
  return (
    <div className="grid gap-5">
      <h2>{ended ? 'Trial ended' : labels[host.state]}</h2>
      {host.state === 'waiting' && !ended ? (
        <p>
          Pairing is complete. Start <code>.\pninefive-probe-windows-amd64.exe run</code> on the invited PC.
          Leave it open and refresh to check for the first accepted reading.
        </p>
      ) : (
        <p>
          {ended
            ? 'The trial has ended. Stop the program and remove the local identity.'
            : instructions[host.state]}
        </p>
      )}
      <dl className="grid gap-3 grid-cols-2 below-34rem:grid-cols-1 m-0">
        {[
          ['Last accepted attempt', localTime(host.lastAttempt)],
          ['Last successful check', localTime(host.lastSuccess)],
          ['Next allowed check', available && host.next ? localTime(host.next) : 'None scheduled'],
          ['Trial ends', localTime(host.stop)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted">{k}</dt>
            <dd className="m-0 font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <button className="primary" onClick={() => send({ action: 'status' })}>
          Refresh
        </button>
        {available && (
          <button onClick={() => send({ action: host.state === 'paused' ? 'resume' : 'pause' })}>
            {host.state === 'paused' ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>
      {!!host.recent.length && (
        <table>
          <caption className="text-left font-semibold">Recent checks · local time</caption>
          <thead>
            <tr>
              <th>Time</th>
              <th>Result</th>
              <th>First byte</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {host.recent.map((r, i) => (
              <tr key={i}>
                <td data-label="Time">{localTime(r.at)}</td>
                <td data-label="Result">{r.error || 'HTTP ' + r.status}</td>
                <td data-label="First byte">{r.firstMs || r.status ? r.firstMs + ' ms' : '—'}</td>
                <td data-label="Total">{r.totalMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {available && <Hours key={host.start + '-' + host.end} host={host} send={send} />}
      {available && (
        <details>
          <summary>Local controls on Windows</summary>
          <p>
            In PowerShell, from the verified download folder, use{' '}
            <code>.\pninefive-probe-windows-amd64.exe status</code>. Use <code>pause</code> to stop the
            foreground probe. Run <code>resume</code> then <code>run</code> to restart it. Use{' '}
            <code>quiet 23 7</code> for 11 pm to 7 am device time, <code>quiet off</code> to clear, or{' '}
            <code>limit 32</code> for a 32 MiB budget.
          </p>
        </details>
      )}
      <div className="grid gap-3">
        <h2>Leave the pilot</h2>
        <p>
          Stop with Ctrl+C. To leave permanently, revoke or delete here and run{' '}
          <code>.\pninefive-probe-windows-amd64.exe remove</code> on the PC. A job already issued expires
          within 45 seconds.
        </p>
        {confirm ? (
          <div className="grid gap-3">
            <p role="alert">
              {confirm === 'delete'
                ? 'Delete this device and its readings? This permanently stops the pilot for this device. Provider logs and backups expire separately.'
                : confirm === 'revoke'
                  ? 'Revoke this identity permanently? Existing readings remain until deletion.'
                  : 'Sign out of this browser? This leaves the probe running. You will need help from the coordinator to manage or delete it.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button autoFocus onClick={() => setConfirm(undefined)}>
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirm(undefined);
                  send({ action: confirm });
                }}
              >
                Confirm {confirm === 'logout' ? 'sign out' : confirm === 'delete' ? 'deletion' : 'revocation'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {host.state !== 'revoked' && <button onClick={() => setConfirm('revoke')}>Revoke</button>}
            <button onClick={() => setConfirm('delete')}>Delete data</button>
            <button onClick={() => setConfirm('logout')}>Sign out</button>
          </div>
        )}
      </div>
    </div>
  );
}
