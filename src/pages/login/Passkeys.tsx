import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getWindowAssertion } from './passkeyWindow.ts';
import { publicOrigin } from '../../shared/brand.ts';
import { ActionForm, field } from '../../components/forms.tsx';
import { dayLabel } from '../../shared/time.ts';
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
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../ui/shadcn/collapsible.tsx';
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
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) editor.current?.querySelector('input')?.focus();
    else if (adding) editor.current?.focus();
  }, [editing, adding]);
  // The Rename button is hidden while its form is open, so focus returns to
  // the new one once the row renders again.
  const list = useRef<HTMLUListElement>(null);
  function finishEditing() {
    const renamed = editing;
    edit(undefined);
    requestAnimationFrame(() => {
      list.current
        ?.querySelector<HTMLButtonElement>(
          '[data-rename="' + CSS.escape(renamed ?? '') + '"]',
        )
        ?.focus();
    });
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
  const count = data?.passkeys.length ?? 0;
  return (
    <div className="grid gap-3">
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
      <ul className="m-0 grid list-none p-0">
        <SignInMethods request={request} passkeys={data?.passkeys.length} />
        {data && (
          <MethodRow
            title={
              <>
                Passkeys{' '}
                <span className="font-normal text-muted tabular-nums">
                  {count}
                </span>
              </>
            }
            detail={
              count
                ? 'Your device confirms it’s you. No password.'
                : 'None saved. A passkey signs you in with your device.'
            }
            actions={
              !adding &&
              !editing && (
                <Button
                  ref={addButton}
                  type="button"
                  variant={count ? 'tertiary' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    showBackup(true);
                    setSaved(false);
                  }}
                >
                  {first ? 'Save a passkey' : 'Add backup'}
                </Button>
              )
            }
          >
            {count > 0 && !adding && (
              // Saved passkeys fold away; one row each when opened, so a long
              // list of devices never pushes the rest of the page down.
              <Collapsible defaultOpen={Boolean(editing) || count <= 2}>
                <DisclosureTrigger className="min-h-7 text-xs text-muted">
                  {count === 1 ? 'Saved passkey' : 'Saved passkeys'}
                </DisclosureTrigger>
                <CollapsibleContent>
                  <ul
                    ref={list}
                    className="m-0 mt-1 grid list-none gap-1.5 p-0"
                  >
                    {data.passkeys.map(
                      ({ id, label, createdAt, lastUsed }, index) => (
                        <li
                          key={id ?? index}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md bg-background px-3 py-2"
                        >
                          <span className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
                            <span className="text-[.8125rem] font-semibold">
                              {label || 'Passkey ' + (index + 1)}
                            </span>
                            <small className="text-xs text-muted">
                              Added {dayLabel(createdAt)} ·{' '}
                              {lastUsed
                                ? 'used ' + dayLabel(lastUsed)
                                : 'last use not recorded'}
                            </small>
                          </span>
                          {id && !editing && (
                            <Button
                              variant="tertiary"
                              size="sm"
                              type="button"
                              aria-label={
                                'Rename ' + (label || 'passkey ' + (index + 1))
                              }
                              data-rename={id}
                              onClick={() => {
                                edit(id);
                                setSaved(false);
                              }}
                            >
                              Rename
                            </Button>
                          )}
                          {id && editing === id && (
                            <div ref={editor} className="col-span-full">
                              <ActionForm
                                label="Save name"
                                secondary
                                close={finishEditing}
                                submit={async (form) => {
                                  const response = await request<{
                                    ok: boolean;
                                  }>(path + 'label', 'POST', {
                                    id,
                                    label: field(form, 'label').trim(),
                                  });
                                  if (!response.ok)
                                    throw new Error(
                                      'Could not save this name.',
                                    );
                                  finishEditing();
                                  refresh();
                                }}
                              >
                                <Label className="grid max-w-80 items-stretch">
                                  Name (optional)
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
                        </li>
                      ),
                    )}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            )}
            {saved && (
              <p role="status" className="m-0 text-xs text-healthy-ink">
                {first ? 'Passkey saved.' : 'Backup passkey saved.'}
              </p>
            )}
            {adding && (
              <div
                className="grid gap-2 rounded-md bg-background p-3"
                tabIndex={-1}
                ref={editor}
              >
                <h3>Add a passkey</h3>
                {!first && location.origin === publicOrigin && (
                  <Label>
                    <Checkbox
                      checked={original}
                      onCheckedChange={(checked) =>
                        setOriginal(checked === true)
                      }
                    />
                    Verify with my old passkey in a separate window
                  </Label>
                )}
                <p className="m-0 text-muted">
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
                    Before replacing your device, open {location.host} in a
                    private window and test signing in with the backup. Keep
                    this session open.
                  </p>
                </ActionForm>
              </div>
            )}
          </MethodRow>
        )}
      </ul>
    </div>
  );
}

// One way to sign in: its name and state on the left, its actions on the
// right, and any form it opens underneath across the whole row.
function MethodRow({
  title,
  detail,
  actions,
  children,
}: {
  title: ReactNode;
  detail: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0 below-28rem:grid-cols-[minmax(0,1fr)]">
      <div className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
        <h3 className="m-0 text-[.8125rem] font-semibold">{title}</h3>
        <p className="m-0 text-xs text-muted">{detail}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-1.5 below-28rem:justify-start">
        {actions}
      </div>
      {children && (
        <div className="col-span-full grid min-w-0 gap-2">{children}</div>
      )}
    </li>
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
  // A removal asks once more, in its own row, before it happens.
  const [confirming, setConfirming] = useState<'email' | 'github' | null>(null);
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
      {email.kind !== 'unsupported' && (
        <MethodRow
          title="Email"
          detail={
            email.kind === 'set' ? (
              <>
                <bdi className="text-text">{email.address}</bdi> gets one-time
                sign-in links.
              </>
            ) : (
              'Add an email to sign in with a link when your passkey isn’t at hand.'
            )
          }
          actions={
            !sent &&
            !changing &&
            confirming !== 'email' &&
            (email.kind === 'none' ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setChanging(true)}
              >
                Add email
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  onClick={() => setChanging(true)}
                >
                  Change
                </Button>
                {!onlyMethod && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirming('email')}
                  >
                    Remove
                  </Button>
                )}
              </>
            ))
          }
        >
          {sent && (
            <p role="status" className="m-0 text-xs">
              Check <bdi>{sent}</bdi> and open the link within 15 minutes to
              confirm it.
            </p>
          )}
          {!sent && changing && (
            <ActionForm
              label="Send confirmation link"
              secondary
              close={() => setChanging(false)}
              submit={async (form) => {
                const address = field(form, 'email').trim();
                await sendLink(request, address, true);
                setSent(address);
                setChanging(false);
              }}
            >
              <Label className="grid max-w-80 items-stretch">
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
          )}
          {confirming === 'email' && (
            <ActionForm
              label="Remove email"
              danger
              close={() => setConfirming(null)}
              submit={async () => {
                await removeEmail(request);
                setConfirming(null);
                refresh();
              }}
            >
              <p className="hint m-0">
                Removing it stops email links. Your passkeys keep working.
              </p>
            </ActionForm>
          )}
          {onlyMethod && (
            <p className="m-0 text-xs text-attention!">
              Your only way to sign in. Save a passkey before you can remove it.
            </p>
          )}
        </MethodRow>
      )}
      {github && github.kind !== 'unsupported' && (
        <MethodRow
          title="GitHub"
          detail={
            github.kind === 'set' ? (
              <>
                Signed in as <bdi className="text-text">@{github.login}</bdi>.
              </>
            ) : (
              'Sign in with GitHub. Only your public profile is read.'
            )
          }
          actions={
            github.kind === 'set' ? (
              !onlyGitHub &&
              confirming !== 'github' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirming('github')}
                >
                  Disconnect
                </Button>
              )
            ) : (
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
            )
          }
        >
          {github.kind === 'set' && onlyGitHub && (
            <p className="m-0 text-xs text-attention!">
              Your only way to sign in. Save a passkey or add an email before
              you can disconnect it.
            </p>
          )}
          {confirming === 'github' && (
            <ActionForm
              label="Disconnect GitHub"
              danger
              close={() => setConfirming(null)}
              submit={async () => {
                await unlinkGitHub(request);
                setConfirming(null);
                refresh();
              }}
            >
              <p className="hint m-0">
                Disconnecting stops GitHub sign-in. Other methods keep working.
              </p>
            </ActionForm>
          )}
          {githubFailure && (
            <Alert variant="destructive" role="alert">
              {githubFailure}
            </Alert>
          )}
        </MethodRow>
      )}
    </>
  );
}
