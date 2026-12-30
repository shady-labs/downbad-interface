// The embeddable system stats widget: wire validation, embed code and the
// frame-ancestors list. Shared by the server route, the embed page and the
// dashboard builder, so each applies the same rules.
import type {
  ServerSample,
  WidgetMetric,
  WidgetRange,
  WidgetReading,
  WidgetSettings,
  WidgetSnapshot,
  WidgetSpecs,
} from './contracts.ts';

export const widgetMetrics: readonly WidgetMetric[] = [
  'cpu',
  'memory',
  'disk',
  'network',
];
export const widgetRanges: readonly WidgetRange[] = ['1h', '24h', '7d'];
export const widgetMetricNames: Record<WidgetMetric, string> = {
  cpu: 'CPU',
  memory: 'Memory',
  disk: 'Disk',
  network: 'Network',
};
export const widgetNameLimit = 40;
export const widgetOriginLimit = 10;

/** Public widget IDs are 26 characters of base32, as the API issues them. */
export const widgetId = /^[a-z2-7]{26}$/;

/**
 * An allowed embedding site: https with a lowercase host and optional port and
 * no path, or plain http on localhost or 127.0.0.1 for local testing.
 */
const originPattern =
  /^(?:https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::\d{1,5})?|http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5})$/;
export const validOrigin = (origin: string) =>
  origin.length <= 253 && originPattern.test(origin);

/** Accepts what people paste (a full URL, trailing slash, capitals) and keeps the origin. */
export function normalizeOrigin(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  try {
    const url = new URL(text.includes('://') ? text : 'https://' + text);
    const origin = url.origin.toLowerCase();
    return validOrigin(origin) ? origin : null;
  } catch {
    return null;
  }
}

/** Builds the iframe a site owner pastes. Height grows with the chosen metrics. */
export function embedCode(
  origin: string,
  id: string,
  settings: Pick<WidgetSettings, 'name' | 'metrics' | 'specs'>,
  theme: 'graphite' | 'light',
) {
  const src =
    origin + '/widget/' + id + (theme === 'light' ? '?theme=light' : '');
  const title = (settings.name || 'System stats').replace(/[&"<>]/g, '');
  return (
    '<iframe src="' +
    src +
    '" title="' +
    title +
    '" width="100%" height="' +
    widgetHeight(settings.metrics.length, settings.specs) +
    '" style="border:0;max-width:420px" loading="lazy"></iframe>'
  );
}
export const widgetHeight = (metrics: number, specs: boolean) =>
  72 + 69 * Math.max(1, metrics) + (specs ? 26 : 0);

/**
 * The frame-ancestors source list for one widget's page. Origins are checked
 * again here, so nothing the API returns can add another directive.
 */
export function frameAncestors(
  snapshot: Pick<WidgetSnapshot, 'anySite' | 'origins'>,
) {
  if (snapshot.anySite) return '*';
  const allowed = snapshot.origins.filter(validOrigin);
  return allowed.length ? ["'self'", ...allowed].join(' ') : "'self'";
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

function reading(value: unknown): WidgetReading | null {
  if (!isRecord(value)) return null;
  const time = number(value.time);
  if (time === null) return null;
  return {
    time,
    cpu: number(value.cpu),
    memory: number(value.memory),
    disk: number(value.disk),
    rx: number(value.rx),
    tx: number(value.tx),
  };
}

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, 40) : null;
const whole = (value: unknown) => {
  const n = number(value);
  return n !== null && n > 0 ? n : null;
};
function specsFrom(value: unknown): WidgetSpecs | null {
  if (!isRecord(value)) return null;
  return {
    os: text(value.os),
    arch: text(value.arch),
    cores: whole(value.cores),
    memory: whole(value.memory),
    disk: whole(value.disk),
  };
}

/** Validates the public `/widget/{id}/data` response; null when it is not one. */
export function parseWidgetSnapshot(value: unknown): WidgetSnapshot | null {
  if (!isRecord(value) || !isRecord(value.history)) return null;
  const { name, range, metrics, anySite, origins, history } = value;
  if (typeof name !== 'string' || typeof anySite !== 'boolean') return null;
  const chosen = widgetRanges.find((r) => r === range);
  if (!chosen || !Array.isArray(metrics) || !Array.isArray(origins))
    return null;
  const until = number(history.until);
  const width = number(history.width);
  const slots = number(history.slots);
  if (until === null || !width || !slots || !Array.isArray(history.items))
    return null;
  return {
    name: name.slice(0, widgetNameLimit),
    range: chosen,
    metrics: widgetMetrics.filter((m) => metrics.includes(m)),
    anySite,
    origins: origins.filter(
      (o): o is string => typeof o === 'string' && validOrigin(o),
    ),
    current: value.current === null ? null : reading(value.current),
    // Older API responses have no specs field; treat it as off.
    specs: specsFrom(value.specs),
    history: {
      until,
      width,
      slots: Math.min(slots, 200),
      items: history.items
        .map(reading)
        .filter((item): item is WidgetReading => item !== null),
    },
  };
}

/** The readings a widget shows for one metric: one value, or in and out for network. */
export function metricValues(item: WidgetReading, metric: WidgetMetric) {
  return metric === 'network' ? [item.rx, item.tx] : [item[metric]];
}

/**
 * A dashboard preview from the server's recent reports, so the builder shows
 * the widget before it exists. Units match the API: percent and kB/s.
 */
export function previewSnapshot(
  settings: WidgetSettings,
  samples: ServerSample[],
  now: number,
): WidgetSnapshot {
  const percent = (used: number, total: number) =>
    total > 0 && Number.isFinite(used) ? (100 * used) / total : null;
  const keep = (metric: WidgetMetric, value: number | null) =>
    settings.metrics.includes(metric) ? value : null;
  const toReading = (s: ServerSample): WidgetReading => ({
    time: s.time,
    cpu: keep('cpu', number(s.cpu)),
    memory: keep('memory', percent(s.memoryUsed, s.memory)),
    disk: keep('disk', percent(s.diskUsed, s.disk)),
    rx: keep('network', number(s.rx) === null ? null : s.rx / 1000),
    tx: keep('network', number(s.tx) === null ? null : s.tx / 1000),
  });
  const items = samples.slice(-24).map(toReading);
  const last = items.at(-1) ?? null;
  const width = 30000;
  return {
    name: settings.name || 'System stats',
    range: settings.range,
    metrics: widgetMetrics.filter((m) => settings.metrics.includes(m)),
    anySite: settings.anySite,
    origins: settings.origins,
    // Same 90-second cutoff the API applies to the current reading.
    current: last && now - last.time <= 90000 ? last : null,
    specs: settings.specs ? sampleSpecs(samples.at(-1) ?? null) : null,
    history: {
      until: (Math.floor(now / width) + 1) * width,
      width,
      slots: 24,
      items: items.map((item) => ({
        ...item,
        time: Math.floor(item.time / width) * width,
      })),
    },
  };
}

/** The specs the API publishes, from a report the dashboard already holds. */
function sampleSpecs(sample: ServerSample | null): WidgetSpecs {
  return {
    os: text(sample?.os),
    arch: text(sample?.arch),
    cores: whole(sample?.cores),
    memory: whole(sample?.memory),
    disk: whole(sample?.disk),
  };
}

const osNames: Record<string, string> = {
  linux: 'Linux',
  darwin: 'macOS',
  windows: 'Windows',
};
const capacity = (bytes: number) =>
  bytes >= 1e12
    ? Math.round(bytes / 1e11) / 10 + ' TB'
    : Math.round(bytes / 1e9) + ' GB';

/** One short line such as "Linux · amd64 · 16 cores · 17 GB RAM · 1 TB disk". */
export function specsLine(specs: WidgetSpecs) {
  return [
    specs.os && (osNames[specs.os] ?? specs.os),
    specs.arch,
    specs.cores && specs.cores + (specs.cores === 1 ? ' core' : ' cores'),
    specs.memory && capacity(specs.memory) + ' RAM',
    specs.disk && capacity(specs.disk) + ' disk',
  ]
    .filter(Boolean)
    .join(' · ');
}
