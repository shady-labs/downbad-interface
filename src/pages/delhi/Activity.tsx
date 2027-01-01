import { useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { Promotion } from './Consent.tsx';
import { Download } from './Setup.tsx';
import { probeCommand, probeRelease, type ProbePlatform } from './flow.ts';
import { customerPolicy, validHours, localTime, type Send } from './pilot.ts';

const labels = {
  setup: 'Download the probe',
  pairing: 'Connecting your PC',
  held: 'Paused by the coordinator',
  waiting: 'Waiting for first reading',
  fresh: 'Fresh reading',
  stale: 'Stale reading',
  paused: 'Paused',
  revoked: 'Revoked',
  quarantined: 'Quarantined',
  invited: 'Awaiting approval',
};
const instructions = {
  setup: '',
  pairing: '',
  held: 'The coordinator has paused checks. You can still revoke access or delete this device.',
  waiting: 'Waiting for a first accepted result.',
  fresh:
    'A failed check still contributes a measurement. Keep the program open to continue.',
  stale:
    'There’s a gap in coverage. Check the PC, its connection and its active hours. A gap doesn’t mean an outage.',
  paused:
    'No new jobs will be assigned while paused. Stop the program locally to stop all traffic.',
  quarantined:
    'The pilot team suspended this device. Stop the program and contact the coordinator.',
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
        Checks may start from the first hour until the end hour, Indian Standard
        Time. Local quiet hours still apply.
      </p>
      <div className="grid gap-3 mt-3 grid-cols-2 below-28rem:grid-cols-1">
        <label>
          Start (IST)
          <select
            value={start}
            onChange={(e) => setStart(Number(e.target.value))}
          >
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
      {!validHours(start, end) && (
        <p role="alert">Choose an end later than the start on the same day.</p>
      )}
      <button
        className="mt-3"
        disabled={
          !validHours(start, end) || (start === host.start && end === host.end)
        }
        onClick={() => send({ action: 'schedule', start, end })}
      >
        Save hours
      </button>
    </details>
  );
}

export function Activity({
  host,
  send,
  platform,
}: {
  host: PilotSession;
  send: Send;
  platform: ProbePlatform;
}) {
  const command = probeCommand(platform);
  const release = probeRelease(platform);
  const [confirm, setConfirm] = useState<'delete' | 'revoke' | 'logout'>();
  const stopped = !host.ongoing && Date.now() >= host.stop * 1000;
  const available =
    !stopped && ['waiting', 'fresh', 'paused', 'stale'].includes(host.state);
  const ended =
    stopped && host.state !== 'revoked' && host.state !== 'quarantined';
  if (host.customerReviewOnly) {
    const scope = host.customerScope;
    return (
      <div className="grid gap-3">
        {scope &&
        (available || host.state === 'held') &&
        (scope.state === 'pending' || scope.state === 'accepted') ? (
          <CustomerScope key={scope.revision} host={host} send={send} />
        ) : (
          <p role="status">
            There is no active customer check offer to review.
          </p>
        )}
        <button
          className="justify-self-start"
          onClick={() => send({ action: 'logout' })}
        >
          Sign out of this review
        </button>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      {host.guided &&
        !host.ongoing &&
        host.promotionPending &&
        (available || host.state === 'held') && (
          <Promotion host={host} send={send} platform={platform} />
        )}
      {host.ongoing &&
        (available || host.state === 'held') &&
        host.customerScope &&
        ['pending', 'accepted'].includes(host.customerScope.state) && (
          <CustomerScope
            key={host.customerScope.revision}
            host={host}
            send={send}
          />
        )}
      <h2>
        {ended
          ? 'Trial ended'
          : host.guided && host.state === 'fresh'
            ? 'You’re contributing'
            : labels[host.state]}
      </h2>
      {host.state === 'fresh' && host.recent[0] && !ended && (
        <strong
          className={
            host.recent[0].status === 200 ? 'text-green' : 'text-amber'
          }
        >
          Latest check ·{' '}
          {host.recent[0].error || 'HTTP ' + host.recent[0].status} ·{' '}
          {host.recent[0].totalMs} ms
        </strong>
      )}
      {host.state === 'waiting' && !ended ? (
        host.guided ? (
          <p>
            Connected. {!host.ongoing && 'Leave the program open. '}This page
            updates automatically when your first result arrives.
          </p>
        ) : (
          <p>
            Pairing is complete. Run <code>{command} run</code> on the invited
            PC and leave it open.
          </p>
        )
      ) : (
        <p>
          {ended
            ? 'The trial has ended. Stop the program and remove the local identity.'
            : host.ongoing && host.state === 'fresh'
              ? 'Your latest reading was received.'
              : instructions[host.state]}
        </p>
      )}
      {platform === 'windows' &&
        host.ongoing &&
        (available || host.state === 'held') && (
          <div className="grid gap-2">
            <p>
              If the service isn’t installed, leave the verified probe open for
              up to five minutes. Choose <strong>Yes</strong> at “Install
              background probe?” and approve Windows with the same administrator
              account.
            </p>
            <details>
              <summary>Need the current Windows build?</summary>
              <div className="grid gap-3 mt-3">
                <Download ongoing upgrade />
              </div>
            </details>
          </div>
        )}
      {platform !== 'windows' &&
        host.ongoing &&
        (available || host.state === 'held') && (
          <p>
            After pairing, type yes at the local installation prompt. Use{' '}
            <code>{command} status</code> to check the service.{' '}
            {release.os === 'macOS'
              ? 'It runs while your Mac account is signed in.'
              : 'The systemd user service runs while your user manager is active.'}{' '}
            A fresh accepted reading confirms contribution.
          </p>
        )}
      {host.guided && (
        <div className="grid gap-3 grid-cols-2 below-34rem:grid-cols-1">
          <div className="bg-surface p-3">
            <p>Checks contributed · 48h</p>
            <strong className="text-[1.35rem]">{host.accepted ?? '—'}</strong>
          </div>
          <div className="bg-surface p-3">
            <p>Data reserved</p>
            <strong>
              {host.limitMiB && host.reservedKiB !== undefined
                ? host.reservedKiB + ' KiB of ' + host.limitMiB + ' MiB'
                : 'Awaiting report'}
            </strong>
          </div>
          <p className="col-span-full text-[0.84rem]">
            The latest reservation counts 64 KiB per request. Actual traffic
            varies.
          </p>
        </div>
      )}
      <dl className="grid gap-3 grid-cols-2 below-34rem:grid-cols-1 m-0">
        {[
          ['Last accepted attempt', localTime(host.lastAttempt)],
          ['Last successful check', localTime(host.lastSuccess)],
          [
            'Next allowed check',
            available && host.next ? localTime(host.next) : 'None scheduled',
          ],
          host.ongoing
            ? ['Hosting', 'Until disconnected']
            : ['Trial ends', localTime(host.stop)],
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
          <button
            onClick={() =>
              send({ action: host.state === 'paused' ? 'resume' : 'pause' })
            }
          >
            {host.state === 'paused' ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>
      {!!host.recent.length && (
        <table>
          <caption className="text-left font-semibold">
            Recent checks · local time
          </caption>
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
                <td data-label="First byte">
                  {r.firstMs || r.status ? r.firstMs + ' ms' : '—'}
                </td>
                <td data-label="Total">{r.totalMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {available && (
        <Hours key={host.start + '-' + host.end} host={host} send={send} />
      )}
      {available && (
        <details>
          <summary>Local controls on {release.os}</summary>
          {host.ongoing && platform !== 'windows' ? (
            <p>
              Use <code>{command} status</code> to check the service,{' '}
              <code>pause</code> to stop it persistently, <code>resume</code> to
              start it, and <code>remove</code> to disable and uninstall it
              locally. Revoke or delete the pairing separately here.{' '}
              {release.os === 'macOS'
                ? 'To update, pause the service, verify the new download and run upgrade then resume with the new copy.'
                : 'Use updates-on or updates-off locally to control signed worker updates. Existing manual installs require a supervisor upgrade before enabling updates.'}{' '}
              <a href={release.guide} rel="noreferrer">
                Get the signed {release.label} release
              </a>
              .
            </p>
          ) : host.ongoing ? (
            <>
              <p>
                Reopen the verified program on the same PC to pause, resume or
                uninstall with Windows approval. Browser controls expire 48
                hours after invitation. Contact the coordinator to revoke or
                delete after that.
              </p>
              <p>
                For automatic updates, run{' '}
                <code>.\pninefive-probe-windows-amd64.exe updates-off</code> in
                PowerShell from the verified folder to disable them. Use{' '}
                <code>updates-on</code> to enable again.
              </p>
            </>
          ) : (
            <p>
              In {platform === 'windows' ? 'PowerShell' : 'your terminal'}, from
              the verified build folder, use <code>{command} status</code>. Use{' '}
              <code>pause</code> to stop the foreground probe. Run{' '}
              <code>resume</code> then <code>run</code> to restart it. Use{' '}
              <code>quiet 23 7</code> for 11 pm to 7 am device time,{' '}
              <code>quiet off</code> to clear, or <code>limit 32</code> for a 32
              MiB budget.
            </p>
          )}
        </details>
      )}
      <div className="grid gap-3">
        <h2>Leave the pilot</h2>
        <p>
          {host.ongoing && platform !== 'windows' ? (
            <>
              Use <code>{command} pause</code> to stop the service. To leave
              permanently, run <code>{command} remove</code> on the paired
              computer to disable and uninstall it. Revoke or delete the pairing
              here too.
            </>
          ) : host.ongoing ? (
            'Revoke access or delete data here, then reopen the verified program and confirm removal.'
          ) : (
            <>
              Stop with Ctrl+C. To leave permanently, revoke or delete here and
              run <code>{command} remove</code> on the paired computer from the
              build folder.
            </>
          )}{' '}
          Delete the program afterward. A job already issued expires within 45
          seconds.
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
                Confirm{' '}
                {confirm === 'logout'
                  ? 'sign out'
                  : confirm === 'delete'
                    ? 'deletion'
                    : 'revocation'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {host.state !== 'revoked' && (
              <button onClick={() => setConfirm('revoke')}>Revoke</button>
            )}
            <button onClick={() => setConfirm('delete')}>Delete data</button>
            <button onClick={() => setConfirm('logout')}>Sign out</button>
          </div>
        )}
      </div>
    </div>
  );
}

function CustomerScope({ host, send }: { host: PilotSession; send: Send }) {
  const scope = host.customerScope;
  const [confirmed, confirm] = useState(false);
  if (!scope) return null;
  const customerRevision = scope.revision;
  return (
    <section
      className="grid gap-3 min-w-0 bg-surface p-4 border border-line"
      aria-label="Customer check scope"
    >
      <h2>
        Customer checks ·{' '}
        {scope.state === 'pending' ? 'Review offer' : 'Accepted'}
      </h2>
      <p>
        Your paired probe can send HTTPS requests to{' '}
        <bdi className="[overflow-wrap:anywhere]">{scope.endpoint}</bdi>. The
        endpoint can see your connection IP.
      </p>
      <p>
        Up to {scope.maxChecksPerHour} customer checks per hour during your
        active hours ({hour(host.start)}–{hour(host.end)} IST), within your
        existing local data limit. pninefive receives timing, status and limited
        certificate, TLS, DNS and security-header observations.
      </p>
      <p>
        The customer sees a separate preview reading. The existing managed check
        still drives alerts. You can withdraw this approval here without
        disconnecting your probe.
      </p>
      {scope.state === 'pending' ? (
        <>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />
            I approve this endpoint and traffic limit.
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              className="primary"
              disabled={!confirmed}
              onClick={() =>
                send({
                  action: 'accept-customer-scope',
                  customerRevision,
                  consent: true,
                  policy: customerPolicy,
                })
              }
            >
              Accept customer checks
            </button>
            <button
              onClick={() =>
                send({ action: 'decline-customer-scope', customerRevision })
              }
            >
              Decline
            </button>
          </div>
        </>
      ) : (
        <button
          className="justify-self-start"
          onClick={() =>
            send({ action: 'withdraw-customer-scope', customerRevision })
          }
        >
          Withdraw customer check access
        </button>
      )}
    </section>
  );
}
