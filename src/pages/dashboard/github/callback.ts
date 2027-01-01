// Consume the callback before rendering, sign-in, or any canonical redirect.
// The one-use code is never put in a cookie, browser storage or a new URL.
export const importHash = '#monitors?github';
type Callback = { code: string; state: string } | 'cancelled';
let pending: Callback | undefined;

export function githubCallback(query: URLSearchParams): Callback | undefined {
  if (!query.has('code') && !query.has('state') && !query.has('error')) return;
  const code = query.get('code'),
    state = query.get('state');
  if (
    query.has('error') ||
    !code ||
    !state ||
    !/^[a-zA-Z0-9_-]{43}$/.test(state) ||
    code.length > 256 ||
    query.getAll('code').length !== 1 ||
    query.getAll('state').length !== 1
  )
    return 'cancelled';
  return { code, state };
}

export function clearCallback() {
  const query = new URLSearchParams(location.search);
  // GitHub sign-in returns with its own marker and is finished by its own page.
  if (query.get('sign-in') === 'github') return;
  pending = githubCallback(query);
  if (!pending) return;
  history.replaceState(null, '', '/app' + importHash);
  window.addEventListener(
    'hashchange',
    () => {
      pending = undefined;
    },
    { once: true },
  );
}

export function takeCallback() {
  const callback = pending;
  pending = undefined;
  return callback;
}
