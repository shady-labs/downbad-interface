import { offerIdentifier } from '../../shared/probeOffers.ts';
import { validID } from './pilot.ts';

export type Destination =
  | { kind: 'offer'; id: string }
  | { kind: 'link'; proof: string | null }
  | { kind: 'invalid' };
export function offerLink(hash: string): Destination {
  const id = hash.slice(7);
  if (hash.startsWith('#offer=') && offerIdentifier(id))
    return { kind: 'offer', id };
  if (hash === '#link') return { kind: 'link', proof: null };
  if (hash.startsWith('#link=') && validID(hash.slice(6)))
    return { kind: 'link', proof: hash.slice(6) };
  return { kind: 'invalid' };
}
