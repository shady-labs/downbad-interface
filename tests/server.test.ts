// Express site, same-origin API gateway and the Markdown guides it serves.
import assert from 'node:assert/strict';
import test from 'node:test';
import release from '../src/shared/agent-release.json' with { type: 'json' };
import { shareOrigin } from '../src/shared/brand.ts';
import { cliCommands } from '../src/shared/cli.ts';
import type { StatusSnapshot } from '../src/shared/contracts.ts';
import { computerPrompt, machinePrompt } from '../src/shared/machine.ts';
import { reportSignature } from '../src/server/apiGateway.ts';
import { createSite } from '../src/server/site.ts';
import { deferred, fixtures, json, listen, setEnv, built } from './helpers.ts';

const offline = 'http://localhost:1';
const header = (response: Response, name: string) =>
  response.headers.get(name) ?? '';

// ── Public pages and static assets ────────────────────────────────────────────

test('email artwork stays public, cookie-free and independent of hashed UI bundles', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const [file, w, h] of [
    ['logo', 88, 88],
    ['bot', 576, 224],
  ] as const) {
    const res = await fetch(base + '/assets/email-' + file + '-v1.png', {
      redirect: 'error',
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/png');
    assert.equal(res.headers.get('set-cookie'), null);
    const png = Buffer.from(await res.arrayBuffer());
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), w);
    assert.equal(png.readUInt32BE(20), h);
  }
});

test('only dashboard pages start the session request with the scripts', async (t) => {
  const base = await listen(t, createSite(offline));
  const preload =
    '<link rel="preload" href="/app/auth/session" as="fetch" crossorigin="anonymous"/>';
  for (const [path, expected] of [
    ['/app', true],
    ['/connect', true],
    ['/', false],
    ['/demo', false],
    ['/docs', false],
  ] as const) {
    const html = await (
      await fetch(base + path, { headers: { accept: 'text/html' } })
    ).text();
    assert.equal(html.includes(preload), expected, path);
  }
});

test('each page preloads every chunk it hydrates with in one round trip', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const [path, page] of [
    ['/', 'Landing'],
    ['/app', 'Dashboard'],
    ['/demo', 'Demo'],
  ] as const) {
    const html = await (
      await fetch(base + path, { headers: { accept: 'text/html' } })
    ).text();
    const chunks = [
      ...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g),
    ].map((match) => match[1] ?? '');
    assert.ok(
      chunks.some((href) => href.includes('/' + page + '-')),
      path + ' preloads ' + page,
    );
    for (const href of chunks) {
      assert.match(href, /^\/assets\/chunks\/[\w-]+\.js$/);
      assert.equal((await fetch(base + href)).status, 200, href);
    }
  }
});

test('pages link only fingerprinted, immutable files and are never stored', async (t) => {
  const base = await listen(t, createSite(offline));
  // Only these keep a fixed URL, because other sites and mail clients hold it.
  const stable = new Set([
    '/assets/pninefive.svg',
    '/assets/geist-mono-LICENSE.txt',
  ]);
  for (const path of [
    '/',
    '/radar',
    '/docs',
    '/changelog',
    '/delhi',
    '/app',
    '/connect',
    '/demo',
  ]) {
    const page = await fetch(base + path, { headers: { accept: 'text/html' } });
    assert.equal(page.headers.get('cache-control'), 'no-store', path);
    const files = [
      ...(await page.text()).matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g),
    ]
      .map((match) => match[1] ?? '')
      .filter((href) => !stable.has(href));
    assert.ok(files.length > 1, path);
    for (const href of files) {
      assert.match(href, /-[A-Z0-9]{8}\.(?:js|css)$/, path + ' links ' + href);
      const file = await fetch(base + href);
      assert.equal(
        file.headers.get('cache-control'),
        'public, max-age=31536000, immutable',
        href,
      );
      await file.body?.cancel();
    }
  }
});

test('public UI and demo work without an API or secrets', async (t) => {
  const base = await listen(t, createSite(offline));
  const home = await fetch(base, { headers: { accept: 'text/html' } });
  assert.match(header(home, 'vary'), /Accept/);
  const html = await home.text();
  assert.doesNotMatch(html, /down bad/i);
  assert.match(html, /<a href="\/" class="brand" aria-label="pninefive">/);
  for (const variant of ['full', 'short']) {
    assert.ok(html.includes(`<svg class="brand-${variant}"`));
  }
  assert.ok(html.includes('Live gateway monitor'));
  assert.ok(html.includes('/demo?outage=1'));
  assert.doesNotMatch(html, /orbit-labs|Last 60 checks/);
  assert.match(html, /<title>pninefive · Uptime monitoring/);
  for (const text of ['Try the demo', 'Simulate outage', '/docs#mcp'])
    assert.ok(html.includes(text));
  assert.match(
    await (await fetch(base + '/app')).text(),
    /data-page="workspace"/,
  );
  const docs = await (await fetch(base + '/docs')).text();
  for (const id of ['api', 'mcp']) assert.ok(docs.includes('id="' + id + '"'));
  const demo = await fetch(base + '/demo');
  assert.match(header(demo, 'content-security-policy'), /connect-src 'none'/);
  assert.match(await demo.text(), /<body\b[^>]*data-demo="">/);
  assert.equal(demo.headers.get('set-cookie'), null);
  const css = await (await fetch(base + built('theme.css'))).text();
  const fontName = css.match(/geist-mono-[A-Z0-9]+\.woff2/)?.[0];
  assert.ok(fontName);
  const font = await fetch(base + '/assets/' + fontName);
  assert.equal(
    Buffer.from(await font.arrayBuffer())
      .subarray(0, 4)
      .toString(),
    'wOF2',
  );
  const main = await (await fetch(base + built('main.js'))).text();
  const lazy = main.match(/\.\/chunks\/[^"']+\.js/)?.[0];
  assert.ok(lazy);
  assert.equal((await fetch(base + '/assets/' + lazy.slice(2))).status, 200);
  for (const path of [
    built('main.js'),
    built('app.css'),
    built('theme.css'),
    built('status-history.js'),
    '/assets/pninefive.svg',
    '/assets/down-bad.svg',
    '/overline.svg',
  ])
    assert.equal((await fetch(base + path)).status, 200, path);
  for (const path of [
    '/.env',
    '/src/index.ts',
    '/src/server/site.ts',
    '/internal/tick',
    '/app/admin.html',
    '/dist/render.js',
    '/assets/../src/ui/main.tsx',
  ])
    assert.equal((await fetch(base + path)).status, 404, path);
});

test('hosted radar metadata keeps the historical bookmark and advertises the current link', async (t) => {
  setEnv(t, 'OVERLINE_APP_ORIGIN', 'https://overline-pilot.vercel.app');
  setEnv(t, 'VERCEL_ENV', 'production');
  const catalog = await listen(t, (_req, res) =>
    res.end(JSON.stringify({ items: [{ slug: 'down-bad' }] })),
  );
  const base = await listen(t, createSite(catalog));
  for (const slug of ['down-bad', 'pninefive']) {
    const html = await (
      await fetch(base + '/radar/' + slug + '?range=7d')
    ).text();
    assert.ok(html.includes('rel="icon" href="/assets/pninefive.svg"'));
    assert.ok(
      html.includes(
        'rel="canonical" href="https://pninefive.xyz/radar/pninefive"',
      ),
    );
    assert.ok(html.includes('property="og:site_name" content="pninefive"'));
  }
  setEnv(t, 'VERCEL_ENV', 'preview');
  assert.doesNotMatch(
    await (await fetch(base + '/radar')).text(),
    /rel="canonical"/,
  );
});

test('public pages and assistant guides use the same product name', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const path of [
    '/app',
    '/connect',
    '/demo',
    '/docs',
    '/changelog',
    '/get-started.md',
    '/llms.txt',
  ]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    const body = await response.text();
    assert.match(body, /pninefive/, path);
    if (path === '/changelog') {
      assert.match(body, /down bad is now pninefive/);
      assert.match(body, /Explore down bad without signing up/);
    } else assert.doesNotMatch(body, /down bad/i, path);
  }
});

test('every public page shares the home header with radar, theme and sign in', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const path of ['/', '/radar', '/docs', '/changelog', '/missing-page']) {
    const html = await (
      await fetch(base + path, { headers: { accept: 'text/html' } })
    ).text();
    const header = html.match(/<header class="top[\s\S]*?<\/header>/)?.[0];
    assert.ok(header, path);
    for (const part of [
      'href="/radar"',
      'href="/docs"',
      'href="/changelog"',
      'data-theme-toggle',
      'href="/app?login"',
    ])
      assert.ok(header.includes(part), path + ' ' + part);
  }
});

test('only the no-store connect page allows loopback installer requests', async (t) => {
  const base = await listen(t, createSite(offline));
  const page = await fetch(base + '/connect');
  assert.match(await page.text(), /data-page="connect"/);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  const policy = header(page, 'content-security-policy');
  assert.ok(
    policy.endsWith("; connect-src 'self' http://127.0.0.1:*/connect/"),
  );
  for (const path of ['/app', '/demo', '/docs']) {
    const response = await fetch(base + path);
    assert.doesNotMatch(
      header(response, 'content-security-policy'),
      /127\.0\.0\.1/,
    );
  }
});

test('unconfigured previews serve the demo and block API and admin access', async (t) => {
  setEnv(t, 'VERCEL_ENV', 'preview');
  const base = await listen(t, createSite(''));
  assert.equal((await fetch(base + '/demo')).status, 200);
  for (const path of ['/admin', '/app/api/monitors', '/health']) {
    assert.equal((await fetch(base + path)).status, 503);
  }
});

test('hosted login uses the configured passkey origin and leaves the demo independent', async (t) => {
  const upstream = await listen(t, (_, res) =>
    res.writeHead(302, { location: '/app?admin-login' }).end(),
  );
  const origin = 'https://pilot.example.org';
  const base = await listen(t, createSite(upstream, undefined, origin));
  const admin = await fetch(base + '/admin', { redirect: 'manual' });
  assert.equal(admin.status, 302);
  assert.equal(admin.headers.get('location'), origin + '/app?admin-login');
  const app = await fetch(base + '/app?login');
  assert.ok((await app.text()).includes('data-app-origin="' + origin + '"'));
  assert.doesNotMatch(
    await (await fetch(base + '/demo')).text(),
    /data-app-origin/,
  );
  assert.throws(() =>
    createSite(upstream, undefined, 'https://other.example.org/app'),
  );
});

test('radar pages render without credentials and read through the public gateway', async (t) => {
  const api = await listen(t, (req, res) => {
    assert.equal(req.url, '/v1/radar');
    assert.equal(req.headers.authorization, undefined);
    res.setHeader('Content-Type', 'application/json');
    res.end('{"items":[{"slug":"github"}]}');
  });
  const site = await listen(t, createSite(api));
  for (const path of ['/radar', '/radar/github']) {
    const html = await (await fetch(site + path)).text();
    assert.ok(html.includes('data-radar="' + path + '"'));
    assert.ok(html.includes('pninefive radar'));
    assert.doesNotMatch(html, /down bad|Overline/);
  }
  assert.equal((await fetch(site + '/radar/github/private')).status, 404);
  assert.deepEqual(await json(await fetch(site + '/v1/radar')), {
    items: [{ slug: 'github' }],
  });
});

test('only a widget page may be framed, and only by its own sites', async (t) => {
  const mine = 'a'.repeat(26);
  const open = 'b'.repeat(26);
  const gone = 'c'.repeat(26);
  const snapshot = (anySite: boolean, origins: string[]) => ({
    name: 'Legion',
    range: '24h',
    metrics: ['cpu'],
    anySite,
    origins,
    current: {
      time: Date.now(),
      cpu: 12,
      memory: null,
      disk: null,
      rx: null,
      tx: null,
    },
    history: { until: Date.now(), width: 3600000, slots: 24, items: [] },
  });
  const seen: (string | undefined)[] = [];
  const api = await listen(t, (req, res) => {
    seen.push(req.headers.cookie);
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/widget/' + mine + '/data')
      return res.end(
        JSON.stringify(
          snapshot(false, [
            'https://portfolio.example',
            'https://x.example; script-src *',
          ]),
        ),
      );
    if (req.url === '/widget/' + open + '/data')
      return res.end(JSON.stringify(snapshot(true, [])));
    res.statusCode = 404;
    res.end('{"error":"Not found"}');
  });
  const site = await listen(t, createSite(api));
  const page = (id: string, base = site) =>
    fetch(base + '/widget/' + id, {
      headers: { accept: 'text/html', cookie: 'overline_session=secret' },
    });

  const framed = await page(mine);
  assert.equal(framed.status, 200);
  assert.equal(header(framed, 'x-frame-options'), '');
  assert.match(
    header(framed, 'content-security-policy'),
    /frame-ancestors 'self' https:\/\/portfolio\.example;/,
  );
  assert.doesNotMatch(header(framed, 'content-security-policy'), /x\.example/);
  assert.equal(header(framed, 'cache-control'), 'no-store');
  const html = await framed.text();
  assert.ok(html.includes('data-widget="' + mine + '"'));
  assert.ok(html.includes('Legion'));
  assert.match(html, /widget-[A-Z0-9]{8}\.js|\/assets\/widget\.js/);
  assert.doesNotMatch(html, /main-[A-Z0-9]{8}\.js|\/assets\/main\.js/);
  for (const [, href] of html.matchAll(
    /<link rel="modulepreload" href="([^"]+)"/g,
  ))
    assert.equal((await fetch(site + href)).status, 200, href);
  // The server reads the widget without the visitor's cookies.
  assert.ok(seen.every((cookie) => cookie === undefined));

  assert.match(
    header(await page(open), 'content-security-policy'),
    /frame-ancestors \*;/,
  );
  const missing = await page(gone);
  assert.equal(missing.status, 404);
  assert.match(
    header(missing, 'content-security-policy'),
    /frame-ancestors \*;/,
  );
  assert.ok((await missing.text()).includes('Widget unavailable'));
  const down = await page(mine, await listen(t, createSite(offline)));
  assert.equal(down.status, 503);
  assert.ok((await down.text()).includes('Widget unavailable'));

  // Every other page still refuses to be framed, including malformed widget IDs.
  for (const path of ['/', '/app', '/demo', '/widget/' + mine.toUpperCase()]) {
    const response = await fetch(site + path, {
      headers: { accept: 'text/html' },
    });
    assert.equal(header(response, 'x-frame-options'), 'DENY', path);
    assert.match(
      header(response, 'content-security-policy'),
      /frame-ancestors 'none'/,
    );
  }
  // The page refreshes through the gateway; nothing else under /widget is forwarded.
  assert.match(
    await (await fetch(site + '/widget/' + mine + '/data')).text(),
    /"name":"Legion"/,
  );
  const before = seen.length;
  assert.equal((await fetch(site + '/widget/' + mine + '/admin')).status, 404);
  assert.equal(seen.length, before);
});

// ── Same-origin gateway ───────────────────────────────────────────────────────

const page: StatusSnapshot = {
  title: 'Public',
  theme: 'graphite',
  updatedAt: new Date().toISOString(),
  components: [
    { id: 'one', name: 'Dashboard', source: 'manual', state: 'maintenance' },
  ],
  incidents: [
    fixtures.incident({
      state: 'monitoring',
      componentId: 'one',
      title: '<script>',
      updates: [],
    }),
  ],
};

test('every web shell loads the scrollbar controller independently of hydration', async (t) => {
  const upstream = await listen(t, (req, res) => {
    if (req.url === '/status/pilot') return res.end(JSON.stringify(page));
    res.writeHead(404).end();
  });
  const site = await listen(t, createSite(upstream));
  const asset = built('scrollbars.js');
  for (const path of [
    '/docs',
    '/app',
    '/demo',
    '/status/pilot',
    '/delhi',
    '/delhi/pilot',
    '/widget/' + 'a'.repeat(26),
  ]) {
    const response = await fetch(site + path);
    assert.ok(
      (await response.text()).includes(
        '<script type="module" src="' + asset + '"',
      ),
      path,
    );
  }
  assert.equal((await fetch(site + asset)).status, 200);
});

test('same-origin gateway preserves auth and API boundaries', async (t) => {
  assert.throws(() => createSite('https://user:secret@example.org'));
  const upstream = await listen(t, async (req, res) => {
    if (req.url === '/admin') {
      if (req.headers.cookie === 'overline-session=ok')
        return res.writeHead(204).end();
      return res.writeHead(302, { location: '/app?admin-login' }).end();
    }
    if (req.url === '/status/pilot') return res.end(JSON.stringify(page));
    if (req.url === '/status/pilot/data') return res.end('{"public":true}');
    const chunks: Buffer[] = [];
    for await (const data of req) chunks.push(data as Buffer);
    res.setHeader('set-cookie', [
      'overline-session=ok; HttpOnly',
      'overline-challenge=; Max-Age=0',
    ]);
    res.end(
      JSON.stringify([
        req.headers.origin,
        req.headers.cookie,
        Buffer.concat(chunks).toString(),
      ]),
    );
  });
  const base = await listen(t, createSite(upstream));
  const out = await fetch(base + '/admin', { redirect: 'manual' });
  assert.equal(out.status, 302);
  assert.equal(out.headers.get('location'), '/app?admin-login');
  const auth = await fetch(base + '/app/auth/login/verify', {
    method: 'POST',
    headers: { origin: base, cookie: 'other=private; overline-challenge=test' },
    body: 'test',
  });
  assert.deepEqual(await json(auth), [base, 'overline-challenge=test', 'test']);
  assert.equal(auth.headers.getSetCookie().length, 2);
  const inside = await fetch(base + '/admin', {
    headers: { cookie: 'overline-session=ok' },
  });
  assert.match(await inside.text(), /God Mode/);
  assert.match(
    await (await fetch(base + '/status/pilot')).text(),
    /data-theme="graphite"/,
  );
  assert.deepEqual(await json(await fetch(base + '/status/pilot/data')), {
    public: true,
  });
});

test('only an anonymous, successful radar snapshot is shared at the edge', async (t) => {
  let status = 200;
  let cookie = false;
  const upstream = await listen(t, (req, res) => {
    if (req.url === '/health') return res.end('ok');
    if (cookie) res.setHeader('set-cookie', 'probe=1');
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end('{"items":[],"serverTime":0}');
  });
  const site = await listen(t, createSite(upstream));
  const cache = async (init?: RequestInit) =>
    (await fetch(site + '/v1/radar', init)).headers.get('cache-control');
  assert.match((await cache()) ?? '', /^public, max-age=0, s-maxage=5,/);
  assert.equal(
    await cache({ headers: { authorization: 'Bearer x' } }),
    'no-store',
  );
  cookie = true;
  assert.equal(await cache(), 'no-store');
  cookie = false;
  status = 503;
  assert.equal(await cache(), 'no-store');
});

test(
  'abandoning a radar poll cancels the pending upstream request',
  { timeout: 5000 },
  async (t) => {
    const started = deferred();
    const stopped = deferred();
    const upstream = await listen(t, (req, res) => {
      if (req.url === '/health') return res.end('ok');
      res.on('close', () => stopped.resolve());
      res.write('{"items":');
      started.resolve();
    });
    const site = await listen(t, createSite(upstream));
    const controller = new AbortController();
    const pending = fetch(site + '/v1/radar', { signal: controller.signal });
    await started.promise;
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    await stopped.promise;
    assert.equal(await (await fetch(site + '/health')).text(), 'ok');
  },
);

test(
  'abandoned workspace reads release the upstream body even when headers arrive late',
  { timeout: 5000 },
  async (t) => {
    const started = deferred();
    const gone = deferred();
    const stopped = deferred();
    const upstream = await listen(t, async (req, res) => {
      if (req.url === '/health') return res.end('ok');
      started.resolve();
      await gone.promise;
      res.once('close', () => stopped.resolve());
      res.write('{"items":');
    });
    const app = createSite(upstream);
    const site = await listen(t, (req, res) => {
      res.once('close', () => gone.resolve());
      app(req, res);
    });
    const controller = new AbortController();
    const pending = fetch(site + '/app/api/monitors', {
      signal: controller.signal,
    });
    await started.promise;
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    await stopped.promise;
    assert.equal(await (await fetch(site + '/health')).text(), 'ok');
  },
);

test('dashboard, REST and MCP preserve optional workspace scope and legacy requests omit the hint', async (t) => {
  const upstream = await listen(t, (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({ slug: req.headers['x-downbad-workspace'] || null }),
    );
  });
  const base = await listen(t, createSite(upstream));
  const headers = { 'X-Downbad-Workspace': 'alpha' };
  for (const path of [
    '/app/api/monitors',
    '/app/api/servers/one/updates',
    '/admin/workspace/visit/api/email-alerts',
    '/admin/workspace/visit/api/email-alerts/rules/id/test',
    '/app/api/developers',
    '/v1/monitors',
    '/mcp',
  ]) {
    assert.deepEqual(
      await json(await fetch(base + path, { headers, method: 'POST' })),
      { slug: 'alpha' },
    );
    assert.deepEqual(await json(await fetch(base + path)), { slug: null });
  }
  for (const path of [
    '/app/auth/session',
    '/health',
    '/admin/manage',
    '/admin/workspace/visit/api/email-verification',
  ]) {
    assert.deepEqual(await json(await fetch(base + path, { headers })), {
      slug: null,
    });
  }
});

test('installer scripts support anonymous GET and HEAD on two fixed paths only', async (t) => {
  const seen: (string | undefined)[][] = [];
  const upstream = await listen(t, (req, res) => {
    seen.push([
      req.method,
      req.url,
      req.headers.authorization,
      req.headers.cookie,
    ]);
    res
      .writeHead(req.url?.endsWith('sh') ? 200 : 503, { 'Set-Cookie': 'bad=1' })
      .end('signed release installer');
  });
  const base = await listen(t, createSite(upstream));
  for (const [path, status] of [
    ['install.sh', 200],
    ['install.ps1', 503],
    ['install.sh?x', 404],
    ['other', 404],
  ] as const) {
    const response = await fetch(base + '/cli/' + path, {
      method: 'HEAD',
      headers: {
        cookie: 'overline-session=private',
        authorization: 'Bearer secret',
      },
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  const script = await fetch(base + '/cli/install.sh', {
    headers: {
      cookie: 'overline-session=private',
      authorization: 'Bearer secret',
    },
  });
  assert.equal(script.headers.get('set-cookie'), null);
  assert.equal(await script.text(), 'signed release installer');
  assert.equal(
    (await fetch(base + '/cli/install.sh', { method: 'POST' })).status,
    404,
  );
  assert.equal((await fetch(base + '/cli/install.sh?x')).status, 404);
  assert.deepEqual(
    seen,
    [
      ['HEAD', '/cli/install.sh'],
      ['HEAD', '/cli/install.ps1'],
      ['GET', '/cli/install.sh'],
    ].map((pair) => [...pair, undefined, undefined]),
  );
});

test('bearer routes drop ambient cookies and preserve the API correlation ID', async (t) => {
  const upstream = await listen(t, (req, res) => {
    assert.equal(req.headers.cookie, undefined);
    assert.equal(req.headers.authorization, 'Bearer test');
    res.writeHead(200, { 'X-Downbad-Correlation': 'sample-id' }).end();
  });
  const base = await listen(t, createSite(upstream));
  for (const path of ['/mcp', '/v1/monitors', '/v1/agent/updates']) {
    const response = await fetch(base + path, {
      headers: {
        cookie: 'overline-session=private',
        authorization: 'Bearer test',
      },
    });
    assert.equal(response.headers.get('x-downbad-correlation'), 'sample-id');
  }
});

test('MCP gateway forwards protocol negotiation and omits session cookies', async (t) => {
  const api = await listen(t, (req, res) => {
    res.end(
      JSON.stringify({
        path: req.url,
        cookie: req.headers.cookie,
        version: req.headers['mcp-protocol-version'],
        auth: req.headers.authorization,
      }),
    );
  });
  const base = await listen(t, createSite(api));
  const headers = {
    cookie: 'overline-session=fake',
    'MCP-Protocol-Version': '2025-06-18',
    authorization: 'Bearer fixture',
  };
  const reply = await fetch(base + '/mcp', {
    method: 'POST',
    headers,
    body: '{}',
  });
  assert.deepEqual(await json(reply), {
    path: '/mcp',
    version: '2025-06-18',
    auth: 'Bearer fixture',
  });
  const openapi = (await json(await fetch(base + '/openapi.json'))) as {
    path: string;
  };
  assert.equal(openapi.path, '/openapi.json');
  assert.equal((await fetch(base + '/mcp/private')).status, 404);
});

test('only hosted reports convey the edge address and ignore injected hints', async (t) => {
  const key = 'x'.repeat(64);
  assert.equal(
    reportSignature(key, '1730000000', '1.1.1.1', 'Bearer test'),
    '7e58296422fa0ac0ac4c7dd9eb56242011a0e444f6bbc67e0ba6074a21ecbee9',
  );
  setEnv(t, 'DOWNBAD_REPORT_RELAY_KEY', process.env.DOWNBAD_REPORT_RELAY_KEY);
  const upstream = await listen(t, (req, res) => {
    const ip = req.headers['downbad-report-ip'] as string | undefined;
    if (ip)
      assert.equal(
        req.headers['downbad-report-signature'],
        reportSignature(
          key,
          req.headers['downbad-report-time'] as string,
          ip,
          'Bearer test',
        ),
      );
    else assert.equal(req.headers['downbad-report-signature'], undefined);
    res.end(ip ?? '');
  });
  const base = await listen(t, createSite(upstream));
  setEnv(t, 'VERCEL', process.env.VERCEL);
  const send = async (ip: string, path = 'agent/report', method = 'POST') =>
    (
      await fetch(base + '/v1/' + path, {
        method,
        headers: {
          authorization: 'Bearer test',
          'downbad-report-signature': 'bad',
          'x-vercel-forwarded-for': ip,
          'downbad-report-ip': '8.8.4.4',
          'x-forwarded-for': '1.1.1.1',
        },
      })
    ).text();
  delete process.env.VERCEL;
  assert.equal(await send('8.8.8.8'), '');
  process.env.VERCEL = '1';
  delete process.env.DOWNBAD_REPORT_RELAY_KEY;
  assert.equal(await send('8.8.8.8'), '');
  process.env.DOWNBAD_REPORT_RELAY_KEY = key;
  assert.equal(await send('8.8.8.8'), '8.8.8.8');
  assert.equal(await send('2606:4700::1'), '2606:4700::1');
  assert.equal(await send('8.8.8.8, 1.1.1.1'), '');
  for (const path of ['agent/claim', 'agent/updates', 'servers'])
    assert.equal(await send('8.8.8.8', path), '');
  assert.equal(await send('8.8.8.8', 'agent/report', 'GET'), '');
});

test('only the running agent report forwards its build identifier', async (t) => {
  const build = JSON.stringify({ kind: 'windows', version: 'v1.4.0' });
  const upstream = await listen(t, (req, res) => {
    assert.equal(req.headers.cookie, undefined);
    res.end(req.headers['downbad-agent'] ?? '');
  });
  const base = await listen(t, createSite(upstream));
  assert.equal(
    await (
      await fetch(base + '/v1/agent/report', {
        headers: { 'Downbad-Agent': build },
      })
    ).text(),
    '',
  );
  assert.equal(
    await (await fetch(base + '/v1/agent/report', { method: 'POST' })).text(),
    '',
  );
  for (const path of [
    '/v1/agent/report',
    '/v1/agent/updates',
    '/v1/agent/claim',
    '/app/api/servers/one/updates',
  ]) {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'Downbad-Agent': build },
    });
    assert.equal(
      await response.text(),
      path === '/v1/agent/report' ? build : '',
    );
  }
});

test('only successful agent reports can negotiate optional interface readings', async (t) => {
  const upstream = await listen(t, (req, res) => {
    assert.equal(req.headers['pninefive-interfaces'], undefined);
    const url = new URL(req.url!, 'http://localhost');
    res.statusCode = Number(url.searchParams.get('status') || 204);
    res.setHeader(
      'Pninefive-Interfaces',
      url.searchParams.get('capability') ?? '1',
    );
    res.end();
  });
  const base = await listen(t, createSite(upstream));
  const capability = async (path: string, method = 'POST') =>
    (
      await fetch(base + '/v1/agent/' + path, {
        method,
        headers: { 'Pninefive-Interfaces': '1' },
      })
    ).headers.get('pninefive-interfaces');
  assert.equal(await capability('report'), '1');
  assert.equal(await capability('report', 'GET'), null);
  for (const path of [
    'report?status=200',
    'report?status=403',
    'report?status=503',
    'report?capability=2',
    'claim',
    'updates',
  ]) {
    assert.equal(await capability(path), null);
  }
});

test('report links and screenshots require the upstream admin session and stay private', async (t) => {
  const image = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 255]);
  const api = await listen(t, (req, res) => {
    if (req.headers.cookie !== 'overline-session=fixture')
      return res.writeHead(403).end();
    res.writeHead(200, { 'Content-Type': 'image/png' }).end(image);
  });
  const base = await listen(t, createSite(api));
  const capture = '/admin/reports/example/images/one';
  for (const path of ['/admin/reports', '/admin/reports/example', capture]) {
    const denied = await fetch(base + path);
    assert.equal(denied.status, 403);
    assert.match(header(denied, 'cache-control'), /no-store/);
  }
  const res = await fetch(base + capture, {
    headers: { Cookie: 'overline-session=fixture' },
  });
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), image);
});

// ── Guides for people and assistants ──────────────────────────────────────────

test('the CLI guide and Markdown use the dashboard installation and verification examples', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const path of ['/docs/cli.md', '/docs.md', '/llms-full.txt']) {
    const doc = await (await fetch(base + path)).text();
    for (const command of Object.values(cliCommands))
      assert.ok(doc.includes(command), path + ' lacks ' + command);
    assert.ok(doc.includes('downbad login --write'));
  }
});

test('machine guides disclose scheduled work and retire the updater before the reporter', async (t) => {
  const base = await listen(t, createSite(offline));
  const guide = await (await fetch(base + '/get-started.md')).text();
  for (const note of [
    'DOWNBAD_AUTO_UPDATE=0',
    'SYSTEM',
    'Local Service',
    'signed stable updates',
  ])
    assert.ok(guide.includes(note), note);
  for (const path of ['/docs.md', '/llms-full.txt']) {
    const doc = await (await fetch(base + path)).text();
    const disable = doc.indexOf(
      '"$HOME/.overline/updates/updater" updates disable',
    );
    assert.ok(
      disable >= 0 && disable < doc.indexOf('docker rm overline-agent'),
      path,
    );
    for (const note of [
      '/opt/downbad-agent/updates/updater updates disable linux',
      '0755',
      'OpenSSL 3',
      'Scheduled checks continue',
      'DOWNBAD_AUTO_UPDATE=0',
    ]) {
      assert.ok(doc.includes(note), path + ' lacks ' + note);
    }
  }
});

test('agent index points to live guides derived from documentation', async (t) => {
  const base = await listen(t, createSite(offline));
  const get = async (path: string) => {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    return response.text();
  };
  const index = await get('/llms.txt');
  const full = await get('/llms-full.txt');
  const start = await get('/get-started.md');
  const checkConsent = (text: string) => {
    for (const phrase of [
      'native question tool',
      'Approve and Decline',
      'Only if no interactive tool',
      'ask in chat',
      'decline, dismissal, timeout',
      'Never retry',
      'user-only browser approval',
      'authorized reads',
      'alert delivery',
      'public status',
    ]) {
      assert.ok(text.includes(phrase), phrase);
    }
  };
  for (const text of [index, full, start, await get('/docs.md')])
    checkConsent(text);
  assert.equal(full.split('native question tool when available').length, 2);
  assert.ok(full.includes(start));
  const routing = start.split('## Install on the confirmed host')[0];
  assert.ok(routing);
  for (const text of [
    'Ask only for missing details',
    'Do not inspect the local computer first',
    'AWS',
    'Session Manager',
    'Never substitute',
    'both',
    'No agent is needed',
    'Never ask for cloud credentials',
  ])
    assert.ok(routing.includes(text), text);
  assert.ok(!machinePrompt.includes('this machine'));
  for (const text of [
    'Create a free account',
    'same pending request',
    'Connect & monitor',
    'Add uptime check',
    'Create monitor',
    'Link an existing monitor',
    'Linked servers',
    'first accepted report',
    'pending items',
  ])
    assert.ok(start.includes(text), text);
  const machine = start
    .split('## Install on the confirmed host')[1]
    ?.split('## Monitor a project')[0];
  assert.ok(machine);
  assert.doesNotMatch(machine, /enroll[.](ps1|sh)|-ExecutionPolicy/i);
  assert.match(machine, /EXE directly as Administrator/);
  assert.match(machine, /single argument enroll/);
  for (const phrase of [
    'DOWNBAD_MONITOR_TARGET',
    'environment of this enrollment process only',
    'already elevated private terminal',
    'Do not retry a rejected proposal as host-only',
    'verify the prefilled endpoint',
    'select Server + public check and enter the confirmed endpoint',
  ]) {
    assert.ok(machine.includes(phrase), phrase);
  }
  assert.ok(
    machine.indexOf('DOWNBAD_MONITOR_TARGET') <
      machine.indexOf('Connect & monitor'),
  );
  assert.ok(machine.includes('Native downloads · ' + release.version));
  for (const os of ['windows', 'linux', 'darwin'] as const)
    for (const arch of ['amd64', 'arm64'] as const) {
      const name =
        'downbad-agent-' + os + '-' + arch + (os === 'windows' ? '.exe' : '');
      assert.ok(
        machine.includes(
          release.base + '/' + name + ') SHA-256 ' + release.hashes[os][arch],
        ),
      );
    }
  assert.match(machine, /Before downloading.*Approve installation and Decline/);
  assert.match(machine, /grants no assistant access/);
  assert.match(machine, /Never read the code into chat/);
  for (const text of [
    'default browser once',
    'headless host',
    'Connect machine on https://pninefive.xyz/connect',
    'Use a code',
    'C to copy',
    'Never control the approval page',
    'Skip optional MCP',
    'Only the user selects',
  ])
    assert.ok(machine.includes(text), text);
  assert.match(machine, /Windows/);
  assert.match(machine, /macOS/);
  assert.match(machine, /Linux needs local Docker/);
  assert.match(machine, /first report/);
  assert.doesNotMatch(machine, /downbad (login|apply)/);
  assert.ok(machinePrompt.length < 85);
  const home = await (
    await fetch(base + '/', { headers: { accept: 'text/html' } })
  ).text();
  assert.match(home, /href="\/app#monitors\?new=1"/);
  assert.match(home, /href="\/app#infrastructure"/);
  assert.match(home, /href="\/app#monitors\?github"/);
  assert.equal(home.split('Computer or server').length, 2);
  // Dashboard links work before hydration. Only the assistant mode displays prompts.
  assert.ok(!home.includes(machinePrompt));
  for (const id of [
    'account',
    'teams',
    'monitors',
    'servers',
    'private',
    'alerts',
    'status',
    'mcp',
    'cli',
    'config',
    'skills',
    'deployments',
    'api',
  ]) {
    const path = '/docs/' + id + '.md';
    assert.ok(index.includes(path));
    const guide = await get(path);
    assert.ok(guide.startsWith('## '));
    checkConsent(guide);
    const [, heading, policy, body] =
      guide.match(/^(## [^\n]+)\n\n([\s\S]+?)\n\n(Apply this to [^\n]+)\n\n/) ??
      [];
    assert.ok(heading && policy && body);
    assert.ok(
      full.includes(guide.replace(policy + '\n\n' + body + '\n\n', '').trim()),
    );
  }
  assert.match(full, /bearer_token_env_var/);
  assert.doesNotMatch(
    full,
    /MCP support is planned|no hosted MCP|dbk_[\w-]{43}/,
  );
});

test('PC setup hands enrollment to the user without granting browser control', async (t) => {
  const base = await listen(t, createSite(offline));
  const html = await (
    await fetch(base + '/', { headers: { accept: 'text/html' } })
  ).text();
  assert.match(html, /href="\/app#infrastructure"/);
  const docs = await (await fetch(base + '/docs')).text();
  assert.ok(docs.includes(computerPrompt));
  assert.ok(computerPrompt.includes('/get-started.md#monitor-this-pc'));
  assert.ok(computerPrompt.includes('/app#infrastructure'));
  assert.ok(computerPrompt.includes('keep the enrollment command out of chat'));
  assert.ok(computerPrompt.includes('Don’t control my browser'));
  const start = await (await fetch(base + '/get-started.md')).text();
  const pc = start
    .split('## Monitor this PC\n')[1]
    ?.split('## Install on the confirmed host')[0];
  assert.ok(pc);
  for (const phrase of [
    'open [Infrastructure]',
    'Add server → This computer → Install manually',
    'Get install command',
    'administrator PowerShell',
    'wait for explicit permission',
    'Never take over an existing window',
    'Get-Service -Name DownBadAgent',
    'Last agent report',
    'first accepted report',
    'last confirmed step',
    'never reinstall or enroll a duplicate',
  ]) {
    assert.ok(pc.includes(phrase), phrase);
  }
  assert.doesNotMatch(pc, /-ExecutionPolicy|dbk_[\w-]{43}/);
});

test('shared links only move the historical hosted site', () => {
  assert.equal(
    shareOrigin('https://overline-pilot.vercel.app'),
    'https://pninefive.xyz',
  );
  for (const other of [
    'https://self.example',
    'http://localhost:3000',
    'https://overline-pilot.vercel.app.invalid',
  ])
    assert.equal(shareOrigin(other), other);
});

test('only the established production RP advertises the new passkey origin', async (t) => {
  const pilot = 'https://overline-pilot.vercel.app';
  for (const [env, origin] of [
    ['preview', pilot],
    ['production', 'https://independent.example'],
    ['production', pilot],
  ] as const) {
    setEnv(t, 'VERCEL_ENV', env);
    const base = await listen(t, createSite(offline, undefined, origin));
    const response = await fetch(base + '/.well-known/webauthn');
    if (env === 'production' && origin === pilot) {
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        origins: ['https://pninefive.xyz'],
      });
    } else assert.equal(response.status, 404);
  }
});

test('public onboarding uses the new host and fixed source destinations', async (t) => {
  const base = await listen(t, createSite(offline));
  for (const path of [
    '/docs',
    '/get-started.md',
    '/llms.txt',
    '/llms-full.txt',
    '/enroll.sh',
    '/enroll.ps1',
  ]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.ok(text.includes('https://pninefive.xyz'), path);
    assert.doesNotMatch(
      text,
      /https?:\/\/(?:cockblock(?:-api)?|overline-pilot)\.vercel\.app/i,
      path,
    );
  }
  for (const version of ['v1.5.1', 'v1.5.2', release.version]) {
    const tag = '/releases/tag/' + version;
    const link = await fetch(base + '/source/agent' + tag, {
      redirect: 'manual',
    });
    assert.equal(
      link.headers.get('location'),
      'https://github.com/shady-labs/downbad-agent' + tag,
    );
  }
  const src = await fetch(
    base + '/source/skills?next=https://invalid.example',
    { redirect: 'manual' },
  );
  assert.equal(
    src.headers.get('location'),
    'https://github.com/shady-labs/downbad-skills',
  );
  assert.equal((await fetch(base + '/source/unknown')).status, 404);
});

test('missing page recovery keeps API bodies separate and distinguishes temporary outages', async (t) => {
  const api = await listen(t, (req, res) => {
    if (req.url === '/v1/radar') return res.end('{"items":[]}');
    res.writeHead(req.url === '/status/busy' ? 503 : 404, {
      'Content-Type': 'application/json',
    });
    res.end('{"error":"private diagnostic"}');
  });
  const site = await listen(t, createSite(api));
  for (const route of [
    '/unknown',
    '/status/missing',
    '/radar/missing',
    '/status/busy',
  ]) {
    const r = await fetch(site + route, { headers: { accept: 'text/html' } });
    assert.equal(r.status, route.endsWith('busy') ? 503 : 404);
    const html = await r.text();
    assert.match(html, /<title>.*pninefive/);
    assert.doesNotMatch(html, /private diagnostic/);
    // The CSP drops style attributes, and these pages run no script.
    assert.doesNotMatch(html, /\sstyle="/);
    assert.match(
      html,
      route.endsWith('busy') ? /Temporarily unavailable/ : /not found/,
    );
  }
  assert.deepEqual(await (await fetch(site + '/status/missing/data')).json(), {
    error: 'private diagnostic',
  });
});
