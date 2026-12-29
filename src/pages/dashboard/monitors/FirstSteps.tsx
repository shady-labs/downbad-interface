import { importHash } from '../github/callback.ts';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import { createContext, useCallback, useContext } from 'react';
import type { Request } from '../../../shared/http.ts';
import type {
  Server,
  List,
  WorkspaceLimits,
} from '../../../shared/contracts.ts';
import { useResource } from '../../../shared/useResource.ts';

export const SetupContext = createContext<{
  api: Request;
  name: string;
  skipped: boolean;
  skip(): void;
  backup(): void;
  server(): void;
  page(): void;
} | null>(null);

function Limits({ api }: { api: Request }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      api<WorkspaceLimits>('/workspace', 'GET', undefined, signal),
    [api],
  );
  const { data, error, refresh } = useResource(load, 0);
  if (error)
    return (
      <p>
        Workspace limits unavailable.{' '}
        <button className="button secondary compact" onClick={refresh}>
          Retry
        </button>
      </p>
    );
  return data && typeof data.monitorLimit === 'number' ? (
    <p className="hint">
      Workspace limits · {data.monitorLimit} monitors · {data.serverLimit}{' '}
      servers · {data.hookLimit} webhooks
    </p>
  ) : null;
}

export function FirstSteps({ start }: { start(): void }) {
  const flow = useContext(SetupContext);
  if (!flow) return <EmptyMonitors start={start} />;
  return <StartHere flow={flow} start={start} />;
}

function EmptyMonitors({ start }: { start(): void }) {
  return (
    <section className="dev-tools">
      <h1 className="page-heading">Monitors</h1>
      <p className="hint">
        No monitors yet. Add a website, TCP port or scheduled job whenever
        you’re ready.
      </p>
      <div>
        <button className="button primary" onClick={start}>
          New monitor
        </button>
      </div>
    </section>
  );
}

function StartHere({
  flow,
  start,
}: {
  flow: NonNullable<React.ContextType<typeof SetupContext>>;
  start(): void;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      flow.api<List<Server>>('/servers', 'GET', undefined, signal),
    [flow.api],
  );
  const { data, error, refresh } = useResource(load, 0);
  if (error)
    return (
      <p role="alert">
        Couldn’t check existing servers.{' '}
        <button className="button secondary" onClick={refresh}>
          Retry
        </button>{' '}
        <a href="#infrastructure">View Infrastructure</a>
      </p>
    );
  if (!data) return <p role="status">Checking existing servers…</p>;
  if (data.items.length)
    return (
      <section className="dev-tools">
        <h1 className="page-heading">Monitors</h1>
        <p>No monitors yet. Server health and public uptime are separate.</p>
        {data.items.map((server) => (
          <div key={server.id} className="card card-body">
            <h3>{server.name}</h3>
            <p>
              {server.history.length ? (
                <>
                  Agent {server.state} ·{' '}
                  <ObservedAt
                    at={server.history.at(-1)!.time}
                    label="Last agent report"
                  />
                </>
              ) : (
                'Waiting for first report'
              )}
            </p>
            <div className="actions">
              <a
                className="button primary"
                href={'#infrastructure?server=' + encodeURIComponent(server.id)}
              >
                View server
              </a>
              {server.history.length > 0 && (
                <a
                  className="button secondary"
                  href={
                    '#infrastructure?server=' +
                    encodeURIComponent(server.id) +
                    '&uptime=1'
                  }
                >
                  Add uptime check
                </a>
              )}
            </div>
          </div>
        ))}
        <button className="button secondary" onClick={start}>
          New monitor
        </button>
      </section>
    );
  if (flow.skipped) return <EmptyMonitors start={start} />;
  return (
    <section
      className="dev-tools max-w-[46rem] mx-auto my-4"
      aria-label="Choose your first task"
    >
      <h1 className="page-heading">Welcome to {flow.name}</h1>
      <p>
        Check uptime from outside, or connect a server for CPU and memory. You
        can link them at any time.
      </p>
      <a className="button secondary task-choice" href={importHash}>
        Import from GitHub{' '}
        <small>Choose a deployed service or resume setup →</small>
      </a>
      <div className="card card-body dev-tools">
        <h3>Monitor a website</h3>
        <p>Paste a public URL to start private uptime checks.</p>
        <div>
          <button className="button primary" onClick={start}>
            Add website
          </button>
        </div>
      </div>
      <button className="button secondary task-choice" onClick={flow.server}>
        Connect a machine <small>CPU, memory, disk and private checks →</small>
      </button>
      <button className="button secondary task-choice" onClick={flow.page}>
        Share service status <small>Publish updates without a monitor →</small>
      </button>
      <Limits api={flow.api} />
      <div className="actions">
        <button className="button secondary compact" onClick={flow.backup}>
          Add backup passkey
        </button>
        <button className="button quiet compact" onClick={flow.skip}>
          Skip for now
        </button>
      </div>
    </section>
  );
}
