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
// ("30 Dec 2026, 14:54:03 UTC") in the dashboard. UTC keeps server and browser
// renders identical and matches the evidence the API records.
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const exactFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export const dayLabel = (ms: number) => dayFormat.format(ms);

export const utcTime = (ms: number) => exactFormat.format(ms) + ' UTC';

export const time = (value?: number | null) =>
  value ? utcTime(Number(value)) : 'Never';
