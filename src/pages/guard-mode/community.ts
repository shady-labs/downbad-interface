import type { AdminPilot } from '../../shared/contracts.ts';
import {
  communityEndpoint,
  customerScopeValid,
} from '../../shared/community.ts';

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
      pilot.customerControls,
      pilot.customerDispatchOpen,
      pilot.customerReviewEmailReady,
    ].some((v) => v !== undefined && typeof v !== 'boolean') ||
    (pilot.customerReviewEmail !== undefined &&
      !['queued', 'accepted', 'failed', 'cancelled'].includes(
        pilot.customerReviewEmail,
      )) ||
    (pilot.customerScope !== undefined &&
      (!pilot.ongoing || !customerScopeValid(pilot.customerScope))) ||
    (pilot.customerProject !== undefined &&
      (!pilot.customerProject ||
        typeof pilot.customerProject.workspace !== 'string' ||
        !pilot.customerProject.workspace ||
        !communityEndpoint(pilot.customerProject.endpoint))) ||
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

export async function customerProof(workspace: string, target: string) {
  const endpoint = communityEndpoint(target);
  const id = workspace.trim();
  if (!endpoint || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) return null;
  const url = new URL(endpoint);
  if (!['/health', '/healthz', '/readyz'].includes(url.pathname)) return null;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(id + '\n' + endpoint),
  );
  const value = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return {
    workspace: id,
    endpoint,
    name: '_pninefive-delhi.' + url.hostname,
    value: 'pninefive-delhi=' + value,
  };
}
