import type { ServerSample } from '../../../shared/contracts.ts';

type Services = NonNullable<ServerSample['services']>;
type Channel = 'docker' | 'checks';

export function reportHealth(
  services: Services,
  channel: Channel,
  live: boolean,
) {
  const observed =
    channel === 'docker'
      ? services.dockerObservedAt
      : services.checksObservedAt;
  const complete =
    channel === 'docker' ? services.dockerComplete : services.checksComplete;
  const issue =
    channel === 'docker' ? services.dockerIssue : services.checksIssue;
  const state = channel === 'docker' ? services.docker : services.config;
  if (
    !live ||
    state === 'stale' ||
    issue === 'stale' ||
    (observed != null && Date.now() - observed > 150000)
  )
    return 'stale';
  if (
    issue === 'permission' ||
    issue === 'unavailable' ||
    issue === 'invalid' ||
    issue === 'limited'
  )
    return issue;
  if (state === 'limited' || state === 'invalid') return state;
  if (complete == null) return 'unknown';
  return complete ? 'complete' : 'incomplete';
}

type Health = ReturnType<typeof reportHealth>;

export function coverageLabel(state: Health, count: number, unit: string) {
  if (state === 'complete')
    return count + ' ' + unit + (count === 1 ? '' : 's');
  const label =
    state === 'permission'
      ? 'Access denied'
      : state === 'unknown'
        ? 'Coverage unknown'
        : state === 'stale'
          ? 'Data stale'
          : state === 'limited'
            ? 'Data limited'
            : state === 'invalid'
              ? 'Invalid configuration'
              : 'Data incomplete';
  return label + ' · View details';
}

export function reportHelp(
  state: Health,
  channel: Channel,
  sample: ServerSample,
  live: boolean,
) {
  if (!live)
    return 'Wait for a fresh agent report before reviewing these results.';
  if (state === 'unknown')
    return 'The agent did not report coverage. Check its version in Agent updates.';
  if (channel === 'checks') {
    if (state === 'permission')
      return 'Check that the agent can read its local checks file.';
    if (state === 'limited' || state === 'invalid')
      return 'Review the checks file. Use up to eight unique names with localhost or private IP targets.';
    return 'Test the affected endpoints from this machine and check the next agent report.';
  }
  if (state === 'limited')
    return 'The snapshot reached its limit. Check Docker on the host for additional containers.';
  if (state === 'permission')
    return 'Check that the installing account can run docker ps and the agent can read its snapshot.';
  if (sample.os === 'darwin')
    return 'Check that Docker Desktop is running and docker ps works for the installing account.';
  if (sample.os === 'linux')
    return 'Check Docker access and the snapshot job in the installing account’s crontab. Expect a snapshot every minute.';
  return 'Check Docker availability and the agent configuration on this machine.';
}
