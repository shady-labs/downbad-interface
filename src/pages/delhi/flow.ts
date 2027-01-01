import type { PilotSession } from '../../shared/contracts.ts';
import { validID } from './pilot.ts';

export type Link =
  | { kind: 'invite' | 'pair' | 'review'; value: string }
  | { kind: 'invalid' | 'plain' };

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
const windowsDigest =
  '299a9334af31a54faf8d8d34636090015b95e4ef121687236ef0d700f961d80f';
export async function matchesRelease(file: Blob) {
  if (file.size < 1 || file.size > 12 * 1024 * 1024) return false;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return (
    Array.from(new Uint8Array(digest), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('') === windowsDigest
  );
}

// The browser may be on a different machine from the probe (for example SSH).
// Keep the explicit target local to this screen; it never changes the wire grant.
export type ProbePlatform = 'windows' | 'linux-amd64' | 'linux-arm64';
export const probeCommand = (platform: ProbePlatform) =>
  platform === 'windows'
    ? '.\\pninefive-probe-windows-amd64.exe'
    : './pninefive-probe-' + platform;
