import type { PilotSession } from '../../shared/contracts.ts';
import { validID } from './pilot.ts';

export type Link =
  | { kind: 'invite' | 'pair' | 'review'; value: string }
  | { kind: 'invalid' | 'plain' };

export function isReviewEntry(
  link: Link,
  invitationEntry: boolean,
  needsSession: boolean,
) {
  return (
    link.kind === 'review' ||
    (link.kind === 'plain' && !invitationEntry && needsSession)
  );
}

export function parseLink(hash: string): Link {
  if (!hash) return { kind: 'plain' };
  const value = hash.slice(hash.indexOf('=') + 1);
  if (validID(value)) {
    if (hash.startsWith('#invite=')) return { kind: 'invite', value };
    if (hash.startsWith('#pair=')) return { kind: 'pair', value };
    if (hash.startsWith('#review=')) return { kind: 'review', value };
  }
  return { kind: 'invalid' };
}

export function stage(host: PilotSession | undefined, link: Link) {
  if (!host || host.state === 'invited') return 2;
  if (host.state === 'setup' && link.kind !== 'pair') return 3;
  if (
    host.state === 'setup' ||
    host.state === 'pairing' ||
    host.state === 'waiting'
  )
    return 4;
  return 5;
}

interface ClientHints {
  platform?: string;
  getHighEntropyValues?: (
    hints: string[],
  ) => Promise<{ architecture?: string; bitness?: string }>;
}

// Hints are local, optional and can be reduced by browser privacy settings.
export async function windowsSupport(ua: string, hints?: ClientHints) {
  const windows = hints?.platform
    ? hints.platform === 'Windows'
    : /Windows NT/.test(ua);
  if (!windows || /Windows Phone|ARM64|aarch64/i.test(ua)) return 'unsupported';
  try {
    const bits = await hints?.getHighEntropyValues?.([
      'architecture',
      'bitness',
    ]);
    if (bits?.architecture && bits.bitness) {
      return bits.architecture === 'x86' && bits.bitness === '64'
        ? 'supported'
        : 'unsupported';
    }
  } catch {
    /* The volunteer can confirm the system type in Settings. */
  }
  return 'unknown';
}

// Pin only after the signed draft was verified and an independent build matched.
// Never upload a selected file or trust a digest supplied by its download link.
export async function matchesRelease(file: Blob) {
  if (file.size < 1 || file.size > 12 * 1024 * 1024) return false;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return (
    Array.from(new Uint8Array(digest), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('') === probePlatforms.windows.sha256
  );
}

// The browser may be on a different machine from the probe (for example SSH).
// Keep the explicit target local to this screen; it never changes the wire grant.
export const probePlatforms = {
  windows: {
    label: 'Windows x64',
    os: 'Windows',
    tag: 'probe-v0.5.0',
    sha256: '5e5de7788a4bfcf3da45f9f882a7c6ca8b2618fb4e880a20a38cb006f1220659',
  },
  'linux-amd64': {
    label: 'Linux x64',
    os: 'Linux',
    tag: 'probe-linux-v0.3.0',
    sha256: 'c0612a36492b900ba310a37bad233cdc9e858ef8c263b2ad80f64d972eedb439',
  },
  'linux-arm64': {
    label: 'Linux ARM64',
    os: 'Linux',
    tag: 'probe-linux-v0.3.0',
    sha256: '67a40cdac417fb5a75da1a063c526cd7e689c162de04961088bfdaa84cbea05d',
  },
  'darwin-amd64': {
    label: 'macOS Intel',
    os: 'macOS',
    tag: 'probe-macos-v0.2.0',
    sha256: 'fe98b8a23d3f49924e9040d74686bde6b0f90e1b0b194efd462d58f44ed1ec6d',
  },
  'darwin-arm64': {
    label: 'macOS Apple silicon',
    os: 'macOS',
    tag: 'probe-macos-v0.2.0',
    sha256: 'e1955e980f573042ac7f166dc0b7ee647e6667bb4d28217f29bf542adf9d6141',
  },
} as const;
export type ProbePlatform = keyof typeof probePlatforms;
export const isProbePlatform = (value: string): value is ProbePlatform =>
  Object.hasOwn(probePlatforms, value);
const releases = 'https://github.com/shady-labs/downbad-agent/releases/';
export function probeRelease(platform: ProbePlatform) {
  const { tag, label, os } = probePlatforms[platform];
  const filename =
    platform === 'windows'
      ? 'pninefive-probe-windows-amd64.exe'
      : 'pninefive-probe-' + platform;
  const directory = `${releases}download/${tag}/`;
  return {
    tag,
    label,
    os,
    filename,
    directory,
    guide: `${releases}tag/${tag}`,
  };
}
export const probeCommand = (platform: ProbePlatform) =>
  platform === 'windows'
    ? '.\\' + probeRelease(platform).filename
    : './' + probeRelease(platform).filename;

export function probeReviewCommand(platform: ProbePlatform): string {
  const { directory, filename, os } = probeRelease(platform);
  const url = directory + filename;
  const { sha256 } = probePlatforms[platform];
  if (os === 'Windows') {
    return `& {
  $ErrorActionPreference = 'Stop'
  $dir = Join-Path ([IO.Path]::GetTempPath()) ('pninefive-review-' + [guid]::NewGuid())
  $probe = Join-Path $dir '${filename}'
  New-Item -ItemType Directory -Path $dir | Out-Null
  try {
    Invoke-WebRequest -UseBasicParsing -Uri '${url}' -OutFile $probe
    if ((Get-FileHash -LiteralPath $probe -Algorithm SHA256).Hash -ne '${sha256}') {
      throw 'Probe checksum mismatch.'
    }
    & $probe review-customer-scope
  } finally {
    Remove-Item -LiteralPath $probe, $dir -Force -ErrorAction SilentlyContinue
  }
}`;
  }
  const checksum = os === 'Linux' ? 'sha256sum' : 'shasum -a 256';
  return `sh -c '
  set -eu
  dir=$(mktemp -d)
  probe="$dir/$2"
  trap "rm -f \\"\\$probe\\"; rmdir \\"\\$dir\\"" 0
  curl -qfsSL --proto "=https" --proto-redir "=https" "$1" -o "$probe"
  printf "%s  %s\\n" "$3" "$probe" | ${checksum} -c -
  chmod 700 "$probe"
  "$probe" review-customer-scope
' pninefive-review '${url}' '${filename}' '${sha256}'`;
}
