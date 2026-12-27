import { useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { useWindowsSupport } from './Setup.tsx';
import type { Link } from './flow.ts';
import { localTime, policy, validID, type Send } from './pilot.ts';

export function Invite({ send, link }: { send: Send; link: Link }) {
  const [invite, setInvite] = useState('');
  const support = useWindowsSupport();
  const [confirmed, setConfirmed] = useState(false);
  if (link.kind === 'pair')
    return (
      <div className="grid gap-3">
        <h2>Use the browser where you accepted</h2>
        <p>
          The probe opens your default browser. Stop it with Ctrl+C. Set your default browser and profile to
          the one where you accepted, then reopen the verified program. Never forward a pairing link.
        </p>
      </div>
    );
  if (link.kind === 'invite')
    return (
      <div className="grid gap-4">
        <h2>Your Delhi invitation</h2>
        <p>
          Review this one-time link in the default browser on the invited Windows x64 PC. It expires 15
          minutes after issue. You can still decline before setup.
        </p>
        {support === 'unsupported' ? (
          <p role="alert">
            This device isn’t supported. Open the original invitation on the Windows x64 PC. The link is still
            unused.
          </p>
        ) : (
          <>
            {support === 'unknown' && (
              <label className="flex gap-3 items-start">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                Windows Settings → System → About shows a 64-bit OS and an x64 processor.
              </label>
            )}
            <button
              className="primary justify-self-start"
              disabled={support !== 'supported' && !confirmed}
              onClick={() => send({ action: 'redeem', invite: link.value })}
            >
              Review invite
            </button>
            <p>Reviewing uses the link and keeps access in this browser. Nothing runs on your PC yet.</p>
          </>
        )}
      </div>
    );
  return (
    <div className="grid gap-4">
      <h2>Open your invitation</h2>
      <p>
        Use the private link from your coordinator on the invited Windows x64 PC. The quick test is optional.
      </p>
      <details>
        <summary>I have an older invitation code</summary>
        <div className="grid gap-4 mt-3">
          <p>
            The private code is valid once for 15 minutes. Open it on a trusted browser. Reviewing it won’t
            start a check. Keep it out of links, messages and screenshots.
          </p>
          <label className="grid gap-2">
            Invitation code
            <input
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={invite}
              onChange={(e) => setInvite(e.target.value.trim())}
            />
          </label>
          {invite && !validID(invite) && (
            <p role="alert">Paste only the 43-character code. Don’t include a link or spaces.</p>
          )}
          <button
            className="primary justify-self-start"
            disabled={!validID(invite)}
            onClick={() => {
              setInvite('');
              send({ action: 'redeem', invite });
            }}
          >
            Review invite
          </button>
        </div>
      </details>
    </div>
  );
}

export function Consent({ host, send }: { host: PilotSession; send: Send }) {
  const [device, setDevice] = useState('');
  const [agree, setAgree] = useState(false);
  return (
    <div className="grid gap-5">
      <div>
        <h2>Host one New Delhi probe?</h2>
        <p className="mt-2">
          This invite expires at {localTime(host.expires)}. New checks stop by{' '}
          <strong>{localTime(host.stop)}</strong>.
        </p>
      </div>
      <ul className="grid gap-3 pl-5 list-disc">
        <li>
          <strong>Network.</strong>{' '}
          {host.guided && 'During pairing the PC checks in every five seconds for up to five minutes. '}Once
          connected it asks for work over HTTPS about once a minute. It checks only{' '}
          <code>https://pninefive.xyz/health</code>, at most once every five minutes, with an eight-second
          timeout. Up to 288 checks per 24 hours. No inbound ports.
        </li>
        <li>
          <strong>Cost.</strong> One foreground process, mostly idle. The trial budget defaults to 128 MiB and
          charges 64 KiB per request including polls. Actual network usage varies. Agree on a limit first.
          Metered charges may apply.
        </li>
        <li>
          <strong>Privacy.</strong> The team receives a public device key, job IDs, city, policy, schedule,
          timestamps, HTTP status, timing, error category, data limit and reserved bytes. No host metrics or
          response bodies. Providers see your IP. No public attribution.
        </li>
        <li>
          <strong>Retention.</strong> Delete here or let the team clear records within 48 hours after the
          trial. Provider logs and backups follow separate schedules. Confirm those with the coordinator
          before agreeing.
        </li>
        <li>
          <strong>Leaving.</strong> Stop the program with Ctrl+C by the agreed time. If offline, it may keep
          asking for work for up to 24 hours. Revoke access and delete your data here, then run{' '}
          <code>.\pninefive-probe-windows-amd64.exe remove</code> on the PC. Contact the coordinator if you
          lose this browser.
        </li>
      </ul>
      {!host.guided && (
        <>
          <p>
            Use only the coordinator’s verified{' '}
            <a
              href="https://github.com/shady-labs/downbad-agent/releases/tag/probe-v0.1.0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Windows x64 pilot release ↗
            </a>
            . Verify the signature using the release instructions. Stop if the build or verification is
            unavailable. Match the public ID shown by <code>.\pninefive-probe-windows-amd64.exe init</code>.
            Never paste a private key.
          </p>
          <label className="grid gap-2">
            Public device ID
            <input
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={device}
              onChange={(e) => {
                setDevice(e.target.value.trim());
                setAgree(false);
              }}
            />
          </label>
          {device && !validID(device) && (
            <p role="alert">Use the 43-character public ID from the invited PC.</p>
          )}
        </>
      )}
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={agree}
          disabled={!host.guided && !validID(device)}
          onChange={(e) => setAgree(e.target.checked)}
        />
        I have permission to use this PC and network. I agree to these checks and data terms ({policy}) until
        the stop time.
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="primary"
          disabled={!agree || (!host.guided && !validID(device))}
          onClick={() => {
            setAgree(false);
            send(
              host.guided
                ? { action: 'accept', consent: true }
                : { action: 'approve', device, consent: true },
            );
          }}
        >
          {host.guided ? 'Accept invitation' : 'Approve pairing'}
        </button>
        <button onClick={() => send({ action: 'deny' })}>Decline</button>
      </div>
    </div>
  );
}
