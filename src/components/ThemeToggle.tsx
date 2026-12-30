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
