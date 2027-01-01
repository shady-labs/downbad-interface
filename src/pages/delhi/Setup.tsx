import { useEffect, useRef, useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { localTime, type Send } from './pilot.ts';
import {
  matchesRelease,
  windowsSupport,
  probeCommand,
  probeRelease,
  type Link,
  type ProbePlatform,
} from './flow.ts';

const windows = probeRelease('windows');
const { filename: executable, directory: downloads } = windows;
const instructions = `& {
$ErrorActionPreference = 'Stop'
$probe = "${executable}"
$hash = (Get-FileHash -Algorithm SHA256 $probe -ErrorAction Stop).Hash.ToLowerInvariant()
if ((Get-Content SHA256SUMS -Raw -ErrorAction Stop).Trim() -cne "$hash  $probe") { throw "Checksum mismatch" }
cosign verify-blob --bundle "$probe.sigstore.json" --certificate-identity "https://github.com/shady-labs/downbad-agent/.github/workflows/probe.yml@refs/heads/master" --certificate-oidc-issuer "https://token.actions.githubusercontent.com" $probe
if ($LASTEXITCODE -ne 0) { throw "Publisher verification failed" }
}`;

function Verification() {
  const [copy, setCopy] = useState('');
  const [result, setResult] = useState<'checking' | 'good' | 'bad'>();
  const attempt = useRef(0);
  async function check(file?: File) {
    const id = ++attempt.current;
    if (!file) {
      setResult(undefined);
      return;
    }
    setResult('checking');
    const matches = await matchesRelease(file).catch(() => false);
    if (attempt.current === id) setResult(matches ? 'good' : 'bad');
  }
  const block = useRef<HTMLPreElement>(null);
  return (
    <div className="grid gap-3 min-w-0">
      <h3>2. Verify the download</h3>
      <label className="grid gap-2">
        Select the downloaded .exe to compare it with the signed release. This
        happens on your PC. Nothing is uploaded.
        <input
          className="w-full min-w-0"
          type="file"
          accept=".exe"
          onChange={(e) => void check(e.currentTarget.files?.[0])}
        />
      </label>
      <div role="status">
        {result === 'checking' && 'Checking…'}
        {result === 'good' &&
          'File matches the verified Windows release. You can open this copy.'}
        {result === 'bad' &&
          'Stop. We couldn’t verify this file. Don’t open it. Check the download or contact the coordinator.'}
      </div>
      <details>
        <summary>Verify the publisher independently with Cosign</summary>
        <p>
          Save the{' '}
          <a href={downloads + 'SHA256SUMS'} rel="noreferrer">
            checksums
          </a>{' '}
          and{' '}
          <a href={downloads + executable + '.sigstore.json'} rel="noreferrer">
            signature
          </a>{' '}
          alongside the program. Keep the filenames unchanged.
        </p>
        <p>
          Open PowerShell in that folder. With a trusted copy of{' '}
          <a
            href="https://docs.sigstore.dev/cosign/system_config/installation/"
            target="_blank"
            rel="noreferrer"
          >
            Cosign v3
          </a>
          , run this check. It verifies the file and publisher without launching
          anything.
        </p>
        <details>
          <summary>Show PowerShell commands</summary>
          <pre ref={block} className="mt-3 bg-background p-3" tabIndex={0}>
            {instructions}
          </pre>
        </details>
        <button
          className="justify-self-start"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(instructions);
              setCopy('Commands copied.');
            } catch {
              const details = block.current?.closest('details');
              if (details) details.open = true;
              block.current?.focus();
              setCopy('Select and copy the commands above.');
            }
          }}
        >
          Copy verification commands
        </button>
        {copy && <p role="status">{copy}</p>}
        <p>
          Continue only if you see <strong>Verified OK</strong> and no errors.
          If blocked, stop and contact the coordinator. Keep Windows protections
          on.
        </p>
      </details>
    </div>
  );
}

export function useWindowsSupport() {
  const [support, setSupport] = useState<
    'checking' | 'unknown' | 'supported' | 'unsupported'
  >('checking');
  useEffect(() => {
    let active = true;
    const hints = (
      navigator as Navigator & {
        userAgentData?: Parameters<typeof windowsSupport>[1];
      }
    ).userAgentData;
    windowsSupport(navigator.userAgent, hints).then((result) => {
      if (active) setSupport(result);
    });
    return () => {
      active = false;
    };
  }, []);
  return support;
}

export function Download({
  ongoing,
  upgrade = false,
  platform = 'windows',
}: {
  ongoing?: boolean;
  upgrade?: boolean;
  platform?: ProbePlatform;
}) {
  const support = useWindowsSupport();
  const [confirmed, setConfirmed] = useState(false);
  if (platform !== 'windows')
    return <UnixSetup platform={platform} ongoing={Boolean(ongoing)} />;
  if (support === 'checking') return <p>Checking Windows compatibility…</p>;
  if (support === 'unsupported')
    return (
      <p role="alert">
        Use a Windows x64 PC for this download. Choose Linux or macOS above if
        that is the computer running the probe.
      </p>
    );
  return (
    <>
      <div className="grid gap-3">
        <h2>1. Get the Windows probe</h2>
        <p>
          Windows x64 · {windows.tag.replace('probe-', '')} ·{' '}
          {ongoing
            ? 'Windows approval required to install the background service.'
            : 'Portable trial. No admin access needed.'}
        </p>
        {support === 'unknown' && (
          <label className="flex gap-3 items-start">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Windows Settings → System → About lists a 64-bit OS and an x64
            processor.
          </label>
        )}
        {(support === 'supported' || confirmed) && (
          <a
            className="probe-download justify-self-start"
            href={downloads + executable}
            rel="noreferrer"
          >
            Download Windows x64 ↓
          </a>
        )}
      </div>
      {(support === 'supported' || confirmed) && (
        <>
          <Verification />
          <div className="grid gap-2">
            <h3>3. Open the verified program</h3>
            <p>
              {upgrade && 'Stop the old probe with Ctrl+C. '}After verification,
              double-click <code>{executable}</code>.
              {upgrade
                ? ' Use the same Windows account to keep your pairing.'
                : ' Keep it open and confirm the matching code in the browser profile that accepted the invite.'}
            </p>
            {!upgrade && <p>Never share the code or copy the address.</p>}
            {ongoing && (
              <p>
                When prompted, choose <strong>Yes</strong> to install the
                background probe and approve Windows as the same administrator.
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}

export function Setup({
  host,
  link,
  send,
  platform,
}: {
  host: PilotSession;
  link: Link;
  send: Send;
  platform: ProbePlatform;
}) {
  const pairedElsewhere = host.state === 'pairing';
  return (
    <div className="grid gap-5 min-w-0">
      {link.kind === 'pair' ? (
        <div className="grid gap-4">
          <h2>Is this your computer?</h2>
          <p>
            Compare all eight characters with the code in the program you just
            opened on the invited computer. For SSH, compare with your own
            authenticated terminal.
          </p>
          <code className="match-code">{link.value.slice(0, 8)}</code>
          <p>
            If you didn’t open the program yourself or the codes differ, close
            this tab. Never confirm a code someone sent you.
          </p>
          {pairedElsewhere && (
            <p role="alert">Confirming replaces the pending connection.</p>
          )}
          <button
            className="primary justify-self-start"
            onClick={() => send({ action: 'connect', locator: link.value })}
          >
            Confirm this computer
          </button>
        </div>
      ) : pairedElsewhere ? (
        <div className="grid gap-3">
          <h2>Connecting your computer…</h2>
          <p>
            Keep the program open while the probe checks in. This page updates
            automatically. If the connection expires, reopen the verified
            program.
          </p>
        </div>
      ) : (
        <Download ongoing={host.ongoing} platform={platform} />
      )}
      <p>Complete setup before {localTime(host.expires)}.</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => send({ action: 'status' })}>Refresh</button>
        <button onClick={() => send({ action: 'deny' })}>Decline</button>
      </div>
    </div>
  );
}

function UnixSetup({
  platform,
  ongoing,
}: {
  platform: ProbePlatform;
  ongoing: boolean;
}) {
  const command = probeCommand(platform);
  const release = probeRelease(platform);
  const mac = release.os === 'macOS';
  const setup = [
    'chmod 700 ' + command,
    command + ' connect' + (mac ? '' : ' --headless'),
  ].join('\n');
  return (
    <div className="grid gap-3 min-w-0">
      <h2>1. Get the {release.label} probe</h2>
      <p>
        On the invited computer, use <code>uname -m</code> to check the
        architecture.{' '}
        {mac
          ? 'Choose Intel for x86_64 or Apple silicon for arm64.'
          : 'Choose x64 for x86_64 or ARM64 for aarch64.'}
      </p>
      <a
        className="probe-download justify-self-start"
        href={release.directory + release.filename}
        rel="noreferrer"
      >
        Download {release.label} ↓
      </a>
      <h3>2. Verify the download</h3>
      <p>
        Save the{' '}
        <a href={release.directory + 'SHA256SUMS'} rel="noreferrer">
          checksums
        </a>{' '}
        and{' '}
        <a
          href={release.directory + release.filename + '.sigstore.json'}
          rel="noreferrer"
        >
          signature
        </a>{' '}
        next to the program. Follow the{' '}
        <a href={release.guide} rel="noreferrer">
          release verification steps
        </a>{' '}
        before running it.
      </p>
      <h3>3. Connect from your terminal</h3>
      <pre className="bg-background p-3 overflow-x-auto" tabIndex={0}>
        {setup}
      </pre>
      <p>
        {mac
          ? 'Use Terminal on the Mac. For SSH, add --headless and open the address it displays in your trusted browser.'
          : 'Open the displayed pninefive.xyz address in your trusted browser.'}{' '}
        Compare all eight characters with your own terminal before confirming.
        The address expires in five minutes. Keep the pairing output private.
      </p>
      <p>
        {ongoing
          ? mac
            ? 'After pairing, type yes at the local installation prompt. The login service runs while you are signed in. Verify and install future updates manually.'
            : 'After pairing, type yes at the local installation prompt. The systemd user service runs while your user manager is active. Use updates-off to disable signed automatic updates.'
          : 'Keep the terminal open during your trial. Ctrl+C stops checks.'}
      </p>
    </div>
  );
}
