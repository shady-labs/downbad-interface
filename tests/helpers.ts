import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { readFileSync } from 'node:fs';
import { writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import type {
  AssistantPlan,
  ChartPoint,
  Check,
  Delivery,
  Deployment,
  EmailAlerts,
  EmailRecipient,
  EmailRule,
  Incident,
  Monitor,
  RadarItem,
  Server,
  ServerSample,
  Service,
  Webhook,
} from '../src/shared/contracts.ts';

type RadarWindow = NonNullable<RadarItem['windows']>[number];

/** Starts a throwaway HTTP server on a random loopback port and closes it when the test ends. */
export async function listen(
  t: TestContext,
  handler: RequestListener,
): Promise<string> {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
}

/** Temporarily sets or clears an environment variable and restores it when the test ends. */
export function setEnv(
  t: TestContext,
  name: string,
  value: string | undefined,
): void {
  const previous = process.env[name];
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

/**
 * Builds TSX modules with esbuild and imports the result, because Node's type stripping cannot run JSX.
 * `T` is the module shape, usually `typeof import('../src/…')`. With `external`, npm packages stay
 * as imports, so the bundle is written next to node_modules under dist/ and removed after loading.
 */
export async function importBundle<T>(
  source: string,
  options: { external?: boolean } = {},
): Promise<T> {
  const { outputFiles } = await build({
    stdin: { contents: source, resolveDir: process.cwd(), loader: 'ts' },
    write: false,
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    ...(options.external ? { platform: 'node', packages: 'external' } : {}),
  });
  const [output] = outputFiles;
  if (!output) throw new Error('esbuild produced no output.');
  const code = output.contents;
  if (!options.external) {
    const module: unknown = await import(
      'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
    );
    return module as T;
  }
  const file = join(
    process.cwd(),
    'dist',
    'test-bundle-' + process.pid + '-' + ++bundles + '.js',
  );
  await writeFile(file, code);
  try {
    const module: unknown = await import(pathToFileURL(file).href);
    return module as T;
  } finally {
    await unlink(file);
  }
}
let bundles = 0;

type ServerServices = NonNullable<ServerSample['services']>;

/**
 * Complete, typed test records. Each builder fills every required field with a
 * neutral value, so a test names only what it is about and the compiler still
 * rejects a record the code could not receive. Optional fields stay absent.
 */
export const fixtures = {
  monitor: (fields: Partial<Monitor> = {}): Monitor => ({
    id: 'monitor-fixture',
    name: 'Fixture monitor',
    type: 'http',
    intervalSeconds: 60,
    failureThreshold: 1,
    published: false,
    paused: false,
    status: 'up',
    ...fields,
  }),
  check: (fields: Partial<Check> = {}): Check => ({
    time: 0,
    state: 'up',
    ...fields,
  }),
  server: (fields: Partial<Server> = {}): Server => ({
    id: 'server-fixture',
    name: 'Fixture server',
    state: 'online',
    history: [],
    ...fields,
  }),
  serverSample: (fields: Partial<ServerSample> = {}): ServerSample => ({
    time: 0,
    cpu: 0,
    memory: 0,
    memoryUsed: 0,
    disk: 0,
    diskUsed: 0,
    rx: 0,
    tx: 0,
    kernel: '',
    arch: '',
    uptime: 0,
    ...fields,
  }),
  serverServices: (fields: Partial<ServerServices> = {}): ServerServices => ({
    docker: '',
    config: '',
    containers: [],
    checks: [],
    ...fields,
  }),
  container: (
    fields: Partial<ServerServices['containers'][number]> = {},
  ): ServerServices['containers'][number] => ({
    name: 'fixture',
    state: 'running',
    health: '',
    ...fields,
  }),
  serviceCheck: (
    fields: Partial<ServerServices['checks'][number]> = {},
  ): ServerServices['checks'][number] => ({
    name: 'fixture',
    type: 'http',
    up: true,
    latency: 0,
    ...fields,
  }),
  incident: (fields: Partial<Incident> = {}): Incident => ({
    id: 'incident-fixture',
    title: 'Fixture incident',
    state: 'investigating',
    impact: '',
    opened: 0,
    updates: [],
    ...fields,
  }),
  service: (fields: Partial<Service> = {}): Service => ({
    id: 'fixture',
    name: 'Fixture service',
    state: 'operational',
    ...fields,
  }),
  radar: (fields: Partial<RadarItem> = {}): RadarItem => ({
    slug: 'fixture',
    name: 'Fixture',
    state: 'operational',
    period: 60,
    checked: null,
    samples: null,
    windows: null,
    incidents: null,
    ...fields,
  }),
  radarWindow: (fields: Partial<RadarWindow> = {}): RadarWindow => ({
    days: 1,
    passing: 0,
    total: 0,
    since: 0,
    ...fields,
  }),
  chartPoint: (fields: Partial<ChartPoint> = {}): ChartPoint => ({
    level: null,
    tone: 'neutral',
    stamp: '',
    rows: [],
    ...fields,
  }),
  deployment: (fields: Partial<Deployment> = {}): Deployment => ({
    id: 'deployment-fixture',
    environment: 'production',
    commit: '',
    created: 0,
    ...fields,
  }),
  webhook: (fields: Partial<Webhook> = {}): Webhook => ({
    id: 'webhook-fixture',
    name: 'Fixture webhook',
    event: 'monitor.down',
    enabled: true,
    ...fields,
  }),
  delivery: (fields: Partial<Delivery> = {}): Delivery => ({
    subscription: 'webhook-fixture',
    event: 'monitor.down',
    state: 'delivered',
    created: 0,
    ...fields,
  }),
  emailRecipient: (fields: Partial<EmailRecipient> = {}): EmailRecipient => ({
    id: 'recipient-fixture',
    email: 'ops@example.org',
    verified: true,
    created: 0,
    ...fields,
  }),
  emailDelivery: (
    fields: Partial<EmailAlerts['deliveries'][number]> = {},
  ): EmailAlerts['deliveries'][number] => ({
    id: 'delivery-fixture',
    ruleId: 'rule-fixture',
    recipientId: 'recipient-fixture',
    event: 'test',
    state: 'queued',
    created: 0,
    attempts: 0,
    detail: '',
    ...fields,
  }),
  emailRule: (fields: Partial<EmailRule> = {}): EmailRule => ({
    id: 'rule-fixture',
    name: 'Fixture rule',
    enabled: true,
    source: 'servers',
    targetId: 'server-fixture',
    recipientIds: [],
    settings: {
      offline: true,
      cpu: 90,
      memory: 90,
      disk: 90,
      checks: true,
      containers: true,
      recovery: true,
      sustain: 1,
      cooldown: 0,
    },
    ...fields,
  }),
  assistantPlan: (fields: Partial<AssistantPlan> = {}): AssistantPlan => ({
    id: 'plan-fixture',
    action: '',
    target: '',
    before: '',
    after: '',
    visibility: '',
    expires: 0,
    digest: '',
    state: 'pending',
    ...fields,
  }),
};

/** Reads a JSON response body without letting `any` leak into the test. */
export const json = async (response: Response): Promise<unknown> =>
  response.json();

/** A promise with its resolver exposed, like `Promise.withResolvers()` (ES2024 is newer than the configured lib). */
export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** The served path of a fingerprinted page asset, such as `main.js` → `/assets/main-HASH.js`. */
export function built(name: string): string {
  const files: unknown = JSON.parse(readFileSync('dist/assets.json', 'utf8'));
  const file: unknown =
    typeof files === 'object' && files !== null
      ? Reflect.get(files, name)
      : undefined;
  if (typeof file !== 'string') throw new Error('No built asset ' + name);
  return file;
}
