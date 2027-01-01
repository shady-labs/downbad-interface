import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import { listen } from './helpers.ts';
import { offerCommand, parseOffers } from '../src/pages/guard-mode/offers.ts';
import { applications } from '../src/pages/guard-mode/trials.ts';
import { offerLink } from '../src/pages/delhi/offerLink.ts';
import {
  hasFreshSuccess,
  parseProbe,
} from '../src/pages/delhi/communityEnrollment.ts';
import {
  adminOffers,
  hostOffers,
  parseOffer,
} from '../src/shared/probeOffers.ts';

const id = '5b34bc8e-2b87-4033-888b-c750246e3a4d';
const scope = { endpoint: 'https://example.org/health', maxChecksPerHour: 2 };
const offer = {
  ...scope,
  id,
  state: 'pending',
  expiresAt: 1900000000,
  delivery: 'accepted',
};

test('trial, review and retry states preserve host preference, only recent ongoing successes are online', () => {
  const row = {
    id,
    applicationsOpen: true,
    signedIn: true,
    lastCheck: 1000,
    lastSuccess: 1000,
    trialEnds: 89000,
    wantsOngoing: true,
    checks: 1,
  };
  for (const state of [
    'trial',
    'paused',
    'awaiting-review',
    'retest',
    'approved',
    'pending',
    'expired',
  ]) {
    const probe = parseProbe({ ...row, state }).probe;
    assert.ok(probe);
    assert.equal(probe.wantsOngoing, true);
    assert.equal(probe.state, state);
    assert.equal(hasFreshSuccess(probe, 1020), false);
  }
  assert.equal(
    parseProbe({ ...row, state: 'awaiting-review', paused: true }).probe
      ?.paused,
    true,
  );
  const running = parseProbe({ ...row, state: 'running', ongoing: true }).probe;
  assert.ok(running);
  assert.equal(hasFreshSuccess(running, 1600), true);
  assert.equal(hasFreshSuccess(running, 1601), false);
  assert.equal(hasFreshSuccess({ ...running, lastSuccess: 998 }, 1001), false);
  assert.equal(
    hasFreshSuccess({ ...running, lastSuccess: 0, lastCheck: 0 }, 200),
    false,
  );
});

test('trial summary requires the review window and separates failed from missing and estimates from traffic', () => {
  const row = { id, state: 'awaiting-review', checks: 3 };
  const trialSummary = {
    startedAt: 1900000000,
    endsAt: 1900086400,
    expected: 288,
    attempted: 5,
    succeeded: 2,
    failed: 1,
    missing: 285,
    reservedKiB: 320,
    latencyMs: { min: 11, median: 11.5, max: 12 },
  };
  assert.deepEqual(
    applications({ probes: [{ ...row, trialSummary }] }).probes[0]
      ?.trialSummary,
    trialSummary,
  );
  assert.throws(() => applications({ probes: [row] }));
  assert.throws(() =>
    applications({
      probes: [{ ...row, trialSummary: { ...trialSummary, missing: -1 } }],
    }),
  );
  assert.equal(
    applications({ probes: [{ ...row, state: 'pending' }] }).probes[0]
      ?.trialSummary,
    null,
  );
});

test('offers distinguish a unique locator from proof and fail closed on incomplete pending scope', () => {
  const proof = 'X'.repeat(43);
  assert.deepEqual(offerLink('#offer=' + id), { kind: 'offer', id });
  assert.deepEqual(offerLink('#link=' + proof), { kind: 'link', proof });
  assert.deepEqual(offerLink('#link'), { kind: 'link', proof: null });
  for (const value of [
    '',
    '#pair=' + proof,
    '#offer=' + proof,
    '#offer=' + id + '&accept=1',
    '#link=' + id,
  ])
    assert.deepEqual(offerLink(value), { kind: 'invalid' });
  for (const state of [
    'accepted',
    'declined',
    'expired',
    'superseded',
    'withdrawn',
  ])
    assert.equal(parseOffer({ ...offer, state }).state, state);
  for (const invalid of [
    { state: 'unknown' },
    { maxChecksPerHour: 0 },
    { endpoint: 'http://example.org/health' },
    { endpoint: 'https://example.org/health?token=bad' },
    { expiresAt: 0 },
  ])
    assert.throws(() => parseOffer({ ...offer, ...invalid }));
});

test('resending keeps one offer ID and the exact endpoint and limit, scope changes request a new offer', () => {
  const data = parseOffers({
    ...scope,
    emailReady: true,
    probes: [{ id: 'pilot', recipientReady: true, offer }],
  });
  const probe = data.probes[0];
  assert.ok(probe);
  assert.equal(probe.offer?.delivery, 'accepted');
  assert.equal(probe.offer?.state, 'pending');
  assert.deepEqual(offerCommand(data, probe), {
    ...scope,
    action: 'resend',
    probe: 'pilot',
    id,
  });
  for (const change of [
    { endpoint: 'https://example.org/readyz' },
    { maxChecksPerHour: 1 },
  ]) {
    assert.deepEqual(offerCommand({ ...data, ...change }, probe), {
      ...scope,
      ...change,
      action: 'send',
      probe: 'pilot',
    });
  }
  assert.equal(offerCommand(data, { ...probe, legacyAccepted: true }), null);
  assert.equal(offerCommand(data, { ...probe, recipientReady: false }), null);
  assert.equal(offerCommand({ ...data, emailReady: false }, probe), null);
});

test('offer gateway forwards account and scoped review only on the exact host route', async (t) => {
  const seen: string[] = [];
  const api = await listen(t, (req, res) => {
    seen.push(req.headers.cookie ?? '');
    res.setHeader('Set-Cookie', [
      '__Host-p95pilot-review=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; HttpOnly; Secure; SameSite=Strict',
      '__Host-p95pilot-review=other; Path=/; Secure',
      '__Host-overline-session=bad; Path=/; Secure',
      '__Host-p95pilot=bad; Path=/; Secure',
    ]);
    res.end('{}');
  });
  const base = await listen(t, createSite(api));
  const page = await fetch(base + '/community-probes/offers');
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  assert.match(page.headers.get('cache-control') ?? '', /private, no-store/);
  assert.doesNotMatch(await page.text(), /analytics|<input|<form/);
  const cookie =
    '__Host-overline-session=user; __Host-overline-challenge=challenge; __Host-p95pilot=pilot; __Host-p95pilot-review=scoped';
  const post = (route: string, headers: Record<string, string> = {}) =>
    fetch(base + route, { method: 'POST', headers: { cookie, ...headers } });
  const response = await post(hostOffers);
  assert.equal(response.status, 200);
  assert.deepEqual(response.headers.getSetCookie(), [
    '__Host-p95pilot-review=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict',
  ]);
  assert.equal((await post(adminOffers)).status, 200);
  assert.equal((await post('/app/api/community-probes')).status, 200);
  assert.equal(
    (
      await post(hostOffers, {
        cookie: cookie + '; __Host-p95pilot-review=other',
      })
    ).status,
    400,
  );
  for (const path of [hostOffers, adminOffers]) {
    assert.equal((await post(path + '?code=no')).status, 403);
    assert.equal(
      (await post(path, { authorization: 'Bearer fixture' })).status,
      403,
    );
    assert.equal(
      (await post(path, { 'x-downbad-workspace': 'fixture' })).status,
      403,
    );
  }
  assert.equal((await fetch(base + hostOffers)).status, 403);
  assert.deepEqual(seen, [
    '__Host-overline-session=user; __Host-p95pilot-review=scoped',
    '__Host-overline-session=user; __Host-overline-challenge=challenge',
    '__Host-overline-session=user; __Host-overline-challenge=challenge',
  ]);
});
