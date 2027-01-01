import type {
  PilotOutcome,
  PilotSession,
  PilotReading,
} from '../../shared/contracts.ts';
import { makeRequest } from '../../shared/http.ts';
import { customerScopeValid } from '../../shared/community.ts';

export const policy = 'delhi-1';
export const ongoingPolicy = 'delhi-ongoing-1';
export const customerPolicy = 'delhi-customer-1';
export const validID = (text: string) => /^[A-Za-z0-9_-]{43}$/.test(text);
export const validHours = (start: number, end: number) =>
  Number.isInteger(start) &&
  Number.isInteger(end) &&
  start >= 0 &&
  start < end &&
  end <= 24;

const known = [
  'invited',
  'setup',
  'pairing',
  'held',
  'waiting',
  'fresh',
  'paused',
  'stale',
  'quarantined',
  'revoked',
];
const seconds = (time: unknown): time is number =>
  typeof time === 'number' &&
  Number.isSafeInteger(time) &&
  time >= 0 &&
  time < 1e11;
function reading(r: PilotReading) {
  return (
    r &&
    seconds(r.at) &&
    r.at > 0 &&
    seconds(r.firstMs) &&
    seconds(r.totalMs) &&
    r.firstMs <= r.totalMs &&
    seconds(r.status) &&
    (r.status === 0 || (r.status >= 100 && r.status < 600)) &&
    ['', 'network', 'timeout', 'dns', 'tls', 'policy', 'oversize'].includes(
      r.error,
    )
  );
}
export function parsePilot(data: unknown): PilotOutcome {
  const invalid = new Error('Unexpected pilot response.');
  if (!data || typeof data !== 'object' || !('state' in data)) throw invalid;
  if (
    data.state === 'deleted' ||
    data.state === 'denied' ||
    data.state === 'signed_out'
  )
    return { state: data.state };
  const item = data as PilotSession;
  if (
    !known.includes(item.state) ||
    typeof item.session !== 'string' ||
    !item.session ||
    !seconds(item.stop) ||
    (item.ongoing
      ? item.stop !== 0 || !item.guided || item.promotionPending
      : !item.stop) ||
    !seconds(item.expires)
  )
    throw invalid;
  if (
    [
      item.guided,
      item.ongoing,
      item.promotionPending,
      item.customerReviewOnly,
    ].some((v) => v !== undefined && typeof v !== 'boolean') ||
    (item.customerReviewOnly && !item.ongoing) ||
    (item.customerScope !== undefined &&
      (!item.ongoing || !customerScopeValid(item.customerScope)))
  )
    throw invalid;
  if (item.state === 'setup' || item.state === 'pairing') {
    if (!item.guided) throw invalid;
    return item;
  }
  if (item.state === 'invited') return item;
  for (const n of [item.accepted, item.reservedKiB, item.limitMiB])
    if (n !== undefined && !seconds(n)) throw invalid;
  if (
    !validHours(item.start, item.end) ||
    !seconds(item.lastSuccess) ||
    !seconds(item.lastAttempt) ||
    !seconds(item.next)
  )
    throw invalid;
  const recent = item.recent ?? [];
  if (!Array.isArray(recent) || !recent.every(reading)) throw invalid;
  return { ...item, recent };
}

type Change =
  | { action: 'status' }
  | { action: 'redeem'; invite: string }
  | { action: 'redeem-review'; review: string }
  | { action: 'approve'; device: string; consent: true }
  | { action: 'accept'; consent: true; policy?: typeof ongoingPolicy }
  | { action: 'promote'; consent: true; policy: typeof ongoingPolicy }
  | { action: 'decline-promotion' }
  | {
      action: 'accept-customer-scope';
      customerRevision: string;
      consent: true;
      policy: typeof customerPolicy;
    }
  | {
      action: 'decline-customer-scope' | 'withdraw-customer-scope';
      customerRevision: string;
    }
  | { action: 'connect'; locator: string }
  | { action: 'schedule'; start: number; end: number }
  | { action: 'deny' | 'pause' | 'resume' | 'revoke' | 'delete' | 'logout' };
export type Send = (change: Change) => void;

const request = makeRequest();
export async function updatePilot(
  change: Change,
  session: string | undefined,
  signal: AbortSignal,
) {
  const { action, ...body } = change;
  if (action === 'approve' && (!change.consent || !validID(change.device)))
    throw new Error('Device ID required');
  if (action === 'schedule' && !validHours(change.start, change.end))
    throw new Error('Invalid hours');
  if ((action === 'accept' || action === 'promote') && change.consent !== true)
    throw new Error('Consent required');
  if (action === 'promote' && change.policy !== ongoingPolicy)
    throw new Error('Ongoing consent required');
  if (
    action === 'accept-customer-scope' &&
    (change.policy !== customerPolicy || change.consent !== true)
  )
    throw new Error('Customer check consent required');
  if (
    'customerRevision' in change &&
    (!change.customerRevision || change.customerRevision.length > 64)
  )
    throw new Error('Current offer required');
  if (action === 'redeem-review' && !validID(change.review))
    throw new Error('Invalid probe review link');
  if (action === 'connect' && !validID(change.locator))
    throw new Error('Invalid pairing link');
  const isPublic =
    action === 'status' || action === 'redeem' || action === 'redeem-review';
  if (!isPublic && !session) throw new Error('No pilot session');
  const payload = isPublic
    ? body
    : {
        ...body,
        session,
        ...(action === 'approve' || (action === 'accept' && !change.policy)
          ? { policy }
          : {}),
      };
  const data = await request<unknown>(
    '/v1/community/browser/' + action,
    'POST',
    payload,
    AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  );
  signal.throwIfAborted();
  return parsePilot(data);
}
export function localTime(seconds: number) {
  return seconds
    ? new Date(seconds * 1000).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      })
    : 'None yet';
}
