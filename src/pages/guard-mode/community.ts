import type { AdminPilot } from '../../shared/contracts.ts';

export const pilotPath = '/admin/community';
export const labels = {
  invite: 'Create invite',
  promote: 'Offer ongoing hosting',
  pause: 'Pause checks',
  resume: 'Lift admin pause',
  quarantine: 'Quarantine',
  revoke: 'Revoke access',
  delete: 'Delete data',
};
export type Control = keyof typeof labels;
export function controls(pilot: AdminPilot): Control[] {
  const offer: Control[] =
    pilot.ready &&
    pilot.canPromote &&
    pilot.guided &&
    !pilot.ongoing &&
    !pilot.promotionPending
      ? ['promote']
      : [];
  switch (pilot.state) {
    case 'empty':
      return pilot.ready ? ['invite'] : [];
    case 'invited':
    case 'review':
    case 'setup':
    case 'pairing':
    case 'quarantined':
      return ['revoke'];
    case 'waiting':
    case 'fresh':
    case 'stale':
    case 'paused':
      return [...offer, 'pause', 'quarantine', 'revoke'];
    case 'held':
      return pilot.ready
        ? [...offer, 'resume', 'quarantine', 'revoke']
        : ['quarantine', 'revoke'];
    case 'revoked':
    case 'expired':
      return ['delete'];
    default:
      return [];
  }
}

export function adminChange(
  action: Control,
  revision: string,
  skipTrial = false,
) {
  if (action === 'invite')
    return { action, revision, confirmed: true, skipTrial };
  if (action === 'promote') return { action, revision, confirmed: true };
  return { action, revision };
}

export function privateLink(code?: string) {
  if (code?.length === 43 && /^[A-Za-z0-9_-]+$/.test(code))
    return 'https://pninefive.xyz/delhi/pilot#invite=' + code;
  throw new Error('Invitation unavailable.');
}

export function snapshot(pilot: AdminPilot) {
  if (
    !pilot ||
    !pilot.revision ||
    typeof pilot.revision !== 'string' ||
    [
      pilot.guided,
      pilot.ongoing,
      pilot.promotionPending,
      pilot.canPromote,
    ].some((v) => v !== undefined && typeof v !== 'boolean') ||
    (pilot.ongoing &&
      (!pilot.guided || pilot.stop !== 0 || pilot.promotionPending)) ||
    typeof pilot.ready !== 'boolean' ||
    !Array.isArray(pilot.recent) ||
    'invite' in pilot ||
    ![
      pilot.accepted,
      pilot.issued,
      pilot.failed,
      pilot.start,
      pilot.end,
      pilot.next,
      pilot.expires,
      pilot.stop,
      pilot.lastAttempt,
      pilot.lastSuccess,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    pilot.recent.length > 6 ||
    pilot.recent.some(
      (r) =>
        !r ||
        typeof r.error !== 'string' ||
        ![r.at, r.firstMs, r.totalMs, r.status].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        ),
    ) ||
    (!controls(pilot).length && pilot.state !== 'empty')
  )
    throw new Error('Unexpected pilot response.');
  return pilot;
}
