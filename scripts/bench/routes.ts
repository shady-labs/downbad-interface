// Disposable local route benchmark. Build first; pass --smoke for a short run or --matrix for all histories.
// Covers every route #50 names. Load-only routes (no input) report paint, requests and bytes, and cold
// loads add JS sizes: gzip of what was requested, the raw size, and the bytes V8 actually executed.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { gzipSync } from 'node:zlib';
import express from 'express';
import { createSite } from '../../src/server/site.ts';
import type {
  AdminOverview,
  Monitor,
  RadarItem,
  StatusSnapshot,
} from '../../src/shared/contracts.ts';
import { slots } from '../../src/landing/radar/radarHistory.ts';

const histories = ['empty', 'sparse', 'stale', 'full'] as const;
type History = (typeof histories)[number];

function fixtures(history: History) {
  const until = Date.now();
  const checked = until - (history === 'stale' ? 3600000 : 5000);
  const freshness = history === 'stale' ? 'stale' : 'fresh';
  const keep = (index: number) =>
    history !== 'empty' && (history !== 'sparse' || index % 4 === 0);
  const services = Array.from({ length: 10 }, (_, index) => {
    const id = 'fixture-' + index;
    const recentChecks = Array.from({ length: 24 }, (_, i) => ({
      time: checked - (23 - i) * 60000,
      state: 'operational',
      latency: 20 + index + i,
    })).filter((_, i) => keep(23 - i));
    const windows = [1, 7, 30, 90].map((days) => {
      const buckets = Array.from({ length: slots(days) }, (_, slot) => ({
        slot,
        total: 5,
        passing: 5,
        latency: 30 + index + slot,
        state: 'operational' as const,
        degraded: false,
      })).filter((b) => keep(b.slot));
      return {
        days,
        until,
        since: until - days * 86400000,
        total: buckets.length * 5,
        passing: buckets.length * 5,
        buckets,
      };
    });
    return {
      id,
      name: 'Synthetic ' + index,
      state: recentChecks.length ? 'operational' : 'pending',
      checkedAt: recentChecks.length ? checked : undefined,
      freshness,
      recentChecks,
      windows,
    };
  });
  const status: StatusSnapshot = {
    title: 'Lab',
    theme: 'light',
    updatedAt: new Date(until).toISOString(),
    incidents: [],
    components: services.map(
      ({ id, name, state, checkedAt, freshness, windows }) => ({
        id,
        name,
        state,
        checkedAt,
        freshness,
        windows,
        source: 'monitor',
      }),
    ),
  };
  const radar: RadarItem[] = services.map(
    ({ id, name, state, checkedAt, recentChecks, windows }) => ({
      name,
      slug: id,
      state,
      period: 60,
      checked: checkedAt ?? null,
      samples: recentChecks,
      windows: windows.filter((w) => w.total),
      incidents: [],
    }),
  );
  const monitors: Monitor[] = services.map(
    ({ id, name, state, checkedAt, freshness, recentChecks }) => ({
      id,
      name,
      type: 'http',
      target: 'https://' + id + '.invalid',
      status: state,
      intervalSeconds: 60,
      failureThreshold: 2,
      paused: false,
      published: false,
      checkedAt,
      freshness,
      recentChecks,
    }),
  );
  return {
    status,
    radar: { serverTime: until, items: radar },
    monitors: { items: monitors },
  };
}

const playwright: string = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwright);
type Case = { path: string; ready: string; input: string | null };
const cases: Case[] = [
  { path: '/', ready: 'main h1', input: null },
  { path: '/docs', ready: 'main h1', input: null },
  { path: '/demo#monitors', ready: '#new-monitor', input: null },
  { path: '/admin', ready: 'main', input: null },
  {
    path: '/radar',
    ready: '.radar-chart',
    input: '.time-picker button:nth-child(2)',
  },
  {
    path: '/status/lab',
    ready: '.component .history',
    input: '.time-picker button:first-child',
  },
  { path: '/app#monitors', ready: '#open-fixture-0', input: '#new-monitor' },
];
const account = { slug: 'lab', name: 'Lab' };
let seed = fixtures('full');
const api = express()
  .get('/v1/radar', (_req, res) => res.json(seed.radar))
  .get(['/status/lab', '/status/lab/data'], (_req, res) =>
    res.json(seed.status),
  )
  .get('/app/auth/session', (_req, res) =>
    res.json({
      user: { name: 'Lab' },
      workspace: account,
      workspaces: [account],
    }),
  )
  .get('/app/api/monitors', (_req, res) => res.json(seed.monitors))
  .get('/app/api/developers/activity', (_req, res) =>
    res.json({ plans: [], items: [] }),
  )
  .get('/app/api/workspace', (_req, res) => res.json({ monitorLimit: 50 }))
  // God Mode renders its page shell once the upstream accepts /admin.
  .get('/admin', (_req, res) => res.json({}))
  .get('/admin/overview', (_req, res) => {
    const overview: AdminOverview = {
      handle: 'lab',
      now: Date.now(),
      until: Date.now() + 3600000,
      worker: true,
      canManageAdmins: false,
      settings: { heartbeat: Date.now(), capacity: 100 },
      workspaces: [],
      users: [],
      servers: [],
      monitors: [],
      deliveries: [],
      audit: [],
    };
    res.json(overview);
  })
  .get(['/app/api/servers', '/app/api/links'], (_req, res) =>
    res.json({ items: [] }),
  );

async function listen(app: express.Express) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address === 'object');
  return { origin: 'http://127.0.0.1:' + address.port, server };
}

type Metrics = {
  lcp: number;
  cls: number;
  longTasks: number;
  taskMs: number;
  inputMs: number;
};
declare global {
  interface Window {
    lab: Metrics;
  }
}
function observe() {
  const data = (window.lab = {
    lcp: 0,
    cls: 0,
    longTasks: 0,
    taskMs: 0,
    inputMs: 0,
  });
  let start = 0,
    last = 0,
    score = 0;
  for (const type of ['longtask', 'largest-contentful-paint', 'layout-shift']) {
    new PerformanceObserver((entries) => {
      for (const entry of entries.getEntries()) {
        if (type === 'longtask') {
          data.longTasks++;
          data.taskMs += entry.duration;
        }
        if (type === 'largest-contentful-paint')
          data.lcp = Math.round(entry.startTime);
        if (type === 'layout-shift') {
          const shift = entry as PerformanceEntry & {
            hadRecentInput: boolean;
            value: number;
          };
          if (shift.hadRecentInput) continue;
          if (shift.startTime - last > 1000 || shift.startTime - start > 5000) {
            score = 0;
            start = shift.startTime;
          }
          last = shift.startTime;
          score += shift.value;
          data.cls = Math.max(data.cls, score);
        }
      }
    }).observe({ type, buffered: true });
  }
  addEventListener(
    'click',
    (e) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          data.inputMs = Math.round(performance.now() - e.timeStamp);
        }),
      ),
    { capture: true, once: true },
  );
}

function snapshot() {
  const resources = performance.getEntriesByType(
    'resource',
  ) as PerformanceResourceTiming[];
  const assets = resources.filter((r) =>
    new URL(r.name).pathname.startsWith('/assets/'),
  );
  return {
    ...window.lab,
    cls: +window.lab.cls.toFixed(4),
    fcp: Math.round(
      performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
    ),
    requests: resources.length + 1,
    assets: assets.length,
    transfers: assets.filter((a) => a.transferSize > 0).length,
    bytes: assets.reduce((n, a) => n + a.transferSize, 0),
    scripts: assets
      .map((a) => new URL(a.name).pathname)
      .filter((path) => path.endsWith('.js')),
  };
}

type Coverage = {
  result: {
    url: string;
    functions: {
      ranges: { startOffset: number; endOffset: number; count: number }[];
    }[];
  }[];
};
// Requested JS: gzip and raw size from the build, executed bytes from V8 block coverage.
function javascript(scripts: string[], coverage: Coverage) {
  let gzip = 0,
    raw = 0,
    executed = 0;
  for (const path of new Set(scripts)) {
    const source = readFileSync('public' + path);
    gzip += gzipSync(source).length;
    raw += source.length;
    const used = new Uint8Array(source.length);
    for (const script of coverage.result)
      if (URL.canParse(script.url) && new URL(script.url).pathname === path)
        // Nested ranges follow their parent, so later ranges override.
        for (const fn of script.functions)
          for (const range of fn.ranges)
            used.fill(
              range.count > 0 ? 1 : 0,
              range.startOffset,
              range.endOffset,
            );
    executed += used.reduce((n, byte) => n + byte, 0);
  }
  return { jsGzip: gzip, jsRaw: raw, jsExecuted: executed };
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});
const backend = await listen(api);
const web = await listen(createSite(backend.origin, undefined, ''));
const errors: string[] = [];

async function run(
  route: Case,
  history: History,
  cpu: number,
  width: number,
  session: number,
) {
  seed = fixtures(history);
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    locale: 'en-US',
    timeZoneId: 'UTC',
    hasTouch: width < 600,
  });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (err: Error) => errors.push(err.message));
  page.on('response', (response: { status(): number; url(): string }) => {
    const u = new URL(response.url());
    if (u.origin !== web.origin || response.status() >= 400)
      errors.push(response.status() + ' ' + u.pathname);
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.addInitScript(observe);
  try {
    for (const cache of ['cold', 'warm']) {
      // The workspace uses hash navigation. Reset its document while retaining the HTTP cache.
      if (cache === 'warm') await page.goto('about:blank');
      if (cache === 'cold') {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.startPreciseCoverage', {
          callCount: false,
          detailed: true,
        });
      }
      await page.goto(web.origin + route.path);
      await page.locator(route.ready).first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(150);
      const { scripts, ...metrics } = await page.evaluate(snapshot);
      assert(
        metrics.fcp && metrics.lcp && metrics.assets,
        route.path + ' missing paint or assets',
      );
      const js =
        cache === 'cold'
          ? javascript(scripts, await cdp.send('Profiler.takePreciseCoverage'))
          : null;
      if (cache === 'cold') await cdp.send('Profiler.stopPreciseCoverage');
      const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
      if (!route.input) {
        assert.deepEqual(errors, []);
        if (session)
          console.log(
            JSON.stringify({
              path: route.path,
              history,
              width,
              cpu,
              session,
              cache,
              ...metrics,
              ...js,
              heap,
              inputMs: null,
            }),
          );
        continue;
      }
      const input = page.locator(route.input).first();
      if (width < 600) await input.tap();
      else await input.click();
      // waitForFunction evaluates a string, which the site's CSP forbids. Poll instead.
      for (let i = 0; i < 100; i++) {
        if (await page.evaluate(() => window.lab.inputMs > 0)) break;
        await page.waitForTimeout(20);
      }
      if (route.input === '#new-monitor')
        // A glob with '?' never matched this hash; compare the hash itself.
        await page.waitForURL((url: URL) => url.hash === '#monitors?new=1');
      else
        await page
          .locator(route.input + '[aria-pressed=true]')
          .first()
          .waitFor();
      const inputMs = await page.evaluate(() => window.lab.inputMs);
      assert.deepEqual(errors, []);
      if (session)
        console.log(
          JSON.stringify({
            path: route.path,
            history,
            width,
            cpu,
            session,
            cache,
            ...metrics,
            ...js,
            heap,
            inputMs,
          }),
        );
    }
  } finally {
    await page.context().close();
  }
}

try {
  console.error(process.version, browser.version(), cpus()[0]?.model);
  const smoke = process.argv.includes('--smoke');
  for (const route of cases) {
    if (!smoke) await run(route, 'full', 1, 1440, 0);
    for (const history of histories) {
      const timed =
        !smoke && (history === 'full' || process.argv.includes('--matrix'));
      for (const width of timed ? [1440, 390] : [1440]) {
        for (let session = 1; session <= (timed ? 3 : 1); session++) {
          for (const cpu of timed ? [1, 4] : [1])
            await run(route, history, cpu, width, session);
        }
      }
    }
  }
} finally {
  await browser.close();
  web.server.close();
  backend.server.close();
}
