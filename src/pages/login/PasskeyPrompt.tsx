import { useEffect, useState } from 'react';
import { passkeyOrigin, publicOrigin } from '../../shared/brand.ts';
import { fromWindow, prompt, ready, result } from './passkeyWindow.ts';
import { friendlyPasskeyError, requirePasskeys } from './Passkeys.tsx';
import { ActionForm } from '../../components/forms.tsx';
import { Button } from '../../ui/shadcn/button.tsx';

export default function PasskeyPrompt() {
  const [options, setOptions] =
    useState<PublicKeyCredentialRequestOptionsJSON>();
  const [adding, setAdding] = useState(false);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const opener = window.opener;
    if (!opener || window.top !== window || location.origin !== passkeyOrigin) {
      setExpired(true);
      return;
    }
    function receive(event: MessageEvent) {
      if (
        !fromWindow(event, opener, publicOrigin) ||
        event.data?.type !== prompt
      )
        return;
      const value = event.data.options;
      if (
        value?.rpId !== location.hostname ||
        value.userVerification !== 'required' ||
        typeof value.challenge !== 'string'
      )
        return;
      window.removeEventListener('message', receive);
      setAdding(event.data.purpose === 'passkeys');
      setOptions(value);
    }
    window.addEventListener('message', receive);
    opener.postMessage({ type: ready }, publicOrigin);
    const timeout = window.setTimeout(() => setExpired(true), 120000);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
    };
  }, []);
  async function confirm() {
    if (!options || expired) return;
    try {
      const publicKey = requirePasskeys().parseRequestOptionsFromJSON(options);
      const credential = await navigator.credentials.get({ publicKey });
      if (!(credential instanceof PublicKeyCredential))
        throw new Error('Choose your saved passkey.');
      window.opener?.postMessage(
        { type: result, credential: credential.toJSON() },
        publicOrigin,
      );
    } catch (err) {
      throw friendlyPasskeyError(err);
    }
  }
  return (
    <main className="max-w-[30rem] mx-auto p-6">
      <h1 className="text-[1.5rem]">
        {adding ? 'Verify your original passkey' : 'Sign in to pninefive.xyz'}
      </h1>
      {expired ? (
        <p>Start again from pninefive.xyz.</p>
      ) : (
        <>
          <p className="my-5 text-[.85rem]">
            {adding
              ? 'Confirm here to add a passkey to your account on pninefive.xyz.'
              : 'Confirm your old key here. Save a new one back on pninefive.xyz.'}
          </p>
          <ActionForm
            label={options ? 'Confirm with passkey' : 'Connecting…'}
            disabled={!options}
            submit={confirm}
          >
            {null}
          </ActionForm>
        </>
      )}
      <Button variant="ghost" className="mt-4" onClick={() => window.close()}>
        Cancel
      </Button>
    </main>
  );
}
