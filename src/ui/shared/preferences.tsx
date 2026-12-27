import { useEffect } from 'react';
import { create } from 'zustand';
import { savedTheme } from './theme.ts';

import type { Theme } from './contracts.ts';

function readPreference(key: string) {
  try { return globalThis.localStorage?.getItem(key); }
  catch { return null; }
}

function persist(key: string, value: string) {
  try { localStorage.setItem(key, value); }
  catch { /* Keep the current preference in memory. */ }
}

interface Preferences {
  theme: Theme;
  compact: boolean;
  graphStyle: 'blocks'|'line';
  setGraphStyle(value:'blocks'|'line'): void;
  setTheme(theme: Theme): void;
  toggleCompact(): void;
}

export const usePreferences = create<Preferences>((set, get) => ({
  theme: 'graphite',
  graphStyle: readPreference('downbad.graphStyle') === 'line' ? 'line' : 'blocks',
  setGraphStyle(graphStyle) { persist('downbad.graphStyle', graphStyle); set({graphStyle}); },
  compact: readPreference('overline.compact') === 'true',
  setTheme(theme) {
    persist('overline.theme', theme);
    set({ theme });
  },
  toggleCompact() {
    const compact = !get().compact;
    persist('overline.compact', String(compact));
    set({ compact });
  },
}));

export function useDocumentTheme() {
  const theme = usePreferences(state => state.theme);
  // Hydrate with the server default, then adopt the pre-paint preference.
  useEffect(() => {
    if (savedTheme() === 'light') usePreferences.setState({ theme: 'light' });
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}

export function ThemeButton({iconOnly = false}: {iconOnly?: boolean} = {}) {
  const theme = usePreferences(state => state.theme);
  const setTheme = usePreferences(state => state.setTheme);
  const next = theme === 'light' ? 'graphite' : 'light';
  return <button className={'button secondary compact theme-toggle' + (iconOnly ? ' theme-icon' : '')} type="button" aria-label={'Use ' + next + ' theme'} title={'Use ' + next + ' theme'} onClick={() => setTheme(next)}>
    {iconOnly ? <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      {next === 'light' ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> : <path d="M20 15a8 8 0 0 1-11-11A8.5 8.5 0 1 0 20 15Z"/>}
    </svg> : next === 'light' ? 'Light theme' : 'Graphite theme'}
  </button>;
}
