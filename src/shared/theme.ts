import type { Theme } from './contracts.ts';

/** What someone picked: a theme, or System to follow the device. */
export type ThemeChoice = Theme | 'system';

export function savedThemeChoice(): ThemeChoice {
  try {
    const saved = globalThis.localStorage?.getItem('overline.theme');
    return saved === 'light' || saved === 'system' ? saved : 'graphite';
  } catch {
    return 'graphite';
  }
}

export const systemThemeQuery = '(prefers-color-scheme: light)';

/** The device's theme; Night unless it asks for light. */
export const systemTheme = (): Theme =>
  globalThis.matchMedia?.(systemThemeQuery).matches ? 'light' : 'graphite';

export const resolveTheme = (choice: ThemeChoice): Theme =>
  choice === 'system' ? systemTheme() : choice;

/** The theme to paint now, with System resolved. */
export const savedTheme = (): Theme => resolveTheme(savedThemeChoice());

export function saveTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem('overline.theme', choice);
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
