import { useCallback, useState, useRef, useEffect } from 'react';
import { HttpError } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { useDocumentTheme } from '../../shared/preferences.ts';
import {
  hostOffers,
  parseOffer,
  scopeDescription,
  type Offer,
} from '../../shared/probeOffers.ts';
import { communityRequest } from './communityEnrollment.ts';
import { ProbePage, ProbeSignIn, ProbeLogin } from './CommunityProbe.tsx';
import type { Destination } from './offerLink.ts';
import { localTime } from './pilot.ts';

type Review =
  | { kind: 'signin' | 'unavailable' | 'invalid' }
  | { kind: 'link'; user: string }
  | { kind: 'offer'; offer: Offer };
type Decision = 'accept' | 'decline' | 'withdraw' | 'link';
const labels = {
  pending: 'review customer check',
  expired: 'offer expired',
  superseded: 'offer replaced',
  declined: 'offer declined',
  accepted: 'offer accepted',
  withdrawn: 'permission withdrawn',
};

async function review(
  destination: Destination,
  signal: AbortSignal,
): Promise<Review> {
  if (destination.kind === 'invalid') return { kind: 'invalid' };
  try {
    if (destination.kind === 'link') {
      const session = await communityRequest<unknown>(
        '/app/auth/session',
        'GET',
        undefined,
        signal,
      );
      if (
        session &&
        typeof session === 'object' &&
        'user' in session &&
        session.user &&
        typeof session.user === 'object' &&
        'handle' in session.user &&
        typeof session.user.handle === 'string' &&
        session.user.handle
      )
        return { kind: 'link', user: session.user.handle };
      return { kind: 'signin' };
    }
    const offer = parseOffer(
      await communityRequest<unknown>(
        hostOffers,
        'POST',
        { action: 'view', id: destination.id },
        signal,
      ),
    );
    return destination.id === offer.id
      ? { kind: 'offer', offer }
      : { kind: 'unavailable' };
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 401) return { kind: 'signin' };
      if ([403, 404].includes(error.status)) return { kind: 'unavailable' };
    }
    throw error;
  }
}
export function HostOffer({ destination }: { destination: Destination }) {
  useDocumentTheme();
  const [login, setLogin] = useState(false);
  const [pending, setPending] = useState(false);
  const [linked, setLinked] = useState(false);
  const [notice, setNotice] = useState('');
  const writing = useRef<AbortController | null>(null);
  useEffect(() => () => writing.current?.abort(), []);
  const load = useCallback(
    (signal: AbortSignal) =>
      review(
        destination,
        AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      ),
    [destination],
  );
  const { data, status, refresh } = useResource(load, 0);
  useEffect(() => {
    const resume = () => {
      if (
        !document.hidden &&
        !writing.current &&
        !linked &&
        data?.kind !== 'signin'
      )
        refresh();
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, [refresh, linked, data]);
  async function decide(action: Decision) {
    if (writing.current || status !== 'ready') return;
    const payload =
      action === 'link' && destination.kind === 'link' && data.kind === 'link'
        ? {
            action,
            user: data.user,
            ...(destination.proof ? { proof: destination.proof } : {}),
          }
        : action !== 'link' && data.kind === 'offer'
          ? { action, id: data.offer.id }
          : null;
    if (!payload) return;
    const controller = new AbortController();
    writing.current = controller;
    setNotice('');
    setPending(true);
    try {
      const response = await communityRequest<unknown>(
        hostOffers,
        'POST',
        payload,
        AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      );
      controller.signal.throwIfAborted();
      if (action === 'link') {
        if (
          !response ||
          typeof response !== 'object' ||
          !('linked' in response) ||
          response.linked !== true
        )
          throw new Error('Link unavailable');
        setLinked(true);
      } else refresh();
    } catch {
      if (controller.signal.aborted) return;
      setNotice(
        action === 'link'
          ? 'Couldn’t confirm linking. Verify your account email and use a fresh review link from the paired probe.'
          : 'Couldn’t confirm that change. Check the current decision before trying again.',
      );
      refresh();
    } finally {
      if (!controller.signal.aborted) {
        writing.current = null;
        setPending(false);
      }
    }
  }
  if (linked)
    return (
      <ProbePage title="probe linked">
        <p role="status">
          Future offers will go to your verified email. Hosting settings and
          existing permissions are unchanged.
        </p>
      </ProbePage>
    );
  if (login)
    return <ProbeLogin refresh={refresh} complete={() => setLogin(false)} />;
  if (status === 'loading')
    return (
      <ProbePage title="community probes">
        <p role="status">Checking access…</p>
      </ProbePage>
    );
  if (status === 'failed')
    return (
      <ProbePage title="access unavailable">
        <button onClick={refresh}>Try again</button>
      </ProbePage>
    );
  if (data.kind === 'signin')
    return (
      <ProbePage
        title={
          destination.kind === 'link' ? 'link your probe' : 'review your offer'
        }
      >
        <p>
          Sign in to the intended account. Signing in grants no additional
          permission.
        </p>
        <ProbeSignIn
          label="Continue with a passkey"
          signIn={() => setLogin(true)}
          refresh={refresh}
        />
      </ProbePage>
    );
  if (data.kind === 'link')
    return (
      <ProbePage title="link your probe">
        <p>
          Link the paired device to <strong>@{data.user}</strong>? Future offers
          go to this account’s verified email. This keeps current hosting
          settings and check permissions.
        </p>
        <p>
          Only continue if you requested this review on your paired computer.
          Close this page to cancel.
        </p>
        <button
          className="primary w-fit"
          disabled={pending}
          onClick={() => void decide('link')}
        >
          Link this account
        </button>
        {notice && <p role="alert">{notice}</p>}
      </ProbePage>
    );
  if (data.kind !== 'offer')
    return (
      <ProbePage title="offer unavailable">
        <p>Reopen the original email link using the account it was sent to.</p>
        <button className="w-fit" onClick={refresh}>
          Check access
        </button>
      </ProbePage>
    );
  const offer = data.offer;
  return (
    <ProbePage title={labels[offer.state]}>
      {offer.state === 'expired' && (
        <p>This offer has ended. Ask the maintainer for a new offer.</p>
      )}
      {offer.state === 'superseded' && (
        <p>The check changed. Review the newest email before deciding.</p>
      )}
      {(offer.state === 'declined' || offer.state === 'withdrawn') && (
        <p>This offer gives no permission for customer checks.</p>
      )}
      {(offer.state === 'pending' || offer.state === 'accepted') && (
        <>
          {offer.endpoint && offer.maxChecksPerHour && (
            <>
              <p className="[overflow-wrap:anywhere]">
                <strong>{offer.endpoint}</strong>
              </p>
              <p>
                Up to {offer.maxChecksPerHour} HTTPS checks per hour within your
                existing active hours and data limit.
              </p>
            </>
          )}
          <p>{scopeDescription}</p>
          <p>
            You can withdraw here or stop the probe locally. This decision alone
            doesn’t start customer checks.
          </p>
          {offer.state === 'pending' ? (
            <>
              {offer.expiresAt && (
                <p>Decide by {localTime(offer.expiresAt)}.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  className="primary"
                  disabled={pending}
                  onClick={() => void decide('accept')}
                >
                  Accept
                </button>
                <button
                  disabled={pending}
                  onClick={() => void decide('decline')}
                >
                  Decline
                </button>
              </div>
            </>
          ) : (
            <button
              className="w-fit"
              disabled={pending}
              onClick={() => void decide('withdraw')}
            >
              Withdraw permission
            </button>
          )}
        </>
      )}
      {notice && <p role="alert">{notice}</p>}
    </ProbePage>
  );
}
