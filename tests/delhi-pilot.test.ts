import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import { listen } from './helpers.ts';
import {
  parseProbe,
  readLocator,
} from '../src/pages/delhi/communityEnrollment.ts';
import {
  isProbePlatform,
  isReviewEntry,
  parseLink,
  probeCommand,
  probeRelease,
  stage,
  windowsSupport,
} from '../src/pages/delhi/flow.ts';
import {
  parsePilot,
  updatePilot,
  validHours,
  validID,
} from '../src/pages/delhi/pilot.ts';

test('an emailed pilot link opens review recovery without a browser session', () => {
  const emailedLink = parseLink('');
  assert.equal(isReviewEntry(emailedLink, false, true), true);
  assert.equal(isReviewEntry(emailedLink, false, false), false);
  assert.equal(isReviewEntry(emailedLink, true, true), false);
  const value = 'x'.repeat(43);
  assert.equal(
    isReviewEntry(parseLink('#invite=' + value), false, true),
    false,
  );
  assert.equal(isReviewEntry(parseLink('#pair=' + value), false, true), false);
  assert.equal(isReviewEntry(parseLink('#review=' + value), false, true), true);
});

test('community setup is credential-free HTML and its API takes only the account session', async (t) => {
  const seen: (string | undefined)[] = [];
  const api = await listen(t, (req, res) => {
    seen.push(req.headers.cookie);
    res.end('{}');
  });
  const base = await listen(t, createSite(api));
  const guide = await fetch(base + '/community-probes');
  assert.equal(guide.status, 200);
  assert.match(await guide.text(), /href="\/community-probes\/setup"/);
  const radar = await fetch(base + '/radar');
  assert.equal(radar.status, 200);
  assert.match(await radar.text(), /href="\/community-probes"/);
  const shell = await fetch(base + '/community-probes/setup');
  const html = await shell.text();
  assert.match(html, /community-probes-[A-Z0-9]{8}\.js/);
  assert.doesNotMatch(html, /analytics|<input|<form/);
  assert.match(shell.headers.get('cache-control') ?? '', /private, no-store/);
  assert.equal(shell.headers.get('referrer-policy'), 'no-referrer');
  const url = base + '/app/api/community-probes';
  assert.equal(
    (await fetch(url, { headers: { Authorization: 'Bearer fixture' } })).status,
    403,
  );
  assert.equal((await fetch(url + '?locator=test')).status, 403);
  assert.equal(
    (
      await fetch(url, {
        headers: { Cookie: 'overline-session=account; __Host-p95pilot=pilot' },
      })
    ).status,
    200,
  );
  assert.deepEqual(seen, ['overline-session=account']);
});

test('community pairing accepts only the worker locator and anonymous responses reveal no activity', () => {
  const locator = 'A'.repeat(43);
  assert.equal(readLocator('#pair=' + locator), locator);
  assert.equal(readLocator('#invite=' + locator), null);
  const anonymous = { state: 'none', applicationsOpen: false, signedIn: false };
  assert.deepEqual(parseProbe(anonymous), {
    applicationsOpen: false,
    atCapacity: false,
    signedIn: false,
    probe: null,
  });
  assert.throws(() =>
    parseProbe({
      ...anonymous,
      state: 'running',
      checks: 1,
      lastCheck: 1742200000,
      trialEnds: 1742286400,
    }),
  );
});

test('community application capacity and decline stay separate from accepted checks', () => {
  const signedIn = {
    signedIn: true,
    applicationsOpen: true,
    state: 'none',
  };
  const atCapacity = parseProbe({ ...signedIn, atCapacity: true });
  assert.equal(atCapacity.atCapacity, true);
  assert.equal(atCapacity.probe, null);
  assert.throws(() => parseProbe({ ...signedIn, atCapacity: 'false' }));

  const declined = {
    ...signedIn,
    state: 'declined',
    id: 'declined-fixture',
    checks: 0,
    lastCheck: 0,
    trialEnds: 0,
  };
  assert.equal(parseProbe(declined).probe?.id, declined.id);
  assert.equal(parseProbe(declined).probe?.state, 'declined');
  assert.throws(() => parseProbe({ ...declined, signedIn: false }));
});

test('manual checks have no API access, pilot has no analytics, login or URL credentials', async (t) => {
  const base = await listen(t, createSite('http://localhost:1'));
  const guide = await fetch(base + '/delhi');
  assert.match(
    guide.headers.get('content-security-policy')!,
    /connect-src 'none'/,
  );
  const manual = await guide.text();
  assert.match(manual, /href="\/delhi\/pilot"/);
  assert.match(manual, /href="\/delhi\/pilot#invitation"/);
  assert.doesNotMatch(manual, /delhi-pilot-[A-Z0-9]{8}\.js|probe-v0\.1\.0/);
  const route = base + '/delhi/pilot';
  const shell = await fetch(route);
  assert.equal(shell.status, 200);
  assert.match(shell.headers.get('cache-control')!, /no-store/);
  assert.equal(shell.headers.get('referrer-policy'), 'no-referrer');
  assert.match(
    shell.headers.get('content-security-policy')!,
    /connect-src 'self'/,
  );
  assert.match(
    shell.headers.get('content-security-policy')!,
    /form-action 'none'/,
  );
  const html = await shell.text();
  assert.match(html, /noindex,nofollow/);
  assert.match(html, /delhi-pilot-[A-Z0-9]{8}\.js/);
  assert.doesNotMatch(
    html,
    /analytics|main-[A-Z0-9]{8}\.js|<form|og:url|<input/,
  );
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
      '__Host-p95pilot-review=scope; Secure; HttpOnly; Path=/; SameSite=Strict',
      'overline-session=other; HttpOnly; Path=/',
    ]);
    res.end('{}');
  });
  const base = await listen(t, createSite(api));
  const cookie =
    'overline-session=dashboard; __Host-p95pilot=fixture; __Host-p95pilot-review=scope; extra=other';
  const headers = {
    cookie,
    origin: base,
    authorization: 'Bearer fixture',
    'x-downbad-workspace': 'dashboard',
    'content-type': 'application/json',
  };
  const post = (path: string) =>
    fetch(base + path, { method: 'POST', headers, body: '{}' });
  const route = '/v1/community/browser/status';
  const response = await post(route);
  assert.deepEqual(seen[0], {
    path: route,
    cookie: '__Host-p95pilot=fixture; __Host-p95pilot-review=scope',
    auth: undefined,
    workspace: undefined,
    origin: base,
  });
  assert.deepEqual(response.headers.getSetCookie(), [
    '__Host-p95pilot=fixture; Secure; HttpOnly; Path=/; SameSite=Strict',
    '__Host-p95pilot-review=scope; Secure; HttpOnly; Path=/; SameSite=Strict',
  ]);
  for (const path of [
    '/v1/community/poll',
    '/v1/community/result',
    '/v1/community/pair',
    '/v1/community/mode',
  ]) {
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
  for (const path of [
    '/v1/community/browser/accept',
    '/v1/community/browser/connect',
    '/v1/community/browser/promote',
    '/v1/community/browser/decline-promotion',
    '/v1/community/browser/redeem-review',
    '/v1/community/browser/accept-customer-scope',
    '/v1/community/browser/decline-customer-scope',
    '/v1/community/browser/withdraw-customer-scope',
  ]) {
    await post(path);
    assert.deepEqual(seen.at(-1), { ...seen[0], path });
  }
  for (const action of ['review', 'poll', 'result']) {
    const path = '/v1/community/beta-' + action;
    assert.equal((await post(path)).status, 403);
    const { origin: _origin, ...opaque } = headers;
    const result = await fetch(base + path, {
      method: 'POST',
      headers: opaque,
      body: '{}',
    });
    assert.deepEqual(seen.at(-1), {
      path,
      cookie: undefined,
      auth: undefined,
      workspace: undefined,
      origin: undefined,
    });
    assert.deepEqual(result.headers.getSetCookie(), []);
  }
  const app = await post('/app/api/me');
  assert.equal(seen.at(-1)?.cookie, 'overline-session=dashboard');
  assert.deepEqual(app.headers.getSetCookie(), [
    'overline-session=other; HttpOnly; Path=/',
  ]);
  assert.equal((await fetch(base + route)).status, 404);
  assert.equal((await post(route + '?fixture=1')).status, 404);
  assert.equal((await post('/v1/community/browser/other')).status, 404);
  assert.equal(
    (
      await fetch(base + route, {
        method: 'POST',
        headers: { cookie: cookie + '; __Host-p95pilot=other' },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(base + route, {
        method: 'POST',
        headers: { cookie: cookie + '; __Host-p95pilot-review=other' },
      })
    ).status,
    400,
  );
  assert.equal(seen.length, 17);
});

test('a paired review redeems a one-use claim and accepts only the exact customer scope revision', async (t) => {
  const signal = new AbortController().signal;
  const token = 'a'.repeat(43);
  assert.deepEqual(parseLink('#review=' + token), {
    kind: 'review',
    value: token,
  });
  assert.deepEqual(parseLink('#review=short'), { kind: 'invalid' });
  const session = {
    state: 'fresh',
    ongoing: true,
    guided: true,
    expires: 1893400000,
    stop: 0,
    customerReviewOnly: true,
    session: 'current-review',
    start: 0,
    end: 24,
    lastSuccess: 0,
    lastAttempt: 0,
    next: 0,
    recent: [],
    customerScope: {
      state: 'pending',
      revision: 'revision-1',
      endpoint: 'https://example.org/health',
      maxChecksPerHour: 2,
    },
  };
  const requests: unknown[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options: RequestInit) => {
      requests.push({ url, body: JSON.parse(String(options.body)) });
      return Response.json(session);
    },
  );
  const accept = {
    action: 'accept-customer-scope',
    consent: true,
    policy: 'delhi-customer-1',
    customerRevision: 'revision-1',
  } as const;
  await assert.rejects(
    updatePilot(accept, undefined, signal),
    /No pilot session/,
  );
  await updatePilot(
    { action: 'redeem-review', review: token },
    undefined,
    signal,
  );
  await updatePilot(accept, session.session, signal);
  await updatePilot(
    { action: 'withdraw-customer-scope', customerRevision: 'revision-1' },
    session.session,
    signal,
  );
  assert.deepEqual(requests, [
    {
      url: '/v1/community/browser/redeem-review',
      body: { review: token },
    },
    {
      url: '/v1/community/browser/accept-customer-scope',
      body: {
        consent: true,
        policy: 'delhi-customer-1',
        customerRevision: 'revision-1',
        session: session.session,
      },
    },
    {
      url: '/v1/community/browser/withdraw-customer-scope',
      body: { customerRevision: 'revision-1', session: session.session },
    },
  ]);
  assert.throws(() =>
    parsePilot({
      ...session,
      customerScope: {
        ...session.customerScope,
        endpoint: 'https://user:secret@example.org/health',
      },
    }),
  );
});

test('pilot consent and hours fail closed before any request', async () => {
  const signal = new AbortController().signal;
  assert.equal(validID('A'.repeat(43)), true);
  assert.equal(validID('https://example.test/invite'), false);
  assert.equal(validHours(0, 24), true);
  assert.equal(validHours(23, 23), false);
  assert.equal(validHours(3.1, 4), false);
  await assert.rejects(
    updatePilot({ action: 'delete' }, undefined, signal),
    /No pilot session/,
  );
  await assert.rejects(
    updatePilot(
      { action: 'approve', device: 'bad', consent: true },
      'mock',
      signal,
    ),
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
  for (const state of [
    'waiting',
    'held',
    'paused',
    'stale',
    'quarantined',
    'revoked',
    'invited',
  ])
    assert.equal(parsePilot({ ...host, state }).state, state);
  const sample = {
    at: 1893000000,
    status: 0,
    firstMs: 0,
    totalMs: 8000,
    error: 'timeout',
  };
  assert.equal(
    parsePilot({
      ...host,
      state: 'fresh',
      lastAttempt: sample.at,
      recent: [sample],
    }).state,
    'fresh',
  );
  for (const state of ['deleted', 'denied', 'signed_out'])
    assert.deepEqual(parsePilot({ ...host, state }), { state });
  for (const item of [
    null,
    { state: 'fresh' },
    { ...host, state: 'unknown' },
    { ...host, state: 'waiting', session: '' },
    {
      ...host,
      state: 'fresh',
      recent: [{ ...sample, error: 'untrusted error text' }],
    },
  ])
    assert.throws(() => parsePilot(item));
});

test('one-time pilot fragments require an exact action and never accept arbitrary URLs', () => {
  const value = 'A'.repeat(43);
  for (const kind of ['invite', 'pair'])
    assert.deepEqual(parseLink('#' + kind + '=' + value), { kind, value });
  for (const raw of [
    '#invite=' + value + '&pair=' + value,
    '#pair=' + value + '=',
    '#pair=bad',
    '#invite=https://example.test/',
    '#other=' + value,
  ]) {
    assert.deepEqual(parseLink(raw), { kind: 'invalid' });
  }
  assert.deepEqual(parseLink(''), { kind: 'plain' });
});

test('guided status requires a guided session, pairing proof and affirmative acceptance', async () => {
  const signal = new AbortController().signal;
  const host = { session: 'fixture', expires: 1000, stop: 9000, guided: true };
  for (const state of ['setup', 'pairing']) {
    const screen = parsePilot({ ...host, state });
    assert('session' in screen);
    assert.equal(stage(screen, { kind: 'plain' }), state === 'setup' ? 3 : 4);
    assert.equal(stage(screen, { kind: 'pair', value: 'A'.repeat(43) }), 4);
    assert.throws(() => parsePilot({ ...host, guided: false, state }));
  }
  await assert.rejects(
    updatePilot({ action: 'accept', consent: true }, undefined, signal),
    /No pilot session/,
  );
  await assert.rejects(
    updatePilot({ action: 'connect', locator: 'bad' }, 'fixture', signal),
    /Invalid pairing/,
  );
  await assert.rejects(
    updatePilot(
      { action: 'connect', locator: 'A'.repeat(43) },
      undefined,
      signal,
    ),
    /No pilot session/,
  );
  const waiting = {
    ...host,
    state: 'waiting',
    start: 0,
    end: 24,
    lastAttempt: 0,
    lastSuccess: 0,
    next: 300,
  };
  assert.throws(() => parsePilot({ ...waiting, accepted: -1 }));
  assert.throws(() => parsePilot({ ...waiting, reservedKiB: 'invalid' }));
  assert.throws(() => parsePilot({ ...waiting, limitMiB: 0.1 }));
});

test('Windows architecture hints do not treat phones, ARM or unknown bitness as x64', async () => {
  const detect = (architecture: string, bitness: string) =>
    windowsSupport('Windows NT 10.0', {
      platform: 'Windows',
      getHighEntropyValues: async () => ({ architecture, bitness }),
    });
  assert.equal(await detect('x86', '64'), 'supported');
  assert.equal(await detect('x86', '32'), 'unsupported');
  assert.equal(await detect('arm', '64'), 'unsupported');
  assert.equal(await windowsSupport('Mozilla/5.0 (iPhone)'), 'unsupported');
  assert.equal(await windowsSupport('Windows NT 10.0'), 'unknown');
  assert.equal(
    await windowsSupport('Windows NT 10.0', {
      getHighEntropyValues: async () => {
        throw new Error();
      },
    }),
    'unknown',
  );
});

test('local Windows verification rejects changed and oversized files', async () => {
  const { matchesRelease } = await import('../src/pages/delhi/flow.ts');
  assert.equal(await matchesRelease(new Blob(['different'])), false);
  assert.equal(
    await matchesRelease(new Blob([new Uint8Array(13 * 1024 * 1024)])),
    false,
  );
});

test('Delhi downloads and terminal commands point to the matching signed platform', () => {
  for (const [id, tag, file] of [
    ['windows', 'probe-v0.5.0', 'pninefive-probe-windows-amd64.exe'],
    ['linux-amd64', 'probe-linux-v0.3.0', 'pninefive-probe-linux-amd64'],
    ['linux-arm64', 'probe-linux-v0.3.0', 'pninefive-probe-linux-arm64'],
    ['darwin-amd64', 'probe-macos-v0.2.0', 'pninefive-probe-darwin-amd64'],
    ['darwin-arm64', 'probe-macos-v0.2.0', 'pninefive-probe-darwin-arm64'],
  ] as const) {
    const release = probeRelease(id);
    assert.equal(
      release.directory + release.filename,
      `https://github.com/shady-labs/downbad-agent/releases/download/${tag}/${file}`,
    );
    assert.equal(probeCommand(id), (id === 'windows' ? '.\\' : './') + file);
  }
  assert.equal(isProbePlatform('toString'), false);
  assert.equal(isProbePlatform('windows-arm64'), false);
});

test('ongoing terms are explicit and bound to a host session, with separate decline and trial payloads', async (t) => {
  const signal = new AbortController().signal;
  const host = {
    session: 'private-test',
    state: 'invited',
    guided: true,
    ongoing: true,
    stop: 0,
    expires: 1893400000,
  };
  assert.equal(parsePilot(host).state, 'invited');
  for (const patch of [
    { guided: false },
    { ongoing: false },
    { ongoing: 1 },
    { stop: 1 },
    { promotionPending: true },
  ])
    assert.throws(() => parsePilot({ ...host, ...patch }));
  const policy = 'delhi-ongoing-1';
  await assert.rejects(
    updatePilot(
      { action: 'promote', policy, consent: true },
      undefined,
      signal,
    ),
    /No pilot session/,
  );
  await assert.rejects(
    updatePilot({ action: 'decline-promotion' }, undefined, signal),
    /No pilot session/,
  );
  await assert.rejects(
    updatePilot(
      { action: 'promote', policy, consent: false as true },
      host.session,
      signal,
    ),
    /Consent/,
  );
  await assert.rejects(
    updatePilot(
      { action: 'promote', policy: 'delhi-1' as typeof policy, consent: true },
      host.session,
      signal,
    ),
    /Ongoing consent/,
  );
  let sent: unknown;
  t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options: RequestInit) => {
      sent = { url, body: JSON.parse(String(options.body)) };
      return Response.json(host);
    },
  );
  await updatePilot({ action: 'accept', consent: true }, host.session, signal);
  assert.deepEqual(sent, {
    url: '/v1/community/browser/accept',
    body: { session: host.session, consent: true, policy: 'delhi-1' },
  });
  for (const action of ['accept', 'promote'] as const) {
    await updatePilot({ action, consent: true, policy }, host.session, signal);
    assert.deepEqual(sent, {
      url: '/v1/community/browser/' + action,
      body: { session: host.session, consent: true, policy },
    });
  }
  await updatePilot({ action: 'decline-promotion' }, host.session, signal);
  assert.deepEqual(sent, {
    url: '/v1/community/browser/decline-promotion',
    body: { session: host.session },
  });
});

test('Linux SSH target uses terminal pairing independently of the browser OS and explains Linux ongoing installation', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { importBundle } = await import('./helpers.ts');
  const { Download } = await importBundle<
    typeof import('../src/pages/delhi/Setup.tsx')
  >("export {Download} from './src/pages/delhi/Setup.tsx';", {
    external: true,
  });
  const { Invite } = await importBundle<
    typeof import('../src/pages/delhi/Consent.tsx')
  >("export {Invite} from './src/pages/delhi/Consent.tsx';", {
    external: true,
  });
  const { Activity } = await importBundle<
    typeof import('../src/pages/delhi/Activity.tsx')
  >("export {Activity} from './src/pages/delhi/Activity.tsx';", {
    external: true,
  });
  const { probeCommand } = await import('../src/pages/delhi/flow.ts');
  for (const platform of ['linux-amd64', 'linux-arm64'] as const) {
    const setup = renderToStaticMarkup(createElement(Download, { platform }));
    assert.ok(setup.includes(probeCommand(platform) + ' connect --headless'));
    assert.doesNotMatch(setup, /href=.*\.exe|Download Windows/);
    const ongoing = renderToStaticMarkup(
      createElement(Download, { platform, ongoing: true }),
    );
    assert.match(ongoing, /systemd user service/);
    assert.match(ongoing, /updates-off/);
    assert.match(ongoing, /connect --headless/);
    const invite = renderToStaticMarkup(
      createElement(Invite, {
        platform,
        link: { kind: 'invite', value: 'A'.repeat(43) },
        send() {},
      }),
    );
    const now = Math.floor(Date.now() / 1000);
    const host: import('../src/shared/contracts.ts').PilotSession = {
      state: 'fresh',
      session: 'synthetic',
      guided: true,
      ongoing: true,
      expires: now + 900,
      stop: 0,
      start: 0,
      end: 24,
      lastAttempt: now,
      lastSuccess: now,
      next: now + 300,
      recent: [],
    };
    const activity = renderToStaticMarkup(
      createElement(Activity, { host, platform, send() {} }),
    );
    assert.match(activity, /stop it persistently/);
    assert.match(activity, /updates-on/);
    assert.match(activity, /updates-off/);
    assert.match(activity, /disable and uninstall it locally/);
    assert.doesNotMatch(
      activity,
      /stop the foreground probe|Stop with Ctrl\+C|approve Windows|PowerShell/,
    );
    assert.match(invite, /Review invite/);
    assert.doesNotMatch(invite, /disabled|isn’t supported/);
  }
});
