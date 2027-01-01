import { useCallback, useEffect, useRef, useState } from 'react';
import { getWindowAssertion } from './passkeyWindow.ts';
import { publicOrigin } from '../../shared/brand.ts';
import { ActionForm, field } from '../../components/forms.tsx';
import { time } from '../../shared/time.ts';
import { errorMessage, type Request } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { removeEmail, sendLink, signInEmail } from './emailLink.ts';
import {
  githubAccount,
  githubOffered,
  startGitHub,
  unlinkGitHub,
} from './githubSignIn.ts';
import { saveFirstPasskey, type SaveState } from './passkeySave.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Alert, AlertDescription } from '../../ui/shadcn/alert.tsx';
import { Card } from '../../ui/shadcn/card.tsx';
import { Checkbox } from '../../ui/shadcn/checkbox.tsx';

export function PasskeyHelp() {
  return (
    <p className="hint">
      Your device or password manager saves your passkey. Sync depends on your
      provider. Without a passkey, sign in with a link sent to your sign-in
      email. There is no password.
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
  const first = data?.passkeys.length === 0;
  async function add() {
    const key = requirePasskeys();
    const { signal } = (pending.current = new AbortController());
    setSaved(false);
    try {
      if (first) {
        const outcome = await saveFirstPasskey(request, signal);
        if (outcome !== 'saved') throw new Error(firstPasskeyNotes[outcome]);
        setSaved(true);
        finishBackup();
        refresh();
        return;
      }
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
      <SignInMethods request={request} passkeys={data?.passkeys.length} />
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Couldn’t check your passkeys.
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!adding && data && (
        <>
          <h3>
            Passkeys{' '}
            <span className="ml-1 font-normal text-muted tabular-nums">
              {data.passkeys.length}
            </span>
          </h3>
          {data.passkeys.map(({ id, label, createdAt, lastUsed }, index) => (
            <Card key={id ?? index} className="gap-2 p-4">
              <strong>{label || 'Unnamed passkey'}</strong>
              <p>
                Created {time(createdAt)} · Last used{' '}
                {lastUsed ? time(lastUsed) : 'not recorded'}
              </p>
              {id && (!editing || editing === id) && (
                <Button
                  variant="ghost"
                  size="sm"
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
                </Button>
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
                    <Label className="grid items-stretch">
                      Passkey label (optional)
                      <Input
                        name="label"
                        defaultValue={label ?? ''}
                        maxLength={48}
                        autoComplete="off"
                        placeholder="Backup security key"
                      />
                    </Label>
                  </ActionForm>
                </div>
              )}
            </Card>
          ))}
        </>
      )}
      {saved && (
        <p role="status">
          {first ? 'Passkey saved.' : 'Backup passkey saved.'}
        </p>
      )}
      {!adding && !editing && (
        <Button
          ref={addButton}
          type="button"
          variant="secondary"
          className="justify-self-start"
          onClick={() => {
            showBackup(true);
            setSaved(false);
          }}
        >
          {first ? 'Save a passkey' : 'Add backup passkey'}
        </Button>
      )}
      {adding && (
        <div className="dev-tools" tabIndex={-1} ref={editor}>
          <h3>Add a passkey</h3>
          {!first && location.origin === publicOrigin && (
            <Label>
              <Checkbox
                checked={original}
                onCheckedChange={(checked) => setOriginal(checked === true)}
              />
              Verify with my old passkey in a separate window
            </Label>
          )}
          <p>
            {first
              ? 'Save a passkey for ' +
                location.hostname +
                '. Your first passkey needs a sign-in from the last 15 minutes.'
              : 'Verify with an existing passkey first. Then save a passkey for ' +
                location.hostname +
                '.'}
          </p>
          <PasskeyHelp />
          <ActionForm
            label={first ? 'Save passkey' : 'Verify and add'}
            submit={add}
            close={finishBackup}
          >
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

const firstPasskeyNotes: Record<SaveState, string> = {
  ready: 'Try again.',
  saving: 'Confirm on your device.',
  saved: 'Passkey saved.',
  retry: 'No passkey received. Try again.',
  duplicate: 'This device already has a passkey for this account.',
  unavailable: 'This browser couldn’t create a passkey. Try another device.',
  renew: 'That request expired. Try again.',
  verifying: 'Confirm on your device.',
  stopped: 'Saving stopped. Try again.',
  conflict: 'This account already has a passkey. Refresh this list.',
  uncertain: 'Save unconfirmed. Refresh this list before trying again.',
  signedOut:
    'Sign in again with an email link, then save your first passkey within 15 minutes.',
};

// Email and GitHub are read from the session so each opening shows the current
// state, including an address confirmed in another tab. The last way to sign
// in can't be removed.
function SignInMethods({
  request,
  passkeys,
}: {
  request: Request;
  passkeys: number | undefined;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      request<unknown>('/app/auth/session', 'GET', undefined, signal),
    [request],
  );
  const { data, refresh } = useResource(load, 0);
  const [sent, setSent] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [githubFailure, setGitHubFailure] = useState('');
  if (data === undefined) return null;
  const email = signInEmail(data);
  const github = githubOffered(data) ? githubAccount(data) : null;
  const noPasskey = passkeys === 0;
  const onlyMethod =
    email.kind === 'set' && noPasskey && github?.kind !== 'set';
  const onlyGitHub =
    github?.kind === 'set' && noPasskey && email.kind !== 'set';
  return (
    <>
      {github && github.kind !== 'unsupported' && (
        <section className="grid gap-2" aria-label="GitHub">
          <h3>GitHub</h3>
          {github.kind === 'set' ? (
            <>
              <p>
                Sign in with GitHub as <bdi>@{github.login}</bdi>.
              </p>
              {onlyGitHub ? (
                <p className="text-[.8125rem] text-attention!">
                  GitHub is your only way to sign in. Save a passkey or add an
                  email before you can disconnect it.
                </p>
              ) : (
                <ActionForm
                  label="Disconnect GitHub"
                  danger
                  secondary
                  submit={async () => {
                    await unlinkGitHub(request);
                    refresh();
                  }}
                >
                  <p className="hint">
                    Disconnecting stops GitHub sign-in. Other methods keep
                    working.
                  </p>
                </ActionForm>
              )}
            </>
          ) : (
            <>
              <p>
                Connect GitHub to sign in with it. Only your public profile is
                read.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={connecting}
                onClick={() => {
                  setConnecting(true);
                  setGitHubFailure('');
                  startGitHub(request, true).catch((error: unknown) => {
                    setConnecting(false);
                    setGitHubFailure(errorMessage(error));
                  });
                }}
              >
                {connecting ? 'Opening GitHub…' : 'Connect GitHub'}
              </Button>
              {githubFailure && (
                <Alert variant="destructive" role="alert">
                  {githubFailure}
                </Alert>
              )}
            </>
          )}
        </section>
      )}
      {email.kind !== 'unsupported' && (
        <section className="grid gap-2" aria-label="Sign-in email">
          <h3>Email</h3>
          {email.kind === 'set' ? (
            <p>
              <bdi>{email.address}</bdi> can receive a one-time sign-in link.
            </p>
          ) : (
            <p>
              Add an email to sign in with a link when you don’t have your
              passkey.
            </p>
          )}
          {sent ? (
            <p role="status">
              Check <bdi>{sent}</bdi> and open the link within 15 minutes to
              confirm it.
            </p>
          ) : email.kind === 'none' || changing ? (
            <ActionForm
              label="Send confirmation link"
              close={
                email.kind === 'set' ? () => setChanging(false) : undefined
              }
              submit={async (form) => {
                const address = field(form, 'email').trim();
                await sendLink(request, address, true);
                setSent(address);
                setChanging(false);
              }}
            >
              <Label className="grid items-stretch">
                {email.kind === 'set' ? 'New email' : 'Email'}
                <Input
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  spellCheck={false}
                  placeholder="you@example.com"
                  required
                />
              </Label>
            </ActionForm>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setChanging(true)}
              >
                Change email
              </Button>
              {!onlyMethod && (
                <ActionForm
                  label="Remove email"
                  danger
                  secondary
                  submit={async () => {
                    await removeEmail(request);
                    refresh();
                  }}
                >
                  <p className="hint">
                    Removing it stops email links. Your passkeys keep working.
                  </p>
                </ActionForm>
              )}
            </div>
          )}
          {onlyMethod && (
            <p className="text-[.8125rem] text-attention!">
              This email is your only way to sign in. Save a passkey before you
              can remove it.
            </p>
          )}
        </section>
      )}
    </>
  );
}
