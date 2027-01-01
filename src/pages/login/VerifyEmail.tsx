import { useEffect, useState } from 'react';
import { Brand } from '../../components/Brand.tsx';
import { useDocumentTheme } from '../../shared/preferences.ts';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import {
  emailPreview,
  verifyEmail,
  type RecipientPreview,
} from '../../shared/http.ts';
import { Button } from '../../ui/shadcn/button.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { Card } from '../../ui/shadcn/card.tsx';

export default function VerifyEmail({
  token,
  stop,
}: {
  token: string;
  stop: boolean;
}) {
  useDocumentTheme();
  const [preview, show] = useState<RecipientPreview>();
  const [revision, retry] = useState(0);
  const [state, set] = useState<
    'loading' | 'ready' | 'busy' | 'done' | 'expired' | 'error'
  >('loading');
  useEffect(() => {
    let active = true;
    set('loading');
    emailPreview(token, stop)
      .then((result) => {
        if (!active) return;
        if (!result) {
          set('expired');
          return;
        }
        show(result);
        set('ready');
      })
      .catch(() => {
        if (active) set('error');
      });
    return () => {
      active = false;
    };
  }, [revision, token, stop]);
  async function decide() {
    if (!preview || state === 'busy') return;
    set('busy');
    try {
      set((await verifyEmail(token, stop)) ? 'done' : 'expired');
    } catch {
      set('error');
    }
  }
  return (
    <main className="machine-connect">
      <div className="auth-heading">
        <Brand />
        <ThemeButton />
      </div>
      <Card>
        <small>EMAIL ALERTS</small>
        {state === 'done' ? (
          <>
            <h1>{stop ? 'Alerts stopped.' : 'Email verified.'}</h1>
            <p role="status">
              {stop
                ? 'This project will no longer send alerts to this address. Other projects are unchanged.'
                : 'You’re done. The project owner can now save the alert rule. You can close this tab.'}
            </p>
          </>
        ) : state === 'expired' ? (
          <>
            <h1>Link unavailable.</h1>
            <Alert variant="destructive" role="alert">
              {stop
                ? 'This subscription is no longer available. Use the latest alert email if you still receive alerts.'
                : 'This link has expired, was used or is invalid. Ask the project owner for a new invitation.'}
            </Alert>
          </>
        ) : (
          <>
            <h1>{stop ? 'Stop email alerts?' : 'Receive email alerts?'}</h1>
            {preview && (
              <>
                <p>
                  <strong>{preview.workspace}</strong> ·{' '}
                  <bdi>{preview.slug}</bdi>
                  <br />
                  <bdi>{preview.address}</bdi>
                </p>
                <p>
                  {stop
                    ? 'Stop all alerts from this project for this address. Other subscriptions stay active.'
                    : 'Verify only if you expected this invitation. This grants no dashboard access.'}
                </p>
              </>
            )}
            {state === 'loading' ? (
              <p role="status">Checking link…</p>
            ) : (
              <>
                {state === 'error' && (
                  <Alert variant="destructive" role="alert">
                    We couldn’t confirm the result. Try again with this link.
                  </Alert>
                )}
                <Button
                  type="button"
                  variant="primary"
                  disabled={state === 'busy'}
                  onClick={() =>
                    preview ? void decide() : retry((n) => n + 1)
                  }
                >
                  {state === 'busy'
                    ? 'Checking…'
                    : !preview
                      ? 'Retry'
                      : stop
                        ? 'Stop alerts'
                        : state === 'error'
                          ? 'Retry verification'
                          : 'Verify email'}
                </Button>
                <p className="hint">
                  Close this tab to leave without making changes.
                </p>
              </>
            )}
          </>
        )}
      </Card>
    </main>
  );
}
