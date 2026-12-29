import { locations } from '../../../shared/diagnostics.ts';
import { HttpError } from '../../../shared/http.ts';
import type {
  GitHubDiscovery,
  GitHubRepo,
  GitHubJob,
  GitHubSuggestion,
} from '../../../shared/contracts.ts';

const errors = {
  expired: 'Your GitHub session expired. Reconnect to continue.',
  access: 'GitHub access changed. Check your repository permissions.',
  rate: 'GitHub’s request limit was reached. Wait a few minutes before refreshing.',
  changed: 'The service changed. Review the latest version before continuing.',
  unavailable:
    'GitHub setup is temporarily unavailable. Refresh to check progress.',
  large:
    'This selection is too large. Limit access to fewer repositories or enter a URL.',
  invalid: 'Check the public production URL and route, then try again.',
  disabled: 'GitHub import is unavailable in this workspace.',
  conflict: 'Setup changed. Refresh and review the current state.',
};

export function failure(error: unknown) {
  const kind =
    error instanceof HttpError &&
    error.kind &&
    Object.hasOwn(errors, error.kind)
      ? (error.kind as keyof typeof errors)
      : 'unavailable';
  return setupIssue(kind);
}

export function setupIssue(kind: keyof typeof errors) {
  return { kind, message: errors[kind] };
}

// These are the only external destinations this flow may open. Never link to
// discovered URLs or repository-controlled metadata.
export function githubLink(
  input: string | undefined,
  purpose: 'manage' | 'connect' | 'pr',
) {
  if (!input || !input.startsWith('https://github.com/')) return;
  try {
    const url = new URL(input);
    if (
      url.hash ||
      url.origin !== 'https://github.com' ||
      url.username ||
      url.password
    )
      return;
    if (purpose === 'connect') {
      if (
        url.pathname === '/login/oauth/authorize' &&
        url.searchParams.has('client_id') &&
        /^[\w-]{43}$/.test(url.searchParams.get('state') || '') &&
        (!url.searchParams.has('redirect_uri') ||
          url.searchParams.get('redirect_uri') === 'https://pninefive.xyz/app')
      )
        return url.href;
      return;
    }
    if (url.search || url.href !== input) return;
    if (
      purpose === 'manage' &&
      /^\/apps\/[\w-]+\/installations\/new$/.test(url.pathname)
    )
      return url.href;
    if (
      purpose === 'pr' &&
      /^\/[\w-]+\/[\w.-]+\/pull\/[1-9]\d*$/.test(url.pathname)
    )
      return url.href;
  } catch {
    return;
  }
}

export function findRepos(repos: GitHubRepo[], query: string) {
  const term = query.trim().toLowerCase();
  return [...new Map(repos.map((repo) => [repo.id, repo])).values()].filter(
    (repo) => repo.name.toLowerCase().includes(term),
  );
}

export function temporaryVercel(value: string) {
  try {
    return /(-git-|-[a-z0-9]{9}-)[a-z0-9-]+\.vercel\.app\.?$/i.test(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
}

export function domainChoices(
  project: GitHubDiscovery,
  root: string,
): GitHubSuggestion[] {
  const hints = project.suggestions;
  const choices =
    hints && Object.hasOwn(hints, root)
      ? (hints[root] ?? [])
      : !hints && project.production && project.services.length === 1
        ? [{ origin: project.production, source: 'deployment' as const }]
        : [];
  return choices.filter(
    ({ origin }) => safeTarget(origin) && new URL(origin).origin === origin,
  );
}

// Expand only a bare origin. Never silently replace a path the user typed.
export function productionTarget(value: string, route?: string) {
  const url = value.trim();
  if (!safeTarget(url)) return '';
  if (!route) return url;
  const parsed = new URL(url);
  if (parsed.pathname === '/') return parsed.origin + route;
  return parsed.pathname === route ? url : '';
}

export function safeTarget(value: string) {
  if (!/^https:\/\//.test(value) || /[\s?#@\\%]/.test(value)) return false;
  try {
    return !!new URL(value).hostname && !temporaryVercel(value);
  } catch {
    return false;
  }
}

export const steps = {
  opening: 'Opening pull request',
  review: 'Waiting for review',
  deployment: 'Waiting for production deployment',
  manual: 'Confirm production deployment',
  checking: 'Checking endpoint',
  failed: 'Setup stopped',
  closed: 'Pull request closed',
  changed: 'Review changes',
  cancelled: 'Setup cancelled',
  ready: 'First result',
} satisfies Record<GitHubJob['state'], string>;

export function active(job: GitHubJob) {
  return ['opening', 'review', 'deployment', 'manual', 'checking'].includes(
    job.state,
  );
}

export const monitorHref = (id: string) =>
  '#monitors?monitor=' + encodeURIComponent(id);
export const region = (id: string) =>
  Object.hasOwn(locations, id) ? locations[id as keyof typeof locations] : id;

// Current stage comes from the persisted job. There is no clock-based estimate
// or inferred progress when the server no longer supplies a position.
export function milestones(job: GitHubJob) {
  const { state } = job;
  if (state === 'cancelled' || state === 'changed') return;
  const direct = !job.pr && (state === 'checking' || state === 'ready');
  const labels = direct
    ? ['Check', 'Result']
    : ['Open PR', 'Review', 'Deploy', 'Check', 'Result'];
  const done = state === 'ready' && !!job.result;
  const stopped = state === 'failed' || state === 'closed';
  const index =
    state === 'opening'
      ? 0
      : state === 'review' || state === 'closed'
        ? 1
        : state === 'checking' || state === 'ready'
          ? labels.length - (done ? 1 : 2)
          : 2;
  const title =
    state === 'ready' && !done ? 'Waiting for first result' : steps[state];
  return {
    labels,
    index,
    completed: done ? labels.length : index,
    stopped,
    title,
  };
}
