import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Check, Monitor } from '../src/shared/contracts.ts';
import { httpTimings, monitorReport } from '../src/shared/diagnostics.ts';
import { fixtures, importBundle } from './helpers.ts';

const check: Check = {
  time: Date.now(),
  state: 'degraded',
  durationMs: 567,
  slowMs: 500,
  httpStatus: 200,
  phases: { connectMs: 0, tlsMs: 190, firstByteMs: 560 },
};
const item = fixtures.monitor({
  type: 'http',
  status: 'degraded',
  checkedAt: check.time,
  recentChecks: [check],
});

test('HTTP timings keep measured zero, missing phases and cumulative first byte distinct', () => {
  assert.deepEqual(httpTimings(check), {
    dnsMs: null,
    connectMs: 0,
    tlsMs: 190,
    firstByteMs: 560,
  });
  assert.equal(httpTimings({ ...check, phases: undefined }), null);
  assert.equal(
    httpTimings({ ...check, phases: { dnsMs: -1, tlsMs: NaN } }),
    null,
  );
});

test('AI diagnostics allowlist phases from each individual HTTP check', () => {
  const phases = {
    dnsMs: 8,
    firstByteMs: 'secret',
    host: 'secret',
  } as unknown as Check['phases'];
  const history = [check, { ...check, time: check.time - 1, phases }];
  const report = monitorReport(item, history, []);
  assert.match(report, /firstByteMs.*from check start/);
  assert.match(report, /"firstByteMs": 560/);
  assert.match(report, /"dnsMs": 8/);
  assert.doesNotMatch(report, /secret/);
  assert.doesNotMatch(
    monitorReport({ ...item, type: 'tcp' }, history, []),
    /firstByteMs|phases/,
  );
});

test('only measured HTTP observations offer a collapsed timing breakdown', async () => {
  const { CheckHistory } = await importBundle<
    typeof import('../src/pages/dashboard/monitors/MonitorAnalytics.tsx')
  >(
    "export { CheckHistory } from './src/pages/dashboard/monitors/MonitorAnalytics.tsx'",
    { external: true },
  );
  function view(monitor: Monitor) {
    return renderToStaticMarkup(
      createElement(CheckHistory, {
        item: monitor,
        demo: false,
        outdated: false,
        regional: false,
        children: null,
        api: async () => {
          throw new Error('Unexpected request');
        },
      }),
    );
  }
  const html = view(item);
  assert.match(html, /aria-expanded="false"[^>]*>HTTP timings/);
  assert.doesNotMatch(html, /aria-expanded="true"/);
  assert.match(
    html,
    /DNS lookup.*Unavailable.*TCP connection.*>0 ms.*TLS handshake.*190 ms.*First byte from start.*560 ms/,
  );
  assert.doesNotMatch(
    view({ ...item, recentChecks: [{ ...check, phases: undefined }] }),
    /HTTP timings/,
  );
  assert.doesNotMatch(view({ ...item, type: 'tcp' }), /HTTP timings/);
});
