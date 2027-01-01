import { useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { useWindowsSupport } from './Setup.tsx';
import { probeCommand, type Link, type ProbePlatform } from './flow.ts';
import {
  localTime,
  ongoingPolicy,
  policy,
  validID,
  type Send,
} from './pilot.ts';

export function Invite({
  send,
  link,
  platform,
}: {
  send: Send;
  link: Link;
  platform: ProbePlatform;
}) {
  const [invite, setInvite] = useState('');
  const support = useWindowsSupport();
  const [confirmed, setConfirmed] = useState(false);
  const linux = platform !== 'windows';
  if (link.kind === 'review')
    return (
      <div className="grid gap-3">
        <h2>Review customer checks</h2>
        <p>
          Continue only if you opened this address from your existing probe.
          Reviewing the link restores this browser’s pilot access. You can
          decide separately whether to take on the additional checks.
        </p>
        <button
          className="primary justify-self-start"
          onClick={() => send({ action: 'redeem-review', review: link.value })}
        >
          Review scope
        </button>
      </div>
    );
  if (link.kind === 'pair')
    return (
      <div className="grid gap-3">
        <h2>Use the browser where you accepted</h2>
        <p>
          Open the invitation in this trusted browser first, then restart the
          probe. On Linux over SSH, use connect --headless and open its address
          here. Compare the code against your own terminal. Never confirm a link
          from someone else.
        </p>
      </div>
    );
  if (link.kind === 'invite')
    return (
      <div className="grid gap-4">
        <h2>Your Delhi invitation</h2>
        <p>
          Review this one-time link in a trusted browser for the invited
          computer. It expires 15 minutes after issue. You can still decline
          before setup.
        </p>
        {!linux && support === 'unsupported' ? (
          <p role="alert">
            This device isn’t supported. Open the original invitation on the
            Windows x64 PC. The link is still unused.
          </p>
        ) : (
          <>
            {!linux && support === 'unknown' && (
              <label className="flex gap-3 items-start">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                Windows Settings → System → About shows a 64-bit OS and an x64
                processor.
              </label>
            )}
            <button
              className="primary justify-self-start"
              disabled={!linux && support !== 'supported' && !confirmed}
              onClick={() => send({ action: 'redeem', invite: link.value })}
            >
              Review invite
            </button>
            <p>
              Reviewing uses the link and keeps access in this browser. Nothing
              runs on your PC yet.
            </p>
          </>
        )}
      </div>
    );
  return (
    <div className="grid gap-4">
      <h2>Open your invitation</h2>
      <p>
        Use the private link from your coordinator. Select the computer that
        will run the probe above. For Linux over SSH, this browser can stay on
        your trusted workstation. The quick test is optional.
      </p>
      <details>
        <summary>I have an older invitation code</summary>
        <div className="grid gap-4 mt-3">
          <p>
            The private code is valid once for 15 minutes. Open it on a trusted
            browser. Reviewing it won’t start a check. Keep it out of links,
            messages and screenshots.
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
            <p role="alert">
              Paste only the 43-character code. Don’t include a link or spaces.
            </p>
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

function OngoingTerms({ platform }: { platform: ProbePlatform }) {
  if (platform !== 'windows')
    return (
      <div className="grid gap-3 bg-surface p-4">
        <p>
          <strong>No end date.</strong> After the signed ongoing grant, confirm
          installation in your Linux terminal. The systemd user service runs
          while your user manager is active. Boot without login needs
          administrator-configured lingering. Use the same program to pause,
          resume or remove it.
        </p>
        <p>
          New Linux service installations enable signed worker updates from
          GitHub. Checks reserve up to 1 MiB and a download up to 12 MiB per
          day, separate from the probe budget. GitHub sees the connection IP.
          Existing installations require a local updates-on decision. Use
          updates-off to stop future downloads. The identity stays in owner-only
          files; it is not encrypted at rest.
        </p>
      </div>
    );
  return (
    <div className="grid gap-3 bg-surface p-4">
      <p>
        <strong>No end date.</strong> Approve installation as a Windows
        administrator to run in the background after restarts. Reopen the
        program to pause or uninstall anytime.
      </p>
      <p>
        Automatic signed updates from GitHub use up to 1 MiB for checks and 12
        MiB for downloads per day, separate from the probe budget. GitHub sees
        your IP.
      </p>
    </div>
  );
}

export function Promotion({
  host,
  send,
  platform,
}: {
  host: PilotSession;
  send: Send;
  platform: ProbePlatform;
}) {
  const [agree, setAgree] = useState(false);
  return (
    <section className="grid gap-3">
      <h2>Keep hosting after your trial?</h2>
      <p>
        The coordinator offered ongoing hosting. If you decline or do nothing,
        checks stop by {localTime(host.stop)}.
      </p>
      <OngoingTerms platform={platform} />
      <p>
        Same health checks and privacy terms. The 128 MiB default budget renews
        daily. Cleanup removes readings older than 48 hours. Your pairing stays
        until withdrawal. Browser controls expire 48 hours after invitation.
        Either side can end hosting.
      </p>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
        />
        I have permission for ongoing hosting and accept these terms (
        {ongoingPolicy}).
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="primary"
          disabled={!agree}
          onClick={() =>
            send({ action: 'promote', consent: true, policy: ongoingPolicy })
          }
        >
          Accept ongoing hosting
        </button>
        <button onClick={() => send({ action: 'decline-promotion' })}>
          Keep my trial
        </button>
      </div>
    </section>
  );
}

export function Consent({
  host,
  send,
  platform,
}: {
  host: PilotSession;
  send: Send;
  platform: ProbePlatform;
}) {
  const command = probeCommand(platform);
  const [device, setDevice] = useState('');
  const [agree, setAgree] = useState(false);
  return (
    <div className="grid gap-5">
      <div>
        <h2>
          {host.ongoing
            ? 'Host a background probe?'
            : 'Host one New Delhi probe?'}
        </h2>
        <p className="mt-2">
          This invite expires at {localTime(host.expires)}.
          {!host.ongoing && (
            <>
              {' '}
              New checks stop by <strong>{localTime(host.stop)}</strong>.
            </>
          )}
        </p>
      </div>
      {host.ongoing && <OngoingTerms platform={platform} />}
      {platform !== 'windows' && !host.ongoing && (
        <p>
          Keep the Linux terminal open for the trial. The identity is stored in
          owner-only files under your Linux configuration directory; it is not
          encrypted at rest. Ctrl+C stops the program.
        </p>
      )}
      <p>
        Your PC checks <code>https://pninefive.xyz/health</code> only, at most
        once every five minutes. The default budget is 128 MiB{' '}
        {host.ongoing ? 'per day' : 'for this trial'}. Metered charges may
        apply.
      </p>
      <p>
        We receive check results and pairing details, never host metrics or
        response bodies. Providers see your IP.{' '}
        {host.ongoing
          ? 'Cleanup removes readings older than 48 hours. Your pairing stays until withdrawal.'
          : 'You can stop with Ctrl+C. Records clear within 48 hours after the trial.'}
      </p>
      <details>
        <summary>Traffic, data and withdrawal</summary>
        <ul className="grid gap-3 mt-3 pl-5 list-disc">
          <li>
            {host.guided &&
              'During pairing the PC checks in every five seconds for up to five minutes. '}
            It asks for work over HTTPS about once a minute. Up to 288 checks
            per day, eight-second timeout. No inbound ports. Requests reserve 64
            KiB each, including polls. Actual usage varies.
          </li>
          <li>
            We receive a public device key, job IDs, city, policy, schedule,
            timestamps, HTTP status, timing, error category, data limit and
            reserved bytes. No public attribution. Confirm separate provider log
            and backup schedules with the coordinator.
          </li>
          <li>
            Revoke access or delete your data in this browser. Ask the
            coordinator for help if you lose access.
            {host.ongoing ? (
              ' Browser controls expire 48 hours after invitation. Either side can end hosting.'
            ) : (
              <>
                {' '}
                Stop locally by the agreed time. An offline probe may retry for
                up to 24 hours. Run <code>{command} remove</code> to remove its
                identity.
              </>
            )}
          </li>
        </ul>
      </details>
      {!host.guided && (
        <>
          {platform === 'windows' ? (
            <p>
              Use only the coordinator’s verified{' '}
              <a
                href="https://github.com/shady-labs/downbad-agent/releases/tag/probe-v0.1.0"
                target="_blank"
                rel="noopener noreferrer"
              >
                Windows x64 pilot release ↗
              </a>
              . Verify the signature using the release instructions. Stop if the
              build or verification is unavailable. Match the public ID shown by{' '}
              <code>.\pninefive-probe-windows-amd64.exe init</code>. Never paste
              a private key.
            </p>
          ) : (
            <p>
              Use the coordinator’s reviewed Linux source build and
              independently checked checksum. Run <code>{command} init</code> on
              the invited Linux computer and match its public ID here. Never
              paste a private key.
            </p>
          )}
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
            <p role="alert">
              Use the 43-character public ID from the invited PC.
            </p>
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
        I have permission to use this PC and network. I agree to{' '}
        {host.ongoing
          ? 'ongoing hosting and these data terms (' + ongoingPolicy + ').'
          : 'these checks and data terms (' + policy + ') until the stop time.'}
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="primary"
          disabled={!agree || (!host.guided && !validID(device))}
          onClick={() => {
            setAgree(false);
            send(
              host.guided
                ? {
                    action: 'accept',
                    consent: true,
                    policy: host.ongoing ? ongoingPolicy : undefined,
                  }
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
