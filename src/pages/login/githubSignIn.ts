import type { Request } from '../../shared/http.ts';

// GitHub sign-in: the API returns a GitHub authorize URL, GitHub returns to
// /app?sign-in=github&code=…&state=…, and the page hands both to the API once.
// The code and state leave the address bar before rendering.

export type GitHubPurpose = 'sign-in' | 'sign-up' | 'connect';
export interface GitHubResult {
  purpose: GitHubPurpose;
  /** Empty when the API omits it. */
  login: string;
  suggestPasskey: boolean;
}
export type GitHubAccount =
  { kind: 'unsupported' } | { kind: 'none' } | { kind: 'set'; login: string };

const path = '/app/auth/github/';
const authorize = 'https://github.com/login/oauth/authorize?';

/** Only a GitHub authorize URL is followed, never another destination. */
export function parseStart(data: unknown): string | null {
  if (!data || typeof data !== 'object' || !('url' in data)) return null;
  const { url } = data;
  return typeof url === 'string' && url.startsWith(authorize) ? url : null;
}

export function parseGitHubResult(data: unknown): GitHubResult | null {
  if (!data || typeof data !== 'object' || !('ok' in data) || data.ok !== true)
    return null;
  const purpose =
    'purpose' in data &&
    (data.purpose === 'sign-in' ||
      data.purpose === 'sign-up' ||
      data.purpose === 'connect')
      ? data.purpose
      : null;
  if (!purpose) return null;
  return {
    purpose,
    login: 'login' in data && typeof data.login === 'string' ? data.login : '',
    suggestPasskey: 'suggestPasskey' in data && data.suggestPasskey === true,
  };
}

/** Whether the API has GitHub sign-in configured; older APIs omit it. */
export function githubOffered(session: unknown): boolean {
  return Boolean(
    session &&
    typeof session === 'object' &&
    'githubSignIn' in session &&
    session.githubSignIn === true,
  );
}

export function githubAccount(session: unknown): GitHubAccount {
  if (
    !session ||
    typeof session !== 'object' ||
    !('user' in session) ||
    !session.user ||
    typeof session.user !== 'object' ||
    !('github' in session.user)
  )
    return { kind: 'unsupported' };
  const { github } = session.user;
  return typeof github === 'string' && github
    ? { kind: 'set', login: github }
    : { kind: 'none' };
}

/** A GitHub username that is also a valid pninefive username, else empty. */
export function suggestedHandle(login: string) {
  const handle = login.toLowerCase();
  return /^[a-z][a-z0-9_-]{2,31}$/.test(handle) ? handle : '';
}

export async function startGitHub(request: Request, connect: boolean) {
  const url = parseStart(
    await request<unknown>(path + 'start', 'POST', { connect }),
  );
  if (!url) throw new Error('GitHub sign-in is unavailable. Try again.');
  location.assign(url);
}

export async function finishGitHub(
  request: Request,
  code: string,
  state: string,
): Promise<GitHubResult> {
  const result = parseGitHubResult(
    await request<unknown>(path + 'finish', 'POST', { code, state }),
  );
  if (!result) throw new Error('Couldn’t confirm the result. Try again.');
  return result;
}

export async function createGitHubAccount(
  request: Request,
  account: { name: string; handle: string },
): Promise<GitHubResult> {
  const result = parseGitHubResult(
    await request<unknown>(path + 'create', 'POST', account),
  );
  if (!result) throw new Error('Couldn’t confirm the result. Try again.');
  return result;
}

export async function unlinkGitHub(request: Request) {
  await request<unknown>(path + 'unlink', 'POST', {});
}
