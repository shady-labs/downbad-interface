import type { Theme } from './contracts.ts';

export function savedTheme(): Theme {
  try {
    return globalThis.localStorage?.getItem('overline.theme') === 'light'
      ? 'light'
      : 'graphite';
  } catch {
    return 'graphite';
  }
}
