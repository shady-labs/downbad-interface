import type { Method } from './contracts.ts';
import type { DemoSource } from './contracts.ts';

export class HttpError extends Error {
  readonly status: number;
  readonly kind?: string;
  constructor(status: number, message: string, kind?: string) {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

export async function readGuide() {
  const response = await fetch('/docs.md', {
    credentials: 'omit',
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Guide unavailable');
  return response.text();
}

export type Request = <T = void>(
  path: string,
  method?: Method,
  payload?: object,
  signal?: AbortSignal,
) => Promise<T>;

// Several panels read the same list when a dashboard opens. A GET joins an
// identical one in flight, or reuses its result for a moment, so one network
// read serves them all. Any write starts a fresh generation of reads.
const shareReadsFor = 2000;
type Read = {
  result: Promise<unknown>;
  controller: AbortController;
  waiting: number;
  settledAt?: number;
};

function abortReason(signal: AbortSignal) {
  return signal.reason ?? new DOMException('Aborted', 'AbortError');
}

export function makeRequest(demo?: DemoSource, workspace?: string): Request {
  const reads = new Map<string, Read>();
  function share<T>(
    path: string,
    signal: AbortSignal | undefined,
    send: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    if (signal?.aborted) return Promise.reject(abortReason(signal));
    let read = reads.get(path);
    if (
      !read ||
      (read.settledAt !== undefined &&
        Date.now() - read.settledAt > shareReadsFor)
    ) {
      const controller = new AbortController();
      const entry: Read = {
        controller,
        waiting: 0,
        result: send(controller.signal).then(
          (value) => {
            entry.settledAt = Date.now();
            return value;
          },
          (error: unknown) => {
            if (reads.get(path) === entry) reads.delete(path);
            throw error;
          },
        ),
      };
      read = entry;
      reads.set(path, entry);
    }
    const current = read;
    current.waiting++;
    return new Promise<T>((resolve, reject) => {
      // The last reader to leave cancels a read nobody else is waiting for.
      const leave = () => {
        current.waiting--;
        if (current.waiting === 0 && current.settledAt === undefined) {
          current.controller.abort();
          if (reads.get(path) === current) reads.delete(path);
        }
      };
      const abandon = () => {
        leave();
        reject(abortReason(signal as AbortSignal));
      };
      signal?.addEventListener('abort', abandon, { once: true });
      current.result.then(
        (value) => {
          signal?.removeEventListener('abort', abandon);
          current.waiting--;
          // Each reader gets its own copy, as with the demo source.
          resolve(structuredClone(value) as T);
        },
        (error: unknown) => {
          signal?.removeEventListener('abort', abandon);
          current.waiting--;
          reject(error);
        },
      );
    });
  }
  return async function request<T>(
    path: string,
    method: Method = 'GET',
    payload?: object,
    signal?: AbortSignal,
  ): Promise<T> {
    if (demo) return structuredClone(demo.request(path, method, payload)) as T;
    if (method === 'GET')
      return share(path, signal, (shared) =>
        send<T>(path, method, payload, shared),
      );
    reads.clear();
    try {
      return await send<T>(path, method, payload, signal);
    } finally {
      reads.clear();
    }
  };
  async function send<T>(
    path: string,
    method: Method,
    payload: object | undefined,
    signal: AbortSignal | undefined,
  ): Promise<T> {
    const response = await fetch(path, {
      method,
      redirect:
        path === '/app/api/github' ||
        path.startsWith('/app/api/developers/requests/') ||
        path === '/app/api/community-probes' ||
        path.startsWith('/v1/community/') ||
        path === '/admin/community' ||
        path === '/admin/community-applications' ||
        path === '/admin/community-offers' ||
        path === '/app/api/community-offers'
          ? 'error'
          : 'follow',
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
      headers: {
        ...(payload === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
        ...(workspace &&
        (path.startsWith('/app/api/') ||
          /^\/admin\/workspace\/[^/]+\/api\/email-alerts(?:\/|$)/.test(path))
          ? { 'X-Downbad-Workspace': workspace }
          : {}),
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    // Even an empty or malformed denial must retire the old dashboard.
    if (
      (response.status === 401 || response.status === 403) &&
      (path.startsWith('/app/api/') || path.startsWith('/admin/'))
    ) {
      throw new HttpError(response.status, 'Check your current access.');
    }
    const data =
      response.status !== 204 &&
      response.headers.get('content-type')?.includes('json')
        ? await response.json()
        : null;
    if (!response.ok)
      throw new HttpError(
        response.status,
        data?.error || 'The request could not be completed.',
        data?.kind,
      );
    return data as T;
  }
}

// A retired view can neither send another mutation nor consume a late
// response, including a body decoded after the original fetch resolved.
export function guardRequest(
  request: Request,
  lifetime: AbortSignal,
  deny: () => void,
): Request {
  return async <T>(
    path: string,
    method?: Method,
    payload?: object,
    signal?: AbortSignal,
  ) => {
    const active = signal ? AbortSignal.any([lifetime, signal]) : lifetime;
    active.throwIfAborted();
    try {
      const value = await request<T>(path, method, payload, active);
      active.throwIfAborted();
      return value;
    } catch (error) {
      active.throwIfAborted();
      if (error instanceof HttpError && [401, 403].includes(error.status))
        deny();
      throw error;
    }
  };
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'The request could not be completed.';
}

// Only send a manually supplied developer key to the same-origin, read-only explorer.
// Reject redirects and omit cookies, including any active administrator session.
export const explorerPaths = [
  '/v1/monitors',
  '/v1/servers',
  '/v1/incidents',
  '/v1/status-page',
  '/v1/status-page/components',
  '/v1/webhooks',
  '/v1/deliveries',
  '/v1/deployments',
  '/v1/workspace',
] as const;
export async function inspectDeveloperApi(
  path: string,
  token: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const mcp = path === '/mcp';
  if (!mcp && !explorerPaths.some((endpoint) => endpoint === path))
    throw new Error('Unknown read endpoint.');
  if (!/^dbk_[A-Za-z0-9_-]{43}$/.test(token))
    throw new Error('Use a scoped developer key.');
  const response = await fetch(path, {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal,
    method: mcp ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(mcp
        ? {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
          }
        : {}),
    },
    body: mcp
      ? JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/list',
          params: {},
        })
      : undefined,
  });
  signal?.throwIfAborted();
  if (response.status === 401)
    throw new Error(
      'This key is expired, invalid or revoked. Use a new developer key.',
    );
  if (response.status === 403)
    throw new Error(
      'This key lacks permission. Choose a key with the required read scope.',
    );
  if (!response.ok)
    throw new Error(
      'HTTP ' +
        response.status +
        '. Check your key, permissions and request limit.',
    );
  const data = await response.json();
  signal?.throwIfAborted();
  if (!mcp) return data;
  if (data?.error || !Array.isArray(data?.result?.tools))
    throw new Error('The MCP server could not list tools.');
  return {
    tools: data.result.tools.map((tool: { name: string }) => tool.name),
  };
}

export async function cliAvailable(windows: boolean, signal: AbortSignal) {
  const response = await fetch(
    windows ? '/cli/install.ps1' : '/cli/install.sh',
    {
      method: 'HEAD',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal,
    },
  );
  return response.status === 200;
}

// The agent listens only on loopback. Never accept a callback URL from a link.
export async function machineProof(
  id: string,
  port: number,
  lifetime: AbortSignal,
): Promise<string> {
  if (
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ||
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535
  )
    throw new Error('Invalid installer.');
  const signal = AbortSignal.any([lifetime, AbortSignal.timeout(15000)]);
  signal.throwIfAborted();
  const response = await fetch('http://127.0.0.1:' + port + '/connect/' + id, {
    method: 'POST',
    headers: { 'X-Downbad-Connect': '1' },
    mode: 'cors',
    redirect: 'error',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (
    !response.ok ||
    !response.headers.get('content-type')?.startsWith('application/json')
  )
    throw new Error('Installer unavailable.');
  const result = await response.json();
  signal.throwIfAborted();
  if (
    typeof result?.proof !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(result.proof)
  )
    throw new Error('Invalid installer response.');
  return result.proof;
}

// The fragment is a one-time recipient credential. Never include account cookies or follow redirects.
export interface RecipientPreview {
  workspace: string;
  slug: string;
  address: string;
}
async function recipientRequest(
  token: string,
  action?: 'preview' | 'preview-stop' | 'stop',
) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const response = await fetch('/app/api/email-verification', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, action }),
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 400) return false;
  if (!response.ok) throw new Error('Email service unavailable');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object')
    throw new Error('Unexpected email response');
  return data;
}
export async function emailPreview(
  token: string,
  stop: boolean,
): Promise<RecipientPreview | false> {
  const data = await recipientRequest(token, stop ? 'preview-stop' : 'preview');
  if (!data) return false;
  if (!(
    'workspace' in data &&
    typeof data.workspace === 'string' &&
    'slug' in data &&
    typeof data.slug === 'string' &&
    'address' in data &&
    typeof data.address === 'string'
  ))
    throw new Error('Preview unavailable');
  return { workspace: data.workspace, slug: data.slug, address: data.address };
}
export async function verifyEmail(token: string, stop = false) {
  const data = await recipientRequest(token, stop ? 'stop' : undefined);
  if (data === false) return false;
  if (!('ok' in data && data.ok === true))
    throw new Error('Email response unavailable');
  return true;
}
