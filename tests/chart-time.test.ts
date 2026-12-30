import assert from 'node:assert/strict';
import test from 'node:test';
import { chartTime } from '../src/shared/time.ts';
import { sameHistory } from '../src/landing/radar/radarHistory.ts';
import type { RadarItem } from '../src/shared/contracts.ts';

test('chart timestamps preserve local labels and DST boundaries across render contexts', () => {
  const keys = new Set<string>();
  for (const locale of ['en-US', 'fr-FR']) {
    for (const timeZone of ['America/New_York', 'Europe/Paris']) {
      const { key, stamp } = chartTime(locale, timeZone);
      keys.add(key);
      const previous = (t: number) =>
        new Date(t).toLocaleString(locale, {
          timeZone,
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      for (const t of [
        Date.UTC(2026, 2, 8, 6, 30),
        Date.UTC(2026, 9, 25, 0, 30),
        Date.UTC(2026, 10, 1, 5, 30),
      ]) {
        assert.equal(stamp(t), previous(t));
        assert.equal(
          stamp(t, t + 3600000),
          previous(t) + ' – ' + previous(t + 3600000),
        );
      }
      assert.equal(stamp(1e20), previous(1e20));
    }
  }
  assert.equal(keys.size, 4);
});

const item: RadarItem = {
  slug: 'api',
  name: 'API',
  state: 'operational',
  period: 60,
  checked: 50,
  incidents: null,
  samples: [{ time: 50, latency: 30, state: 'operational' }],
  windows: [
    {
      days: 90,
      since: 1,
      until: 50,
      total: 5,
      passing: 4,
      buckets: [{ slot: 3, latency: 200, state: 'down', total: 5, passing: 4 }],
    },
  ],
};

test('clock-only polls reuse series while new checks, gaps and label changes redraw', () => {
  const copy = structuredClone(item);
  copy.nextDue = 90;
  for (const days of [0, 90]) {
    assert.ok(sameHistory(item, copy, days));
    assert.ok(!sameHistory(item, { ...copy, name: 'renamed' }, days));
  }
  assert.ok(!sameHistory(item, { ...copy, samples: null }, 0));
  for (const change of [
    { time: 60 },
    { latency: null },
    { state: 'pending' },
  ]) {
    const updated = { ...copy, samples: [{ ...copy.samples![0]!, ...change }] };
    assert.ok(!sameHistory(item, updated, 0));
    assert.ok(sameHistory(item, updated, 90));
  }
});

test('range polls redraw shifted boundaries and all displayed bucket changes', () => {
  const window = item.windows![0]!;
  for (const change of [
    { until: 51 },
    { buckets: [] },
    ...[
      { latency: 0 },
      { state: 'degraded' as const },
      { passing: 3 },
      { total: 6 },
      { slot: 5 },
    ].map((fields) => ({ buckets: [{ ...window.buckets![0]!, ...fields }] })),
  ]) {
    const updated = { ...item, windows: [{ ...window, ...change }] };
    assert.ok(!sameHistory(item, updated, 90));
    assert.ok(sameHistory(item, updated, 0));
  }
});

test('subminute infrastructure samples and bucket bounds stay distinct', () => {
  const { stamp } = chartTime('en-GB', 'UTC', 'second');
  const start = Date.UTC(2026, 10, 10, 9, 50);
  assert.notEqual(stamp(start), stamp(start + 30000));
  assert.match(stamp(start, start + 30000), /09:50:00.*09:50:30/);
});
