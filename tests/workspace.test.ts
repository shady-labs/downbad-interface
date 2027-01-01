import { initialResource, resourceReducer } from '../src/shared/useResource.ts';
import {
  createDashboardState,
  dashboardReducer,
} from '../src/pages/dashboard/state.ts';
// Dashboard features: the simulated demo, monitor state, links, alerts, diagnostics, telemetry and the sign-in Tetris.
import assert from 'node:assert/strict';
import test from 'node:test';
import { canSelectDelhi } from '../src/shared/community.ts';
import { isManagedRegion, isProbeRegion } from '../src/shared/monitoring.ts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type {
  AssistantActivity,
  AssistantPlan,
  Check,
  Coverage,
  Delivery,
  DeveloperOverview,
  EmailAlerts,
  Incident,
  IssuedKey,
  List,
  Method,
  Monitor,
  Server,
  ServerSample,
  Services,
  Webhook,
} from '../src/shared/contracts.ts';
import {
  providers,
  parseInventory,
  type Provider,
} from '../src/pages/dashboard/infrastructure/cloud.ts';
import { createDemo } from '../src/pages/dashboard/demo/demoModel.ts';
import {
  embedCode,
  specsLine,
  widgetHeight,
  frameAncestors,
  normalizeOrigin,
  parseWidgetSnapshot,
  previewSnapshot,
  widgetId,
} from '../src/shared/widget.ts';
import type { ServerWidget } from '../src/shared/contracts.ts';
import { usePreferences } from '../src/shared/preferences.ts';
import { dayLabel, exactTime, time } from '../src/shared/time.ts';
import {
  canCreateWorkspace,
  describeEvent,
  invitationToken,
  memberActions,
  workspaceActions,
} from '../src/pages/dashboard/members/model.ts';
import type { OrganizationView } from '../src/shared/contracts.ts';
import {
  compareLatency,
  deploymentSlots,
  incidentReport,
  markDeployments,
  monitorReport,
  probeEvidence,
  serverReport,
} from '../src/shared/diagnostics.ts';
import {
  emailRule,
  emailSummary,
} from '../src/pages/dashboard/alerts/emailRule.ts';
import { nearbyReading, unchanged } from '../src/shared/monitoring.ts';
import {
  needsUptime,
  rememberUptime,
} from '../src/pages/dashboard/infrastructure/pendingUptime.ts';
import {
  ageLabel,
  alignRegionChecks,
  checkLocationLabel,
  checkState,
  settingsMatch,
  retryLabel,
  safeTarget,
  targetIdentity,
  compareEndpoint,
  firstCheckLabel,
} from '../src/shared/monitoring.ts';
import { describeChange } from '../src/pages/dashboard/integrations/proposal.ts';
import {
  clearRows,
  completeRows,
  labelCell,
  plan,
  route,
  shapes,
  widthOf,
  type Frame,
  type Point,
} from '../src/pages/login/tetris.ts';
import { fixtures, importBundle } from './helpers.ts';

type Demo = ReturnType<typeof createDemo>;
type Link = { monitorId: string; serverId: string };
type DemoServer = Server & { code?: string; token?: string };

/** Calls the in-memory demo API and types the reply the way the dashboard does. */
function call<T>(
  demo: Demo,
  path: string,
  method?: Method,
  payload?: object,
): T {
  const reply: unknown = demo.request(path, method, payload);
  return reply as T;
}
const { monitor, server, incident } = fixtures;

// ── Simulated demo ────────────────────────────────────────────────────────────

test('an outage in one demo updates only its own monitors, servers, alerts and status page', () => {
  const demo = createDemo();
  const other = createDemo();
  const items = <T>(path: string, session = demo) =>
    call<List<T>>(session, '/app/api/' + path).items;
  demo.toggle();
  assert.equal(items<Monitor>('monitors')[0]?.status, 'down');
  assert.equal(
    items<Server>('servers')[0]?.history.at(-1)?.services?.checks[0]?.code,
    503,
  );
  assert.equal(items<Incident>('incidents')[0]?.state, 'investigating');
  assert.deepEqual(
    items<Delivery>('deliveries').map((d) => d.event),
    ['infrastructure', 'down'],
  );
  assert.equal(items<Monitor>('monitors', other)[0]?.status, 'operational');
  assert.equal(items<Delivery>('deliveries', other).length, 0);
  demo.toggle();
  assert.equal(items<Incident>('incidents')[0]?.state, 'resolved');
  assert.equal(items<Monitor>('monitors')[0]?.status, 'operational');
  assert.deepEqual(
    items<Delivery>('deliveries')
      .slice(0, 2)
      .map((d) => d.event),
    ['infrastructure_recovery', 'recovery'],
  );
});

test('demo edits reset on reload and never fall through to account or provisioning routes', () => {
  const demo = createDemo();
  const components = '/app/api/status-page/components';
  const item = call<{ id: string }>(demo, components, 'POST', {
    name: 'Uploads',
    state: 'degraded',
  });
  assert.equal(call<Services>(demo, components).items.at(-1)?.name, 'Uploads');
  assert.ok(
    !call<Services>(createDemo(), components).items.some(
      (c) => c.name === 'Uploads',
    ),
  );
  call(demo, components + '/' + item.id, 'DELETE');
  assert.throws(() => call(demo, '/app/auth/workspace/link', 'POST', {}));
  assert.throws(() => call(demo, '/v1/agent/claim', 'POST', {}));
  const created = call<DemoServer>(demo, '/app/api/servers', 'POST', {
    name: 'Edge',
  });
  assert.ok(!created.code && !created.token);
});

test('demo edits round trip through typed feature handlers', () => {
  const demo = createDemo();
  const api = <T>(path: string, method?: Method, data?: object) =>
    call<T>(demo, '/app/api/' + path, method, data);
  const m = api<Monitor>('monitors', 'POST', {
    type: 'heartbeat',
    name: 'Build',
    published: true,
  });
  assert.ok(api<List<Check>>('monitors/' + m.id + '/checks').items.length);
  api('monitors/' + m.id, 'PATCH', { paused: true });
  assert.equal(
    api<Services>('status-page/components').monitors.at(-1)?.state,
    'paused',
  );
  const hook = api<Webhook & { url?: string }>('webhooks', 'POST', {
    name: 'Release',
    event: 'both',
    monitorId: m.id,
    url: 'hidden',
  });
  assert.equal(hook.url, undefined);
  api('webhooks/' + hook.id + '/test', 'POST');
  assert.equal(
    api<List<Delivery>>('deliveries').items[0]?.subscription,
    hook.id,
  );
  const created = api<Incident>('incidents', 'POST', {
    title: 'Delayed',
    impact: 'minor',
    state: 'investigating',
    message: 'Investigating',
  });
  api('incidents/' + created.id + '/updates', 'POST', {
    state: 'resolved',
    message: 'Restored',
  });
  assert.equal(
    api<List<Incident>>('incidents').items[0]?.updates.at(-1)?.state,
    'resolved',
  );
  api('monitors/' + m.id, 'DELETE');
  assert.ok(
    !api<List<Webhook>>('webhooks').items.some((h) => h.id === hook.id),
  );
});

test('developer demo issues only local examples, audits revocation and resets releases', () => {
  const demo = createDemo();
  const path = '/app/api/developers';
  const overview = (session = demo) => call<DeveloperOverview>(session, path);
  const issued = call<IssuedKey>(demo, path, 'POST', {
    name: 'My tool',
    scopes: ['monitors:read'],
    expiresInDays: 3,
  });
  assert.match(issued.token, /^demo-only-/);
  assert.equal(issued.key.expires - issued.key.created, 3 * 86400000);
  assert.equal(overview().keys[0]?.name, 'My tool');
  assert.ok(!JSON.stringify(overview()).includes(issued.token));
  call(demo, path + '/' + issued.key.id, 'DELETE');
  assert.ok(overview().keys[0]?.revoked);
  assert.equal(overview().audit[0]?.keyId, issued.key.id);
  const deployment = call<{ id: string }>(
    demo,
    '/app/api/deployments',
    'POST',
    { environment: 'test', commit: 'e0b123' },
  );
  assert.equal(overview().deployments[0]?.id, deployment.id);
  const clean = overview(createDemo());
  assert.ok(!clean.deployments.some((d) => d.commit === 'e0b123'));
  assert.ok(!clean.keys.some((k) => k.name === 'My tool'));
  assert.throws(() => call(demo, '/mcp'));
});

test('assistant activity in the demo stays synthetic and non-writable', () => {
  const demo = createDemo();
  const path = '/app/api/developers/activity';
  assert.equal(call<AssistantActivity>(demo, path).writesEnabled, false);
  assert.equal(
    call<AssistantActivity>(demo, path).events[0]?.outcome,
    'success',
  );
  assert.throws(() => call(demo, '/app/api/developers/plans/fake', 'POST', {}));
});

test('simulated monitors reject malformed targets before generating observations', () => {
  const demo = createDemo();
  const add = (type: string, target: string) =>
    call<Monitor>(demo, '/app/api/monitors', 'POST', {
      type,
      target,
      name: 'Example',
    });
  const count = () =>
    call<List<Monitor>>(demo, '/app/api/monitors').items.length;
  const before = count();
  const malformed: [type: string, target: string][] = [
    ['http', ''],
    ['http', 'broken'],
    ['http', 'example.org:443'],
    ['http', 'https://user:pw@example.org'],
    ['tcp', 'example.org'],
    ['tcp', 'example.org:65536'],
  ];
  for (const [type, target] of malformed) {
    assert.throws(() => add(type, target));
  }
  assert.equal(count(), before);
  assert.equal(
    add('http', 'https://example.org/health').target,
    'https://example.org/health',
  );
  assert.equal(add('tcp', 'example.org:443').target, 'example.org:443');
  assert.equal(count(), before + 2);
});

// ── Monitor state ─────────────────────────────────────────────────────────────

test('target consent treats a default port as equivalent without exposing query values', () => {
  assert.equal(
    targetIdentity('https://EXAMPLE.com:443', 'http'),
    targetIdentity('https://example.com/', 'http'),
  );
  assert.notEqual(
    targetIdentity('https://example.com/a', 'http'),
    targetIdentity('https://example.com/b', 'http'),
  );
  assert.equal(
    safeTarget('https://user:secret@example.org/check?key=hidden#private'),
    'example.org/check?…',
  );
  assert.equal(safeTarget('db.example.org:5432'), 'db.example.org:5432');
});

test('scheduler grace, pending, paused and active outages are distinct', () => {
  const m = monitor({
    intervalSeconds: 60,
    status: 'operational',
    checkedAt: 1000,
  });
  assert.equal(checkState(m, 151000), 'operational');
  assert.equal(checkState(m, 151001), 'stale');
  assert.equal(checkState({ ...m, paused: true }, 151001), 'paused');
  assert.equal(checkState({ ...m, status: 'down' }, 151001), 'down');
  // The API sends `null` before the first check even though the type says `number | undefined`.
  assert.equal(
    checkState({ ...m, checkedAt: null as unknown as undefined }, 151001),
    'pending',
  );
});

test('monitor location comes from observed checks and qualifies overdue results', () => {
  const item = monitor({
    region: 'bom1',
    intervalSeconds: 300,
    checkedAt: 1800,
  });
  assert.equal(
    checkLocationLabel(item, undefined, 2000),
    'Location unavailable',
  );
  const sample = {
    time: 1800,
    region: 'iad1',
    state: 'operational',
  } satisfies Check;
  assert.equal(checkLocationLabel(item, sample, 2000), 'Checked from US East');
  assert.equal(
    checkLocationLabel({ ...item, coverageGap: 1900 }, sample, 2000),
    'Last checked from US East',
  );
  assert.equal(
    checkLocationLabel(item, sample, 400000),
    'Last checked from US East',
  );
  assert.equal(
    checkLocationLabel({ ...item, type: 'tcp' }, sample, 2000),
    null,
  );
});

test('automatic primary movement keeps edits valid, while changed settings invalidate them', () => {
  const saved = monitor({
    regionMode: 'auto',
    region: 'iad1',
    secondaryRegions: ['sin1'],
  });
  assert.equal(settingsMatch(saved, { ...saved, region: 'bom1' }), true);
  assert.equal(settingsMatch(saved, { ...saved, regionMode: 'pinned' }), false);
  assert.equal(
    settingsMatch(saved, { ...saved, secondaryRegions: ['bom1'] }),
    false,
  );
  const pinned = monitor({ region: 'iad1' });
  assert.equal(settingsMatch(pinned, { ...pinned, region: 'sin1' }), false);
});

test('regional charts align by interval without carrying a sample across a coverage gap', () => {
  const current = { time: 4210, state: 'operational', latency: 18 };
  const prior = { time: 4030, state: 'down' };
  const other = { time: 3150, state: 'degraded', latency: 280 };
  const primary = alignRegionChecks([current, prior], 1000, 4210);
  const secondary = alignRegionChecks([other], 1000, 4210);
  assert.deepEqual(primary.slice(-2), [
    { start: 3000, sample: null },
    { start: 4000, sample: current },
  ]);
  assert.deepEqual(secondary.slice(-2), [
    { start: 3000, sample: other },
    { start: 4000, sample: null },
  ]);
});

test('Delhi is a separate comparison available only to an opted-in owner at the exact endpoint', () => {
  const endpoint = 'https://api.example.org/health';
  const beta = { enabled: true, canManage: true, endpoint };
  assert.equal(canSelectDelhi(beta, endpoint), true);
  assert.equal(canSelectDelhi({ ...beta, canManage: false }, endpoint), false);
  assert.equal(canSelectDelhi({ ...beta, enabled: false }, endpoint), false);
  assert.equal(canSelectDelhi(null, endpoint), false);
  assert.equal(canSelectDelhi(beta, 'https://api.example.org/readyz'), false);
  assert.equal(canSelectDelhi(beta, endpoint + '?token=secret'), false);
  assert.equal(
    canSelectDelhi(beta, 'https://user:secret@api.example.org/health'),
    false,
  );
  assert.equal(isManagedRegion('del1'), false);
  assert.equal(isProbeRegion('del1'), true);
});

test('retry evidence requires a matching snapshot and never replaces the monitor decision', () => {
  const at = Date.now();
  const m = monitor({
    intervalSeconds: 120,
    checkedAt: at,
    status: 'operational',
    failureThreshold: 3,
    consecutiveFailures: 2,
    recentChecks: [{ time: at, state: 'down' }],
  });
  assert.equal(checkState(m), 'operational');
  assert.equal(retryLabel(m), 'Retrying · 2 of 3 checks failed');
  assert.equal(
    retryLabel({ ...m, status: 'pending' }),
    'Retrying · 2 of 3 checks failed',
  );
  for (const change of [
    { checkedAt: at + 1 },
    { recentChecks: [] },
    { paused: true },
    { status: 'down' },
    { freshness: 'stale' },
    { recentChecks: [{ time: at, state: 'operational' }] },
  ] satisfies Partial<Monitor>[])
    assert.equal(retryLabel({ ...m, ...change }), '');
  assert.equal(checkState(m, at + 211000), 'stale');
  assert.deepEqual(
    [-5, 59, 60, 250, 3600, 86400].map((s) => ageLabel(at - s * 1000, at)),
    ['0s ago', '59s ago', '1m ago', '4m ago', '1h ago', '1d ago'],
  );
});

// ── Links between servers and monitors ────────────────────────────────────────

test('links use stable identities and clear when a target is replaced or removed', () => {
  const demo = createDemo();
  const api = '/app/api/';
  const read = () => call<List<Link>>(demo, api + 'links').items;
  const initial = read().length;
  const [first] = call<List<Monitor>>(demo, api + 'monitors').items;
  const host = call<List<Server>>(demo, api + 'servers').items.at(-1);
  assert.ok(first);
  assert.ok(host);
  const pair = { serverId: host.id, monitorId: first.id };
  const original = first.target;
  const set = (
    linked: boolean,
    target = call<List<Monitor>>(demo, api + 'monitors').items[0]?.target,
  ) =>
    call(demo, api + 'links', 'POST', {
      ...pair,
      linked,
      ...(linked ? { target } : {}),
    });
  set(true);
  set(true);
  assert.equal(read().length, initial + 1);
  set(false);
  set(false);
  assert.equal(read().length, initial);
  set(true);
  call(demo, api + 'monitors/' + first.id, 'PATCH', {
    target: 'https://new.example',
    expectedTarget: first.target,
    replaceTarget: true,
  });
  assert.throws(() => set(true, original), /Target changed/);
  assert.ok(read().every((row) => row.monitorId !== first.id));
  set(true);
  call(demo, api + 'servers/' + host.id, 'DELETE');
  assert.ok(read().every((row) => row.serverId !== host.id));
  assert.throws(() => set(true));
  assert.equal(
    call<List<Link>>(createDemo(), api + 'links').items.length,
    initial,
  );
});

test('changed targets or missing records cannot inherit a selected link', () => {
  const row = monitor({
    id: 'a',
    type: 'http',
    name: 'api',
    target: 'https://app.example',
  });
  assert.ok(unchanged(row, { ...row, checkedAt: 123 }));
  for (const other of [
    undefined,
    { ...row, id: 'b' },
    { ...row, name: 'old' },
    { ...row, target: 'https://other.example' },
  ])
    assert.equal(unchanged(row, other), false);
});

test('correlation requires the same monitor and preserves missing telemetry', () => {
  const host = server({
    history: [
      fixtures.serverSample({ time: 35000, cpu: 80 }),
      fixtures.serverSample({ time: 105000, cpu: 36 }),
    ],
  });
  const watched = monitor({
    id: 'm',
    recentChecks: [{ time: 100000, state: 'down' }],
  });
  assert.equal(
    nearbyReading(watched, host, [
      incident({ monitor: 'other', opened: 105000 }),
    ])?.sample?.cpu,
    36,
  );
  assert.equal(
    nearbyReading(watched, host, [incident({ monitor: 'm', opened: 165001 })])
      ?.sample,
    undefined,
  );
  assert.equal(
    nearbyReading(watched, host, [incident({ monitorId: 'm', opened: 165000 })])
      ?.sample?.cpu,
    36,
  );
  assert.equal(nearbyReading(monitor({ id: 'm' }), host, []), undefined);
});

test('demo coverage reuses the exact monitor without changing visibility or duplicating links', () => {
  const demo = createDemo();
  const path = '/app/api/';
  const [firstServer] = call<List<Server>>(demo, path + 'servers').items;
  assert.ok(firstServer);
  const { id: serverId, name: expectedName } = firstServer;
  const add = (monitorTarget: string | undefined, overrides?: object) =>
    call<Coverage>(demo, path + 'links', 'POST', {
      serverId,
      expectedName,
      monitorTarget,
      ...overrides,
    });
  const target = 'https://test.example.org/health';
  const before = call<List<Monitor>>(demo, path + 'monitors').items.length;
  assert.throws(() => add(target, { expectedName: 'missing' }));
  const first = add(target);
  assert.equal(first.created, true);
  assert.deepEqual(add(target), { ...first, created: false });
  const rows = call<List<Monitor>>(demo, path + 'monitors').items;
  assert.equal(rows.length, before + 1);
  assert.equal(rows.at(-1)?.published, false);
  assert.equal(
    call<List<Link>>(demo, path + 'links').items.filter(
      (row) => row.monitorId === first.monitorId,
    ).length,
    1,
  );
  assert.throws(() => add(rows[0]?.target));
});

// ── Assistant proposals ───────────────────────────────────────────────────────

test('human-readable changes resolve exact resource IDs, never the first name', () => {
  const resources = {
    monitors: [
      monitor({ id: 'a', name: 'Gateway' }),
      monitor({ id: 'b', name: 'Gateway east' }),
    ],
    hooks: [fixtures.webhook({ id: 'a', name: 'Test webhook' })],
  };
  const change = (fields: Partial<AssistantPlan>) =>
    fixtures.assistantPlan(fields);
  const slow = change({
    action: 'monitor.slowMs',
    target: 'b',
    before: '0',
    after: '500',
  });
  const result = describeChange(slow, resources);
  assert.equal(result.name, 'Gateway east');
  assert.equal(result.before, 'Off');
  assert.equal(result.after, '500 ms');
  assert.match(result.effect, /500 ms/);
  assert.ok(!describeChange({ ...slow, target: 'missing' }, resources).name);
  assert.ok(!describeChange(slow, undefined).name);
  assert.ok(!describeChange({ ...slow, action: 'unknown' }, resources).name);
  const webhook = describeChange(
    change({
      action: 'alert.enabled',
      target: 'a',
      before: 'true',
      after: 'false',
    }),
    resources,
  );
  assert.equal(webhook.name, 'Test webhook');
  assert.equal(webhook.after, 'Disabled');
  assert.equal(
    describeChange(
      change({
        action: 'status.theme',
        target: 'status-page',
        before: 'light',
        after: 'graphite',
      }),
    ).name,
    'Project status page',
  );
});

// ── Cloud inventory ───────────────────────────────────────────────────────────

test('projected VM inventory is local, bounded and unambiguous', () => {
  for (const provider of Object.keys(providers) as Provider[]) {
    const raw = providers[provider].sample;
    const [vm] = JSON.parse(raw) as Record<string, unknown>[];
    assert.equal(parseInventory(provider, raw).length, 1);
    for (const bad of [
      'invalid',
      '[]',
      vm,
      [vm, vm],
      [{ ...vm, token: 'private' }],
      [{ ...vm, zone: 'bad;cmd' }],
      Array(501).fill(vm),
      [{ ...vm, zone: 'z'.repeat(250000) }],
    ]) {
      assert.throws(() => parseInventory(provider, JSON.stringify(bad)));
    }
  }
  // Provider labels are deliberately outside the `Provider` keys.
  assert.throws(() =>
    parseInventory('AWS' as Provider, '[{"id":"other","zone":"west"}]'),
  );
  assert.throws(() => parseInventory('GCP' as Provider, '[{"name,zone":"x"}]'));
  assert.deepEqual(
    parseInventory(
      'GCP' as Provider,
      '[{"name":"api","zone":"https://www.googleapis.com/compute/v1/projects/example/zones/us-west1-b"}]',
    ),
    ['Google Cloud · api · us-west1-b'],
  );
});

// ── Diagnostics and deployments ───────────────────────────────────────────────

test('deployment marks follow the first subsequent check or the analytics range without inventing readings', () => {
  const events = [9, 10, 11, 19, 20, 30].map((created) =>
    fixtures.deployment({ created, environment: 'preview', commit: 'e0b123' }),
  );
  const live = deploymentSlots(events, [
    fixtures.check({ time: 20 }),
    fixtures.check({ time: 10 }),
  ]);
  assert.deepEqual(
    [...live.values()].map((group) => group.map((d) => d.created)),
    [[10], [11, 19, 20]],
  );
  const grouped = deploymentSlots(events, [], {
    slots: 2,
    width: 10,
    until: 30,
  });
  assert.deepEqual(
    [...grouped.values()].map((group) => group.map((d) => d.created)),
    [[10, 11, 19, 20], [30]],
  );
  const [first] = markDeployments(
    [fixtures.chartPoint({ level: null, rows: [] })],
    grouped,
  );
  assert.ok(first);
  assert.equal(first.marker, true);
  assert.deepEqual(first.rows.at(-1), ['Recorded', '1 Jan 1970, 00:00:00 UTC']);
  assert.equal(first.level, null);
  assert.match(String(first.rows[0]?.[1]), /preview.*e0b123.*\+3/);
});

test('diagnostics omit free text, addresses, labels and secrets and retain observed values', () => {
  const secret = 'untrusted payload';
  const monitored = monitorReport(
    monitor({
      name: secret,
      type: 'http',
      target: secret,
      heartbeatPath: secret,
    }),
    [{ time: 100, state: 'down', detail: secret, latency: 83 }],
    [],
  );
  const host = serverReport(
    server({
      name: secret,
      code: secret,
      state: 'online',
      history: [
        fixtures.serverSample({
          time: 100,
          cpu: 84,
          memory: 0,
          disk: 0,
          services: fixtures.serverServices({
            containers: [
              fixtures.container({
                name: secret,
                health: 'unhealthy',
              }),
            ],
            checks: [
              fixtures.serviceCheck({
                name: secret,
                up: false,
              }),
            ],
          }),
        }),
      ],
    }),
  );
  const reported = incidentReport(
    incident({
      opened: 1,
      title: secret,
      state: 'resolved',
      updates: [{ state: 'identified', message: secret, time: 100 }],
    }),
  );
  for (const report of [monitored, host, reported])
    assert.match(report, /Read-only analysis. Do not make changes/);
  assert.ok(!(monitored + host + reported).includes(secret));
  assert.match(monitored, /"latencyMs": 83/);
  assert.match(host, /"failedPrivateChecks": 1/);
  assert.match(reported, /identified/);
});

test('only compare timed observations on both sides of a deployment', () => {
  const before: Check = { time: 20, state: 'operational', latency: 50 };
  const after: Check = { time: 30, state: 'degraded', latency: 200 };
  const event = fixtures.deployment({ created: 30 });
  assert.equal(compareLatency([after], event), null);
  assert.deepEqual(
    compareLatency(
      [
        before,
        after,
        { time: 12, state: 'down' },
        { time: 32, state: 'pending', latency: 0 },
      ],
      event,
    ),
    { beforeCount: 1, beforeMs: 50, afterCount: 1, afterMs: 200 },
  );
});

test('assistant diagnostics retain partial coverage without private service identifiers', () => {
  const report = serverReport(
    server({
      state: 'online',
      history: [
        fixtures.serverSample({
          time: 200000,
          services: fixtures.serverServices({
            dockerComplete: false,
            dockerLimit: 50,
            checksComplete: false,
            containers: [
              fixtures.container({
                name: 'private-name',
                health: 'unhealthy',
              }),
            ],
            checks: [],
          }),
        }),
      ],
    }),
  );
  assert.match(report, /"dockerComplete": false/);
  assert.match(report, /"checksComplete": false/);
  assert.doesNotMatch(report, /private-name/);
});

test('observations retain their own location and threshold across edits and gaps', () => {
  const c: Check = {
    time: 1000,
    region: 'bom1',
    httpStatus: 200,
    durationMs: 500,
    slowMs: 500,
    state: 'degraded',
    detail: 'private',
  };
  // `slowMs` is not part of `Monitor`; the report must ignore the monitor's current threshold either way.
  const report = monitorReport(
    monitor({
      type: 'http',
      region: 'sin1',
      coverageGap: 2000,
      slowMs: 700,
    } as Partial<Monitor>),
    [c],
    [],
  );
  assert.match(report, /bom1/);
  assert.match(report, /Slow response/);
  assert.match(report, /coverageGapAt/);
  assert.doesNotMatch(report, /private|sin1|700/);
  assert.deepEqual(
    probeEvidence(
      fixtures.check({ detail: 'HTTP 200', latency: 567, state: 'degraded' }),
    ),
    {
      region: null,
      httpStatus: 200,
      durationMs: 567,
      slowMs: null,
      reason: 'Unknown',
    },
  );
  // An unknown region is deliberately outside the `Region` union.
  assert.equal(
    probeEvidence({ ...c, region: 'private' as Check['region'], slowMs: 0 })
      .reason,
    'Unknown',
  );
});

// ── Email alerts ──────────────────────────────────────────────────────────────

const inboxes = [
  { id: 'staff', verified: true },
  { id: 'team', verified: true },
  { id: 'not-yet', verified: false },
].map((r) => fixtures.emailRecipient(r));
function ruleForm() {
  const fields = new FormData();
  for (const [key, value] of Object.entries({
    name: 'DB',
    cpu: '75',
    memory: '0',
    disk: '87',
    sustain: '3',
    cooldown: '5',
    offline: 'on',
    checks: 'on',
    recovery: 'on',
  }))
    fields.set(key, value);
  fields.append('recipient', 'staff');
  fields.append('recipient', 'team');
  return fields;
}

test('server-specific rules preserve recipients and disable individual thresholds', () => {
  const rule = emailRule(ruleForm(), 'servers', 'db', inboxes);
  assert.deepEqual(rule, {
    name: 'DB',
    source: 'servers',
    targetId: 'db',
    recipientIds: ['staff', 'team'],
    settings: {
      cpu: 75,
      memory: 0,
      disk: 87,
      sustain: 3,
      cooldown: 5,
      offline: true,
      checks: true,
      containers: false,
      recovery: true,
    },
  });
  // emailRule returns the payload for a new rule; the summary reads only its source and settings.
  assert.match(emailSummary(fixtures.emailRule(rule)), /75%/);
  assert.doesNotMatch(emailSummary(fixtures.emailRule(rule)), /Memory/);
  const monitors = emailRule(ruleForm(), 'monitors', '', inboxes);
  assert.deepEqual(monitors.settings, {
    cpu: 0,
    memory: 0,
    disk: 0,
    sustain: 0,
    cooldown: 5,
    offline: false,
    checks: false,
    containers: false,
    recovery: true,
  });
});

test('reject a stale, empty or unverified choice and invalid thresholds', () => {
  const submit = (f: FormData) => emailRule(f, 'servers', 'db', inboxes);
  const invalid: [key: string, value: string][] = [
    ['recipient', 'not-yet'],
    ['recipient', 'gone'],
    ['cpu', '101'],
    ['sustain', '61'],
    ['disk', '1.2'],
    ['cooldown', '-1'],
  ];
  for (const [key, value] of invalid) {
    const f = ruleForm();
    f.set(key, value);
    assert.throws(() => submit(f));
  }
  const f = ruleForm();
  f.delete('recipient');
  assert.throws(() => submit(f));
});

test('demo email and tests stay inside the current simulated session', () => {
  const a = createDemo(),
    b = createDemo(),
    base = '/app/api/email-alerts';
  const alerts = (demo: Demo) => call<EmailAlerts>(demo, base);
  const recipient = alerts(a).recipients[0]?.id;
  assert.ok(recipient);
  const f = ruleForm();
  f.set('recipient', recipient);
  call(
    a,
    base + '/rules',
    'POST',
    emailRule(f, 'servers', '', alerts(a).recipients),
  );
  const id = alerts(a).rules[0]?.id;
  assert.ok(id);
  call(a, base + '/rules/' + id + '/test', 'POST', {});
  assert.equal(alerts(a).deliveries[0]?.state, 'simulated');
  assert.equal(alerts(b).rules.length, 0);
  assert.equal(alerts(b).deliveries.length, 0);
});

// ── Alert editor (TSX modules, bundled for Node) ──────────────────────────────

type AlertModules =
  typeof import('../src/pages/dashboard/alerts/AlertEditor.tsx') &
    typeof import('../src/pages/dashboard/alerts/EmailAlerts.tsx') &
    typeof import('../src/pages/dashboard/alerts/alertIdentity.ts');
const { alertOrigin, deliveryChannel, sameTarget, sourceName, testOutcome } =
  await importBundle<AlertModules>(`
  export * from './src/pages/dashboard/alerts/AlertEditor.tsx';
  export * from './src/pages/dashboard/alerts/EmailAlerts.tsx';
  export * from './src/pages/dashboard/alerts/alertIdentity.ts';
`);

test('alert review keeps an exact source and rejects missing or retargeted selections', () => {
  assert.deepEqual(alertOrigin('#alerts?server=second'), {
    source: 'servers',
    id: 'second',
  });
  assert.deepEqual(alertOrigin('#alerts?monitor=first'), {
    source: 'monitors',
    id: 'first',
  });
  assert.equal(alertOrigin('#alerts'), undefined);
  assert.equal(alertOrigin('#alerts?server=')?.id, 'missing');
  const before = monitor({
    id: 'a',
    name: 'Service',
    target: 'https://one.example/',
  });
  assert.ok(sameTarget(before, { ...before }));
  assert.ok(!sameTarget(before, { ...before, target: 'https://two.example/' }));
  assert.ok(!sameTarget(before, { ...before, region: 'bom1' }));
  assert.ok(!sameTarget(before, undefined));
});

test('a new alert opens the webhook form when email is off, never an empty choice', () => {
  const base = { chosen: undefined, editing: false, wide: false };
  assert.equal(deliveryChannel({ ...base, emailOff: true }), 'webhook');
  assert.equal(deliveryChannel({ ...base, emailOff: false }), undefined);
  // A webhook for every server still waits for its scope review.
  assert.equal(
    deliveryChannel({ ...base, emailOff: true, wide: true }),
    undefined,
  );
  assert.equal(
    deliveryChannel({ ...base, emailOff: true, chosen: 'email' }),
    'email',
  );
});

test('private selectors distinguish repeated names without exposing query values or credentials', () => {
  const one = monitor({
    name: 'Agent',
    id: 'one',
    type: 'http',
    region: 'bom1',
    target: 'https://user:secret@example.org:8443/health?token=secret#private',
  });
  const two = { ...one, id: 'two', target: 'https://example.org/api' };
  const three: Monitor = { ...one, id: 'three', region: 'sin1' };
  assert.equal(sourceName(one, [one]), 'Agent');
  assert.equal(
    sourceName(one, [one, two]),
    'Agent · example.org:8443/health?…',
  );
  assert.equal(
    sourceName(one, [one, two, three]),
    'Agent · example.org:8443/health?… · Mumbai',
  );
  assert.match(sourceName(three, [one, three]), /Singapore/);
  assert.match(sourceName(one, [one, { ...one, id: 'four' }]), / · one$/);
  const tcp: Monitor = { ...one, type: 'tcp', target: 'example.org:443' };
  assert.match(sourceName(tcp, [tcp, two]), /example.org:443/);
  const heartbeat: Monitor = { ...one, type: 'heartbeat' };
  assert.doesNotMatch(
    sourceName(heartbeat, [heartbeat, two]),
    /example.org|secret/,
  );
});

test('email tests follow only the requested delivery IDs even with out-of-order results', () => {
  const delivery = (id: string, ruleId: string, state: string) =>
    fixtures.emailDelivery({ id, ruleId, state, event: 'test' });
  const list = [
    delivery('third', 'b', 'accepted'),
    delivery('prior', 'a', 'failed'),
    delivery('second', 'a', 'queued'),
  ];
  assert.match(
    testOutcome('b', ['third'], list),
    /accepted.*Inbox receipt unknown/,
  );
  assert.match(testOutcome('a', ['second'], list), /queued/);
  assert.match(testOutcome('a', ['third'], list), /Waiting for results/);
  assert.match(
    testOutcome('a', ['first', 'second'], list),
    /Waiting for results/,
  );
  list.push(delivery('first', 'a', 'accepted'));
  assert.match(testOutcome('a', ['first', 'second'], list), /queued/);
  const second = list[2];
  assert.ok(second);
  second.state = 'failed';
  assert.match(testOutcome('a', ['first', 'second'], list), /failed/);
  assert.doesNotMatch(testOutcome('a', [], list), /accepted|queued|failed/);
});

test('a failing monitor counts as covered only by an enabled outage rule', async () => {
  const { alertCovers } = await importBundle<
    typeof import('../src/pages/dashboard/monitors/Monitors.tsx')
  >(
    `export { alertCovers } from './src/pages/dashboard/monitors/Monitors.tsx';`,
    {
      external: true,
    },
  );
  const hook = (event: string, monitor?: string, enabled = true) => ({
    id: event,
    name: event,
    event,
    enabled,
    ...(monitor ? { monitor } : {}),
  });
  for (const event of [
    'recovery',
    'test',
    'infrastructure',
    'infrastructure_recovery',
  ])
    assert.equal(alertCovers([hook(event)], [], 'm1'), false, event);
  assert.equal(alertCovers([hook('down', 'm2')], [], 'm1'), false);
  assert.equal(alertCovers([hook('both', undefined, false)], [], 'm1'), false);
  assert.equal(alertCovers([hook('down')], [], 'm1'), true);
  assert.equal(alertCovers([hook('both', 'm1')], [], 'm1'), true);
});

// ── Server telemetry ──────────────────────────────────────────────────────────

test('rate charts scale to a rounded ceiling so a steady rate is not drawn as full', async () => {
  const { ServerMetrics, rateCeiling } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/ServerMetrics.tsx')
  >(`export * from './src/pages/dashboard/infrastructure/ServerMetrics.tsx';`, {
    external: true,
  });
  assert.deepEqual(
    [0, 1, 1.5, 3, 600, 1000, 1001].map(rateCeiling),
    [1, 1, 2, 5, 1000, 1000, 2000],
  );
  const sample = fixtures.serverSample({ time: 400000, rx: 600000, tx: 0 });
  const html = renderToStaticMarkup(
    createElement(ServerMetrics, { sample, history: [sample], live: true }),
  );
  const latest = [
    ...html.matchAll(/class="is-latest[^"]*"[^>]*>(.*?)<\/g>/g),
  ].map(([, group = '']) => (group.match(/h6v4/g) ?? []).length - 10);
  // 600 kB/s on a 0–1000 scale lights 6 of 10 blocks; the last two charts are rates.
  assert.deepEqual(latest.slice(-2), [6, 0]);
  assert.match(html, /Scale 0–1000 kB\/s/);
});

test('telemetry defaults to 24 ten-block stacks with the final sample highlighted once', async () => {
  const { ServerMetrics } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/ServerMetrics.tsx')
  >(`export * from './src/pages/dashboard/infrastructure/ServerMetrics.tsx';`, {
    external: true,
  });
  const count = (html: string, pattern: RegExp) => html.match(pattern)?.length;
  const sample = fixtures.serverSample({
    time: 400000,
    cpu: 37,
    memory: 100,
    memoryUsed: 0,
    disk: 100,
    diskUsed: 100,
    rx: 1000,
    tx: 0,
    uptime: 120,
  });
  const history = Array.from({ length: 30 }, (_, i) => ({
    ...sample,
    time: sample.time - (29 - i) * 30000,
  }));
  const html = renderToStaticMarkup(
    createElement(ServerMetrics, { sample, history, live: true }),
  );
  assert.equal(count(html, /viewBox="0 0 192 50"/g), 5);
  assert.equal(count(html, /class="block-idle"/g), 120);
  assert.equal(count(html, /24 samples/g), 5);
  const latest = [
    ...html.matchAll(
      /<g transform="translate\(184 0\)" class="is-latest drop" data-tone="[^"]+">(.*?)<\/g>/g,
    ),
  ];
  assert.deepEqual(
    latest.map(([, group = '']) => (group.match(/h6v4/g) ?? []).length - 10),
    [4, 0, 10, 10, 0],
  );
  const values = [0, 69.9, 70, 89.9, 90, 100];
  const thresholds = values.map((cpu, time) => ({
    ...sample,
    cpu,
    memoryUsed: cpu,
    diskUsed: cpu,
    time,
  }));
  const highest = thresholds.at(-1);
  assert.ok(highest);
  const mixed = renderToStaticMarkup(
    createElement(ServerMetrics, {
      sample: highest,
      history: thresholds,
      live: true,
    }),
  );
  const tones = [...mixed.matchAll(/<g [^>]*data-tone="([^"]+)"/g)].map(
    (match) => match[1],
  );
  const expected = [
    'healthy',
    'healthy',
    'degraded',
    'degraded',
    'down',
    'down',
  ];
  assert.deepEqual(tones, [
    ...expected,
    ...expected,
    ...expected,
    ...values.map(() => 'neutral'),
    ...values.map(() => 'neutral'),
  ]);
  const sparse = renderToStaticMarkup(
    createElement(ServerMetrics, { sample, history: [sample], live: false }),
  );
  assert.equal(count(sparse, /class="is-latest"/g), 5);
  assert.doesNotMatch(sparse, /is-latest drop/);

  type Services = NonNullable<ServerSample['services']>;
  const services: Services = {
    docker: 'off',
    dockerComplete: false,
    config: 'ok',
    checksComplete: true,
    containers: [],
    checks: [],
  };
  const render = (props: Partial<Services>) =>
    renderToStaticMarkup(
      createElement(ServerMetrics, {
        sample: { ...sample, services: { ...services, ...props } },
        history: [sample],
        live: true,
      }),
    );
  assert.doesNotMatch(render({}), /service-stack|Incomplete|View details/);
  const stale = render({
    docker: 'ok',
    dockerComplete: true,
    dockerObservedAt: Date.now() - 160000,
  });
  assert.match(
    stale,
    /Telemetry.*Docker.*Data stale · View details.*Missing container results.*Observed/s,
  );
  assert.doesNotMatch(stale, /Private checks/);
  const checks = [{ up: false, name: 'api-health', latency: 50, type: 'http' }];
  const failing = render({ checks });
  assert.match(failing, /Private checks.*1 check.*Failing · api-health/s);
  assert.doesNotMatch(failing, /Docker|Missing check results/);
  const old = render({ checks, checksObservedAt: Date.now() - 160000 });
  assert.match(
    old,
    /Last reported failures · api-health.*Missing check results/s,
  );
  assert.doesNotMatch(old, /Failing · api-health/);
});

// ── Sign-in Tetris ────────────────────────────────────────────────────────────

const seeded = (seed: number) => () =>
  (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const key = (p: Point) => p.x + ',' + p.y;

test('every frame of a falling piece sits on the grid, moves one step and never overlaps the stack', () => {
  const boards: [width: number, rows: number, limit: number][] = [
    [22, 22, 6],
    [14, 18, 5],
    [8, 12, 3],
  ];
  for (const [width, rows, limit] of boards) {
    const random = seeded(width * rows);
    let board: Point[] = [],
      cleared = 0,
      resets = 0;
    for (let n = 0; n < 120; n++) {
      const move = plan(board, width, limit, random);
      if (!move) {
        assert.ok(board.length > 0);
        board = [];
        resets++;
        continue;
      } // the component clears a full board
      const frames = route(move, width, rows, limit, random),
        occupied = new Set(board.map(key));
      const [firstFrame] = frames;
      assert.ok(firstFrame);
      let prev: Pick<Frame, 'rotation' | 'x' | 'y'> = {
        rotation: firstFrame.rotation,
        x: firstFrame.x,
        y: rows,
      };
      const variants = shapes[move.kind];
      assert.ok(variants);
      for (const f of frames) {
        const cells: Point[] =
          variants[f.rotation] ??
          assert.fail('every frame uses a known rotation');
        assert.ok(Number.isInteger(f.x) && Number.isInteger(f.y));
        assert.ok(
          f.x >= 0 && f.x + widthOf(cells) <= width,
          'piece stays inside the board',
        );
        assert.equal(f.y, prev.y - 1, 'gravity moves exactly one row');
        const turned = f.rotation !== prev.rotation,
          shifted = Math.abs(f.x - prev.x);
        assert.ok(
          !(turned && f.y < limit) && !(shifted && f.y < limit),
          'moves finish above the stack',
        );
        if (!turned) assert.ok(shifted <= 1, 'at most one column per step');
        assert.ok(
          cells.every(
            (p) => !occupied.has(key({ x: p.x + f.x, y: p.y + f.y })),
          ),
          'no overlap',
        );
        prev = f;
      }
      const last = frames.at(-1);
      assert.ok(last);
      assert.deepEqual(variants[last.rotation], move.cells);
      assert.deepEqual([last.x, last.y], [move.x, move.y]);
      const locked = [
        ...board,
        ...move.cells.map((p) => ({ x: p.x + move.x, y: p.y + move.y })),
      ];
      cleared += move.rows.length;
      board = clearRows(locked, completeRows(locked, width));
    }
    assert.ok(cleared > 0, 'rows clear');
    assert.ok(resets < 5, 'full-board resets stay rare');
  }
});

test('the status code label sits inside the piece near its centre', () => {
  for (const variants of shapes)
    for (const cells of variants) {
      const label = labelCell(cells);
      assert.ok(cells.some((p) => p.x === label.x && p.y === label.y));
    }
  assert.deepEqual(
    labelCell([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 1, y: 1 },
    ]),
    { x: 1, y: 0 },
  );
});

test('sign-in and create-account screens link the wordmark back to the homepage', async (t) => {
  // Auth reads the page URL and the sign-in animation reads page visibility while rendering.
  const global = globalThis as { location?: unknown; document?: unknown };
  global.location = new URL('http://localhost/app?login');
  global.document = { hidden: true };
  t.after(() => {
    delete global.location;
    delete global.document;
  });
  const { default: Auth } = await importBundle<
    typeof import('../src/pages/login/Login.tsx')
  >("export { default } from './src/pages/login/Login.tsx'", {
    external: true,
  });
  const request = (() => Promise.reject(new Error('offline'))) as never;
  for (const initialLogin of [true, false]) {
    const html = renderToStaticMarkup(
      createElement(Auth, {
        announceSession: () => {},
        request,
        complete: () => {},
        connect: false,
        initialLogin,
        admin: false,
      }),
    );
    assert.match(
      html,
      /<header[^>]*><a href="\/" class="brand" aria-label="pninefive">/,
    );
  }
});

test('manual combined setup tracks the specific server and workspace only', () => {
  rememberUptime('team', 'one');
  assert.equal(needsUptime('team', 'one'), true);
  assert.equal(needsUptime('team', 'two'), false);
  assert.equal(needsUptime('other', 'one'), false);
  rememberUptime('team', 'one', false);
  assert.equal(needsUptime('team', 'one'), false);
});

test('TCP keeps ports and target replacement reveals scheme, effective port and query difference only', () => {
  for (const endpoint of [
    'db.example.org:443',
    'db.example.org:8443',
    '[2001:db8::1]:443',
  ]) {
    assert.equal(safeTarget(endpoint, 'tcp'), endpoint);
  }
  assert.equal(safeTarget('user:secret@db.example.org:443', 'tcp'), '');
  const change = compareEndpoint(
    'https://example.org/p',
    'http://example.org/p',
    'http',
  );
  assert.equal(change.before?.join(''), 'https://example.org:443/p');
  assert.equal(change.after?.join(''), 'http://example.org:80/p');
  assert.equal(change.downgrade, true);
  const query = compareEndpoint(
    'https://example.org/p?key=secret',
    'https://example.org/p?key=edited',
    'http',
  );
  assert.equal(query.queryChanged, true);
  assert.doesNotMatch(JSON.stringify(query), /secret|edited|key=/);
});

test('missing first checks distinguish active waiting from overdue and actual failure', () => {
  const delayed = monitor({
    type: 'http',
    intervalSeconds: 60,
    createdAt: 1000,
    status: 'pending',
    checkedAt: undefined,
  });
  assert.equal(
    firstCheckLabel(delayed, 1001),
    'Waiting for first check · Every 60s',
  );
  assert.equal(
    firstCheckLabel(delayed, 151001),
    'First check overdue · Every 60s',
  );
  assert.equal(firstCheckLabel({ ...delayed, paused: true }, 151001), 'Paused');
  assert.equal(
    firstCheckLabel({ ...delayed, checkedAt: 1001, status: 'down' }, 151001),
    '',
  );
});

test('deployment tooltip compares measured checks on both sides of the selected event', () => {
  const events = new Map([
    [
      0,
      [
        fixtures.deployment({
          created: 100,
          commit: 'abc123',
          environment: 'test',
        }),
      ],
    ],
  ]);
  const points = [fixtures.chartPoint({ level: 2, rows: [] })];
  const checks: Check[] = [
    { time: 101, state: 'operational', latency: 81 },
    { time: 98, state: 'operational', latency: 79 },
  ];
  const result = markDeployments(points, events, checks)[0]!;
  assert.deepEqual(result.rows.slice(-3), [
    ['Before', '79 ms · 1 sample'],
    ['After', '81 ms · 1 sample'],
    ['Timing alone', 'Does not establish cause'],
  ]);
  assert.equal(
    markDeployments(points, events, checks.slice(1))[0]?.rows.at(-1)?.[1],
    'Insufficient samples',
  );
});

test('dashboard keeps the opener available until a command is selected and preserves that command through navigation', () => {
  const initial = Object.freeze(
    createDashboardState({
      section: 'monitors',
      github: false,
      scheduledJobs: false,
      integration: 'agents',
    }),
  );
  const menu = dashboardReducer(initial, { type: 'menu-changed', open: true });
  const search = dashboardReducer(menu, {
    type: 'search-changed',
    value: 'old search',
  });
  const quick = dashboardReducer(search, { type: 'quick-actions-opened' });
  assert.equal(quick.search, '');
  assert.equal(quick.dialog, 'quick');
  const setup = dashboardReducer(quick, {
    type: 'monitoring-opened',
    step: 'cloud',
  });
  assert.equal(setup.menu, true);
  assert.equal(dashboardReducer(setup, { type: 'dialog-closed' }).menu, true);
  assert.equal(setup.initialStep, 'cloud');
  const command = {
    section: 'infrastructure' as const,
    action: 'add-server' as const,
    both: true,
    target: 'exact synthetic host',
  };
  const selected = dashboardReducer(setup, {
    type: 'command-selected',
    command,
  });
  assert.equal(selected.dialog, null);
  assert.equal(selected.initialStep, null);
  assert.equal(selected.menu, false);
  const routed = dashboardReducer(selected, {
    type: 'route-changed',
    section: 'infrastructure',
    github: false,
    scheduledJobs: false,
    integration: 'agents',
  });
  assert.deepEqual(routed.command, command);
  assert.equal(
    dashboardReducer(routed, { type: 'command-consumed' }).command,
    null,
  );
  assert.equal(initial.command, null);
  assert.equal(initial.menu, false);
});

test('dashboard resets are explicit and a new workspace inherits no transient state', () => {
  const initial = createDashboardState({
    section: 'monitors',
    github: false,
    scheduledJobs: false,
    integration: 'agents',
  });
  const monitoring = dashboardReducer(initial, {
    type: 'monitoring-opened',
    step: 'ai',
  });
  const closed = dashboardReducer(monitoring, { type: 'dialog-closed' });
  assert.equal(closed.initialStep, null);
  assert.equal(closed.dialog, null);
  const refreshed = dashboardReducer(closed, { type: 'refreshed' });
  assert.equal(refreshed.revision, 1);
  assert.equal(closed.revision, 0);
  assert.deepEqual(
    createDashboardState({
      section: 'monitors',
      github: false,
      scheduledJobs: false,
      integration: 'agents',
    }),
    initial,
  );
  assert.equal(
    dashboardReducer(monitoring, { type: 'dialog-opened', dialog: 'passkeys' })
      .initialStep,
    null,
  );
});

test('resource results are atomic and a failed refresh retains the last accepted snapshot', () => {
  const initial = initialResource<{ value: number }>();
  assert.deepEqual(initial, {
    status: 'loading',
    hasSnapshot: false,
    data: null,
    error: null,
    updatedAt: 0,
  });
  const missing = resourceReducer(initial, {
    type: 'failed',
    error: 'Unavailable',
    at: 10,
  });
  assert.equal(missing.status, 'failed');
  assert.equal(missing.data, null);
  const accepted = resourceReducer(missing, {
    type: 'received',
    data: { value: 1 },
    at: 20,
  });
  const failed = resourceReducer(accepted, {
    type: 'failed',
    error: 'Refresh failed',
    at: 30,
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.data, accepted.data);
  assert.equal(failed.updatedAt, 30);
  assert.equal(accepted.error, null);
  const recovered = resourceReducer(failed, {
    type: 'received',
    data: { value: 2 },
    at: 40,
  });
  assert.deepEqual(recovered, {
    status: 'ready',
    hasSnapshot: true,
    data: { value: 2 },
    error: null,
    updatedAt: 40,
  });
  assert.equal(failed.error, 'Refresh failed');
  const removed = resourceReducer(initialResource<{ value: number } | null>(), {
    type: 'received',
    data: null,
    at: 50,
  });
  const failedRemoval = resourceReducer(removed, {
    type: 'failed',
    error: 'Refresh failed',
    at: 60,
  });
  assert.equal(missing.hasSnapshot, false);
  assert.equal(removed.hasSnapshot, true);
  assert.equal(removed.data, null);
  assert.equal(failedRemoval.hasSnapshot, true);
  assert.equal(failedRemoval.data, null);
});

test('members screen offers only the actions a role can take and keeps one owner', () => {
  const view = (role: OrganizationView['role']): OrganizationView => ({
    slug: 'acme',
    name: 'Acme',
    role,
    projects: [{ slug: 'api', name: 'API' }],
    members: [
      { name: 'Ada', handle: 'ada', role: 'owner', joined: 0 },
      { name: 'Ben', handle: 'ben', role: 'admin', joined: 0 },
      {
        name: 'Cy',
        handle: 'cy',
        role: 'member',
        joined: 0,
        projects: ['api'],
      },
    ],
  });
  const [ada, ben, cy] = view('owner').members as [
    OrganizationView['members'][number],
    OrganizationView['members'][number],
    OrganizationView['members'][number],
  ];
  // The only owner cannot leave, be removed or be demoted.
  assert.deepEqual(memberActions(view('owner'), ada, 'ada'), {
    leave: false,
    remove: false,
    changeRole: false,
    chooseProjects: false,
  });
  assert.equal(memberActions(view('owner'), ben, 'ada').remove, true);
  assert.equal(memberActions(view('owner'), cy, 'ada').chooseProjects, true);
  // Admins remove and assign projects to members only, and never change roles.
  assert.equal(memberActions(view('admin'), ada, 'ben').remove, false);
  assert.equal(memberActions(view('admin'), cy, 'ben').remove, true);
  assert.equal(memberActions(view('admin'), cy, 'ben').changeRole, false);
  assert.equal(memberActions(view('admin'), ben, 'ben').leave, true);
  // A member can only leave.
  assert.deepEqual(memberActions(view('member'), ben, 'cy'), {
    leave: false,
    remove: false,
    changeRole: false,
    chooseProjects: false,
  });
  assert.equal(memberActions(view('member'), cy, 'cy').leave, true);
  // A second owner makes leaving possible.
  const two = view('owner');
  two.members = [
    ...two.members,
    { name: 'Di', handle: 'di', role: 'owner', joined: 0 },
  ];
  assert.equal(memberActions(two, ada, 'ada').leave, true);
});

test('invitation links are read from the fragment exactly and history never shows a link', () => {
  const token = 'a'.repeat(43);
  assert.equal(invitationToken('#invite=' + token), token);
  for (const hash of [
    '',
    '#invite=short',
    '#invite=' + token + 'x',
    '#monitors',
    '#invite=' + token + '&x=1',
  ])
    assert.equal(invitationToken(hash), null);
  assert.equal(
    describeEvent({
      id: '1',
      action: 'remove',
      detail: 'admin',
      created: 0,
      actor: null,
      target: { name: 'Cy', handle: 'cy' },
    }),
    'A removed account removed Cy',
  );
  assert.equal(
    describeEvent({
      id: '2',
      action: 'invite',
      detail: 'member',
      created: 0,
      actor: { name: 'Ada', handle: 'ada' },
      target: { email: 'x@example.org' },
    }),
    'Ada invited x@example.org as member',
  );
});

test('workspaces cap ownership, not membership, and only managers change projects', () => {
  const owned = (n: number, extra = 0) => [
    ...Array.from({ length: n }, (_, i) => ({
      slug: 'o' + i,
      name: 'Own ' + i,
      role: 'owner' as const,
    })),
    ...Array.from({ length: extra }, (_, i) => ({
      slug: 'm' + i,
      name: 'Shared ' + i,
      role: 'member' as const,
    })),
  ];
  assert.equal(canCreateWorkspace(owned(4, 6)), true);
  assert.equal(canCreateWorkspace(owned(5)), false);
  assert.deepEqual(workspaceActions('owner'), {
    manageProjects: true,
    renameWorkspace: true,
  });
  assert.deepEqual(workspaceActions('admin'), {
    manageProjects: true,
    renameWorkspace: false,
  });
  assert.deepEqual(workspaceActions('member'), {
    manageProjects: false,
    renameWorkspace: false,
  });
  const event = (action: 'project' | 'rename', detail: string) =>
    describeEvent({
      id: action,
      action,
      detail,
      created: 0,
      actor: { name: 'Ada', handle: 'ada' },
      target: null,
    });
  assert.equal(event('project', 'created Billing'), 'Ada created Billing');
  assert.equal(
    event('rename', 'Acme → Acme Labs'),
    'Ada renamed the workspace: Acme → Acme Labs',
  );
});

test('the demo shows a sample team and never sends invitations or changes members', () => {
  const demo = createDemo();
  const session = call<{
    organization: { role: string };
    workspaces: { organization: string }[];
  }>(demo, '/app/auth/session');
  assert.equal(session.organization.role, 'owner');
  assert.equal(session.workspaces[0]?.organization, 'demo');
  // Projects group under two sample workspaces; creating either sends nothing.
  assert.deepEqual(
    [...new Set(session.workspaces.map((w) => w.organization))],
    ['demo', 'nimbus'],
  );
  for (const [path, body] of [
    ['/app/api/organization/projects', { name: 'Billing' }],
    ['/app/api/organizations', { name: 'Side' }],
  ] as const)
    assert.throws(() => call(demo, path, 'POST', body));
  const team = call<OrganizationView>(demo, '/app/api/organization');
  assert.ok(team.members.length > 1 && team.invitations?.length);
  assert.throws(() =>
    call(demo, '/app/api/organization/invitations', 'POST', {
      email: 'a@example.org',
      role: 'admin',
      projects: [],
    }),
  );
  assert.throws(() =>
    call(demo, '/app/api/organization/members/sam', 'DELETE', {
      role: 'member',
    }),
  );
  assert.equal(
    call<OrganizationView>(demo, '/app/api/organization').members.length,
    team.members.length,
  );
});

test('the times preference renders dates and exact times in UTC by default or the local zone', () => {
  const zone = process.env.TZ;
  process.env.TZ = 'Asia/Kolkata';
  try {
    const at = Date.UTC(2026, 11, 30, 18, 54, 3);
    assert.equal(usePreferences.getState().times, 'utc');
    assert.equal(exactTime(at), '30 Dec 2026, 18:54:03 UTC');
    assert.equal(dayLabel(at), '30 Dec 2026');
    usePreferences.setState({ times: 'local' });
    // Same shape, the browser's zone and its short name, past midnight there.
    assert.match(exactTime(at), /^31 Dec 2026, 00:24:03 (IST|GMT\+5:30)$/);
    assert.equal(dayLabel(at), '31 Dec 2026');
    assert.equal(time(null), 'Never');
  } finally {
    usePreferences.setState({ times: 'utc' });
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('widget data is validated at the boundary and never widens its frame list', () => {
  const now = Date.now();
  const wire = {
    name: 'Legion',
    range: '24h',
    metrics: ['cpu', 'gpu', 'network'],
    anySite: false,
    origins: [
      'https://portfolio.example',
      'https://x.example; script-src *',
      7,
    ],
    current: { time: now, cpu: 41, memory: null, disk: null, rx: 3, tx: 'x' },
    history: {
      until: now,
      width: 3600000,
      slots: 24,
      items: [{ time: 'bad' }],
    },
    host: 'legion.local',
  };
  const snapshot = parseWidgetSnapshot(wire);
  assert.ok(snapshot);
  assert.deepEqual(snapshot.metrics, ['cpu', 'network']);
  assert.deepEqual(snapshot.origins, ['https://portfolio.example']);
  assert.equal(snapshot.current?.tx, null);
  assert.equal(snapshot.history.items.length, 0);
  assert.ok(!('host' in snapshot));
  for (const junk of [
    null,
    [],
    { ...wire, range: '90d' },
    { ...wire, history: null },
  ])
    assert.equal(parseWidgetSnapshot(junk), null);

  assert.equal(frameAncestors(snapshot), "'self' https://portfolio.example");
  assert.equal(frameAncestors({ anySite: true, origins: [] }), '*');
  assert.equal(
    frameAncestors({ anySite: false, origins: ['https://a.example b'] }),
    "'self'",
  );

  assert.equal(
    normalizeOrigin(' Portfolio.Example/about '),
    'https://portfolio.example',
  );
  assert.equal(
    normalizeOrigin('http://localhost:3000/'),
    'http://localhost:3000',
  );
  for (const bad of [
    'http://portfolio.example',
    'javascript:alert(1)',
    '',
    'ftp://a.example',
  ])
    assert.equal(normalizeOrigin(bad), null, bad);

  const code = embedCode(
    'https://pninefive.xyz',
    'a'.repeat(26),
    { name: 'My "PC" <b>', metrics: ['cpu', 'memory'], specs: false },
    'light',
  );
  assert.match(
    code,
    /^<iframe src="https:\/\/pninefive\.xyz\/widget\/a{26}\?theme=light" title="My PC b" /,
  );
});

test('the widget preview shows only chosen readings and leaves a stale reading blank', async () => {
  const { WidgetCard } = await importBundle<
    typeof import('../src/components/WidgetCard.tsx')
  >(`export { WidgetCard } from './src/components/WidgetCard.tsx';`, {
    external: true,
  });
  const now = Date.now();
  const sample = (time: number) =>
    fixtures.serverSample({ time, cpu: 55, memory: 100, memoryUsed: 25 });
  const settings = {
    name: 'Legion',
    metrics: ['memory' as const],
    range: '1h' as const,
    anySite: false,
    origins: [],
    enabled: true,
    specs: false,
  };
  const fresh = previewSnapshot(settings, [sample(now - 1000)], now);
  assert.equal(fresh.current?.memory, 25);
  assert.equal(fresh.current?.cpu, null);
  const stale = previewSnapshot(settings, [sample(now - 600000)], now);
  assert.equal(stale.current, null);
  const html = renderToStaticMarkup(
    createElement(WidgetCard, { snapshot: stale, linkOut: false }),
  );
  assert.match(html, /No recent report/);
  assert.match(html, />—</);
  assert.doesNotMatch(html, /CPU/);
});

test('demo widgets stay local, use public-style IDs and reject a stale edit', () => {
  const demo = createDemo();
  const listed = call<{ items: ServerWidget[] }>(
    demo,
    '/app/api/widgets',
  ).items;
  assert.equal(listed.length, 1);
  const serverId = listed[0]?.serverId ?? '';
  const created = call<ServerWidget>(demo, '/app/api/widgets', 'POST', {
    serverId,
    name: 'Legion',
    metrics: ['cpu'],
    range: '7d',
    anySite: true,
    origins: [],
    enabled: true,
  });
  assert.match(created.id, widgetId);
  assert.notEqual(created.id, listed[0]?.id);
  const first = created.version;
  const edited = call<ServerWidget>(
    demo,
    '/app/api/widgets/' + created.id,
    'PATCH',
    { ...created, version: first, enabled: false },
  );
  assert.equal(edited.enabled, false);
  assert.notEqual(edited.version, first);
  assert.throws(() =>
    call(demo, '/app/api/widgets/' + created.id, 'PATCH', {
      ...created,
      version: first,
    }),
  );
  call(demo, '/app/api/widgets/' + created.id, 'DELETE');
  assert.equal(
    call<{ items: ServerWidget[] }>(demo, '/app/api/widgets').items.length,
    1,
  );
  assert.throws(() =>
    call(demo, '/app/api/widgets', 'POST', {
      ...created,
      serverId: 'elsewhere',
    }),
  );
});

test('widget specs publish only OS, architecture, cores and totals, and only when chosen', async () => {
  const { WidgetCard } = await importBundle<
    typeof import('../src/components/WidgetCard.tsx')
  >(`export { WidgetCard } from './src/components/WidgetCard.tsx';`, {
    external: true,
  });
  const now = Date.now();
  const wire = {
    name: 'legion-prod',
    range: '24h',
    metrics: ['cpu'],
    anySite: true,
    origins: [],
    current: null,
    history: { until: now, width: 3600000, slots: 24, items: [] },
  };
  // Older responses carry no specs; an off widget sends null.
  assert.equal(parseWidgetSnapshot(wire)?.specs, null);
  assert.equal(parseWidgetSnapshot({ ...wire, specs: null })?.specs, null);
  const specs = parseWidgetSnapshot({
    ...wire,
    specs: {
      os: 'linux',
      arch: 'amd64',
      cores: 16,
      memory: 16797081600,
      disk: -1,
      kernel: '6.8.0-41-generic',
      uptime: 9999,
    },
  })?.specs;
  assert.deepEqual(specs, {
    os: 'linux',
    arch: 'amd64',
    cores: 16,
    memory: 16797081600,
    disk: null,
  });
  assert.ok(specs);
  assert.equal(specsLine(specs), 'Linux · amd64 · 16 cores · 17 GB RAM');
  assert.equal(
    specsLine({ os: null, arch: null, cores: 1, memory: null, disk: 1.2e12 }),
    '1 core · 1.2 TB disk',
  );
  assert.equal(widgetHeight(2, true) - widgetHeight(2, false), 26);

  const sample = fixtures.serverSample({
    time: now - 1000,
    os: 'linux',
    arch: 'arm64',
    cores: 8,
    memory: 8e9,
    disk: 5e11,
    kernel: '6.8.0-41-generic',
  });
  const settings = {
    name: 'Legion',
    metrics: ['cpu' as const],
    range: '1h' as const,
    anySite: false,
    origins: [],
    enabled: true,
    specs: true,
  };
  const shown = previewSnapshot(settings, [sample], now);
  assert.deepEqual(shown.specs, {
    os: 'linux',
    arch: 'arm64',
    cores: 8,
    memory: 8e9,
    disk: 5e11,
  });
  assert.equal(
    previewSnapshot({ ...settings, specs: false }, [sample], now).specs,
    null,
  );
  const html = renderToStaticMarkup(
    createElement(WidgetCard, { snapshot: shown, linkOut: false }),
  );
  assert.match(html, /Linux · arm64 · 8 cores · 8 GB RAM · 500 GB disk/);
  assert.doesNotMatch(html, /6\.8\.0/);
});

test('a demo widget save that omits specs keeps the current choice', () => {
  const demo = createDemo();
  const [first] = call<{ items: ServerWidget[] }>(
    demo,
    '/app/api/widgets',
  ).items;
  assert.ok(first);
  assert.equal(first.specs, false);
  const on = call<ServerWidget>(demo, '/app/api/widgets/' + first.id, 'PATCH', {
    ...first,
    specs: true,
  });
  assert.equal(on.specs, true);
  const { specs: _omitted, ...older } = on;
  const kept = call<ServerWidget>(
    demo,
    '/app/api/widgets/' + first.id,
    'PATCH',
    older,
  );
  assert.equal(kept.specs, true);
});
