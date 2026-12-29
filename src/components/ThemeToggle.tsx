import { usePreferences } from '../shared/preferences.ts';
export function ThemeButton({ iconOnly = false }: { iconOnly?: boolean } = {}) {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  const next = theme === 'light' ? 'graphite' : 'light';
  return (
    <button
      className={
        'button secondary compact theme-toggle' +
        (iconOnly ? ' theme-icon' : '')
      }
      type="button"
      aria-label={'Use ' + next + ' theme'}
      title={'Use ' + next + ' theme'}
      onClick={() => setTheme(next)}
    >
      {iconOnly ? (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          {next === 'light' ? (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
            </>
          ) : (
            <path d="M20 15a8 8 0 0 1-11-11A8.5 8.5 0 1 0 20 15Z" />
          )}
        </svg>
      ) : next === 'light' ? (
        'Light theme'
      ) : (
        'Graphite theme'
      )}
    </button>
  );
}
