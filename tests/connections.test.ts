// Consent for assistants and machines, and the browser request client that talks to the gateway.
import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  AssistantPlan,
  ConnectionRequest,
} from '../src/shared/contracts.ts';
import {
  guardRequest,
  inspectDeveloperApi,
  machineProof,
  makeRequest,
  verifyEmail,
} from '../src/shared/http.ts';
import {
  checkEnrollment,
  checkGrant,
  enrollmentID,
  pendingPlans,
  requestID,
  validEndpoint,
} from '../src/shared/connection.ts';
import { fixture } from './helpers.ts';

/** Changes that are deliberately outside `ConnectionRequest` to prove runtime validation rejects them. */
const invalid = (changes: object[]) => changes as Partial<ConnectionRequest>[];
const headersOf = (init?: RequestInit) =>
  init?.headers as Record<string, string>;

// ── Consent and enrollment checks ─────────────────────────────────────────────

const enrollment = '212754fa-4158-4af1-92dc-6fab71ff52ca';
const machine: ConnectionRequest = {
  id: enrollment,
  workspace: 'team',
  client: 'machine',
  name: 'PC',
  platform: 'windows',
  environment: 'test',
  scopes: ['agent:enroll'],
  expires: Date.now() + 300000,
};

test('machine links and installer status are bound to one request and workspace', () => {
  assert.equal(enrollmentID('#request=' + enrollment), enrollment);
  for (const link of [
    '#request=' + enrollment + '&port=1024',
    '#request=../app',
    '#request=' + enrollment + '?proof=x',
    '#developers?request=' + enrollment,
  ])
    assert.equal(enrollmentID(link), '');
  for (const update of [
    {},
    { port: 1024 },
    { port: 65535 },
    { stage: 'failed' },
    { stage: 'reported', serverId: enrollment },
  ] satisfies Partial<ConnectionRequest>[])
    assert.deepEqual(
      checkEnrollment({ ...machine, ...update }, enrollment, 'team'),
      { ...machine, ...update },
    );
  for (const bad of invalid([
    { client: 'mcp' },
    { id: 'wrong' },
    { workspace: 'other' },
    { stage: 'reported' },
    { stage: 'unknown' },
    { stage: 'reported', serverId: '../' },
    { port: 1023 },
    { port: 65536 },
    { port: '1200' },
    { port: 2500.1 },
  ]))
    assert.throws(() =>
      checkEnrollment({ ...machine, ...bad }, enrollment, 'team'),
    );
});

test('approval only shows clean endpoints and a verified enrollment outcome', () => {
  const grant: ConnectionRequest = {
    ...machine,
    name: 'example',
    platform: 'linux',
  };
  for (const monitorTarget of [
    'https://api.example.com',
    'http://example.com:8080/health',
    'api.example.com:443',
    '[2606:4700:4700::1111]:443',
  ]) {
    assert.ok(validEndpoint(monitorTarget), monitorTarget);
    checkEnrollment({ ...grant, monitorTarget }, enrollment, 'team');
    for (const coverage of invalid([
      { state: 'linked', monitorId: '../x' },
      { state: 'unknown' },
      { state: 'linked', monitorId: '1', checkedAt: 'y' },
    ])) {
      assert.throws(() =>
        checkEnrollment(
          {
            ...grant,
            stage: 'reported',
            serverId: enrollment,
            monitorTarget,
            coverage,
          } as ConnectionRequest,
          enrollment,
          'team',
        ),
      );
    }
    assert.throws(() =>
      checkEnrollment(
        {
          ...grant,
          monitorTarget,
          stage: 'running',
          coverage: { state: 'linked', monitorId: 'x' },
        },
        enrollment,
        'team',
      ),
    );
  }
  for (const target of [
    'http://localhost:8080',
    'http://127.0.0.1',
    '10.0.0.1:3000',
    'https://example.org/a/../b',
    'https://api.example.org?key=value',
    'https://example.org/#foo',
    'http://user:pw@example.org',
    'test.com:0',
    'http://host.org/ovi_demo',
  ]) {
    assert.equal(validEndpoint(target), false);
    assert.throws(() =>
      checkEnrollment({ ...grant, monitorTarget: target }, enrollment, 'team'),
    );
  }
});

test('machine consent accepts only one enrollment in the displayed workspace', () => {
  const grant: ConnectionRequest = {
    workspace: 'test',
    client: 'machine',
    platform: 'windows',
    id: 'request',
    name: 'pc',
    environment: 'fixture',
    expires: 42,
    scopes: ['agent:enroll'],
  };
  assert.equal(checkGrant(grant, 'request', 'test'), grant);
  for (const change of invalid([
    { name: '' },
    { platform: 'unknown' },
    { workspace: 'other' },
    { scopes: ['monitors:read'] },
    { scopes: ['agent:enroll', 'agent:enroll'] },
  ])) {
    assert.throws(() => checkGrant({ ...grant, ...change }, 'request', 'test'));
  }
});

test('browser consent accepts only the expected client, request and selected workspace', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const grant: ConnectionRequest = {
    id,
    client: 'cli',
    scopes: ['monitors:read'],
    workspace: 'alpha',
    environment: 'test',
    expires: Date.now() + 5000,
    grantMinutes: 60,
  };
  assert.equal(requestID('#developers?request=' + id), id);
  for (const value of ['../api', '', id + '&code=xxx', id + '?extra', '%2f'])
    assert.equal(requestID('#developers?request=' + value), 'invalid');
  assert.equal(requestID('#monitors?request=' + id), '');
  assert.equal(checkGrant(grant, id, 'alpha'), grant);
  for (const bad of invalid([
    { workspace: 'beta' },
    { client: 'unknown' },
    { id: 'other' },
    { scopes: [] },
    { expires: null },
  ]))
    assert.throws(() => checkGrant({ ...grant, ...bad }, id, 'alpha'));
});

test('only active pending proposals count, including at the expiry boundary', () => {
  const plans = (
    ['pending', 'expired', 'revoked', 'cancelled', 'applied', 'stale'] as const
  ).map((state) => fixture<AssistantPlan>({ state, expires: 20 }));
  plans.push(fixture<AssistantPlan>({ state: 'pending', expires: 10 }));
  assert.equal(pendingPlans(plans, 9).length, 2);
  assert.deepEqual(pendingPlans(plans, 10), [plans[0]]);
  assert.deepEqual(pendingPlans(plans, 20), []);
});

// ── Browser request client ────────────────────────────────────────────────────

test('dashboard reads share one network request until a write or failure', async (t) => {
  let calls = 0;
  let fail = false;
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init?: RequestInit) => {
      calls++;
      if (init?.method !== 'GET') return new Response(null, { status: 204 });
      if (fail) return Response.json({ error: 'down' }, { status: 503 });
      return Response.json({ items: [calls] });
    },
  );
  const request = makeRequest(undefined, 'team');
  // Two panels opening together make one read, and each gets its own copy.
  const [first, second] = await Promise.all([
    request<{ items: number[] }>('/app/api/servers'),
    request<{ items: number[] }>('/app/api/servers'),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);
  assert.notEqual(first, second);
  // A write means the next read goes back to the API.
  await request('/app/api/servers/a', 'DELETE');
  await request('/app/api/servers');
  assert.equal(calls, 3);
  // Failures are never reused.
  await request('/app/api/servers', 'DELETE');
  fail = true;
  await assert.rejects(request('/app/api/servers'));
  fail = false;
  await request('/app/api/servers');
  assert.equal(calls, 6);
  mock.mock.restore();
});

test('a shared dashboard read stops only when every reader has left', async (t) => {
  const signals: AbortSignal[] = [];
  t.mock.method(globalThis, 'fetch', (_url: string, init?: RequestInit) => {
    const signal = init?.signal as AbortSignal;
    signals.push(signal);
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
      });
      setTimeout(() => resolve(Response.json({ items: [] })), 20);
    });
  });
  const request = makeRequest(undefined, 'team');
  const left = new AbortController();
  const leaving = request('/app/api/monitors', 'GET', undefined, left.signal);
  const staying = request('/app/api/monitors');
  left.abort();
  await assert.rejects(leaving, { name: 'AbortError' });
  assert.deepEqual(await staying, { items: [] });
  assert.equal(signals.length, 1);
  assert.equal(signals[0]?.aborted, false);
  const alone = new AbortController();
  const abandoned = request(
    '/app/api/incidents',
    'GET',
    undefined,
    alone.signal,
  );
  alone.abort();
  await assert.rejects(abandoned, { name: 'AbortError' });
  assert.equal(signals[1]?.aborted, true);
});

test('loopback proof uses a bounded credential-free POST, never follows redirects or accepts malformed replies', async (t) => {
  const signal = new AbortController().signal;
  const proof = 'A'.repeat(43);
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ proof }),
  );
  // Ports and IDs outside the accepted shapes, including a string port that the type would normally forbid.
  for (const [request, port] of [
    [enrollment, 80],
    [enrollment, 65536],
    [enrollment, '5000'],
    [enrollment, 3000.1],
    [enrollment + '?x', 3000],
  ] as [string, number][])
    await assert.rejects(machineProof(request, port, signal));
  await assert.rejects(machineProof(enrollment, 5000, AbortSignal.abort()));
  assert.equal(mock.mock.callCount(), 0);
  assert.equal(await machineProof(enrollment, 5000, signal), proof);
  const firstCall = mock.mock.calls[0];
  assert.ok(firstCall);
  const [url, options] = firstCall.arguments;
  assert.equal(url, 'http://127.0.0.1:5000/connect/' + enrollment);
  assert.equal(options?.method, 'POST');
  assert.deepEqual(options?.headers, { 'X-Downbad-Connect': '1' });
  assert.equal(options?.body, undefined);
  assert.equal(options?.credentials, 'omit');
  assert.equal(options?.redirect, 'error');
  assert.equal(options?.referrerPolicy, 'no-referrer');
  assert.equal(options?.cache, 'no-store');
  assert.ok(options?.signal instanceof AbortSignal);
  await makeRequest(undefined, 'team')(
    '/app/api/developers/requests/' + enrollment,
    'POST',
    { proof },
  );
  assert.equal(mock.mock.calls[1]?.arguments[1]?.redirect, 'error');
  for (const bad of [
    null,
    {},
    { proof: proof + '=' },
    { proof: proof.slice(1) },
    { proof: '/'.repeat(43) },
  ]) {
    mock.mock.mockImplementationOnce(async () => Response.json(bad));
    await assert.rejects(machineProof(enrollment, 5000, signal));
  }
});

test('the explorer accepts only scoped tokens and same-origin read routes without session cookies', async (t) => {
  const token = 'dbk_' + 'x'.repeat(43);
  const calls: { path: string; options?: RequestInit }[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, options?: RequestInit) => {
      calls.push({ path, options });
      return Response.json({
        jsonrpc: '2.0',
        result: { tools: [{ name: 'list_monitors' }] },
      });
    },
  );
  await assert.rejects(
    inspectDeveloperApi('https://example.com/v1/monitors', token),
  );
  await assert.rejects(
    inspectDeveloperApi('/v1/monitors', 'ovl_' + 'x'.repeat(43)),
  );
  await assert.rejects(inspectDeveloperApi('/v1/monitors/123/check', token));
  assert.equal(calls.length, 0);
  await inspectDeveloperApi('/v1/monitors', token);
  assert.deepEqual(await inspectDeveloperApi('/mcp', token), {
    tools: ['list_monitors'],
  });
  assert.equal(calls[0]?.options?.method, 'GET');
  assert.equal(
    (JSON.parse(String(calls[1]?.options?.body)) as { method: string }).method,
    'tools/list',
  );
  for (const { options } of calls) {
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.redirect, 'error');
    assert.equal(headersOf(options).Authorization, 'Bearer ' + token);
  }
});

test('a retired dashboard drops late reads, rejects stale writes and isolates the next workspace', async (t) => {
  const calls: { path: string; options?: RequestInit }[] = [];
  let status = 200;
  let pending: ((response: Response) => void) | undefined;
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, options?: RequestInit) => {
      calls.push({ path, options });
      if (path.endsWith('/slow'))
        return new Promise<Response>((resolve) => {
          pending = resolve;
        });
      if (path.startsWith('/app/api/'))
        return new Response('invalid', {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      return Response.json({ items: [] }, { status });
    },
  );
  const first = new AbortController();
  const alpha = guardRequest(
    makeRequest(undefined, 'alpha'),
    first.signal,
    () => first.abort(),
  );
  const late = alpha('/app/api/slow');
  first.abort();
  pending?.(Response.json({ items: ['first workspace'] }));
  await assert.rejects(late, { name: 'AbortError' });
  await assert.rejects(alpha('/app/api/incidents', 'POST', {}), {
    name: 'AbortError',
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.options?.signal?.aborted, true);
  assert.equal(headersOf(calls[0]?.options)['X-Downbad-Workspace'], 'alpha');

  for (status of [401, 403]) {
    const next = new AbortController();
    const beta = guardRequest(makeRequest(undefined, 'beta'), next.signal, () =>
      next.abort(),
    );
    await assert.rejects(beta('/app/api/monitors'), { status });
    assert.equal(
      headersOf(calls.at(-1)?.options)['X-Downbad-Workspace'],
      'beta',
    );
    assert.equal(next.signal.aborted, true);
    await assert.rejects(beta('/app/api/monitors', 'DELETE'), {
      name: 'AbortError',
    });
    const token = 'dbk_' + 'z'.repeat(43);
    await assert.rejects(
      inspectDeveloperApi('/v1/monitors', token, new AbortController().signal),
      status === 401 ? /expired, invalid or revoked/ : /required read scope/,
    );
  }
});

test('verification uses a single cookie-free POST without redirects and rejects invalid tokens', async (t) => {
  const token = 'a'.repeat(43);
  let calls = 0;
  t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options?: RequestInit) => {
      ++calls;
      assert.equal(url, '/app/api/email-verification');
      assert.equal(options?.method, 'POST');
      assert.equal(options?.credentials, 'omit');
      assert.equal(options?.redirect, 'error');
      assert.equal(
        (JSON.parse(String(options?.body)) as { token: string }).token,
        token,
      );
      return Response.json({ ok: true });
    },
  );
  assert.equal(await verifyEmail(token + '?'), false);
  assert.equal(await verifyEmail(token), true);
  assert.equal(calls, 1);
});
