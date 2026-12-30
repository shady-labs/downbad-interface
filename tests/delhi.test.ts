import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import { readDelhiChecks } from '../src/pages/delhi/healthResults.ts';
import { listen, built } from './helpers.ts';
const summary = (value: string) => readDelhiChecks(value)?.summary ?? null;

test('Delhi field guide is public, self-contained and independent of the API', async (t) => {
  const base = await listen(t, createSite('http://localhost:1'));
  const res = await fetch(base + '/delhi');
  assert.equal(res.status, 200);
  assert.match(
    res.headers.get('content-security-policy')!,
    /connect-src 'none'/,
  );
  const html = await res.text();
  assert.match(html, /noindex,nofollow/);
  assert.match(
    html,
    /property="og:url" content="https:\/\/pninefive.xyz\/delhi"/,
  );
  assert.match(
    html,
    /property="og:image" content="https:\/\/pninefive.xyz\/assets\/delhi-guide.png"/,
  );
  assert.doesNotMatch(
    html,
    /analytics-[A-Z0-9]{8}\.js|main-[A-Z0-9]{8}\.js|<form|<script[^>]*>[^<]+/,
  );
  for (const file of [
    built('delhi.js'),
    built('delhi-style.css'),
    '/assets/delhi-guide.png',
  ]) {
    assert.ok(html.includes(file));
    assert.equal((await fetch(base + file)).status, 200);
  }
  assert.ok(html.includes('curl.exe -q -sS --max-time 10'));
  assert.ok(html.includes('curl -q -sS --max-time 10'));
  assert.ok(html.includes('community probe proposal'));
  assert.deepEqual(
    [...html.matchAll(/data-os="([^"]+)"/g)].map((match) => match[1]),
    ['Windows', 'macOS', 'Linux'],
  );
  assert.equal(html.match(/class="reading-row"/g)?.length, 3);
  assert.match(html, /id="example"/);
  assert.match(html, /id="report" hidden/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
});

test('summary accepts three local curl rows and rejects other clipboard data', () => {
  const rows = ['0.090000', '0.123000', '0.010000'].map(
    (total) => 'http=200 first=0.001000 total=' + total,
  );
  const valid = rows.join('\r\n');
  assert.match(summary(valid)!, /median total 90 ms/);
  const failed = summary(valid.replace('200', '000'))!;
  assert.match(failed, /2\/3 HTTP 200/);
  assert.doesNotMatch(failed, /median/);
  for (const bad of [
    '',
    rows[0]!,
    valid + '\nextra',
    valid + ' token',
    valid.replace('0.001', '0.999'),
  ]) {
    assert.equal(summary(bad), null);
  }
});

test('Delhi timings preserve request order and only show a median for three successes', () => {
  const lines = ['0.128', '0.092', '0.106']
    .map((total) => 'http=200 first=0.08 total=' + total)
    .join('\n');
  const data = readDelhiChecks(lines);
  assert.deepEqual(
    data?.results.map((r) => r.total),
    [128, 92, 106],
  );
  assert.equal(data?.median, 106);
  assert.equal(data?.summary, summary(lines));
  const partial = readDelhiChecks(lines.replace('http=200', 'http=503'));
  assert.equal(partial?.good, 2);
  assert.equal(partial?.results[0]?.status, '503');
  assert.equal(partial?.median, null);
  assert.equal(readDelhiChecks(lines + '\nextra'), null);
});
