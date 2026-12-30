import { useCallback, useState } from 'react';
import type {
  InvitationPreview,
  Workspace,
} from '../../../shared/contracts.ts';
import { errorMessage, type Request } from '../../../shared/http.ts';
import { announceChange } from '../../../shared/access.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Brand } from '../../../components/Brand.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { roleNames, roleScope } from './model.ts';

const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/**
 * Review an invitation before anything is shared. The token lives only in
 * memory: the dashboard took it out of the address bar before rendering, so
 * signing in or creating a passkey on this page keeps it, and a reload drops it.
 */
export default function Invitation({
  token,
  request,
  signedIn,
  signIn,
  dismiss,
}: {
  token: string;
  request: Request;
  signedIn: boolean;
  signIn(create: boolean): void;
  dismiss(): void;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      request<InvitationPreview>(
        '/app/api/invitation',
        'POST',
        { action: 'preview', token },
        signal,
      ),
    [request, token],
  );
  const { data, error } = useResource(load, 0);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState('');

  async function accept() {
    setWorking(true);
    setFailure('');
    try {
      const joined = await request<{ projects: Workspace[] | null }>(
        '/app/api/invitation',
        'POST',
        { action: 'accept', token },
      );
      const first = joined.projects?.[0];
      if (first)
        await request('/app/auth/workspace/select', 'POST', {
          slug: first.slug,
        });
      announceChange('session');
      location.replace('/app');
    } catch (error) {
      setFailure(errorMessage(error));
      setWorking(false);
    }
  }

  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <div className="grid gap-3 w-full max-w-[34rem] p-6 border border-solid border-line rounded-(--radius-panel) bg-surface">
        <Brand href="/app" />
        <h2 className="m-0">Organization invitation</h2>
        {!data && !error && <Loading inline label="Checking invitation…" />}
        {error && (
          <>
            <p role="alert" className="m-0">
              {error} Ask the person who invited you for a new link.
            </p>
            <button
              type="button"
              className="button secondary"
              onClick={dismiss}
            >
              Continue to pninefive
            </button>
          </>
        )}
        {data && (
          <>
            <p className="m-0">
              <strong>{data.inviter}</strong> invited you to join{' '}
              <strong>{data.organization}</strong> as{' '}
              {data.role === 'admin' ? 'an admin' : 'a member'}.
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 m-0">
              <dt className="text-muted">Role</dt>
              <dd className="m-0">
                {roleNames[data.role]} · {roleScope[data.role]}
              </dd>
              {data.projects && (
                <>
                  <dt className="text-muted">Projects</dt>
                  <dd className="m-0">{data.projects.join(', ')}</dd>
                </>
              )}
              <dt className="text-muted">Expires</dt>
              <dd className="m-0">{day.format(data.expires)}</dd>
            </dl>
            <p className="hint m-0">
              Joining shares these projects’ monitors, servers and alerts with
              you. It does not subscribe you to alert emails.
            </p>
            {failure && (
              <p className="error-message" role="alert">
                {failure}
              </p>
            )}
            <div className="actions">
              {signedIn ? (
                <button
                  type="button"
                  className="button primary"
                  disabled={working}
                  onClick={() => void accept()}
                >
                  {working ? 'Joining…' : 'Accept and join'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => signIn(false)}
                  >
                    Sign in to accept
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => signIn(true)}
                  >
                    Create account
                  </button>
                </>
              )}
              <button type="button" className="button quiet" onClick={dismiss}>
                Not now
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
