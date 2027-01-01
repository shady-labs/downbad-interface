import { ProblemBadge } from '../../../components/StatusBadge.tsx';
import { shareOrigin } from '../../../shared/brand.ts';
import { AgentLine, AgentReport } from './AgentReport.tsx';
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
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Heading } from '../../../components/layout.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import type { List, Server, Monitor } from '../../../shared/contracts.ts';
import { ServerMetrics, latestUsage } from './ServerMetrics.tsx';
import { usageTone } from '../../../ui/BlockGraph.tsx';
import { ObservedAt } from '../../../components/ObservedAt.tsx';
import {
  installOptions,
  installCommand,
  systems,
  suggestedSystem,
  type System,
} from './installation.ts';
import { useResource } from '../../../shared/useResource.ts';
import type { FeatureProps } from '../contracts.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Dialog } from '../../../ui/shadcn/dialog.tsx';
import { Input, Textarea } from '../../../ui/shadcn/input.tsx';
import { Card, CardTitle } from '../../../ui/shadcn/card.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '../../../ui/shadcn/toggle-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';

type Dialog = 'add' | { name: string; command: string; system: System };
// The embed builder is off the first screen, so it loads when opened.

// A setup destination, with an arrow at the end.
const destination =
  "w-full justify-between px-4 py-3 text-left font-semibold whitespace-normal after:content-['→']";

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
  // Worst first, so the machine that needs a look leads the overview.
  const servers = useMemo(
    () =>
      [...(data?.items ?? [])].sort(
        (a, b) =>
          serverRank(a.state) - serverRank(b.state) ||
          a.name.localeCompare(b.name),
      ),
    [data],
  );
  // The list is a page of its own; a server opens only from its route.
  const selected =
    choosing || selection === null
      ? undefined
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
  const uptime = selected && (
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
  );
  // Updates that need a decision stay visible; routine ones live under Manage server.
  const agentAttention = ['available', 'failed', 'rolled_back'].includes(
    selected?.agent?.state ?? '',
  );
  const agentLabel =
    'Agent updates' +
    (selected?.agent?.state === 'available'
      ? ' · Available'
      : selected?.agent?.state === 'failed'
        ? ' · Failed'
        : selected?.agent?.state === 'rolled_back'
          ? ' · Rolled back'
          : '');
  return (
    <>
      {selected ? (
        <Heading
          title={selected.name}
          trail={selected.name}
          description={
            sample ? (
              <AgentLine server={selected} sample={sample} />
            ) : (
              'Waiting for the first agent report.'
            )
          }
        >
          {agentAttention && (
            <Button
              variant="secondary"
              disabled={!!error}
              onClick={() =>
                manage({ workspace, id: selected.id, name: selected.name })
              }
            >
              {agentLabel}
            </Button>
          )}
          {sample && (
            <Button asChild variant="secondary">
              <a href={'#alerts?server=' + encodeURIComponent(selected.id)}>
                Review alerts
              </a>
            </Button>
          )}
        </Heading>
      ) : (
        <Heading
          title="Servers"
          description={
            servers.length ? (
              <>
                {servers.length +
                  (servers.length === 1 ? ' machine · ' : ' machines · ')}
                {error ? (
                  'Status unavailable'
                ) : (
                  <span className="text-healthy-ink">
                    {servers.filter((s) =>
                      ['online', 'warning', 'attention'].includes(s.state),
                    ).length + ' reporting'}
                  </span>
                )}
              </>
            ) : (
              'Connect a Windows, macOS or Linux machine.'
            )
          }
        >
          <Button variant="primary" onClick={() => setupServer()}>
            Add server
          </Button>
        </Heading>
      )}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {error}
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!data && !error && <Loading inline label="Loading infrastructure…" />}
      {notice && (
        <Alert role="status">
          <AlertDescription className="text-text">{notice}</AlertDescription>
        </Alert>
      )}
      {data && choosing && (
        <Card className="px-5">
          <CardTitle>Which server needs an uptime check?</CardTitle>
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
              <Button
                type="button"
                key={s.id}
                variant="secondary"
                onClick={() => selectServer(s.id, true)}
              >
                {s.name} · {s.id.slice(-8)}
              </Button>
            ))}
          </div>
        </Card>
      )}
      {data && !selected && !choosing && selection !== null && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            That server is unavailable in this project. Check your project
            before installing again.
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                location.hash = 'infrastructure';
              }}
            >
              View current servers
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {data && !choosing && selection === null && servers.length > 0 && (
        <ServerCards
          servers={matching}
          stale={!!error}
          search={
            servers.length > 4 ? (
              <Input
                aria-label="Find server"
                placeholder="Find server"
                value={search}
                onChange={(e) => find(e.target.value)}
                className="max-w-[24rem]"
              />
            ) : null
          }
        />
      )}
      {data && !choosing && selection === null && servers.length === 0 && (
        <p className="hint">
          Install the pninefive agent to track CPU, memory, disk and network
          traffic.
        </p>
      )}
      {selected && (
        <section className="server-console" aria-label="Server telemetry">
          <div id="server-telemetry">
            {sample && (
              <AgentReport
                server={selected}
                sample={sample}
                refreshFailed={!!error}
              />
            )}
            <div className="actions items-start">
              <Collapsible className="min-w-0">
                <DisclosureTrigger>Manage server</DisclosureTrigger>
                <CollapsibleContent className="grid gap-3">
                  <div className="actions">
                    {sample && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!!error}
                        onClick={() => embed(selected.id)}
                      >
                        Embed
                      </Button>
                    )}
                    {(sample || selected.agent) && !agentAttention && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!!error}
                        onClick={() =>
                          manage({
                            workspace,
                            id: selected.id,
                            name: selected.name,
                          })
                        }
                      >
                        {agentLabel}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        confirm({
                          workspace,
                          id: selected.id,
                          name: selected.name,
                        })
                      }
                    >
                      Remove server
                    </Button>
                  </div>
                  <DiagnosticCopy report={serverReport(selected)} />
                </CollapsibleContent>
              </Collapsible>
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
            {/* Opened for setup, the uptime form leads; otherwise it follows the telemetry. */}
            {initial && uptime}
            {sample && (
              <ServerMetrics
                api={demo ? undefined : api}
                server={selected.id}
                sample={sample}
                history={selected.history}
                live={!error && selected.state !== 'offline'}
              />
            )}
            {!initial && uptime}
          </div>
        </section>
      )}
      {dialog === 'add' && (
        <Dialog
          title={demo ? 'Add simulated server' : 'Add server'}
          close={close}
        >
          {setup.pick && (
            <div className="grid gap-2">
              <h3>Where will the agent run?</h3>
              <Button
                variant="secondary"
                className={destination}
                onClick={() =>
                  setupServer(false, false, undefined, false, true)
                }
              >
                This computer
              </Button>
              <Button
                variant="secondary"
                className={destination}
                onClick={() => setupServer(false, true, 'Remote server')}
              >
                Remote server or VPS
              </Button>
              <Button
                variant="secondary"
                className={destination}
                onClick={() => setSetup({ inventory: true })}
              >
                Cloud VM
              </Button>
            </div>
          )}
          {setup.inventory && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setupServer()}>
                ← Back
              </Button>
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
              <Alert
                variant={
                  monitors.data || monitors.error ? 'destructive' : 'default'
                }
                role="alert"
              >
                <AlertDescription>
                  {monitors.data || monitors.error
                    ? 'This monitor is unavailable. Return to the original project.'
                    : 'Checking monitor…'}
                </AlertDescription>
              </Alert>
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
                    <div className="grid gap-2">
                      <span
                        id="setup-os-label"
                        className="text-sm font-semibold"
                      >
                        Operating system
                      </span>
                      <ToggleGroup
                        type="single"
                        aria-labelledby="setup-os-label"
                        value={confirmedOS ? system : ''}
                        onValueChange={(value) => {
                          const next = (Object.keys(systems) as System[]).find(
                            (key) => key === value,
                          );
                          if (!next) return;
                          setSystem(next);
                          confirmOS(true);
                        }}
                        className="grid w-full grid-cols-3 below-430px:grid-cols-1"
                      >
                        {(Object.keys(systems) as System[]).map((key) => (
                          <ToggleGroupItem
                            key={key}
                            value={key}
                            className="grid h-auto min-w-0 justify-items-start gap-1 px-2.5 py-2.5 text-left whitespace-normal below-430px:flex below-430px:flex-wrap below-430px:justify-between"
                          >
                            <strong>{systems[key].label}</strong>
                            <small className="text-xs font-normal text-muted">
                              {systems[key].shell}
                            </small>
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                      <p className="hint">
                        {confirmedOS
                          ? systems[system].hint
                          : 'Select the target operating system.'}
                      </p>
                    </div>
                  )}
                  <Label className="grid">
                    Server name
                    <Input
                      name="name"
                      required
                      maxLength={64}
                      placeholder="production-01"
                    />
                  </Label>
                  {!demo && (
                    <Collapsible defaultOpen={setup.docker}>
                      <DisclosureTrigger>Optional monitoring</DisclosureTrigger>
                      {/* Mounted while closed so Docker and checks still submit. */}
                      <CollapsibleContent
                        forceMount
                        className="grid gap-3 data-[state=closed]:hidden"
                      >
                        {confirmedOS && system !== 'windows' && (
                          <Label>
                            <Checkbox
                              name="docker"
                              defaultChecked={setup.docker}
                            />
                            Monitor Docker containers
                          </Label>
                        )}
                        <Label className="grid">
                          Private checks
                          <Textarea
                            name="checks"
                            rows={3}
                            spellCheck={false}
                            placeholder="api http://127.0.0.1:8080/health"
                          />
                        </Label>
                        <p className="hint">
                          Use up to eight checks, one name and private IP or
                          localhost URL per line.
                        </p>
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </ActionForm>
              </MachineSetup>
            )}
        </Dialog>
      )}
      {typeof dialog === 'object' && (
        <Dialog title={'Connect ' + dialog.name} close={close}>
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
        </Dialog>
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
        <Dialog title={'Remove ' + remove.name + '?'} close={close}>
          <ActionForm
            label="Remove server"
            danger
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
        </Dialog>
      )}
    </>
  );
}

const serverOrder = ['offline', 'attention', 'warning', 'online'];
function serverRank(state: string) {
  const rank = serverOrder.indexOf(state);
  // Setup and other states sit between problems and healthy machines.
  return rank < 0 ? serverOrder.length - 1.5 : rank;
}
const usageText: Record<string, string> = {
  degraded: 'text-(--console-purple) font-[600]',
  down: 'text-(--signal-down) font-[600]',
};

const osNames: Record<string, string> = {
  linux: 'Linux',
  darwin: 'macOS',
  windows: 'Windows',
};
const usageBar: Record<string, string> = {
  degraded: 'bg-(--console-purple)',
  down: 'bg-(--signal-down)',
};

// Every machine at a glance, worst first; a card opens that server's page.
function ServerCards({
  servers,
  stale,
  search,
}: {
  servers: Server[];
  stale: boolean;
  search: ReactNode;
}) {
  return (
    <section aria-label="All servers" className="grid gap-4">
      {search}
      <ul className="m-0 grid list-none gap-4 p-0 grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]">
        {servers.map((server) => {
          const sample = server.history.at(-1);
          const usage = sample ? latestUsage(sample) : [];
          return (
            <li key={server.id} className="min-w-0">
              <a
                data-slot="server-card"
                href={serverRoute(server.id)}
                className="grid h-full gap-4 rounded-[2px] bg-panel p-4 text-text no-underline shadow-pixel transition-colors pixel-press hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <strong className="min-w-0 text-[.875rem] [overflow-wrap:anywhere]">
                    {server.name}
                  </strong>
                  <ProblemBadge state={stale ? 'stale' : server.state} />
                </span>
                {sample ? (
                  <dl className="m-0 grid grid-cols-3 gap-3">
                    {['CPU', 'Memory', 'Disk'].map((label, k) => {
                      const n = usage[k] ?? NaN;
                      const tone = Number.isFinite(n) ? usageTone(n) : '';
                      return (
                        <div key={label} className="grid min-w-0 gap-1">
                          <dt className="text-[.75rem] text-muted">{label}</dt>
                          <dd
                            className={
                              'm-0 text-base font-semibold tabular-nums ' +
                              (usageText[tone] ?? '')
                            }
                          >
                            {Number.isFinite(n) ? Math.round(n) + '%' : ''}
                          </dd>
                          <span
                            aria-hidden="true"
                            className="block h-1 bg-surface"
                          >
                            <span
                              className={
                                'block h-full ' +
                                (usageBar[tone] ?? 'bg-primary')
                              }
                              style={{
                                width: Number.isFinite(n)
                                  ? Math.min(100, Math.max(0, n)) + '%'
                                  : 0,
                              }}
                            />
                          </span>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <span className="text-sm text-muted">
                    Waiting for the first agent report.
                  </span>
                )}
                <small className="flex flex-wrap gap-x-3 text-muted">
                  {sample && (
                    <span>
                      {[osNames[sample.os ?? ''], sample.arch]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  <span>
                    {sample ? <ObservedAt at={sample.time} /> : 'No report yet'}
                  </span>
                </small>
              </a>
            </li>
          );
        })}
      </ul>
      {!servers.length && <p className="hint">No matching servers.</p>}
    </section>
  );
}
