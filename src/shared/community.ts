import type { CustomerProbeScope, DelhiBeta } from './contracts.ts';

export const delhiLabel = 'New Delhi · Community Beta';

// The API verifies public reachability and ownership. In the browser, render
// only an unambiguous HTTPS destination without credentials or parameters.
export function communityEndpoint(value: unknown) {
  if (typeof value !== 'string' || value.length > 300) return null;
  try {
    const endpoint = new URL(value.trim());
    return endpoint.protocol === 'https:' &&
      !endpoint.username &&
      !endpoint.password &&
      !endpoint.port &&
      !/[?#]/.test(value) &&
      !/[%\\]/.test(value) &&
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(
        endpoint.hostname,
      ) &&
      ['/health', '/healthz', '/readyz'].includes(endpoint.pathname)
      ? endpoint.href
      : null;
  } catch {
    return null;
  }
}

export function customerScopeValid(
  value: unknown,
): value is CustomerProbeScope {
  return (
    !!value &&
    typeof value === 'object' &&
    'state' in value &&
    (value.state === 'pending' ||
      value.state === 'accepted' ||
      value.state === 'declined' ||
      value.state === 'withdrawn') &&
    'revision' in value &&
    typeof value.revision === 'string' &&
    value.revision.length > 0 &&
    value.revision.length <= 64 &&
    'endpoint' in value &&
    communityEndpoint(value.endpoint) !== null &&
    'maxChecksPerHour' in value &&
    typeof value.maxChecksPerHour === 'number' &&
    Number.isSafeInteger(value.maxChecksPerHour) &&
    value.maxChecksPerHour > 0 &&
    value.maxChecksPerHour <= 60
  );
}

export function canSelectDelhi(beta: DelhiBeta | null, target: string) {
  const endpoint = communityEndpoint(target);
  return !!(
    beta?.enabled &&
    beta.canManage &&
    endpoint &&
    endpoint === communityEndpoint(beta.endpoint)
  );
}
