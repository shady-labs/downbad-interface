import { HttpError, type Request } from '../../shared/http.ts';

// Email sign-in: the API emails a one-time link to /app#email-sign-in=<proof>.
// The proof is taken from the address bar before rendering, kept in memory and
// used only when the person chooses to continue.

export type LinkPurpose = 'sign-in' | 'sign-up' | 'add-email';
export interface LinkPreview {
  purpose: LinkPurpose;
  /** Masked by the API, for example o•••@example.com. */
  address: string;
  /** Empty for a new account. */
  handle: string;
}
export interface LinkResult {
  purpose: LinkPurpose;
  suggestPasskey: boolean;
}

export const linkHash = '#email-sign-in=';
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const path = '/app/auth/email/';

export function linkToken(hash: string): string | null {
  if (!hash.startsWith(linkHash)) return null;
  const token = hash.slice(linkHash.length);
  return tokenPattern.test(token) ? token : null;
}

function linkPurpose(value: unknown): LinkPurpose | null {
  return value === 'sign-in' || value === 'sign-up' || value === 'add-email'
    ? value
    : null;
}

export function parsePreview(data: unknown): LinkPreview | null {
  if (!data || typeof data !== 'object') return null;
  const purpose = 'purpose' in data ? linkPurpose(data.purpose) : null;
  if (
    !purpose ||
    !('address' in data) ||
    typeof data.address !== 'string' ||
    !('handle' in data) ||
    typeof data.handle !== 'string'
  )
    return null;
  return { purpose, address: data.address, handle: data.handle };
}

export function parseResult(data: unknown): LinkResult | null {
  if (!data || typeof data !== 'object' || !('ok' in data) || data.ok !== true)
    return null;
  const purpose = 'purpose' in data ? linkPurpose(data.purpose) : null;
  if (!purpose) return null;
  return {
    purpose,
    suggestPasskey: 'suggestPasskey' in data && data.suggestPasskey === true,
  };
}

/** Signed out, this signs in or creates an account; signed in, it adds the address. */
export async function sendLink(
  request: Request,
  email: string,
  signedIn: boolean,
) {
  await request<unknown>(path + (signedIn ? 'add' : 'request'), 'POST', {
    email,
  });
}

/** null when the link was used, expired or never existed. */
export async function previewLink(
  request: Request,
  token: string,
  signal: AbortSignal,
): Promise<LinkPreview | null> {
  try {
    const preview = parsePreview(
      await request<unknown>(path + 'preview', 'POST', { token }, signal),
    );
    if (!preview) throw new Error('Link check unavailable. Try again.');
    return preview;
  } catch (error) {
    if (error instanceof HttpError && error.status === 400) return null;
    throw error;
  }
}

export async function followLink(
  request: Request,
  token: string,
  account: { name: string; handle: string } | null,
): Promise<LinkResult> {
  const result = parseResult(
    await request<unknown>(path + 'use', 'POST', { token, ...account }),
  );
  if (!result) throw new Error('Couldn’t confirm the result. Try again.');
  return result;
}

export async function removeEmail(request: Request) {
  await request<unknown>(path + 'remove', 'POST', {});
}

export type SignInEmail =
  { kind: 'unsupported' } | { kind: 'none' } | { kind: 'set'; address: string };

/** Reads the account's sign-in email from a session; older APIs omit it. */
export function signInEmail(session: unknown): SignInEmail {
  if (
    !session ||
    typeof session !== 'object' ||
    !('user' in session) ||
    !session.user ||
    typeof session.user !== 'object' ||
    !('email' in session.user)
  )
    return { kind: 'unsupported' };
  const { email } = session.user;
  return typeof email === 'string' && email
    ? { kind: 'set', address: email }
    : { kind: 'none' };
}
