import { communityEndpoint } from '../../shared/community.ts';
import {
  parseOffer,
  offerIdentifier,
  type Offer,
} from '../../shared/probeOffers.ts';

const deliveries = ['queued', 'accepted', 'failed', 'cancelled'] as const;
export type EligibleProbe = {
  id: string;
  recipientReady: boolean;
  legacyAccepted: boolean;
  offer: (Offer & { delivery: (typeof deliveries)[number] }) | null;
};
function parseProbe(value: unknown): EligibleProbe {
  if (
    !value ||
    typeof value !== 'object' ||
    !('id' in value) ||
    !(value.id === 'pilot' || offerIdentifier(value.id)) ||
    !('recipientReady' in value) ||
    typeof value.recipientReady !== 'boolean'
  )
    throw new Error('Unknown host');
  const base = {
    id: value.id,
    recipientReady: value.recipientReady,
    legacyAccepted: 'legacyAccepted' in value && value.legacyAccepted === true,
  };
  if (!('offer' in value) || !value.offer) return { ...base, offer: null };
  const candidate = value.offer;
  if (typeof candidate === 'object' && 'delivery' in candidate) {
    const delivery = deliveries.find((d) => candidate.delivery === d);
    if (delivery)
      return { ...base, offer: { ...parseOffer(candidate), delivery } };
  }
  throw new Error('Unexpected delivery state.');
}
export function parseOffers(value: unknown) {
  if (
    value &&
    typeof value === 'object' &&
    'endpoint' in value &&
    'maxChecksPerHour' in value &&
    typeof value.maxChecksPerHour === 'number' &&
    'emailReady' in value &&
    typeof value.emailReady === 'boolean' &&
    'probes' in value &&
    Array.isArray(value.probes)
  ) {
    const endpoint = communityEndpoint(value.endpoint);
    const maxChecksPerHour = value.maxChecksPerHour;
    if (
      value.endpoint === '' ||
      (endpoint &&
        Number.isInteger(maxChecksPerHour) &&
        maxChecksPerHour > 0 &&
        maxChecksPerHour <= 60)
    )
      return {
        endpoint,
        maxChecksPerHour,
        emailReady: value.emailReady,
        probes: value.probes.map(parseProbe),
      };
  }
  throw new Error('Invalid customer offers');
}
export type Offers = ReturnType<typeof parseOffers>;
export function offerCommand(data: Offers, probe: EligibleProbe) {
  const { endpoint, maxChecksPerHour } = data;
  if (
    !endpoint ||
    !data.emailReady ||
    !probe.recipientReady ||
    probe.legacyAccepted
  )
    return null;
  const base = { probe: probe.id, endpoint, maxChecksPerHour };
  const { offer } = probe;
  if (
    offer &&
    offer.endpoint === endpoint &&
    offer.maxChecksPerHour === maxChecksPerHour
  ) {
    if (offer.state === 'pending')
      return { ...base, action: 'resend', id: offer.id };
    if (offer.state !== 'expired' && offer.state !== 'superseded') return null;
  }
  return { ...base, action: 'send' };
}
