import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import type { AdminOverview, AdminPilot } from '../src/shared/contracts.ts';
import {
  adminChange,
  controls,
  customerProof,
  pilotPath,
  privateLink,
  snapshot,
} from '../src/pages/guard-mode/community.ts';
import { importBundle, listen } from './helpers.ts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  migrationSummary,
  passkeyLabel,
} from '../src/pages/guard-mode/passkeyMigration.ts';

const empty: AdminPilot = {
  state: 'empty',
  revision: 'one',
  ready: true,
  expires: 0,
  stop: 0,
  lastAttempt: 0,
  lastSuccess: 0,
  next: 0,
  start: 0,
  end: 24,
  accepted: 0,
  failed: 0,
  issued: 0,
  recent: [],
};

test('DNS proof binds the exact workspace and approved health endpoint', async () => {
  const endpoint = 'https://api.example.org/health';
  const proof = await customerProof('project', endpoint);
  assert.deepEqual(proof, {
    workspace: 'project',
    endpoint,
    name: '_pninefive-delhi.api.example.org',
    value:
      'pninefive-delhi=' +
      createHash('sha256')
        .update('project\n' + endpoint)
        .digest('base64url'),
  });
  assert.notEqual(
    (await customerProof('other', endpoint))?.value,
    proof?.value,
  );
  for (const target of [
    'https://api.example.org/',
    endpoint + '?private=1',
    'https://user:secret@api.example.org/health',
    'http://api.example.org/health',
  ])
    assert.equal(await customerProof('project', target), null);
});

test('trial is the default, only explicit skip bypasses it, offers require guided active hosts', () => {
  assert.deepEqual(adminChange('invite', 'one'), {
    action: 'invite',
    revision: 'one',
    confirmed: true,
    skipTrial: false,
  });
  assert.deepEqual(adminChange('invite', 'one', true), {
    action: 'invite',
    revision: 'one',
    confirmed: true,
    skipTrial: true,
  });
  assert.deepEqual(adminChange('promote', 'one'), {
    action: 'promote',
    revision: 'one',
    confirmed: true,
  });
  assert.deepEqual(adminChange('resume', 'one'), {
    action: 'resume',
    revision: 'one',
  });
  for (const state of [
    'waiting',
    'fresh',
    'stale',
    'paused',
    'held',
  ] as const) {
    const trial = {
      ...empty,
      state,
      guided: true,
      canPromote: true,
      stop: 1893400000,
    };
    assert.ok(controls(trial).includes('promote'));
    for (const patch of [
      { ready: false },
      { canPromote: false },
      { guided: false },
      { promotionPending: true },
      { ongoing: true, stop: 0 },
    ])
      assert.ok(!controls({ ...trial, ...patch }).includes('promote'));
  }
  assert.throws(() => snapshot({ ...empty, ongoing: true }));
  assert.throws(() =>
    snapshot({ ...empty, guided: true, ongoing: true, promotionPending: true }),
  );
  assert.throws(() =>
    snapshot({ ...empty, guided: true, ongoing: true, stop: 12345 }),
  );
});

test('God Mode cannot replace another invite, release a host pause or delete live data', () => {
  const forState = (state: AdminPilot['state']) =>
    controls({ ...empty, state });
  assert.deepEqual(controls({ ...empty, ready: false }), []);
  assert.deepEqual(forState('empty'), ['invite']);
  for (const state of [
    'invited',
    'review',
    'setup',
    'pairing',
    'quarantined',
  ] as const)
    assert.deepEqual(forState(state), ['revoke']);
  for (const state of ['fresh', 'stale', 'waiting', 'paused'] as const)
    assert.deepEqual(forState(state), ['pause', 'quarantine', 'revoke']);
  assert.deepEqual(forState('held'), ['resume', 'quarantine', 'revoke']);
  for (const state of ['revoked', 'expired'] as const)
    assert.deepEqual(forState(state), ['delete']);
  assert.equal(snapshot(empty), empty);
  assert.throws(() => snapshot({ ...empty, revision: '' }));
  assert.throws(() =>
    snapshot({ ...empty, state: 'unexpected' as AdminPilot['state'] }),
  );
});

test('private invitation stays in a fixed fragment and cannot reappear in snapshots', () => {
  const invite = 'A'.repeat(43);
  const url = new URL(privateLink(invite));
  assert.equal(url.origin + url.pathname, 'https://pninefive.xyz/delhi/pilot');
  assert.equal(url.search, '');
  assert.equal(url.hash, '#invite=' + invite);
  assert.throws(() => snapshot({ ...empty, invite }));
  for (const bogus of [
    undefined,
    '',
    invite + 'A',
    'https://example.com/',
    '../' + 'a'.repeat(40),
  ])
    assert.throws(() => privateLink(bogus));
});

test('community admin uses the private admin session only, never the volunteer cookie', async (t) => {
  const api = await listen(t, (req, res) => {
    assert.equal(req.url, pilotPath);
    if (req.headers.cookie !== 'overline-session=fixture')
      return res.writeHead(403).end();
    assert.equal(req.headers['x-downbad-workspace'], undefined);
    if (req.method === 'POST')
      assert.equal(req.headers.origin, 'https://pninefive.xyz');
    return res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify(empty));
  });
  const url = (await listen(t, createSite(api))) + pilotPath;
  const guest = await fetch(url, {
    headers: { cookie: '__Host-p95pilot=test' },
  });
  assert.equal(guest.status, 403);
  assert.match(guest.headers.get('cache-control') ?? '', /no-store/);
  for (const method of ['GET', 'POST']) {
    const result = await fetch(url, {
      method,
      headers: {
        cookie: 'overline-session=fixture; __Host-p95pilot=test',
        origin: 'https://pninefive.xyz',
        'x-downbad-workspace': 'unrelated',
        'content-type': 'application/json',
      },
      body:
        method === 'POST'
          ? JSON.stringify({ action: 'revoke', revision: 'one' })
          : undefined,
    });
    assert.equal(result.status, 200);
    assert.match(result.headers.get('cache-control') ?? '', /no-store/);
    assert.deepEqual(await result.json(), empty);
  }
});

const { Attention } = await importBundle<
  typeof import('../src/pages/guard-mode/GuardMode.tsx')
>("export {Attention} from './src/pages/guard-mode/GuardMode.tsx';", {
  external: true,
});

const { CustomerProbes } = await importBundle<
  typeof import('../src/pages/guard-mode/CustomerProbes.tsx')
>(
  "export { CustomerProbes } from './src/pages/guard-mode/CustomerProbes.tsx';",
  {
    external: true,
  },
);

test('legacy Delhi delivery and pending controls remain visible without a manual recipient form', () => {
  const pilot: AdminPilot = {
    ...empty,
    state: 'fresh',
    guided: true,
    ongoing: true,
    customerControls: true,
    customerDispatchOpen: false,
    customerReviewEmailReady: true,
    customerProject: {
      workspace: 'test',
      endpoint: 'https://example.com/health',
    },
  };
  const view = (patch: Partial<AdminPilot>) =>
    renderToStaticMarkup(
      createElement(CustomerProbes, {
        pilot: { ...pilot, ...patch },
        busy: false,
        send() {},
      }),
    );
  assert.doesNotMatch(view({}), /type="email"/);
  const customerScope = {
    state: 'pending' as const,
    revision: 'offer',
    endpoint: 'https://example.com/health',
    maxChecksPerHour: 2,
  };
  assert.match(view({ customerScope }), /Disable customer check access/);
  assert.doesNotMatch(view({ customerScope }), /type="email"/);
  const queued = view({ customerScope, customerReviewEmail: 'queued' });
  assert.match(queued, /Review email queued/);
  assert.doesNotMatch(queued, /Send review email/);
  assert.match(
    view({ customerScope, customerReviewEmail: 'accepted' }),
    /accepted by the email provider/,
  );
  assert.match(queued, /Customer dispatch is closed/);
});

test('overview needs a complete current snapshot for all clear', () => {
  const now = Date.now();
  const settings = {
    heartbeat: now,
    completed: now,
    overdue: 0,
    capacity: 100,
  };
  const healthy: AdminOverview = {
    settings,
    now,
    handle: 'sample',
    until: now + 60000,
    worker: true,
    canManageAdmins: false,
    users: [],
    workspaces: [],
    deliveries: [],
    servers: [],
    monitors: [],
    audit: [],
  };
  const view = (patch: Partial<AdminOverview>, failed = false) =>
    renderToStaticMarkup(
      createElement(Attention, { data: { ...healthy, ...patch }, failed }),
    );
  assert.match(view({}), /All clear/);
  assert.match(view({}, true), /Incomplete snapshot/);
  assert.match(
    view({ settings: { ...settings, completed: undefined } }),
    /Waiting for a completed worker cycle/,
  );
  assert.match(
    view({ settings: { ...settings, overdue: undefined } }),
    /Unavailable · late checks/,
  );
  assert.match(
    view({ settings: { ...settings, overdue: 2 } }),
    /2 late checks/,
  );
  assert.match(view({ worker: false }), /Needs attention/);
});

test('account totals include unclassified users and old-key use after migration', () => {
  assert.deepEqual(
    migrationSummary([
      { passkey_status: 'migrated', legacy_login: 250 },
      { passkey_status: 'pending', legacy_login: 100 },
      { passkey_status: 'unknown', legacy_login: null },
      {},
    ]),
    { total: 4, migrated: 1, pending: 1, unknown: 2, percent: 25, latest: 250 },
  );
  assert.equal(passkeyLabel({}), 'Unknown');
  assert.equal(passkeyLabel({ passkey_status: 'pending' }), 'Pending');
  assert.equal(
    passkeyLabel({ passkey_status: 'migrated', legacy_login: 250 }),
    'Migrated',
  );
});

test('empty and incomplete account lists cannot show 100% migrated', () => {
  assert.equal(migrationSummary([]).percent, null);
  const all = Array.from({ length: 201 }, () => ({
    passkey_status: 'migrated' as const,
  }));
  assert.equal(migrationSummary([...all, {}]).percent, 99);
  assert.equal(migrationSummary(all).percent, 100);
  assert.equal(migrationSummary(all).latest, 0);
});
