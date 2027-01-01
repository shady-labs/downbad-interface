import type { Server, ServerSample } from '../../../shared/contracts.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';

/** The server page's subtitle: which agent reported, and when. */
export function AgentLine({
  server,
  sample,
}: {
  server: Server;
  sample: ServerSample;
}) {
  return (
    <>
      Agent {server.agent?.version || 'version unknown'} · Last agent report{' '}
      <ObservedAt at={sample.time} label="Last agent report" />
    </>
  );
}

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
