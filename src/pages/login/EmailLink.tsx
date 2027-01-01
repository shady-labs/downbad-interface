import { useEffect, useMemo, useRef, useState } from 'react';
import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { ActionForm, field } from '../../components/forms.tsx';
import { Input } from '../../ui/controls.tsx';
import { useDocumentTheme } from '../../shared/preferences.ts';
import { errorMessage, makeRequest } from '../../shared/http.ts';
import {
  followLink,
  linkToken,
  previewLink,
  type LinkPreview,
  type LinkPurpose,
} from './emailLink.ts';
import { saveFirstPasskey, type SaveState } from './passkeySave.ts';

type View =
  | { step: 'checking' }
  | { step: 'unavailable' }
  | { step: 'failed'; message: string }
  | { step: 'ready'; preview: LinkPreview }
  | { step: 'confirmed' }
  | { step: 'suggest'; saving: SaveState | null };

const headings: Record<LinkPurpose, string> = {
  'sign-in': 'Sign in to pninefive?',
  'sign-up': 'Create your account',
  'add-email': 'Use this email to sign in?',
};

const saveNotes: Partial<Record<SaveState, string>> = {
  saving: 'Confirm on your device.',
  retry: 'No passkey received. Try again or continue without one.',
  duplicate: 'This device already has a passkey for this account.',
  unavailable: 'This browser couldn’t create a passkey. Try another device.',
  renew: 'That request expired. Try again.',
  signedOut:
    'This sign-in is too old to save a first passkey. Request a new email link.',
  conflict: 'This account already has a passkey. Add more from Passkeys.',
  uncertain: 'Save unconfirmed. Check Workspace & account → Passkeys.',
};

// The link page is reached only with a proof taken from the address bar. It
// checks the link without using it, so a mail scanner opening it changes nothing.
export default function EmailLink({ hash }: { hash: string }) {
  useDocumentTheme();
  const request = useMemo(() => makeRequest(), []);
  const token = linkToken(hash);
  const [view, setView] = useState<View>({ step: 'checking' });
  const [attempt, retry] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const saving = useRef<AbortController | null>(null);
  useEffect(() => () => saving.current?.abort(), []);
  useEffect(() => {
    if (!token) {
      setView({ step: 'unavailable' });
      return;
    }
    const controller = new AbortController();
    setView({ step: 'checking' });
    previewLink(request, token, controller.signal).then(
      (preview) => {
        if (controller.signal.aborted) return;
        setView(preview ? { step: 'ready', preview } : { step: 'unavailable' });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setView({ step: 'failed', message: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [request, token, attempt]);
  useEffect(() => {
    if (view.step !== 'checking') heading.current?.focus();
  }, [view.step]);

  async function follow(account: { name: string; handle: string } | null) {
    if (!token) return;
    const result = await followLink(request, token, account);
    if (result.purpose === 'add-email') setView({ step: 'confirmed' });
    else if (result.suggestPasskey) setView({ step: 'suggest', saving: null });
    else openDashboard();
  }
  async function savePasskey() {
    if (saving.current) return;
    const controller = (saving.current = new AbortController());
    setView({ step: 'suggest', saving: 'saving' });
    const outcome = await saveFirstPasskey(request, controller.signal);
    saving.current = null;
    if (controller.signal.aborted) return;
    if (outcome === 'saved') openDashboard();
    else setView({ step: 'suggest', saving: outcome });
  }

  return (
    <main className="machine-connect">
      <div className="auth-heading">
        <Brand />
        <ThemeButton />
      </div>
      <section className="card card-body" aria-live="polite">
        <small>EMAIL SIGN-IN</small>
        {view.step === 'checking' ? (
          <p role="status">Checking link…</p>
        ) : view.step === 'unavailable' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              Link unavailable.
            </h1>
            <p role="alert">
              This link has expired, was already used or is invalid. Each link
              works once for 15 minutes.
            </p>
            <a className="button primary" href="/app?login">
              Request a new link
            </a>
          </>
        ) : view.step === 'failed' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              Couldn’t check this link.
            </h1>
            <p role="alert">{view.message}</p>
            <button
              type="button"
              className="button primary"
              onClick={() => retry((n) => n + 1)}
            >
              Try again
            </button>
          </>
        ) : view.step === 'confirmed' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              Email confirmed.
            </h1>
            <p role="status">
              You can now sign in with an emailed link as well as your passkeys.
              You can close this tab.
            </p>
          </>
        ) : view.step === 'suggest' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              You’re signed in.
            </h1>
            <p>
              Save a passkey to sign in without waiting for email. It stays on
              your device or password manager and can’t be phished.
            </p>
            {view.saving && view.saving !== 'saving' && (
              <p role="alert">{saveNotes[view.saving]}</p>
            )}
            <div className="grid gap-3">
              {view.saving !== 'signedOut' && view.saving !== 'conflict' && (
                <button
                  type="button"
                  className="button primary"
                  disabled={view.saving === 'saving'}
                  onClick={() => void savePasskey()}
                >
                  {view.saving === 'saving'
                    ? 'Confirm on your device…'
                    : 'Save a passkey'}
                </button>
              )}
              <button
                type="button"
                className="button quiet"
                disabled={view.saving === 'saving'}
                onClick={openDashboard}
              >
                {view.saving === null ? 'Not now' : 'Continue to dashboard'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>
              {headings[view.preview.purpose]}
            </h1>
            <p>
              <bdi>{view.preview.address}</bdi>
              {view.preview.handle && (
                <>
                  {' · '}
                  <bdi>@{view.preview.handle}</bdi>
                </>
              )}
            </p>
            {view.preview.purpose === 'sign-up' ? (
              <ActionForm
                label="Create account"
                submit={(form) =>
                  follow({
                    name: field(form, 'name').trim(),
                    handle: field(form, 'handle').trim(),
                  })
                }
              >
                <label>
                  Workspace name
                  <Input
                    name="name"
                    maxLength={60}
                    placeholder="My team"
                    required
                  />
                </label>
                <label>
                  Username
                  <Input
                    name="handle"
                    maxLength={32}
                    minLength={3}
                    spellCheck={false}
                    autoComplete="username"
                    placeholder="your-name"
                    required
                  />
                </label>
              </ActionForm>
            ) : (
              <ActionForm
                label={
                  view.preview.purpose === 'sign-in'
                    ? 'Sign in'
                    : 'Confirm email'
                }
                submit={() => follow(null)}
              >
                <p className="hint">
                  {view.preview.purpose === 'sign-in'
                    ? 'This link works once. Close this tab if you didn’t ask to sign in.'
                    : 'Close this tab if you didn’t add this address.'}
                </p>
              </ActionForm>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function openDashboard() {
  location.replace('/app');
}
