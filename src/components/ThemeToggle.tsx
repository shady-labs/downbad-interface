import { usePreferences } from '../shared/preferences.ts';
import { otherTheme, themeToggleLabel } from '../shared/theme.ts';

// Static pages render this without React; theme-init wires it by data attribute
// and the icon follows the document theme, so it is right before hydration too.
export function ThemeButton({ iconOnly = false }: { iconOnly?: boolean } = {}) {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  const label = themeToggleLabel(theme);
  return (
    <button
      className={
        'button secondary compact theme-toggle' +
        (iconOnly ? ' theme-icon' : '')
      }
      type="button"
      aria-label={label}
      title={label}
      data-theme-toggle=""
      onClick={() => setTheme(otherTheme(theme))}
    >
      {iconOnly ? (
        <>
          <svg
            className="light:hidden"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </svg>
          <svg
            className="hidden light:block"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M20 15a8 8 0 0 1-11-11A8.5 8.5 0 1 0 20 15Z" />
          </svg>
        </>
      ) : theme === 'light' ? (
        'Graphite theme'
      ) : (
        'Light theme'
      )}
    </button>
  );
}

// The account menu shows the current theme and switches it in one press.
export function ThemeSwitch() {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  return (
    <div
      className={switchGroup}
      role="group"
      aria-labelledby="theme-switch-label"
    >
      <span id="theme-switch-label" className="text-muted mr-1 min-w-14">
        Theme
      </span>
      <button
        type="button"
        className="button compact"
        aria-pressed={theme === 'graphite'}
        onClick={() => setTheme('graphite')}
      >
        Graphite
      </button>
      <button
        type="button"
        className="button compact"
        aria-pressed={theme === 'light'}
        onClick={() => setTheme('light')}
      >
        Light
      </button>
    </div>
  );
}

const switchGroup = `flex flex-wrap items-center gap-[.3rem] [&_button]:[border:1px_solid_var(--line)] [&_button]:bg-panel [&_button]:text-muted
        [&_button[aria-pressed="true"]]:border-(--console-purple) [&_button[aria-pressed="true"]]:bg-(--console-purple-panel) [&_button[aria-pressed="true"]]:text-text`;

// Dates and exact times in UTC (the default) or the browser's own zone.
export function TimesSwitch() {
  const times = usePreferences((state) => state.times);
  const setTimes = usePreferences((state) => state.setTimes);
  return (
    <div
      className={switchGroup}
      role="group"
      aria-labelledby="times-switch-label"
    >
      <span id="times-switch-label" className="text-muted mr-1 min-w-14">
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
