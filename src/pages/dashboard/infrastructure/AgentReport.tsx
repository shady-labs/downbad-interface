import type { Server, ServerSample } from '../../../shared/contracts.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';

export function AgentReport({
  server,
  sample,
  refreshFailed,
}: {
  server: Server;
  sample: ServerSample;
  refreshFailed: boolean;
}) {
  const offline = server.state === 'offline';
  const service =
    server.agent?.kind === 'docker'
      ? 'the agent container'
      : sample.os === 'windows'
        ? 'pninefive Agent in Windows Services'
        : sample.os === 'darwin'
          ? 'the agent in launchd'
          : 'the agent service';
  return (
    <>
      {/* Two items rather than a dot, so a wrap never leaves a dangling separator. */}
      <p className="hint flex flex-wrap gap-x-4">
        <span>Agent {server.agent?.version || 'version unknown'}</span>
        <span className="whitespace-nowrap">
          Last agent report{' '}
          <ObservedAt at={sample.time} label="Last agent report" />
        </span>
      </p>
      {refreshFailed ? (
        <p className="hint">
          Showing saved readings. Retry to check the connection.
        </p>
      ) : offline ? (
        <p className="max-w-[62ch]">
          No report for over 90 seconds. Check that the machine is awake,{' '}
          {service} is running and outbound HTTPS works.{' '}
          <a className="link-inline" href="/docs#server-recovery">
            Troubleshoot reports
          </a>
        </p>
      ) : (
        Date.now() - sample.time > 60000 && (
          <p className="hint">
            Report delayed. Reports normally arrive every 30 seconds. Check the
            agent if the delay continues.
          </p>
        )
      )}
    </>
  );
}
