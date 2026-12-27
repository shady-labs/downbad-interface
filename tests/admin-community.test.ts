import assert from 'node:assert/strict';
import test from 'node:test';
import { createSite } from '../src/server/site.ts';
import type { AdminPilot } from '../src/ui/shared/contracts.ts';
import { agreedStop, controls, istInput, pilotPath, privateLink, snapshot } from '../src/ui/admin/community.ts';
import { listen } from './helpers.ts';

const empty: AdminPilot = {
  state:'empty', revision:'one', ready:true, expires:0, stop:0, lastAttempt:0, lastSuccess:0, next:0,
  start:0, end:24, accepted:0, failed:0, issued:0, recent:[],
};

test('Delhi invitations use explicit IST stop times and a bounded window even outside India', () => {
  const now = Date.UTC(2026, 11, 31, 18, 30) / 1000;
  assert.equal(istInput(now), '2027-01-01T00:00');
  assert.equal(agreedStop('2027-01-01T00:15', now), undefined);
  assert.equal(agreedStop('2027-01-01T00:16', now), now + 960);
  assert.equal(agreedStop('2027-01-02T00:00', now), now + 86400);
  assert.equal(agreedStop('2027-01-02T00:01', now), undefined);
  for (const value of ['', '2027-01-01', '2027-01-01T10:00Z', '2027-01-01T10:00+05:30'])
    assert.equal(agreedStop(value, now), undefined);
});

test('God Mode cannot replace another invite, release a host pause or delete live data', () => {
  const forState = (state: AdminPilot['state']) => controls({...empty, state});
  assert.deepEqual(controls({...empty, ready:false}), []);
  assert.deepEqual(forState('empty'), ['invite']);
  for (const state of ['invited','review','setup','pairing','quarantined'] as const)
    assert.deepEqual(forState(state), ['revoke']);
  for (const state of ['fresh','stale','waiting','paused'] as const)
    assert.deepEqual(forState(state), ['pause','quarantine','revoke']);
  assert.deepEqual(forState('held'), ['resume','quarantine','revoke']);
  for (const state of ['revoked','expired'] as const) assert.deepEqual(forState(state), ['delete']);
  assert.equal(snapshot(empty), empty);
  assert.throws(() => snapshot({...empty,revision:''}));
  assert.throws(() => snapshot({...empty,state:'unexpected' as AdminPilot['state']}));
});

test('private invitation stays in a fixed fragment and cannot reappear in snapshots', () => {
  const invite='A'.repeat(43);
  const url=new URL(privateLink(invite));
  assert.equal(url.origin + url.pathname, 'https://pninefive.xyz/delhi/pilot');
  assert.equal(url.search, '');
  assert.equal(url.hash, '#invite=' + invite);
  assert.throws(() => snapshot({...empty,invite}));
  for (const bogus of [undefined, '', invite + 'A', 'https://example.com/', '../' + 'a'.repeat(40)])
    assert.throws(() => privateLink(bogus));
});

test('community admin uses the private admin session only, never the volunteer cookie', async t => {
  const api = await listen(t, (req, res) => {
    assert.equal(req.url, pilotPath);
    if (req.headers.cookie !== 'overline-session=fixture') return res.writeHead(403).end();
    assert.equal(req.headers['x-downbad-workspace'], undefined);
    if (req.method === 'POST') assert.equal(req.headers.origin, 'https://pninefive.xyz');
    return res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(empty));
  });
  const url = await listen(t,createSite(api)) + pilotPath;
  const guest = await fetch(url, {headers:{cookie:'__Host-p95pilot=test'}});
  assert.equal(guest.status,403);
  assert.match(guest.headers.get('cache-control') ?? '', /no-store/);
  for (const method of ['GET','POST']) {
    const result = await fetch(url,{method, headers:{
      cookie:'overline-session=fixture; __Host-p95pilot=test', origin:'https://pninefive.xyz',
      'x-downbad-workspace':'unrelated', 'content-type':'application/json',
    },body: method === 'POST' ? JSON.stringify({action:'revoke',revision:'one'}) : undefined});
    assert.equal(result.status,200);
    assert.match(result.headers.get('cache-control') ?? '', /no-store/);
    assert.deepEqual(await result.json(),empty);
  }
});
