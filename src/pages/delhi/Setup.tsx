import { useEffect, useRef, useState } from 'react';
import type { PilotSession } from '../../shared/contracts.ts';
import { localTime, type Send } from './pilot.ts';
import {
  matchesRelease,
  windowsSupport,
  probeCommand,
  type Link,
  type ProbePlatform,
} from './flow.ts';

const executable = 'pninefive-probe-windows-amd64.exe';
const downloads =
  'https://github.com/shady-labs/downbad-agent/releases/download/probe-v0.3.0/';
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
    return <LinuxSetup platform={platform} ongoing={Boolean(ongoing)} />;
  if (support === 'checking') return <p>Checking Windows compatibility…</p>;
  if (support === 'unsupported')
    return (
      <p role="alert">
        This pilot requires a Windows x64 PC. If you opened the invite on
        another device, ask the coordinator for a new one.
      </p>
    );
  return (
    <>
      <div className="grid gap-3">
        <h2>1. Get the Windows probe</h2>
        <p>
          Windows x64 · v0.3.0 ·{' '}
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
          <h2>Is this your PC?</h2>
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
            Confirm this PC
          </button>
        </div>
      ) : pairedElsewhere ? (
        <div className="grid gap-3">
          <h2>Connecting your PC…</h2>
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

function LinuxSetup({
  platform,
  ongoing,
}: {
  platform: ProbePlatform;
  ongoing: boolean;
}) {
  const command = probeCommand(platform);
  return (
    <div className="grid gap-3 min-w-0">
      <h2>Run the Linux foreground probe</h2>
      <p>
        Use a regular account on the invited Linux computer. Run{' '}
        <code>uname -m</code>: x86_64 needs Linux x64; aarch64 needs Linux
        ARM64. No root access is needed.{' '}
        {ongoing
          ? 'Ongoing hosting uses your systemd user manager and signed automatic worker updates.'
          : 'Keep the terminal open during the trial. No service or automatic updates.'}
      </p>
      <p>
        Obtain the coordinator’s verified Linux release or reviewed source
        build, matching checksum and verification instructions through a trusted
        channel. Do not use the monitoring agent or the Windows executable.
      </p>
      <details>
        <summary>Build from reviewed source</summary>
        <p>
          From the coordinator’s reviewed pninefive agent checkout, with the Go
          version in go.mod, run{' '}
          <code>bash scripts/build-probe.sh /tmp/pninefive-probe linux</code>.
          This embeds the coordinator public key and produces both Linux
          architectures and SHA256SUMS. On the Linux computer, run{' '}
          <code>sha256sum -c SHA256SUMS</code> in the build folder before
          launching. Compare the checksum through the trusted channel too.
        </p>
      </details>
      <h3>Connect from your terminal</h3>
      <pre
        className="bg-background p-3 overflow-x-auto"
        tabIndex={0}
      >{`chmod 700 ${command}\n${command} connect --headless`}</pre>
      <p>
        Keep stdin and stdout attached to the terminal; do not pipe or log
        pairing output. Open the displayed pninefive.xyz address in this trusted
        browser, compare all eight characters with your terminal, then confirm.
        The address expires in five minutes. Never use an address someone else
        sent you.
      </p>
      <p>
        {ongoing
          ? 'After matching, type yes at the local installation prompt to install the systemd user service. It runs while the user manager is active; boot without login needs administrator-configured lingering. Use status to check the service, pause to stop and remove to uninstall. Signed worker updates can be disabled locally with updates-off. Existing installations opt in with updates-on after upgrading their supervisor.'
          : 'Ctrl+C stops checks.'}{' '}
        Reopen the same build with <code>{command} run</code> after pairing.
        Local state stays in your private Linux configuration directory.{' '}
        {ongoing
          ? 'The budget renews daily; reconnecting does not reset cadence.'
          : 'Reconnecting does not reset the 24-hour deadline or budget.'}
      </p>
    </div>
  );
}
