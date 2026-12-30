import { Component } from 'react';
import type { ReactNode } from 'react';

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (reloadForNewVersion(error)) location.reload();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="loading">
        <p role="alert">pninefive could not load this page.</p>
        <button className="button secondary" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}

const reloadedAt = 'pninefive.version-reload';

/**
 * A tab opened before a deploy can ask for a code chunk the new deployment no
 * longer serves. Reload once to pick up the current files; a second failure
 * within 30 seconds is a real outage and shows the error instead of looping.
 */
export function reloadForNewVersion(error: unknown): boolean {
  if (
    !(error instanceof TypeError) ||
    !/dynamically imported module|Importing a module script failed/.test(
      error.message,
    )
  )
    return false;
  try {
    const last = Number(sessionStorage.getItem(reloadedAt));
    if (Date.now() - last < 30000) return false;
    sessionStorage.setItem(reloadedAt, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}
