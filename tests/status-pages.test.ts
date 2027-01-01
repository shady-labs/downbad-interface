// Public status pages, the radar and server-rendered loading states.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { appHtml, homeHtml, statusHtml } from '#render';
import type {
  Incident,
  IncidentUpdate,
  RadarBucket,
  Service,
  StatusSnapshot,
} from '../src/shared/contracts.ts';
import { affectedService } from '../src/shared/statusSummary.ts';
import {
  historyPoints,
  percent,
  validBuckets,
} from '../src/landing/radar/radarHistory.ts';
import { stateOf, timing } from '../src/landing/radar/radarTime.ts';
import { fixtures, built } from './helpers.ts';

const service = (fields: Partial<Service>) =>
  fixtures.service({ id: 'fixture', ...fields });
const { incident } = fixtures;
const without = (html: string) => html.replaceAll('<!-- -->', '');

// ── Status page renderer ──────────────────────────────────────────────────────

const dashboard = service({
  id: 'one',
  name: 'Dashboard',
  source: 'manual',
  state: 'maintenance',
});
const page: StatusSnapshot = {
  title: 'Public',
  theme: 'graphite',
  updatedAt: new Date().toISOString(),
  components: [dashboard],
  incidents: [
    incident({
      state: 'monitoring',
      componentId: 'one',
      title: '<script>',
      updates: [],
    }),
  ],
};

test('public renderer escapes titles and displays history only for monitored services', () => {
  const manual = statusHtml(page, 'pilot');
  assert.match(manual, /Affected service · Dashboard/);
  assert.match(manual, /Maintenance in progress/);
  assert.match(manual, /&lt;script&gt;/);
  assert.doesNotMatch(manual, /data-info=/);
  const day = Math.floor(Date.now() / 86400000);
  const chart = statusHtml(
    {
      ...page,
      theme: 'light',
      components: [
        service({
          name: 'API',
          state: 'down',
          daily: { [day]: 98 },
          uptime: 98,
        }),
      ],
    },
    'pilot',
  );
  assert.match(chart, /aria-valuemax="90"/);
  assert.match(chart, /role="slider"/);
  assert.match(chart, /UTC, Uptime [0-9.]+%/);
  assert.match(chart, /viewBox="0 0 720 50"/);
  assert.equal(chart.match(/class="block-lit"/g)?.length, 1);
  assert.match(chart, /data-tone="degraded"/);
  const mixed = statusHtml(
    {
      ...page,
      components: [
        service({
          name: 'API',
          state: 'down',
          daily: { [day - 2]: 100, [day - 1]: 90, [day]: 0 },
        }),
      ],
    },
    'pilot',
  );
  assert.match(
    mixed,
    /data-tone="healthy".*data-tone="degraded".*class="is-latest" data-tone="down"/s,
  );
  assert.match(chart, /Service disruption/);
  assert.match(chart, /data-theme="light"/);
});

test('status prioritizes open notices and links to collapsed resolved timelines', () => {
  const early: IncidentUpdate = {
    time: 1000,
    state: 'investigating',
    message: 'First message',
  };
  const later: IncidentUpdate = {
    time: 2000,
    state: 'identified',
    message: 'Latest message',
  };
  const html = without(
    statusHtml(
      {
        ...page,
        incidents: [
          incident({
            id: 'old',
            title: 'Earlier outage',
            state: 'resolved',
            updates: [early],
          }),
          incident({
            id: 'current',
            title: 'Current outage',
            state: 'identified',
            impact: 'major',
            updates: [early, later],
          }),
        ],
      },
      'pilot',
    ),
  );
  assert.match(html, /Service disruption/);
  assert.match(html, /1 active incident/);
  assert.match(html, /href="#incident-current"/);
  assert.match(
    html,
    /Active incidents.*Latest message.*First message.*Services.*Incident history.*id="incident-old".*<details>/s,
  );
  assert.equal(
    html.slice(html.indexOf('<main')).split('Current outage').length,
    2,
  );
});

test('status separates page-wide notices from individual component outages and clears after resolution', () => {
  const notice = incident({
    id: 'new',
    state: 'investigating',
    impact: 'minor',
    title: 'Deliveries delayed',
    updates: [],
  });
  const render = (state: string, incidents: Incident[]) =>
    statusHtml(
      { ...page, components: [{ ...dashboard, state }], incidents },
      'pilot',
    );
  const healthy = render('operational', [notice]);
  assert.match(healthy, /Page-wide incident · Deliveries delayed · minor/);
  assert.doesNotMatch(healthy, /Some services are degraded/);
  assert.match(render('degraded', [notice]), /Some services are degraded/);
  assert.match(
    render('operational', [
      notice,
      { ...notice, id: 'other', impact: 'major', componentId: 'one' },
    ]),
    /Service disruption/,
  );
  assert.match(
    render('operational', [{ ...notice, state: 'resolved' }]),
    /All services operational/,
  );
});

test('public uptime identifies empty, single and sparse observation windows', () => {
  const until = Date.now(),
    since = until - 7 * 3600000;
  const render = (total: number, passing: number) =>
    without(
      statusHtml(
        {
          ...page,
          incidents: [],
          components: [
            service({
              name: 'API',
              state: 'operational',
              windows: [
                {
                  since,
                  observed: until,
                  until,
                  days: 90,
                  total,
                  passing,
                  buckets: total
                    ? [{ slot: 89, total, passing, degraded: false }]
                    : [],
                },
              ],
            }),
          ],
        },
        'pilot',
      ),
    );
  assert.match(render(0, 0), /No check history/);
  assert.match(render(1, 1), /1 of 1 check passed · Single reading/);
  assert.match(render(10, 9), /9 of 10 checks passed · 7h history span/);
});

test('paused checks prevent an all-clear and empty pages stay neutral', () => {
  const render = (components: Service[]) =>
    statusHtml({ ...page, incidents: [], components }, 'pilot');
  assert.match(render([]), /Service status unavailable/);
  assert.match(
    render([
      service({ name: 'A', state: 'operational' }),
      service({ name: 'B', state: 'paused' }),
    ]),
    /Some checks are paused/,
  );
  assert.match(
    render([service({ name: 'A', state: 'operational' })]),
    /All services operational/,
  );
});

test('public status keeps the 90-day default, supports shorter ranges and escapes hydration content', () => {
  const html = statusHtml(
    {
      ...page,
      title: '<script>sample</script>',
      components: [
        service({
          id: 'one',
          name: 'API',
          state: 'operational',
          windows: [
            {
              days: 90,
              until: 1800000000000,
              total: 4,
              passing: 3,
              buckets: [{ slot: 89, total: 4, passing: 3, degraded: false }],
            },
          ],
        }),
      ],
    },
    'pilot',
  );
  assert.match(html, /aria-pressed="true">90d/);
  for (const range of ['24h', '7d', '30d'])
    assert.ok(html.includes('>' + range + '</button>'));
  assert.match(html, /75.00%/);
  assert.doesNotMatch(html, /<script>sample/);
  assert.match(
    html,
    /type="module" src="\/assets\/status-history-[A-Z0-9]{8}\.js"/,
  );
});

test('public freshness is independent from a newly rendered page and manual state', () => {
  const render = (fields: Partial<Service>) =>
    statusHtml(
      {
        theme: 'light',
        title: 'Orbit',
        updatedAt: new Date(200000).toISOString(),
        incidents: [],
        components: [
          {
            id: 'app',
            name: 'Test',
            state: 'operational',
            checkedAt: 1000,
            intervalSeconds: 60,
            ...fields,
          },
        ],
      },
      'pilot',
    );
  assert.match(render({}), /Some checks are overdue/);
  assert.match(render({ source: 'manual' }), /All services operational/);
  assert.match(render({ state: 'down' }), /Service disruption/);
  assert.match(render({ checkedAt: 200000 }), /All services operational/);
});

// ── Incidents on the public page ──────────────────────────────────────────────

const orbit: StatusSnapshot = {
  theme: 'light',
  title: 'Orbit',
  updatedAt: new Date(1800000000000).toISOString(),
  components: [],
  incidents: [],
};
const payments = incident({
  id: 'issue',
  title: 'Payments failing',
  state: 'identified',
  impact: 'major',
  updates: [],
});
const gateway = service({
  id: 'gateway',
  name: 'Gateway',
  state: 'operational',
});
function renderOrbit(components: Service[], incidents: Incident[]) {
  const main = statusHtml({ ...orbit, components, incidents }, 'orbit').split(
    '<main>',
  )[1];
  assert.ok(main);
  return without(main);
}

test('public incidents explain affected manual and monitored rows without a conflicting count', () => {
  for (const source of ['manual', 'monitor']) {
    const html = renderOrbit(
      [{ ...gateway, source }],
      [{ ...payments, componentId: 'gateway' }],
    );
    assert.match(html, /Service disruption/);
    assert.match(html, /Reported incident · Payments failing/);
    assert.match(
      html,
      source === 'manual' ? /last manual status/ : /measured check result/,
    );
    assert.doesNotMatch(html, /1 of 1 operational/);
  }
  assert.match(renderOrbit([gateway], [payments]), /Page-wide incident/);
  assert.equal(affectedService(incident({ monitor: 'gateway' })), 'gateway');
  assert.equal(affectedService(incident({ component: 'gateway' })), 'gateway');
  assert.match(
    renderOrbit([gateway], [{ ...payments, state: 'resolved' }]),
    /1 of 1 operational/,
  );
});

test('a few failed checks colour an interval as attention, most as down', () => {
  const windows = [
    {
      days: 90,
      until: 1800000000000,
      total: 2900,
      passing: 2437,
      buckets: [
        { slot: 88, total: 1440, passing: 1436, degraded: false },
        { slot: 89, total: 1440, passing: 1000, degraded: false },
      ],
    },
  ];
  const html = renderOrbit([{ ...gateway, source: 'monitor', windows }], []);
  assert.match(html, /translate\(704 0\)" data-tone="degraded"/);
  assert.match(html, /translate\(712 0\)" class="is-latest" data-tone="down"/);
});

test('a successful but slow public interval names the degradation reason', () => {
  const windows = [
    {
      days: 90,
      until: 1800000000000,
      total: 3,
      passing: 3,
      buckets: [{ slot: 89, total: 3, passing: 3, degraded: true }],
    },
  ];
  const html = renderOrbit([{ ...gateway, source: 'monitor', windows }], []);
  assert.match(
    html,
    /Uptime 100%, Checks 3, Failed 0, Performance Slow responses detected/,
  );
  assert.match(html, /data-tone="degraded"/);
});

// ── Radar history and countdown ───────────────────────────────────────────────

const until = 1800000000000;
const check = { state: 'operational', time: until, latency: 100 };
const bin: Omit<RadarBucket, 'slot'> = {
  total: 4,
  passing: 3,
  state: 'down',
  latency: 210,
};
const { radar } = fixtures;

test('live keeps individual readings and aligns them on the right', () => {
  const data = historyPoints(radar({ samples: [check] }), 0);
  assert.equal(data.length, 24);
  assert.equal(data[22]?.value, undefined);
  assert.equal(data[23]?.value?.latency, 100);
  assert.equal(data[23]?.value?.total, 1);
});

test('rolling ranges preserve slot boundaries, sparse data and outage counts', () => {
  const ranges: [days: number, count: number, hours: number][] = [
    [1, 24, 1],
    [7, 28, 6],
    [30, 30, 24],
    [90, 90, 24],
  ];
  for (const [days, count, hours] of ranges) {
    const buckets: RadarBucket[] = [
      { ...bin, slot: 0 },
      { ...bin, slot: count - 1, latency: null },
    ];
    assert.ok(validBuckets(days, until, buckets));
    const data = historyPoints(
      radar({
        samples: [check],
        windows: [fixtures.radarWindow({ days, until, buckets })],
      }),
      days,
    );
    assert.equal(data.length, count);
    assert.equal(data[0]?.start, until - days * 86400000);
    assert.equal(data[0]?.value?.latency, 210);
    assert.equal(data[1]?.value, undefined);
    assert.equal(data.at(-1)?.start, until - hours * 3600000);
    assert.equal(data.at(-1)?.end, until);
    assert.equal(data.at(-1)?.value?.latency, null);
    assert.equal(data.at(-1)?.value?.state, 'down');
    assert.equal(percent(bin.passing, bin.total), '75.00%');
    assert.equal(validBuckets(days, until, [{ ...bin, slot: count }]), false);
  }
});

test('missing history cannot fall back to live samples', () => {
  assert.ok(
    historyPoints(radar({ samples: [check], windows: null }), 90).every(
      (p) => !p.value,
    ),
  );
});

const sample = radar({
  checked: 100000,
  nextDue: 153000,
  state: 'operational',
  period: 60,
});

test('countdown tracks the schedule and never invents a completed check', () => {
  assert.equal(timing(sample, 105000), 'Checked 5s ago · Due in 48s');
  assert.match(timing(sample, 153000), /Awaiting result/);
  assert.equal(
    timing({ ...sample, checked: null }, 105000),
    'Awaiting first check',
  );
  assert.match(timing({ ...sample, nextDue: undefined }, 105000), /Due in 55s/);
  assert.match(timing(sample, 99500), /Checked 0s ago/);
});

test('a frozen snapshot ages into a delayed state even when requests fail', () => {
  assert.equal(stateOf(sample, 150000), 'operational');
  assert.equal(stateOf(sample, 281000), 'stale');
  assert.match(timing(sample, 281000), /Delayed/);
  assert.equal(stateOf({ ...sample, checked: null }, 281000), 'pending');
});

// ── Loading states ────────────────────────────────────────────────────────────

test('startup and radar show one labeled status with a decorative pixel bot', () => {
  for (const html of [
    appHtml('workspace'),
    appHtml('demo'),
    appHtml('admin'),
    appHtml('visit'),
    homeHtml(),
    homeHtml('/radar'),
    homeHtml('/radar/github'),
  ]) {
    assert.equal(html.match(/class="pixel-pulse"/g)?.length, 1);
    assert.match(
      html,
      /class="pixel-loader (screen|inline)-loader" role="status"/,
    );
    assert.match(html, /class="pixel-pulse"[^>]*aria-hidden="true"/);
    assert.match(html, /is loading…|Loading live checks…/);
  }
});

test('the loader blip moves only when motion is welcome and rests on the trace otherwise', () => {
  const css = readFileSync('public' + built('app.css'), 'utf8');
  assert.match(
    css,
    /\.pixel-pulse path:last-child\{[^}]*stroke-dashoffset:-34/,
  );
  assert.match(
    css,
    /prefers-reduced-motion:\s*no-preference\)\s*\{\.pixel-pulse path:last-child\{animation/,
  );
});

test('task choices are visible before hydration and keep setup methods separate', () => {
  const section = homeHtml().split('id="ai"')[1]?.split('</section>')[0];
  assert.ok(section);
  const cards = [
    ...section.matchAll(
      /<a [^>]*href="([^"]+)"[^>]*>.*?<strong[^>]*>([^<]+)<\/strong>.*?<\/a>/gs,
    ),
  ];
  assert.deepEqual(
    cards.map(([, path, label]) => [path, label]),
    [
      ['/app#monitors?new=1', 'Website or API'],
      ['/app#infrastructure', 'Computer or server'],
      ['/app#monitors?github', 'GitHub project'],
    ],
  );
  assert.ok(!section.includes('Copy prompt'));
  const controls = section.match(/<button[^>]*>/g);
  assert.match(section, /aria-pressed="true"[^>]*>Dashboard<\/button>/);
  assert.match(section, /aria-pressed="false"[^>]*>AI assistant<\/button>/);
  assert.ok(controls);
  assert.equal(controls.length, 2);
  assert.ok(controls.every((button) => button.includes('disabled')));
});

test('public checks separate performance, passing observations and posted incidents', () => {
  const until = Date.UTC(2026, 11, 29),
    since = until - 4 * 86400000;
  const api = service({
    name: 'Storefront',
    id: 'sf',
    state: 'degraded',
    monitoringSince: since,
    windows: [
      {
        since,
        observed: until,
        until,
        days: 90,
        total: 24,
        passing: 24,
        buckets: [
          { slot: 86, total: 12, passing: 12, degraded: false },
          { slot: 89, total: 12, passing: 12, degraded: true },
        ],
      },
    ],
  });
  const html = without(
    statusHtml({ ...page, incidents: [], components: [api] }, 'lab'),
  );
  for (const text of [
    'No active incident posted',
    'Some services are degraded',
    'reason is unavailable',
    '100% of recorded checks passed',
    '4d 0h history span',
    '86 intervals before monitoring',
    '2 intervals without checks',
  ])
    assert.ok(html.includes(text), text);
});

test('explicit external references remain visible outside service health', () => {
  const main = service({
    name: 'Gateway',
    id: 'gateway',
    state: 'operational',
  });
  const third = service({
    name: 'GitHub Homepage',
    id: 'test',
    state: 'down',
    external: true,
  });
  const html = without(
    statusHtml({ ...page, incidents: [], components: [main, third] }, 'pilot'),
  );
  assert.match(
    html,
    /All services operational.*1 of 1 operational.*External references.*GitHub Homepage/s,
  );
  const issue = incident({
    state: 'investigating',
    componentId: 'test',
    impact: 'major',
    title: 'External disruption',
    updates: [],
  });
  const externalHtml = without(
    statusHtml(
      { ...page, incidents: [issue], components: [main, third] },
      'pilot',
    ),
  );
  assert.match(
    externalHtml,
    /All services operational.*External references.*External disruption/s,
  );
  assert.doesNotMatch(externalHtml, />Active incidents</);
  assert.match(
    statusHtml(
      {
        ...page,
        incidents: [],
        components: [main, { ...third, external: false }],
      },
      'lab',
    ),
    /Service disruption/,
  );
});

test('the landing page separates private alerts, optional publishing and example data', () => {
  const html = homeHtml();
  assert.match(html, /Get alerts privately.*Choose what customers see/);
  assert.match(html, /Webhook delivered · example/);
  assert.doesNotMatch(html, /just now|install preview|radar-mini/);
  assert.match(html, /Full radar/);
});
