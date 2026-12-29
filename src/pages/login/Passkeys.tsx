import { useCallback, useEffect, useRef, useState } from 'react';
import { getWindowAssertion } from './passkeyWindow.ts';
import { publicOrigin } from '../../shared/brand.ts';
import { Input } from '../../ui/controls.tsx';
import { ActionForm, field } from '../../components/forms.tsx';
import { time } from '../../shared/time.ts';
import { type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';

export function PasskeyHelp() {
  return (
    <p className="hint">
      Your device or password manager saves your passkey. Sync depends on your
      provider. Without a working passkey, there is no password or email reset.
    </p>
  );
}

export function requirePasskeys() {
  const key = window.PublicKeyCredential;
  if (
    !key?.parseCreationOptionsFromJSON ||
    !key.parseRequestOptionsFromJSON ||
    !navigator.credentials
  )
    throw new Error(
      'Open pninefive in a current browser that supports passkeys.',
    );
  return key;
}

export function friendlyPasskeyError(error: unknown) {
  if (error instanceof DOMException && error.name === 'SecurityError')
    return new Error(
      'This browser may need the original sign-in page. Expand the help below.',
    );
  if (error instanceof DOMException && error.name === 'NotAllowedError')
    return new Error(
      'No passkey received. Try again or choose another device.',
    );
  if (error instanceof DOMException && error.name === 'InvalidStateError')
    return new Error(
      'That passkey may already be registered. Choose a different device or security key.',
    );
  return error;
}

export function Passkeys({
  request,
  backup = false,
}: {
  request: Request;
  backup?: boolean;
}) {
  const path = '/app/auth/passkeys/';
  const load = useCallback(
    (signal: AbortSignal) =>
      request<{
        passkeys: {
          createdAt: number;
          id?: string;
          label?: string;
          lastUsed?: number;
        }[];
      }>(path + 'list', 'POST', {}, signal),
    [request],
  );
  const { data, error, refresh } = useResource(load, 0);
  const [saved, setSaved] = useState(false);
  const [editing, edit] = useState<string>();
  const [adding, showBackup] = useState(backup);
  const addButton = useRef<HTMLButtonElement>(null);
  const editButton = useRef<HTMLButtonElement | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) editor.current?.querySelector('input')?.focus();
    else if (adding) editor.current?.focus();
  }, [editing, adding]);
  function finishEditing() {
    edit(undefined);
    editButton.current?.focus();
  }
  function finishBackup() {
    pending.current?.abort();
    showBackup(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [original, setOriginal] = useState(false);
  async function add() {
    const key = requirePasskeys();
    const { signal } = (pending.current = new AbortController());
    setSaved(false);
    try {
      let proof;
      if (original && location.origin === publicOrigin) {
        proof = await getWindowAssertion(request, signal, 'passkeys');
      } else {
        const options = await request<PublicKeyCredentialRequestOptionsJSON>(
          path + 'options',
          'POST',
          {},
          signal,
        );
        const verified = await navigator.credentials.get({
          publicKey: key.parseRequestOptionsFromJSON(options),
          signal,
        });
        if (!(verified instanceof key))
          throw new Error('Verify your current passkey to continue.');
        proof = verified.toJSON();
      }
      const creation = await request<PublicKeyCredentialCreationOptionsJSON>(
        path + 'register',
        'POST',
        proof,
        signal,
      );
      const backup = await navigator.credentials.create({
        publicKey: key.parseCreationOptionsFromJSON(creation),
        signal,
      });
      if (!(backup instanceof key)) throw new Error('No passkey was selected.');
      const response = await request<{ ok: boolean }>(
        path + 'verify',
        'POST',
        backup.toJSON(),
        signal,
      );
      if (!response?.ok)
        throw new Error(
          'Could not confirm the backup. Check your saved passkeys before retrying.',
        );
      setSaved(true);
      finishBackup();
      refresh();
    } catch (error) {
      throw friendlyPasskeyError(error);
    } finally {
      pending.current = null;
    }
  }
  return (
    <div className="dev-tools">
      {error && (
        <p role="alert">
          Couldn’t check your passkeys.{' '}
          <button className="button secondary compact" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {!adding && data && (
        <>
          <h3>Saved passkeys ({data.passkeys.length})</h3>
          {data.passkeys.map(({ id, label, createdAt, lastUsed }, index) => (
            <section key={id ?? index} className="card card-body">
              <strong>{label || 'Unnamed passkey'}</strong>
              <p>
                Created {time(createdAt)} · Last used{' '}
                {lastUsed ? time(lastUsed) : 'not recorded'}
              </p>
              {id && (!editing || editing === id) && (
                <button
                  className="button quiet compact"
                  type="button"
                  aria-expanded={editing === id}
                  onClick={(event) => {
                    if (editing === id) {
                      finishEditing();
                      return;
                    }
                    editButton.current = event.currentTarget;
                    edit(id);
                    setSaved(false);
                  }}
                >
                  Edit label
                </button>
              )}
              {id && editing === id && (
                <div ref={editor}>
                  <ActionForm
                    label="Save label"
                    close={finishEditing}
                    submit={async (form) => {
                      const response = await request<{ ok: boolean }>(
                        path + 'label',
                        'POST',
                        { id, label: field(form, 'label').trim() },
                      );
                      if (!response.ok)
                        throw new Error('Could not save this label.');
                      finishEditing();
                      refresh();
                    }}
                  >
                    <label>
                      Passkey label (optional)
                      <Input
                        name="label"
                        defaultValue={label ?? ''}
                        maxLength={48}
                        autoComplete="off"
                        placeholder="Backup security key"
                      />
                    </label>
                  </ActionForm>
                </div>
              )}
            </section>
          ))}
        </>
      )}
      {saved && <p role="status">Backup passkey saved.</p>}
      {!adding && !editing && (
        <button
          ref={addButton}
          type="button"
          className="button secondary"
          onClick={() => {
            showBackup(true);
            setSaved(false);
          }}
        >
          Add backup passkey
        </button>
      )}
      {adding && (
        <div className="dev-tools" tabIndex={-1} ref={editor}>
          <h3>Add a passkey</h3>
          {location.origin === publicOrigin && (
            <label>
              <input
                type="checkbox"
                checked={original}
                onChange={(event) => setOriginal(event.target.checked)}
              />{' '}
              Verify with my old passkey in a separate window
            </label>
          )}
          <p>
            Verify with an existing passkey first. Then save a passkey for{' '}
            {location.hostname}.
          </p>
          <PasskeyHelp />
          <ActionForm label="Verify and add" submit={add} close={finishBackup}>
            <p className="hint">
              Before replacing your device, open {location.host} in a private
              window and test signing in with the backup. Keep this session
              open.
            </p>
          </ActionForm>
        </div>
      )}
    </div>
  );
}
