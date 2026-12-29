import { passkeyOrigin, publicOrigin } from '../../shared/brand.ts';
import type { Request } from '../../shared/http.ts';

export const promptPath = '/app?passkey-window';
export const ready = 'pninefive.passkey.ready';
export const prompt = 'pninefive.passkey.prompt';
export const result = 'pninefive.passkey.result';

export function fromWindow(
  event: MessageEvent,
  peer: Window | null,
  origin: string,
) {
  return !!peer && event.source === peer && event.origin === origin;
}

export function canRetryInWindow(error: unknown, origin: string) {
  return (
    origin === publicOrigin &&
    error instanceof DOMException &&
    (error.name === 'NotAllowedError' || error.name === 'SecurityError')
  );
}

// Open synchronously from a user's click. Only this tab issues and redeems
// the challenge. Never send cookies or the initiating tab's URL to the window.
export function getWindowAssertion(
  request: Request,
  signal: AbortSignal,
  purpose: 'login' | 'passkeys' = 'login',
): Promise<AuthenticationResponseJSON> {
  signal.throwIfAborted();
  if (location.origin !== publicOrigin)
    throw new Error('Open pninefive.xyz to continue.');
  const popup = window.open(
    passkeyOrigin + promptPath,
    '_blank',
    'popup,width=480,height=540',
  );
  if (!popup) throw new Error('Allow pop-ups for pninefive.xyz and try again.');
  const peer = popup;
  return new Promise((resolve, reject) => {
    const lifetime = new AbortController();
    let phase: 'loading' | 'waiting' | 'sent' = 'loading';
    function stop() {
      lifetime.abort();
      clearTimeout(timeout);
      clearInterval(check);
      if (!peer.closed) peer.close();
    }
    function cancel() {
      stop();
      reject(new Error('Sign-in stopped. Reopen the window to try again.'));
    }
    const timeout = window.setTimeout(cancel, 120000);
    const check = window.setInterval(() => {
      if (peer.closed) cancel();
    }, 400);
    signal.addEventListener('abort', cancel, {
      once: true,
      signal: lifetime.signal,
    });
    window.addEventListener('pagehide', cancel, {
      once: true,
      signal: lifetime.signal,
    });
    window.addEventListener(
      'message',
      async (event) => {
        if (!fromWindow(event, peer, passkeyOrigin)) return;
        if (event.data?.type === ready && phase === 'loading') {
          phase = 'waiting';
          try {
            const options =
              await request<PublicKeyCredentialRequestOptionsJSON>(
                '/app/auth/' + purpose + '/window-options',
                'POST',
                {},
                lifetime.signal,
              );
            if (lifetime.signal.aborted) return;
            phase = 'sent';
            peer.postMessage({ type: prompt, options, purpose }, passkeyOrigin);
          } catch (err) {
            stop();
            reject(err);
          }
        } else if (event.data?.type === result && phase === 'sent') {
          const credential = event.data.credential;
          stop();
          if (
            credential?.type === 'public-key' &&
            credential.response?.signature
          )
            resolve(credential);
          else
            reject(
              new Error(
                'No passkey received. Try again with the device that saved it.',
              ),
            );
        }
      },
      { signal: lifetime.signal },
    );
  });
}

// A login response must never start registration for an untrusted RP.
export function nativeEnrollment(
  options: PublicKeyCredentialCreationOptionsJSON,
  origin: string,
) {
  return (
    origin === publicOrigin &&
    options.rp?.id === new URL(publicOrigin).hostname &&
    options.authenticatorSelection?.residentKey === 'required' &&
    options.authenticatorSelection.userVerification === 'required'
  );
}
