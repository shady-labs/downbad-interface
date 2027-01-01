import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useAccessChanges } from '../../../shared/access.ts';
import type { AssistantActivity } from '../../../shared/contracts.ts';
import type { Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { Badge } from '../../../ui/shadcn/badge.tsx';
import { pendingPlans } from '../../../shared/connection.ts';

export const approvalsHash = '#developers?approvals';
export type Feed = ReturnType<typeof useResource<AssistantActivity>>;
const Activity = createContext<Feed | null>(null);

export function useActivity() {
  const feed = useContext(Activity);
  if (!feed) throw new Error('Missing workspace activity');
  return feed;
}

// The newest page includes every pending plan for this issuer, even when
// the associated event has already moved to an older page.
export function ActivityFeed({
  api,
  demo,
  children,
}: {
  api: Request;
  demo: boolean;
  children: ReactNode;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      api<AssistantActivity>('/developers/activity', 'GET', undefined, signal),
    [api],
  );
  const feed = useResource(load, 0, demo ? undefined : 30000, true);
  useAccessChanges('keys', !demo, feed.refresh);
  useAccessChanges('proposals', !demo, feed.refresh);
  return <Activity.Provider value={feed}>{children}</Activity.Provider>;
}

export function usePending(feed: Feed) {
  const [, tick] = useState(0);
  const now = Date.now();
  const pending = feed.error ? [] : pendingPlans(feed.data?.plans ?? [], now);
  const next = Math.min(...pending.map((plan) => plan.expires));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(
      () => tick((value) => value + 1),
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [next]);
  return pending;
}

export function ApprovalLink() {
  const feed = useActivity();
  const count = usePending(feed).length;
  const label = count
    ? count + ' pending approval' + (count === 1 ? '' : 's')
    : '';
  return (
    <>
      <span
        className="absolute w-px h-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap"
        role="status"
      >
        {label}
      </span>
      {count > 0 && (
        <a
          className="approval-link"
          href={approvalsHash}
          aria-label={label}
          title={label}
          onClick={(event) => {
            const list = document.getElementById('pending-approvals');
            if (
              list &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              !event.altKey
            ) {
              event.preventDefault();
              list.focus();
              list.scrollIntoView({ block: 'nearest' });
              feed.refresh();
            }
          }}
        >
          <svg aria-hidden="true" className="console-icon" viewBox="0 0 16 16">
            <path d="M2 2h12v12H2zM4 8l3 3 5-6" />
          </svg>
          <span>Approvals</span>{' '}
          <Badge className="min-w-[1.45rem] bg-primary text-primary-foreground tabular-nums">
            {count > 99 ? '99+' : count}
          </Badge>
        </a>
      )}
    </>
  );
}
