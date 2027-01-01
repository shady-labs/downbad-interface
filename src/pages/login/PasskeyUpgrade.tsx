import { useEffect, useRef, useState } from 'react';
import { nativeEnrollment } from './passkeyWindow.ts';
import {
  messages,
  renewUpgrade,
  saveUpgrade,
  type SaveState,
} from './passkeySave.ts';
import type { Request } from '../../shared/http.ts';
import { requirePasskeys } from './Passkeys.tsx';
import { Button } from '../../ui/shadcn/button.tsx';

export default function PasskeyUpgrade({
  options,
  request,
  finish,
}: {
  options: PublicKeyCredentialCreationOptionsJSON;
  request: Request;
  finish(): void;
}) {
  const [status, setStatus] = useState<SaveState>('ready');
  const pending = useRef<AbortController | null>(null);
  const current = useRef(options);
  const [retryUntil, setRetryUntil] = useState(() => Date.now() + 170_000);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = status === 'saving' || status === 'verifying';
  const renew = status === 'renew' || status === 'stopped';
  const canSave = status === 'ready' || status === 'retry';
  useEffect(() => {
    heading.current?.focus();
    return () => pending.current?.abort();
  }, []);
  useEffect(() => {
    if (status !== 'ready' && status !== 'retry') return;
    // Keep the two-minute device prompt inside the five-minute server challenge.
    const timer = setTimeout(
      () => setStatus('renew'),
      Math.max(0, retryUntil - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [status, retryUntil]);

  async function save() {
    if (pending.current || !(canSave || renew)) return;
    const { signal } = (pending.current = new AbortController());
    try {
      if (renew) {
        setStatus('verifying');
        const result = await renewUpgrade(
          request,
          signal,
          location.origin,
          options.user.id,
        );
        if (signal.aborted) return;
        if (result.options) {
          current.current = result.options;
          setRetryUntil(Date.now() + 170_000);
        }
        setStatus(result.status);
        return;
      }
      if (Date.now() >= retryUntil) {
        setStatus('renew');
        return;
      }
      setStatus('saving');
      const outcome = await saveUpgrade(request, signal, async () => {
        const creation = current.current;
        if (!nativeEnrollment(creation, location.origin)) throw new Error();
        const key = requirePasskeys();
        const saved = await navigator.credentials.create({
          publicKey: key.parseCreationOptionsFromJSON(creation),
          signal,
        });
        if (!(saved instanceof key)) throw new Error();
        return saved.toJSON() as RegistrationResponseJSON;
      });
      if (!signal.aborted) setStatus(outcome);
    } finally {
      pending.current = null;
    }
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {status === 'signedOut' ? 'Sign in again' : 'You’re signed in.'}
      </h2>
      <p className="my-5 text-[.85rem] leading-[1.6]" role="status">
        {messages[status]}
      </p>
      <div className="grid gap-3">
        {(canSave || busy || renew) && (
          <Button variant="primary" disabled={busy} onClick={save}>
            {busy
              ? 'Waiting…'
              : renew
                ? 'Verify old passkey'
                : status === 'retry'
                  ? 'Try again'
                  : 'Save passkey'}
          </Button>
        )}
        <Button
          variant={canSave || busy || renew ? 'ghost' : 'primary'}
          disabled={busy}
          onClick={finish}
        >
          {status === 'ready' || busy ? 'Not now' : 'Continue'}
        </Button>
      </div>
    </>
  );
}
