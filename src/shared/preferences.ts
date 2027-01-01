import { useEffect } from 'react';
import { create } from 'zustand';
import {
  resolveTheme,
  saveTheme,
  savedThemeChoice,
  systemTheme,
  systemThemeQuery,
} from './theme.ts';
import type { ThemeChoice } from './theme.ts';

import type { Theme } from './contracts.ts';

function readPreference(key: string) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Keep the current preference in memory. */
  }
}

// How dates and exact times read. The server always renders UTC.
export type TimeZoneChoice = 'utc' | 'local';

// The sidebar can be dragged between these widths (rem); double-click resets it.
export const railWidths = { min: 14, default: 16.5, max: 24 } as const;

export const clampRailWidth = (rem: number) =>
  Math.min(railWidths.max, Math.max(railWidths.min, Math.round(rem * 4) / 4));

interface Preferences {
  /** The painted theme, with System resolved. */
  theme: Theme;
  themeChoice: ThemeChoice;
  times: TimeZoneChoice;
  setTimes(times: TimeZoneChoice): void;
  compact: boolean;
  /** Sidebar width in rem on wide screens. */
  railWidth: number;
  setRailWidth(rem: number): void;
  graphStyle: 'blocks' | 'line';
  setGraphStyle(value: 'blocks' | 'line'): void;
  setTheme(theme: Theme): void;
  setThemeChoice(choice: ThemeChoice): void;
  toggleCompact(): void;
}

export const usePreferences = create<Preferences>((set, get) => ({
  theme: 'graphite',
  themeChoice: 'graphite',
  times: 'utc',
  setTimes(times) {
    persist('downbad.times', times);
    set({ times });
  },
  graphStyle:
    readPreference('downbad.graphStyle') === 'line' ? 'line' : 'blocks',
  setGraphStyle(graphStyle) {
    persist('downbad.graphStyle', graphStyle);
    set({ graphStyle });
  },
  compact: readPreference('overline.compact') === 'true',
  railWidth: railWidths.default,
  setRailWidth(rem) {
    const railWidth = clampRailWidth(rem);
    persist('downbad.railWidth', String(railWidth));
    set({ railWidth });
  },
  setTheme(theme) {
    get().setThemeChoice(theme);
  },
  setThemeChoice(themeChoice) {
    saveTheme(themeChoice);
    const theme = resolveTheme(themeChoice);
    if (theme === get().theme) return set({ themeChoice });
    // Cross-fade the whole page instead of repainting every color at once.
    const apply = () => {
      document.documentElement.dataset.theme = theme;
      set({ theme, themeChoice });
    };
    if (
      typeof document.startViewTransition === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      document.startViewTransition(apply);
    else apply();
  },
  toggleCompact() {
    const compact = !get().compact;
    persist('overline.compact', String(compact));
    set({ compact });
  },
}));

// Hydrate with the default width, as the server rendered, then adopt the saved one.
export function useSavedRailWidth() {
  useEffect(() => {
    const saved = Number(readPreference('downbad.railWidth'));
    if (Number.isFinite(saved) && saved > 0)
      usePreferences.setState({ railWidth: clampRailWidth(saved) });
  }, []);
}

export function useDocumentTheme() {
  const theme = usePreferences((state) => state.theme);
  // Hydrate with the server default, then adopt the pre-paint preference.
  // System keeps following the device while the page is open.
  useEffect(() => {
    const themeChoice = savedThemeChoice();
    usePreferences.setState({ themeChoice, theme: resolveTheme(themeChoice) });
    const query = matchMedia(systemThemeQuery);
    const follow = () => {
      if (usePreferences.getState().themeChoice === 'system')
        usePreferences.setState({ theme: systemTheme() });
    };
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}

// Hydrate with UTC, as the server rendered, then adopt a saved Local choice.
// The page root reads the choice so every formatted time re-renders with it.
export function useDocumentTimes() {
  const times = usePreferences((state) => state.times);
  useEffect(() => {
    if (readPreference('downbad.times') === 'local')
      usePreferences.setState({ times: 'local' });
  }, []);
  return times;
}
