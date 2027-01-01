import { validEndpoint } from '../../../shared/connection.ts';
import agentRelease from '../../../shared/agent-release.json' with { type: 'json' };
import type {
  EmailAlerts,
  EmailRule,
  DeveloperOverview,
  Check,
  Delivery,
  Incident,
  Method,
  Monitor,
  OrganizationView,
  Page,
  Server,
  ServerWidget,
  Service,
  Webhook,
  WidgetSettings,
} from '../../../shared/contracts.ts';

type DemoMonitor = Monitor & { recentChecks: Check[] };

function validateDemoTarget(type: string, target: string) {
  if (
    (type === 'http') !== /^https?:\/\//.test(target) ||
    !validEndpoint(target)
  )
    throw new Error(
      type === 'http'
        ? 'Enter a public URL like https://api.example.com/health.'
        : 'Enter a public host and port like api.example.com:443.',
    );
}

/** Reads an entry of a fixed demo fixture; the fixtures below always contain the entries they ask for. */
function seeded<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined)
    throw new Error('Missing demo fixture ' + index + '.');
  return item;
}

function required(value: unknown): string {
  if (typeof value !== 'string' || !value.trim())
    throw new Error('Enter a valid value.');
  return value;
}

// Per-page data only. Never use credentials, external endpoints or persistent storage.
export function createDemo(initialOutage = false) {
  const workspace = { name: 'Production', slug: 'demo', pilot: true };
  const page: Page = {
    title: 'Orbit Labs',
    description: 'Current service health and incident history.',
    enabled: true,
    theme: 'light',
    path: 'Local preview',
  };
  // A sample team. The demo never sends invitations or changes membership.
  const day = 86400000;
  const team: OrganizationView = {
    slug: 'demo',
    name: 'Orbit Labs',
    role: 'owner',
    projects: [
      { slug: 'demo', name: 'Production' },
      { slug: 'demo-staging', name: 'Staging' },
    ],
    members: [
      {
        name: 'Orbit Labs',
        handle: 'orbit-owner',
        role: 'owner',
        joined: Date.now() - 90 * day,
        projects: null,
      },
      {
        name: 'Priya Rao',
        handle: 'priya',
        role: 'admin',
        joined: Date.now() - 40 * day,
        projects: null,
      },
      {
        name: 'Sam Lee',
        handle: 'sam',
        role: 'member',
        joined: Date.now() - 12 * day,
        projects: ['demo'],
      },
    ],
    invitations: [
      {
        id: '00000000-0000-4000-8000-000000000001',
        email: 'oncall@example.org',
        role: 'member',
        projects: ['demo'],
        created: Date.now() - day,
        sent: Date.now() - day,
        expires: Date.now() + 6 * day,
        state: 'pending',
        delivery: 'unavailable',
      },
    ],
    audit: [
      {
        id: 'a3',
        action: 'project',
        detail: 'created Staging',
        created: Date.now() - 2 * day,
        actor: { name: 'Priya Rao', handle: 'priya' },
        target: null,
      },
      {
        id: 'a2',
        action: 'invite',
        detail: 'member',
        created: Date.now() - day,
        actor: { name: 'Priya Rao', handle: 'priya' },
        target: { email: 'oncall@example.org' },
      },
      {
        id: 'a1',
        action: 'accept',
        detail: 'member',
        created: Date.now() - 12 * day,
        actor: { name: 'Sam Lee', handle: 'sam' },
        target: { email: 'sam@example.org' },
      },
    ],
  };
  let sequence = 0;
  const id = () => 'demo-' + ++sequence;
  const start = Date.now();
  const developer: DeveloperOverview = {
    keys: [
      {
        id: id(),
        name: 'Local assistant',
        client: 'mcp',
        scopes: ['monitors:read', 'incidents:read'],
        created: start - 86400000,
        expires: start + 604800000,
        lastUsed: start - 30000,
        revoked: null,
      },
    ],
    audit: [],
    deployments: [
      {
        id: id(),
        environment: 'production',
        commit: '4e82fa3',
        created: start - 1620000,
      },
    ],
  };
  developer.audit.push({
    keyId: seeded(developer.keys, 0).id,
    name: 'Local assistant',
    action: 'GET /v1/monitors',
    created: start - 30000,
  });
  const seeds: [string, Monitor['type'], string?][] = [
    ['Production API', 'http', 'https://api.orbit.example/health'],
    ['Storefront', 'http', 'https://shop.orbit.example'],
    ['PostgreSQL', 'tcp', 'db.orbit.example:5432'],
    ['Daily backup', 'heartbeat'],
  ];
  const monitors: DemoMonitor[] = seeds.map(([name, type, target], i) => ({
    id: id(),
    name,
    type,
    target,
    intervalSeconds: 120,
    failureThreshold: 2,
    published: i < 2,
    paused: false,
    status: 'operational',
    recentChecks: [],
    checkedAt: start,
  }));
  const api = seeded(monitors, 0);
  const hooks: Webhook[] = [
    'On-call',
    'Infrastructure',
    'Storefront',
    'Daily backup',
  ].map((name, i) => ({
    id: id(),
    name,
    event: i === 1 ? 'infrastructure' : 'both',
    monitor: i >= 2 ? seeded(monitors, i - 1).id : undefined,
    enabled: true,
  }));
  const components: Service[] = ['File storage', 'Email delivery'].map(
    (name) => ({ id: id(), name, state: 'operational' }),
  );
  const incidents: Incident[] = [];
  const deliveries: Delivery[] = [];
  const servers: Server[] = [
    'api-mumbai',
    'db-london',
    'cache-singapore',
    'jobs-berlin',
  ].map((name) => ({ id: id(), name, state: 'pending', history: [] }));
  const email: EmailAlerts = {
    configured: true,
    recipients: [
      { id: id(), email: 'team@example.org', verified: true, created: start },
    ],
    rules: [],
    deliveries: [],
  };
  const primary = seeded(servers, 0);
  // Demo widgets use the API's ID shape, but nothing is ever published.
  const widgetCode = (n: number) =>
    Array.from(
      { length: 26 },
      (_, i) => 'abcdefghijklmnopqrstuvwxyz234567'[(n * 7 + i * 11) % 32],
    ).join('');
  let widgets: ServerWidget[] = [
    {
      id: widgetCode(1),
      serverId: primary.id,
      name: 'api-mumbai',
      metrics: ['cpu', 'memory'],
      range: '24h',
      anySite: false,
      origins: ['https://orbit-labs.example'],
      enabled: true,
      specs: false,
      version: 'initial',
      created: start,
      updated: start,
    },
  ];
  let links = [
    { monitorId: api.id, serverId: primary.id },
    { monitorId: seeded(monitors, 2).id, serverId: seeded(servers, 1).id },
  ];
  const GiB = 2 ** 30;
  let outage = false;
  let current: Incident | undefined;
  let last = start;
  function check(m: DemoMonitor, i: number, time: number, failed = false) {
    if (m.paused) return;
    const latency = Math.round(65 + 16 * i + 17 * Math.cos(time / 4000 + i));
    const state = failed ? 'down' : 'operational';
    const detail = failed
      ? 'HTTP 503'
      : m.type === 'http'
        ? 'HTTP 200'
        : m.type === 'tcp'
          ? 'Connected'
          : 'Heartbeat received';
    m.checkedAt = time;
    m.status = state;
    const reading: Check = { time, state, detail, latency };
    if (m.type === 'http') {
      reading.region = m.region ?? 'iad1';
      reading.httpStatus = failed ? 503 : 200;
      reading.durationMs = latency;
      reading.slowMs = 500;
      // Only the two built-in HTTPS fixtures have simulated phase measurements.
      if (seeds.some(([, , target]) => target && target === m.target)) {
        reading.phases = {
          dnsMs: 3,
          connectMs: 9,
          tlsMs: 17,
          firstByteMs: latency - 1,
        };
      }
    }
    m.recentChecks.unshift(reading);
    m.recentChecks.length = Math.min(24, m.recentChecks.length);
  }
  function sample(server: Server, i: number, time: number, high = false) {
    const x = time / 30000 + i * 7;
    const wave = Math.sin(x * 0.45) + Math.cos(x * 0.93);
    const cpu = high
      ? 96
      : Math.round(34 + i * 5 + wave * 8 + 6 * Math.cos(x * 2.7));
    server.state = high ? 'warning' : 'online';
    server.agent ??= {
      managed: true,
      kind: 'docker',
      version: agentRelease.version,
      state: 'current',
      checkedAt: time,
      updatedAt: time,
    };
    server.updatePolicy ??= {
      automatic: true,
      pin: '',
      windowUTC: '',
      checkId: 0,
    };
    const rx = Math.round(2380000 + 710000 * wave),
      tx = Math.round(1200000 + 320000 * Math.sin(x));
    server.history.push({
      time,
      cpu,
      kernel: '6.8.0',
      arch: 'amd64',
      cores: 8,
      uptime: 299040 + Math.floor((time - start) / 1000),
      memory: 16 * GiB,
      memoryUsed: Math.round((8 + wave * 0.6) * GiB),
      disk: 160 * GiB,
      diskUsed: Math.round((49 + 2 * Math.cos(x * 0.13)) * GiB),
      rx,
      tx,
      interfaces: [
        {
          slot: 1,
          state: 'ok',
          rxBps: rx * 6,
          txBps: tx * 6,
          capacityBps: 25000000,
        },
        { slot: 2, state: 'ok', rxBps: rx * 2, txBps: tx * 2 },
      ],
      services: {
        docker: 'ok',
        config: 'ok',
        dockerComplete: true,
        checksComplete: true,
        checksObservedAt: time,
        dockerObservedAt: time,
        dockerLimit: 50,
        containers: ['api', 'redis', 'worker'].map((name, n) => ({
          name,
          state: 'running',
          health: n === 0 && high ? 'unhealthy' : 'healthy',
        })),
        checks: [
          {
            name: 'api-health',
            type: 'http',
            up: !high,
            code: high ? 503 : 200,
            latency: high ? 458 : 23,
          },
          { name: 'redis', type: 'tcp', up: true, latency: 3 },
        ],
      },
    });
    if (server.history.length > 60) server.history.shift();
  }
  // A past burst in the simulated history shows warning, critical and recovery colors.
  const burst = [72, 81, 94, 91, 79, 70];
  for (let n = 59; n >= 0; n--) {
    servers.forEach((s, i) => sample(s, i, start - n * 30000));
    if (n <= 16 && n > 16 - burst.length)
      primary.history.at(-1)!.cpu = seeded(burst, 16 - n);
    if (n < 24)
      monitors.forEach((m, i) =>
        check(m, i, start - n * 120000, i === 0 && (n === 12 || n === 13)),
      );
  }
  function deliver(h: Webhook, event: string, detail: string) {
    deliveries.unshift({
      subscription: h.id,
      event,
      state: 'delivered',
      detail,
      created: Date.now(),
    });
    deliveries.length = Math.min(25, deliveries.length);
  }
  function toggle() {
    const now = Date.now();
    outage = !outage;
    if (!monitors.includes(api)) monitors.unshift(api);
    if (!servers.includes(primary)) servers.unshift(primary);
    Object.assign(api, { published: true, paused: false });
    check(api, 0, now, outage);
    if (servers.includes(primary)) sample(primary, 0, now, outage);
    const state = outage ? 'investigating' : 'resolved';
    const message = outage
      ? 'API requests are returning HTTP 503. We are investigating.'
      : 'API requests are succeeding again.';
    if (outage) {
      current = {
        id: id(),
        title: api.name + ' outage',
        impact: 'major',
        state,
        automatic: true,
        opened: now,
        monitorId: api.id,
        updates: [],
      };
      incidents.unshift(current);
    }
    if (!current) throw new Error('No active outage.');
    current.state = state;
    current.updates.push({ state, message, time: now });
    for (const hook of hooks) {
      if (!hook.enabled || (hook.monitor && hook.monitor !== api.id)) continue;
      const infra = hook.event === 'infrastructure';
      if (infra && !servers.includes(primary)) continue;
      const event = infra
        ? outage
          ? 'infrastructure'
          : 'infrastructure_recovery'
        : outage
          ? 'down'
          : 'recovery';
      if (infra || hook.event === 'both' || hook.event === event)
        deliver(
          hook,
          event,
          infra ? (outage ? 'CPU ≥ 90%' : 'All clear') : message,
        );
    }
    return outage;
  }
  incidents.push({
    id: id(),
    title: 'Delayed email delivery',
    impact: 'minor',
    state: 'resolved',
    componentId: seeded(components, 1).id,
    opened: start - 7200000,
    updates: [
      {
        time: start - 7200000,
        state: 'investigating',
        message: 'Delivery of account emails is delayed.',
      },
      {
        time: start - 6600000,
        state: 'resolved',
        message:
          'The queue has cleared. All pending messages have been delivered.',
      },
    ],
  });
  if (initialOutage) toggle();
  function advance() {
    const now = Date.now();
    if (now - last < 4000) return;
    last = now;
    monitors.forEach((m, i) => check(m, i, now, m === api && outage));
    servers.forEach((s, i) => sample(s, i, now, s === primary && outage));
  }
  function request(path: string, method: Method = 'GET', payload: object = {}) {
    if (path === '/app/auth/session')
      return {
        user: { name: team.name, handle: 'orbit-owner' },
        workspace: { ...workspace, organization: team.slug },
        // A second, shared workspace shows how projects group in the switcher.
        workspaces: [
          ...team.projects.map((p) => ({ ...p, organization: team.slug })),
          { slug: 'nimbus-checkout', name: 'Checkout', organization: 'nimbus' },
        ],
        organization: { slug: team.slug, name: team.name, role: team.role },
        organizations: [
          { slug: team.slug, name: team.name, role: team.role },
          { slug: 'nimbus', name: 'Nimbus Co', role: 'member' as const },
        ],
      };
    if (!path.startsWith('/app/api/'))
      throw new Error('This action requires a real workspace.');
    const route = path.slice(9).split('?')[0] ?? '';
    if (route === 'organization' && method === 'GET') return team;
    if (route.startsWith('organization/') || route === 'organizations')
      throw new Error('The demo team is a sample. Nothing is sent or changed.');
    advance();
    const body: Record<string, unknown> = { ...payload };
    const text = (key: string) => required(body[key]);
    if (route === 'email-alerts' && method === 'GET')
      return {
        ...email,
        rules: email.rules.map((rule) => ({
          ...rule,
          version: rule.version ?? 'initial',
        })),
      };
    if (route.startsWith('email-alerts/')) {
      const [, group, key, action] = route.split('/');
      if (group === 'recipients' && method === 'POST') {
        const address = 'ops@example.org';
        if (!email.recipients.some((r) => r.email === address))
          email.recipients.push({
            id: id(),
            email: address,
            verified: true,
            created: Date.now(),
          });
      } else if (group === 'recipients' && method === 'DELETE') {
        email.recipients = email.recipients.filter((r) => r.id !== key);
      } else if (group === 'rules' && !key && method === 'POST') {
        const rule = { ...(payload as EmailRule), id: id(), enabled: true };
        email.rules.push(rule);
        return { ok: true, id: rule.id };
      } else if (group === 'rules') {
        const rule = email.rules.find((r) => r.id === key);
        if (!rule) throw new Error('Unknown rule.');
        if (method === 'PATCH') {
          if ('expectedVersion' in body) {
            if (body.expectedVersion !== (rule.version ?? 'initial'))
              throw new Error('This rule changed. Reopen it to edit.');
            const { name, source, targetId, recipientIds, settings } =
              payload as EmailRule;
            Object.assign(rule, {
              name,
              source,
              targetId,
              recipientIds,
              settings,
            });
          } else rule.enabled = !!body.enabled;
          rule.version = id();
          return { id: rule.id };
        }
        if (method === 'DELETE')
          email.rules = email.rules.filter((r) => r !== rule);
        if (action === 'test' && method === 'POST' && rule.enabled) {
          const deliveries = rule.recipientIds.map((recipientId) => ({
            id: id(),
            ruleId: rule.id,
            recipientId,
            event: 'test',
            state: 'simulated',
            created: Date.now(),
            attempts: 0,
            detail: 'No email sent',
          }));
          email.deliveries.unshift(...deliveries);
          return { ok: true, deliveryIds: deliveries.map((d) => d.id) };
        }
      }
      return { ok: true };
    }
    if (
      method === 'GET' &&
      route.startsWith('servers/') &&
      route.endsWith('/uptime-hint')
    ) {
      const index = servers.findIndex((s) => s.id === route.split('/')[1]);
      return {
        suggestedIP:
          index === 0 ? '203.0.113.42' : index === 1 ? '198.51.100.29' : '',
      };
    }
    if (route === 'widgets' || route.startsWith('widgets/')) {
      const key = route.split('/')[1];
      const settings = payload as WidgetSettings & {
        serverId: string;
        version: string;
      };
      const pick = (current = false): WidgetSettings => ({
        name: settings.name,
        metrics: settings.metrics,
        range: settings.range,
        anySite: settings.anySite,
        origins: settings.origins,
        enabled: settings.enabled,
        // Like the API, a save that omits specs keeps the current choice.
        specs: typeof settings.specs === 'boolean' ? settings.specs : current,
      });
      if (!key && method === 'GET') return { items: widgets };
      if (!key && method === 'POST') {
        if (!servers.some((s) => s.id === settings.serverId))
          throw new Error('Check the selected server.');
        if (widgets.length >= 20) throw new Error('Use up to 20 widgets.');
        const now = Date.now();
        const widget: ServerWidget = {
          ...pick(),
          id: widgetCode(widgets.length + 2 + now),
          serverId: settings.serverId,
          version: id(),
          created: now,
          updated: now,
        };
        widgets.push(widget);
        return widget;
      }
      const widget = widgets.find((w) => w.id === key);
      if (!widget) throw new Error('This widget no longer exists.');
      if (method === 'PATCH') {
        if (settings.version !== widget.version)
          throw new Error('This widget changed elsewhere.');
        Object.assign(widget, pick(widget.specs), {
          version: id(),
          updated: Date.now(),
        });
        return widget;
      }
      if (method === 'DELETE') {
        widgets = widgets.filter((w) => w !== widget);
        return null;
      }
    }
    if (route === 'links') {
      if (method === 'GET') return { items: links };
      if (method === 'POST' && body.monitorTarget !== undefined) {
        const server = servers.find(
          (s) => s.id === body.serverId && s.name === body.expectedName,
        );
        if (!server?.history.length)
          throw new Error('Check the selected server.');
        const target = text('monitorTarget');
        const type = target.includes('://') ? 'http' : 'tcp';
        validateDemoTarget(type, target);
        const key = type === 'http' ? new URL(target).href : target;
        const matches = monitors.filter(
          (m) =>
            m.type === type &&
            m.target &&
            (type === 'http' ? new URL(m.target).href : m.target) === key,
        );
        if (
          (matches.length && body.createOnly) ||
          matches.length > 1 ||
          matches[0]?.paused ||
          matches[0]?.published
        )
          throw new Error('Review the existing monitor.');
        let monitor = matches[0];
        if (!monitor) {
          monitor = {
            name: server.name,
            id: id(),
            type,
            target,
            intervalSeconds: 120,
            failureThreshold: 2,
            paused: false,
            published: false,
            status: 'pending',
            recentChecks: [],
          };
          check(monitor, 0, Date.now());
          monitors.push(monitor);
        }
        if (
          !links.some(
            (l) => l.serverId === server.id && l.monitorId === monitor.id,
          )
        )
          links.push({ serverId: server.id, monitorId: monitor.id });
        return {
          state: 'linked',
          monitorId: monitor.id,
          created: !matches.length,
        };
      }
      const monitorId = text('monitorId'),
        serverId = text('serverId');
      if (
        method !== 'POST' ||
        typeof body.linked !== 'boolean' ||
        !monitors.some((m) => m.id === monitorId) ||
        !servers.some((s) => s.id === serverId)
      ) {
        throw new Error('Review the selected monitor and server.');
      }
      if (
        body.linked &&
        body.target !== (monitors.find((m) => m.id === monitorId)?.target ?? '')
      ) {
        throw new Error('Target changed. Review this monitor again.');
      }
      links = links.filter(
        (row) => row.monitorId !== monitorId || row.serverId !== serverId,
      );
      if (body.linked) links.push({ monitorId, serverId });
      return;
    }
    if (route === 'workspace' && method === 'GET') return workspace;
    if (route === 'developers/activity' && method === 'GET')
      return {
        events: [
          {
            id: 'sample-1',
            client: 'mcp',
            actor: 'Local assistant',
            tool: 'list_monitors',
            created: start - 30000,
            outcome: 'success',
            decision: 'allowed',
            planId: null,
          },
        ],
        plans: [],
        nextCursor: '',
        writesEnabled: false,
      };
    if (route === 'developers' && method === 'GET') return developer;
    if (route === 'developers' && method === 'POST') {
      const created = Date.now();
      const key = {
        id: id(),
        name: text('name'),
        scopes: Array.isArray(body.scopes) ? body.scopes.map(required) : [],
        created,
        expires: created + Number(body.expiresInDays) * 86400000,
        lastUsed: null,
        revoked: null,
      };
      developer.keys.unshift(key);
      developer.audit.unshift({
        keyId: key.id,
        name: key.name,
        action: 'Created',
        created,
      });
      return { key, token: 'demo-only-' + key.id };
    }
    if (route.startsWith('developers/') && method === 'DELETE') {
      const key = developer.keys.find(
        (item) => item.id === route.split('/')[1],
      );
      if (!key) throw new Error('Key unavailable.');
      key.revoked = Date.now();
      developer.audit.unshift({
        keyId: key.id,
        name: key.name,
        action: 'Revoked',
        created: key.revoked,
      });
      return;
    }
    if (route === 'deployments' && method === 'GET')
      return { items: developer.deployments };
    if (route === 'deployments' && method === 'POST') {
      const event = {
        id: id(),
        environment: text('environment'),
        commit: text('commit'),
        created: Date.now(),
      };
      developer.deployments.unshift(event);
      return event;
    }
    if (route === 'status-page') {
      if (method === 'PATCH') {
        if (typeof body.title === 'string') page.title = body.title;
        if (typeof body.description === 'string')
          page.description = body.description;
        if (typeof body.enabled === 'boolean') page.enabled = body.enabled;
        if (body.theme === 'light' || body.theme === 'graphite')
          page.theme = body.theme;
      }
      return page;
    }
    if (route === 'status-page/components' && method === 'GET') {
      return {
        items: components,
        monitors: monitors
          .filter((m) => m.published)
          .map((m) => ({ ...m, state: m.status })),
      };
    }
    if (route === 'deliveries') return { items: deliveries };
    if (route === 'incidents' && method === 'GET') return { items: incidents };
    if (route === 'incidents' && method === 'POST') {
      const opened = Date.now(),
        state = text('state');
      const incident: Incident = {
        id: id(),
        title: text('title'),
        impact: text('impact'),
        state,
        opened,
        componentId:
          typeof body.componentId === 'string' ? body.componentId : undefined,
        monitorId:
          typeof body.monitorId === 'string' ? body.monitorId : undefined,
        updates: [{ state, message: text('message'), time: opened }],
      };
      incidents.unshift(incident);
      return incident;
    }
    if (route.startsWith('incidents/') && route.endsWith('/updates')) {
      const incident = incidents.find((o) => o.id === route.split('/')[1]);
      if (!incident) throw new Error('Incident unavailable.');
      const state = text('state');
      incident.updates.push({
        state,
        message: text('message'),
        time: Date.now(),
      });
      incident.state = state;
      return incident;
    }

    const component =
      route === 'status-page/components' ||
      route.startsWith('status-page/components/');
    const [group, key, verb] = (
      component ? route.slice('status-page/'.length) : route
    ).split('/');
    const list =
      group === 'components'
        ? components
        : group === 'monitors'
          ? monitors
          : group === 'servers'
            ? servers
            : group === 'webhooks'
              ? hooks
              : undefined;
    if (!list) throw new Error('Unavailable in the demo.');
    if (!key && method === 'GET' && group === 'webhooks')
      return {
        items: hooks.map((hook) => ({
          ...hook,
          version: hook.version ?? 'initial',
        })),
      };
    if (!key && method === 'GET')
      return {
        items: list,
        ...(group === 'monitors' ? { remoteRegions: ['bom1', 'sin1'] } : {}),
      };
    if (!key && method === 'POST') {
      const base = { name: text('name'), id: id() };
      if (group === 'monitors') {
        const type = body.type;
        if (type !== 'http' && type !== 'tcp' && type !== 'heartbeat')
          throw new Error('Unknown monitor type.');
        if (type !== 'heartbeat') validateDemoTarget(type, text('target'));
        const monitor: DemoMonitor = {
          ...base,
          type,
          region:
            body.region === 'bom1' || body.region === 'sin1'
              ? body.region
              : 'iad1',
          recentChecks: [],
          paused: false,
          status: 'pending',
          target: type === 'heartbeat' ? undefined : text('target'),
          published: body.published === true,
          intervalSeconds: Number(body.intervalSeconds ?? 120),
          failureThreshold: Number(body.failureThreshold ?? 2),
        };
        check(monitor, 0, Date.now());
        monitors.push(monitor);
        return monitor;
      }
      if (group === 'servers') {
        const server: Server = { ...base, state: 'pending', history: [] };
        sample(server, 0, Date.now());
        servers.push(server);
        return server;
      }
      if (group === 'webhooks') {
        const hook: Webhook = {
          ...base,
          event: text('event'),
          enabled: true,
          monitor:
            typeof body.monitorId === 'string' ? body.monitorId : undefined,
        };
        hooks.push(hook);
        return hook;
      }
      const item = { ...base, state: text('state') };
      components.push(item);
      return item;
    }
    const index = list.findIndex((o) => o.id === key);
    const item = list[index];
    if (!item) throw new Error('Reset the demo to restore this item.');
    if (
      verb === 'updates' &&
      method === 'POST' &&
      'history' in item &&
      item.updatePolicy &&
      item.agent
    ) {
      if (body.check === true) {
        item.agent.checkedAt =
          item.agent.checkId =
          item.updatePolicy.checkId =
            Date.now();
      } else {
        Object.assign(item.updatePolicy, {
          automatic: body.automatic === true,
          pin: body.pin,
          windowUTC: body.windowUTC,
        });
      }
      return item.updatePolicy;
    }
    if (verb === 'checks' && 'recentChecks' in item)
      return { items: item.recentChecks };
    if (verb === 'test' && 'event' in item)
      return deliver(item, 'test', 'Simulated delivery');
    if (
      item === api &&
      outage &&
      (method === 'DELETE' || body.paused || body.published === false)
    )
      throw new Error('Restore the API first.');
    if (method === 'DELETE') {
      list.splice(index, 1);
      links = links.filter(
        (row) => row.monitorId !== key && row.serverId !== key,
      );
      if (list === monitors)
        for (const hook of [...hooks])
          if (hook.monitor === key) hooks.splice(hooks.indexOf(hook), 1);
      return;
    }
    if (method === 'PATCH') {
      if ('event' in item) {
        if ('expectedVersion' in body) {
          if (body.expectedVersion !== (item.version ?? 'initial'))
            throw new Error('This rule changed. Reopen it to edit.');
          item.name = text('name');
          item.event = text('event');
          item.monitor =
            typeof body.monitorId === 'string' ? body.monitorId : undefined;
        } else if (typeof body.enabled === 'boolean')
          item.enabled = body.enabled;
        item.version = id();
        return { id: item.id };
      }
      if (
        'recentChecks' in item &&
        typeof body.target === 'string' &&
        item.target !== body.target
      ) {
        validateDemoTarget(item.type, body.target);
        if (item === api && outage)
          throw new Error('Restore the API before changing its target.');
        if (body.replaceTarget !== true || body.expectedTarget !== item.target)
          throw new Error(
            'Review target changes before replacing this monitor.',
          );
        links = links.filter((row) => row.monitorId !== key);
        item.recentChecks = [];
        item.checkedAt = undefined;
      }
      if (typeof body.name === 'string') item.name = body.name;
      if ('recentChecks' in item) {
        if (typeof body.target === 'string') item.target = body.target;
        if (typeof body.paused === 'boolean') item.paused = body.paused;
        if (typeof body.published === 'boolean')
          item.published = body.published;
        if (
          item.type === 'http' &&
          (body.region === 'iad1' ||
            body.region === 'bom1' ||
            body.region === 'sin1')
        )
          item.region = body.region;
        if (typeof body.intervalSeconds === 'number')
          item.intervalSeconds = body.intervalSeconds;
        if (typeof body.failureThreshold === 'number')
          item.failureThreshold = body.failureThreshold;
        item.status = item.paused
          ? 'paused'
          : !item.checkedAt
            ? 'pending'
            : item === api && outage
              ? 'down'
              : 'operational';
      }
      if ('state' in item && typeof body.state === 'string')
        item.state = body.state;
      return item;
    }
    throw new Error('Unavailable in the demo.');
  }
  return {
    request,
    toggle,
    get outage() {
      return outage;
    },
    get outageLinks() {
      return outage && current
        ? {
            incident:
              '#status?post=update&incident=' + encodeURIComponent(current.id),
            alerts: '#alerts?monitor=' + encodeURIComponent(api.id),
          }
        : undefined;
    },
  };
}
