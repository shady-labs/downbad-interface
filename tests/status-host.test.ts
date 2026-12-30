import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createSite } from '../src/server/site.ts';
import { listen, built } from './helpers.ts';

const host = 'status.pninefive.xyz';
const get = (base: string, path: string, method = 'GET', authority = host) =>
  new Promise<{
    status: number | undefined;
    cookies: string[] | undefined;
    body: string;
  }>((resolve, reject) => {
    request(
      base,
      {
        path,
        method,
        headers: {
          host: authority,
          'x-forwarded-host': 'pninefive.xyz',
          authorization: 'Bearer synthetic',
          cookie: '__Host-overline-session=synthetic',
        },
      },
      (res) => {
        let body = '';
        res
          .setEncoding('utf8')
          .on('data', (chunk) => {
            body += chunk;
          })
          .on('end', () =>
            resolve({
              status: res.statusCode,
              cookies: res.headers['set-cookie'],
              body,
            }),
          );
      },
    )
      .on('error', reject)
      .end();
  });

test('status host is a cookie-free read-only view of the pilot only', async (t) => {
  const paths: string[] = [];
  const api = await listen(t, (req, res) => {
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers.cookie, undefined);
    paths.push(req.url!);
    res.writeHead(200, {
      'content-type': 'application/json',
      'set-cookie': '__Host-overline-session=private',
    });
    res.end(
      JSON.stringify({
        title: 'Public pilot',
        theme: 'graphite',
        components: [],
        incidents: [],
        updatedAt: new Date().toISOString(),
      }),
    );
  });
  const site = await listen(t, createSite(api));
  for (const path of [
    '/',
    '/status/pilot',
    '/status/pilot/',
    '/status/pilot/data',
    '/status/pilot/data?history=1',
  ]) {
    const result = await get(site, path);
    assert.equal(result.status, 200);
    assert.equal(result.cookies, undefined);
    assert.match(result.body, /Public pilot/);
    assert.doesNotMatch(
      result.body,
      /analytics-[A-Z0-9]{8}\.js|main-[A-Z0-9]{8}\.js|synthetic/,
    );
  }
  assert.equal((await get(site, '/', 'HEAD')).body, '');
  assert.equal((await get(site, built('status-history.js'))).status, 200);
  for (const path of [
    '/app',
    '/admin',
    '/admin/workspace/example',
    '/connect',
    '/v1/radar',
    '/status/other',
    '/status/pilot/data?private=1',
    '/status/pilot/../app',
    '/app/auth/session',
    '/mcp',
    '/heartbeat/test',
    '/.well-known/webauthn',
    '/?request=test',
    '/assets/not-a-route',
  ]) {
    assert.equal(
      (await get(site, path, 'GET', 'STATUS.PNINEFIVE.XYZ.:443')).status,
      404,
      path,
    );
  }
  assert.equal((await get(site, '/', 'POST')).status, 404);
  assert.deepEqual(paths, [
    '/status/pilot',
    '/status/pilot',
    '/status/pilot',
    '/status/pilot/data',
    '/status/pilot/data?history=1',
    '/status/pilot',
  ]);
});

test('a missing, malformed or redirected status response cannot claim healthy', async (t) => {
  for (const code of [200, 302, 404, 500]) {
    const api = await listen(t, (_req, res) => {
      res.writeHead(code, {
        'content-type': 'application/json',
        location: '/admin',
      });
      res.end('{"title":"All services operational"}');
    });
    const site = await listen(t, createSite(api));
    for (const path of ['/', '/status/pilot/data?history=1']) {
      const result = await get(site, path);
      assert.equal(result.status, code === 404 ? 404 : 503);
      assert.doesNotMatch(result.body, /operational|admin/);
    }
  }
});
