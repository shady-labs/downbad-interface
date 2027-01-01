import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import type { GitHubRepo } from '../src/shared/contracts.ts';
import { HttpError } from '../src/shared/http.ts';
import {
  clearCallback,
  githubCallback,
  takeCallback,
} from '../src/pages/dashboard/github/callback.ts';
import {
  domainChoices,
  failure,
  findRepos,
  githubLink,
  productionTarget,
  safeTarget,
} from '../src/pages/dashboard/github/model.ts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { importBundle, listen } from './helpers.ts';

test('GitHub callbacks require one bounded code and one state, with no ambiguous error parameters', () => {
  const state = 'A'.repeat(43);
  const query = (raw: string) => githubCallback(new URLSearchParams(raw));
  assert.deepEqual(query('code=example&state=' + state), {
    code: 'example',
    state,
  });
  for (const suffix of [
    '&code=second',
    '&state=' + state,
    '&error=denied',
    'X',
  ]) {
    assert.equal(query('code=example&state=' + state + suffix), 'cancelled');
  }
  assert.equal(query('error=denied'), 'cancelled');
  assert.equal(query('login'), undefined);
});

test('GitHub links are confined to their specific actions', () => {
  const origin = 'https://github.com/';
  const pr = origin + 'orbit/shop/pull/1';
  const manage = origin + 'apps/pilot-app/installations/new';
  const connect =
    origin +
    'login/oauth/authorize?client_id=test&state=' +
    'a'.repeat(43) +
    '&redirect_uri=https%3A%2F%2Fpninefive.xyz%2Fapp';
  for (const [input, kind] of [
    [pr, 'pr'],
    [manage, 'manage'],
    [connect, 'connect'],
  ] as const) {
    assert.equal(githubLink(input, kind), input);
    assert.equal(
      githubLink(input.replace('.com/', '.com.evil.example/'), kind),
      undefined,
    );
    assert.equal(githubLink(input + '#extra', kind), undefined);
  }
  assert.equal(githubLink(manage, 'connect'), undefined);
  assert.equal(githubLink(pr, 'manage'), undefined);
  assert.equal(
    githubLink(connect.replace('pninefive.xyz', 'example.org'), 'connect'),
    undefined,
  );
});

test('target and error handling avoid credentials and raw provider details', () => {
  for (const target of [
    'http://example.com',
    'https://a:b@example.com',
    'https://example.com?key=x',
    'https://example.com#fragment',
    'https://example.com/%20',
    'javascript:alert(1)',
  ])
    assert.equal(safeTarget(target), false);
  assert.ok(safeTarget('https://example.com/api/health'));
  for (const kind of [
    'access',
    'rate',
    'expired',
    'large',
    'changed',
    'invalid',
    'disabled',
    'conflict',
    'unavailable',
    'unknown',
  ]) {
    const error = failure(new HttpError(422, 'private repository', kind));
    assert.doesNotMatch(error.message, /private repository/);
    assert.equal(error.kind, kind === 'unknown' ? 'unavailable' : kind);
  }
});

test('search includes the last page and de-duplicates stable repository IDs', () => {
  const repos: GitHubRepo[] = Array.from({ length: 130 }, (_, id) => ({
    id,
    name: 'Orbit/Service-' + id,
    installation: 7,
    branch: 'main',
    write: true,
    private: true,
  }));
  assert.deepEqual(findRepos([...repos, ...repos], ' service-129 '), [
    repos[129],
  ]);
  assert.equal(findRepos(repos, 'other').length, 0);
});

test('gateway binds dashboard cookies and workspace to the GitHub API, callback shell excludes analytics', async (t) => {
  const api = await listen(t, (req, res) => {
    assert.equal(req.url, '/app/api/github');
    assert.equal(req.method, 'POST');
    assert.equal(req.headers.cookie, 'overline-session=test');
    assert.equal(req.headers['x-downbad-workspace'], 'fixture');
    res.setHeader('content-type', 'application/json');
    res.end('{"enabled":true}');
  });
  const web = await listen(t, createSite(api));
  const callback = await fetch(web + '/app?code=synthetic&state=example');
  assert.equal(callback.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(callback.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(
    await callback.text(),
    /analytics-[A-Z0-9]{8}\.js|synthetic/,
  );
  const result = await fetch(web + '/app/api/github', {
    method: 'POST',
    headers: {
      'X-Downbad-Workspace': 'fixture',
      Cookie: 'overline-session=test; unused=other',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'status' }),
  });
  assert.deepEqual(await result.json(), { enabled: true });
});

test('worker, read-only service, existing route and monitor reuse offer distinct actions', async () => {
  const { Target, Review } = await importBundle<
    typeof import('../src/pages/dashboard/github/Setup.tsx')
  >("export * from './src/pages/dashboard/github/Setup.tsx';", {
    external: true,
  });
  const repo = {
    id: 2,
    installation: 7,
    name: 'orbit/test',
    branch: 'main',
    write: false,
    private: true,
  };
  const service = {
    kind: 'pr',
    framework: 'Next.js',
    root: '.',
    route: '/api/health',
  } as const;
  const project = { repo, sha: 'a'.repeat(40), services: [service] };
  const target = 'https://shop.example.com/api/health';
  const props = {
    project,
    service,
    target,
    manual: true,
    busy: false,
    review() {},
    enter() {},
    setManual() {},
  };
  const worker = renderToStaticMarkup(
    createElement(Target, {
      ...props,
      service: { ...service, kind: 'worker' },
    }),
  );
  assert.match(worker, /heartbeat/);
  assert.doesNotMatch(worker, /Review setup/);
  const readOnly = renderToStaticMarkup(createElement(Target, props));
  assert.match(readOnly, /Read-only access/);
  assert.doesNotMatch(readOnly, /Propose/);
  const plan = { id: '1', target, interval: 300, region: 'bom1', alerts: 2 };
  const reuse = renderToStaticMarkup(
    createElement(Review, {
      service,
      busy: false,
      commit() {},
      plan: { ...plan, kind: 'reuse', monitor: 'monitor-id' },
    }),
  );
  assert.match(reuse, /300 seconds · Mumbai/);
  assert.match(reuse, /2 matching alert rules/);
  assert.match(reuse, /Use existing/);
  assert.match(reuse, /#monitors\?monitor=monitor-id/);
  assert.doesNotMatch(reuse, /Open setup PR|Start monitoring/);
  const existing = renderToStaticMarkup(
    createElement(Review, {
      service,
      busy: false,
      commit() {},
      plan: { ...plan, kind: 'existing' },
    }),
  );
  assert.match(existing, /Start monitoring/);
  assert.doesNotMatch(existing, /Open setup PR|Use existing/);
});

test('setup progress counts confirmed milestones and separates setup from the first check outcome', async () => {
  const { milestones } = await import('../src/pages/dashboard/github/model.ts');
  const job = {
    repo: 1,
    id: 'job',
    root: '.',
    target: 'https://example.com',
    updated: 1,
  };
  const pr = 'https://github.com/orbit/shop/pull/1';
  const result = { time: 1, region: 'iad1', status: 'failed', code: 503 };
  for (const [state, index] of [
    ['opening', 0],
    ['review', 1],
    ['closed', 1],
    ['deployment', 2],
    ['failed', 2],
    ['manual', 2],
    ['checking', 3],
  ] as const) {
    const track = milestones({ ...job, pr, state });
    assert.equal(track?.completed, index);
    assert.equal(track?.index, index);
    assert.equal(track?.stopped, state === 'failed' || state === 'closed');
  }
  assert.equal(milestones({ ...job, state: 'opening' })?.labels.length, 5);
  assert.equal(milestones({ ...job, state: 'checking' })?.labels.length, 2);
  assert.equal(milestones({ ...job, state: 'ready' })?.completed, 0);
  assert.equal(milestones({ ...job, state: 'ready', result })?.completed, 2);
  assert.equal(
    milestones({ ...job, state: 'ready', pr, result })?.completed,
    5,
  );
  assert.equal(milestones({ ...job, state: 'cancelled' }), undefined);
  assert.equal(milestones({ ...job, state: 'changed' }), undefined);
});

test('only an active setup step shows stripes and a failed reading still completes setup', async () => {
  const { Progress } = await importBundle<
    typeof import('../src/pages/dashboard/github/Setup.tsx')
  >("export * from './src/pages/dashboard/github/Setup.tsx';", {
    external: true,
  });
  const job = {
    repo: 1,
    id: 'check',
    root: '.',
    state: 'checking',
    target: 'https://example.com',
    updated: 1,
  } as const;
  const props = { job, busy: false, update() {}, back() {} };
  const pending = renderToStaticMarkup(createElement(Progress, props));
  assert.equal(pending.match(/setup-stripes/g)?.length, 1);
  assert.match(pending, /updates automatically/);
  assert.doesNotMatch(pending, /Refresh progress|Resume updates/);
  const paused = renderToStaticMarkup(
    createElement(Progress, { ...props, paused: true }),
  );
  assert.match(paused, /setup-paused/);
  assert.match(paused, /Resume updates/);
  assert.doesNotMatch(paused, /updates automatically/);
  const result = { time: 2, region: 'iad1', status: 'Failed', code: 503 };
  const ready = renderToStaticMarkup(
    createElement(Progress, {
      ...props,
      job: { ...job, state: 'ready', result },
    }),
  );
  assert.doesNotMatch(ready, /setup-stripes|Refresh progress/);
  assert.match(ready, /aria-valuenow="2"/);
  assert.match(ready, /HTTP 503/);
});

test('production suggestions are scoped to the selected service and support previous APIs', () => {
  const repo = {
    id: 2,
    installation: 7,
    name: 'orbit/test',
    branch: 'main',
    write: true,
    private: true,
  };
  const service = {
    kind: 'pr',
    framework: 'Next.js',
    root: '.',
    route: '/api/health',
  } as const;
  const origin = 'https://shop.example.com';
  const project = {
    repo,
    sha: 'a'.repeat(40),
    services: [service],
    production: origin,
  };
  const hint = { origin, source: 'homepage' as const };
  assert.deepEqual(domainChoices(project, '.'), [
    { origin, source: 'deployment' },
  ]);
  assert.deepEqual(
    domainChoices(
      { ...project, services: [service, { ...service, root: 'api' }] },
      'api',
    ),
    [],
  );
  const suggestions = {
    '.': [
      hint,
      { ...hint, origin: origin + '/docs' },
      { ...hint, origin: 'https://shop-git-preview-user.vercel.app' },
    ],
  };
  assert.deepEqual(domainChoices({ ...project, suggestions }, '.'), [hint]);
  assert.deepEqual(
    domainChoices({ ...project, suggestions }, 'constructor'),
    [],
  );
});

test('production target fills only the selected health path and excludes temporary Vercel URLs', () => {
  const site = 'https://site.vercel.app';
  assert.equal(productionTarget(site, '/api/health'), site + '/api/health');
  assert.equal(productionTarget(site + '/', '/health'), site + '/health');
  assert.equal(productionTarget(site + '/ready', '/health'), '');
  assert.equal(productionTarget(site + '/ready'), site + '/ready');
  for (const host of ['site-git-main-team', 'site-2h1mpqsgd-team']) {
    assert.equal(
      productionTarget('https://' + host + '.vercel.app', '/health'),
      '',
    );
  }
});

test('a GitHub sign-in return is never taken as an import callback', (t) => {
  const location = {
    search: '?sign-in=github&code=abc&state=' + 'a'.repeat(43),
  };
  const history = { replaceState: () => assert.fail('import rewrote the URL') };
  Object.assign(globalThis, { location, history });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'location');
    Reflect.deleteProperty(globalThis, 'history');
  });
  clearCallback();
  assert.equal(takeCallback(), undefined);
});
