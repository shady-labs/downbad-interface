import { HttpError, type Request } from '../../shared/http.ts';
import { getWindowAssertion, nativeEnrollment } from './passkeyWindow.ts';

export const messages = {
  ready: 'Save a passkey to sign in directly on pninefive.xyz.',
  saving: 'Confirm on your device.',
  saved: 'Passkey saved. Use it on pninefive.xyz next time.',
  retry: 'No new passkey received. Your old key still works.',
  duplicate: 'This device already has a passkey for this account.',
  unavailable: 'This browser couldn’t create a passkey. Try another device.',
  renew: 'Verify your old key to start a fresh save.',
  verifying: 'Confirm your old passkey in the other window.',
  stopped: 'Verification stopped. Check pop-ups and try again.',
  conflict: 'Check your saved keys under Workspace & account → Passkeys.',
  uncertain: 'Save unconfirmed. Check Workspace & account → Passkeys.',
  signedOut: 'Session expired. Sign in again.',
};
export type SaveState = keyof typeof messages;

function requestFailure(error: unknown, fallback: SaveState): SaveState {
  if (error instanceof HttpError) {
    if (error.status === 401 || error.status === 403) return 'signedOut';
    if (error.status === 409) return 'conflict';
  }
  return fallback;
}

// Refresh an expired challenge using the authenticated backup flow. A browser
// must explicitly verify the original account before another creation prompt.
export async function renewUpgrade(
  request: Request,
  signal: AbortSignal,
  origin: string,
  userID: string,
) {
  try {
    const proof = await getWindowAssertion(request, signal, 'passkeys');
    const options = await request<PublicKeyCredentialCreationOptionsJSON>(
      '/app/auth/passkeys/register',
      'POST',
      proof,
      signal,
    );
    if (!nativeEnrollment(options, origin) || options.user.id !== userID)
      return { status: 'stopped' as const };
    return { status: 'ready' as const, options };
  } catch (error) {
    return { status: requestFailure(error, 'stopped') };
  }
}

export async function saveUpgrade(
  request: Request,
  signal: AbortSignal,
  create: () => Promise<RegistrationResponseJSON>,
): Promise<SaveState> {
  let credential: RegistrationResponseJSON;
  try {
    credential = await create();
    signal.throwIfAborted();
  } catch (error) {
    if (error instanceof DOMException) {
      if (error.name === 'InvalidStateError') return 'duplicate';
      if (error.name === 'NotAllowedError' || error.name === 'AbortError')
        return 'retry';
    }
    return 'unavailable';
  }
  // Once submitted, the challenge may have been consumed. Do not replay it.
  try {
    const result = await request<{ ok: boolean }>(
      '/app/auth/passkeys/verify',
      'POST',
      credential,
      signal,
    );
    return result?.ok === true ? 'saved' : 'uncertain';
  } catch (error) {
    if (error instanceof HttpError && error.status === 400) return 'renew';
    return requestFailure(error, 'uncertain');
  }
}

// An email-only account has no older key to prove, so the API accepts its
// first passkey only from a session that started moments ago.
export async function saveFirstPasskey(
  request: Request,
  signal: AbortSignal,
): Promise<SaveState> {
  let creation: PublicKeyCredentialCreationOptionsJSON;
  try {
    creation = await request<PublicKeyCredentialCreationOptionsJSON>(
      '/app/auth/passkeys/first',
      'POST',
      {},
      signal,
    );
  } catch (error) {
    return requestFailure(error, 'unavailable');
  }
  return saveUpgrade(request, signal, async () => {
    const key = window.PublicKeyCredential;
    if (!key?.parseCreationOptionsFromJSON) throw new Error();
    const saved = await navigator.credentials.create({
      publicKey: key.parseCreationOptionsFromJSON(creation),
      signal,
    });
    if (!(saved instanceof key)) throw new Error();
    return saved.toJSON() as RegistrationResponseJSON;
  });
}
