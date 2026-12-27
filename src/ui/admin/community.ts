import type { AdminPilot } from '../shared/contracts.ts';

export const pilotPath = '/admin/community';
export const labels = {
  invite: 'Create invite', pause: 'Pause checks', resume: 'Lift admin pause',
  quarantine: 'Quarantine', revoke: 'Revoke access', delete: 'Delete data',
};
export type Control = keyof typeof labels;
export function controls(pilot: AdminPilot): Control[] {
  switch (pilot.state) {
    case 'empty': return pilot.ready ? ['invite'] : [];
    case 'invited': case 'review': case 'setup': case 'pairing': case 'quarantined': return ['revoke'];
    case 'waiting': case 'fresh': case 'stale': case 'paused': return ['pause', 'quarantine', 'revoke'];
    case 'held': return pilot.ready ? ['resume', 'quarantine', 'revoke'] : ['quarantine', 'revoke'];
    case 'revoked': case 'expired': return ['delete'];
    default: return [];
  }
}

// The trial always uses India Standard Time, even in a coordinator's browser abroad.
export function istInput(seconds: number) {
  return new Date((seconds + 19800) * 1000).toISOString().slice(0, 16);
}

export function agreedStop(input: string, now: number) {
  const stop = Date.parse(input + ':00+05:30') / 1000;
  return Number.isInteger(stop) && istInput(stop) === input && stop > now + 900 && stop <= now + 86400
    ? stop : undefined;
}

export function privateLink(code?: string) {
  if (code?.length === 43 && /^[A-Za-z0-9_-]+$/.test(code))
    return 'https://pninefive.xyz/delhi/pilot#invite=' + code;
  throw new Error('Invitation unavailable.');
}

export function snapshot(pilot: AdminPilot) {
  if (!pilot || !pilot.revision || typeof pilot.revision !== 'string' ||
      typeof pilot.ready !== 'boolean' || !Array.isArray(pilot.recent) || 'invite' in pilot ||
      ![pilot.accepted, pilot.issued, pilot.failed, pilot.start, pilot.end, pilot.next, pilot.expires,
        pilot.stop, pilot.lastAttempt, pilot.lastSuccess].every(n => Number.isSafeInteger(n) && n >= 0) ||
      pilot.recent.length > 6 || pilot.recent.some(r => !r || typeof r.error !== 'string' ||
        ![r.at, r.firstMs, r.totalMs, r.status].every(n => Number.isSafeInteger(n) && n >= 0)) ||
      (!controls(pilot).length && pilot.state !== 'empty'))
    throw new Error('Unexpected pilot response.');
  return pilot;
}
