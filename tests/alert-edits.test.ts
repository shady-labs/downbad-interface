import assert from 'node:assert/strict';
import test from 'node:test';
import { importBundle } from './helpers.ts';
import { createDemo } from '../src/pages/dashboard/demo/demoModel.ts';
import type {
  EmailAlerts,
  List,
  Server,
  Webhook,
} from '../src/shared/contracts.ts';

const { serverName } = await importBundle<
  typeof import('../src/pages/dashboard/alerts/alertIdentity.ts')
>("export * from './src/pages/dashboard/alerts/alertIdentity.ts';");

test('server labels only disambiguate duplicates and survive a reorder and suffix collision', () => {
  const one = { name: 'web', id: 'first-a00000000' } as Server;
  const two = { name: 'web', id: 'second-b00000000' } as Server;
  assert.equal(serverName(one, [one]), 'web');
  assert.equal(serverName(one, [one, two]), 'web · a00000000');
  assert.equal(serverName(two, [two, one]), 'web · b00000000');
});

for (const channel of ['email', 'webhook']) {
  test(
    channel +
      ' edit in the demo keeps paused rules paused and rejects stale drafts',
    () => {
      const { request } = createDemo();
      const email = channel === 'email';
      const base = '/app/api/' + (email ? 'email-alerts' : 'webhooks');
      const entry = email ? base + '/rules' : base;
      const payload = email
        ? {
            source: 'servers',
            targetId: '',
            recipientIds: [(request(base) as EmailAlerts).recipients[0]!.id],
            settings: {
              cpu: 75,
              offline: true,
              memory: 0,
              disk: 0,
              checks: false,
              containers: false,
              sustain: 0,
              cooldown: 5,
              recovery: true,
            },
          }
        : { event: 'both', monitorId: null };
      const { id } = request(entry, 'POST', { ...payload, name: 'Night' }) as {
        id: string;
      };
      function current() {
        const rows = email
          ? (request(base) as EmailAlerts).rules
          : (request(base) as List<Webhook>).items;
        return rows.find((row) => row.id === id)!;
      }
      const old = current();
      const path = entry + '/' + id;
      request(path, 'PATCH', { enabled: false });
      const paused = current();
      assert.ok(paused.version);
      assert.notEqual(old.version, paused.version);
      const edit = {
        ...payload,
        name: 'Changed',
        expectedVersion: paused.version,
      };
      request(path, 'PATCH', edit);
      assert.equal(current().name, 'Changed');
      assert.equal(current().enabled, false);
      assert.throws(() => request(path, 'PATCH', edit), /changed/);
      request(path, 'PATCH', { enabled: true });
      request(path, 'PATCH', { ...edit, expectedVersion: current().version });
      assert.equal(current().enabled, true);
    },
  );
}
