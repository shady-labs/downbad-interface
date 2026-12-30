// Optional lab run on Node 24 and Chrome, from a disposable checkout:
// npm ci --ignore-scripts && npm run build
// npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1
// node scripts/bench/radar.ts [--poll] [--session]
// --session runs a minute of polling on Home, /radar and a detail page against a
// fixture API with 50–600 ms of jitter, realistic latencies and missing buckets.
// No production API, credentials or external monitor requests. Compare builds on
// the same machine. The second frame is a rendering proxy, not a field INP score.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { cpus } from 'node:os';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { createSite } from '../../src/server/site.ts';
import type { RadarItem } from '../../src/shared/contracts.ts';
import { slots } from '../../src/landing/radar/radarHistory.ts';

const playwright: string = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwright);
const until = Date.UTC(2026, 10, 1, 7);
const items: RadarItem[] = Array.from({ length: 10 }, (_, i) => ({
  name: 'Synthetic ' + i,
  slug: 'synthetic-' + i,
  state: 'operational',
  period: 60,
  checked: until,
  incidents: [],
  samples: Array.from({ length: 24 }, (_, slot) => ({
    time: until - 60000 * (23 - slot),
    state: 'operational',
    latency: slot + 13 + i,
  })),
  windows: [1, 7, 30, 90].map((days) => ({
    days,
    since: until - days * 86400000,
    until,
    total: slots(days) * 5,
    passing: slots(days) * 5,
    buckets: Array.from({ length: slots(days) }, (_, slot) => ({
      slot,
      state: 'operational' as const,
      total: 5,
      passing: 5,
      latency: slot + 13 + i,
    })),
  })),
}));

type Timing = { elapsed: number; longTasks: number };
async function measure({
  count,
  cycles,
}: {
  count: number;
  cycles: number;
}): Promise<Timing[]> {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const tasks: PerformanceEntry[] = [];
  const observer = new PerformanceObserver((list) =>
    tasks.push(...list.getEntries()),
  );
  observer.observe({ entryTypes: ['longtask'] });
  const times: Timing[] = [];
  for (let i = 0; i < cycles; i++) {
    document.querySelector<HTMLButtonElement>('.time-picker button')!.click();
    await frame();
    await frame();
    if (document.querySelectorAll('.radar-chart svg g').length !== 24 * count)
      throw Error('Live chart missing');
    const select = document.querySelector<HTMLSelectElement>(
      'select[aria-label="More timeframes"]',
    )!;
    const start = performance.now();
    select.value = '90';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await frame();
    await frame();
    const end = performance.now();
    if (document.querySelectorAll('.radar-chart svg g').length !== 90 * count)
      throw Error('90d chart missing');
    await new Promise((resolve) => setTimeout(resolve, 50));
    times.push({
      elapsed: Math.round(end - start),
      longTasks: tasks.filter(
        (e) => e.startTime >= start - 1 && e.startTime < end,
      ).length,
    });
  }
  observer.disconnect();
  return times;
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});
const server = createSite('http://127.0.0.1:1', undefined, '').listen(
  0,
  '127.0.0.1',
);

// Use real timers. Only the local fixture and visibility events are simulated.
async function poll(url: string) {
  const page = await browser.newPage({ locale: 'en-US' });
  const requests: number[] = [];
  const changed = structuredClone(items);
  changed[0]!.windows!.at(-1)!.buckets!.at(-1)!.latency = 117;
  await page.route(
    '**/v1/radar',
    (route: {
      fulfill(options: { status?: number; json: unknown }): Promise<void>;
    }) => {
      const n = requests.push(performance.now());
      return n === 2
        ? route.fulfill({ status: 503, json: {} })
        : route.fulfill({
            json: {
              items: n === 1 ? items : changed,
              serverTime: until,
            },
          });
    },
  );
  await page.goto(url + '/radar?range=90d');
  const chart = page.locator('.radar-chart').first();
  await chart.press('End');
  const reading = () => chart.getAttribute('aria-valuetext');
  const original = await reading();
  assert.match(original, /Avg latency 102 ms/);
  const hide = (hidden: boolean) =>
    page.evaluate((hidden: boolean) => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        value: hidden,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.waitForTimeout(11000);
  assert.equal(requests.length, 1, 'unexpected background poll');
  const resumed = performance.now();
  await hide(false);
  const alert = page.getByRole('alert');
  await alert.waitFor({ timeout: 5000 });
  assert.equal(await reading(), original, 'failed refresh lost the snapshot');
  // After a failure the next poll waits twice the interval (useResource backoff).
  await alert.waitFor({ state: 'hidden', timeout: 25000 });
  assert.match(await reading(), /Avg latency 117 ms/);
  assert(
    await chart.evaluate((el: Element) => document.activeElement === el),
    'refresh stole focus',
  );
  assert.equal(requests.length, 3);
  console.log('Polling', {
    requests: requests.length,
    resumeMs: Math.round(requests[1]! - resumed),
    retryMs: Math.round(requests[2]! - requests[1]!),
  });
  await page.close();
}
// A seeded generator keeps the realistic fixture identical across builds.
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const jitter = (base: number) =>
  Math.round(base * (0.5 + random() * 1.5) + random() * 40);
function realistic(now: number): RadarItem[] {
  return items.map((item) => ({
    ...item,
    checked: now - 5000,
    samples: (item.samples ?? []).map((s, slot) => ({
      ...s,
      time: now - 60000 * (23 - slot),
      latency: jitter(s.latency ?? 20),
    })),
    windows: (item.windows ?? []).map((w) => ({
      ...w,
      until: now,
      since: now - w.days * 86400000,
      buckets: (w.buckets ?? [])
        .filter(() => random() > 0.1)
        .map((b) => ({ ...b, latency: jitter(b.latency ?? 20) })),
    })),
  }));
}

async function sessions() {
  const bodies: string[] = [];
  let old = false;
  const api = createServer((req, res) => {
    if (!req.url?.startsWith('/v1/radar')) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const now = Date.now();
    // An older API sent windows without buckets and no region or due time.
    const feed = old
      ? items.map(({ windows, region, nextDue, measuredPath, ...item }) => ({
          ...item,
          checked: now - 5000,
          windows: (windows ?? []).map(({ buckets, until, ...w }) => w),
        }))
      : realistic(now);
    const body = JSON.stringify({ items: feed, serverTime: now });
    bodies.push(body);
    setTimeout(
      () => {
        res.setHeader('content-type', 'application/json');
        res.end(body);
      },
      50 + random() * 550,
    );
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  const apiAddress = api.address();
  assert.ok(apiAddress && typeof apiAddress !== 'string');
  const site = createSite(
    'http://127.0.0.1:' + apiAddress.port,
    undefined,
    '',
  ).listen(0, '127.0.0.1');
  await once(site, 'listening');
  const address = site.address();
  assert.ok(address && typeof address !== 'string');
  const origin = 'http://127.0.0.1:' + address.port;
  try {
    for (const path of ['/', '/radar', '/radar/synthetic-0']) {
      const page = await browser.newPage({ locale: 'en-US' });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Performance.enable');
      const script = async () =>
        (await cdp.send('Performance.getMetrics')).metrics.find(
          (m: { name: string }) => m.name === 'ScriptDuration',
        ).value;
      bodies.length = 0;
      await page.goto(origin + path);
      // Home charts only the gateway monitor, absent here; wait for the feed.
      while (!bodies.length) await page.waitForTimeout(50);
      await page.waitForTimeout(3000);
      const [start, first] = [await script(), bodies.length];
      await page.waitForTimeout(60000);
      const polls = bodies.length - first;
      const sent = bodies.slice(first);
      const raw = sent.reduce((n, b) => n + b.length, 0);
      console.log('Session', {
        path,
        pollsPerMinute: polls,
        rawKB: Math.round(raw / 1024),
        gzipKB: Math.round(
          sent.reduce((n, b) => n + gzipSync(b).length, 0) / 1024,
        ),
        brotliKB: Math.round(
          sent.reduce((n, b) => n + brotliCompressSync(b).length, 0) / 1024,
        ),
        scriptMsPerMinute: Math.round(((await script()) - start) * 1000),
      });
      if (path === '/radar') {
        // Switch ranges rapidly while a poll is in flight: the last choice wins.
        const pending = bodies.length;
        while (bodies.length === pending) await page.waitForTimeout(20);
        await page.evaluate(() => {
          const select = document.querySelector<HTMLSelectElement>(
            'select[aria-label="More timeframes"]',
          )!;
          const button = (label: string) =>
            [
              ...document.querySelectorAll<HTMLButtonElement>(
                '.time-picker button',
              ),
            ]
              .find((b) => b.textContent === label)!
              .click();
          select.value = '90';
          select.dispatchEvent(new Event('change', { bubbles: true }));
          button('24h');
          select.value = '30';
          select.dispatchEvent(new Event('change', { bubbles: true }));
          button('7d');
        });
        await page.waitForTimeout(1500);
        assert.equal(
          await page
            .locator('.time-picker button[aria-pressed=true]')
            .textContent(),
          '7d',
        );
        assert.match(page.url(), /[?&]range=7d$/);
        console.log('Rapid switching kept 7d through a poll');
      }
      await page.close();
    }
    old = true;
    const page = await browser.newPage();
    await page.goto(origin + '/radar');
    await page.locator('.radar-chart').first().waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
    console.log('Older payload renders without an error');
    await page.close();
  } finally {
    site.close();
    api.close();
  }
}

async function session(
  url: string,
  rate: number,
  mobile: boolean,
): Promise<Timing[]> {
  const page = await browser.newPage({
    locale: mobile ? 'fr-FR' : 'en-US',
    timeZoneId: mobile ? 'Europe/Paris' : 'America/New_York',
    hasTouch: mobile,
    viewport: { width: mobile ? 390 : 1440, height: 900 },
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  type Route = { fulfill(options: { json: unknown }): Promise<void> };
  await page.route('**/v1/radar', (route: Route) =>
    route.fulfill({ json: { items, serverTime: until } }),
  );
  await page.addInitScript(
    (light: boolean) =>
      localStorage.setItem('overline.theme', light ? 'light' : 'graphite'),
    mobile,
  );
  await page.goto(url + '/radar');
  const chart = page.locator('.radar-chart').first();
  await chart.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const times = await page.evaluate(measure, {
    count: items.length,
    cycles: mobile ? 1 : 4,
  });
  await chart.scrollIntoViewIfNeeded();
  const tip = page.locator('.reading-tip');
  for (const [key, index] of [
    ['Home', 1],
    ['End', 90],
  ] as const) {
    if (mobile)
      await chart.tap({
        position: {
          x: index === 1 ? 1 : (await chart.boundingBox()).width - 1,
          y: 5,
        },
      });
    else await chart.press(key);
    await tip.waitFor();
    assert.equal(await chart.getAttribute('aria-valuenow'), String(index));
    const expected = await page.evaluate(
      ({ until, index }: { until: number; index: number }) => {
        const format = (t: number) =>
          new Date(t).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        const start = until - (91 - index) * 86400000;
        return format(start) + ' – ' + format(start + 86400000);
      },
      { until, index },
    );
    assert.equal(await tip.locator('strong').textContent(), expected);
    assert.ok((await chart.getAttribute('aria-valuetext')).includes(expected));
    const box = await tip.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width);
  }
  await chart.press('Escape');
  await tip.waitFor({ state: 'hidden' });
  await page.close();
  return times;
}

try {
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:' + address.port;
  console.log({
    chrome: browser.version(),
    node: process.version,
    cpu: cpus()[0]?.model,
    platform: process.platform,
  });
  for (const rate of [4, 1]) {
    const times: Timing[] = [];
    for (let i = 0; i < 3; i++)
      times.push(...(await session(url, rate, false)));
    const sorted = times.map((t) => t.elapsed).sort((a, b) => a - b);
    const medianMs = (sorted[5]! + sorted[6]!) / 2;
    console.log({
      rate,
      times,
      medianMs,
      longTasks: times.reduce((sum, t) => sum + t.longTasks, 0),
    });
    if (rate === 4 && medianMs >= 60)
      console.warn('Budget review radar 90d median', medianMs, 'ms (60 ms)');
  }
  console.log('Light touch smoke', await session(url, 1, true));
  if (process.argv.includes('--poll')) await poll(url);
  if (process.argv.includes('--session')) await sessions();
} finally {
  await browser.close();
  server.close();
}
