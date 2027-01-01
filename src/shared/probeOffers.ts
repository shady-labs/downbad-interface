import { communityEndpoint } from './community.ts';

export const hostOffers = '/app/api/community-offers';
export const adminOffers = '/admin/community-offers';
const states = [
  'pending',
  'accepted',
  'declined',
  'withdrawn',
  'superseded',
  'expired',
] as const;
export type Offer = {
  id: string;
  state: (typeof states)[number];
  endpoint: string | null;
  maxChecksPerHour: number | null;
  expiresAt: number | null;
};
export const offerIdentifier = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);

export function parseOffer(value: unknown): Offer {
  if (
    value &&
    typeof value === 'object' &&
    'state' in value &&
    'id' in value &&
    offerIdentifier(value.id)
  ) {
    const state = states.find((item) => item === value.state);
    const endpoint =
      'endpoint' in value ? communityEndpoint(value.endpoint) : null;
    const limit = 'maxChecksPerHour' in value ? value.maxChecksPerHour : null;
    const maxChecksPerHour =
      typeof limit === 'number' &&
      Number.isInteger(limit) &&
      limit > 0 &&
      limit <= 60
        ? limit
        : null;
    const expiresAt =
      'expiresAt' in value &&
      typeof value.expiresAt === 'number' &&
      Number.isInteger(value.expiresAt) &&
      value.expiresAt > 0 &&
      value.expiresAt < 1e11
        ? value.expiresAt
        : null;
    if (
      state &&
      (state !== 'pending' || (endpoint && maxChecksPerHour && expiresAt))
    )
      return { id: value.id, state, endpoint, maxChecksPerHour, expiresAt };
  }
  throw new Error('Invalid offer.');
}

export const scopeDescription =
  'The endpoint sees the probe’s public IP. pninefive receives status, timings and limited certificate, TLS, DNS and security header observations. The customer sees a separate comparison reading.';
