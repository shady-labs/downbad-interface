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

// Dates and exact times in UTC (the default) or the browser's own zone.
export function TimesSwitch() {
  const times = usePreferences((state) => state.times);
  const setTimes = usePreferences((state) => state.setTimes);
  return (
    <div
      className={`flex flex-wrap items-center gap-[.3rem] [&_button]:[border:1px_solid_var(--line)] [&_button]:bg-panel [&_button]:text-muted
        [&_button[aria-pressed="true"]]:border-(--console-purple) [&_button[aria-pressed="true"]]:bg-(--console-purple-panel) [&_button[aria-pressed="true"]]:text-text`}
      role="group"
      aria-labelledby="times-switch-label"
    >
      <span id="times-switch-label" className="text-muted mr-1">
        Times
      </span>
      <button
        type="button"
        className="button compact"
        aria-pressed={times === 'utc'}
        onClick={() => setTimes('utc')}
      >
        UTC
      </button>
      <button
        type="button"
        className="button compact"
        aria-pressed={times === 'local'}
        onClick={() => setTimes('local')}
      >
        Local
      </button>
    </div>
  );
}
