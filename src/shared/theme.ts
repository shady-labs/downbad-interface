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

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem('overline.theme', theme);
  } catch {
    /* Keep the current preference for this page only. */
  }
}

export const otherTheme = (theme: Theme): Theme =>
  theme === 'light' ? 'graphite' : 'light';

/** What people see; 'graphite' stays the stored and wire value. */
export const themeNames: Record<Theme, string> = {
  graphite: 'Night',
  light: 'Light',
};

/** The theme button names the theme it switches to. */
export const themeToggleLabel = (theme: Theme) =>
  'Use ' + themeNames[otherTheme(theme)].toLowerCase() + ' theme';
