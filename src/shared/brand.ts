export const publicOrigin = 'https://pninefive.xyz';
// Existing credentials are bound to this RP. Never derive either origin from a query parameter.
export const passkeyOrigin = 'https://overline-pilot.vercel.app';
export const brandName = 'pninefive';
export const brandTagline =
  'Monitor uptime and server health, get alerts and share status updates with pninefive.';

// Only remap the hosted pilot. A self-hosted dashboard always points to itself.
export function shareOrigin(origin: string): string {
  return origin === passkeyOrigin ? publicOrigin : origin;
}
