import { useEffect, useMemo, useRef, useState } from 'react';
import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import { ActionForm, field } from '../../components/forms.tsx';
import { useDocumentTheme } from '../../shared/preferences.ts';
import { errorMessage, makeRequest } from '../../shared/http.ts';
import {
  createGitHubAccount,
  finishGitHub,
  suggestedHandle,
  type GitHubResult,
} from './githubSignIn.ts';
import { SuggestPasskey } from './SuggestPasskey.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { Card } from '../../ui/shadcn/card.tsx';

type View =
  | { step: 'working' }
  | { step: 'cancelled' }
  | { step: 'failed'; message: string }
  | { step: 'sign-up'; login: string }
  | { step: 'connected'; login: string }
  | { step: 'suggest' };

// The person already chose GitHub and approved it there, so the return is
// finished at once. The code works once: a failure starts over from sign-in.
export default function GitHubReturn({
  callback,
}: {
  callback: { code: string; state: string } | 'cancelled';
}) {
  useDocumentTheme();
  const request = useMemo(() => makeRequest(), []);
  const [view, setView] = useState<View>(
    callback === 'cancelled' ? { step: 'cancelled' } : { step: 'working' },
  );
  const sent = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (callback === 'cancelled' || sent.current) return;
    sent.current = true;
    finishGitHub(request, callback.code, callback.state).then(settle, (error) =>
      setView({ step: 'failed', message: errorMessage(error) }),
    );
  }, [request, callback]);
  useEffect(() => {
    if (view.step !== 'working' && view.step !== 'suggest')
      heading.current?.focus();
  }, [view.step]);

  function settle(result: GitHubResult) {
    if (result.purpose === 'sign-up')
      setView({ step: 'sign-up', login: result.login });
    else if (result.purpose === 'connect')
      setView({ step: 'connected', login: result.login });
    else if (result.suggestPasskey) setView({ step: 'suggest' });
    else openDashboard();
  }

  return (
    <main className="machine-connect">
      <div className="auth-heading">
        <Brand />
        <ThemeButton />
      </div>
      <Card aria-live="polite">
        <small>GITHUB SIGN-IN</small>
        {view.step === 'working' ? (
          <p role="status">Confirming with GitHub…</p>
        ) : view.step === 'suggest' ? (
          <SuggestPasskey
            request={request}
            reason="even when GitHub is unavailable"
            done={openDashboard}
          />
        ) : view.step === 'cancelled' || view.step === 'failed' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              {view.step === 'cancelled'
                ? 'GitHub sign-in cancelled.'
                : 'Couldn’t sign in with GitHub.'}
            </h1>
            <Alert
              variant={view.step === 'cancelled' ? 'default' : 'destructive'}
              role="alert"
            >
              {view.step === 'cancelled'
                ? 'Nothing changed. Choose another way to sign in, or try GitHub again.'
                : view.message}
            </Alert>
            <Button asChild variant="primary">
              <a href="/app?login">Back to sign-in</a>
            </Button>
          </>
        ) : view.step === 'connected' ? (
          <>
            <h1 ref={heading} tabIndex={-1}>
              GitHub connected.
            </h1>
            <p role="status">
              You can now sign in with GitHub as <bdi>@{view.login}</bdi>.
            </p>
            <Button type="button" variant="primary" onClick={openDashboard}>
              Continue to dashboard
            </Button>
          </>
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>
              Create your account
            </h1>
            <p>
              GitHub <bdi>@{view.login}</bdi> isn’t connected to a pninefive
              account yet. To use an existing account, sign in to it and connect
              GitHub under Settings → Account.
            </p>
            <ActionForm
              label="Create account"
              submit={async (form) => {
                const result = await createGitHubAccount(request, {
                  name: field(form, 'name').trim(),
                  handle: field(form, 'handle').trim(),
                });
                settle({ ...result, purpose: 'sign-in' });
              }}
            >
              <Label className="grid items-stretch">
                Workspace name
                <Input
                  name="name"
                  maxLength={60}
                  placeholder="My team"
                  required
                />
              </Label>
              <Label className="grid items-stretch">
                Username
                <Input
                  name="handle"
                  defaultValue={suggestedHandle(view.login)}
                  maxLength={32}
                  minLength={3}
                  spellCheck={false}
                  autoComplete="username"
                  placeholder="your-name"
                  required
                />
              </Label>
            </ActionForm>
          </>
        )}
      </Card>
    </main>
  );
}

function openDashboard() {
  location.replace('/app');
}
