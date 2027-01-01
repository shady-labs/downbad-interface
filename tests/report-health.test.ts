import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Server, ServerSample } from '../src/shared/contracts.ts';
import { fixtures, importBundle } from './helpers.ts';

const readings = fixtures.serverSample({
  os: 'linux',
  time: Date.now(),
  cpu: 40,
  memory: 100,
  memoryUsed: 25,
  disk: 100,
  diskUsed: 80,
  uptime: 65,
  rx: 0,
  tx: 2000,
});
const services: NonNullable<ServerSample['services']> = {
  docker: 'ok',
  dockerComplete: true,
  checksComplete: true,
  config: 'ok',
  containers: [],
  checks: [],
};

test('agent version, report delay and offline advice follow the selected host and refresh state', async () => {
  const { AgentLine, AgentReport } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/AgentReport.tsx')
  >("export * from './src/pages/dashboard/infrastructure/AgentReport.tsx';", {
    external: true,
  });
  const server = fixtures.server({
    state: 'offline',
    agent: { kind: 'docker', version: 'v1.5.0' },
  });
  const sample = { ...readings, time: Date.now() - 70000 };
  const render = (props: Partial<Server>, refreshFailed = false) =>
    renderToStaticMarkup(
      createElement(AgentReport, {
        server: { ...server, ...props },
        sample,
        refreshFailed,
      }),
    );
  const line = (props: Partial<Server>) =>
    renderToStaticMarkup(
      createElement(AgentLine, { server: { ...server, ...props }, sample }),
    );
  assert.match(line({}), /Agent v1.5.0.*Last agent report/);
  assert.match(render({}), /90 seconds.*agent container.*outbound HTTPS/);
  assert.match(line({ agent: undefined }), /version unknown/);
  assert.match(render({ state: 'online', agent: undefined }), /Report delayed/);
  const stale = render({}, true);
  assert.match(stale, /saved readings/);
  assert.doesNotMatch(stale, /Report delayed|90 seconds|agent container/);
});

test('service advice distinguishes missing capabilities, stale data, permissions and misconfiguration', async () => {
  const { ServerMetrics } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/ServerMetrics.tsx')
  >("export * from './src/pages/dashboard/infrastructure/ServerMetrics.tsx';", {
    external: true,
  });
  const render = (changes: Partial<typeof services>, live = true) => {
    const sample = { ...readings, services: { ...services, ...changes } };
    return renderToStaticMarkup(
      createElement(ServerMetrics, { sample, history: [sample], live }),
    );
  };
  assert.match(
    render({ dockerComplete: undefined }),
    /Coverage unknown.*Agent updates/,
  );
  assert.match(
    render({ dockerObservedAt: Date.now() - 160000 }),
    /Data stale.*snapshot job/,
  );
  assert.match(
    render({ dockerIssue: 'permission' }),
    /Access denied.*docker ps/,
  );
  assert.match(
    render({ docker: 'limited' }),
    /Data limited.*additional containers/,
  );
  assert.match(
    render({ config: 'invalid' }),
    /Invalid configuration.*eight unique names/,
  );
  assert.match(
    render({ checksIssue: 'permission' }),
    /Access denied.*read its local checks file/,
  );
  assert.match(
    render({ checksIssue: 'stale' }),
    /Data stale.*from this machine/,
  );
  const stale = render({ dockerIssue: 'permission' }, false);
  assert.match(stale, /Wait for a fresh agent report/);
  assert.doesNotMatch(stale, /Access denied|docker ps/);
});

test('missing network readings are gaps, while reported zero traffic stays neutral', async () => {
  const { ServerMetrics } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/ServerMetrics.tsx')
  >("export * from './src/pages/dashboard/infrastructure/ServerMetrics.tsx';", {
    external: true,
  });
  const sample = fixtures.serverSample({ ...readings, tx: undefined });
  const html = renderToStaticMarkup(
    createElement(ServerMetrics, { sample, history: [sample], live: true }),
  );
  assert.match(html, /Network in<\/h3><strong data-tone="neutral">0 kB\/s/);
  assert.match(
    html,
    /Network out<\/h3><strong data-tone="neutral">Unavailable.*0 samples.*No reports/s,
  );
  assert.doesNotMatch(html, /NaN|undefined/);
});

test('network slots separate incoming and outgoing traffic, known capacity and missing readings', async () => {
  const { InterfaceReadings } = await importBundle<
    typeof import('../src/pages/dashboard/infrastructure/InterfaceReadings.tsx')
  >(
    "export * from './src/pages/dashboard/infrastructure/InterfaceReadings.tsx';",
    { external: true },
  );
  const render = (
    interfaces?: ServerSample['interfaces'],
    live = true,
    time = Date.now(),
  ) =>
    renderToStaticMarkup(
      createElement(InterfaceReadings, {
        sample: { ...readings, time, interfaces },
        live,
      }),
    );
  const row = {
    slot: 2,
    state: 'ok' as const,
    rxBps: 95000000,
    txBps: 70000000,
    capacityBps: 100000000,
    name: 'private-adapter',
  };
  const html = render([row]);
  assert.match(
    html,
    /High utilization.*Slot 2.*100 Mbit\/s capacity.*In.*95 Mbit\/s.*data-tone="down">95% used.*Out.*70 Mbit\/s.*data-tone="degraded">70% used.*sustained traffic/,
  );
  assert.doesNotMatch(html, /private-adapter/);
  assert.equal(render(), '');
  assert.equal(render([]), '');
  const unknown = render([{ ...row, capacityBps: undefined, rxBps: 0 }]);
  assert.match(unknown, /Capacity unknown.*In.*0 bit\/s.*Out.*70 Mbit\/s/);
  assert.doesNotMatch(unknown, /% used|data-tone|High utilization/);
  assert.match(render([{ ...row, rxBps: 1 }]), /&lt;0.1% used/);
  const stale = render([row], true, Date.now() - 61000);
  assert.match(stale, /Waiting for a fresh report.*Data stale/);
  for (const missing of [
    stale,
    render([row], false),
    render([{ ...row, txBps: undefined }]),
    render([{ ...row, rxBps: -1 }]),
    ...(['warming', 'reset', 'missing', 'unavailable'] as const).map((state) =>
      render([{ ...row, state }]),
    ),
  ]) {
    assert.doesNotMatch(
      missing,
      /bit\/s|% used|High utilization|NaN|undefined|private-adapter/,
    );
  }
  assert.match(render([{ ...row, state: 'reset' }]), /Counters reset/);
  assert.match(render([{ ...row, state: 'missing' }]), /Interface missing/);
  assert.match(
    render([{ ...row, state: 'warming' }]),
    /Waiting for a second reading/,
  );
});
