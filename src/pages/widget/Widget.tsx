import { useCallback } from 'react';
import { WidgetCard } from '../../components/WidgetCard.tsx';
import { HttpError, makeRequest } from '../../shared/http.ts';
import { useResource } from '../../shared/useResource.ts';
import { parseWidgetSnapshot } from '../../shared/widget.ts';
import type { WidgetSnapshot } from '../../shared/contracts.ts';

const request = makeRequest();

/**
 * The page a site owner frames. It starts from the snapshot the server
 * rendered and refreshes at the agents' 30-second pace while visible.
 */
export function Widget({
  id,
  initial,
}: {
  id: string;
  initial: WidgetSnapshot;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      request<unknown>(
        '/widget/' + id + '/data',
        'GET',
        undefined,
        AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      ).then(
        (value) => {
          const snapshot = parseWidgetSnapshot(value);
          if (!snapshot) throw new Error('Unexpected widget data.');
          return snapshot;
        },
        (error: unknown) => {
          // Disabled or deleted since this page loaded.
          if (error instanceof HttpError && error.status === 404) return null;
          throw error;
        },
      ),
    [id],
  );
  const { data, error, hasSnapshot } = useResource(load, 0, {
    interval: 30000,
    deferFirst: true,
  });
  if (hasSnapshot && data === null) return <WidgetUnavailable />;
  return <WidgetCard snapshot={data ?? initial} refreshFailed={!!error} />;
}

export function WidgetUnavailable() {
  return (
    <p className="m-0 p-[.75rem_.85rem] bg-panel text-muted border border-line text-[.8rem]">
      Widget unavailable
    </p>
  );
}
