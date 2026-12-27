import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import { listen } from './helpers.ts';
import { parsePilot, updatePilot, validHours, validID } from '../src/ui/pages/delhi/pilot.ts';

test('manual checks have no API access, pilot has no analytics, login or URL credentials', async (t) => {
  const base = await listen(t, createSite('http://localhost:1'));
  const guide = await fetch(base + '/delhi');
  assert.match(guide.headers.get('content-security-policy')!, /connect-src 'none'/);
  const manual = await guide.text();
  assert.match(manual, /href="\/delhi\/pilot"/);
  assert.doesNotMatch(manual, /delhi-pilot\.js|probe-v0\.1\.0/);
  const route = base + '/delhi/pilot';
  const shell = await fetch(route);
  assert.equal(shell.status, 200);
  assert.match(shell.headers.get('cache-control')!, /no-store/);
  assert.equal(shell.headers.get('referrer-policy'), 'no-referrer');
  assert.match(shell.headers.get('content-security-policy')!, /connect-src 'self'/);
  assert.match(shell.headers.get('content-security-policy')!, /form-action 'none'/);
  const html = await shell.text();
  assert.match(html, /noindex,nofollow/);
  assert.match(html, /delhi-pilot\.js/);
  assert.doesNotMatch(html, /analytics|main\.js|<form|og:url|<input/);
  const redirect = await fetch(route + '?demo=invalid', { redirect: 'manual' });
  assert.equal(redirect.headers.get('location'), '/delhi/pilot');
});

test('pilot gateway isolates host cookies and worker calls from dashboard identity', async (t) => {
  const seen: {
    path: string | undefined;
    cookie: string | undefined;
    auth: string | undefined;
    workspace: unknown;
    origin: string | undefined;
  }[] = [];
  const api = await listen(t, (req, res) => {
    seen.push({
      path: req.url,
      cookie: req.headers.cookie,
      auth: req.headers.authorization,
      workspace: req.headers['x-downbad-workspace'],
      origin: req.headers.origin,
    });
    res.setHeader('Set-Cookie', [
      '__Host-p95pilot=fixture; Secure; HttpOnly; Path=/; SameSite=Strict',
      'overline-session=other; HttpOnly; Path=/',
    ]);
    res.end('{}');
  });
  const base = await listen(t, createSite(api));
  const cookie = 'overline-session=dashboard; __Host-p95pilot=fixture; extra=other';
  const headers = {
    cookie,
    origin: base,
    authorization: 'Bearer fixture',
    'x-downbad-workspace': 'dashboard',
    'content-type': 'application/json',
  };
  const post = (path: string) => fetch(base + path, { method: 'POST', headers, body: '{}' });
  const route = '/v1/community/browser/status';
  const response = await post(route);
  assert.deepEqual(seen[0], {
    path: route,
    cookie: '__Host-p95pilot=fixture',
    auth: undefined,
    workspace: undefined,
    origin: base,
  });
  assert.deepEqual(response.headers.getSetCookie(), [
    '__Host-p95pilot=fixture; Secure; HttpOnly; Path=/; SameSite=Strict',
  ]);
  for (const path of ['/v1/community/poll', '/v1/community/result']) {
    const res = await post(path);
    assert.deepEqual(seen.at(-1), {
      path,
      cookie: undefined,
      auth: undefined,
      workspace: undefined,
      origin: base,
    });
    assert.deepEqual(res.headers.getSetCookie(), []);
  }
  const app = await post('/app/api/me');
  assert.equal(seen.at(-1)?.cookie, 'overline-session=dashboard');
  assert.deepEqual(app.headers.getSetCookie(), ['overline-session=other; HttpOnly; Path=/']);
  assert.equal((await fetch(base + route)).status, 404);
  assert.equal((await post(route + '?fixture=1')).status, 404);
  assert.equal((await post('/v1/community/browser/other')).status, 404);
  assert.equal(
    (await fetch(base + route, { method: 'POST', headers: { cookie: cookie + '; __Host-p95pilot=other' } }))
      .status,
    400,
  );
  assert.equal(seen.length, 4);
});

test('pilot consent and hours fail closed before any request', async () => {
  const signal = new AbortController().signal;
  assert.equal(validID('A'.repeat(43)), true);
  assert.equal(validID('https://example.test/invite'), false);
  assert.equal(validHours(0, 24), true);
  assert.equal(validHours(23, 23), false);
  assert.equal(validHours(3.1, 4), false);
  await assert.rejects(updatePilot({ action: 'delete' }, undefined, signal), /No pilot session/);
  await assert.rejects(
    updatePilot({ action: 'approve', device: 'bad', consent: true }, 'mock', signal),
    /Device ID/,
  );
  await assert.rejects(
    updatePilot({ action: 'schedule', start: 7, end: 2 }, 'mock', signal),
    /Invalid hours/,
  );
});

test('pilot distinguishes waiting, failed attempts, gaps and withdrawn sessions', () => {
  const host = {
    session: 'fixture',
    expires: 1893400000,
    stop: 1893400000,
    start: 0,
    end: 24,
    lastSuccess: 0,
    lastAttempt: 0,
    next: 0,
    recent: [],
  };
  for (const state of ['waiting', 'paused', 'stale', 'quarantined', 'revoked', 'invited'])
    assert.equal(parsePilot({ ...host, state }).state, state);
  const sample = { at: 1893000000, status: 0, firstMs: 0, totalMs: 8000, error: 'timeout' };
  assert.equal(
    parsePilot({ ...host, state: 'fresh', lastAttempt: sample.at, recent: [sample] }).state,
    'fresh',
  );
  for (const state of ['deleted', 'denied', 'signed_out'])
    assert.deepEqual(parsePilot({ ...host, state }), { state });
  for (const item of [
    null,
    { state: 'fresh' },
    { ...host, state: 'unknown' },
    { ...host, state: 'waiting', session: '' },
    { ...host, state: 'fresh', recent: [{ ...sample, error: 'untrusted error text' }] },
  ])
    assert.throws(() => parsePilot(item));
});
