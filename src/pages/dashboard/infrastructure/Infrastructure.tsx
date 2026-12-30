import { shareOrigin } from '../../../shared/brand.ts';
import { AgentReport } from './AgentReport.tsx';
import {
  query,
  describeMonitor,
  monitorRoute,
  serverRoute,
} from '../../../shared/monitoring.ts';
import { unchanged } from '../../../shared/monitoring.ts';
import { Linked } from '../monitors/Linked.tsx';
import { CloudVM } from './AddMonitoring.tsx';
import { rememberUptime } from './pendingUptime.ts';
import { AgentUpdates } from './AgentUpdates.tsx';
import { MachineSetup, ServerProgress } from './MachineSetup.tsx';
import { DiagnosticCopy } from '../../../components/DiagnosticCopy.tsx';
import { serverReport } from '../../../shared/diagnostics.ts';
import { Input, Textarea } from '../../../ui/controls.tsx';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading, Modal, ProblemPill } from '../../../ui/feedback.tsx';
import { stateNames } from '../../../shared/statusSummary.ts';
import type { List, Server, Monitor } from '../../../shared/contracts.ts';
import { LatestMetrics, ServerMetrics } from './ServerMetrics.tsx';
import {
  installOptions,
  installCommand,
  systems,
  suggestedSystem,
  type System,
} from './installation.ts';
import { useResource } from '../../../shared/useResource.ts';
import type { FeatureProps } from '../contracts.ts';

type Dialog = 'add' | { name: string; command: string; system: System };
// The embed builder is off the first screen, so it loads when opened.
const Embed = lazy(() => import('./Embed.tsx'));

export default function Infrastructure({
  api,
  both,
  cloudTarget,
  workspace,
  demo,
  pilot,
  revision,
  command,
  consumeCommand,
}: FeatureProps) {
  const load = useCallback(
    (signal: AbortSignal) =>
      api<List<Server>>('/servers', 'GET', undefined, signal),
    [api],
  );
  // Agents report every 30 seconds; 10 seconds keeps a new report visible quickly.
  const { data, error, refresh } = useResource(load, revision, 10000);
  const [system, setSystem] = useState<System>('linux');
  const [selection, setSelection] = useState(() =>
    new URLSearchParams(location.hash.split('?')[1]).get('server'),
  );
  const [dialog, setDialog] = useState<Dialog>();
  const [setup, setSetup] = useState<{
    pick?: boolean;
    inventory?: boolean;
    docker?: boolean;
    cloud?: boolean;
    target?: string;
    both?: boolean;
    assistant?: boolean;
  }>({});
  const [confirmedOS, confirmOS] = useState(false);
  const [choosing, choose] = useState(
    () => query().get('uptime') === '1' && !query().has('server'),
  );
  const [initial, expand] = useState(
    () => query().get('uptime') === '1' && query().has('server'),
  );
  const [origin, setOrigin] = useState<string | null>(null);
  const [notice, notify] = useState('');
  const loadMonitor = useCallback(
    (signal: AbortSignal) =>
      origin
        ? api<List<Monitor>>('/monitors', 'GET', undefined, signal)
        : Promise.resolve({ items: [] as Monitor[] }),
    [api, origin],
  );
  const monitors = useResource(loadMonitor, 0);
  const pairing = monitors.data?.items.find((m) => m.id === origin);
  function selectServer(id: string, open = false) {
    expand(open);
    choose(false);
    find('');
    setSelection(id);
    if (location.hash !== serverRoute(id)) location.hash = serverRoute(id);
  }

  function setupServer(
    docker = false,
    cloud = false,
    target?: string,
    assistant = false,
    local = false,
  ) {
    setSetup({
      pick: !demo && !docker && !cloud && !local,
      docker,
      cloud,
      target,
      both,
      assistant,
    });
    setSystem(local ? suggestedSystem(navigator.platform) : 'linux');
    confirmOS(local);
    setDialog('add');
  }
  useEffect(() => {
    const open = () => {
      if (location.hash.split('?')[0] !== '#infrastructure') return;
      const params = new URLSearchParams(location.hash.split('?')[1]);
      if (params.get('new') === '1') {
        setOrigin(params.get('monitor'));
        setupServer();
      } else {
        choose(params.get('uptime') === '1' && !params.has('server'));
        if (params.get('uptime') === '1' && params.has('server')) expand(true);
        setSelection(params.get('server'));
        setOrigin(null);
        setDialog((current) => (current === 'add' ? undefined : current));
      }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  useEffect(() => {
    const assistant = command === 'ai-remote' || command === 'ai-local';
    if (
      assistant ||
      command === 'add-server' ||
      command === 'add-docker' ||
      command === 'add-cloud'
    ) {
      setupServer(
        command === 'add-docker',
        command === 'add-cloud' || command === 'ai-remote',
        cloudTarget,
        assistant,
        command === 'ai-local' ||
          (command === 'add-server' && cloudTarget === 'This computer'),
      );
      consumeCommand?.();
    }
  }, [command, consumeCommand, cloudTarget]);
  const [updates, manage] = useState<{
    workspace: string;
    id: string;
    name: string;
  }>();
  const [remove, confirm] = useState<{
    workspace: string;
    id: string;
    name: string;
  }>();
  const [search, find] = useState('');
  const [embedding, embed] = useState<string | null>(null);
  const close = () => {
    if (dialog === 'add' && origin) location.hash = monitorRoute(origin);
    else if (dialog === 'add' && query().has('new'))
      location.hash = 'infrastructure';
    setDialog(undefined);
    confirm(undefined);
    manage(undefined);
    embed(null);
  };
  const servers = data?.items ?? [];
  const selected = choosing
    ? undefined
    : selection === null
      ? servers[0]
      : servers.find((server) => server.id === selection);
  const matching = servers.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()),
  );
  const valid =
    remove &&
    !error &&
    remove.workspace === workspace &&
    selected?.id === remove.id &&
    servers.some(
      (server) => server.id === remove.id && server.name === remove.name,
    );
  useEffect(() => {
    if (remove && !valid) confirm(undefined);
  }, [remove, valid]);
  useEffect(() => {
    if (
      selected &&
      selection === null &&
      !dialog &&
      location.hash === '#infrastructure'
    ) {
      history.replaceState(history.state, '', serverRoute(selected.id));
      setSelection(selected.id);
    }
  }, [selected, selection, dialog]);
  const match =
    updates &&
    !dialog &&
    !error &&
    updates.workspace === workspace &&
    selected?.id === updates.id &&
    selected.name === updates.name;
  useEffect(() => {
    if (updates && !match) manage(undefined);
  }, [updates, match]);
  const sample = selected?.history.at(-1);
  return (
    <>
      <Heading
        title="Infrastructure"
        description={
          servers.length
            ? servers.length +
              (servers.length === 1 ? ' machine · ' : ' machines · ') +
              (error
                ? 'Status unavailable'
                : servers.filter((s) =>
                    ['online', 'warning', 'attention'].includes(s.state),
                  ).length + ' reporting')
            : 'Connect a Windows, macOS or Linux machine.'
        }
      >
        <button className="button primary" onClick={() => setupServer()}>
          Add server
        </button>
      </Heading>
      {error && (
        <p role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </p>
      )}
      {!data && !error && <Loading inline label="Loading infrastructure…" />}
      {notice && <p role="status">{notice}</p>}
      {data && choosing && (
        <section className="card card-body">
          <h2>Which server needs an uptime check?</h2>
          {servers.length === 0 && (
            <p>
              Connect a server or{' '}
              <a className="link-inline" href="#monitors?new=1">
                create a standalone monitor
              </a>
              .
            </p>
          )}
          <div className="actions">
            {servers.map((s) => (
              <button
                type="button"
                key={s.id}
                className="button secondary"
                onClick={() => selectServer(s.id, true)}
              >
                {s.name} · {s.id.slice(-8)}
              </button>
            ))}
          </div>
        </section>
      )}
      {data && !selected && !choosing && selection !== null && (
        <p role="alert">
          That server is unavailable in this workspace. Check your workspace
          before installing again.
          <button
            type="button"
            className="button secondary compact"
            onClick={() => {
              location.hash = 'infrastructure';
            }}
          >
            View current servers
          </button>
        </p>
      )}
      {data && !selected && !choosing && selection === null && (
        <p className="hint">
          Install the pninefive agent to track CPU, memory, disk and network
          traffic.
        </p>
      )}
      {selected && (
        <section className="server-console" aria-label="Server telemetry">
          <div className="hidden below-1000px:grid below-1000px:gap-2">
            {servers.length > 4 && (
              <Input
                aria-label="Find server"
                placeholder="Find server"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            )}
            <select
              className="console-input"
              aria-label="Select server"
              value={selected.id}
              onChange={(e) => {
                selectServer(e.target.value);
              }}
            >
              {!matching.includes(selected) && (
                <option value={selected.id}>{selected.name}</option>
              )}
              {matching.map((s) => (
                <option key={s.id} value={s.id}>
                  {error
                    ? s.name + ' · Status unavailable'
                    : s.state === 'online'
                      ? s.name
                      : s.name + ' · ' + (stateNames[s.state] ?? s.state)}
                </option>
              ))}
            </select>
            {!matching.length && <small>No matching servers</small>}
          </div>
          <div
            className="server-tabs flex overflow-x-auto gap-[.35rem] mb-4 p-[.2rem_.2rem_.45rem] [border-bottom:1px_solid_var(--line)]"
            role="tablist"
            aria-label="Servers"
            onKeyDown={(event) => {
              const index = servers.findIndex(
                (server) => server.id === selected.id,
              );
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? servers.length - 1
                    : event.key === 'ArrowLeft'
                      ? (index + servers.length - 1) % servers.length
                      : event.key === 'ArrowRight'
                        ? (index + 1) % servers.length
                        : undefined;
              const target = next === undefined ? undefined : servers[next];
              if (next === undefined || !target) return;
              event.preventDefault();
              selectServer(target.id);
              event.currentTarget
                .querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [next]?.focus();
            }}
          >
            {servers.map((server) => (
              <button
                type="button"
                role="tab"
                className={`inline-flex items-center gap-[.6rem] flex-none p-[.65rem] [border:1px_solid_var(--line)] bg-panel text-muted
            aria-selected:bg-(--console-purple-panel) aria-selected:border-(--console-purple) aria-selected:text-text aria-selected:[box-shadow:inset_0_-2px_var(--action-fill)]`}
                id={'server-tab-' + server.id}
                key={server.id}
                aria-selected={selected.id === server.id}
                aria-controls="server-telemetry"
                tabIndex={selected.id === server.id ? 0 : -1}
                onClick={() => selectServer(server.id)}
              >
                {server.name}
                <ProblemPill state={error ? 'stale' : server.state} />
              </button>
            ))}
          </div>
          <div
            id="server-telemetry"
            role="tabpanel"
            aria-labelledby={'server-tab-' + selected.id}
          >
            <div className="server-heading flex items-center flex-wrap gap-[.5rem_1rem] [&_h2]:text-[1.65rem] [&_h2]:tracking-[-.04em] [&_h2]:[overflow-wrap:anywhere] [&_.button]:ml-auto">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h2 className="selected-server">{selected.name}</h2>
                {sample && (
                  <AgentReport
                    server={selected}
                    sample={sample}
                    refreshFailed={!!error}
                  />
                )}
              </div>
            </div>
            {sample && <LatestMetrics sample={sample} />}
            <div className="actions">
              {sample && (
                <a
                  className="button secondary compact"
                  href={'#alerts?server=' + encodeURIComponent(selected.id)}
                >
                  Review alerts
                </a>
              )}
              {sample && (
                <button
                  className="button secondary compact"
                  disabled={!!error}
                  onClick={() => embed(selected.id)}
                >
                  Embed
                </button>
              )}
              {(sample || selected.agent) && (
                <button
                  className="button secondary compact"
                  disabled={!!error}
                  onClick={() =>
                    manage({ workspace, id: selected.id, name: selected.name })
                  }
                >
                  Agent updates
                  {selected.agent?.state === 'available'
                    ? ' · Available'
                    : selected.agent?.state === 'failed'
                      ? ' · Failed'
                      : selected.agent?.state === 'rolled_back'
                        ? ' · Rolled back'
                        : ''}
                </button>
              )}
              <details>
                <summary>Manage server</summary>
                <DiagnosticCopy report={serverReport(selected)} />
                <button
                  className="button quiet compact"
                  onClick={() =>
                    confirm({ workspace, id: selected.id, name: selected.name })
                  }
                >
                  Remove server
                </button>
              </details>
            </div>
            {!sample && (
              <ServerProgress
                server={selected}
                api={api}
                refresh={refresh}
                onRecovered={() => {
                  notify(
                    'Expired setup cleared. Choose Add server to start again.',
                  );
                  location.hash = 'infrastructure';
                }}
              />
            )}
            <Linked
              initial={initial}
              workspace={workspace}
              key={workspace + ':' + selected.id}
              servers={servers}
              api={api}
              revision={revision}
              source={selected}
              demo={demo}
              pilot={pilot}
              disabled={!!error}
            />
            {sample && (
              <ServerMetrics
                api={demo ? undefined : api}
                server={selected.id}
                sample={sample}
                history={selected.history}
                live={!error && selected.state !== 'offline'}
              />
            )}
          </div>
        </section>
      )}
      {dialog === 'add' && (
        <Modal
          title={demo ? 'Add simulated server' : 'Add server'}
          close={close}
        >
          {setup.pick && (
            <div className="target-list">
              <h3>Where will the agent run?</h3>
              <button
                onClick={() =>
                  setupServer(false, false, undefined, false, true)
                }
              >
                This computer
              </button>
              <button onClick={() => setupServer(false, true, 'Remote server')}>
                Remote server or VPS
              </button>
              <button onClick={() => setSetup({ inventory: true })}>
                Cloud VM
              </button>
            </div>
          )}
          {setup.inventory && (
            <>
              <button
                className="button quiet compact"
                onClick={() => setupServer()}
              >
                ← Back
              </button>
              <CloudVM
                demo={demo}
                start={(_, target) => setupServer(false, true, target)}
              />
            </>
          )}
          {setup.docker && !demo && (
            <p>
              Run on the Docker host. Choose Linux or macOS for container
              discovery. Windows supports host metrics only. Signed updates are
              on by default.
            </p>
          )}
          {setup.cloud && (
            <p className="hint">
              Confirm the remote machine
              {setup.target && (
                <>
                  {' '}
                  · <strong>{setup.target}</strong>
                </>
              )}
              . Use its own terminal or an authorized remote session.
            </p>
          )}
          {origin &&
            (!pairing || monitors.error ? (
              <p role="alert">
                {monitors.data || monitors.error
                  ? 'This monitor is unavailable. Return to the original workspace.'
                  : 'Checking monitor…'}
              </p>
            ) : (
              <div className="link-review">
                <strong>Link to {pairing.name}</strong>
                <p>
                  {describeMonitor(pairing)} · {workspace}
                </p>
                <p>
                  Creating the server will also link this existing check. Its
                  endpoint and other links stay unchanged.
                </p>
              </div>
            ))}
          {!setup.pick &&
            !setup.inventory &&
            (!origin || (!!pairing && !monitors.error)) && (
              <MachineSetup
                assistant={setup.assistant}
                both={setup.both}
                demo={demo}
                remote={setup.cloud}
                docker={setup.docker || !!origin}
              >
                <ActionForm
                  label={demo ? 'Add server' : 'Get install command'}
                  close={close}
                  submit={async (form) => {
                    if (!demo && !confirmedOS)
                      throw new Error(
                        'Select the operating system of the target server.',
                      );
                    const name = field(form, 'name').trim();
                    const current = await api<List<Server>>('/servers');
                    if (
                      current.items.some(
                        (s) => s.name.toLowerCase() === name.toLowerCase(),
                      )
                    )
                      throw new Error(
                        'A server with this name exists. Review its latest report before adding another.',
                      );
                    if (pairing) {
                      const latest = await api<List<Monitor>>('/monitors');
                      if (
                        !unchanged(
                          pairing,
                          latest.items.find((m) => m.id === pairing.id),
                        )
                      )
                        throw new Error(
                          'The monitor changed. Review its target again.',
                        );
                    }
                    const options = installOptions(form);
                    const result = await api<Server>('/servers', 'POST', {
                      name,
                      ...(demo ? {} : { install: true }),
                    });
                    if (setup.both && !pairing)
                      rememberUptime(workspace, result.id);
                    const route = serverRoute(result.id);
                    history.replaceState(history.state, '', route);
                    selectServer(result.id);
                    setOrigin(null);
                    if (demo) setDialog(undefined);
                    else
                      setDialog({
                        name: result.name,
                        system,
                        command: installCommand(
                          system,
                          shareOrigin(location.origin),
                          result.code,
                          options,
                        ),
                      });
                    if (pairing) {
                      try {
                        await api('/links', 'POST', {
                          serverId: result.id,
                          monitorId: pairing.id,
                          target: pairing.target ?? '',
                          linked: true,
                        });
                        notify(
                          pairing.name +
                            ' linked to ' +
                            result.name +
                            '. ' +
                            (demo
                              ? 'Simulated report received.'
                              : 'Wait for the first agent report.'),
                        );
                      } catch {
                        notify(
                          result.name +
                            ' was created. Check its connections and retry only the link to ' +
                            pairing.name +
                            ' using Add uptime check → Link an existing monitor.',
                        );
                      }
                    }
                    refresh();
                  }}
                >
                  {!demo && (
                    <fieldset className="agent-os">
                      <legend>Operating system</legend>
                      <div>
                        {(Object.keys(systems) as System[]).map((key) => (
                          <button
                            type="button"
                            key={key}
                            aria-pressed={confirmedOS && system === key}
                            onClick={() => {
                              setSystem(key);
                              confirmOS(true);
                            }}
                          >
                            <strong>{systems[key].label}</strong>
                            <small>{systems[key].shell}</small>
                          </button>
                        ))}
                      </div>
                      <p className="hint">
                        {confirmedOS
                          ? systems[system].hint
                          : 'Select the target operating system.'}
                      </p>
                    </fieldset>
                  )}
                  <label>
                    Server name
                    <Input
                      name="name"
                      required
                      maxLength={64}
                      placeholder="production-01"
                    />
                  </label>
                  {!demo && (
                    <details open={setup.docker}>
                      <summary>Optional monitoring</summary>
                      {confirmedOS && system !== 'windows' && (
                        <label className="checkbox">
                          <Input
                            name="docker"
                            type="checkbox"
                            defaultChecked={setup.docker}
                          />
                          Monitor Docker containers
                        </label>
                      )}
                      <label>
                        Private checks
                        <Textarea
                          name="checks"
                          rows={3}
                          spellCheck={false}
                          placeholder="api http://127.0.0.1:8080/health"
                        />
                      </label>
                      <p className="hint">
                        Use up to eight checks, one name and private IP or
                        localhost URL per line.
                      </p>
                    </details>
                  )}
                </ActionForm>
              </MachineSetup>
            )}
        </Modal>
      )}
      {typeof dialog === 'object' && (
        <Modal title={'Connect ' + dialog.name} close={close}>
          <p>
            Run in <strong>{systems[dialog.system].shell}</strong> on the target{' '}
            {systems[dialog.system].label} machine. This private command works
            once and expires in 15 minutes.
          </p>
          {dialog.system === 'windows' && (
            <p>
              Look for <strong>pninefive Agent</strong> in Windows Services. It
              starts at boot and sends host metrics in the background, including
              after you sign out.
            </p>
          )}
          <CopyValue label="Install command" value={dialog.command} />
          <p className="hint">
            Keep this command out of chat and logs.{' '}
            <a href="/docs#servers" target="_blank" rel="noreferrer">
              Setup and removal guide ↗
            </a>
          </p>
        </Modal>
      )}
      {selected && embedding === selected.id && (
        <Suspense fallback={<Loading inline label="Loading widgets…" />}>
          <Embed api={api} server={selected} demo={demo} close={close} />
        </Suspense>
      )}
      {match && (
        <AgentUpdates
          server={selected}
          api={api}
          demo={demo}
          close={close}
          refresh={refresh}
        />
      )}
      {remove && valid && (
        <Modal title={'Remove ' + remove.name + '?'} close={close}>
          <ActionForm
            label="Remove server"
            close={close}
            submit={async () => {
              if (!valid) return;
              await api('/servers/' + encodeURIComponent(remove.id), 'DELETE');
              close();
              notify(
                remove.name +
                  ' removed. Uninstall the agent on the machine if it is still running.',
              );
              location.hash = 'infrastructure';
              refresh();
            }}
          >
            <p>
              <strong>{remove.name}</strong> · {remove.workspace} · {remove.id}
            </p>
            <p>
              This revokes the agent token and permanently removes its metrics.
              Linked monitors keep running independently. Removing this server
              does not uninstall the local agent. Stop and uninstall it on the
              machine separately.{' '}
              <a
                className="link-inline"
                href="/docs#servers"
                target="_blank"
                rel="noreferrer"
              >
                Removal guide ↗
              </a>
            </p>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
