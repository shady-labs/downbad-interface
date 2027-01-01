import { useEffect, useMemo, useRef, useState } from 'react';
import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { ActionForm, field } from '../../components/forms.tsx';
import { useDocumentTheme } from '../../shared/preferences.ts';
import { errorMessage, makeRequest } from '../../shared/http.ts';
import {
  followLink,
  linkToken,
  previewLink,
  type LinkPreview,
  type LinkPurpose,
} from './emailLink.ts';
import { SuggestPasskey } from './SuggestPasskey.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import { Input } from '../../ui/shadcn/input.tsx';

type View =
  | { step: 'checking' }
  | { step: 'unavailable' }
  | { step: 'failed'; message: string }
  | { step: 'ready'; preview: LinkPreview }
  | { step: 'confirmed' }
  | { step: 'suggest' };

const headings: Record<LinkPurpose, string> = {
  'sign-in': 'Sign in to pninefive?',
  'sign-up': 'Create your account',
  'add-email': 'Use this email to sign in?',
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
    else if (result.suggestPasskey) setView({ step: 'suggest' });
    else openDashboard();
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
            <Button asChild variant="primary">
              <a href="/app?login">Request a new link</a>
            </Button>
          </>
        ) : view.step === 'failed' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              Couldn’t check this link.
            </h1>
            <p role="alert">{view.message}</p>
            <Button
              type="button"
              variant="primary"
              onClick={() => retry((n) => n + 1)}
            >
              Try again
            </Button>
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
          <SuggestPasskey
            request={request}
            reason="without waiting for email"
            done={openDashboard}
          />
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
