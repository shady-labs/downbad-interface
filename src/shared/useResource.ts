import { useCallback, useEffect, useReducer, useState } from 'react';
import { errorMessage } from './http.ts';

type Resource<T> =
  | {
      status: 'loading';
      hasSnapshot: false;
      data: null;
      error: null;
      updatedAt: number;
    }
  | {
      status: 'ready';
      hasSnapshot: true;
      data: T;
      error: null;
      updatedAt: number;
    }
  | ({ status: 'failed'; error: string; updatedAt: number } & (
      { hasSnapshot: false; data: null } | { hasSnapshot: true; data: T }
    ));

type Result<T> =
  | { type: 'received'; data: T; at: number }
  | { type: 'failed'; error: string; at: number };

export function initialResource<T>(): Resource<T> {
  return {
    status: 'loading',
    hasSnapshot: false,
    data: null,
    error: null,
    updatedAt: 0,
  };
}

export function resourceReducer<T>(
  state: Resource<T>,
  result: Result<T>,
): Resource<T> {
  return result.type === 'received'
    ? {
        status: 'ready',
        hasSnapshot: true,
        data: result.data,
        error: null,
        updatedAt: result.at,
      }
    : {
        ...state,
        status: 'failed',
        error: result.error,
        updatedAt: result.at,
      };
}

export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  revision: number,
  poll?: number | { interval: number; deferFirst: true },
  pauseForDialog = false,
) {
  const pollMs = typeof poll === 'object' ? poll.interval : poll;
  const deferFirst = typeof poll === 'object' && poll.deferFirst;
  const [result, received] = useReducer(
    resourceReducer<T>,
    initialResource<T>(),
  );
  const [retry, setRetry] = useState(0);
  const refresh = useCallback(() => setRetry((value) => value + 1), []);
  useEffect(() => {
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // An unchanged poll keeps the previous object, so memoized views and
    // derived values downstream see no change and skip their work.
    let previous: { text: string; data: T } | undefined;
    // Back off while the API is failing: each failure doubles the wait, up to a minute.
    let failures = 0;
    function cancel() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      controller?.abort();
    }
    async function request(background = false) {
      if (pollMs && document.hidden) return;
      if (
        background &&
        pauseForDialog &&
        document.querySelector('dialog[open]')
      ) {
        timer = setTimeout(() => void request(true), pollMs);
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      const started = performance.now();
      try {
        const fresh = await load(signal);
        const text = JSON.stringify(fresh);
        const data = previous?.text === text ? previous.data : fresh;
        previous = { text, data };
        failures = 0;
        if (!signal.aborted)
          received({ type: 'received', data, at: Date.now() });
      } catch (error) {
        failures++;
        if (!signal.aborted)
          received({
            type: 'failed',
            error: errorMessage(error),
            at: Date.now(),
          });
      } finally {
        if (pollMs && !signal.aborted && !document.hidden) {
          const wait = Math.min(
            pollMs * 2 ** failures,
            Math.max(pollMs, 60000),
          );
          timer = setTimeout(
            () => void request(true),
            Math.max(0, wait - (performance.now() - started)),
          );
        }
      }
    }
    function onVisibility() {
      cancel();
      if (!document.hidden) void request();
    }
    if (pollMs) document.addEventListener('visibilitychange', onVisibility);
    // A newly received snapshot can wait one interval. Returning to a visible
    // tab always refreshes immediately, even if it hid during the initial wait.
    if (pollMs && deferFirst) {
      if (!document.hidden)
        timer = setTimeout(() => void request(true), pollMs);
    } else void request();
    return () => {
      cancel();
      if (pollMs)
        document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load, revision, retry, pollMs, pauseForDialog, deferFirst]);
  return { ...result, refresh };
}
