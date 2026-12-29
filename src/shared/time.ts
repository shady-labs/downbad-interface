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

export const utcTime = (ms: number) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ') + ' UTC';

export const time = (value?: number | null) =>
  value ? new Date(Number(value)).toLocaleString() : 'Never';
