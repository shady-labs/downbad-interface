import { useEffect, useRef, useState } from 'react';
import type { Request } from '../../shared/http.ts';
import { saveFirstPasskey, type SaveState } from './passkeySave.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';

const notes: Partial<Record<SaveState, string>> = {
  retry: 'No passkey received. Try again or continue without one.',
  duplicate: 'This device already has a passkey for this account.',
  unavailable: 'This browser couldn’t create a passkey. Try another device.',
  renew: 'That request expired. Try again.',
  signedOut:
    'This sign-in is too old to save a first passkey. Sign in again first.',
  conflict: 'This account already has a passkey. Add more from Passkeys.',
  uncertain: 'Save unconfirmed. Check Settings → Account.',
};

// Offered once, right after the first sign-in without a passkey. The API
// accepts a first passkey only within 15 minutes of that sign-in.
export function SuggestPasskey({
  request,
  reason,
  done,
}: {
  request: Request;
  reason: string;
  done(): void;
}) {
  const [outcome, setOutcome] = useState<SaveState | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    heading.current?.focus();
    return () => pending.current?.abort();
  }, []);
  async function save() {
    if (pending.current) return;
    const controller = (pending.current = new AbortController());
    setOutcome('saving');
    const result = await saveFirstPasskey(request, controller.signal);
    pending.current = null;
    if (controller.signal.aborted) return;
    if (result === 'saved') done();
    else setOutcome(result);
  }
  const saving = outcome === 'saving';
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        You’re signed in.
      </h1>
      <p>
        Save a passkey to sign in {reason}. It stays on your device or password
        manager and can’t be phished.
      </p>
      {outcome && !saving && (
        <Alert variant="destructive" role="alert">
          {notes[outcome]}
        </Alert>
      )}
      <div className="grid gap-3">
        {outcome !== 'signedOut' && outcome !== 'conflict' && (
          <Button
            type="button"
            variant="primary"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Confirm on your device…' : 'Save a passkey'}
          </Button>
        )}
        <Button type="button" variant="ghost" disabled={saving} onClick={done}>
          {outcome === null ? 'Not now' : 'Continue to dashboard'}
        </Button>
      </div>
    </>
  );
}
