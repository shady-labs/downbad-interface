import { usePreferences, type TimeZoneChoice } from './preferences.ts';

// One formatter per series render. Refresh the defaults on the next poll so a
// browser locale or timezone change never leaves old labels in a global cache.
export function chartTime(
  locale?: string,
  timeZone?: string,
  precision: 'minute' | 'second' = 'minute',
) {
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: precision === 'second' ? '2-digit' : undefined,
  });
  const {
    locale: language,
    timeZone: zone,
    hourCycle,
  } = formatter.resolvedOptions();
  const format = (time: number) => {
    const date = new Date(time);
    return Number.isNaN(+date) ? date.toString() : formatter.format(date);
  };
  return {
    key: [language, zone, hourCycle, precision].join('/'),
    stamp: (time: number, end?: number) =>
      format(time) + (end ? ' – ' + format(end) : ''),
  };
}

// One readable shape for every date ("30 Dec 2026") and exact time
// ("30 Dec 2026, 14:54:03 UTC") in the dashboard. The server renders UTC; a
// saved Local choice uses the browser's zone and its short name instead.
const shapes = {
  day: { day: 'numeric', month: 'short', year: 'numeric' },
  exact: {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(
  shape: keyof typeof shapes,
  zone: string | null,
  locale = 'en-GB',
) {
  const key = [shape, zone, locale].join('/');
  const cached = formatters.get(key);
  if (cached) return cached;
  const made = new Intl.DateTimeFormat(locale, {
    ...shapes[shape],
    timeZone: zone ?? undefined,
  });
  formatters.set(key, made);
  return made;
}

let zoneFormat: Intl.DateTimeFormat | null = null;
function zoneName(ms: number) {
  // The browser's own locale names its zone best ("IST", "EST", "GMT+1").
  zoneFormat ??= new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' });
  const named = zoneFormat
    .formatToParts(ms)
    .find((part) => part.type === 'timeZoneName');
  return named?.value ?? '';
}

export const formatDay = (ms: number, times: TimeZoneChoice) =>
  formatter('day', times === 'utc' ? 'UTC' : null).format(ms);

export const formatExact = (ms: number, times: TimeZoneChoice) =>
  times === 'utc'
    ? formatter('exact', 'UTC').format(ms) + ' UTC'
    : (formatter('exact', null).format(ms) + ' ' + zoneName(ms)).trimEnd();

const chosen = () => usePreferences.getState().times;

export const dayLabel = (ms: number) => formatDay(ms, chosen());

export const exactTime = (ms: number) => formatExact(ms, chosen());

export const time = (value?: number | null) =>
  value ? exactTime(Number(value)) : 'Never';
